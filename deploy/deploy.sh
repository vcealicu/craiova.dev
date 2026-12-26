#!/bin/bash
# ─────────────────────────────────────────────────────────
# Deploy script — craiova.dev
# Run as: coder. Uses no sudo and never prompts.
#
# One-time setup, as root (new files can't be created in sites-available
# by coder, so the config file has to exist and belong to it):
#   chown -R coder:coder /var/www/craiova.dev
#   touch /etc/nginx/sites-available/www.craiova.dev
#   chown coder:coder /etc/nginx/sites-available/www.craiova.dev
# Reloading nginx is allowed by the polkit rule shared by every site.
# ─────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$DEPLOY_DIR")"
SRC_DIR="$PROJECT_DIR/public"
DEST_DIR="/var/www/craiova.dev/public"
NGINX_SRC="$DEPLOY_DIR/nginx.conf"
NGINX_DEST="/etc/nginx/sites-available/www.craiova.dev"
SITE_URL="https://www.craiova.dev"

echo ""
echo "  ╔═══════════════════════════════════════╗"
echo "  ║  🚀 DEPLOY — craiova.dev"
echo "  ╚═══════════════════════════════════════╝"
echo ""

# Check access first, so a missing permission changes nothing
for target in "$DEST_DIR" "$NGINX_DEST"; do
    if [ ! -w "$target" ]; then
        echo "  [✗] $(id -un) can't write $target"
        echo "      see the one-time setup at the top of deploy/deploy.sh"
        exit 1
    fi
done

# Sync public/ → /var/www/
echo "> SYNCING FILES..."
rsync -av --checksum --delete \
    --exclude='sitemap.xml' \
    --out-format="  [↑] %n" \
    "$SRC_DIR"/ "$DEST_DIR"/

# Generate sitemap
echo ""
echo "> GENERATING SITEMAP..."
LASTMOD=$(date +%Y-%m-%d)

cat > "$DEST_DIR/sitemap.xml" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
EOF

while IFS= read -r -d '' html_file; do
    rel="${html_file#$SRC_DIR/}"
    [ "$rel" = "index.html" ] && continue
    [[ "$rel" == error/* ]] && continue
    if [[ "$rel" == */index.html ]]; then
        url="/${rel%index.html}"
    else
        url="/${rel%.html}"
    fi
    cat >> "$DEST_DIR/sitemap.xml" << EOF
  <url>
    <loc>${SITE_URL}${url}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
EOF
done < <(find "$SRC_DIR" -name "*.html" -type f -print0)

echo "</urlset>" >> "$DEST_DIR/sitemap.xml"
echo "  [📍] sitemap.xml"

# Nginx config (if changed)
if [ -f "$NGINX_SRC" ]; then
    if ! cmp -s "$NGINX_SRC" "$NGINX_DEST" 2>/dev/null; then
        echo ""
        echo "> NGINX CONFIG..."
        NGINX_BAK="$(mktemp)"
        trap 'rm -f "$NGINX_BAK"' EXIT
        cp "$NGINX_DEST" "$NGINX_BAK"
        cp "$NGINX_SRC" "$NGINX_DEST"
        # No nginx -t here: coder can't read the certificate keys, so it always
        # fails. The reload runs as root, checks the config itself and leaves
        # the running nginx alone when it's broken.
        if reload_out=$(systemctl --no-ask-password reload nginx 2>&1); then
            echo "  [⚡] nginx deployed & reloaded"
        else
            # Put the old config back so a later nginx restart still works
            # and the next deploy doesn't report "unchanged"
            cp "$NGINX_BAK" "$NGINX_DEST"
            echo "$reload_out"
            echo "  [✗] nginx reload failed, previous config restored"
            echo "      reason, as root: journalctl -u nginx -n 20"
            exit 1
        fi
    else
        echo ""
        echo "  [—] nginx unchanged"
    fi
fi

echo ""
echo "  ✅ DEPLOYED"
echo ""
