
#!/usr/bin/env bash
set -Eeuo pipefail

BUILD_NUMBER="${1:?Usage: deploy-production.sh BUILD_NUMBER}"
[[ "$BUILD_NUMBER" =~ ^[0-9]+$ ]] || { echo "Invalid build number"; exit 1; }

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

cleanup() {
  [[ -z "$STAGING" ]] || rm -rf -- "$STAGING"
  rm -f "$ARTIFACT"
}
trap cleanup EXIT

[[ ! -e "$RELEASE" ]] || { echo "Release already exists"; exit 1; }
[[ -f "$PROD_ENV" && -d "$SHARED_UPLOADS" && -f "$APACHE" ]] || {
  echo "Required production files missing"; exit 1;
}

if ss -ltn | awk '{print $4}' | grep -Eq "[:.]$PORT$"; then
  echo "Port $PORT is already in use"; exit 1
fi

mkdir -p "$RELEASES"

if [[ ! -s "$ARTIFACT" ]]; then
  echo "Downloading deployment artifact from S3..."
  aws s3 cp \
    "s3://$BUCKET/daycare/$BUILD_NUMBER/daycare.tar.gz" \
    "$ARTIFACT" --region "$REGION"
else
  echo "Using artifact already downloaded by Jenkins SSM wrapper."
fi

[[ -s "$ARTIFACT" ]] || {
  echo "ERROR: Deployment artifact is missing or empty."
  exit 1
}

# Reject secrets, SQL dumps and private keys in the artifact.
if tar -tzf "$ARTIFACT" | grep -Ei '(^|/)(\.env[^/]*|[^/]*\.sql|[^/]*\.backup|[^/]*\.pem|[^/]*\.key|[^/]*\.p12|[^/]*\.pfx)$'; then
  echo "Unsafe file detected in artifact"; exit 1
fi

STAGING="$(mktemp -d "$RELEASES/.staging-$BUILD_NUMBER.XXXXXX")"
tar --no-same-owner -xzf "$ARTIFACT" -C "$STAGING"

cp "$PROD_ENV" "$STAGING/.env"
chmod 600 "$STAGING/.env"

mkdir -p "$STAGING/public"
rm -rf "$STAGING/public/uploads"
ln -s "$SHARED_UPLOADS" "$STAGING/public/uploads"

chown -R ssm-user:ssm-user "$STAGING"

sudo -u ssm-user -H bash -lc "
  cd '$STAGING'
  npm ci --omit=dev --no-audit --no-fund
"

mv "$STAGING" "$RELEASE"
STAGING=""

sudo -u ssm-user -H bash -lc "
  cd '$RELEASE'
  pm2 start npm --name '$APP' -- start -- --hostname 127.0.0.1 --port '$PORT'
"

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
  sudo -u ssm-user -H pm2 delete "$APP" || true
  echo "New release health check failed"; exit 1
fi

cp -a "$APACHE" "$BACKUP"

# Change only the application ProxyPass targets.
sed -E -i \
  '/^[[:space:]]*ProxyPass(Reverse)?[[:space:]]+\/[[:space:]]+http:\/\/127\.0\.0\.1:[0-9]+/ s#127\.0\.0\.1:[0-9]+#127.0.0.1:'"$PORT"'#' \
  "$APACHE"

if ! apache2ctl configtest || ! systemctl reload apache2; then
  cp -a "$BACKUP" "$APACHE"
  apache2ctl configtest && systemctl reload apache2 || true
  sudo -u ssm-user -H pm2 delete "$APP" || true
  echo "Apache switch failed; previous configuration restored"
  exit 1
fi

if ! curl -kfsS --max-time 20 -H "Host: 15.252.182.87" https://127.0.0.1/ >/dev/null ||
   ! curl -kfsS --max-time 20 -H "Host: 15.252.182.87" https://127.0.0.1/hyderabad/treatments/piles-treatment >/dev/null; then
  cp -a "$BACKUP" "$APACHE"
  apache2ctl configtest && systemctl reload apache2 || true
  sudo -u ssm-user -H pm2 delete "$APP" || true
  echo "HTTPS health check failed; previous configuration restored"
  exit 1
fi

sudo -u ssm-user -H pm2 save

echo "SUCCESS: Build $BUILD_NUMBER deployed on port $PORT"
