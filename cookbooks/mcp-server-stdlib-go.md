---
title: An MCP server in standard library Go
description: Streamable HTTP, stateless, no SDK. Speaks the July 2026 protocol and the older ones, in under 200 lines with one tool.
needs: Go 1.22 or later
updated: 2026-12-27
---

An MCP server that only answers tool calls is JSON-RPC over POST. There's no session to keep, so it scales like any other handler.

There are two kinds of client. From version 2026-07-28 every request names its version in `_meta` and repeats it in the headers, there's no handshake, and `server/discover` says what the server can do. Older ones open with `initialize` and then send a notification, which gets a 202. Many clients are still the older kind, and in December 2026 the official registry tested servers that way too, so answer both. The one on this site is the same idea with more tools, at `https://www.craiova.dev/mcp`.

## The server

```go
// file: main.go
package main

import (
	"cmp"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"
)

const modern = "2026-07-28" // the first version without a handshake

// Newest first. A client asking for one of these gets it back, anyone else gets the newest.
var legacy = []string{"2025-11-25", "2025-06-18", "2025-03-26"}

var info = map[string]any{"name": "craiova-time", "version": "1.0.0"}

type request struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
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

func call(name string) (map[string]any, *rpcError) {
	if name != "craiova_time" {
		return nil, &rpcError{Code: -32602, Message: "unknown tool " + name}
	}
	loc, err := time.LoadLocation("Europe/Bucharest")
	if err != nil {
		// The tool ran and failed, so it's a result the model can read, not a protocol error.
		return text("no time zone data on this server", true), nil
	}
	return text(time.Now().In(loc).Format("Monday 15:04"), false), nil
}

// era says whether the request is from a version without a handshake. The headers repeat parts of
// the body for proxies to read, so a request where the two disagree is refused.
func era(h http.Header, req request) (bool, *rpcError) {
	var p struct {
		Name string `json:"name"`
		Meta struct {
			Version string `json:"io.modelcontextprotocol/protocolVersion"`
		} `json:"_meta"`
	}
	_ = json.Unmarshal(req.Params, &p)
	header := h.Get("MCP-Protocol-Version")
	asked := cmp.Or(p.Meta.Version, header)
	switch {
	case req.Method == "initialize", asked == "", slices.Contains(legacy, asked):
		return false, nil
	case asked != modern:
		return true, &rpcError{-32022, "Unsupported protocol version", map[string]any{"supported": append([]string{modern}, legacy...), "requested": asked}}
	case header != p.Meta.Version, h.Get("Mcp-Method") != req.Method, req.Method == "tools/call" && h.Get("Mcp-Name") != p.Name:
		return true, &rpcError{Code: -32020, Message: "Header mismatch: the MCP headers and the body don't say the same"}
	}
	return true, nil
}

func dispatch(req request, now bool) (map[string]any, *rpcError) {
	switch req.Method {
	case "server/discover":
		if now {
			return map[string]any{"supportedVersions": append([]string{modern}, legacy...), "capabilities": map[string]any{"tools": map[string]any{}}, "ttlMs": 3600000, "cacheScope": "public"}, nil
		}
	case "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(req.Params, &p)
		if !slices.Contains(legacy, p.ProtocolVersion) {
			p.ProtocolVersion = legacy[0]
		}
		return map[string]any{
			"protocolVersion": p.ProtocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      info,
		}, nil
	case "ping": // gone from the new version, but harmless
		return map[string]any{}, nil
	case "tools/list": // the last two say how long a client can keep the list, and older ones ignore them
		return map[string]any{"tools": tools, "ttlMs": 3600000, "cacheScope": "public"}, nil
	case "tools/call":
		var p struct {
			Name string `json:"name"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return nil, &rpcError{Code: -32602, Message: "tools/call needs a name"}
		}
		return call(p.Name)
	}
	return nil, &rpcError{Code: -32601, Message: "method not found: " + req.Method}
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
		status, resp.Error = http.StatusBadRequest, &rpcError{Code: -32700, Message: "parse error"}
	} else if len(req.ID) == 0 { // a notification gets no answer
		w.WriteHeader(http.StatusAccepted)
		return
	} else {
		resp.ID = req.ID
		now, bad := era(r.Header, req)
		if bad != nil {
			status, resp.Error = http.StatusBadRequest, bad
		} else if result, bad := dispatch(req, now); bad != nil {
			resp.Error = bad
			if now && bad.Code == -32601 {
				status = http.StatusNotFound
			}
		} else {
			if now {
				result["resultType"] = "complete"
				result["_meta"] = map[string]any{"io.modelcontextprotocol/serverInfo": info}
			}
			resp.Result = result
		}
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

That's how an older client asks. One from after July 2026 sends this

```sh
curl -s http://127.0.0.1:48811/mcp -H 'Content-Type: application/json' \
  -H 'MCP-Protocol-Version: 2026-07-28' -H 'Mcp-Method: server/discover' \
  -d '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}'
```

A tool whose name isn't plain ASCII arrives in `Mcp-Name` as base64, so decode it before comparing or keep the names plain.

## Let it be found

- **The official registry** is at `registry.modelcontextprotocol.io`, and most directories copy it. You prove you own `example.com` with a public key at `https://example.com/.well-known/mcp-registry-auth`, on the bare domain and without a redirect, and then you can publish `com.example/anything`.
- **A server card** at `/mcp/server-card` has the name, the version and the protocol versions, so a client can look before it connects.

[registry.go](https://github.com/vcealicu/craiova.dev/blob/main/server/registry.go) in this site's repository does both.

## Things that matter more than the code

- **The description is the interface.** The model reads it and nothing else. Say what comes back, what it costs and what it won't do.
- **Set the annotations.** `readOnlyHint` and `destructiveHint` decide whether a client asks its person first, and test harnesses skip a tool that doesn't say.
- **A failed tool is a result.** Return `isError` with a sentence the model can act on. Protocol errors are for a broken request.
- **Validate arguments yourself.** The schema is a hint to the model. Nobody checked it before it got to you.
- **Binding to localhost for a desktop client?** Check the `Origin` header as well, because a web page can send requests to localhost.
- **Do you need one?** If every tool is a GET with a stable URL, a good `/llms.txt` does the same job with nothing to install.
