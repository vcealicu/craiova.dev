---
title: Deploy a Go service without sudo
description: One script, one unprivileged user, a systemd user unit and an nginx config that puts itself back when it's broken.
needs: Linux with systemd and nginx, Go 1.22 or later, 20 minutes
updated: 2026-12-26
---

A deploy script that asks for a password gets run by hand, and a script that's run by hand gets skipped. This one runs as the user that owns the site and never prompts. It's the pattern behind [layer8report.com](https://github.com/vcealicu/layer8report) and this site.

## Once, as root

Make the user, give it the web root and let it write its own nginx files. The last line keeps its services running when nobody is logged in.

```sh
useradd --create-home --shell /bin/bash coder
install -d -o coder -g coder /var/www/example.com
touch /etc/nginx/sites-available/example.com
chown coder /etc/nginx/sites-available/example.com
ln -s ../sites-available/example.com /etc/nginx/sites-enabled/
loginctl enable-linger coder
```

Reloading nginx is the one thing left that needs a right. A polkit rule grants that and only that.

```js
// /etc/polkit-1/rules.d/50-coder-nginx.rules
polkit.addRule(function (action, subject) {
  if (action.id == "org.freedesktop.systemd1.manage-units" &&
      action.lookup("unit") == "nginx.service" &&
      action.lookup("verb") == "reload" &&
      subject.user == "coder") {
    return polkit.Result.YES;
  }
});
```

Whoever can write an nginx config can make nginx read files, so treat `coder` as trusted with this machine's websites. It isn't a sandbox.

## The unit

It goes in `~/.config/systemd/user/example.service`. `%h` is the home directory.

```ini
[Unit]
Description=example.com
After=network.target

[Service]
ExecStart=/var/www/example.com/bin/exampled -addr 127.0.0.1:48810 -data /var/www/example.com/data
Restart=on-failure
RestartSec=2
Environment=GOMEMLIMIT=48MiB
MemoryMax=96M
NoNewPrivileges=true
LockPersonality=true
RestrictSUIDSGID=true
MemoryDenyWriteExecute=true

[Install]
WantedBy=default.target
```

I left the mount options (`ProtectSystem`, `PrivateTmp`) out on purpose. In a user unit they need unprivileged user namespaces, and on a machine where those are off the service doesn't start.

## A health check that knows which build it is

A plain check passes when the old process is still holding the port. So the service answers with the hash of its own binary, and the script knows which hash it just built.

```go
// file: main.go
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"time"
)

func buildID() string {
	path, err := os.Executable()
	if err != nil {
		return "unknown"
	}
	f, err := os.Open(path)
	if err != nil {
		return "unknown"
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "unknown"
	}
	return hex.EncodeToString(h.Sum(nil))[:12]
}

func main() {
	addr := flag.String("addr", "127.0.0.1:48810", "listen address")
	flag.Parse()

	build := buildID() // once, at start: the file on disk may be replaced later
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, build)
	})

	srv := &http.Server{Addr: *addr, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Printf("build %s on %s", build, *addr)
	log.Fatal(srv.ListenAndServe())
}
```

## The script

```sh
#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

APP=/var/www/example.com
ADDR=127.0.0.1:48810
SITE=/etc/nginx/sites-available/example.com
UNIT="$HOME/.config/systemd/user/example.service"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"

# 1. build and test first, so a broken build changes nothing
go vet ./... && go test ./...
mkdir -p "$APP/bin" "$APP/data" "$(dirname "$UNIT")"
CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o "$APP/bin/exampled.new" .
want=$(sha256sum "$APP/bin/exampled.new" | cut -c1-12)

restart=0
if cmp -s "$APP/bin/exampled.new" "$APP/bin/exampled"; then
    rm "$APP/bin/exampled.new"; echo "[-] binary unchanged"
else
    mv "$APP/bin/exampled.new" "$APP/bin/exampled"; restart=1; echo "[+] binary $want"
fi

# 2. the unit
if ! cmp -s deploy/example.service "$UNIT"; then
    cp deploy/example.service "$UNIT"
    systemctl --user daemon-reload
    systemctl --user enable example
    restart=1; echo "[+] unit"
fi
[ "$restart" = 0 ] || systemctl --user restart example

# 3. nginx, with a way back
if ! cmp -s deploy/nginx.conf "$SITE"; then
    cp "$SITE" /tmp/site.bak
    cat deploy/nginx.conf > "$SITE"
    if nginx -t 2>/tmp/nginx.out; then
        systemctl reload nginx; echo "[+] nginx reloaded"
    else
        cat /tmp/site.bak > "$SITE"; cat /tmp/nginx.out
        echo "[x] nginx config refused, the old one is back"; exit 1
    fi
fi

# 4. the build that answers has to be the build we made
for _ in $(seq 20); do
    got=$(curl -fsS "http://$ADDR/healthz" 2>/dev/null || true)
    [ "$got" = "$want" ] && { echo "[ok] $want is live"; exit 0; }
    sleep 0.5
done
echo "[x] expected $want, got ${got:-nothing}"; exit 1
```

`nginx -t` as an ordinary user can complain that it can't read the TLS keys. If yours does, add the user to a group that can read them, or let the reload do the checking, since nginx keeps the old config when a new one fails to load.

## What goes wrong

- **`Failed to connect to bus`.** You came in through `su` or a cron job, so `XDG_RUNTIME_DIR` is empty. The export at the top fixes it if lingering is on.
- **Port in use after a restart.** Something started by hand is still there. `ss -ltnp | grep 48810` says what.
- **`.dev` domains.** Browsers only open them over HTTPS (the whole ending is on the HSTS preload list), so get the certificate before you test in a browser.
