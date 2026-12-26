---
name: no-sudo-deploy
description: Use when writing or changing a deploy script for a site or service on a single Linux server. One script, run as an unprivileged user, never asks for a password, safe to run twice.
---

# Deploy without sudo

One `deploy/deploy.sh`, run as the user that owns the site. It never prompts. The full walk-through is the cookbook [Deploy a Go service without sudo](https://www.craiova.dev/cookbooks/go-service-no-sudo).

## Rules

1. `set -euo pipefail` on the first line that matters.
2. Build and test before touching anything live. A broken build changes nothing.
3. Write the new binary beside the old one and `mv` it into place. A rename on the same filesystem is atomic.
4. Compare before acting. Restart only if the binary or the unit changed, reload nginx only if its config changed. Print which ones were left alone.
5. The service is a systemd user unit (`systemctl --user`). No root, and it survives logout once lingering is on.
6. Test the nginx config with `nginx -t` before reloading. If it fails, put the previous file back.
7. Health check the build that was just made. A stale process holding the port answers a plain check, so the health endpoint returns the hash of its own binary and the script compares it.
8. Where a step needs rights the user lacks, print the one command to run by hand and carry on. Never call `sudo` in a way that can prompt.
9. Exit non-zero if anything marked as an error was printed.

## Output

One line for each thing, saying what happened to it.

```
[⚙] built craiovad
[-] nginx unchanged
[⚡] restarted craiova-dev
[✓] healthy, build 3fa1c09be2d4
```

## Review checklist

- Run it twice in a row. The second run does nothing and says so.
- Break the nginx config on purpose. The old one is still serving afterwards.
- Kill it halfway. The site is still up.
- `grep -n sudo deploy.sh` finds nothing outside a printed hint.
