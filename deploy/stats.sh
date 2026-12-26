#!/usr/bin/env bash
# Adds visitor statistics to the India 3D travel map that deploy/vps.sh put on this server. As root:
#   bash /srv/india-3d-travel-map/deploy/stats.sh               set up, or refresh the location file
#   bash /srv/india-3d-travel-map/deploy/stats.sh --password    make a new password for the visitors page
#   bash /srv/india-3d-travel-map/deploy/stats.sh --remove      switch it off (the collected data stays)
# It changes only this map's own nginx site and adds one service that can be reached from this server alone.
set -euo pipefail
NAME=india-3d-travel-map; DIR=${DIR:-/srv/$NAME}; SITE=${SITE:-/etc/nginx/sites-available/$NAME}
SVC=india-map-stats; UNIT=/etc/systemd/system/$SVC.service; GEO=/usr/local/share/$SVC; CONF=/etc/$SVC; PORT=8791
BEGIN="    # visitor statistics: begin"; END="    # visitor statistics: end"
say(){ printf '\n== %s\n' "$*"; }
stop(){ printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || stop "this needs the root login"
[ -f "$SITE" ] && head -1 "$SITE" | grep -qF "made by $NAME" || stop "the map's own nginx site was not found; run deploy/vps.sh first"
reload(){ nginx -t 2>/dev/null && systemctl reload nginx; }

password(){
  install -d -m 700 $CONF
  python3 - "$CONF/pass" <<'P'
import hashlib,os,secrets,sys
w='abcdefghjkmnpqrstuvwxyz23456789';pw='-'.join(''.join(secrets.choice(w) for _ in range(5)) for _ in range(4));s=os.urandom(16)
f=os.open(sys.argv[1],os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600);os.write(f,(s.hex()+' '+hashlib.scrypt(pw.encode(),salt=s,n=16384,r=8,p=1).hex()).encode());os.close(f)
print('\n   Name:      owner\n   Password:  '+pw+'\n\n   Save it now: it is not shown again, and nobody else needs it. Please do not paste it into a chat.')
P
}

case "${1:-}" in
  --remove)
    systemctl disable --now $SVC 2>/dev/null || true; rm -f $UNIT; systemctl daemon-reload
    sed -i "/visitor statistics: begin/,/visitor statistics: end/d" "$SITE"; reload || stop "nginx did not accept the change: see 'nginx -t'"
    echo "Switched off. The collected data is still in /var/lib/private/$SVC."; exit 0;;
  --password) say "New password"; password; systemctl restart $SVC; exit 0;;
  "") ;;
  *) stop "unknown option $1";;
esac

say "Checks"
command -v python3 >/dev/null || stop "python3 is not installed on this server"
python3 -c 'import sys,sqlite3,hashlib;assert sys.version_info>=(3,9);hashlib.scrypt' || stop "python3 is too old"
[ -f $DIR/deploy/stats.py ] || stop "$DIR/deploy/stats.py is missing: wait five minutes for the update and run this again"
nginx -t 2>/dev/null || stop "nginx's settings already have an error, before any change of mine: see 'nginx -t'"
[ -f $UNIT ] || ! ss -ltnH "sport = :$PORT" 2>/dev/null | grep -q . || stop "port $PORT is already used by something else on this server"
[ "$(df --output=avail -m /usr/local | tail -1)" -gt 1000 ] || stop "less than 1 GB of disk space free"
D=$(sed -n 's/^ *server_name \([^; ]*\);.*/\1/p' "$SITE" | head -1); echo "all fine, for $D"

say "Location file (country, state and city by network; about 60 MB)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; install -d -m 755 $GEO
if curl -fsS --retry 3 https://registry.npmjs.org/@ip-location-db/dbip-city-mmdb/latest -o "$T/i.json" &&
   python3 - "$T/i.json" > "$T/u" <<'P'
import json,sys
d=json.load(open(sys.argv[1]))['dist'];assert d['tarball'].startswith('https://registry.npmjs.org/@ip-location-db/dbip-city-mmdb/-/');print(d['tarball'],d['integrity'])
P
then
  read -r URL SUM < "$T/u"; curl -fsS --retry 3 "$URL" -o "$T/g.tgz"
  [ "sha512-$(openssl dgst -sha512 -binary "$T/g.tgz" | base64 -w0)" = "$SUM" ] || stop "the location file arrived damaged; run this again"
  tar -xzf "$T/g.tgz" -C "$T" --no-same-owner package/dbip-city-ipv4.mmdb package/dbip-city-ipv6.mmdb
  install -m 644 "$T/package/dbip-city-ipv4.mmdb" $GEO/city4.mmdb.new; mv $GEO/city4.mmdb.new $GEO/city4.mmdb
  install -m 644 "$T/package/dbip-city-ipv6.mmdb" $GEO/city6.mmdb.new; mv $GEO/city6.mmdb.new $GEO/city6.mmdb; echo "ready"
elif [ -f $GEO/city4.mmdb ]; then echo "not reachable now: the earlier file stays in use"
else echo "not reachable now: visits are counted without a place until you run this again"; fi

say "Service"
[ -f $CONF/pass ] || { password > "$T/pw"; NEW=1; }
cat > $UNIT <<N
[Unit]
Description=Visitor statistics of the India 3D travel map
After=network.target
[Service]
ExecStart=/usr/bin/env python3 -IB $DIR/deploy/stats.py
Environment=STATS_PORT=$PORT STATS_GEO=$GEO
LoadCredential=pass:$CONF/pass
DynamicUser=yes
StateDirectory=$SVC
StateDirectoryMode=0700
Restart=always
RestartSec=3
MemoryMax=400M
CPUQuota=50%
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_UNIX
IPAddressDeny=any
IPAddressAllow=localhost
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
UMask=0077
[Install]
WantedBy=multi-user.target
N
systemctl daemon-reload; systemctl enable -q $SVC; systemctl restart $SVC
for i in 1 2 3 4 5 6 7 8 9 10; do code=$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/stats/ || true); [ "$code" != 401 ] || break; sleep 1; done
[ "$code" = 401 ] || { journalctl -u $SVC -n 15 --no-pager || true; stop "the service did not start. Send the lines above to Claude"; }
echo "running"

say "Website"
if ! grep -q "visitor statistics: begin" "$SITE"; then
  cp -p "$SITE" "$T/site"
  python3 - "$SITE" "$BEGIN" "$END" $PORT <<'P'
import sys
p,b,e,port=sys.argv[1:];t=open(p).read();at='    location / { try_files'
if t.count(at)!=1: sys.exit('the site file does not look as expected')
h='proxy_set_header Host $host; proxy_set_header X-Real-IP $remote_addr; proxy_set_header Connection ""; proxy_http_version 1.1; proxy_read_timeout 30s;'
n=f'''{b}
    location = /api/hit {{ client_max_body_size 4k; proxy_pass http://127.0.0.1:{port}; {h} }}
    location = /stats {{ return 301 /stats/; }}
    location ^~ /stats/ {{ proxy_pass http://127.0.0.1:{port}; {h} }}
{e}
'''
open(p,'w').write(t.replace(at,n+at))
P
  if ! nginx -t 2>"$T/err"; then cat "$T/err"; cat "$T/site" > "$SITE"; stop "nginx refused the change, so I took it out again. The map is as it was"; fi
  systemctl reload nginx; sleep 1
fi
code=$(curl -s -o /dev/null -w '%{http_code}' "https://$D/stats/" || true); [ "$code" = 401 ] || stop "https://$D/stats/ answers $code instead of asking for the password"
map=$(curl -s -o /dev/null -w '%{http_code}' "https://$D/" || true); [ "$map" = 200 ] || stop "the map itself answers $map instead of 200"

if [ -n "${NEW:-}" ]; then say "Your visitors page"; cat "$T/pw"; else echo "Your password is unchanged. For a new one: bash $0 --password"; fi
printf '\nDONE: https://%s/stats/\n' "$D"
