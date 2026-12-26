---
title: Run code a model wrote
description: One systemd unit gives a program its own user, no network and a time limit. No Docker, no VM.
needs: Linux with systemd 252 or later, root once to install the unit
updated: 2026-12-26
---

If an agent writes a program and you run it, you're running a stranger's program. The [Anchor lab](https://github.com/Anchor-Terminal/anchorlab) does this all day, so each program gets a cell. A cell is a systemd unit started for one job, as a user made for that job, with no network, and gone afterwards.

## Try it by hand first

`systemd-run` makes a throwaway unit, so you can see what each option takes away before you write any file. As root, this opens a shell inside one.

```sh
systemd-run --pty --wait --collect \
  -p DynamicUser=yes -p PrivateNetwork=yes -p PrivateTmp=yes \
  -p ProtectSystem=strict -p ProtectHome=yes -p NoNewPrivileges=yes \
  -p MemoryMax=512M -p TasksMax=64 -p RuntimeMaxSec=60 \
  /bin/bash
```

Then look around. `ping 1.1.1.1` has no route, `ls /home` is empty, `touch /etc/x` is refused, and a minute later you're thrown out.

## The real unit

A socket starts one copy of the service for each connection. Your harness connects, sends the program down the socket and reads the output back. The harness can't pass the cell any options, so a harness that has been talked into something can't weaken one.

```ini
# /etc/systemd/system/cell.socket
[Socket]
ListenStream=/run/cell.sock
SocketUser=harness
SocketMode=0600
Accept=yes
MaxConnections=4

[Install]
WantedBy=sockets.target
```

```ini
# /etc/systemd/system/cell@.service
[Unit]
Description=Cell %i
CollectMode=inactive-or-failed

[Service]
ExecStart=/usr/local/bin/cell
StandardInput=socket
StandardOutput=socket
StandardError=journal
Environment=HOME=/tmp

DynamicUser=yes
PrivateNetwork=yes
RestrictAddressFamilies=none
PrivateTmp=yes
PrivateDevices=yes
PrivateUsers=yes
ProtectSystem=strict
ProtectHome=yes
ProtectProc=invisible
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
RestrictNamespaces=yes
RestrictSUIDSGID=yes
LockPersonality=yes
SystemCallArchitectures=native
SystemCallErrorNumber=EPERM
SystemCallFilter=@system-service
SystemCallFilter=~@privileged @resources

MemoryMax=1G
MemorySwapMax=0
TasksMax=128
LimitFSIZE=256M
RuntimeMaxSec=120
KillMode=control-group
OOMPolicy=kill
```

## The program inside

This is all `/usr/local/bin/cell` has to do. It reads a shell script until the client closes its side, runs it and writes back whatever it printed.

```go
// file: main.go
package main

import (
	"fmt"
	"io"
	"os"
	"os/exec"
)

const maxProgram = 256 << 10

func main() {
	src, err := io.ReadAll(io.LimitReader(os.Stdin, maxProgram+1))
	if err != nil || len(src) > maxProgram {
		fmt.Println("program too large or unreadable")
		os.Exit(1)
	}
	if err := os.WriteFile("/tmp/program.sh", src, 0o600); err != nil {
		fmt.Println("no room in /tmp:", err)
		os.Exit(1)
	}
	cmd := exec.Command("/bin/sh", "/tmp/program.sh")
	cmd.Dir = "/tmp"
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stdout
	if err := cmd.Run(); err != nil {
		fmt.Println("\nexit:", err)
	}
}
```

And from the harness, with `socat`.

```sh
echo 'id; ls /home; wget -T 2 -O- http://example.com' | socat -t 120 - UNIX-CONNECT:/run/cell.sock
```

## Giving it one tool

A program with no network can't do much, which is the idea. When it does need something from outside, let it ask the harness over the same socket (a line of JSON out, a line of JSON back) and have the harness decide. The program never holds a key, the harness counts and times every call, and a call you don't like is refused in one place.

## Check it

```sh
systemd-analyze verify /etc/systemd/system/cell@.service
systemd-analyze security cell@test.service
```

The second one scores the unit and lists what's still open. If the program dies with "operation not permitted", suspect the system call filter first.

## What this doesn't do

It's a Linux process on your kernel. A kernel bug gets out of it, and a VM would be harder to leave. I'm comfortable with it on a box that has nothing else on it and can't reach the rest of the network. I wouldn't put it on the machine with the family photos.
