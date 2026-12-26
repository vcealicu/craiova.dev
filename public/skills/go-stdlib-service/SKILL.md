---
name: go-stdlib-service
description: Use when building or reviewing a small web service or API in Go. Standard library only, one binary, files on disk before a database, hard limits on everything a stranger can grow.
---

# Go service, standard library only

Build the smallest service that does the job and still stands up on its own. This is how the servers behind craiova.dev, layer8report.com and the Anchor lab are put together.

## Shape

- One module, one binary, no `go.sum`. If a dependency looks necessary, write down what it saves and how many lines it would take to do without it. Most of the time the answer is under 200.
- `net/http` with the pattern router (`mux.HandleFunc("GET /things/{id}", ...)`). No framework.
- Static files, templates and content go in with `//go:embed`, so deploying is copying one file.
- Configuration is flags with working defaults. Secrets come from the environment or a file outside the repo, never from a flag, because flags show up in `ps`.
- Listen on `127.0.0.1`. nginx does TLS and faces the internet.

## Always set

```go
srv := &http.Server{
	Addr:              *addr,
	Handler:           mux,
	ReadHeaderTimeout: 5 * time.Second,
	ReadTimeout:       10 * time.Second,
	WriteTimeout:      20 * time.Second,
	IdleTimeout:       60 * time.Second,
	MaxHeaderBytes:    16 << 10,
}
```

- `http.MaxBytesReader` on every body, sized to the largest honest request.
- A cap on every map, slice or table keyed by something a client sends. Decide what gets evicted.
- Shut down on SIGINT and SIGTERM with `srv.Shutdown` and a deadline, then flush.
- `GOMEMLIMIT` in the unit file, a bit under the systemd `MemoryMax`.

## State

1. Nothing, if it can be worked out again.
2. A file. JSON written to a temporary name, synced, then renamed over the old one. Or JSON Lines, append only.
3. Postgres, when there are joins or more than one writer.
4. Redis, when something has to be shared between processes and is allowed to vanish.

## Errors

Wrap with context once, at the place that knows what was being attempted (`fmt.Errorf("load scores: %w", err)`). Log at the edge. The client gets a short sentence and a status code that means what it says, never the wrapped error.

## Tests

- Test through `httptest` against the real mux, so routing is covered too.
- One test for every limit. Send one more than allowed and check it is refused.
- If the docs and the code can disagree, write a test that fails when they do.
- Finish with `go vet ./...`, `go test -race ./...` and `gofmt -l .`, and all three print nothing worrying.

## Before calling it done

Say what happens when the disk is full, when the process is killed in the middle of a write, and when somebody sends 10,000 requests. If the answer to any of them is "not sure", go and look.
