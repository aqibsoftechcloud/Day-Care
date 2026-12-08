
#!/usr/bin/env bash
set -Eeuo pipefail

# Usage: deploy-production.sh BUILD_NUMBER
BUILD_NUMBER="${1:?Usage: deploy-production.sh BUILD_NUMBER}"

if ! [[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]]; then
    echo "ERROR: Invalid build number"
    exit 1
fi

REGION="ap-south-1"
BUCKET="daycare-jenkins-artifacts-773475891350"
BASE="/home/ssm-user"
RELEASES="$BASE/releases"
RELEASE="$RELEASES/daycare-$BUILD_NUMBER"
SHARED_UPLOADS="$BASE/shared/uploads"
PROD_ENV="$BASE/Day-Care/.env"
APACHE_CONFIG="/etc/apache2/sites-enabled/daycare.conf"
BACKUP="/etc/apache2/daycare.conf.before-build-$BUILD_NUMBER"

# Build 4 -> port 3002, preserving build 3 on 3001.
PORT=$((2998 + BUILD_NUMBER))
APP_NAME="daycare-release-$BUILD_NUMBER"
ARTIFACT="/tmp/daycare-$BUILD_NUMBER.tar.gz"

echo "Starting deployment of build $BUILD_NUMBER"

# Safety checks
if [[ -e "$RELEASE" ]]; then
    echo "ERROR: Release already exists: $RELEASE"
    exit 1
fi

if [[ ! -f "$PROD_ENV" ]]; then
    echo "ERROR: Production .env missing"
    exit 1
fi

if [[ ! -d "$SHARED_UPLOADS" ]]; then
    echo "ERROR: Shared uploads directory missing"
    exit 1
fi

if ss -ltn | awk '{print $4}' | grep -Eq "[:.]$PORT$"; then
    echo "ERROR: Port $PORT is already in use"
    exit 1
fi

# Download release artifact
mkdir -p "$RELEASE"
aws s3 cp \
    "s3://$BUCKET/daycare/$BUILD_NUMBER/daycare.tar.gz" \
    "$ARTIFACT" \
    --region "$REGION"

# Extract application
tar -xzf "$ARTIFACT" -C "$RELEASE"
rm -f "$ARTIFACT"

# Preserve production environment
cp "$PROD_ENV" "$RELEASE/.env"
chmod 600 "$RELEASE/.env"

# Preserve shared uploads
mkdir -p "$RELEASE/public"
ln -s "$SHARED_UPLOADS" "$RELEASE/public/uploads"

chown -R ssm-user:ssm-user "$RELEASE"

# Install production dependencies
runuser -u ssm-user -- bash -c "
    cd '$RELEASE'
    npm ci --omit=dev --no-audit --no-fund
"

# Start new release without touching current processes
runuser -u ssm-user -- bash -c "
    cd '$RELEASE'
    pm2 start npm \
      --name '$APP_NAME' \
      -- start -- \
      --hostname 127.0.0.1 \
      --port '$PORT'
"

# Test new application locally
HEALTH_OK=0

for attempt in $(seq 1 30); do
    if curl -fsS --max-time 5 \
        "http://127.0.0.1:$PORT/" >/dev/null; then
        HEALTH_OK=1
        break
    fi
    sleep 2
done

if [[ "$HEALTH_OK" -ne 1 ]]; then
    runuser -u ssm-user -- pm2 delete "$APP_NAME" || true
    echo "ERROR: New release health check failed"
    exit 1
fi

# Preserve existing Apache configuration
if [[ ! -f "$BACKUP" ]]; then
    cp -a "$APACHE_CONFIG" "$BACKUP"
fi

# Switch both HTTP and HTTPS proxy targets
sed -E -i \
    "s#127\\.0\\.0\\.1:[0-9]+#127.0.0.1:$PORT#g" \
    "$APACHE_CONFIG"

# Validate Apache before reloading
if ! apache2ctl configtest; then
    cp -a "$BACKUP" "$APACHE_CONFIG"
    runuser -u ssm-user -- pm2 delete "$APP_NAME" || true
    exit 1
fi

if ! systemctl reload apache2; then
    cp -a "$BACKUP" "$APACHE_CONFIG"
    systemctl reload apache2 || true
    runuser -u ssm-user -- pm2 delete "$APP_NAME" || true
    exit 1
fi

# Verify HTTPS through Apache
if ! curl -kfsS --max-time 20 \
    -H "Host: 15.252.182.87" \
    https://127.0.0.1/ >/dev/null; then

    echo "ERROR: HTTPS health check failed"
    cp -a "$BACKUP" "$APACHE_CONFIG"
    apache2ctl configtest
    systemctl reload apache2

    runuser -u ssm-user -- pm2 delete "$APP_NAME" || true
    exit 1
fi

# Persist PM2 process list
runuser -u ssm-user -- pm2 save

echo "SUCCESS: Build $BUILD_NUMBER deployed"
echo "Application: $APP_NAME"
echo "Port: $PORT"
echo "Previous releases preserved"
