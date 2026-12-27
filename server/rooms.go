package main

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Channels. A few belong to the house and are always there. Anybody with a registered nick can make
// their own, listed for everyone or only for whoever has its link. The owner is whoever holds the
// key of the nick that made it, so a nick that changes hands doesn't take its channels along.
//
// channels.jsonl has the name, topic, owner and invite code. What's said in a channel is only ever in
// memory, except for the lines that go with a report.

const (
	roomsMost    = 300
	roomsEach    = 3  // that one nick can own
	roomsIn      = 12 // that one person can be in
	roomTopic    = 160
	roomExpiry   = 90 * 24 * time.Hour // nobody came in for this long
	roomSeen     = 7 * 24 * time.Hour
	reportLines  = 20
	reportsBytes = 2 << 20
)

type roomRec struct {
	Name    string `json:"name"`
	Topic   string `json:"topic,omitempty"`
	Owner   string `json:"owner,omitempty"`
	Key     string `json:"key,omitempty"` // the owner's public key
	Private bool   `json:"private,omitempty"`
	Invite  string `json:"invite,omitempty"` // only a private one has it
	At      string `json:"at,omitempty"`
	Seen    string `json:"seen,omitempty"` // to the week or so
	Gone    bool   `json:"gone,omitempty"`
}

func (r roomRec) id() string                 { return r.Name }
func (r roomRec) gone() bool                 { return r.Gone }
func (r roomRec) expired(now time.Time) bool { return longAgo(r.Seen, now, roomExpiry) }
func (r roomRec) check() error {
	if !reRoom.MatchString(r.Name) || house[r.Name] != "" {
		return errRoomName
	}
	if !r.Gone && (r.Owner == "" || r.Key == "" || r.Private && r.Invite == "") {
		return errors.New("a channel needs an owner, a key and, if it's private, an invite")
	}
	return nil
}

type room struct {
	roomRec
	house   bool
	in      map[string]bool // tokens
	history []chatEvent
	bans    map[string]time.Time
}

var reRoom = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{1,23}$`)

// The house channels, in the order they're listed.
var (
	houseOrder = []string{home, "dev", "jocuri"}
	house      = map[string]string{
		home:     "Camera de zi a orașului. Intră oricine, se vorbește despre orice. !ajutor pentru restul.",
		"dev":    "Cod, servere, AI și cine angajează. Întrebările de începător sunt binevenite.",
		"jocuri": "Sala de net. PrazServ strigă când ia cineva locul întâi pe www.craiova.dev/games",
	}
	noRoom = []string{"register", "admin", "op", "root", "prazserv", "all", "new", "nou"}
)

var (
	errRoomName = oops("a channel name is 2 to 24 small letters, digits, - or _", "numele unui canal are 2 până la 24 de litere mici, cifre, - sau _")
	errRoomHas  = oops("there's already a channel called that", "există deja un canal cu numele ăsta")
	errRoomNone = oops("no such channel, or it needs its invite link", "nu există canalul sau îți trebuie linkul de invitație")
	errRoomBan  = oops("you're banned from that channel for now", "deocamdată ai ban pe canalul ăla")
	errRoomsIn  = oops("that's as many channels as you can be in, leave one first", "nu poți fi pe mai multe canale deodată, ieși întâi din unul")
	errRoomsOwn = oops("you have three channels already, close one first", "ai deja trei canale, închide întâi unul")
	errRoomFull = oops("no room for more channels right now", "momentan nu mai e loc de canale noi")
	errRoomNick = oops("register your nick first, so the channel stays yours", "înregistrează-ți întâi nick-ul, ca să rămână canalul al tău")
	errSave     = oops("couldn't save that, try again", "nu s-a salvat, mai încearcă")
	errReports  = oops("couldn't save the report. Say so on GitHub instead", "raportul nu s-a salvat. Scrie pe GitHub")
)

func (c *chat) openRooms(path string) error {
	j, err := openJournal[roomRec]("channels", path, c.now())
	if err != nil {
		return err
	}
	c.rooms = j
	for _, n := range houseOrder {
		c.open[n] = &room{roomRec: roomRec{Name: n, Topic: house[n]}, house: true, in: map[string]bool{}, bans: map[string]time.Time{}}
	}
	for n, rec := range j.recs {
		c.open[n] = &room{roomRec: rec, in: map[string]bool{}, bans: map[string]time.Time{}}
	}
	return nil
}

// runs says whether somebody is in charge of a channel.
func (c *chat) runs(u *chatUser, r *room) bool {
	if u.op {
		return true
	}
	rec, ok := c.nicks.get(u.nick, c.now())
	return ok && !r.house && strings.EqualFold(rec.Nick, r.Owner) && rec.Key == r.Key
}

func (r *room) lets(code string) bool {
	return !r.Private || subtle.ConstantTimeCompare([]byte(code), []byte(r.Invite)) == 1
}

func (r *room) banned(addr, nick string, now time.Time) bool {
	return now.Before(r.bans[addr]) || now.Before(r.bans[nickBan(nick)])
}

// enter puts somebody in a channel. The invite is only looked at when the channel is private.
func (c *chat) enter(token, name, code string) error {
	u, r := c.users[token], c.open[name]
	if r == nil || !r.lets(code) && !c.runs(u, r) {
		return errRoomNone
	}
	if r.in[token] {
		return nil
	}
	if !u.op && r.banned(u.addr, u.nick, c.now()) {
		return errRoomBan
	}
	if len(u.rooms) >= roomsIn {
		return errRoomsIn
	}
	if !r.house && longAgo(r.Seen, c.now(), roomSeen) {
		rec := r.roomRec
		rec.Seen = c.now().UTC().Format(time.DateOnly)
		if err := c.rooms.put(rec); err != nil {
			log.Print(err) // they still get in
		} else {
			r.roomRec = rec
		}
	}
	r.in[token] = true
	u.rooms = append(u.rooms, r)
	c.direct(token, r.history...)
	c.send(r, chatEvent{Kind: "join", Nick: u.nick})
	c.send(r, c.names(r))
	return nil
}

// leave takes somebody out of one channel and tells their page to close the tab.
func (c *chat) leave(token string, r *room, why string) {
	u := c.users[token]
	delete(r.in, token)
	u.rooms = slices.DeleteFunc(u.rooms, func(o *room) bool { return o == r })
	c.direct(token, chatEvent{Kind: "out", Chan: r.Name, Text: why})
}

// create makes a channel for whoever is asking and puts them in it.
func (c *chat) create(token, name, topic string, private bool) (*room, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	u, now := c.users[token], c.now()
	if u == nil {
		return nil, errJoin
	}
	name = strings.ToLower(strings.TrimPrefix(strings.TrimSpace(name), "#"))
	if !reRoom.MatchString(name) || slices.Contains(noRoom, name) || c.hasBlocked(name) {
		return nil, errRoomName
	}
	rec, ok := c.nicks.get(u.nick, now)
	if !ok {
		return nil, errRoomNick
	}
	if c.open[name] != nil {
		return nil, errRoomHas
	}
	mine := 0
	for _, r := range c.rooms.recs {
		if r.Key == rec.Key {
			mine++
		}
	}
	switch {
	case mine >= roomsEach && !u.op:
		return nil, errRoomsOwn
	case len(c.rooms.recs) >= roomsMost:
		return nil, errRoomFull
	case len(u.rooms) >= roomsIn:
		return nil, errRoomsIn
	}
	if topic != "" {
		clean, why := c.clean(topic, roomTopic)
		if why != nil {
			return nil, why
		}
		topic = clean
	}
	day := now.UTC().Format(time.DateOnly)
	n := roomRec{Name: name, Topic: topic, Owner: rec.Nick, Key: rec.Key, Private: private, At: day, Seen: day}
	if private {
		n.Invite = newInvite()
	}
	if err := c.rooms.put(n); err != nil {
		log.Print(err)
		return nil, errSave
	}
	r := &room{roomRec: n, in: map[string]bool{}, bans: map[string]time.Time{}}
	c.open[name] = r
	return r, c.enter(token, name, n.Invite)
}

func newInvite() string { return newToken()[:12] }

// change saves a new version of a channel. House channels only change until the next restart.
func (c *chat) change(r *room, f func(*roomRec)) error {
	rec := r.roomRec
	f(&rec)
	if !r.house {
		if err := c.rooms.put(rec); err != nil {
			log.Print(err)
			return errSave
		}
	}
	r.roomRec = rec
	return nil
}

// shut closes a channel for good.
func (c *chat) shut(r *room, why string) error {
	if err := c.rooms.put(roomRec{Name: r.Name, Gone: true}); err != nil {
		log.Print(err)
		return errSave
	}
	for token := range r.in {
		c.leave(token, r, why)
	}
	delete(c.open, r.Name)
	return nil
}

// sweepRooms forgets the channels nobody has used in a long time.
func (c *chat) sweepRooms(now time.Time) {
	for n, r := range c.open {
		if !r.house && len(r.in) == 0 && r.expired(now) {
			delete(c.open, n)
			delete(c.rooms.recs, n)
		}
	}
}

type roomInfo struct {
	Name  string `json:"n"`
	Topic string `json:"x"`
	Count int    `json:"u"`
	House bool   `json:"house,omitempty"`
}

// list is every channel anyone can walk into, the house's first and then the busiest.
func (c *chat) list() []roomInfo {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.listed()
}

func (c *chat) listed() []roomInfo {
	out := []roomInfo{}
	for _, r := range c.open {
		if !r.Private {
			out = append(out, roomInfo{r.Name, r.Topic, len(r.in), r.house})
		}
	}
	rank := func(i roomInfo) int {
		if i.House {
			return slices.Index(houseOrder, i.Name)
		}
		return len(houseOrder)
	}
	slices.SortFunc(out, func(a, b roomInfo) int {
		if d := rank(a) - rank(b); d != 0 {
			return d
		}
		if d := b.Count - a.Count; d != 0 {
			return d
		}
		return strings.Compare(a.Name, b.Name)
	})
	return out
}

// roomCommand is everything only the person in charge of a channel can do.
func (c *chat) roomCommand(token string, u *chatUser, r *room, cmd, arg string) string {
	now := c.now()
	first, rest, _ := strings.Cut(arg, " ")
	saved := func(err error) string {
		if err != nil {
			return u.words(err)
		}
		c.send(r, c.names(r))
		return ""
	}
	if !c.runs(u, r) {
		if r.house {
			return u.t("operators only", "doar pentru operatori")
		}
		return u.t("only "+r.Owner+" can do that here", "aici doar "+r.Owner+" poate face asta")
	}
	switch cmd {
	case "topic":
		if arg != "" {
			clean, why := c.clean(arg, roomTopic)
			if why != nil {
				return u.words(why)
			}
			arg = clean
		}
		if err := c.change(r, func(n *roomRec) { n.Topic = arg }); err != nil {
			return u.words(err)
		}
		c.send(r, chatEvent{Kind: "topic", Nick: u.nick, Text: arg})
		return saved(nil)
	case "clear":
		r.history = nil
		c.send(r, chatEvent{Kind: "clear", Nick: u.nick})
		return ""
	case "private", "public", "invite":
		if r.house {
			return u.t("not a house channel", "nu merge pe canalele casei")
		}
		if cmd == "invite" && first != "new" {
			return u.t("/invite new makes a new link and the old one stops working", "/invite new face un link nou, iar cel vechi nu mai merge")
		}
		if cmd == "invite" && !r.Private {
			return u.t("this one is open to everyone, it has no invite", "canalul e deschis tuturor, n-are invitație")
		}
		return saved(c.change(r, func(n *roomRec) {
			if n.Private = cmd != "public"; !n.Private {
				n.Invite = ""
			} else if cmd == "invite" || n.Invite == "" {
				n.Invite = newInvite()
			}
		}))
	case "close":
		if r.house {
			return u.t("not a house channel", "nu merge pe canalele casei")
		}
		if strings.TrimPrefix(first, "#") != r.Name {
			return u.t("/close "+r.Name+" closes the channel for good", "/close "+r.Name+" închide canalul de tot")
		}
		if err := c.shut(r, "closed"); err != nil {
			return u.words(err)
		}
		return ""
	case "unban":
		until, ok := r.bans[nickBan(first)]
		if !ok {
			return u.t("they aren't banned here", "n-are ban aici")
		}
		for k, t := range r.bans { // the address was banned at the same moment
			if t.Equal(until) {
				delete(r.bans, k)
			}
		}
		return u.t("done", "gata")
	}
	// kick and ban
	t, who := c.find(first)
	if who == nil || !r.in[t] && !(u.op && r.house) {
		return u.t("no such nick here", "nu e nimeni cu nick-ul ăsta aici")
	}
	if who == u || who.op {
		return u.t("no", "nu")
	}
	if rest == "" {
		rest = "Requested"
	}
	e := chatEvent{Kind: cmd, Nick: who.nick, Text: u.nick + " (" + rest + ")"}
	if u.op && r.house { // an operator in a house channel means the whole chat
		if cmd == "ban" {
			c.bans[who.addr], c.bans[nickBan(who.nick)] = now.Add(chatBanTime), now.Add(chatBanTime)
			for s := range c.subs { // a registered nick can be connected from two places
				if s.token == t {
					c.bans[s.addr] = now.Add(chatBanTime)
				}
			}
			for _, o := range c.open {
				o.forget(who.nick)
			}
		}
		c.everywhere(who, e)
		c.direct(t, chatEvent{Kind: "bye", Text: e.Text})
		was := who.rooms
		c.drop(t)
		for _, o := range was {
			c.send(o, c.names(o))
		}
		return ""
	}
	if cmd == "ban" {
		until := now.Add(chatBanTime)
		r.bans[who.addr], r.bans[nickBan(who.nick)] = until, until
		r.forget(who.nick)
	}
	c.send(r, e)
	c.leave(t, r, e.Text)
	c.send(r, c.names(r))
	return ""
}

// forget takes down what somebody said.
func (r *room) forget(nick string) {
	r.history = slices.DeleteFunc(r.history, func(e chatEvent) bool { return e.Nick == nick })
}

// report writes down what's going on for the operators to read, in reports.jsonl, with the last
// lines of the channel. It's the only time anything said here is saved, and the page says so.
func (c *chat) report(token, name, nick, why string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	u, r := c.users[token], c.open[name]
	if u == nil {
		return errJoin
	}
	if r == nil || !r.in[token] {
		return errRoomNone
	}
	var lines []string
	for _, e := range r.history {
		if e.Kind == "msg" || e.Kind == "me" {
			lines = append(lines, e.Nick+": "+e.Text)
		}
	}
	if len(why) > 600 {
		why = strings.ToValidUTF8(why[:600], "")
	}
	b, err := json.Marshal(map[string]any{"at": c.now().UTC().Format(time.RFC3339), "by": u.nick, "channel": r.Name, "about": nick, "why": why, "lines": lines[max(0, len(lines)-reportLines):]})
	if err != nil {
		return err
	}
	f, err := os.OpenFile(filepath.Join(c.data, "reports.jsonl"), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600)
	if err != nil {
		log.Print(err)
		return errReports
	}
	defer f.Close()
	if st, err := f.Stat(); err != nil || st.Size() > reportsBytes {
		log.Print("reports.jsonl is full, read it and move it away")
		return errReports
	}
	if _, err := f.Write(append(b, '\n')); err != nil {
		log.Print(err)
		return errReports
	}
	for t, o := range c.users {
		if o.op {
			c.direct(t, chatEvent{Kind: "note", Text: fmt.Sprintf("%s: %s in #%s. %s", u.nick, nick, r.Name, why)})
		}
	}
	return nil
}

// announce is PrazServ saying something by itself.
func (c *chat) announce(name, text string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if r := c.open[name]; r != nil {
		c.send(r, chatEvent{Kind: "msg", Nick: chatBot, Text: text})
	}
}

// ---- HTTP ----

func (s *server) roomRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/chat/channels", func(w http.ResponseWriter, r *http.Request) {
		reply(w, http.StatusOK, map[string]any{"channels": s.chat.list()})
	})
	mux.HandleFunc("POST /api/chat/channels", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name, Topic string
			Private     bool
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"name":"fotbal","topic":"Hai Știința","private":false} with your token in X-Chat-Token`)
			return
		}
		if !s.makes.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, words(r, oops("enough new channels from your address for today", "ajung canalele noi de la adresa ta pentru azi")))
			return
		}
		made, err := s.chat.create(r.Header.Get("X-Chat-Token"), in.Name, in.Topic, in.Private)
		if err != nil {
			status := http.StatusConflict
			if errors.Is(err, errJoin) {
				status = http.StatusForbidden
			}
			fail(w, status, words(r, err))
			return
		}
		reply(w, http.StatusOK, map[string]string{"name": made.Name, "invite": made.Invite})
	})
	mux.HandleFunc("POST /api/chat/report", func(w http.ResponseWriter, r *http.Request) {
		var in struct{ Channel, Nick, Why string }
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in) != nil || !reNick.MatchString(in.Nick) {
			fail(w, http.StatusBadRequest, `send {"channel":"craiova","nick":"somebody","why":"..."} with your token in X-Chat-Token`)
			return
		}
		if !s.reports.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, words(r, oops("enough reports from your address for today. Say so on GitHub instead", "ajung rapoartele de la adresa ta pentru azi. Scrie pe GitHub")))
			return
		}
		if err := s.chat.report(r.Header.Get("X-Chat-Token"), in.Channel, in.Nick, in.Why); err != nil {
			fail(w, http.StatusConflict, words(r, err))
			return
		}
		reply(w, http.StatusOK, map[string]bool{"ok": true})
	})
}
