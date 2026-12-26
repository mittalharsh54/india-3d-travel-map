#!/usr/bin/env bash
# Puts the India 3D travel map on a server that already runs nginx and certbot (Debian or Ubuntu).
#   bash vps.sh india.example.com
# It adds one site and touches no other. Safe to run again. To take it all away: bash vps.sh --remove
set -euo pipefail
REPO=${REPO:-https://github.com/mittalharsh54/india-3d-travel-map.git}
NAME=india-3d-travel-map; DIR=/srv/$NAME; RUNAS=indiamap
SITE=/etc/nginx/sites-available/$NAME; LINK=/etc/nginx/sites-enabled/$NAME
UNIT=/etc/systemd/system/$NAME-update
MARK="# made by $NAME deploy/vps.sh"
say(){ printf '\n== %s\n' "$*"; }
stop(){ printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || stop "this needs the root login"

if [ "${1:-}" = --remove ]; then
  systemctl disable --now $NAME-update.timer 2>/dev/null || true
  rm -f $UNIT.timer $UNIT.service; systemctl daemon-reload
  if [ -f $SITE ] && head -1 $SITE | grep -qF "$MARK"; then rm -f $LINK $SITE; nginx -t && systemctl reload nginx; fi
  echo "The site is off. Its files are still in $DIR; the certificate is still in certbot."; exit 0
fi

D=${1:-}; [[ $D =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || stop "give the address in small letters, for example: bash vps.sh india.example.com"

say "Checks"
for c in nginx certbot git curl systemctl; do command -v $c >/dev/null || stop "$c is not installed on this server"; done
nginx -t 2>/dev/null || stop "nginx's settings already have an error, before any change of mine: see 'nginx -t'"
[ "$(df --output=avail -m /srv | tail -1)" -gt 2000 ] || stop "less than 2 GB of disk space free"
if [ -e $SITE ]; then
  head -1 $SITE | grep -qF "$MARK" || stop "$SITE exists and is not mine"
  grep -q "server_name $D;" $SITE || stop "this site is already set up under another address: run with --remove first"
elif grep -rqsE "server_name[^;]*[[:space:]]$D[[:space:];]" /etc/nginx/sites-enabled /etc/nginx/conf.d; then
  stop "nginx already has a site for $D"
fi
POINTS=$(getent ahostsv4 "$D" | awk '{print $1}' | sort -u || true)
[ -n "$POINTS" ] || stop "$D has no DNS record yet. Add an A record for it, wait a few minutes and run this again"
for ip in $POINTS; do hostname -I | tr ' ' '\n' | grep -qxF "$ip" || stop "$D points to $ip, which is not this server. Correct its A record, wait and run this again"; done
echo "all fine"

say "Files (about 500 MB, a minute or two)"
id $RUNAS >/dev/null 2>&1 || useradd --system --home-dir $DIR --no-create-home --shell /usr/sbin/nologin $RUNAS
if [ -d $DIR/.git ]; then
  runuser -u $RUNAS -- git -C $DIR fetch -q --depth 1 origin main
  runuser -u $RUNAS -- git -C $DIR reset -q --hard FETCH_HEAD
else
  [ ! -e $DIR ] || rmdir $DIR 2>/dev/null || stop "$DIR exists and holds something else"
  install -d -o $RUNAS -g $RUNAS -m 755 $DIR
  runuser -u $RUNAS -- git clone -q --depth 1 --branch main "$REPO" $DIR
fi
echo "version $(runuser -u $RUNAS -- git -C $DIR rev-parse --short HEAD)"

say "Website"
if [ ! -e $SITE ]; then
  SIX=; [ ! -e /proc/net/if_inet6 ] || SIX='listen [::]:80;'
  cat > $SITE <<N
$MARK
server {
    listen 80;
    $SIX
    server_name $D;
    root $DIR;
    index index.html;
    access_log off;
    gzip on;
    gzip_vary on;
    gzip_types text/css application/javascript text/javascript application/json image/svg+xml;
    add_header X-Content-Type-Options nosniff;
    # browsers ask whether a file changed before using their own copy, so updates show at once
    add_header Cache-Control no-cache;
    location ~ /\.(?!well-known) { return 404; }
    location ~ ^/(tools|data|shots|deploy)(/|\$) { return 404; }
    location ~ ^/(README\.md|package\.json)\$ { return 404; }
    location / { try_files \$uri \$uri/ =404; }
}
N
  ln -s $SITE $LINK
  if ! nginx -t; then rm -f $LINK $SITE; stop "nginx refused the new site, so I took it out again. Nothing changed"; fi
  systemctl reload nginx
fi
sleep 1
code=$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' -H "Host: $D" http://127.0.0.1/ || true)
case $code in 200|301|308) echo "answers ($code)";; *) stop "the site answers $code instead of 200";; esac

say "Updates from GitHub, every 5 minutes"
cat > $UNIT.service <<N
[Unit]
Description=Fetch the newest India 3D travel map
After=network-online.target
[Service]
Type=oneshot
User=$RUNAS
ProtectSystem=strict
ReadWritePaths=$DIR
NoNewPrivileges=yes
ExecStart=/usr/bin/git -C $DIR fetch -q --depth 1 origin main
ExecStart=/usr/bin/git -C $DIR reset -q --hard FETCH_HEAD
N
cat > $UNIT.timer <<N
[Unit]
Description=Look for a newer India 3D travel map
[Timer]
OnBootSec=3min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
N
systemctl daemon-reload; systemctl enable -q --now $NAME-update.timer; systemctl start $NAME-update.service
echo "on"

say "HTTPS"
if ! grep -q ssl_certificate $SITE; then
  certbot --nginx -d "$D" --redirect --non-interactive --agree-tos --keep-until-expiring ||
    stop "the map is up at http://$D but the certificate failed. Send the lines above to Claude"
fi
nginx -t 2>/dev/null && systemctl reload nginx
printf '\nDONE: https://%s\n' "$D"
