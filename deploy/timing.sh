# deploy/timing.sh: timestamps, step timings and the deploy log. Sourced by
# deploy.sh, bash only.
#
#   say "text"      a line with the time in front
#   step "name"     ends the step before it and starts this one
#   step_done       ends the last step
#
# Every step's time goes in $STATE/times.tsv, one line per step per deploy:
#   <UTC time> <commit> <step> <milliseconds> <done|failed>
# What a step "usually" takes is the median of its last five finished runs.

TIMES="$STATE/times.tsv"
LOG="$STATE/deploys.log"
KEEP_TIMES=50 # deploys kept in times.tsv
KEEP_LOG=500  # deploys kept in deploys.log

STEP="" STEP_T0=0 STEP_USUAL=0 DEPLOY_T0=0 DEPLOY_USUAL=0
STEP_NAMES=() STEP_MS=() STEP_USUALS=() STEP_ENDS=()

DIM="" BOLD="" GREEN="" ORANGE="" RED="" OFF=""
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != "dumb" ]; then
    DIM=$'\033[2m' BOLD=$'\033[1m' GREEN=$'\033[38;5;43m' ORANGE=$'\033[38;5;214m' RED=$'\033[38;5;203m' OFF=$'\033[0m'
fi

now_ms() { local t=${EPOCHREALTIME/[.,]/}; echo $((t / 1000)); }

say() { printf '%s%(%Y-%m-%d %H:%M:%S)T%s  %s\n' "$DIM" -1 "$OFF" "$*"; }

# fmt_ms 340 → 340ms, 1240 → 1.2s, 63000 → 1m03s
fmt_ms() {
    if [ "$1" -lt 1000 ]; then printf '%dms' "$1"
    elif [ "$1" -lt 60000 ]; then printf '%d.%ds' $(($1 / 1000)) $(($1 % 1000 / 100))
    else printf '%dm%02ds' $(($1 / 60000)) $(($1 % 60000 / 1000)); fi
}

# usual_ms <step>: the median of its last five finished runs, 0 with none
usual_ms() {
    [ -f "$TIMES" ] || { echo 0; return; }
    awk -F'\t' -v k="$1" '$3 == k && $5 == "done" { print $4 }' "$TIMES" | tail -n 5 | sort -n |
        awk '{ v[NR] = $1 } END { print NR ? v[int((NR + 1) / 2)] : 0 }'
}

# sparkline: the totals of the last 12 finished deploys, oldest first
sparkline() {
    [ -f "$TIMES" ] || return 0
    awk -F'\t' '$3 == "total" && $5 == "done" { print $4 }' "$TIMES" | tail -n 12 |
        awk '{ v[NR] = $1; if (NR == 1 || $1 < lo) lo = $1; if ($1 > hi) hi = $1 }
            END { if (NR < 2) exit
                split("▁ ▂ ▃ ▄ ▅ ▆ ▇ █", b, " ")
                for (i = 1; i <= NR; i++) printf "%s", b[hi == lo ? 4 : 1 + int((v[i] - lo) * 7 / (hi - lo))] }'
}

# compared <ms> <usual>: "as usual" within 20% or 200ms of it, whichever is wider
compared() {
    local diff=$(($1 - $2)) slack=$(($2 / 5))
    [ "$2" -gt 0 ] || return 0
    [ "$slack" -lt 200 ] && slack=200
    if [ "$diff" -gt "$slack" ]; then printf '%s, %s slower than usual%s' "$ORANGE" "$(fmt_ms "$diff")" "$OFF"
    elif [ "$diff" -lt "-$slack" ]; then printf '%s, %s faster than usual%s' "$GREEN" "$(fmt_ms $((-diff)))" "$OFF"
    else printf ', as usual'; fi
}

# keep_step <done|failed>: closes the running step and remembers its time
keep_step() {
    local ms=$(($(now_ms) - STEP_T0))
    STEP_NAMES+=("$STEP") STEP_MS+=("$ms") STEP_USUALS+=("$STEP_USUAL") STEP_ENDS+=("$1")
    if [ "$1" = "done" ]; then
        say "  ${GREEN}✓${OFF} $(fmt_ms "$ms")$(compared "$ms" "$STEP_USUAL")"
    else
        say "  ${RED}✗ failed after $(fmt_ms "$ms")${OFF}"
    fi
    STEP=""
}

step_done() { if [ -n "$STEP" ]; then keep_step "done"; fi; }

step() {
    step_done
    STEP_USUAL=$(usual_ms "$1")
    local usual=""
    [ "$STEP_USUAL" -gt 0 ] && usual=" ${DIM}(usually $(fmt_ms "$STEP_USUAL"))${OFF}"
    say "${BOLD}> $1${OFF}$usual"
    STEP="$1" STEP_T0=$(now_ms)
}

clock_start() {
    local spark=""
    DEPLOY_T0=$(now_ms)
    DEPLOY_USUAL=$(usual_ms total)
    if [ "$DEPLOY_USUAL" -gt 0 ]; then
        spark="$(sparkline)"
        say "${BOLD}> deploying $1${OFF}, usually takes $(fmt_ms "$DEPLOY_USUAL")${spark:+   recent: $spark}"
    else
        say "${BOLD}> deploying $1${OFF}, the first timed run"
    fi
}

# clock_stop <status> <commit>: prints the timings and adds them to times.tsv
clock_stop() {
    local total=$(($(now_ms) - DEPLOY_T0)) end="done" at i usual tmp
    [ "$1" -eq 0 ] || end="failed"
    at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo ""
    say "${BOLD}> timings${OFF}"
    for i in "${!STEP_NAMES[@]}"; do
        usual=""
        [ "${STEP_USUALS[$i]}" -gt 0 ] && usual="usually $(fmt_ms "${STEP_USUALS[$i]}")"
        [ "${STEP_ENDS[$i]}" = "done" ] || usual="${RED}failed here${OFF}"
        printf '  %7s  %-22s %s\n' "$(fmt_ms "${STEP_MS[$i]}")" "${STEP_NAMES[$i]}" "$usual"
        printf '%s\t%s\t%s\t%s\t%s\n' "$at" "$2" "${STEP_NAMES[$i]}" "${STEP_MS[$i]}" "${STEP_ENDS[$i]}" >>"$TIMES"
    done
    printf '%s\t%s\ttotal\t%s\t%s\n' "$at" "$2" "$total" "$end" >>"$TIMES"
    usual=""
    [ "$DEPLOY_USUAL" -gt 0 ] && usual="usually $(fmt_ms "$DEPLOY_USUAL")"
    printf '  %7s  %s%-22s%s %s\n' "$(fmt_ms "$total")" "$BOLD" "total" "$OFF" "$usual"
    TOTAL_MS=$total

    tmp="$(mktemp)"
    awk -F'\t' -v keep="$KEEP_TIMES" 'NR == FNR { if ($3 == "total") n++; next }
        { if (seen >= n - keep) print; if ($3 == "total") seen++ }' "$TIMES" "$TIMES" >"$tmp" && cat "$tmp" >"$TIMES"
    rm -f "$tmp"
}

# show_times is --times: every step's usual, fastest, slowest and last time
show_times() {
    local name ms lo hi last n
    if [ ! -s "$TIMES" ]; then echo "no timed deploys yet"; return; fi
    printf '  %-22s %5s %8s %8s %8s %8s\n' step runs usual fastest slowest last
    while IFS= read -r name; do
        n=0 lo=0 hi=0 last=0
        while IFS= read -r ms; do
            n=$((n + 1)) last=$ms
            if [ "$n" -eq 1 ] || [ "$ms" -lt "$lo" ]; then lo=$ms; fi
            if [ "$ms" -gt "$hi" ]; then hi=$ms; fi
        done < <(awk -F'\t' -v k="$name" '$3 == k && $5 == "done" { print $4 }' "$TIMES")
        printf '  %-22s %5d %8s %8s %8s %8s\n' "$name" "$n" "$(fmt_ms "$(usual_ms "$name")")" "$(fmt_ms "$lo")" "$(fmt_ms "$hi")" "$(fmt_ms "$last")"
    done < <(awk -F'\t' '$5 == "done" && !($3 in s) { s[$3] = 1; if ($3 == "total") t = 1; else print $3 } END { if (t) print "total" }' "$TIMES")
    echo "  recent deploys, oldest first: $(sparkline)"
}

# log_deploy <result>: adds a deploy to the top of the log, with what it brought on stdin
log_deploy() {
    local tmp
    tmp="$(mktemp)"
    {
        printf '%(%Y-%m-%d %H:%M:%S)T  %s\n' -1 "$1"
        sed 's/^/    /'
        cat "$LOG" 2>/dev/null || true
    } | awk -v keep="$KEEP_LOG" '/^[^ ]/ { n++ } n <= keep' >"$tmp"
    cat "$tmp" >"$LOG"
    rm -f "$tmp"
}

# show_log is --log: the last 20 deploys, newest first
show_log() {
    if [ ! -s "$LOG" ]; then echo "no deploys logged yet"; return; fi
    awk '/^[^ ]/ { n++ } n <= 20' "$LOG"
}
