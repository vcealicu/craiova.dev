---
title: An MCP server in standard library Go
description: Streamable HTTP, stateless, no SDK. Under 150 lines, one tool included.
needs: Go 1.22 or later
updated: 2026-12-26
---

An MCP server that only answers tool calls is JSON-RPC over POST. You need `initialize`, `tools/list`, `tools/call`, `ping`, and a 202 for notifications. There's no session to keep, so it scales like any other handler. The one on this site is the same idea with more tools, at `https://www.craiova.dev/mcp`.

## The server

```go
// file: main.go
package main

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"
)

// Newest first. A client asking for one of these gets it back, anyone else gets the newest.
var protocols = []string{"2025-11-25", "2025-06-18", "2025-03-26"}

type request struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type response struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

var tools = []map[string]any{{
	"name":        "craiova_time",
	"title":       "Time in Craiova",
	"description": "The current local time in Craiova, Romania. Takes no arguments.",
	"inputSchema": map[string]any{"type": "object", "properties": map[string]any{}, "additionalProperties": false},
	"annotations": map[string]any{"readOnlyHint": true, "openWorldHint": false},
}}

func text(s string, isError bool) map[string]any {
	return map[string]any{
		"content": []any{map[string]any{"type": "text", "text": s}},
		"isError": isError,
	}
}

func call(name string) (any, *rpcError) {
	if name != "craiova_time" {
		return nil, &rpcError{-32602, "unknown tool " + name}
	}
	loc, err := time.LoadLocation("Europe/Bucharest")
	if err != nil {
		// The tool ran and failed, so it's a result the model can read, not a protocol error.
		return text("no time zone data on this server", true), nil
	}
	return text(time.Now().In(loc).Format("Monday 15:04"), false), nil
}

func dispatch(req request) (any, *rpcError) {
	switch req.Method {
	case "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(req.Params, &p)
		if !slices.Contains(protocols, p.ProtocolVersion) {
			p.ProtocolVersion = protocols[0]
		}
		return map[string]any{
			"protocolVersion": p.ProtocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": "craiova-time", "version": "1.0.0"},
		}, nil
	case "ping":
		return map[string]any{}, nil
	case "tools/list":
		return map[string]any{"tools": tools}, nil
	case "tools/call":
		var p struct {
			Name string `json:"name"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return nil, &rpcError{-32602, "tools/call needs a name"}
		}
		return call(p.Name)
	}
	return nil, &rpcError{-32601, "method not found: " + req.Method}
}

func mcp(w http.ResponseWriter, r *http.Request) {
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		http.Error(w, "send application/json", http.StatusUnsupportedMediaType)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<10))
	if err != nil {
		http.Error(w, "64 KB at most", http.StatusRequestEntityTooLarge)
		return
	}
	var req request
	resp := response{JSONRPC: "2.0", ID: json.RawMessage("null")}
	status := http.StatusOK
	if err := json.Unmarshal(body, &req); err != nil {
		status, resp.Error = http.StatusBadRequest, &rpcError{-32700, "parse error"}
	} else if len(req.ID) == 0 { // a notification gets no answer
		w.WriteHeader(http.StatusAccepted)
		return
	} else {
		resp.ID = req.ID
		resp.Result, resp.Error = dispatch(req)
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(resp)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /mcp", mcp) // any other method gets a 405 from the mux
	srv := &http.Server{Addr: "127.0.0.1:48811", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(srv.ListenAndServe())
}
```

## Talk to it

```sh
curl -s http://127.0.0.1:48811/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"craiova_time"}}'
```

## Things that matter more than the code

- **The description is the interface.** The model reads it and nothing else. Say what comes back, what it costs and what it won't do.
- **Set the annotations.** `readOnlyHint` and `destructiveHint` decide whether a client asks its person first, and test harnesses skip a tool that doesn't say.
- **A failed tool is a result.** Return `isError` with a sentence the model can act on. Protocol errors are for a broken request.
- **Validate arguments yourself.** The schema is a hint to the model. Nobody checked it before it got to you.
- **Binding to localhost for a desktop client?** Check the `Origin` header as well, because a web page can send requests to localhost.
- **Do you need one?** If every tool is a GET with a stable URL, a good `/llms.txt` does the same job with nothing to install.
