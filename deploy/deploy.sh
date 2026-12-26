#!/bin/bash
# Deploy craiova.dev. Run as: coder. Uses no sudo and never prompts.
#
#   ./deploy/deploy.sh             pull, sync public/, write the sitemap, update nginx, check the site
#   ./deploy/deploy.sh --no-pull   the same with the files that are here now
#   ./deploy/deploy.sh --times     how long each step usually takes
#   ./deploy/deploy.sh --log       the last 20 deploys and what each one brought
#
# Timings and the log are kept in ~/.local/state/craiova.dev.
#
# One-time setup, as root (new files can't be created in sites-available
# by coder, so the config file has to exist and belong to it):
#   chown -R coder:coder /var/www/craiova.dev
#   touch /etc/nginx/sites-available/www.craiova.dev
#   chown coder:coder /etc/nginx/sites-available/www.craiova.dev
# Reloading nginx is allowed by the polkit rule shared by every site.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$DEPLOY_DIR")"
SRC_DIR="$PROJECT_DIR/public"
DEST_DIR="/var/www/craiova.dev/public"
NGINX_SRC="$DEPLOY_DIR/nginx.conf"
NGINX_DEST="/etc/nginx/sites-available/www.craiova.dev"
SITE_HOST="www.craiova.dev"
SITE_URL="https://$SITE_HOST"
STATE="${XDG_STATE_HOME:-$HOME/.local/state}/craiova.dev"
TMP="" COMMIT="none" TOTAL_MS=0
NGINX_PENDING="" # set while a new nginx config is in place but not loaded yet

mkdir -p "$STATE"
source "$DEPLOY_DIR/timing.sh"

git_here() { git -C "$PROJECT_DIR" "$@"; }

# plural 3 file → 3 files
plural() { if [ "$1" -eq 1 ]; then echo "$1 $2"; else echo "$1 $2s"; fi; }

# pull fast-forwards to what's on GitHub and starts again from the deploy.sh that came with it
pull() {
    local before after out
    say "${BOLD}> git pull${OFF}"
    before="$(git_here rev-parse HEAD)"
    if ! out="$(git_here pull --ff-only 2>&1)"; then
        echo "$out" | sed 's/^/    /'
        say "  ${RED}✗ git pull failed, so nothing was deployed${OFF}"
        say "    to deploy the files that are here: ./deploy/deploy.sh --no-pull"
        exit 1
    fi
    after="$(git_here rev-parse HEAD)"
    if [ "$before" = "$after" ]; then
        say "  already up to date"
    else
        say "  pulled $(plural "$(git_here rev-list --count "$before..$after")" commit)"
        exec "$DEPLOY_DIR/deploy.sh" --no-pull
    fi
}

# changes lists what's new since the last deploy that worked, newest first
changes() {
    local from hash subject title
    from="$(cat "$STATE/deployed.commit" 2>/dev/null || true)"
    if [ -z "$from" ] || ! git_here cat-file -e "$from^{commit}" 2>/dev/null; then return 0; fi
    while IFS=$'\t' read -r hash subject; do
        # GitHub puts a pull request's title in the merge commit's body
        if [[ "$subject" =~ ^Merge\ pull\ request\ (#[0-9]+) ]]; then
            title="$(git_here log -1 --format=%b "$hash" | sed -n '/./{p;q;}')"
            echo "${BASH_REMATCH[1]} $title"
        else
            echo "$hash $subject"
        fi
    done < <(git_here log --first-parent --format='%h%x09%s' "$from..HEAD")
    if [ -n "$(git_here status --porcelain)" ]; then echo "and changes that aren't committed"; fi
}

# finish runs however the deploy ends
finish() {
    local status=$1 failed="$STEP" what
    trap - EXIT
    set +e
    if [ -n "$STEP" ]; then
        if [ "$status" -eq 0 ]; then step_done; else keep_step failed; fi
    fi
    if [ -n "$NGINX_PENDING" ]; then
        # Put the old config back so a later nginx restart still works and the
        # next deploy doesn't report "unchanged"
        cp "$TMP/nginx.old" "$NGINX_DEST" && say "  previous nginx config restored"
    fi
    rm -rf "$TMP"
    clock_stop "$status" "$COMMIT"
    what="$(changes)"
    if [ "$status" -eq 0 ]; then
        printf '%s' "${what:+$what$'\n'}" | log_deploy "deployed $COMMIT in $(fmt_ms "$TOTAL_MS")"
        git_here rev-parse HEAD >"$STATE/deployed.commit" 2>/dev/null
        echo ""
        say "${GREEN}✓${OFF} ${BOLD}$SITE_URL is live${OFF}, $COMMIT"
        if [ -n "$what" ]; then echo "$what" | sed 's/^/    /'; fi
    else
        log_deploy "FAILED at \"$failed\", $COMMIT, after $(fmt_ms "$TOTAL_MS")" </dev/null
        echo ""
        say "${RED}✗ failed at \"$failed\"${OFF}"
    fi
    exit "$status"
}

# Check access first, so a missing permission changes nothing
check_access() {
    local target
    for target in "$DEST_DIR" "$NGINX_DEST"; do
        if [ ! -w "$target" ]; then
            say "${RED}✗ $(id -un) can't write $target${OFF}, so nothing was deployed"
            say "  see the one-time setup at the top of deploy/deploy.sh"
            exit 1
        fi
    done
}

sync_files() {
    local item name new=0 changed=0 removed=0
    rsync -a --checksum --delete --exclude='/sitemap.xml' --out-format='%i %n' \
        "$SRC_DIR"/ "$DEST_DIR"/ >"$TMP/rsync"
    while read -r item name; do
        case "$item" in
            '>f+'*) new=$((new + 1)); say "  ${GREEN}+${OFF} $name" ;;
            '>f'*) changed=$((changed + 1)); say "  ${ORANGE}~${OFF} $name" ;;
            '*deleting') removed=$((removed + 1)); say "  ${RED}-${OFF} $name" ;;
        esac
    done <"$TMP/rsync"
    if [ $((new + changed + removed)) -eq 0 ]; then
        say "  no files changed"
    else
        say "  $new new, $changed changed, $removed removed"
    fi
}

sitemap_url() {
    printf '  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>%s</priority>\n  </url>\n' \
        "$SITE_URL$1" "$(date +%Y-%m-%d)" "$2"
}

write_sitemap() {
    local file rel pages=1
    {
        echo '<?xml version="1.0" encoding="UTF-8"?>'
        echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        sitemap_url / 1.0
        while IFS= read -r -d '' file; do
            rel="${file#"$SRC_DIR"/}"
            case "$rel" in
                index.html | error/*) continue ;;
                */index.html) sitemap_url "/${rel%index.html}" 0.8 ;;
                *) sitemap_url "/${rel%.html}" 0.8 ;;
            esac
            pages=$((pages + 1))
        done < <(find "$SRC_DIR" -name '*.html' -type f -print0 | sort -z)
        echo '</urlset>'
    } >"$TMP/sitemap.xml"
    cp "$TMP/sitemap.xml" "$DEST_DIR/sitemap.xml"
    say "  $(plural "$pages" page)"
}

update_nginx() {
    local out
    if cmp -s "$NGINX_SRC" "$NGINX_DEST"; then
        say "  config unchanged"
        return
    fi
    cp "$NGINX_DEST" "$TMP/nginx.old"
    NGINX_PENDING=1 # finish puts the old one back if this doesn't get to the end
    cp "$NGINX_SRC" "$NGINX_DEST"
    # No nginx -t here: coder can't read the certificate keys, so it always
    # fails. The reload runs as root, checks the config itself and leaves the
    # running nginx alone when it's broken.
    if out="$(systemctl --no-ask-password reload nginx 2>&1)"; then
        NGINX_PENDING=""
        # nginx's old workers can answer for a moment after a reload, and the
        # check that follows is for the new config
        sleep 1
        say "  new config installed, nginx reloaded"
    else
        echo "$out" | sed 's/^/    /'
        say "  reload failed; the reason, as root: journalctl -u nginx -n 20"
        exit 1
    fi
}

# page_ok <path> <status> <file>: nginx answers with this status, this file and
# the security headers. Asks the nginx on this machine, with the real certificate.
page_ok() {
    local got header
    got="$(curl -sS --noproxy '*' --max-time 10 --resolve "$SITE_HOST:443:127.0.0.1" -D "$TMP/headers" -o "$TMP/body" \
        -w '%{http_code}' "$SITE_URL$1" 2>"$TMP/curl")" || { WHY="$(head -n 1 "$TMP/curl")"; return 1; }
    if [ "$got" != "$2" ]; then WHY="status $got, not $2"; return 1; fi
    if ! cmp -s "$TMP/body" "$3"; then WHY="not the page in ${3#"$PROJECT_DIR"/}"; return 1; fi
    for header in x-frame-options x-content-type-options referrer-policy; do
        if ! grep -qi "^$header:" "$TMP/headers"; then WHY="no $header header"; return 1; fi
    done
}

check_page() {
    local try WHY=""
    for try in 1 2 3 4 5; do
        if page_ok "$1" "$2" "$3"; then
            say "  $2  $4"
            return
        fi
        if [ "$try" -lt 5 ]; then sleep 0.3; fi
    done
    say "  ${RED}✗${OFF} $4: $WHY"
    exit 1
}

check_site() {
    check_page / 200 "$SRC_DIR/index.html" "homepage"
    check_page "/no-such-page-$RANDOM" 404 "$SRC_DIR/error/404.html" "a page that doesn't exist"
}

main() {
    local do_pull=1 arg
    for arg in "$@"; do
        case "$arg" in
            --no-pull) do_pull="" ;;
            --times) show_times; exit 0 ;;
            --log) show_log; exit 0 ;;
            *) echo "unknown option $arg (--no-pull, --times, --log)"; exit 2 ;;
        esac
    done

    # One deploy at a time. The lock goes when this process does, however it ends.
    exec 9>"$STATE/lock"
    if ! flock -n 9; then say "another deploy is running, so this one stops"; exit 1; fi

    check_access
    if [ -n "$do_pull" ]; then pull; fi

    COMMIT="$(git_here describe --always --dirty=+ 2>/dev/null || echo none)"
    TMP="$(mktemp -d)"
    trap 'finish $?' EXIT
    trap 'exit 130' INT TERM HUP
    clock_start "$COMMIT"

    step "sync files"
    sync_files
    step "sitemap"
    write_sitemap
    step "nginx"
    update_nginx
    step "check the live site"
    check_site
}

# The whole script is read before it runs, so a pull can replace this file safely
main "$@"
exit
