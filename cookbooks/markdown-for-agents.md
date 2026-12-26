---
title: One URL for people, agents and curl
description: The same address answers with HTML, Markdown or coloured text, depending on who asks.
needs: Go 1.22 or later, or any server where you can read a header
updated: 2026-12-26
---

Try `curl craiova.dev`. You get a carpet and a menu, because a terminal can't do much with 40 KB of HTML. An agent that sends `Accept: text/markdown` gets the page as Markdown, and a browser gets the site. HTTP has had content negotiation since the nineties, and agents are the first visitors in a long time to need it.

## Deciding who's asking

```go
// file: main.go
package main

import (
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"
)

type format int

const (
	html format = iota
	markdown
	ansi
)

func negotiate(r *http.Request) format {
	accept := r.Header.Get("Accept")
	if strings.Contains(accept, "text/markdown") {
		return markdown
	}
	if strings.Contains(accept, "text/html") {
		return html
	}
	// curl and wget send Accept: */* and say who they are
	ua := strings.ToLower(r.UserAgent())
	for _, cli := range []string{"curl/", "wget/", "httpie/"} {
		if strings.HasPrefix(ua, cli) {
			return ansi
		}
	}
	return html
}

func home(w http.ResponseWriter, r *http.Request) {
	// Without this a cache hands one visitor's format to the next.
	w.Header().Set("Vary", "Accept, User-Agent")
	w.Header().Set("Link", `</llms.txt>; rel="help"`)
	switch negotiate(r) {
	case markdown:
		w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
		fmt.Fprintln(w, "# craiova.dev\n\nA directory for developers in Craiova.")
	case ansi:
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		fmt.Fprintln(w, "\x1b[1;33mcraiova.dev\x1b[0m\nA directory for developers in Craiova.")
	default:
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprintln(w, "<!doctype html><title>craiova.dev</title><h1>craiova.dev</h1>")
	}
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", home)
	srv := &http.Server{Addr: "127.0.0.1:48812", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(srv.ListenAndServe())
}
```

## The port 80 problem

`curl craiova.dev` goes to port 80, which normally answers with a redirect that curl doesn't follow. So port 80 redirects browsers and answers terminals itself. `proxy_pass` inside an nginx `if` works until you add a second directive next to it, and the usual way round is a status code nobody uses.

```nginx
map $http_user_agent $is_cli {
    default                0;
    "~*^(curl|wget|httpie)/" 1;
}

server {
    listen 80;
    server_name craiova.dev www.craiova.dev;
    error_page 418 = @cli;

    location / {
        if ($is_cli) { return 418; }
        return 301 https://www.craiova.dev$request_uri;
    }
    location @cli {
        proxy_pass http://127.0.0.1:48812;
        proxy_set_header Host $host;
    }
}
```

That page goes out unencrypted, so keep it to things nobody would paste into a shell. The install commands here all say `https`.

## Give every page a twin

Negotiation is easy to miss, so I'd ship plain URLs too. `/skills` has `/skills.md`, both from the same source, and `/llms.txt` links to the Markdown ones. If you only do one of the two, do the plain URLs. An agent can guess a `.md`, and it can't guess a header.

## Check it

```sh
curl -s localhost:48812/
curl -s -H 'Accept: text/markdown' localhost:48812/
curl -s -H 'Accept: text/html' localhost:48812/
```
