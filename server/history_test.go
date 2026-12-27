package main

import (
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func texts(es []chatEvent) []string {
	var out []string
	for _, e := range es {
		if e.Kind == "msg" || e.Kind == "me" {
			out = append(out, e.Text)
		}
	}
	return out
}

// TestHistorySurvives is a deploy. What was said is still there and in order, an open page gets only
// what it missed, and what was taken down doesn't come back.
func TestHistorySurvives(t *testing.T) {
	c, dir := testChat(t)
	ana, ion := newMember(t, c, "ana", "10.0.0.1"), newMember(t, c, "ion", "10.0.0.2")
	p, err := c.create(ana.tok, "echipa", "", true)
	if err != nil {
		t.Fatal(err)
	}
	tell(t, c, ion, "", "/join echipa/"+p.Invite)
	tell(t, c, ana, home, "salut, țâșni <b>")
	tell(t, c, ana, home, "/me bea o cafea")
	tell(t, c, ana, "echipa", "la 7")
	tell(t, c, ion, "echipa", "urât")
	seen := c.open[home].history.past[0].ID

	restart := func() *chat {
		t.Helper()
		n, err := openChat(dir)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { n.close() })
		return n
	}
	c2 := restart()
	for name, want := range map[string]string{home: "salut, țâșni <b>|bea o cafea", "echipa": "la 7|urât", "dev": ""} {
		past := c2.open[name].history.past
		if got := strings.Join(texts(past), "|"); got != want {
			t.Errorf("#%s has %q after a restart", name, got)
		}
		for _, e := range past {
			if e.Chan != name || e.ID > c2.next || e.At == 0 || slices.Contains([]string{"join", "quit", "names"}, e.Kind) {
				t.Errorf("#%s remembers %+v", name, e)
			}
		}
	}
	_, past, err := c2.subscribe("", "10.0.0.3", home, map[string]int64{home: seen})
	if got := texts(past); err != nil || len(got) != 1 || got[0] != "bea o cafea" {
		t.Errorf("a page that had the first line got %q, %v", got, err)
	}
	if st, _ := os.Stat(historyPath(dir, "echipa")); st.Mode().Perm() != 0o600 {
		t.Error("others can read what was said")
	}

	// a ban, a clear and closing a channel reach the files
	ana = member{tok: mustJoin(t, c2, "ana", "10.0.0.1", ana.key.sign(t, "join", "ana", c2.challenge(time.Now()))), key: ana.key}
	ion = member{tok: mustJoin(t, c2, "ion", "10.0.0.2", ion.key.sign(t, "join", "ion", c2.challenge(time.Now()))), key: ion.key}
	tell(t, c2, ana, "", "/join echipa/"+p.Invite)
	tell(t, c2, ion, "", "/join echipa/"+p.Invite)
	tell(t, c2, ana, "echipa", "/ban ion")
	file := func(name string) string { b, _ := os.ReadFile(historyPath(dir, name)); return string(b) }
	if s := file("echipa"); strings.Contains(s, "urât") || !strings.Contains(s, "la 7") {
		t.Errorf("after the ban the file is %s", s)
	}
	tell(t, c2, ana, "echipa", "/clear")
	if s := file("echipa"); strings.Contains(s, "la 7") || !strings.Contains(s, `"clear"`) {
		t.Errorf("after the clear the file is %s", s)
	}
	tell(t, c2, ana, "echipa", "secret")
	tell(t, c2, ana, "echipa", "/close echipa")
	if _, err := os.Stat(historyPath(dir, "echipa")); !os.IsNotExist(err) {
		t.Error("the channel was closed and its file is still there")
	}

	// somebody else's channel with the same name starts empty, whatever was left behind
	os.WriteFile(historyPath(dir, "echipa"), []byte(`{"id":5,"t":5,"k":"msg","n":"ana","x":"secret"}`+"\n"), 0o600)
	dan := newMember(t, c2, "dan", "10.0.0.9")
	q, err := c2.create(dan.tok, "echipa", "", false)
	if err != nil || len(texts(q.history.past)) != 0 || strings.Contains(file("echipa"), "secret") {
		t.Errorf("a new channel has the old one's messages, %v", err)
	}
}

// TestHistoryLimits checks that nobody can fill the memory or the disk by talking.
func TestHistoryLimits(t *testing.T) {
	dir := t.TempDir()
	os.Mkdir(filepath.Join(dir, chatFolder), 0o700)
	read := func() *history {
		t.Helper()
		h, err := readHistory(dir, "x")
		if err != nil {
			t.Fatal(err)
		}
		return h
	}
	h := read()
	for i := 1; i <= chatHistory*2+chatSlack/2; i++ {
		h.add(chatEvent{ID: int64(i), Kind: "msg", Nick: "ana", Text: fmt.Sprint(i)})
		if h.lines > chatHistory+chatSlack || len(h.past) > chatHistory {
			t.Fatalf("%d lines in the file and %d in memory", h.lines, len(h.past))
		}
	}
	for _, h := range []*history{h, read()} {
		if n := len(h.past); n != chatHistory || h.past[n-1].Text != "2050" || h.past[0].Text != "1051" {
			t.Errorf("%d kept, from %s to %s", n, h.past[0].Text, h.past[n-1].Text)
		}
	}
	if got := h.after(2048); len(got) != 2 || len(h.after(9999)) != 0 || len(h.after(0)) != chatHistory {
		t.Errorf("after gave %d", len(got))
	}
	long := strings.Repeat("ț", chatText)
	for i := range chatHistory {
		h.add(chatEvent{ID: int64(3000 + i), Kind: "msg", Nick: "ana", Text: long})
	}
	sum := 0
	for _, e := range h.past {
		sum += weight(e)
	}
	if sum != h.bytes || sum > chatBytes || sum < chatBytes*9/10 {
		t.Errorf("%d bytes kept and it counts %d", sum, h.bytes)
	}
	h.forget("ANA")
	if len(h.past) != 0 || h.bytes != 0 || h.lines != 0 {
		t.Errorf("after forgetting everything there are %d, %d bytes", len(h.past), h.bytes)
	}
}

// TestHistoryAfterACrash has half a line at the end and rubbish in the middle.
func TestHistoryAfterACrash(t *testing.T) {
	dir := t.TempDir()
	os.Mkdir(filepath.Join(dir, chatFolder), 0o700)
	ahead := time.Now().Add(time.Hour).UnixMicro() // the clock was put back
	os.WriteFile(historyPath(dir, home), []byte(fmt.Sprintf(`{"id":7,"t":1,"k":"msg","n":"ana","x":"unu"}
what
{"id":9223372036854775000,"t":1,"k":"msg","n":"ana","x":"no"}
{"id":%d,"t":1,"k":"msg","n":"ana","x":"doi"}
{"id":9,"t":1,"k":"ms`, ahead)), 0o600)
	old := time.Now().Add(-roomExpiry - 48*time.Hour)
	for name, at := range map[string]time.Time{"vechi": old, "nou1": time.Now()} {
		os.WriteFile(historyPath(dir, name), []byte("{}\n"), 0o600)
		os.Chtimes(historyPath(dir, name), at, at)
	}
	c, err := openChat(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer c.close()
	if got := texts(c.open[home].history.past); strings.Join(got, " ") != "unu doi" || c.next != ahead {
		t.Errorf("got %q and the numbers go on from %d", got, c.next)
	}
	c.announce(home, "trei")
	b, _ := os.ReadFile(historyPath(dir, home))
	if s := string(b); strings.Count(s, "\n") != 3 || strings.Contains(s, "what") || !strings.HasSuffix(s, "\"trei\"}\n") {
		t.Errorf("the file is now %s", s)
	}
	if _, err := os.Stat(historyPath(dir, "vechi")); !os.IsNotExist(err) {
		t.Error("the messages of a channel that expired are still there")
	}
	if _, err := os.Stat(historyPath(dir, "nou1")); err != nil {
		t.Error("the messages of a channel whose line needs repairing were deleted")
	}
}
