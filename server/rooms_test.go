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

// member is somebody with a registered nick and a page open.
type member struct {
	tok string
	key testKey
	sub *chatSub
}

func newMember(t *testing.T, c *chat, nick, addr string) member {
	t.Helper()
	k := newKey(t)
	tok := mustJoin(t, c, nick, addr, proof{})
	if _, err := c.register(tok, k.pub, k.sign(t, "register", nick, c.challenge(time.Now()))); err != nil {
		t.Fatal(err)
	}
	s, _, err := c.subscribe(tok, addr, "", nil)
	if err != nil {
		t.Fatal(err)
	}
	return member{tok, k, s}
}

// got empties what arrived on somebody's page.
func (m member) got() []chatEvent {
	var out []chatEvent
	for {
		select {
		case es, ok := <-m.sub.ch:
			if !ok {
				return out
			}
			out = append(out, es...)
		default:
			return out
		}
	}
}

func heard(es []chatEvent, room, kind, text string) bool {
	return slices.ContainsFunc(es, func(e chatEvent) bool { return e.Chan == room && e.Kind == kind && strings.Contains(e.Text, text) })
}

// tell says a line with no waiting for the flood limit.
func tell(t *testing.T, c *chat, m member, room, line string) string {
	t.Helper()
	c.mu.Lock()
	if u := c.users[m.tok]; u != nil {
		u.credit = 5
	}
	c.mu.Unlock()
	n, err := c.say(m.tok, room, line, proof{})
	if err != nil {
		t.Fatalf("%s in %s: %v", line, room, err)
	}
	return n
}

func TestChannels(t *testing.T) {
	c, _ := testChat(t)
	ana, dan, ion := newMember(t, c, "ana", "10.0.0.1"), newMember(t, c, "dan", "10.0.0.2"), newMember(t, c, "ion", "10.0.0.3")

	r, err := c.create(ana.tok, "#Fotbal", "Hai Știința", false)
	if err != nil || r.Name != "fotbal" || r.Invite != "" {
		t.Fatalf("%+v, %v", r, err)
	}
	if n := tell(t, c, dan, "", "/join #fotbal"); n != "" {
		t.Errorf("dan can't walk into a public channel: %s", n)
	}
	for _, m := range []member{ana, dan, ion} {
		m.got()
	}
	tell(t, c, ana, "fotbal", "diseară la 8")
	if !heard(dan.got(), "fotbal", "msg", "diseară") || heard(ion.got(), "fotbal", "msg", "diseară") {
		t.Error("a line went to the wrong people")
	}
	if n := tell(t, c, ion, "fotbal", "salut"); n == "" {
		t.Error("ion talked in a channel he isn't in")
	}

	// a private one, by its link
	p, err := c.create(ana.tok, "echipa", "", true)
	if err != nil || p.Invite == "" {
		t.Fatalf("%+v, %v", p, err)
	}
	for _, i := range c.list() {
		if i.Name == "echipa" {
			t.Error("an invite-only channel is in the list")
		}
	}
	if a, b := tell(t, c, dan, "", "/join echipa"), tell(t, c, dan, "", "/join nuexista"); a == "" || a != b {
		t.Errorf("the answer gives away which private channels exist: %q and %q", a, b)
	}
	if tell(t, c, dan, "", "/join echipa/000000000000") == "" {
		t.Error("a made up invite works")
	}
	if n := tell(t, c, dan, "", "/join #echipa/"+p.Invite); n != "" {
		t.Errorf("the real invite doesn't: %s", n)
	}
	if _, past, err := c.subscribe("", "10.0.0.9", "echipa", nil); err != nil || past[0].In[0] != home {
		t.Error("somebody with no nick is looking at a private channel")
	}

	// a new link, and the people inside get it
	old := p.Invite
	dan.got()
	if tell(t, c, dan, "echipa", "/invite new") == "" {
		t.Error("dan isn't the owner and changed the link")
	}
	tell(t, c, ana, "echipa", "/invite new")
	if es := dan.got(); !slices.ContainsFunc(es, func(e chatEvent) bool { return e.Kind == "names" && e.Invite != "" && e.Invite != old }) {
		t.Error("dan wasn't told the new link")
	}
	if tell(t, c, ion, "", "/join echipa/"+old) == "" {
		t.Error("the old link still works")
	}
	tell(t, c, ion, "", "/join echipa/"+p.Invite)

	// kick, ban and unban are for that channel alone
	if tell(t, c, dan, "echipa", "/kick ion") == "" {
		t.Error("dan kicked somebody in ana's channel")
	}
	tell(t, c, ion, "echipa", "ceva urât")
	ion.got()
	tell(t, c, ana, "echipa", "/ban ion destul")
	if !heard(ion.got(), "echipa", "out", "destul") || c.users[ion.tok] == nil {
		t.Error("ion wasn't put out of the channel, or was put out of the chat")
	}
	if slices.ContainsFunc(p.history.past, func(e chatEvent) bool { return e.Kind == "msg" && e.Nick == "ion" }) {
		t.Error("what a banned person said is still there")
	}
	if tell(t, c, ion, "", "/join echipa/"+p.Invite) == "" {
		t.Error("ion came back through the link")
	}
	tell(t, c, ana, "echipa", "/unban ion")
	if n := tell(t, c, ion, "", "/join echipa/"+p.Invite); n != "" {
		t.Errorf("ion can't come back after the ban was lifted: %s", n)
	}

	// closing asks for the name
	if tell(t, c, ana, "echipa", "/close") == "" || c.open["echipa"] == nil {
		t.Error("/close with no name closed it")
	}
	tell(t, c, ana, "echipa", "/close echipa")
	if c.open["echipa"] != nil || !heard(dan.got(), "echipa", "out", "") {
		t.Error("the channel is still there")
	}
}

func TestChannelLimits(t *testing.T) {
	c, _ := testChat(t)
	ana := newMember(t, c, "ana", "10.0.0.1")
	guest := mustJoin(t, c, "guest", "10.0.0.2", proof{})
	if _, err := c.create(guest, "ceva", "", false); err != errRoomNick {
		t.Errorf("a nick nobody owns made a channel: %v", err)
	}
	for _, bad := range []string{"", "a", "cu spații", "țară", "craiova", "register", strings.Repeat("a", 25), "../x"} {
		if _, err := c.create(ana.tok, bad, "", false); err == nil {
			t.Errorf("%q is a channel now", bad)
		}
	}
	if _, err := c.create(ana.tok, "bun", "sună la 0744 123 456", false); err == nil {
		t.Error("a phone number went in a topic")
	}
	for i := range roomsEach {
		if _, err := c.create(ana.tok, fmt.Sprint("canal", i), "", false); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := c.create(ana.tok, "inca-unul", "", false); err != errRoomsOwn {
		t.Errorf("one too many for one person got %v", err)
	}
	for i := range roomsMost {
		n := fmt.Sprint("r", i)
		c.rooms.recs[n] = roomRec{Name: n, Owner: "x", Key: "x"}
		c.open[n] = &room{roomRec: c.rooms.recs[n], in: map[string]bool{}, bans: map[string]time.Time{}, history: &history{path: historyPath(c.data, "x")}}
	}
	dan := newMember(t, c, "dan", "10.0.0.3")
	if _, err := c.create(dan.tok, "ultimul", "", false); err != errRoomFull {
		t.Errorf("one channel past the limit got %v", err)
	}
	for i := range roomsIn + 2 {
		n := tell(t, c, dan, "", fmt.Sprint("/join r", i))
		if in := len(c.users[dan.tok].rooms); in > roomsIn || (n != "") != (i >= roomsIn-1) {
			t.Fatalf("in %d channels, and %q", in, n)
		}
	}
}

// Channels are still there after a restart, still their owner's, and a nick that changed hands
// doesn't bring them along.
func TestChannelsAreKept(t *testing.T) {
	c, dir := testChat(t)
	ana := newMember(t, c, "ana", "10.0.0.1")
	p, err := c.create(ana.tok, "echipa", "Marți la 7", true)
	if err != nil {
		t.Fatal(err)
	}
	last := c.next
	again := func() *chat {
		t.Helper()
		c, err := openChat(dir)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.close() })
		return c
	}
	c2 := again()
	if c2.next < last {
		t.Error("the numbers went back, so open pages would skip new messages")
	}
	r := c2.open["echipa"]
	if r == nil || r.Topic != "Marți la 7" || r.Invite != p.Invite {
		t.Fatalf("after a restart it's %+v", r)
	}
	tok, no, err := c2.join(joining{Nick: "ana", addr: "10.0.0.1", Rooms: []string{"echipa/" + p.Invite, "echipa2"}, proof: ana.key.sign(t, "join", "ana", c2.challenge(time.Now()))})
	if err != nil || len(no) != 1 || !c2.runs(c2.users[tok], r) || !r.in[tok] {
		t.Fatalf("ana isn't back in charge: %v, %v", no, err)
	}
	c2.say(tok, "", "/drop ana", proof{})
	if c2.runs(c2.users[tok], r) {
		t.Error("ana gave the nick up and still runs the channel")
	}
	c2.say(tok, "", "/quit", proof{})
	thief := newMember(t, c2, "ana", "10.0.0.7")
	if c2.runs(c2.users[thief.tok], r) {
		t.Error("whoever took the nick took the channel too")
	}
	b, _ := os.ReadFile(filepath.Join(dir, "channels.jsonl"))
	if st, _ := os.Stat(filepath.Join(dir, "channels.jsonl")); st.Mode().Perm() != 0o600 || !strings.Contains(string(b), "echipa") {
		t.Error("channels.jsonl isn't right")
	}

	// nobody came for a long time
	c2.now = func() time.Time { return time.Now().Add(roomExpiry + 48*time.Hour) }
	c2.sweep()
	c2.sweep()
	if c2.open["echipa"] != nil || c2.open[home] == nil {
		t.Error("the unused channel stayed or the house one went")
	}
}

func TestReport(t *testing.T) {
	c, dir := testChat(t)
	ana, dan, boss := newMember(t, c, "ana", "10.0.0.1"), newMember(t, c, "dan", "10.0.0.2"), newMember(t, c, "boss", "10.0.0.3")
	tell(t, c, boss, "", "/op "+c.opKey)
	p, _ := c.create(dan.tok, "ascuns", "", true)
	tell(t, c, ana, "", "/join ascuns/"+p.Invite)
	for i := range reportLines + 5 {
		tell(t, c, dan, "ascuns", fmt.Sprint("linia ", i))
	}
	boss.got()
	if err := c.report(ana.tok, "ascuns", "dan", "îmi cere poze"); err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(filepath.Join(dir, "reports.jsonl"))
	if s := string(b); !strings.Contains(s, "îmi cere poze") || strings.Contains(s, "linia 4\"") || !strings.Contains(s, "linia 24") {
		t.Errorf("the report is %s", s)
	}
	if !slices.ContainsFunc(boss.got(), func(e chatEvent) bool { return e.Kind == "note" }) {
		t.Error("the operator wasn't told")
	}
	if n := tell(t, c, boss, "", "/join ascuns"); n != "" {
		t.Errorf("an operator can't look into a private channel: %s", n)
	}
	if n := tell(t, c, boss, "", "/ban dan"); n != "" || c.users[dan.tok] != nil {
		t.Errorf("a ban in a house channel didn't put dan out of the chat: %s", n)
	}
	if err := c.report(ana.tok, "jocuri", "x", ""); err == nil {
		t.Error("a report about a channel she isn't in")
	}
}

func TestBothLanguages(t *testing.T) {
	c, _ := testChat(t)
	tok, _, err := c.join(joining{Nick: "ana", addr: "10.0.0.1", ro: true})
	if err != nil {
		t.Fatal(err)
	}
	if n, _ := c.say(tok, "", "/kick x", proof{}); n != "doar pentru operatori" {
		t.Errorf("got %q", n)
	}
}

func TestFirstPlaceIsAnnounced(t *testing.T) {
	s, ts := testServer(t)
	for _, n := range []int{10, 10, 5, 20} {
		call(t, ts, "POST", "/api/scores", "", map[string]any{"game": "cobilita", "name": "ANA", "score": n})
	}
	var said []string
	for _, e := range s.chat.open["jocuri"].history.past {
		said = append(said, e.Text)
	}
	if len(said) != 2 || !strings.Contains(said[1], "ANA luă locul întâi la Cobilița cu 20") {
		t.Errorf("PrazServ said %q", said)
	}
}
