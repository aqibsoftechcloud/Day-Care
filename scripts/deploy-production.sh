
#!/usr/bin/env bash
set -Eeuo pipefail

BUILD_NUMBER="${1:?Usage: deploy-production.sh BUILD_NUMBER}"
[[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]] || {
  echo "Invalid build number"
  exit 1
}

REGION="ap-south-1"
BUCKET="daycare-jenkins-artifacts-773475891350"
BASE="/home/ssm-user"
RELEASES="$BASE/releases"
RELEASE="$RELEASES/daycare-$BUILD_NUMBER"
STAGING=""
SHARED_UPLOADS="$BASE/shared/uploads"
PROD_ENV="$BASE/Day-Care/.env"
APACHE="/etc/apache2/sites-enabled/daycare.conf"
BACKUP="/etc/apache2/daycare.conf.before-build-$BUILD_NUMBER"
PORT=$((2998 + BUILD_NUMBER))
APP="daycare-release-$BUILD_NUMBER"
ARTIFACT="/tmp/daycare-$BUILD_NUMBER.tar.gz"
PRODUCTION_IP="15.252.84.75"

DEPLOYMENT_SWITCHED=0
APP_STARTED=0

cleanup() {
  local exit_code=$?

  if [[ -n "$STAGING" ]]; then
    rm -rf -- "$STAGING"
  fi

  if [[ "$exit_code" -ne 0 && "$APP_STARTED" -eq 1 ]]; then
    if [[ "$DEPLOYMENT_SWITCHED" -eq 1 && -f "$BACKUP" ]]; then
      echo "Restoring previous Apache configuration..."
      cp -a "$BACKUP" "$APACHE"

      if apache2ctl configtest; then
        systemctl reload apache2 || true
      fi
    fi

    sudo -u ssm-user -H pm2 delete "$APP" || true
  fi

  rm -f "$ARTIFACT"
}

trap cleanup EXIT

[[ ! -e "$RELEASE" ]] || {
  echo "Release already exists"
  exit 1
}

[[ -f "$PROD_ENV" && -d "$SHARED_UPLOADS" && -f "$APACHE" ]] || {
  echo "Required production files missing"
  exit 1
}

if ss -ltn | awk '{print $4}' | grep -Eq "[:.]$PORT$"; then
  echo "Port $PORT is already in use"
  exit 1
fi

mkdir -p "$RELEASES"

if [[ ! -s "$ARTIFACT" ]]; then
  echo "Downloading deployment artifact from S3..."

  aws s3 cp \
    "s3://$BUCKET/daycare/$BUILD_NUMBER/daycare.tar.gz" \
    "$ARTIFACT" \
    --region "$REGION"
else
  echo "Using artifact already downloaded by Jenkins SSM wrapper."
fi

[[ -s "$ARTIFACT" ]] || {
  echo "ERROR: Deployment artifact is missing or empty."
  exit 1
}

echo "Checking deployment artifact..."

if tar -tzf "$ARTIFACT" |
  grep -Ei '(^|/)(\.env[^/]*|[^/]*\.sql|[^/]*\.backup|[^/]*\.pem|[^/]*\.key|[^/]*\.p12|[^/]*\.pfx)$'; then
  echo "Unsafe file detected in artifact"
  exit 1
fi

STAGING="$(mktemp -d "$RELEASES/.staging-$BUILD_NUMBER.XXXXXX")"

tar --no-same-owner -xzf "$ARTIFACT" -C "$STAGING"

cp "$PROD_ENV" "$STAGING/.env"
chmod 600 "$STAGING/.env"

mkdir -p "$STAGING/public"
rm -rf "$STAGING/public/uploads"

ln -s "$SHARED_UPLOADS" "$STAGING/public/uploads"

chown -R ssm-user:ssm-user "$STAGING"

echo "Installing production dependencies..."

sudo -u ssm-user -H bash -lc "
  cd '$STAGING'
  npm ci --omit=dev --no-audit --no-fund
"

mv "$STAGING" "$RELEASE"
STAGING=""

echo "Starting new application release..."

sudo -u ssm-user -H bash -lc "
  cd '$RELEASE'
  pm2 start npm \
    --name '$APP' \
    -- start -- \
    --hostname 127.0.0.1 \
    --port '$PORT'
"

APP_STARTED=1

echo "Checking local application health..."

HEALTH_OK=0

for attempt in $(seq 1 30); do
  if curl -fsS --max-time 5 "http://127.0.0.1:$PORT/" >/dev/null &&
     curl -fsS --max-time 5 "http://127.0.0.1:$PORT/hyderabad/treatments/piles-treatment" >/dev/null; then
    HEALTH_OK=1
    break
  fi

  sleep 2
done

if [[ "$HEALTH_OK" -ne 1 ]]; then
  echo "New release health check failed"
  exit 1
fi

echo "Creating Apache configuration backup..."

cp -a "$APACHE" "$BACKUP"

[[ -s "$BACKUP" ]] || {
  echo "Apache backup creation failed"
  exit 1
}

echo "Switching Apache to new application port $PORT..."

sed -E -i \
  '/^[[:space:]]*ProxyPass(Reverse)?[[:space:]]+\/[[:space:]]+http:\/\/127\.0\.0\.1:[0-9]+/ s#127\.0\.0\.1:[0-9]+#127.0.0.1:'"$PORT"'#' \
  "$APACHE"

# Mark configuration as changed before validation/reload.
# Cleanup can now restore the previous configuration on failure.
DEPLOYMENT_SWITCHED=1

if ! apache2ctl configtest; then
  echo "Apache configuration test failed"
  exit 1
fi

if ! systemctl reload apache2; then
  echo "Apache reload failed"
  exit 1
fi

echo "Checking production HTTPS endpoints..."

if ! curl --fail --silent --show-error \
  --max-time 20 \
  --resolve "$PRODUCTION_IP:443:127.0.0.1" \
  "https://$PRODUCTION_IP/" >/dev/null ||
   ! curl --fail --silent --show-error \
  --max-time 20 \
  --resolve "$PRODUCTION_IP:443:127.0.0.1" \
  "https://$PRODUCTION_IP/hyderabad/treatments/piles-treatment" >/dev/null; then

  echo "HTTPS health check failed"
  exit 1
fi

echo "Saving PM2 process list..."

sudo -u ssm-user -H pm2 save

echo "SUCCESS: Build $BUILD_NUMBER deployed on port $PORT"
echo "Production IP: $PRODUCTION_IP"
echo "Release directory: $RELEASE"
echo "Apache backup: $BACKUP"
