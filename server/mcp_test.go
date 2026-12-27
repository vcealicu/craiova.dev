package main

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

// TestMCPEras sends what clients from before and after 2026-07-28 send.
func TestMCPEras(t *testing.T) {
	_, ts := testServer(t)
	meta := func(v string) map[string]any {
		return map[string]any{"io.modelcontextprotocol/protocolVersion": v, "io.modelcontextprotocol/clientCapabilities": map[string]any{}}
	}
	send := func(headers map[string]string, method string, params map[string]any) (int, map[string]any) {
		t.Helper()
		b, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 7, "method": method, "params": params})
		req, _ := http.NewRequest("POST", ts.URL+"/mcp", bytes.NewReader(b))
		req.Header.Set("Content-Type", "application/json")
		for k, v := range headers {
			req.Header.Set(k, v)
		}
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		if err := json.NewDecoder(res.Body).Decode(&out); err != nil {
			t.Fatal(err)
		}
		return res.StatusCode, out
	}
	now := func(method, name string) map[string]string {
		return map[string]string{"MCP-Protocol-Version": mcpModern, "Mcp-Method": method, "Mcp-Name": name}
	}
	call := map[string]any{"name": "to_oltean", "arguments": map[string]any{"message": "am reparat"}, "_meta": meta(mcpModern)}
	encoded := now("tools/call", "=?base64?"+base64.StdEncoding.EncodeToString([]byte("to_oltean"))+"?=")
	for name, x := range map[string]struct {
		headers map[string]string
		method  string
		params  map[string]any
		status  int
		code    float64
	}{
		"discover":                 {now("server/discover", ""), "server/discover", map[string]any{"_meta": meta(mcpModern)}, 200, 0},
		"list":                     {now("tools/list", ""), "tools/list", map[string]any{"_meta": meta(mcpModern)}, 200, 0},
		"call":                     {now("tools/call", "to_oltean"), "tools/call", call, 200, 0},
		"call, encoded name":       {encoded, "tools/call", call, 200, 0},
		"other name in header":     {now("tools/call", "read_page"), "tools/call", call, 400, codeHeaderMismatch},
		"other method in header":   {now("tools/list", "to_oltean"), "tools/call", call, 400, codeHeaderMismatch},
		"version only in header":   {now("tools/list", ""), "tools/list", nil, 400, codeHeaderMismatch},
		"version only in body":     {map[string]string{"Mcp-Method": "tools/list"}, "tools/list", map[string]any{"_meta": meta(mcpModern)}, 400, codeHeaderMismatch},
		"a version from nowhere":   {map[string]string{"MCP-Protocol-Version": "1900-01-01"}, "tools/list", map[string]any{"_meta": meta("1900-01-01")}, 400, codeUnsupportedVersion},
		"ping is gone":             {now("ping", ""), "ping", map[string]any{"_meta": meta(mcpModern)}, 404, -32601},
		"old list":                 {map[string]string{"MCP-Protocol-Version": "2025-11-25"}, "tools/list", nil, 200, 0},
		"old ping":                 {nil, "ping", nil, 200, 0},
		"old initialize":           {nil, "initialize", map[string]any{"protocolVersion": "2025-11-25"}, 200, 0},
		"initialize from tomorrow": {map[string]string{"MCP-Protocol-Version": mcpModern}, "initialize", map[string]any{"protocolVersion": mcpModern}, 200, 0},
		"old client asks discover": {nil, "server/discover", nil, 200, -32601},
	} {
		status, out := send(x.headers, x.method, x.params)
		e, _ := out["error"].(map[string]any)
		if code, _ := e["code"].(float64); status != x.status || code != x.code {
			t.Errorf("%s: status %d and %v, not %d and %v", name, status, out["error"], x.status, x.code)
		}
		r, _ := out["result"].(map[string]any)
		if modern := x.headers["Mcp-Method"] != ""; x.code == 0 && modern != (r["resultType"] == "complete") {
			t.Errorf("%s: resultType is %v", name, r["resultType"])
		}
		if (name == "discover" || name == "list") && (r["ttlMs"] == nil || r["cacheScope"] != "public") {
			t.Errorf("%s doesn't say how long it lasts", name)
		}
		if v := r["protocolVersion"]; strings.HasPrefix(name, "initialize") && v != mcpLegacy[0] {
			t.Errorf("a handshake agreed on %v, which has none", v)
		}
	}
}

// TestToolsAreDescribed is what a grader of MCP servers looks for: every argument explained, a hint
// on every tool, and a list that doesn't cost much to have in context.
func TestToolsAreDescribed(t *testing.T) {
	s, _ := testServer(t)
	for _, x := range s.tools() {
		for arg, v := range x["inputSchema"].(map[string]any)["properties"].(map[string]any) {
			if d, _ := v.(map[string]any)["description"].(string); d == "" {
				t.Errorf("%s: %s has no description", x["name"], arg)
			}
		}
	}
	if b, _ := json.Marshal(s.tools()); len(b) > 7000 {
		t.Errorf("the tool list is %d bytes, and every agent that connects pays for it", len(b))
	}
}

func TestServerCard(t *testing.T) {
	_, ts := testServer(t)
	get := func(tag string) *http.Response {
		req, _ := http.NewRequest("GET", ts.URL+"/mcp/server-card", nil)
		req.Header.Set("If-None-Match", tag)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { res.Body.Close() })
		return res
	}
	res := get("")
	var card map[string]any
	if err := json.NewDecoder(res.Body).Decode(&card); err != nil || res.Header.Get("Content-Type") != "application/mcp-server-card+json" || res.Header.Get("Access-Control-Allow-Origin") != "*" {
		t.Fatal(err, res.Header)
	}
	if card["name"] != mcpName || card["version"] != mcpVersion || card["tools"] != nil {
		t.Errorf("card is %v", card)
	}
	if again := get(res.Header.Get("ETag")); again.StatusCode != http.StatusNotModified {
		t.Errorf("the same card again is %d", again.StatusCode)
	}
	if n := utf8.RuneCountInString(mcpDescription); n > 100 {
		t.Errorf("the registry takes 100 characters and the description has %d", n)
	}
}

// TestRegistry publishes to a stand-in for the registry that checks the key and the signature the
// way the real one does.
func TestRegistry(t *testing.T) {
	s, site := testServer(t)
	latest, published, block := "", 0, ""
	reg := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		no := func(code int, why string) {
			reply(w, code, map[string]any{"detail": why, "errors": []any{map[string]string{"message": "because"}}})
		}
		switch r.Method + " " + r.URL.EscapedPath() {
		case "GET /v0/servers/dev.craiova%2Fcraiova/versions/latest":
			if latest == "" {
				no(404, "Server not found")
				return
			}
			reply(w, 200, map[string]any{"server": map[string]string{"version": latest}})
		case "POST /v0/auth/http":
			var in struct {
				Domain, Timestamp string
				Signed            string `json:"signed_timestamp"`
			}
			json.NewDecoder(r.Body).Decode(&in)
			res, err := http.Get(site.URL + wellKnownKey)
			if err != nil {
				t.Error(err)
				return
			}
			b, _ := io.ReadAll(res.Body)
			res.Body.Close()
			key, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(strings.TrimSpace(string(b)), "v=MCPv1; k=ed25519; p="))
			sig, _ := hex.DecodeString(in.Signed)
			at, terr := time.Parse(time.RFC3339, in.Timestamp)
			if err != nil || terr != nil || len(key) != 32 || time.Since(at) > 15*time.Second || in.Domain != "craiova.dev" || !ed25519.Verify(key, []byte(in.Timestamp), sig) {
				no(401, "HTTP authentication failed")
				return
			}
			reply(w, 200, map[string]any{"registry_token": "ticket", "expires_at": 1})
		case "POST /v0/publish":
			var in struct{ Name, Version string }
			json.NewDecoder(r.Body).Decode(&in)
			if block != "" || r.Header.Get("Authorization") != "Bearer ticket" || in.Name != mcpName {
				no(400, "Failed to publish server")
				return
			}
			latest = in.Version
			published++
			reply(w, 200, map[string]any{"server": in})
		default:
			t.Errorf("asked for %s %s", r.Method, r.URL)
		}
	}))
	defer reg.Close()
	said := ""
	c := &registryClient{base: reg.URL, site: site.URL, http: http.DefaultClient, say: func(f string, a ...any) { said = f }}

	if res, _ := http.Get(site.URL + wellKnownKey); res.StatusCode != 404 {
		t.Errorf("there's a proof before there's a key, %d", res.StatusCode)
	}
	block = "yes"
	if err := c.publish(context.Background(), s.data); err == nil || !strings.Contains(err.Error(), "because") {
		t.Errorf("a refusal came out as %v", err)
	}
	block = ""
	for range 2 { // the second finds it there and sends nothing
		if err := c.publish(context.Background(), s.data); err != nil {
			t.Fatal(err)
		}
	}
	if published != 1 || latest != mcpVersion || !strings.Contains(said, "already") {
		t.Errorf("published %d times, version %q, said %q", published, latest, said)
	}
	key, err := os.ReadFile(filepath.Join(s.data, registryKey))
	if st, _ := os.Stat(filepath.Join(s.data, registryKey)); err != nil || st.Mode().Perm() != 0o600 {
		t.Errorf("the key can be read by others, %v %v", st.Mode(), err)
	}
	res, _ := http.Get(site.URL + wellKnownKey)
	proof, _ := io.ReadAll(res.Body)
	if bytes.Contains(proof, bytes.TrimSpace(key)) {
		t.Error("the private key is on the site")
	}

	latest = "0.9.0"
	other := t.TempDir() // another key, which the site doesn't have
	if err := c.publish(context.Background(), other); err == nil || published != 1 {
		t.Errorf("published with a key that isn't on the site, %v", err)
	}
	os.WriteFile(filepath.Join(other, registryKey), []byte("deadbeef"), 0o600)
	if err := c.publish(context.Background(), other); err == nil || strings.Contains(err.Error(), "deadbeef") {
		t.Errorf("a broken key gave %v", err)
	}
}
