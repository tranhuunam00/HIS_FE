#!/usr/bin/env bash
# Gắn tên miền home-care.vn (HTTPS) cho D-CARE trên VPS.
#   - Web (Website + D-CARE Pro Portal): proxy sang nginx của HIS_FE (cổng 6202, do workflow deploy cập nhật)
#   - API:                               /api/ proxy thẳng sang container backend (cổng 6201)
#   - App bệnh nhân gọi:                 https://home-care.vn/api/v1 (nếu dùng chung domain)
#
# Chạy trên VPS (cần quyền root):
#   sudo bash setup-dcare-domain.sh
# Tùy chọn thêm www hoặc email certbot:
#   sudo EXTRA_DOMAINS="www.home-care.vn" EMAIL=admin@home-care.vn bash setup-dcare-domain.sh
set -euo pipefail

DOMAIN="${DOMAIN:-home-care.vn}"
EXTRA_DOMAINS="${EXTRA_DOMAINS:-}"
EMAIL="${EMAIL:-}"
FE_UPSTREAM="${FE_UPSTREAM:-127.0.0.1:6202}"
API_UPSTREAM="${API_UPSTREAM:-127.0.0.1:6201}"
SITE="/etc/nginx/sites-available/${DOMAIN}"
WEBROOT="/var/www/certbot"
SERVER_NAMES="${DOMAIN}${EXTRA_DOMAINS:+ ${EXTRA_DOMAINS}}"

[ "$(id -u)" -eq 0 ] || { echo "Chạy bằng sudo/root" >&2; exit 1; }

echo "==> Kiểm tra web (${FE_UPSTREAM}) và API (${API_UPSTREAM}) đang chạy"
curl -fsS -o /dev/null "http://${FE_UPSTREAM}/" || { echo "Không gọi được web HIS_FE ở ${FE_UPSTREAM}" >&2; exit 1; }
curl -fsS -o /dev/null "http://${API_UPSTREAM}/api/v1" || echo "   (cảnh báo) API ${API_UPSTREAM} chưa trả 2xx, vẫn tiếp tục"

if ! command -v certbot >/dev/null 2>&1; then
  echo "==> Cài certbot"
  apt-get update -y && apt-get install -y certbot
fi
mkdir -p "$WEBROOT"

backup=""
if [ -f "$SITE" ]; then backup="${SITE}.bak.$(date +%Y%m%d%H%M%S)"; cp "$SITE" "$backup"; fi
restore() {
  echo "nginx -t lỗi, khôi phục cấu hình cũ" >&2
  if [ -n "$backup" ]; then cp "$backup" "$SITE"; else rm -f "$SITE" "/etc/nginx/sites-enabled/${DOMAIN}"; fi
  nginx -t && systemctl reload nginx
  exit 1
}

http_block() {
cat <<EOF
server {
    listen 80;
    server_name ${SERVER_NAMES};

    # Let's Encrypt xác thực tên miền
    location ^~ /.well-known/acme-challenge/ {
        root ${WEBROOT};
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}
EOF
}

proxy_headers() {
cat <<'EOF'
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
EOF
}

https_block() {
cat <<EOF

server {
    listen 443 ssl http2;
    server_name ${SERVER_NAMES};

    ssl_certificate     /etc/letsencrypt/live/${DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${DOMAIN}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:dcare_ssl:10m;
    ssl_session_timeout 1d;

    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Content-Type-Options nosniff always;

    client_max_body_size 20m;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    # API backend (web admin + app bệnh nhân)
    location /api/ {
        proxy_pass http://${API_UPSTREAM};
$(proxy_headers)
        proxy_read_timeout 120s;
    }

    # Web admin (nginx HIS_FE cổng 6202 giữ cache/SPA fallback)
    location / {
        proxy_pass http://${FE_UPSTREAM};
$(proxy_headers)
    }
}
EOF
}

echo "==> Bước 1: cấu hình HTTP để xin chứng chỉ"
http_block > "$SITE"
ln -sf "$SITE" "/etc/nginx/sites-enabled/${DOMAIN}"
nginx -t || restore
systemctl reload nginx

CERT_FILE="/etc/letsencrypt/live/${DOMAIN}/fullchain.pem"
if [ ! -f "$CERT_FILE" ] || ! openssl x509 -checkend 86400 -noout -in "$CERT_FILE" >/dev/null 2>&1; then
  echo "==> Bước 2: xin/gia hạn chứng chỉ SSL Let's Encrypt cho ${SERVER_NAMES}"
  if [ -n "$EMAIL" ]; then acct=(--email "$EMAIL"); else acct=(--register-unsafely-without-email); fi
  cert_domains=(-d "$DOMAIN")
  for d in $EXTRA_DOMAINS; do cert_domains+=(-d "$d"); done
  certbot certonly --webroot -w "$WEBROOT" "${cert_domains[@]}" --cert-name "$DOMAIN" --expand --force-renewal --non-interactive --agree-tos "${acct[@]}" \
    --deploy-hook "systemctl reload nginx"
else
  echo "==> Bước 2: chứng chỉ SSL còn hạn, bỏ qua"
fi

echo "==> Bước 3: bật HTTPS"
{ http_block; https_block; } > "$SITE"
nginx -t || restore
systemctl reload nginx

echo "==> Kiểm tra"
curl -fsS -o /dev/null -w "   https://${DOMAIN}/        -> %{http_code}\n" "https://${DOMAIN}/" || true
curl -sS -o /dev/null -w "   https://${DOMAIN}/api/v1  -> %{http_code}\n" "https://${DOMAIN}/api/v1" || true
curl -sS -o /dev/null -D - -X OPTIONS "https://${DOMAIN}/api/v1/auth/login" \
  -H "Origin: http://localhost" -H "Access-Control-Request-Method: POST" \
  | grep -i "access-control-allow-origin" | sed 's/^/   App (Origin http:\/\/localhost): /' \
  || echo "   (cảnh báo) API không cho phép app gọi: thêm http://localhost vào CORS_ORIGIN_WHITELIST trong .env backend"
certbot renew --dry-run >/dev/null 2>&1 && echo "   Tự gia hạn SSL: OK" || echo "   (cảnh báo) certbot renew --dry-run lỗi"
echo "Xong. Web FE: https://${DOMAIN} · API: https://${DOMAIN}/api/v1"
echo "Lưu ý: nhớ thêm https://${DOMAIN} vào CORS_ORIGIN_WHITELIST trong .env backend và Authorized JavaScript origins trên Google Cloud."
