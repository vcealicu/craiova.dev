package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// asOp calls the review API with a key.
func asOp(t *testing.T, ts *httptest.Server, method, path, key string, body any) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(body)
	req, err := http.NewRequest(method, ts.URL+path, strings.NewReader(string(b)))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("X-Op-Key", key)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	out := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func names(t *testing.T, ts *httptest.Server) string {
	t.Helper()
	_, out := call(t, ts, "GET", "/api/added", "", nil)
	var s []string
	for _, e := range out["entries"].([]any) {
		s = append(s, e.(map[string]any)["name"].(string))
	}
	return strings.Join(s, ",")
}

func TestReviewInTheBrowser(t *testing.T) {
	s, ts := testServer(t)
	s.sends = newLimiter(100, 100, time.Hour)
	key := s.chat.opKey

	// a name, an address and a sentence are enough
	code, out := call(t, ts, "POST", "/api/submit", "", map[string]any{"type": "entry", "name": " Covrigăria ", "kind": "place", "where": "Str. Exemplu 1", "ro": "Covrigi calzi."})
	if code != 201 {
		t.Fatalf("%d %v", code, out)
	}
	id := out["id"].(string)
	o, _ := loadSubmission(s.data, id)
	if o.Name != "Covrigăria" || !strings.HasPrefix(o.URL, "https://www.google.com/maps/search/") || o.Source != o.URL {
		t.Errorf("not tidied up: %+v", o)
	}
	if code, out := call(t, ts, "POST", "/api/submit", "", map[string]any{"type": "entry", "name": "Nicăieri", "kind": "place", "ro": "Un loc fără adresă."}); code != 422 {
		t.Errorf("no link and no address got %d %v", code, out)
	}
	if code, _ := call(t, ts, "POST", "/api/submit", "", map[string]any{"type": "entry", "name": "Rău", "kind": "place", "url": "javascript:alert(1)//.", "ro": "Un link rău de tot."}); code != 422 {
		t.Errorf("a javascript link got %d", code)
	}
	code, out = call(t, ts, "POST", "/api/submit", "", map[string]any{"type": "note", "about": "harvest", "body": "Programul s-a schimbat."})
	if code != 201 {
		t.Fatalf("a correction got %d %v", code, out)
	}
	note := out["id"].(string)

	// nothing shows before somebody has read it, and nobody reads it without the key
	if got := names(t, ts); got != "" {
		t.Errorf("%q is public before review", got)
	}
	_, list := asOp(t, ts, "GET", "/api/review", key, nil)
	if n := len(list["waiting"].([]any)); n != 2 {
		t.Errorf("%d waiting, not 2", n)
	}

	// accepted with a correction, and it's on the site at once
	edit := map[string]any{"type": "entry", "name": "Covrigăria", "kind": "place", "url": "exemplu.ro", "where": "Str. Exemplu 1", "ro": "Covrigi calzi, de la șapte.", "en": "Hot pretzels, from seven."}
	if code, out := asOp(t, ts, "POST", "/api/review/"+id, key, map[string]any{"do": "accept", "edit": edit}); code != 200 {
		t.Fatalf("%d %v", code, out)
	}
	if got := names(t, ts); got != "Covrigăria" {
		t.Errorf("public now: %q", got)
	}
	if o, _ := loadSubmission(s.data, id); o.URL != "https://exemplu.ro" || o.EN == "" || o.Status != "accepted" {
		t.Errorf("%+v", o)
	}
	if code, out := asOp(t, ts, "POST", "/api/review/"+id, key, map[string]any{"do": "accept", "edit": map[string]any{"name": "x"}}); code != 422 || out["fix"] == nil {
		t.Errorf("a broken edit got %d %v", code, out)
	}
	if code, _ := asOp(t, ts, "POST", "/api/review/"+note, key, map[string]any{"do": "accept"}); code != 200 {
		t.Errorf("a note got %d", code)
	}
	if got := names(t, ts); got != "Covrigăria" {
		t.Errorf("a note is public: %q", got)
	}

	// pull writes it into the repository once, and after a deploy it isn't listed twice
	repo := t.TempDir()
	os.MkdirAll(filepath.Join(repo, "directory"), 0o755)
	b, _ := os.ReadFile("../directory/directory.json")
	os.WriteFile(filepath.Join(repo, "directory", "directory.json"), b, 0o644)
	for range 2 {
		if err := review([]string{"-data", s.data, "-repo", repo, "pull"}); err != nil {
			t.Fatal(err)
		}
	}
	after, _ := os.ReadFile(filepath.Join(repo, "directory", "directory.json"))
	if n := strings.Count(string(after), `"Covrigăria"`); n != 1 || !json.Valid(after) {
		t.Errorf("it's in directory.json %d times", n)
	}
	if got := names(t, ts); got != "Covrigăria" {
		t.Errorf("between the pull and the deploy it went away: %q", got)
	}
	s.subs.Lock()
	s.content.dir, s.addedAt = append(s.content.dir, dirEntry{Name: "Covrigăria", Kind: "place"}), time.Time{}
	s.subs.Unlock()
	if got := names(t, ts); got != "" {
		t.Errorf("listed twice: %q", got)
	}
	if code, _ := asOp(t, ts, "POST", "/api/review/"+id, key, map[string]any{"do": "decline"}); code != 400 {
		t.Errorf("took down something that's in the repository, %d", code)
	}
}

func TestReviewNeedsTheKey(t *testing.T) {
	s, ts := testServer(t)
	for i, k := range []string{"", "x", s.chat.opKey + "x"} {
		if code, _ := asOp(t, ts, "GET", "/api/review", k, nil); code != 403 {
			t.Errorf("key %d got %d", i, code)
		}
	}
	if code, _ := asOp(t, ts, "GET", "/api/review", s.chat.opKey, nil); code != 429 {
		t.Errorf("after three wrong keys the next one got %d", code)
	}
	for _, path := range []string{"POST /api/review/" + strings.Repeat("a", 32), "DELETE /api/review/reports"} {
		m, p, _ := strings.Cut(path, " ")
		s.wrong = newLimiter(3, 100, time.Hour)
		if code, _ := asOp(t, ts, m, p, "x", map[string]any{"do": "accept", "n": 1}); code != 403 {
			t.Errorf("%s got %d without the key", path, code)
		}
	}
}

func TestReportsOnThePage(t *testing.T) {
	s, ts := testServer(t)
	os.WriteFile(s.chat.reportsPath(), []byte("{\"why\":\"unu\"}\n{\"why\":\"doi\"}\n"), 0o600)
	_, out := asOp(t, ts, "GET", "/api/review", s.chat.opKey, nil)
	if r := out["reports"].([]any); len(r) != 2 || r[0].(map[string]any)["why"] != "doi" {
		t.Fatalf("reports are %v", r)
	}
	f, _ := os.OpenFile(s.chat.reportsPath(), os.O_APPEND|os.O_WRONLY, 0o600) // one comes in while the page is open
	f.WriteString("{\"why\":\"trei\"}\n")
	f.Close()
	if code, _ := asOp(t, ts, "DELETE", "/api/review/reports", s.chat.opKey, map[string]any{"n": 2}); code != 200 {
		t.Fatal(code)
	}
	if left, _ := s.chat.readReports(); len(left) != 1 || !strings.Contains(string(left[0]), "trei") {
		t.Errorf("left with %s", left)
	}
}
