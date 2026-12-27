package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Work sent in by people and their agents. Everything waits in data/submissions until an operator
// has read it, at /review or with `craiovad review`. Nothing here publishes anything.

const (
	maxSubmission = 96 << 10
	maxPending    = 400
)

type submission struct {
	ID   string `json:"id"`
	At   string `json:"at"`
	Type string `json:"type"`         // skill, cookbook, entry or note
	By   string `json:"by,omitempty"` // a name or a GitHub handle, shown in the commit

	// a skill or a cookbook. A note, which is an idea or a correction, has a body and sometimes the id of an entry
	Slug        string `json:"slug,omitempty"`
	Title       string `json:"title,omitempty"`
	Description string `json:"description,omitempty"`
	Needs       string `json:"needs,omitempty"`
	Body        string `json:"body,omitempty"`
	About       string `json:"about,omitempty"`

	// a directory entry
	Name   string `json:"name,omitempty"`
	Kind   string `json:"kind,omitempty"`
	URL    string `json:"url,omitempty"`
	Where  string `json:"where,omitempty"`
	EN     string `json:"en,omitempty"`
	RO     string `json:"ro,omitempty"`
	Source string `json:"source,omitempty"`

	Status string `json:"status"` // pending, accepted or declined
	Note   string `json:"note,omitempty"`
	Kept   bool   `json:"kept,omitempty"` // written into the repository
}

var (
	reSlug = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	reID   = regexp.MustCompile(`^[0-9a-f]{32}$`)
)

// check says everything that's wrong at once, so an agent can fix it in one go.
func (s *submission) check(kinds []string) []string {
	var bad []string
	need := func(ok bool, msg string) {
		if !ok {
			bad = append(bad, msg)
		}
	}
	short := func(name, v string, most int) {
		need(utf8.RuneCountInString(v) <= most, fmt.Sprintf("%s is %d characters at most", name, most))
		need(!strings.ContainsRune(v, '\n'), name+" is one line")
	}
	link := func(name, v string) {
		u, err := url.Parse(v)
		need(err == nil && (u.Scheme == "https" || u.Scheme == "http") && strings.Contains(u.Host, ".") && len(v) <= 500, name+" is a full address that starts with https://")
	}
	for _, v := range []string{s.By, s.Slug, s.Title, s.Description, s.Needs, s.Body, s.About, s.Name, s.Kind, s.URL, s.Where, s.EN, s.RO, s.Source} {
		// this ends up in a terminal and in a repository
		if strings.ContainsFunc(v, func(r rune) bool {
			return unicode.IsControl(r) && r != '\n' && r != '\t' || unicode.Is(unicode.Bidi_Control, r)
		}) || !utf8.ValidString(v) {
			return []string{"take out the control characters, only newlines and tabs are fine"}
		}
	}
	short("by", s.By, 60)
	switch s.Type {
	case "skill", "cookbook":
		need(reSlug.MatchString(s.Slug) && len(s.Slug) <= 50, "slug is lower case words with hyphens, 50 characters at most, like no-sudo-deploy")
		short("description", s.Description, 400)
		need(len(s.Description) >= 40, "description needs at least 40 characters. For a skill, say when to use it")
		need(len(s.Body) >= 400, "body is the Markdown without the front matter, and it needs at least 400 characters")
		need(!strings.HasPrefix(strings.TrimSpace(s.Body), "---"), "leave the front matter out of body, it's made from the other fields")
		if s.Type == "cookbook" {
			short("title", s.Title, 80)
			short("needs", s.Needs, 200)
			need(len(s.Title) >= 5, "a cookbook needs a title")
		}
	case "entry":
		short("name", s.Name, 80)
		short("where", s.Where, 100)
		short("en", s.EN, 400)
		short("ro", s.RO, 400)
		need(len(s.Name) >= 2, "name is needed")
		need(slices.Contains(kinds, s.Kind), "kind is one of "+strings.Join(kinds, ", "))
		need(len(s.EN) >= 10 || len(s.RO) >= 10, "say what it is in en or in ro, 10 characters at least. Both is better")
		if s.URL == "" {
			return append(bad, "a link or a street address is needed, so people can find it")
		}
		link("url", s.URL)
		link("source", s.Source)
	case "note":
		short("about", s.About, 60)
		n := utf8.RuneCountInString(strings.TrimSpace(s.Body))
		need(n >= 10 && n <= 2000, "body is between 10 and 2,000 characters")
	default:
		return []string{`type is "skill", "cookbook", "entry" or "note"`}
	}
	return bad
}

func subDir(data string) string { return filepath.Join(data, "submissions") }

func (s *submission) save(data string) error {
	b, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(subDir(data), 0o700); err != nil {
		return err
	}
	path := filepath.Join(subDir(data), s.ID+".json")
	if err := os.WriteFile(path+".tmp", append(b, '\n'), 0o600); err != nil {
		return err
	}
	return os.Rename(path+".tmp", path)
}

func loadSubmission(data, id string) (*submission, error) {
	if !reID.MatchString(id) {
		return nil, fs.ErrNotExist
	}
	b, err := os.ReadFile(filepath.Join(subDir(data), id+".json"))
	if err != nil {
		return nil, err
	}
	var s submission
	if err := json.Unmarshal(b, &s); err != nil {
		return nil, fmt.Errorf("submission %s: %w", id, err)
	}
	return &s, nil
}

func listSubmissions(data string) ([]*submission, error) {
	files, err := filepath.Glob(filepath.Join(subDir(data), "*.json"))
	if err != nil {
		return nil, err
	}
	var out []*submission
	for _, f := range files {
		s, err := loadSubmission(data, strings.TrimSuffix(filepath.Base(f), ".json"))
		if err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	slices.SortFunc(out, func(a, b *submission) int { return strings.Compare(a.At, b.At) })
	return out, nil
}

var errQueue = errors.New("the queue is full, open a pull request instead")

// submit checks a submission and, unless it's a dry run, puts it in the queue.
func (s *server) submit(in submission, dry bool) (string, []string, error) {
	in.tidy()
	if bad := in.check(s.content.kinds); len(bad) > 0 {
		return "", bad, nil
	}
	if _, taken := s.content.pages[in.Type+"s/"+in.Slug]; taken {
		return "", []string{"there's already a " + in.Type + " called " + in.Slug + ". To change it, open a pull request"}, nil
	}
	if dry {
		return "", nil, nil
	}
	s.subs.Lock()
	defer s.subs.Unlock()
	all, err := listSubmissions(s.data)
	if err != nil {
		return "", nil, err
	}
	pending := 0
	for _, o := range all {
		if o.Status != "pending" {
			continue
		}
		pending++
		if o.Type == in.Type && o.Slug == in.Slug && o.Name == in.Name && o.URL == in.URL && o.Body == in.Body {
			return o.ID, nil, nil // sent twice, and agents do
		}
	}
	if pending >= maxPending {
		return "", nil, errQueue
	}
	in.ID, in.At, in.Status, in.Note, in.Kept = newToken(), time.Now().UTC().Format(time.RFC3339), "pending", "", false
	if err := in.save(s.data); err != nil {
		return "", nil, err
	}
	go s.chat.tellOperators("Something new to review: " + in.Type + " " + in.Slug + in.Name + " https://www.craiova.dev/review")
	return in.ID, nil, nil
}

func (s *server) submitRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/submit", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			submission
			DryRun bool `json:"dry_run"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxSubmission))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&in); err != nil {
			fail(w, http.StatusBadRequest, "that isn't a submission ("+err.Error()+"). The fields are at https://www.craiova.dev/contribute.md")
			return
		}
		if !in.DryRun && !s.sends.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, "twenty a day from one address. A pull request has no limit")
			return
		}
		id, bad, err := s.submit(in.submission, in.DryRun)
		switch {
		case errors.Is(err, errQueue):
			fail(w, http.StatusServiceUnavailable, err.Error())
		case err != nil:
			fail(w, http.StatusInternalServerError, "couldn't save it, try again")
		case len(bad) > 0:
			reply(w, http.StatusUnprocessableEntity, map[string]any{"error": "a few things to fix", "fix": bad})
		case in.DryRun:
			reply(w, http.StatusOK, map[string]any{"ok": true, "saved": false})
		default:
			reply(w, http.StatusCreated, map[string]any{"ok": true, "saved": true, "id": id, "status": "https://www.craiova.dev/api/submit/" + id})
		}
	})
	mux.HandleFunc("GET /api/submit/{id}", func(w http.ResponseWriter, r *http.Request) {
		sub, err := loadSubmission(s.data, r.PathValue("id"))
		if err != nil {
			fail(w, http.StatusNotFound, "no such submission")
			return
		}
		reply(w, http.StatusOK, map[string]string{"id": sub.ID, "type": sub.Type, "what": sub.Slug + sub.Name, "at": sub.At, "status": sub.Status, "note": sub.Note})
	})
}

// ---- craiovad review ----

// file gives a submission as it would sit in the repository.
func (s *submission) file() (string, string) {
	switch s.Type {
	case "skill":
		return filepath.Join("skills", s.Slug, "SKILL.md"), fmt.Sprintf("---\nname: %s\ndescription: %s\n---\n\n%s\n", s.Slug, s.Description, strings.TrimSpace(s.Body))
	case "cookbook":
		needs := ""
		if s.Needs != "" {
			needs = "needs: " + s.Needs + "\n"
		}
		return filepath.Join("cookbooks", s.Slug+".md"), fmt.Sprintf("---\ntitle: %s\ndescription: %s\n%supdated: %s\n---\n\n%s\n", s.Title, s.Description, needs, s.At[:10], strings.TrimSpace(s.Body))
	}
	return "", ""
}

func review(args []string) error {
	fl := flag.NewFlagSet("review", flag.ExitOnError)
	data := fl.String("data", "/var/www/craiova.dev/data", "the data folder")
	repo := fl.String("repo", ".", "the repository that accepted work is written into")
	fl.Usage = func() {
		fmt.Fprint(fl.Output(), `craiovad review [-data DIR] [-repo DIR]          what's waiting
craiovad review link                            the address for reviewing in a browser. It has the key in it
craiovad review pull                            write everything accepted in the browser into the repository
craiovad review show ID                         read one
craiovad review accept ID                       write it into the repository, for you to check, commit and deploy
craiovad review decline ID "why"                say no, and the sender can read why
An ID can be shortened to its first characters.
`)
	}
	if err := fl.Parse(args); err != nil {
		return err
	}
	all, err := listSubmissions(*data)
	if err != nil {
		return err
	}
	if fl.NArg() == 0 {
		n := 0
		for _, s := range all {
			if s.Status == "pending" {
				n++
				fmt.Printf("%s  %s  %-8s  %s%s", s.ID[:8], s.At[:10], s.Type, s.Slug, s.Name)
				if s.By != "" {
					fmt.Printf("  by %s", s.By)
				}
				fmt.Println()
			}
		}
		fmt.Printf("%d waiting\n", n)
		return nil
	}
	switch fl.Arg(0) {
	case "link":
		key, err := os.ReadFile(filepath.Join(*data, "op.key"))
		if err != nil {
			return err
		}
		fmt.Printf("https://www.craiova.dev/review#%s\n", strings.TrimSpace(string(key)))
		return nil
	case "pull":
		n := 0
		for _, s := range all {
			if s.Status != "accepted" || s.Kept || s.Type == "note" {
				continue
			}
			where, err := s.write(*repo)
			if err != nil {
				return fmt.Errorf("%s %s%s: %w", s.ID[:8], s.Slug, s.Name, err)
			}
			if err := s.save(*data); err != nil {
				return err
			}
			n++
			fmt.Printf("%s %s%s is in %s\n", s.ID[:8], s.Slug, s.Name, where)
		}
		if n > 0 {
			fmt.Println(afterwards)
		} else {
			fmt.Println("nothing new")
		}
		return nil
	}
	if fl.NArg() < 2 {
		fl.Usage()
		return errors.New("which one?")
	}
	var s *submission
	for _, o := range all {
		if strings.HasPrefix(o.ID, fl.Arg(1)) {
			if s != nil {
				return errors.New("more than one starts like that, give more of the id")
			}
			s = o
		}
	}
	if s == nil {
		return errors.New("no such submission")
	}
	switch fl.Arg(0) {
	case "show":
		if path, text := s.file(); path != "" {
			fmt.Printf("%s  %s  by %s\n\n%s", s.Status, path, s.By, text)
			return nil
		}
		b, err := json.MarshalIndent(s, "", "  ")
		fmt.Println(string(b))
		return err
	case "decline":
		s.Status, s.Note = "declined", strings.Join(fl.Args()[2:], " ")
		return s.save(*data)
	case "accept":
		if s.Status != "pending" {
			return fmt.Errorf("it's already %s", s.Status)
		}
		s.Status = "accepted"
		if s.Type == "note" {
			return s.save(*data)
		}
		where, err := s.write(*repo)
		if err != nil {
			return err
		}
		if err := s.save(*data); err != nil {
			return err
		}
		fmt.Printf("written to %s\n%s\n", where, afterwards)
		return nil
	}
	fl.Usage()
	return fmt.Errorf("don't know how to %q", fl.Arg(0))
}

const afterwards = "read the diff, build the pages (cd deploy && go run ./cmd/build-pages), commit, then deploy/deploy.sh"

// write puts an accepted submission into the repository and says where. It never writes over something that's there.
func (s *submission) write(repo string) (string, error) {
	path, text := s.file()
	if path == "" {
		where := filepath.Join("directory", "directory.json")
		err := s.addEntry(filepath.Join(repo, where))
		s.Kept = err == nil
		return where, err
	}
	if err := os.MkdirAll(filepath.Dir(filepath.Join(repo, path)), 0o755); err != nil {
		return "", err
	}
	f, err := os.OpenFile(filepath.Join(repo, path), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return "", err
	}
	_, err = f.WriteString(text)
	err = errors.Join(err, f.Close())
	s.Kept = err == nil
	return path, err
}

// addEntry puts a directory entry after the last one, leaving the rest of the file as it's written.
func (s *submission) addEntry(path string) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	en, ro := s.EN, s.RO
	if en == "" {
		en = "TRANSLATE: " + ro
	}
	if ro == "" {
		ro = "TRADU: " + en
	}
	id := strings.Trim(regexp.MustCompile(`[^a-z0-9]+`).ReplaceAllString(strings.ToLower(s.Name), "-"), "-")
	if strings.Contains(string(b), `"id": "`+id+`"`) || id == "" {
		id += "-" + s.ID[:4]
	}
	q := func(v string) string {
		var out strings.Builder
		e := json.NewEncoder(&out)
		e.SetEscapeHTML(false)
		_ = e.Encode(v) // a string always encodes
		return strings.TrimSpace(out.String())
	}
	where := ""
	if s.Where != "" {
		where = "\n      \"where\": " + q(s.Where) + ","
	}
	entry := fmt.Sprintf(",\n    {\n      \"id\": %s, \"kind\": %s,\n      \"name\": %s,\n      \"url\": %s,%s\n      \"en\": %s,\n      \"ro\": %s,\n      \"source\": %s, \"checked\": %s\n    }",
		q(id), q(s.Kind), q(s.Name), q(s.URL), where, q(en), q(ro), q(s.Source), q(time.Now().Format(time.DateOnly)))
	text := string(b)
	start := strings.Index(text, "\n  \"entries\": [")
	i := -1
	if start >= 0 { // the end of that list, whatever comes after it
		i = strings.Index(text[start:], "\n  ]")
	}
	if i < 0 {
		return errors.New("directory.json doesn't look as expected, add this by hand:" + entry)
	}
	text = text[:start+i] + entry + text[start+i:]
	if !json.Valid([]byte(text)) {
		return errors.New("that would break directory.json, add this by hand:" + entry)
	}
	return os.WriteFile(path, []byte(text), 0o644)
}
