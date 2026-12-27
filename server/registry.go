package main

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// How the MCP server gets found. The server card is for a client that already has the address, and
// the listing in the official registry (registry.modelcontextprotocol.io) is for one that doesn't.
//
// The registry lets whoever holds the domain publish under its name. The proof is a public key at
// https://craiova.dev/.well-known/mcp-registry-auth, on the domain without www because the name is
// dev.craiova, and a signature made with the private half. That half is made in the data folder the
// first time and never leaves it.

const (
	registryURL  = "https://registry.modelcontextprotocol.io"
	registryKey  = "registry.key"
	registryPub  = "registry.pub"
	wellKnownKey = "/.well-known/mcp-registry-auth"
	domain       = "craiova.dev"
)

// serverCard is what a client reads before it connects, https://github.com/modelcontextprotocol/experimental-ext-server-card
func serverCard() map[string]any {
	c := listing()
	c["$schema"] = "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json"
	c["remotes"] = []any{map[string]any{"type": "streamable-http", "url": mcpURL, "supportedProtocolVersions": mcpProtocols}}
	return c
}

// listing is the registry's server.json.
func listing() map[string]any {
	return map[string]any{
		"$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
		"name":    mcpName, "title": "craiova.dev", "version": mcpVersion, "description": mcpDescription, "websiteUrl": siteURL,
		"repository": map[string]any{"url": repoURL, "source": "github"},
		"icons":      []any{map[string]any{"src": siteURL + "/img/icon-512.png", "mimeType": "image/png", "sizes": []string{"512x512"}}},
		"remotes":    []any{map[string]any{"type": "streamable-http", "url": mcpURL}},
	}
}

func (s *server) registryRoutes(mux *http.ServeMux) {
	card, err := json.Marshal(serverCard())
	if err != nil {
		panic(err) // it's made of strings
	}
	sum := sha256.Sum256(card)
	tag := `"` + hex.EncodeToString(sum[:8]) + `"`
	mux.HandleFunc("GET /mcp/server-card", func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Type", "application/mcp-server-card+json")
		h.Set("Access-Control-Allow-Origin", "*")
		h.Set("Access-Control-Allow-Methods", "GET")
		h.Set("Access-Control-Allow-Headers", "Content-Type, If-None-Match")
		h.Set("Access-Control-Expose-Headers", "ETag")
		h.Set("Cache-Control", "public, max-age=3600")
		h.Set("ETag", tag)
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(card)) // answers If-None-Match
	})
	mux.HandleFunc("GET "+wellKnownKey, func(w http.ResponseWriter, r *http.Request) {
		b, err := os.ReadFile(filepath.Join(s.data, registryPub))
		if err != nil {
			fail(w, http.StatusNotFound, "no key yet, craiovad registry makes one")
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(b)
	})
}

// registryKeys reads the key, or makes it. The public half is written each time, so the two match.
func registryKeys(data string) (ed25519.PrivateKey, string, error) {
	path := filepath.Join(data, registryKey)
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		_, key, err := ed25519.GenerateKey(nil)
		if err != nil {
			return nil, "", err
		}
		b = []byte(hex.EncodeToString(key.Seed()) + "\n")
		f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
		if err != nil {
			return nil, "", err
		}
		_, werr := f.Write(b)
		if err := errors.Join(werr, f.Close()); err != nil {
			return nil, "", err
		}
	} else if err != nil {
		return nil, "", err
	}
	seed, err := hex.DecodeString(strings.TrimSpace(string(b)))
	if err != nil || len(seed) != ed25519.SeedSize {
		return nil, "", fmt.Errorf("%s isn't a key", path) // and never what's in it
	}
	key := ed25519.NewKeyFromSeed(seed)
	proof := "v=MCPv1; k=ed25519; p=" + base64.StdEncoding.EncodeToString(key.Public().(ed25519.PublicKey)) + "\n"
	if old, err := os.ReadFile(filepath.Join(data, registryPub)); err != nil || string(old) != proof {
		if err := os.WriteFile(filepath.Join(data, registryPub), []byte(proof), 0o644); err != nil {
			return nil, "", err
		}
	}
	return key, proof, nil
}

type registryClient struct {
	base, site string // the registry, and the domain without www
	http       *http.Client
	say        func(format string, a ...any)
}

func (c *registryClient) call(ctx context.Context, method, path, token string, in, out any) (int, error) {
	var body io.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return 0, err
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, body)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "craiovad ("+siteURL+")")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return res.StatusCode, err
	}
	if res.StatusCode >= 300 {
		var p struct {
			Detail string `json:"detail"`
			Errors []struct {
				Message string `json:"message"`
			} `json:"errors"`
		}
		_ = json.Unmarshal(b, &p) // a proxy in the way answers with something else
		why := p.Detail
		for _, e := range p.Errors {
			why += ", " + e.Message
		}
		return res.StatusCode, fmt.Errorf("the registry said %d %s", res.StatusCode, why)
	}
	return res.StatusCode, json.Unmarshal(b, out)
}

// listed is the version the registry has now, or nothing.
func (c *registryClient) listed(ctx context.Context) (string, error) {
	var out struct {
		Server struct {
			Version string `json:"version"`
		} `json:"server"`
	}
	code, err := c.call(ctx, http.MethodGet, "/v0/servers/"+url.PathEscape(mcpName)+"/versions/latest", "", nil, &out)
	if code == http.StatusNotFound {
		return "", nil
	}
	return out.Server.Version, err
}

// proofIsLive looks at the key the way the registry will. Not getting through isn't an answer, since
// a server at home often can't reach its own public address.
func (c *registryClient) proofIsLive(ctx context.Context, proof string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.site+wellKnownKey, nil)
	if err != nil {
		return err
	}
	straight := *c.http
	straight.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse } // the registry doesn't follow them either
	res, err := straight.Do(req)
	if err != nil {
		c.say("  can't reach %s from here, so the registry will have to check it", c.site)
		return nil
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 4096))
	if res.StatusCode != http.StatusOK || strings.TrimSpace(string(b)) != strings.TrimSpace(proof) {
		return fmt.Errorf("%s%s answers %d and not with this key, so nginx.conf or craiovad there is an older one", c.site, wellKnownKey, res.StatusCode)
	}
	return nil
}

func (c *registryClient) publish(ctx context.Context, data string) error {
	key, proof, err := registryKeys(data)
	if err != nil {
		return err
	}
	have, err := c.listed(ctx)
	if err != nil {
		return err
	}
	if have == mcpVersion {
		c.say("  %s %s is already listed", mcpName, have)
		return nil
	}
	if err := c.proofIsLive(ctx, proof); err != nil {
		return err
	}
	at := time.Now().UTC().Format(time.RFC3339)
	var login struct {
		Token string `json:"registry_token"`
	}
	if _, err := c.call(ctx, http.MethodPost, "/v0/auth/http", "", map[string]string{
		"domain": domain, "timestamp": at, "signed_timestamp": hex.EncodeToString(ed25519.Sign(key, []byte(at)))}, &login); err != nil {
		return err
	}
	var out struct {
		Server struct {
			Version string `json:"version"`
		} `json:"server"`
	}
	if _, err := c.call(ctx, http.MethodPost, "/v0/publish", login.Token, listing(), &out); err != nil {
		return err
	}
	c.say("  listed %s %s", mcpName, out.Server.Version)
	return nil
}

func registry(args []string) error {
	fl := flag.NewFlagSet("registry", flag.ExitOnError)
	data := fl.String("data", "/var/www/craiova.dev/data", "the data folder, where the key is")
	fl.Usage = func() {
		fmt.Fprint(fl.Output(), `craiovad registry [-data DIR] publish     list the MCP server, or this version of it, in the official registry
craiovad registry show                    what would be sent
deploy.sh runs the first one, and it does nothing when this version is there already.
`)
	}
	if err := fl.Parse(args); err != nil {
		return err
	}
	switch fl.Arg(0) {
	case "publish":
		ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
		defer cancel()
		c := &registryClient{base: registryURL, site: "https://" + domain, http: &http.Client{Timeout: 25 * time.Second},
			say: func(format string, a ...any) { fmt.Printf(format+"\n", a...) }}
		return c.publish(ctx, *data)
	case "show":
		b, err := json.MarshalIndent(listing(), "", "  ")
		fmt.Println(string(b))
		return err
	}
	fl.Usage()
	return errors.New("publish or show?")
}
