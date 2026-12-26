#!/bin/bash
# ─────────────────────────────────────────────────────────
# Deploy script — craiova.dev
# Run as: coder
# ─────────────────────────────────────────────────────────
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$DEPLOY_DIR")"
SRC_DIR="$PROJECT_DIR/public"
DEST_DIR="/var/www/craiova.dev/public"
NGINX_SRC="$DEPLOY_DIR/nginx.conf"
NGINX_DEST="/etc/nginx/sites-available/www.craiova.dev"
NGINX_BAK="$NGINX_DEST.bak"
SITE_URL="https://www.craiova.dev"

echo ""
echo "  ╔═══════════════════════════════════════╗"
echo "  ║  🚀 DEPLOY — craiova.dev"
echo "  ╚═══════════════════════════════════════╝"
echo ""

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
    [[ "$rel" == errors/* ]] && continue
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
        if [ -f "$NGINX_DEST" ]; then
            sudo cp "$NGINX_DEST" "$NGINX_BAK"
        fi
        sudo cp "$NGINX_SRC" "$NGINX_DEST"
        if nginx_out=$(sudo nginx -t 2>&1); then
            sudo systemctl reload nginx
            sudo rm -f "$NGINX_BAK"
            echo "  [⚡] nginx deployed & reloaded"
        else
            # Put the old config back so a later nginx restart still works
            # and the next deploy doesn't report "unchanged"
            if [ -f "$NGINX_BAK" ]; then
                sudo mv "$NGINX_BAK" "$NGINX_DEST"
            else
                sudo rm -f "$NGINX_DEST"
            fi
            echo "$nginx_out"
            echo "  [✗] nginx config invalid — previous config restored, not reloaded"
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
