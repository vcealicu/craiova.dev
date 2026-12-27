package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

const public = "../public"

func testServer(t *testing.T) (*server, *httptest.Server) {
	t.Helper()
	dir := t.TempDir()
	b, err := openBoard(filepath.Join(dir, "scores.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	c, err := loadContent(public)
	if err != nil {
		t.Fatal(err)
	}
	room, err := openChat(dir)
	if err != nil {
		t.Fatal(err)
	}
	s := &server{board: b, content: c, chat: room, data: dir, build: "test", quit: make(chan struct{}),
		limit: newLimiter(5, 100, time.Hour), joins: newLimiter(100, 100, time.Hour), regs: newLimiter(100, 100, time.Hour), makes: newLimiter(100, 100, time.Hour), reports: newLimiter(100, 100, time.Hour), sends: newLimiter(3, 100, time.Hour), wrong: newLimiter(3, 100, time.Hour)}
	ts := httptest.NewServer(s.routes(public))
	t.Cleanup(func() { close(s.quit); ts.Close(); b.close(); room.close() })
	return s, ts
}

func call(t *testing.T, ts *httptest.Server, method, path, token string, in any) (int, map[string]any) {
	t.Helper()
	body, _ := json.Marshal(in)
	req, _ := http.NewRequest(method, ts.URL+path, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Chat-Token", token)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out map[string]any
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func olteanCases(t *testing.T) [][2]string {
	t.Helper()
	b, err := os.ReadFile("testdata/oltean.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases [][2]string
	if err := json.Unmarshal(b, &cases); err != nil {
		t.Fatal(err)
	}
	return cases
}

func TestOltean(t *testing.T) {
	for _, c := range olteanCases(t) {
		if got := toOltean(c[0]); got != c[1] {
			t.Errorf("%q gives %q, want %q", c[0], got, c[1])
		}
	}
}

// The Git hook and the page have the same rules in Perl and JavaScript.
func TestOlteanTwins(t *testing.T) {
	cases := olteanCases(t)
	var in, want strings.Builder
	for _, c := range cases {
		in.WriteString(c[0] + "\n")
		want.WriteString(c[1] + "\n")
	}
	run := func(name string, args ...string) {
		if _, err := exec.LookPath(name); err != nil {
			t.Logf("no %s here, skipping it", name)
			return
		}
		cmd := exec.Command(name, args...)
		cmd.Stdin = strings.NewReader(in.String())
		out, err := cmd.CombinedOutput()
		if err != nil || string(out) != want.String() {
			t.Errorf("%s disagrees (%v)\n%s", name, err, out)
		}
	}
	run("perl", "../public/hooks/prepare-commit-msg", "-")
	run("node", "--input-type=module", "-e", `import {readFileSync} from 'node:fs'; import {toOltean} from '`+abs(t, "../public/js/oltean.js")+`'; process.stdout.write(readFileSync(0,'utf8').split('\n').map(toOltean).join('\n'))`)
}

func abs(t *testing.T, p string) string {
	a, err := filepath.Abs(p)
	if err != nil {
		t.Fatal(err)
	}
	return a
}

// The page sends a score again when the answer got lost, and that mustn't fill the table.
func TestSameScoreTwice(t *testing.T) {
	s, _ := testServer(t)
	for range 3 {
		if rank, err := s.board.add(score{Game: "prazul", Name: "ANA", Score: 26}); err != nil || rank != 1 {
			t.Fatalf("rank %d, %v", rank, err)
		}
	}
	if n := len(s.board.top("prazul", 10)); n != 1 {
		t.Errorf("%d rows for one score", n)
	}
}

// Every game on the site has a highest score, or nobody could save one.
func TestEveryGameHasALimit(t *testing.T) {
	b, err := os.ReadFile("../public/index.json")
	if err != nil {
		t.Fatal(err)
	}
	var index struct{ Games []struct{ ID string } }
	if err := json.Unmarshal(b, &index); err != nil || len(index.Games) == 0 {
		t.Fatalf("%d games, %v", len(index.Games), err)
	}
	for _, g := range index.Games {
		if maxScore[g.ID] == 0 {
			t.Errorf("%s isn't in maxScore", g.ID)
		}
	}
	if len(maxScore) != len(index.Games) {
		t.Errorf("%d limits for %d games", len(maxScore), len(index.Games))
	}
}

func TestScores(t *testing.T) {
	s, ts := testServer(t)
	for _, c := range []struct {
		game, name string
		score      int
		want       int
	}{{"prazul", "VLD", 12, 200}, {"prazul", "ANA", 20, 200}, {"prazul", "ab", 5, 400}, {"nope", "VLD", 5, 400}, {"prazul", "VLD", 99999, 400}} {
		if code, out := call(t, ts, "POST", "/api/scores", "", map[string]any{"game": c.game, "name": c.name, "score": c.score}); code != c.want {
			t.Errorf("%v: %d %v", c, code, out)
		}
	}
	if code, _ := call(t, ts, "POST", "/api/scores", "", map[string]any{"game": "prazul", "name": "VLD", "score": 1}); code != 429 {
		t.Errorf("the sixth score in an hour got %d", code)
	}
	if top := s.board.top("prazul", 10); len(top) != 2 || top[0].Name != "ANA" {
		t.Errorf("table is %v", top)
	}
	res, err := http.Get(ts.URL + "/api/scores?game=podul")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var out map[string]json.RawMessage
	if json.NewDecoder(res.Body).Decode(&out); string(out["podul"]) != "[]" {
		t.Errorf("an empty table is %s, and the page needs []", out["podul"])
	}
}

func TestScoresSurviveACutLine(t *testing.T) {
	p := filepath.Join(t.TempDir(), "s.jsonl")
	os.WriteFile(p, []byte(`{"game":"podul","name":"AAA","score":9}`+"\n"+`{"game":"podul","na`), 0o600)
	b, err := openBoard(p)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := b.add(score{Game: "podul", Name: "BBB", Score: 10}); err != nil {
		t.Fatal(err)
	}
	b.close()
	if b, err = openBoard(p); err != nil || len(b.top("podul", 10)) != 2 {
		t.Fatalf("%v %v", err, b.top("podul", 10))
	}
	b.close()
}

func TestTableIsCapped(t *testing.T) {
	b, err := openBoard(filepath.Join(t.TempDir(), "s.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	defer b.close()
	for i := 1; i <= keepScores+20; i++ {
		b.add(score{Game: "podul", Name: "AAA", Score: i})
	}
	if n := len(b.top("podul", 1000)); n != keepScores {
		t.Errorf("%d scores kept", n)
	}
	if rank, _ := b.add(score{Game: "podul", Name: "AAA", Score: 1}); rank != 0 {
		t.Errorf("a bad score got rank %d", rank)
	}
}

func TestChat(t *testing.T) {
	s, ts := testServer(t)
	join := func(nick string) (int, string) {
		code, out := call(t, ts, "POST", "/api/chat/join", "", map[string]string{"nick": nick, "asl": "12 / Go / Debian"})
		tok, _ := out["token"].(string)
		return code, tok
	}
	_, ana := join("ana")
	_, dan := join("dan")
	for _, n := range []string{"ANA", "vlad", "PrazServ", "1x", "a b", ""} {
		if code, _ := join(n); code != 409 {
			t.Errorf("nick %q got %d", n, code)
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, "GET", ts.URL+"/api/chat/stream", nil)
	req.Header.Set("X-Chat-Token", dan)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	lines := bufio.NewScanner(res.Body)
	next := func(kind string) chatEvent {
		for lines.Scan() {
			var e chatEvent
			if json.Unmarshal(lines.Bytes(), &e); e.Kind == kind {
				return e
			}
		}
		t.Fatalf("the stream ended before a %s", kind)
		return chatEvent{}
	}
	if n := next("names"); len(n.Names) != 3 {
		t.Errorf("names are %v", n.Names)
	}
	say := func(tok, text string) string {
		_, out := call(t, ts, "POST", "/api/chat/say", tok, map[string]string{"text": text})
		n, _ := out["notice"].(string)
		return n
	}
	say(ana, "salut")
	if e := next("msg"); e.Nick != "ana" || e.Text != "salut" {
		t.Errorf("got %+v", e)
	}
	for _, bad := range []string{"16/f/craiova", "sună la 0744 123 456", "scrie-mi la a@b.ro", strings.Repeat("a", 401)} {
		s.chat.mu.Lock()
		s.chat.users[ana].credit = 5
		s.chat.mu.Unlock()
		if say(ana, bad) == "" {
			t.Errorf("%.30q went through", bad)
		}
	}
	if say(dan, "/kick ana") != "operators only" || say(dan, "/op nope") != "wrong key" {
		t.Error("somebody without the key is an operator")
	}
	say(dan, "/op "+s.chat.opKey)
	say(dan, "/ban ana spam")
	if e := next("ban"); e.Nick != "ana" {
		t.Errorf("got %+v", e)
	}
	s.chat.mu.Lock()
	for _, e := range s.chat.open[home].history.past {
		if e.Kind == "msg" && e.Nick == "ana" {
			t.Error("what a banned person said is still there")
		}
	}
	s.chat.mu.Unlock()
	if code, _ := join("ana2"); code != 409 {
		t.Error("a banned address got back in")
	}
}

func TestChatFlood(t *testing.T) {
	_, ts := testServer(t)
	_, out := call(t, ts, "POST", "/api/chat/join", "", map[string]string{"nick": "flood"})
	tok := out["token"].(string)
	last := 0
	for i := 0; i < 30; i++ {
		last, _ = call(t, ts, "POST", "/api/chat/say", tok, map[string]string{"text": strings.Repeat("x", i+1)})
	}
	if last != 403 {
		t.Errorf("thirty lines in a second and still in, got %d", last)
	}
}

func TestChatLetsGo(t *testing.T) {
	s, _ := testServer(t)
	if _, _, err := s.chat.join(joining{Nick: "gone", addr: "10.0.0.1"}); err != nil {
		t.Fatal(err)
	}
	s.chat.now = func() time.Time { return time.Now().Add(3 * time.Minute) }
	s.chat.sweep()
	if len(s.chat.users) != 0 {
		t.Error("somebody with no connection is still listed")
	}
	for i := 0; i < chatPerIP; i++ {
		if _, _, err := s.chat.join(joining{Nick: "n" + strconv.Itoa(i), addr: "10.0.0.2"}); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := s.chat.join(joining{Nick: "one_more", addr: "10.0.0.2"}); err != errMany {
		t.Errorf("one too many people from one address got %v", err)
	}
}

func goodSkill() map[string]any {
	return map[string]any{"type": "skill", "slug": "test-skill", "by": "ana", "description": "Use when testing that a submission goes through from start to finish.", "body": "# Test\n\n" + strings.Repeat("Run it twice and compare. ", 30)}
}

func TestSubmitAndReview(t *testing.T) {
	s, ts := testServer(t)
	dry := goodSkill()
	dry["dry_run"] = true
	if code, out := call(t, ts, "POST", "/api/submit", "", dry); code != 200 || out["saved"] != false {
		t.Fatalf("dry run: %d %v", code, out)
	}
	if all, _ := listSubmissions(s.data); len(all) != 0 {
		t.Fatal("a dry run was saved")
	}
	code, out := call(t, ts, "POST", "/api/submit", "", goodSkill())
	if code != 201 {
		t.Fatalf("%d %v", code, out)
	}
	id := out["id"].(string)
	if _, again := call(t, ts, "POST", "/api/submit", "", goodSkill()); again["id"] != id {
		t.Error("sending it twice made two")
	}
	code, out = call(t, ts, "POST", "/api/submit", "", map[string]any{"type": "entry", "name": "Cerc de robotică", "kind": "learn", "url": "https://example.com", "ro": "Un cerc de robotică la liceu, sâmbăta.", "source": "https://example.com/a", "where": "Str. Exemplu 1"})
	if code != 201 {
		t.Fatalf("%d %v", code, out)
	}
	entry := out["id"].(string)
	if code, _ := call(t, ts, "POST", "/api/submit", "", goodSkill()); code != 429 {
		t.Errorf("the fourth in a day got %d", code)
	}

	repo := t.TempDir()
	os.MkdirAll(filepath.Join(repo, "directory"), 0o755)
	b, err := os.ReadFile("../directory/directory.json")
	if err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(repo, "directory", "directory.json"), b, 0o644)
	for _, x := range []string{id, entry} {
		if err := review([]string{"-data", s.data, "-repo", repo, "accept", x[:10]}); err != nil {
			t.Fatal(err)
		}
	}
	md, err := os.ReadFile(filepath.Join(repo, "skills", "test-skill", "SKILL.md"))
	if err != nil || !strings.HasPrefix(string(md), "---\nname: test-skill\ndescription: Use when") {
		t.Errorf("%v %.80s", err, md)
	}
	after, _ := os.ReadFile(filepath.Join(repo, "directory", "directory.json"))
	var dir struct{ Entries, History []struct{ Name string } }
	if err := json.Unmarshal(after, &dir); err != nil || len(after) < len(b) {
		t.Fatalf("directory.json is broken: %v", err)
	}
	if last := dir.Entries[len(dir.Entries)-1].Name; !strings.Contains(last, "Cerc de robotică") {
		t.Errorf("the last entry is %q, not the one that was accepted", last)
	}
	if _, st := call(t, ts, "GET", "/api/submit/"+id, "", nil); st["status"] != "accepted" {
		t.Errorf("status is %v", st)
	}
	if err := review([]string{"-data", s.data, "-repo", repo, "accept", id}); err == nil {
		t.Error("accepted the same thing twice")
	}
}

func TestSubmitSaysNo(t *testing.T) {
	s, _ := testServer(t)
	for name, change := range map[string]func(*submission){
		"escape codes": func(x *submission) { x.Body += "\x1b[2J" },
		"path":         func(x *submission) { x.Slug = "../../etc" },
		"front matter": func(x *submission) { x.Description = "Use when\nname: other and some more text to make it long" },
		"short":        func(x *submission) { x.Body = "hi" },
		"type":         func(x *submission) { x.Type = "virus" },
		"taken":        func(x *submission) { x.Slug = "no-sudo-deploy" },
	} {
		b, _ := json.Marshal(goodSkill())
		var x submission
		json.Unmarshal(b, &x)
		change(&x)
		if _, bad, err := s.submit(x, true); err != nil || len(bad) == 0 {
			t.Errorf("%s went through (%v)", name, err)
		}
	}
}

func TestMCP(t *testing.T) {
	s, ts := testServer(t)
	rpc := func(method string, params any) map[string]any {
		_, out := call(t, ts, "POST", "/mcp", "", map[string]any{"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
		return out
	}
	tool := func(name string, args any) (string, bool) {
		r, ok := rpc("tools/call", map[string]any{"name": name, "arguments": args})["result"].(map[string]any)
		if !ok {
			t.Fatalf("%s gave no result", name)
		}
		return r["content"].([]any)[0].(map[string]any)["text"].(string), r["isError"].(bool)
	}
	if v := rpc("initialize", map[string]any{"protocolVersion": "2025-06-18"})["result"].(map[string]any)["protocolVersion"]; v != "2025-06-18" {
		t.Errorf("version is %v", v)
	}
	tools := rpc("tools/list", nil)["result"].(map[string]any)["tools"].([]any)
	if len(tools) != 6 {
		t.Errorf("%d tools", len(tools))
	}
	for _, x := range tools {
		m := x.(map[string]any)
		if m["description"] == "" || m["annotations"].(map[string]any)["readOnlyHint"] == nil {
			t.Errorf("%v has no description or no hints", m["name"])
		}
	}
	if out, _ := tool("search_directory", map[string]any{"query": "harvest"}); !strings.Contains(out, "Câmpia Islaz") {
		t.Errorf("search gave %.100s", out)
	}
	if out, _ := tool("read_page", map[string]any{"page": "skills/no-sudo-deploy"}); !strings.HasPrefix(out, "---") {
		t.Errorf("read_page gave %.60s", out)
	}
	if _, bad := tool("read_page", map[string]any{"page": "../../etc/passwd"}); !bad {
		t.Error("read a page that isn't one")
	}
	for _, page := range []string{"directory", "/games/prazul.md", "https://www.craiova.dev/ro/oltean", "home", "ro", "skills/no-sudo-deploy/SKILL.md"} {
		if out, bad := tool("read_page", map[string]any{"page": page}); bad || len(out) < 100 {
			t.Errorf("read_page %s gave %.60s", page, out)
		}
	}
	for q, want := range map[string]string{"campia islaz": `"id":"harvest"`, "PRAJITURI": `"id":"tiramisarie"`, "cafea cu submarine": "closest"} {
		if out, _ := tool("search_directory", map[string]any{"query": q, "lang": "ro"}); !strings.Contains(out, want) {
			t.Errorf("%q found %.200s", q, out)
		}
	}
	if out, _ := tool("search_directory", map[string]any{"query": "zzz"}); !strings.HasPrefix(out, "Nothing") {
		t.Errorf("zzz found %.100s", out)
	}
	if out, _ := tool("to_oltean", map[string]any{"message": "am reparat bug-ul"}); out != "reparai bug-ul" {
		t.Error(out)
	}
	if out, _ := tool("commit_in_oltean", map[string]any{"message": "am reparat bug-ul"}); out != "reparai bug-ul" {
		t.Error(out)
	}
	dry := goodSkill()
	dry["dry_run"] = true
	if out, bad := tool("submit_work", dry); bad || !strings.Contains(out, "nothing was saved") {
		t.Error(out)
	}
	if out, bad := tool("submit_work", goodSkill()); bad || !strings.Contains(out, "Sent, with id") {
		t.Error(out)
	}
	if all, _ := listSubmissions(s.data); len(all) != 1 {
		t.Errorf("%d in the queue", len(all))
	}
	if e := rpc("nope", nil)["error"]; e == nil {
		t.Error("no error for a method that doesn't exist")
	}
}

func TestDevSite(t *testing.T) {
	_, ts := testServer(t)
	get := func(path, accept, agent string) (int, string) {
		req, _ := http.NewRequest("GET", ts.URL+path, nil)
		req.Header.Set("Accept", accept)
		req.Header.Set("User-Agent", agent)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var b bytes.Buffer
		b.ReadFrom(res.Body)
		return res.StatusCode, b.String()
	}
	for _, c := range []struct{ path, accept, agent, want string }{
		{"/", "text/html", "Mozilla", "<!DOCTYPE html>"}, {"/", "*/*", "curl/8", "craiova.dev"}, {"/skills", "text/markdown", "x", "# Skills"}, {"/ro/", "text/html", "x", `lang="ro"`}, {"/directory.json", "*/*", "x", `"harvest"`},
	} {
		if code, body := get(c.path, c.accept, c.agent); code != 200 || !strings.Contains(body, c.want) {
			t.Errorf("%v: %d %.80s", c, code, body)
		}
	}
	for _, p := range []string{"/nope", "/../server/main.go", "/.git/config"} {
		if code, _ := get(p, "text/html", "x"); code != 404 {
			t.Errorf("%s got %d", p, code)
		}
	}
}
