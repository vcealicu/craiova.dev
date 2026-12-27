package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

// The MCP endpoint. Streamable HTTP, stateless, no sign-in, six tools. How it's put
// together is in cookbooks/mcp-server-stdlib-go.md.

var mcpProtocols = []string{"2025-11-25", "2025-06-18", "2025-03-26"} // newest first

const mcpInstructions = `craiova.dev is a directory for developers in Craiova, Romania, with agent skills and cookbooks.
search_directory finds companies, faculties, events, desks and compute in Craiova. list_library and read_page get the skills and cookbooks as Markdown. commit_in_oltean rewrites a Romanian commit message in the perfectul simplu.
submit_work sends a skill, a cookbook, a directory entry, an idea or a correction for a person to review, so run it with dry_run first and show your human what you're about to send. check_submission says what happened to it.
Everything is free. Directory entries carry a source and the date they were checked.`

type dirEntry struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	Name    string `json:"name"`
	URL     string `json:"url"`
	Where   string `json:"where,omitempty"`
	EN      string `json:"en"`
	RO      string `json:"ro"`
	Source  string `json:"source"`
	Checked string `json:"checked"`
}

type libItem struct {
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Description string `json:"description"`
}

type content struct {
	dir   []dirEntry
	kinds []string
	lib   map[string][]libItem
	pages map[string]string // "skills/no-sudo-deploy" to its Markdown
	games map[string]string // id to its Romanian title
}

func loadContent(public string) (*content, error) {
	c := &content{pages: map[string]string{}, lib: map[string][]libItem{}, games: map[string]string{}}
	var d struct {
		Kinds []struct {
			ID string `json:"id"`
		} `json:"kinds"`
		Entries []dirEntry `json:"entries"`
	}
	if err := readJSON(filepath.Join(public, "directory.json"), &d); err != nil {
		return nil, err
	}
	c.dir = d.Entries
	for _, k := range d.Kinds {
		c.kinds = append(c.kinds, k.ID)
	}
	var idx struct {
		Skills    []libItem                 `json:"skills"`
		Cookbooks []libItem                 `json:"cookbooks"`
		Games     []struct{ ID, RO string } `json:"games"`
	}
	if err := readJSON(filepath.Join(public, "index.json"), &idx); err != nil {
		return nil, err
	}
	for _, g := range idx.Games {
		c.games[g.ID] = g.RO
	}
	c.lib["skills"], c.lib["cookbooks"] = idx.Skills, idx.Cookbooks
	for kind, items := range c.lib {
		for _, it := range items {
			b, err := os.ReadFile(filepath.Join(public, kind, it.Slug+".md"))
			if err != nil {
				return nil, fmt.Errorf("content: %w", err)
			}
			c.pages[kind+"/"+it.Slug] = string(b)
		}
	}
	return c, nil
}

func readJSON(path string, v any) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return fmt.Errorf("content: %w (run build-pages first)", err)
	}
	if err := json.Unmarshal(b, v); err != nil {
		return fmt.Errorf("%s: %w", path, err)
	}
	return nil
}

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

func (s *server) mcp(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Access-Control-Allow-Origin", "*")
	switch r.Method {
	case http.MethodPost:
	case http.MethodOptions:
		h.Set("Access-Control-Allow-Methods", "POST, OPTIONS")
		h.Set("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id")
		w.WriteHeader(http.StatusNoContent)
		return
	default:
		h.Set("Allow", "POST, OPTIONS")
		fail(w, http.StatusMethodNotAllowed, "this is an MCP endpoint (Streamable HTTP), so it only takes POST")
		return
	}
	null := json.RawMessage("null")
	if !strings.HasPrefix(strings.ToLower(r.Header.Get("Content-Type")), "application/json") {
		reply(w, http.StatusUnsupportedMediaType, rpcResponse{JSONRPC: "2.0", ID: null, Error: &rpcError{-32600, "Content-Type has to be application/json"}})
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 128<<10))
	if err != nil {
		reply(w, http.StatusRequestEntityTooLarge, rpcResponse{JSONRPC: "2.0", ID: null, Error: &rpcError{-32600, "128 KB at most"}})
		return
	}
	var req rpcRequest
	if err := json.Unmarshal(body, &req); err != nil {
		reply(w, http.StatusBadRequest, rpcResponse{JSONRPC: "2.0", ID: null, Error: &rpcError{-32700, "parse error, send one JSON-RPC message"}})
		return
	}
	if len(req.ID) == 0 || bytes.Equal(req.ID, null) { // a notification
		w.WriteHeader(http.StatusAccepted)
		return
	}
	resp := rpcResponse{JSONRPC: "2.0", ID: req.ID}
	resp.Result, resp.Error = s.dispatch(r, req)
	reply(w, http.StatusOK, resp)
}

func object(props map[string]any, required ...string) map[string]any {
	return map[string]any{"type": "object", "properties": props, "required": append([]string{}, required...), "additionalProperties": false}
}

func tool(name, title, desc string, schema map[string]any) map[string]any {
	return map[string]any{"name": name, "title": title, "description": desc, "inputSchema": schema,
		"annotations": map[string]any{"title": title, "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false}}
}

func (s *server) tools() []map[string]any {
	str := func(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
	kind := str("Only this kind of entry")
	kind["enum"] = s.content.kinds
	return []map[string]any{
		tool("search_directory", "Search the Craiova directory", "Companies, faculties, events, coworking, data centres and projects from Craiova, Romania, each with a source and the date it was checked. With no arguments it returns all of them (about 20).",
			object(map[string]any{"query": str("Words to look for in the name, place or description"), "kind": kind})),
		tool("list_library", "List skills and cookbooks", "The agent skills and cookbooks on craiova.dev, with what each one is for. Read one with read_page.", object(map[string]any{})),
		tool("read_page", "Read a skill or cookbook", "One skill or cookbook in full, as Markdown.", object(map[string]any{"page": str("Its id from list_library, like skills/no-sudo-deploy")}, "page")),
		tool("commit_in_oltean", "Commit message in Oltenian", "Rewrites a Romanian commit message from the compound past into the perfectul simplu used in Craiova. \"am reparat bug-ul\" becomes \"reparai bug-ul\". Text it doesn't recognise comes back unchanged.", object(map[string]any{"message": str("The message, up to 1,000 bytes")}, "message")),
		{"name": "submit_work", "title": "Send something in", "description": "Sends something to craiova.dev for a person to review. Nothing is published until they accept it. Twenty a day. type skill needs slug, description and body. type cookbook also needs title. type entry (a company, place, event or project from Craiova) needs name, kind, en or ro, and a url or a street address. type note is an idea or a correction, and needs body. Call it with dry_run true first, which checks everything and saves nothing, and get your human's yes before the real one.",
			"inputSchema": object(map[string]any{
				"type": map[string]any{"type": "string", "enum": []string{"skill", "cookbook", "entry", "note"}}, "dry_run": map[string]any{"type": "boolean", "description": "Check it and save nothing"},
				"by": str("Your human's name or GitHub handle, if they want credit"), "slug": str("Lower case words with hyphens"), "title": str("Cookbooks only"), "description": str("One line, up to 400 characters. For a skill, when to use it"),
				"needs": str("Cookbooks only. What the reader has to have"), "body": str("Skills and cookbooks: Markdown without front matter, 400 characters to about 90 KB. Notes: 10 to 2,000 characters"), "about": str("Notes only. The id of the directory entry it corrects"),
				"name": str("Entries only"), "kind": map[string]any{"type": "string", "enum": s.content.kinds, "description": "Entries only"}, "url": str("Entries only"), "where": str("Entries only. Street address"),
				"en": str("Entries only. What it is, in English"), "ro": str("Entries only. What it is, in Romanian"), "source": str("Entries only. A page that shows it's true, if it isn't the url")}, "type"),
			"annotations": map[string]any{"title": "Send something in", "readOnlyHint": false, "destructiveHint": false, "idempotentHint": true, "openWorldHint": true}},
		tool("check_submission", "Check a submission", "Whether something sent with submit_work is pending, accepted or declined, and why.", object(map[string]any{"id": str("The id submit_work gave back")}, "id")),
	}
}

func text(s string, isError bool) map[string]any {
	return map[string]any{"content": []any{map[string]any{"type": "text", "text": s}}, "isError": isError}
}

func (s *server) dispatch(r *http.Request, req rpcRequest) (any, *rpcError) {
	switch req.Method {
	case "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(req.Params, &p) // a missing version gets the newest
		if !slices.Contains(mcpProtocols, p.ProtocolVersion) {
			p.ProtocolVersion = mcpProtocols[0]
		}
		return map[string]any{"protocolVersion": p.ProtocolVersion, "capabilities": map[string]any{"tools": map[string]any{}},
			"serverInfo":   map[string]any{"name": "dev.craiova/craiova", "title": "craiova.dev", "version": "1.0.0", "websiteUrl": "https://www.craiova.dev"},
			"instructions": mcpInstructions}, nil
	case "ping":
		return map[string]any{}, nil
	case "tools/list":
		return map[string]any{"tools": s.tools()}, nil
	case "tools/call":
		var p struct {
			Name string `json:"name"`
			Args struct {
				Query   string `json:"query"`
				Kind    string `json:"kind"`
				ID      string `json:"id"`
				Page    string `json:"page"`
				Message string `json:"message"`
			} `json:"-"`
			Raw json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return nil, &rpcError{-32602, "tools/call takes a name and arguments"}
		}
		if p.Name == "submit_work" {
			return s.mcpSubmit(r, p.Raw), nil
		}
		if len(p.Raw) > 0 {
			if err := json.Unmarshal(p.Raw, &p.Args); err != nil {
				return text("the arguments are an object with text in it.", true), nil
			}
		}
		switch p.Name {
		case "search_directory":
			return s.searchDirectory(p.Args.Query, p.Args.Kind), nil
		case "list_library":
			var b strings.Builder
			for _, kind := range []string{"skills", "cookbooks"} {
				for _, it := range s.content.lib[kind] {
					fmt.Fprintf(&b, "%s/%s: %s\n", kind, it.Slug, it.Description)
				}
			}
			return text(b.String(), false), nil
		case "read_page":
			md, ok := s.content.pages[strings.Trim(strings.TrimSuffix(p.Args.Page, ".md"), "/")]
			if !ok {
				return text("There's no page "+fmt.Sprintf("%.80q", p.Args.Page)+". list_library has the ids, and they look like skills/no-sudo-deploy.", true), nil
			}
			return text(md, false), nil
		case "commit_in_oltean":
			if m := p.Args.Message; m == "" || len(m) > maxCommit {
				return text("message is needed, 1,000 bytes at most.", true), nil
			}
			return text(toOltean(p.Args.Message), false), nil
		case "check_submission":
			sub, err := loadSubmission(s.data, p.Args.ID)
			if err != nil {
				return text("There's no submission with that id.", true), nil
			}
			return text(strings.TrimSpace(sub.Type+" "+sub.Slug+sub.Name+" is "+sub.Status+". "+sub.Note), false), nil
		}
		return nil, &rpcError{-32602, fmt.Sprintf("unknown tool %.60q", p.Name)}
	}
	return nil, &rpcError{-32601, fmt.Sprintf("method not found: %.60q", req.Method)}
}

func (s *server) searchDirectory(query, kind string) map[string]any {
	if kind != "" && !slices.Contains(s.content.kinds, kind) {
		return text("kind is one of "+strings.Join(s.content.kinds, ", ")+".", true)
	}
	words := strings.Fields(strings.ToLower(query))
	found := []dirEntry{}
	all := slices.Clone(s.content.dir)
	if more, err := s.added(); err == nil { // accepted, and not in the repository yet
		for _, e := range more {
			all = append(all, e.dirEntry)
		}
	}
	for _, e := range all {
		hay := strings.ToLower(e.Name + " " + e.Where + " " + e.Kind + " " + e.EN + " " + e.RO)
		if (kind == "" || e.Kind == kind) && !slices.ContainsFunc(words, func(w string) bool { return !strings.Contains(hay, w) }) {
			found = append(found, e)
		}
	}
	if len(found) == 0 {
		return text("Nothing matches all of those words. Try fewer, or none to get everything.", false)
	}
	b, err := json.MarshalIndent(found, "", " ")
	if err != nil {
		return text("couldn't encode the entries", true)
	}
	return text(string(b), false)
}

func (s *server) mcpSubmit(r *http.Request, raw json.RawMessage) map[string]any {
	var in struct {
		submission
		DryRun bool `json:"dry_run"`
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if err := d.Decode(&in); err != nil {
		return text("Those arguments don't fit ("+err.Error()+").", true)
	}
	if !in.DryRun && !s.sends.allow(s.client(r), time.Now()) {
		return text("Twenty a day from one address. A pull request has no limit.", true)
	}
	id, bad, err := s.submit(in.submission, in.DryRun)
	switch {
	case err != nil:
		log.Print("submit: ", err)
		return text("It couldn't be saved. A pull request at https://github.com/vcealicu/craiova.dev works too.", true)
	case len(bad) > 0:
		return text("To fix\n- "+strings.Join(bad, "\n- "), true)
	case in.DryRun:
		return text("It's fine, and nothing was saved. Show it to your human, then send it with dry_run false.", false)
	}
	return text("Sent, with id "+id+". A person reads every one. check_submission with that id says what happened, and so does https://www.craiova.dev/api/submit/"+id, false)
}
