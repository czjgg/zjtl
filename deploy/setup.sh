#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
port=${1:-8088}
[[ $port =~ ^[1-9][0-9]{3,4}$ ]] && ((port>=1024 && port<=65535)) || { echo "端口须为 1024 到 65535"; exit 1; }
conf=/etc/nginx/conf.d/zjtl.conf
if ! sudo nginx -v 2>/dev/null; then
  if command -v apt-get >/dev/null; then
    sudo apt-get update
    sudo apt-get install -y nginx
  elif command -v dnf >/dev/null; then
    sudo dnf install -y nginx
  else
    sudo yum install -y nginx
  fi
fi
sudo nginx -t
if sudo test -e "$conf"; then
  echo "$conf 已存在，日常更新请运行 bash update.sh"; exit 1
fi
if ss -ltnH "sport = :$port" | grep -q .; then
  echo "端口 $port 已占用，请换一个端口"; exit 1
fi
if [[ ! -d /var/www/zjtl ]]; then
  sudo install -d -m 755 -o "$(id -un)" -g "$(id -gn)" /var/www/zjtl
elif [[ -e /var/www/zjtl/index.html ]] && ! grep -q '走江踏浪' /var/www/zjtl/index.html; then
  echo '站点目录已被占用'; exit 1
fi
ZJTL_WEBROOT=/var/www/zjtl bash deploy/publish.sh
sudo tee "$conf" >/dev/null <<EOF
limit_req_zone \$binary_remote_addr zone=zjtl_req:10m rate=5r/s;
limit_conn_zone \$binary_remote_addr zone=zjtl_conn:10m;

server {
    listen $port;
    server_name _;
    root /var/www/zjtl;
    server_tokens off;
    access_log off;
    add_header Cache-Control "no-store" always;
    add_header X-Content-Type-Options nosniff always;
    if (\$request_method !~ ^(GET|HEAD)\$) { return 444; }
    limit_req zone=zjtl_req burst=20 nodelay;
    limit_req_status 429;
    limit_conn zjtl_conn 8;
    limit_conn_status 429;
    location = / { try_files /index.html =404; }
    location = /index.html { }
    location = /favicon.ico { return 204; }
    location / { return 444; }
}
EOF
rollback() {
  sudo rm -f -- "$conf"
  sudo systemctl reload nginx || true
}
trap rollback ERR
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
curl --retry 3 --retry-connrefused -fsS "http://127.0.0.1:$port/" | grep '走江踏浪' >/dev/null
trap - ERR
echo "本机验证成功，公网链接为 http://服务器公网IP:$port/"

