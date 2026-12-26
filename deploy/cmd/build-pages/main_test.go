package main

import (
	"encoding/json"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

const root = "../../.."

func TestContent(t *testing.T) {
	s, err := load(root)
	if err != nil {
		t.Fatal(err)
	}
	if s.Dir.Entries == nil || (page{site: s}).Pick() == nil {
		t.Error("the directory has no pick")
	}
	dash := regexp.MustCompile(`—`)
	for _, d := range append(append([]doc{}, s.Skills...), s.Cookbooks...) {
		if dash.MatchString(d.Raw) {
			t.Errorf("%s has an em dash in it", d.Slug)
		}
	}
	for _, g := range s.Games {
		if _, err := os.Stat(filepath.Join(root, "public", "js", "games", g.ID+".js")); err != nil {
			t.Error(err)
		}
	}
}

// public/ is committed and deployed as it is, so it has to match what the sources say.
func TestPagesAreCurrent(t *testing.T) {
	out := t.TempDir()
	if _, err := build(root, out); err != nil {
		t.Fatal(err)
	}
	stale := 0
	filepath.WalkDir(out, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		rel, _ := filepath.Rel(out, p)
		want, _ := os.ReadFile(p)
		if have, err := os.ReadFile(filepath.Join(root, "public", rel)); err != nil || string(have) != string(want) {
			stale++
			t.Logf("public/%s is out of date", rel)
		}
		return nil
	})
	if stale > 0 {
		t.Errorf("%d pages are out of date, run: cd deploy && go run ./cmd/build-pages", stale)
	}
}

// The town's history goes in order, in both languages, with a source for each line.
func TestHistory(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(root, "directory", "directory.json"))
	if err != nil {
		t.Fatal(err)
	}
	var d directory
	if err := json.Unmarshal(b, &d); err != nil {
		t.Fatal(err)
	}
	last := 0
	for _, e := range d.History {
		if e.Year <= last || e.EN == "" || e.RO == "" || !strings.HasPrefix(e.Source, "http") {
			t.Errorf("%d is out of order or missing something", e.Year)
		}
		last = e.Year
	}
}

// Every Go program in a cookbook has to compile, and every shell block has to parse.
func TestCookbookCode(t *testing.T) {
	s, err := load(root)
	if err != nil {
		t.Fatal(err)
	}
	fence := regexp.MustCompile("(?ms)^```(\\w+)\n(.*?)^```")
	for _, d := range append(append([]doc{}, s.Skills...), s.Cookbooks...) {
		for i, m := range fence.FindAllStringSubmatch(d.Body, -1) {
			switch {
			case m[1] == "go" && strings.HasPrefix(m[2], "// file: main.go\n"):
				dir := t.TempDir()
				os.WriteFile(filepath.Join(dir, "main.go"), []byte(m[2]), 0o644)
				os.WriteFile(filepath.Join(dir, "go.mod"), []byte("module cookbook\n\ngo 1.22\n"), 0o644)
				cmd := exec.Command("go", "vet", ".")
				cmd.Dir = dir
				if out, err := cmd.CombinedOutput(); err != nil {
					t.Errorf("%s, block %d: %s", d.Slug, i+1, out)
				}
			case m[1] == "sh":
				cmd := exec.Command("bash", "-n")
				cmd.Stdin = strings.NewReader(m[2])
				if out, err := cmd.CombinedOutput(); err != nil {
					t.Errorf("%s, block %d: %s", d.Slug, i+1, out)
				}
			}
		}
	}
}

func TestMarkdown(t *testing.T) {
	for in, want := range map[string]string{
		"a `<b>` and **bold**":             "<p>a <code>&lt;b&gt;</code> and <strong>bold</strong></p>\n",
		"<script>x</script>":               "<p>&lt;script&gt;x&lt;/script&gt;</p>\n",
		"[x](javascript:alert(1))":         "<p>x)</p>\n",
		"[x](https://www.craiova.dev/abc)": "<p><a href=\"/abc\">x</a></p>\n",
		"- one\n- two\n  more":             "<ul>\n<li>one</li>\n<li>two more</li>\n</ul>\n",
	} {
		if got, _ := render(in); got != want {
			t.Errorf("%q gives %q, want %q", in, got, want)
		}
	}
}

func TestDirectoryChecks(t *testing.T) {
	ok := entry{ID: "a", Kind: "work", Name: "A", URL: "https://a.ro", EN: "x", RO: "x", Checked: "2026-12-26"}
	d := directory{Kinds: []kind{{ID: "work"}}, Entries: []entry{ok}}
	if err := d.check(); err != nil {
		t.Fatal(err)
	}
	for name, change := range map[string]func(*entry){"kind": func(e *entry) { e.Kind = "x" }, "url": func(e *entry) { e.URL = "javascript:x" }, "ro": func(e *entry) { e.RO = "" }, "id": func(e *entry) { e.ID = "" }} {
		e := ok
		change(&e)
		d.Entries = []entry{e}
		if d.check() == nil {
			t.Errorf("a bad %s went through", name)
		}
	}
}
