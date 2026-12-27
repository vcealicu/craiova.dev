package main

import (
	"bytes"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Reviewing from a browser, at /review, with the key in data/op.key. Accepting a directory entry
// puts it on the site at once, through /api/added. Skills and cookbooks wait for `craiovad review pull`
// and a commit, because other people's agents follow what's in them.

const (
	addedFor  = 10 * time.Second // how long the public list is remembered, since the command line changes the files too
	maxReview = 100              // rows of each kind on the page
)

// publicEntry is what anybody can see of an accepted entry.
type publicEntry struct {
	dirEntry
	By string `json:"by,omitempty"`
}

// added lists accepted entries that aren't in directory.json yet, newest first.
func (s *server) added() ([]publicEntry, error) {
	s.subs.Lock()
	defer s.subs.Unlock()
	if time.Since(s.addedAt) < addedFor {
		return s.addedList, nil
	}
	all, err := listSubmissions(s.data)
	if err != nil {
		return nil, err
	}
	out := []publicEntry{}
	for i := len(all) - 1; i >= 0; i-- {
		if o := all[i]; o.Type == "entry" && o.Status == "accepted" && !s.content.has(o) {
			out = append(out, publicEntry{dirEntry{ID: "new-" + o.ID[:8], Kind: o.Kind, Name: o.Name, URL: o.URL, Where: o.Where, EN: o.EN, RO: o.RO, Source: o.Source, Checked: o.At[:10]}, o.By})
		}
	}
	s.addedList, s.addedAt = out, time.Now()
	return out, nil
}

// has says whether an entry has made it into directory.json since it was accepted.
func (c *content) has(o *submission) bool {
	for _, e := range c.dir {
		if strings.EqualFold(e.Name, o.Name) && e.Kind == o.Kind {
			return true
		}
	}
	return false
}

// operator checks the key. Wrong ones are counted, so nobody gets to try many.
func (s *server) operator(w http.ResponseWriter, r *http.Request) bool {
	w.Header().Set("Cache-Control", "no-store")
	who := s.client(r)
	if s.wrong.spent(who, time.Now()) {
		fail(w, http.StatusTooManyRequests, "too many wrong keys, try again in an hour")
		return false
	}
	if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Op-Key")), []byte(s.chat.opKey)) != 1 {
		s.wrong.allow(who, time.Now())
		fail(w, http.StatusForbidden, "that isn't the key")
		return false
	}
	return true
}

// spent says whether a key has used up its share, without counting this time.
func (l *limiter) spent(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return now.Sub(l.start) < l.window && (l.total >= l.all || l.seen[key] >= l.n)
}

func (s *server) reviewRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/added", func(w http.ResponseWriter, r *http.Request) {
		list, err := s.added()
		if err != nil {
			log.Print("added: ", err)
			fail(w, http.StatusInternalServerError, "couldn't read the list")
			return
		}
		w.Header().Set("Access-Control-Allow-Origin", "*")
		reply(w, http.StatusOK, map[string]any{"entries": list})
	})
	mux.HandleFunc("GET /api/review", func(w http.ResponseWriter, r *http.Request) {
		if !s.operator(w, r) {
			return
		}
		s.subs.Lock()
		all, err := listSubmissions(s.data)
		s.subs.Unlock()
		if err != nil {
			fail(w, http.StatusInternalServerError, err.Error())
			return
		}
		reports, err := s.chat.readReports()
		if err != nil {
			fail(w, http.StatusInternalServerError, err.Error())
			return
		}
		waiting, live := []*submission{}, []*submission{}
		for i := len(all) - 1; i >= 0; i-- {
			switch o := all[i]; {
			case o.Status == "pending" && len(waiting) < maxReview:
				waiting = append(waiting, o)
			case o.Status == "accepted" && !o.Kept && o.Type != "note" && len(live) < maxReview:
				live = append(live, o)
			}
		}
		reply(w, http.StatusOK, map[string]any{"waiting": waiting, "accepted": live, "reports": reports})
	})
	mux.HandleFunc("POST /api/review/{id}", func(w http.ResponseWriter, r *http.Request) {
		if !s.operator(w, r) {
			return
		}
		var in struct {
			Do   string      `json:"do"` // accept or decline
			Note string      `json:"note"`
			Edit *submission `json:"edit"` // an entry, tidied up before it goes on the site
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxSubmission)).Decode(&in); err != nil {
			fail(w, http.StatusBadRequest, "do is accept or decline")
			return
		}
		bad, err := s.decide(r.PathValue("id"), in.Do, in.Note, in.Edit)
		switch {
		case errors.Is(err, fs.ErrNotExist):
			fail(w, http.StatusNotFound, "no such submission")
		case err != nil:
			fail(w, http.StatusBadRequest, err.Error())
		case len(bad) > 0:
			reply(w, http.StatusUnprocessableEntity, map[string]any{"error": "a few things to fix", "fix": bad})
		default:
			reply(w, http.StatusOK, map[string]any{"ok": true})
		}
	})
	mux.HandleFunc("DELETE /api/review/reports", func(w http.ResponseWriter, r *http.Request) {
		if !s.operator(w, r) {
			return
		}
		var in struct {
			N int `json:"n"` // how many were on the page, so one that came in since isn't lost
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&in); err != nil || in.N < 1 {
			fail(w, http.StatusBadRequest, "n is how many of the oldest reports to delete")
			return
		}
		if err := s.chat.dropReports(in.N); err != nil {
			fail(w, http.StatusInternalServerError, err.Error())
			return
		}
		reply(w, http.StatusOK, map[string]any{"ok": true})
	})
}

func (s *server) decide(id, do, note string, edit *submission) ([]string, error) {
	s.subs.Lock()
	defer s.subs.Unlock()
	o, err := loadSubmission(s.data, id)
	if err != nil {
		return nil, err
	}
	if len(note) > 600 {
		return nil, errors.New("600 characters at most")
	}
	switch do {
	case "accept":
		if o.Status == "declined" {
			return nil, errors.New("it's already declined")
		}
		if edit != nil && o.Type == "entry" {
			o.Name, o.Kind, o.URL, o.Where, o.EN, o.RO, o.By = edit.Name, edit.Kind, edit.URL, edit.Where, edit.EN, edit.RO, edit.By
			o.tidy()
			if bad := o.check(s.content.kinds); len(bad) > 0 {
				return bad, nil
			}
		}
		o.Status = "accepted"
	case "decline": // also takes down one that was accepted
		if o.Kept {
			return nil, errors.New("it's in the repository now, so take it out there")
		}
		o.Status = "declined"
	default:
		return nil, errors.New("do is accept or decline")
	}
	o.Note = note
	s.addedAt = time.Time{}
	return nil, o.save(s.data)
}

// tidy fills in what can be worked out, so people have less to type.
func (s *submission) tidy() {
	for _, v := range []*string{&s.By, &s.Name, &s.Kind, &s.URL, &s.Where, &s.EN, &s.RO, &s.Source, &s.Title, &s.Slug, &s.Description, &s.Needs} {
		*v = strings.TrimSpace(*v)
	}
	if s.Type != "entry" {
		return
	}
	for _, v := range []*string{&s.URL, &s.Source} {
		if *v != "" && !strings.Contains(*v, "://") && strings.Contains(*v, ".") {
			*v = "https://" + *v
		}
	}
	if s.URL == "" && len(s.Where) >= 5 && s.Name != "" { // a place with an address is on the map
		s.URL = "https://www.google.com/maps/search/?api=1&query=" + url.QueryEscape(s.Name+", "+s.Where+", Craiova")
	}
	if s.Source == "" {
		s.Source = s.URL
	}
}

func (c *chat) reportsPath() string { return filepath.Join(c.data, "reports.jsonl") }

// readReports gives the newest reports first, as they were written.
func (c *chat) readReports() ([]json.RawMessage, error) {
	c.mu.Lock()
	b, err := os.ReadFile(c.reportsPath())
	c.mu.Unlock()
	out := []json.RawMessage{}
	if errors.Is(err, fs.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	lines := bytes.Split(bytes.TrimSpace(b), []byte("\n"))
	for i := len(lines) - 1; i >= 0; i-- {
		if json.Valid(lines[i]) {
			out = append(out, lines[i])
		}
	}
	return out, nil
}

// dropReports deletes the n oldest.
func (c *chat) dropReports(n int) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	b, err := os.ReadFile(c.reportsPath())
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	for ; n > 0 && len(b) > 0; n-- {
		_, b, _ = bytes.Cut(b, []byte("\n"))
	}
	if err := os.WriteFile(c.reportsPath()+".tmp", b, 0o600); err != nil {
		return err
	}
	return os.Rename(c.reportsPath()+".tmp", c.reportsPath())
}

// tellOperators shows a line to the operators who are in the chat.
func (c *chat) tellOperators(line string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for t, u := range c.users {
		if u.op {
			c.direct(t, chatEvent{Kind: "note", Text: line})
		}
	}
}
