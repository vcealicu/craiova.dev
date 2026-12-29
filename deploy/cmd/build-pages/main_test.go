package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"html"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"unicode/utf8"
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
	s, err := load(root)
	if err != nil {
		t.Fatal(err)
	}
	ordered(t, d.History)
	ordered(t, s.Town.History)
	for _, x := range s.Town.Sights {
		if x.ID == "" || x.Name == "" || x.NameRO == "" || x.EN == "" || x.RO == "" || (x.Where == "") != (x.WhereRO == "") || !strings.HasPrefix(x.Source, "http") {
			t.Errorf("%s is missing something", x.ID)
		}
	}
	for _, x := range s.Town.Quarters {
		if x.Name == "" || x.NameRO == "" || x.EN == "" || x.RO == "" || !strings.HasPrefix(x.Source, "http") {
			t.Errorf("%s is missing something", x.Name)
		}
	}
}

func ordered(t *testing.T, list []event) {
	t.Helper()
	last := 0
	for _, e := range list {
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

// TestFound reads the built pages the way a search engine and an agent do.
func TestFound(t *testing.T) {
	pub := filepath.Join(root, "public")
	read := func(p string) string {
		b, err := os.ReadFile(filepath.Join(pub, filepath.FromSlash(p)))
		if err != nil {
			t.Error(err)
		}
		return string(b)
	}
	first := func(re, s string) string {
		if m := regexp.MustCompile(re).FindStringSubmatch(s); m != nil {
			return html.UnescapeString(m[1])
		}
		return ""
	}
	titles, about := map[string]string{}, map[string]string{}
	locs := regexp.MustCompile(`<loc>https://www\.craiova\.dev(/[^<]*)</loc>\n    <lastmod>\d{4}-\d\d-\d\d</lastmod>`).FindAllStringSubmatch(read("sitemap.xml"), -1)
	if len(locs) < 70 {
		t.Fatalf("%d pages in the sitemap", len(locs))
	}
	for _, l := range locs {
		file := strings.TrimPrefix(l[1], "/")
		if file == "" || strings.HasSuffix(file, "/") {
			file += "index"
		}
		s := read(file + ".html")
		title, desc := first(`<title>([^<]*)</title>`, s), first(`<meta name="description" content="([^"]*)">`, s)
		if n := utf8.RuneCountInString(title); n < 20 || n > 80 || titles[title] != "" {
			t.Errorf("%s: %q is %d characters and also on %q", l[1], title, n, titles[title])
		}
		if n := utf8.RuneCountInString(desc); n < 40 || n > longestMeta || about[desc] != "" {
			t.Errorf("%s: the description is %d characters and also on %q", l[1], n, about[desc])
		}
		titles[title], about[desc] = l[1], l[1]
		if n := strings.Count(s, "<h1"); n != 1 {
			t.Errorf("%s has %d h1", l[1], n)
		}
		if first(`rel="canonical" href="https://www\.craiova\.dev([^"]*)"`, s) != l[1] {
			t.Errorf("%s isn't its own canonical", l[1])
		}
		if len(read(file+".md")) < 100 || first(`type="text/markdown" href="/([^"]*)"`, s) != file+".md" {
			t.Errorf("%s has no Markdown twin, or doesn't say so", l[1])
		}
		if img := first(`og:image" content="https://www\.craiova\.dev/([^"]*)"`, s); len(read(img)) < 1000 {
			t.Errorf("%s has no share image", l[1])
		}
		var ld any
		if err := json.Unmarshal([]byte(first(`(?s)<script type="application/ld\+json">(.*?)</script>`, s)), &ld); err != nil {
			t.Errorf("%s: %v", l[1], err)
		}
	}
	// every link in llms.txt goes somewhere
	for _, m := range regexp.MustCompile(`\]\(https://www\.craiova\.dev/([^)]+)\)`).FindAllStringSubmatch(read("llms.txt"), -1) {
		if !strings.HasPrefix(m[1], "mcp") { // craiovad answers those
			read(m[1])
		}
	}
	var idx struct {
		Skills []struct{ URL, Digest string }
	}
	if err := json.Unmarshal([]byte(read(".well-known/agent-skills/index.json")), &idx); err != nil || len(idx.Skills) == 0 {
		t.Fatal(err)
	}
	for _, x := range idx.Skills {
		if sum := sha256.Sum256([]byte(read(x.URL))); x.Digest != "sha256:"+hex.EncodeToString(sum[:]) {
			t.Errorf("%s doesn't match its digest", x.URL)
		}
	}
}

func TestMeta(t *testing.T) {
	long := strings.Repeat("a word or two, ", 20)
	for in, want := range map[string]string{
		"Short.": "Short.",
		"Use it when the thing is a thing and there are at least a hundred characters in here to begin with. " + long: "Use it when the thing is a thing and there are at least a hundred characters in here to begin with.",
	} {
		if got := (page{Description: in}).Meta(); got != want {
			t.Errorf("%q", got)
		}
	}
	if got := (page{Description: "ș" + long}).Meta(); utf8.RuneCountInString(got) > longestMeta || !utf8.ValidString(got) || !strings.HasSuffix(got, "…") || strings.Contains(got, ",…") {
		t.Errorf("%q", got)
	}
}

// TestDates checks that a page's date moves when its text does and not before.
func TestDates(t *testing.T) {
	d := &dates{was: map[string]dated{}, now: map[string]dated{}, today: "2026-01-01"}
	d.of("/a", "one")
	next := &dates{was: d.now, now: map[string]dated{}, today: "2026-02-02"}
	if got := next.of("/a", "one"); got != "2026-01-01" {
		t.Errorf("the same text is from %s", got)
	}
	if got := next.of("/a", "two"); got != "2026-02-02" {
		t.Errorf("new text is from %s", got)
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

// Every sight has a pin on the map of the centre, and every neighbourhood but the villages has its name on the other.
func TestMaps(t *testing.T) {
	s, err := load(root)
	if err != nil {
		t.Fatal(err)
	}
	p := page{site: s, Lang: "ro"}
	pins, err := p.StreetNames()
	if err != nil || len(pins) < 6 {
		t.Errorf("%d street names, %v", len(pins), err)
	}
	found := map[string]bool{}
	for _, a := range p.Areas() {
		found[a.ID] = true
	}
	for _, q := range s.Town.Quarters {
		if q.ID != "sate" && !found[q.ID] {
			t.Errorf("%s isn't on the map", q.NameRO)
		}
	}
	if svg := s.Map.picture(centreMap, 1); !strings.Contains(svg, "OpenStreetMap") || len(svg) > 200<<10 {
		t.Errorf("the map of the centre is %d bytes, or doesn't say whose data it is", len(svg))
	}
}
