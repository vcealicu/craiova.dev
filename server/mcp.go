package main

import (
	"bytes"
	"cmp"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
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
//
// It speaks both eras of the protocol. From 2026-07-28 every request says in _meta which version it
// is and there's no handshake. Before that a client opens with initialize. Origin isn't checked,
// because that protects servers on localhost, and this one is public and has no session to steal.

const mcpModern = "2026-07-28"

var (
	mcpLegacy    = []string{"2025-11-25", "2025-06-18", "2025-03-26"} // newest first
	mcpProtocols = append([]string{mcpModern}, mcpLegacy...)
)

const (
	metaPrefix = "io.modelcontextprotocol/"
	mcpName    = "dev.craiova/craiova"
	// The registry and the server card show this. Raise it whenever the tools change, because the
	// registry takes each version once.
	mcpVersion     = "1.1.0"
	mcpDescription = "Craiova, Romania: IT companies, courses, events, cafés, games, agent skills and cookbooks."
	mcpURL         = siteURL + "/mcp"
	siteURL        = "https://www.craiova.dev"
	repoURL        = "https://github.com/vcealicu/craiova.dev"
)

func mcpServerInfo() map[string]any {
	return map[string]any{"name": mcpName, "title": "craiova.dev", "version": mcpVersion, "websiteUrl": siteURL}
}

const mcpInstructions = `craiova.dev is about Craiova, a city in Romania, and the people who build things there. Use it for IT companies, computing courses, robotics teams, hackathons, coworking, coffee and cakes in Craiova, and for the agent skills and cookbooks its developers share.
search_directory finds places, companies, courses and events. read_page returns any page of the site as Markdown, and list_library lists the skills and cookbooks. to_oltean rewrites a Romanian commit message in the perfectul simplu.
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

// loadPages takes in the Markdown copy of every page, under the page's own path.
func (c *content) loadPages(public string) error {
	return filepath.WalkDir(public, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || filepath.Ext(p) != ".md" || d.Name() == "SKILL.md" { // SKILL.md is the same text again
			return err
		}
		b, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(public, p)
		c.pages[strings.TrimSuffix(filepath.ToSlash(rel), ".md")] = string(b)
		return err
	})
}

// page finds one from what an agent is likely to send: a path, a whole address or "home".
func (c *content) page(name string) (string, bool) {
	name = strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(name), siteURL), "https://craiova.dev")
	name = strings.TrimSuffix(strings.TrimSuffix(strings.Trim(name, "/"), ".md"), "/SKILL")
	switch name {
	case "", "home":
		name = "index"
	case "ro":
		name = "ro/index"
	}
	md, ok := c.pages[name]
	return md, ok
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
	if err := c.loadPages(public); err != nil {
		return nil, fmt.Errorf("content: %w", err)
	}
	for kind, items := range c.lib {
		for _, it := range items {
			if c.pages[kind+"/"+it.Slug] == "" {
				return nil, fmt.Errorf("content: no Markdown for %s/%s (run build-pages first)", kind, it.Slug)
			}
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
	Data    any    `json:"data,omitempty"`
}

const mcpFresh = 3_600_000 // an hour, in ms, for how long a client can keep the list of tools

const (
	codeHeaderMismatch     = -32020
	codeUnsupportedVersion = -32022
)

func wrong(code int, format string, a ...any) *rpcError {
	return &rpcError{Code: code, Message: fmt.Sprintf(format, a...)}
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
		h.Set("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id")
		w.WriteHeader(http.StatusNoContent)
		return
	default:
		h.Set("Allow", "POST, OPTIONS")
		fail(w, http.StatusMethodNotAllowed, "this is an MCP endpoint (Streamable HTTP), so it only takes POST")
		return
	}
	null := json.RawMessage("null")
	if !strings.HasPrefix(strings.ToLower(r.Header.Get("Content-Type")), "application/json") {
		reply(w, http.StatusUnsupportedMediaType, rpcResponse{JSONRPC: "2.0", ID: null, Error: wrong(-32600, "Content-Type has to be application/json")})
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 128<<10))
	if err != nil {
		reply(w, http.StatusRequestEntityTooLarge, rpcResponse{JSONRPC: "2.0", ID: null, Error: wrong(-32600, "128 KB at most")})
		return
	}
	var req rpcRequest
	if err := json.Unmarshal(body, &req); err != nil {
		reply(w, http.StatusBadRequest, rpcResponse{JSONRPC: "2.0", ID: null, Error: wrong(-32700, "parse error, send one JSON-RPC message")})
		return
	}
	if len(req.ID) == 0 || bytes.Equal(req.ID, null) { // a notification
		w.WriteHeader(http.StatusAccepted)
		return
	}
	resp := rpcResponse{JSONRPC: "2.0", ID: req.ID}
	modern, bad := mcpEra(r.Header, req)
	if bad != nil {
		resp.Error = bad
		reply(w, http.StatusBadRequest, resp)
		return
	}
	resp.Result, resp.Error = s.dispatch(r, req, modern)
	status := http.StatusOK
	if modern {
		if resp.Error != nil && resp.Error.Code == -32601 {
			status = http.StatusNotFound
		}
		if m, ok := resp.Result.(map[string]any); ok {
			m["resultType"] = "complete"
			m["_meta"] = map[string]any{metaPrefix + "serverInfo": mcpServerInfo()}
		}
	}
	reply(w, status, resp)
}

// mcpEra says whether a request is from the versions without a handshake, and what's wrong with it if
// something is. The headers repeat parts of the body for proxies, so the two have to agree.
func mcpEra(h http.Header, req rpcRequest) (modern bool, bad *rpcError) {
	if req.Method == "initialize" {
		return false, nil
	}
	var p struct {
		Name string                     `json:"name"`
		Meta map[string]json.RawMessage `json:"_meta"`
	}
	_ = json.Unmarshal(req.Params, &p) // dispatch complains about params that don't fit
	var inBody string
	_ = json.Unmarshal(p.Meta[metaPrefix+"protocolVersion"], &inBody)
	inHeader := h.Get("MCP-Protocol-Version")
	asked := inBody
	if asked == "" {
		asked = inHeader
	}
	switch {
	case asked != "" && !slices.Contains(mcpProtocols, asked):
		e := wrong(codeUnsupportedVersion, "Unsupported protocol version")
		e.Data = map[string]any{"supported": mcpProtocols, "requested": fmt.Sprintf("%.40s", asked)}
		return true, e
	case asked != mcpModern: // an older version, or none, which the oldest clients leave out
		return false, nil
	case inHeader != inBody:
		return true, wrong(codeHeaderMismatch, "Header mismatch: MCP-Protocol-Version is %.40q and _meta says %.40q", inHeader, inBody)
	case h.Get("Mcp-Method") != req.Method:
		return true, wrong(codeHeaderMismatch, "Header mismatch: Mcp-Method is %.40q and the body says %.40q", h.Get("Mcp-Method"), req.Method)
	case req.Method == "tools/call" && headerText(h.Get("Mcp-Name")) != p.Name:
		return true, wrong(codeHeaderMismatch, "Header mismatch: Mcp-Name is %.40q and the body says %.40q", h.Get("Mcp-Name"), p.Name)
	}
	return true, nil
}

// headerText undoes the =?base64?...?= a client uses for a value that isn't plain ASCII.
func headerText(v string) string {
	in, ok := strings.CutPrefix(v, "=?base64?")
	if in, ok2 := strings.CutSuffix(in, "?="); ok && ok2 {
		if b, err := base64.StdEncoding.DecodeString(in); err == nil {
			return string(b)
		}
	}
	return v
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
		tool("search_directory", "Search the Craiova directory", "Companies, computing courses, robotics teams, tech events, coworking, cafés, a data centre and projects from Craiova, Romania. Each comes with an address if it has one, a source and the date it was checked. No arguments gives all of them.",
			object(map[string]any{"query": str("What you're looking for, in English or Romanian. Diacritics don't matter. If nothing has every word, the closest ones come back"), "kind": kind,
				"lang": map[string]any{"type": "string", "enum": []string{"en", "ro"}, "description": "Language of the descriptions, en if it's left out"}})),
		tool("list_library", "List skills and cookbooks", "The agent skills and cookbooks on craiova.dev, with what each one is for. Read one with read_page.", object(map[string]any{})),
		tool("read_page", "Read a page of the site", "Any page of craiova.dev in full, as Markdown.", object(map[string]any{"page": str("Its path, like directory, games, games/prazul or skills/no-sudo-deploy. home is the front page, and ro/ in front gives the Romanian version of anything but a skill or a cookbook")}, "page")),
		tool("to_oltean", "Commit message in Oltenian", "Rewrites a Romanian commit message from the compound past into the perfectul simplu used in Craiova. \"am reparat bug-ul\" becomes \"reparai bug-ul\". It only gives the text back and never touches a repository. Text it doesn't recognise comes back unchanged.", object(map[string]any{"message": str("The message, up to 1,000 bytes")}, "message")),
		{"name": "submit_work", "title": "Send something in", "description": "Sends something to craiova.dev for a person to review. Nothing is published until they accept it. Twenty a day. type skill needs slug, description and body. type cookbook also needs title. type entry (a company, place, event or project from Craiova) needs name, kind, en or ro, and a url or a street address. type note is an idea or a correction, and needs body. Call it with dry_run true first, which checks everything and saves nothing, and get your human's yes before the real one.",
			"inputSchema": object(map[string]any{
				"type": map[string]any{"type": "string", "enum": []string{"skill", "cookbook", "entry", "note"}, "description": "What you're sending. entry is a place, company, event or project, and note is an idea or a correction"}, "dry_run": map[string]any{"type": "boolean", "description": "Check it and save nothing"},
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

func (s *server) dispatch(r *http.Request, req rpcRequest, modern bool) (any, *rpcError) {
	switch method := req.Method; {
	case method == "server/discover" && modern:
		return map[string]any{"supportedVersions": mcpProtocols, "capabilities": map[string]any{"tools": map[string]any{}}, "instructions": mcpInstructions,
			"ttlMs": mcpFresh, "cacheScope": "public"}, nil
	case method == "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
		}
		_ = json.Unmarshal(req.Params, &p) // a missing version gets the newest
		if !slices.Contains(mcpLegacy, p.ProtocolVersion) {
			p.ProtocolVersion = mcpLegacy[0]
		}
		return map[string]any{"protocolVersion": p.ProtocolVersion, "capabilities": map[string]any{"tools": map[string]any{}},
			"serverInfo": mcpServerInfo(), "instructions": mcpInstructions}, nil
	case method == "ping" && !modern:
		return map[string]any{}, nil
	case method == "tools/list":
		if modern {
			return map[string]any{"tools": s.tools(), "ttlMs": mcpFresh, "cacheScope": "public"}, nil
		}
		return map[string]any{"tools": s.tools()}, nil
	case method == "tools/call":
		var p struct {
			Name string `json:"name"`
			Args struct {
				Query   string `json:"query"`
				Kind    string `json:"kind"`
				Lang    string `json:"lang"`
				ID      string `json:"id"`
				Page    string `json:"page"`
				Message string `json:"message"`
			} `json:"-"`
			Raw json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return nil, wrong(-32602, "tools/call takes a name and arguments")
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
			return s.searchDirectory(p.Args.Query, p.Args.Kind, p.Args.Lang), nil
		case "list_library":
			var b strings.Builder
			for _, kind := range []string{"skills", "cookbooks"} {
				for _, it := range s.content.lib[kind] {
					fmt.Fprintf(&b, "%s/%s: %s\n", kind, it.Slug, it.Description)
				}
			}
			return text(b.String(), false), nil
		case "read_page":
			md, ok := s.content.page(p.Args.Page)
			if !ok {
				return text("There's no page "+fmt.Sprintf("%.80q", p.Args.Page)+". The paths look like directory, games/prazul or skills/no-sudo-deploy. list_library has the skills and cookbooks.", true), nil
			}
			return text(md, false), nil
		case "to_oltean", "commit_in_oltean": // the second is its name before 1.1.0, and some clients still have it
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
		return nil, wrong(-32602, "unknown tool %.60q", p.Name)
	}
	return nil, wrong(-32601, "method not found: %.60q", req.Method)
}

var plain = strings.NewReplacer("ă", "a", "â", "a", "î", "i", "ș", "s", "ş", "s", "ț", "t", "ţ", "t", "é", "e")

func fold(s string) string { return plain.Replace(strings.ToLower(s)) }

func (s *server) searchDirectory(query, kind, lang string) map[string]any {
	if kind != "" && !slices.Contains(s.content.kinds, kind) {
		return text("kind is one of "+strings.Join(s.content.kinds, ", ")+".", true)
	}
	if lang != "" && lang != "en" && lang != "ro" {
		return text("lang is en or ro.", true)
	}
	all := slices.Clone(s.content.dir)
	if more, err := s.added(); err == nil { // accepted, and not in the repository yet
		for _, e := range more {
			all = append(all, e.dirEntry)
		}
	}
	type hit struct {
		dirEntry
		words int
	}
	words, hits, most := strings.Fields(fold(query)), []hit{}, 0
	for _, e := range all {
		if kind != "" && e.Kind != kind {
			continue
		}
		hay, n := fold(e.Name+" "+e.Where+" "+e.Kind+" "+e.EN+" "+e.RO), 0
		for _, w := range words {
			if strings.Contains(hay, w) {
				n++
			}
		}
		if n > 0 || len(words) == 0 {
			hits, most = append(hits, hit{e, n}), max(most, n)
		}
	}
	if len(hits) == 0 {
		return text("Nothing matches any of those words. No query gives everything.", false)
	}
	note := ""
	if most == len(words) {
		hits = slices.DeleteFunc(hits, func(h hit) bool { return h.words < most })
	} else {
		slices.SortStableFunc(hits, func(a, b hit) int { return cmp.Compare(b.words, a.words) })
		hits = hits[:min(5, len(hits))]
		note = "Nothing has all of those words. These are the closest.\n"
	}
	type found struct {
		ID      string `json:"id"`
		Kind    string `json:"kind"`
		Name    string `json:"name"`
		URL     string `json:"url,omitempty"`
		Where   string `json:"where,omitempty"`
		About   string `json:"about"`
		Source  string `json:"source"`
		Checked string `json:"checked"`
	}
	out := make([]found, 0, len(hits))
	for _, h := range hits {
		about := h.EN
		if lang == "ro" && h.RO != "" || about == "" {
			about = h.RO
		}
		out = append(out, found{h.ID, h.Kind, h.Name, h.URL, h.Where, about, h.Source, h.Checked})
	}
	b, err := json.Marshal(out)
	if err != nil {
		return text("couldn't encode the entries", true)
	}
	return text(note+string(b), false)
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
