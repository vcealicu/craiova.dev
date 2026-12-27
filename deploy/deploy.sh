#!/bin/bash
# Deploy craiova.dev. Run as: coder. Uses no sudo and never prompts.
#
#   ./deploy/deploy.sh             pull, test, build craiovad, sync public/, update nginx, check the site,
#                                  then tell the MCP registry and the search engines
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
#   loginctl enable-linger coder    (so craiovad starts at boot)
# Reloading nginx is allowed by the polkit rule shared by every site.
#
# The pages in public/ are generated and committed, and a test fails when they're
# out of date. Nothing here writes into the checkout, so the next pull is clean.
#
# craiovad (server/) is a systemd user service. It has the leaderboards, the chat
# and submissions, and its data is in $APP_DIR/data. SKIP_API=1 deploys without it.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$DEPLOY_DIR")"
SRC_DIR="$PROJECT_DIR/public"
APP_DIR="/var/www/craiova.dev"
DEST_DIR="$APP_DIR/public"
DATA_DIR="$APP_DIR/data"
BIN="$APP_DIR/bin/craiovad"
API_ADDR="127.0.0.1:48820"
SERVICE="craiova-dev"
UNIT_DEST="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/$SERVICE.service"
GO="${GO:-$(command -v go || echo /usr/local/go/bin/go)}"
SKIP_API="${SKIP_API:-}"
RESTART="" # set when craiovad has to start again
NGINX_SRC="$DEPLOY_DIR/nginx.conf"
NGINX_DEST="/etc/nginx/sites-available/www.craiova.dev"
SITE_HOST="www.craiova.dev"
SITE_URL="https://$SITE_HOST"
STATE="${XDG_STATE_HOME:-$HOME/.local/state}/craiova.dev"
TMP="" COMMIT="none" TOTAL_MS=0
NGINX_PENDING="" # set while a new nginx config is in place but not loaded yet

# su and some ssh setups leave this unset, which hides the user's systemd
if [ -z "${XDG_RUNTIME_DIR:-}" ] && [ -d "/run/user/$(id -u)" ]; then
    export XDG_RUNTIME_DIR="/run/user/$(id -u)"
fi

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
    if [ -n "$SKIP_API" ]; then return; fi
    if [ ! -x "$GO" ]; then
        say "${RED}✗ no Go at $GO${OFF}, so nothing was deployed"
        say "  set GO=/path/to/go, or SKIP_API=1 for the static site alone"
        exit 1
    fi
    if ! systemctl --user show-environment >/dev/null 2>&1; then
        say "${RED}✗ no systemd user session for $(id -un)${OFF}, so nothing was deployed"
        say "  once, as root: loginctl enable-linger $(id -un)"
        exit 1
    fi
    if ! mkdir -p "$APP_DIR/bin" "$DATA_DIR" "$(dirname "$UNIT_DEST")"; then
        say "${RED}✗ $(id -un) can't make folders in $APP_DIR${OFF}, so nothing was deployed"
        exit 1
    fi
    chmod 700 "$DATA_DIR"
}

# quietly runs a command and shows what it said only when it fails
quietly() {
    if ! "$@" >"$TMP/out" 2>&1; then sed 's/^/    /' "$TMP/out"; exit 1; fi
}

run_tests() {
    quietly "$GO" -C "$DEPLOY_DIR" vet ./...
    # -count=1, because Go would reuse a pass from before a change outside the module
    quietly "$GO" -C "$DEPLOY_DIR" test -count=1 ./...
    say "  pages are current and the cookbooks compile"
    quietly "$GO" -C "$PROJECT_DIR/server" vet ./...
    quietly "$GO" -C "$PROJECT_DIR/server" test -count=1 ./...
    say "  craiovad passes"
}

# Built beside the old one and moved over it, so there's always a whole binary
build_api() {
    # No commit in the binary, so a deploy that only changes pages leaves the chat running
    CGO_ENABLED=0 quietly "$GO" -C "$PROJECT_DIR/server" build -buildvcs=false -trimpath -ldflags='-s -w' -o "$BIN.new" .
    if cmp -s "$BIN.new" "$BIN"; then
        rm -f "$BIN.new"
        say "  binary unchanged"
    else
        mv "$BIN.new" "$BIN"
        RESTART=1
        say "  new binary, build $(sha256sum "$BIN" | cut -c1-12)"
    fi
}

start_api() {
    sed -e "s#@BIN@#$BIN#g" -e "s#@ADDR@#$API_ADDR#g" -e "s#@DATA@#$DATA_DIR#g" -e "s#@PUBLIC@#$DEST_DIR#g" \
        "$DEPLOY_DIR/$SERVICE.service" >"$TMP/unit"
    if ! cmp -s "$TMP/unit" "$UNIT_DEST"; then
        cp "$TMP/unit" "$UNIT_DEST"
        quietly systemctl --user daemon-reload
        quietly systemctl --user enable "$SERVICE"
        RESTART=1
        say "  service file installed"
    fi
    if [ -n "$RESTART" ] || ! systemctl --user is-active --quiet "$SERVICE"; then
        quietly systemctl --user restart "$SERVICE"
        say "  restarted"
    else
        say "  unchanged, left running"
    fi
    if [ "$(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null)" != "yes" ]; then
        say "  ${ORANGE}it won't start at boot until, once as root: loginctl enable-linger $(id -un)${OFF}"
    fi
    # The answer has the hash of the binary that gives it, so an old process
    # still holding the port doesn't pass
    local want got="" try
    want="$(sha256sum "$BIN" | cut -c1-12)"
    for try in {1..20}; do
        got="$(curl -fsS --noproxy '*' --max-time 2 "http://$API_ADDR/api/health" 2>/dev/null | sed -n 's/.*"build":"\([0-9a-f]*\)".*/\1/p' || true)"
        if [ "$got" = "$want" ]; then say "  answering, build $got"; return; fi
        sleep 0.25
    done
    say "  ${RED}✗${OFF} build $want isn't answering on $API_ADDR (got ${got:-nothing})"
    say "    journalctl --user -u $SERVICE -n 30"
    exit 1
}

sync_files() {
    local item name new=0 changed=0 removed=0
    rsync -a --checksum --delete --exclude='package.json' --out-format='%i %n' \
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
    # craiovad reads these when it starts, for the MCP tools
    if grep -qE '\.(json|md)$' "$TMP/rsync"; then RESTART=1; fi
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
# It has a name of its own because nginx answers curl's with the page for terminals.
page_ok() {
    local got header
    got="$(curl -sS --noproxy '*' --max-time 10 -A "${AGENT:-craiova-deploy}" --resolve "$SITE_HOST:443:127.0.0.1" -D "$TMP/headers" -o "$TMP/body" \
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
    check_page /ro/games 200 "$SRC_DIR/ro/games.html" "a page in Romanian"
    check_page "/no-such-page-$RANDOM" 404 "$SRC_DIR/error/404.html" "a page that doesn't exist"
    AGENT="curl/8" check_page / 200 "$SRC_DIR/term.txt" "what curl gets"
    if [ -z "$SKIP_API" ]; then
        curl -fsS --noproxy '*' "http://$API_ADDR/api/health" >"$TMP/health"
        check_page /api/health 200 "$TMP/health" "craiovad, through nginx"
        curl -fsS --noproxy '*' "http://$API_ADDR/mcp/server-card" >"$TMP/card"
        check_page /mcp/server-card 200 "$TMP/card" "the MCP server's card"
    fi
}

# list_mcp puts the MCP server in the official registry the first time, and again when its version
# goes up. The registry being down is no reason to fail a deploy.
list_mcp() {
    if ! "$BIN" registry -data "$DATA_DIR" publish >"$TMP/registry" 2>&1; then
        say "  ${ORANGE}not listed, and the next deploy tries again${OFF}"
    fi
    cat "$TMP/registry"
}

# changed_urls turns rsync's list into addresses. It goes by the Markdown copies, because the HTML
# changes with every new stylesheet and the copies only when the text does.
changed_urls() {
    sed -n 's#^>f[^ ]* \(.*\)\.md$#/\1#p' "$1" | grep -v '/SKILL$' | sed 's#/index$#/#' | sort -u | head -n 1000 || true
}

# tell_search tells Bing, Yandex, Seznam and the others on indexnow.org which pages changed. Google
# isn't one of them and reads sitemap.xml. The key isn't a secret, it's a public file.
tell_search() {
    local urls key list="" u code
    urls="$(changed_urls "$TMP/rsync")"
    if [ -z "$urls" ]; then say "  no text changed"; return; fi
    key="$(cat "$SRC_DIR/indexnow.txt")"
    for u in $urls; do list="$list,\"$SITE_URL$u\""; done
    code="$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json; charset=utf-8' https://api.indexnow.org/indexnow \
        -d "{\"host\":\"$SITE_HOST\",\"key\":\"$key\",\"keyLocation\":\"$SITE_URL/indexnow.txt\",\"urlList\":[${list#,}]}" 2>/dev/null || true)"
    case "$code" in
        200 | 202) say "  told IndexNow about $(plural "$(echo "$urls" | wc -l)" page)" ;;
        *) say "  ${ORANGE}IndexNow answered ${code:-nothing}, and the sitemap has the changes anyway${OFF}" ;;
    esac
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

    if [ -z "$SKIP_API" ]; then
        step "test"
        run_tests
        step "build craiovad"
        build_api
    fi
    step "sync files"
    sync_files
    if [ -z "$SKIP_API" ]; then
        step "craiovad"
        start_api
    fi
    step "nginx"
    update_nginx
    step "check the live site"
    check_site
    step "get found"
    if [ -z "$SKIP_API" ]; then list_mcp; fi
    tell_search
}

# The whole script is read before it runs, so a pull can replace this file safely
main "$@"
exit
