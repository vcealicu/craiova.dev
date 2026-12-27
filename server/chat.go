package main

import (
	"bufio"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"maps"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

// A chat that looks like 1999. People join with a nick, read one stream of JSON lines for all the
// channels they're in and post messages. The last messages of a channel are kept for whoever comes
// next, in history.go. There are no messages from one person to another, on purpose. Registered nicks are in
// nicks.go and channels in rooms.go.

const (
	chatUsers   = 400
	chatPerIP   = 20 // a school, a café or a phone network can have one address
	chatStreams = 800
	chatText    = 400              // characters
	chatLinger  = 90 * time.Second // a phone in a pocket comes and goes
	chatBeat    = 20 * time.Second
	chatBanTime = 24 * time.Hour
	chatBot     = "PrazServ"
	home        = "craiova"
)

type chatEvent struct {
	ID    int64      `json:"id"`
	At    int64      `json:"t"` // unix milliseconds
	Kind  string     `json:"k"` // msg, me, join, part, quit, nick, topic, kick, ban, clear, reg, drop, names, and hi, out, bye, note for one person
	Chan  string     `json:"c,omitempty"`
	Nick  string     `json:"n,omitempty"`
	Text  string     `json:"x,omitempty"`
	Names []chatName `json:"names,omitempty"`
	// about the channel, with the names
	Private bool   `json:"priv,omitempty"`
	Invite  string `json:"inv,omitempty"` // whoever is in can bring somebody
	Owner   string `json:"own,omitempty"`
	// the channels you're in, with hi
	In []string `json:"in,omitempty"`
}

type chatName struct {
	Nick string `json:"n"`
	Op   bool   `json:"op,omitempty"`
	Reg  bool   `json:"reg,omitempty"` // registered, so it's really them
	ASL  string `json:"asl,omitempty"`
}

type chatUser struct {
	nick, addr, asl string
	op              bool
	streams         int
	gone            time.Time // when the last stream closed
	credit          float64
	paid            time.Time
	last            string
	strikes         int
	ro              bool // reads Romanian
	rooms           []*room
}

// t picks the language somebody reads.
func (u *chatUser) t(en, ro string) string {
	if u.ro {
		return ro
	}
	return en
}

func (u *chatUser) words(err error) string { return inWords(err, u.ro) }

// oops is an error in both languages.
func oops(en, ro string) error { return &twoWords{en, ro} }

type twoWords struct{ en, ro string }

func (e *twoWords) Error() string { return e.en }

func inWords(err error, ro bool) string {
	var w *twoWords
	if ro && errors.As(err, &w) {
		return w.ro
	}
	return err.Error()
}

// words is an error in the language of the page that asked.
func words(r *http.Request, err error) string { return inWords(err, r.Header.Get("X-Lang") == "ro") }

type chatSub struct {
	ch    chan []chatEvent
	token string
	addr  string
	look  *room // what somebody with no nick is looking at
}

type chat struct {
	mu      sync.Mutex
	users   map[string]*chatUser // by token
	subs    map[*chatSub]bool
	open    map[string]*room // every channel, by name
	rooms   *journal[roomRec]
	data    string
	next    int64
	bans    map[string]time.Time
	opKey   string
	blocked []string
	nicks   *nicks
	secret  []byte // seals challenges, new on every start
	now     func() time.Time
}

var (
	reNick     = regexp.MustCompile("^[A-Za-z_\\[\\]{}|`^][A-Za-z0-9_\\[\\]{}|`^-]{1,15}$")
	reReserved = regexp.MustCompile(`(?i)^(prazserv|chanserv|nickserv|admin|op|root|vlad|vcealicu|robert|harvest)$`)
	rePhone    = regexp.MustCompile(`(?:\+?4?0|\b0)[\s.-]?7(?:[\s.-]?\d){8}\b|\+\d(?:[\s.-]?\d){8,}`)
	reEmail    = regexp.MustCompile(`[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}`)
	reOldASL   = regexp.MustCompile(`(?i)^\s*\d{1,2}\s*[/,\s]\s*(m|f|b|masc|fem|male|female)\s*([/,\s]|$)`)
)

func openChat(data string) (*chat, error) {
	// The numbers go on from the clock, so a page that was open through a restart doesn't take new
	// messages for ones it has already seen.
	c := &chat{users: map[string]*chatUser{}, subs: map[*chatSub]bool{}, bans: map[string]time.Time{}, open: map[string]*room{}, data: data, next: time.Now().UnixMicro(), secret: newSecret(), now: time.Now}
	key, err := os.ReadFile(filepath.Join(data, "op.key"))
	if errors.Is(err, fs.ErrNotExist) {
		c.opKey = newToken()
		err = os.WriteFile(filepath.Join(data, "op.key"), []byte(c.opKey+"\n"), 0o600)
	} else {
		c.opKey = strings.TrimSpace(string(key))
	}
	if err != nil {
		return nil, fmt.Errorf("op key: %w", err)
	}
	// words nobody may use, one on a line. The file is optional and stays on the server.
	if f, err := os.Open(filepath.Join(data, "blocked.txt")); err == nil {
		defer f.Close()
		for sc := bufio.NewScanner(f); sc.Scan(); {
			if w := strings.ToLower(strings.TrimSpace(sc.Text())); w != "" {
				c.blocked = append(c.blocked, w)
			}
		}
	}
	if c.nicks, err = openNicks(filepath.Join(data, "nicks.jsonl"), c.now()); err != nil {
		return nil, err
	}
	if err := c.openRooms(filepath.Join(data, "channels.jsonl")); err != nil {
		return nil, errors.Join(err, c.nicks.f.Close())
	}
	if err := c.openHistory(); err != nil {
		return nil, errors.Join(err, c.close())
	}
	return c, nil
}

func newToken() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err) // no randomness, nothing sensible to do
	}
	return hex.EncodeToString(b)
}

// send gives an event to everybody in a channel. Call it with the lock held, like the rest of these.
func (c *chat) send(r *room, e chatEvent) {
	c.next++
	e.ID, e.At, e.Chan = c.next, c.now().UnixMilli(), r.Name
	r.history.add(e)
	for s := range c.subs {
		if s.look == r || s.token != "" && r.in[s.token] {
			c.push(s, e)
		}
	}
}

// direct gives events to one person, on every page they have open.
func (c *chat) direct(token string, es ...chatEvent) {
	for s := range c.subs {
		if s.token == token && len(es) > 0 {
			c.push(s, es...)
		}
	}
}

func (c *chat) push(s *chatSub, es ...chatEvent) {
	select {
	case s.ch <- slices.Clone(es):
	default: // too slow to keep up, and it will reconnect
		delete(c.subs, s)
		close(s.ch)
	}
}

// everywhere sends an event to all the channels somebody is in.
func (c *chat) everywhere(u *chatUser, e chatEvent) {
	for _, r := range u.rooms {
		c.send(r, e)
	}
}

func (c *chat) refresh(u *chatUser) {
	for _, r := range u.rooms {
		c.send(r, c.names(r))
	}
}

func (c *chat) names(r *room) chatEvent {
	out := []chatName{{Nick: chatBot, Op: true, Reg: true, ASL: "praz / varză / Piața Centrală"}}
	for t := range r.in {
		u := c.users[t]
		_, reg := c.nicks.get(u.nick, c.now())
		out = append(out, chatName{u.nick, c.runs(u, r), reg, u.asl})
	}
	slices.SortFunc(out, func(a, b chatName) int {
		if a.Op != b.Op {
			if a.Op {
				return -1
			}
			return 1
		}
		return strings.Compare(strings.ToLower(a.Nick), strings.ToLower(b.Nick))
	})
	return chatEvent{Kind: "names", Chan: r.Name, Text: r.Topic, Names: out, Private: r.Private, Invite: r.Invite, Owner: r.Owner}
}

func (c *chat) find(nick string) (string, *chatUser) {
	for t, u := range c.users {
		if strings.EqualFold(u.nick, nick) {
			return t, u
		}
	}
	return "", nil
}

var (
	errNick   = oops("a nick is 2 to 16 letters, digits or _ [ ] { } | ^ -, and doesn't start with a digit", "un nick are 2 până la 16 litere, cifre sau _ [ ] { } | ^ - și nu începe cu o cifră")
	errTaken  = oops("that nick is taken", "nick-ul e luat")
	errFull   = oops("the chat is full, try again later", "chatul e plin, mai încearcă")
	errMany   = oops("too many people from your address", "prea mulți oameni de la adresa ta")
	errJoin   = oops("join first", "intră întâi")
	errBanned = oops("you're banned from the chat for now", "deocamdată ai ban")
)

// nickFree says whether somebody can start using a nick. The owner of a registered one can, and
// a reserved one takes an operator to pick up the first time.
func (c *chat) nickFree(nick string, op, owner bool) error {
	if !reNick.MatchString(nick) {
		return errNick
	}
	if reReserved.MatchString(nick) && !op && !owner || c.hasBlocked(nick) {
		return errTaken
	}
	if _, u := c.find(nick); u != nil {
		return errTaken
	}
	return nil
}

func (c *chat) hasBlocked(s string) bool {
	s = strings.ToLower(s)
	return slices.ContainsFunc(c.blocked, func(w string) bool { return strings.Contains(s, w) })
}

// joining is what the page sends. Rooms are names, or name/code for a private one.
type joining struct {
	Nick, ASL string
	Rooms     []string
	proof
	addr string
	ro   bool
}

// join gives somebody a token and puts them in the channels they asked for, or in #craiova. It also
// returns the channels they couldn't get into.
func (c *chat) join(in joining) (string, []string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	t, err := c.arrive(in.Nick, in.ASL, in.addr, in.proof)
	if err != nil {
		return "", nil, err
	}
	u := c.users[t]
	u.ro = in.ro
	var no []string
	for _, want := range in.Rooms[:min(len(in.Rooms), roomsIn)] {
		name, code, _ := strings.Cut(want, "/")
		if name = strings.ToLower(name); c.enter(t, name, code) != nil {
			no = append(no, name)
		}
	}
	if len(u.rooms) == 0 {
		if err := c.enter(t, home, ""); err != nil {
			c.drop(t)
			return "", nil, err
		}
	}
	return t, no, nil
}

func (c *chat) arrive(nick, asl, addr string, p proof) (string, error) {
	if until, ok := c.bans[addr]; ok && c.now().Before(until) {
		return "", errBanned
	}
	if until, ok := c.bans[nickBan(nick)]; ok && c.now().Before(until) {
		return "", errBanned
	}
	owner, err := c.owns(nick, p)
	if err != nil {
		return "", err
	}
	if t, u := c.find(nick); u != nil && owner {
		return t, nil // their other tab, or a connection that hasn't timed out yet
	}
	if len(c.users) >= chatUsers {
		return "", errFull
	}
	same := 0
	for _, u := range c.users {
		if u.addr == addr {
			same++
		}
	}
	if same >= chatPerIP {
		return "", errMany
	}
	if err := c.nickFree(nick, false, owner); err != nil {
		return "", err
	}
	if clean, why := c.clean(asl, 40); why == nil {
		asl = clean
	} else {
		asl = ""
	}
	t := newToken()
	c.users[t] = &chatUser{nick: nick, addr: addr, asl: asl, credit: 5, paid: c.now(), gone: c.now()}
	return t, nil
}

// clean takes out control characters and says no to what nobody should post in public.
func (c *chat) clean(s string, most int) (string, error) {
	s = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) && r != '\u200d' {
			return -1
		}
		return r
	}, strings.ToValidUTF8(s, "")))
	switch {
	case s == "":
		return "", oops("nothing to say", "n-ai scris nimic")
	case utf8.RuneCountInString(s) > most:
		return "", oops(fmt.Sprintf("%d characters at most", most), fmt.Sprintf("cel mult %d de caractere", most))
	case rePhone.MatchString(s), reEmail.MatchString(s):
		return "", oops("no phone numbers or email addresses here", "fără numere de telefon și adrese de email aici")
	case reOldASL.MatchString(s):
		return "", oops("not that A/S/L. Here it's what you're good at / what you can't resist / favourite place", "nu A/S/L-ul ăla. Aici înseamnă atuu / slăbiciune / loc preferat")
	case c.hasBlocked(s):
		return "", oops("not here", "nu aici")
	}
	return s, nil
}

// A ban goes on the address and on the nick. No address starts with #.
func nickBan(nick string) string { return "#" + strings.ToLower(nick) }

// say handles a line from somebody, a message or a command, in one of their channels. What it returns
// is for them alone. The proof is for /nick, when the new one is registered.
func (c *chat) say(token, where, line string, p proof) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	u := c.users[token]
	if u == nil {
		return "", errJoin
	}
	now := c.now()
	u.credit = min(5, u.credit+now.Sub(u.paid).Seconds()/1.5)
	u.paid = now
	if u.credit < 1 {
		if u.strikes++; u.strikes >= 12 {
			c.bans[u.addr] = now.Add(5 * time.Minute)
			c.remove(token, "Excess Flood")
			return "", errBanned
		}
		return u.t("slow down, one line at a time", "mai încet, câte un rând pe rând"), nil
	}
	u.credit--
	if where == "" {
		where = home
	}
	r := c.open[strings.ToLower(strings.TrimPrefix(where, "#"))]
	if r != nil && !r.in[token] {
		r = nil
	}
	nowhere := u.t("you aren't in that channel", "nu ești pe canalul ăla")

	if !strings.HasPrefix(line, "/") {
		if r == nil {
			return nowhere, nil
		}
		text, why := c.clean(line, chatText)
		if why != nil {
			return u.words(why), nil
		}
		if text == u.last {
			return u.t("you just said that", "tocmai ai zis asta"), nil
		}
		u.last = text
		c.send(r, chatEvent{Kind: "msg", Nick: u.nick, Text: text})
		if a := botAnswer(text, now); a != "" {
			c.send(r, chatEvent{Kind: "msg", Nick: chatBot, Text: a})
		}
		return "", nil
	}
	cmd, arg, _ := strings.Cut(line[1:], " ")
	cmd, arg = strings.ToLower(cmd), strings.TrimSpace(arg)
	first, rest, _ := strings.Cut(arg, " ")
	switch cmd {
	case "join":
		name, code, _ := strings.Cut(strings.TrimPrefix(first, "#"), "/")
		if code == "" {
			code = strings.TrimSpace(rest)
		}
		if err := c.enter(token, strings.ToLower(name), code); err != nil {
			return u.words(err), nil
		}
		return "", nil
	case "part":
		if first != "" {
			if r = c.open[strings.ToLower(strings.TrimPrefix(first, "#"))]; r != nil && !r.in[token] {
				r = nil
			}
		}
		if r == nil {
			return nowhere, nil
		}
		c.leave(token, r, "")
		c.send(r, chatEvent{Kind: "part", Nick: u.nick})
		c.send(r, c.names(r))
		return "", nil
	case "list":
		var b strings.Builder
		for _, i := range c.listed()[:min(12, len(c.listed()))] {
			fmt.Fprintf(&b, "#%s (%d) ", i.Name, i.Count)
		}
		if u.op { // the invite-only ones too, for whoever has to look after them
			for _, r := range c.open {
				if r.Private {
					fmt.Fprintf(&b, "[%s, %s, %d] ", r.Name, r.Owner, len(r.in))
				}
			}
		}
		return strings.TrimSpace(b.String()), nil
	case "nick":
		if until, ok := c.bans[nickBan(arg)]; ok && now.Before(until) {
			return u.words(errTaken), nil
		}
		if slices.ContainsFunc(u.rooms, func(o *room) bool { return now.Before(o.bans[nickBan(arg)]) }) {
			return u.words(errTaken), nil
		}
		owner, err := c.owns(arg, p)
		if err != nil {
			return u.words(err), nil
		}
		if err := c.nickFree(arg, u.op, owner); err != nil {
			return u.words(err), nil
		}
		c.everywhere(u, chatEvent{Kind: "nick", Nick: u.nick, Text: arg})
		u.nick = arg
		c.refresh(u)
		return "", nil
	case "drop":
		return c.release(u, r, first), nil
	case "register":
		return u.t("your browser does that one, with a key. There's a button for it on /chat", "asta o face browserul, cu o cheie. Ai un buton pe /chat"), nil
	case "quit":
		c.remove(token, "Leaving")
		return "bye", nil
	case "op":
		if subtle.ConstantTimeCompare([]byte(arg), []byte(c.opKey)) != 1 {
			u.strikes += 4
			return u.t("wrong key", "cheie greșită"), nil
		}
		u.op = true
		c.refresh(u)
		return u.t("you're an operator in every channel. /kick NICK, /ban NICK, /topic TEXT, /drop NICK, /clear, /close CHANNEL", "ești operator pe toate canalele. /kick NICK, /ban NICK, /topic TEXT, /drop NICK, /clear, /close CANAL"), nil
	}
	if r == nil {
		return nowhere, nil
	}
	switch cmd {
	case "me":
		text, why := c.clean(arg, chatText)
		if why != nil {
			return u.words(why), nil
		}
		c.send(r, chatEvent{Kind: "me", Nick: u.nick, Text: text})
		return "", nil
	case "slap":
		t, who := c.find(first)
		if (who == nil || !r.in[t]) && !strings.EqualFold(first, chatBot) {
			return u.t("slap who?", "pe cine?"), nil
		}
		name := chatBot
		if who != nil {
			name = who.nick
		}
		c.send(r, chatEvent{Kind: "me", Nick: u.nick, Text: "slaps " + name + " around a bit with a large leek"})
		return "", nil
	case "asl":
		text, why := c.clean(arg, 40)
		if why != nil {
			return u.t("what you're good at / what you can't resist / favourite place, like /asl Go / coffee / Parcul Romanescu", "atuu / slăbiciune / loc preferat, de exemplu /asl Go / cafea / Parcul Romanescu"), nil
		}
		u.asl = text
		c.send(r, chatEvent{Kind: "me", Nick: u.nick, Text: "is " + text})
		c.refresh(u)
		return "", nil
	case "topic", "kick", "ban", "unban", "clear", "invite", "private", "public", "close":
		return c.roomCommand(token, u, r, cmd, arg), nil
	}
	return u.t("no such command. /join, /part, /list, /me, /slap, /asl, /nick, /register, /quit, or !ajutor for the bot", "nu există comanda. /join, /part, /list, /me, /slap, /asl, /nick, /register, /quit sau !ajutor pentru bot"), nil
}

// drop forgets a user and closes their streams, saying nothing.
func (c *chat) drop(token string) {
	if u := c.users[token]; u != nil {
		for _, r := range u.rooms {
			delete(r.in, token)
		}
	}
	delete(c.users, token)
	for s := range c.subs {
		if s.token == token {
			delete(c.subs, s)
			close(s.ch)
		}
	}
}

func (c *chat) remove(token, why string) {
	if u := c.users[token]; u != nil {
		c.drop(token)
		c.everywhere(u, chatEvent{Kind: "quit", Nick: u.nick, Text: why})
		c.refresh(u)
	}
}

// sweep lets go of people whose connection closed and didn't come back.
func (c *chat) sweep() {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.now()
	for t, u := range c.users {
		if u.streams == 0 && now.Sub(u.gone) > chatLinger {
			c.remove(t, "Ping timeout")
		}
	}
	over := func(_ string, until time.Time) bool { return now.After(until) }
	maps.DeleteFunc(c.bans, over)
	for _, r := range c.open {
		maps.DeleteFunc(r.bans, over)
	}
	c.sweepRooms(now)
}

// subscribe opens a stream. With a token it's for all the channels somebody is in. With none it's for
// looking at one public channel. A page that was here a moment ago says what it has, and gets the rest.
func (c *chat) subscribe(token, addr, look string, have map[string]int64) (*chatSub, []chatEvent, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	u := c.users[token]
	if token != "" && u == nil {
		return nil, nil, errJoin
	}
	if until, ok := c.bans[addr]; ok && c.now().Before(until) {
		return nil, nil, errBanned
	}
	same := 0
	for s := range c.subs {
		if s.addr == addr {
			same++
		}
	}
	if len(c.subs) >= chatStreams || same >= chatPerIP*2 {
		return nil, nil, errFull
	}
	s := &chatSub{ch: make(chan []chatEvent, 64), token: token, addr: addr}
	past := []chatEvent{{Kind: "hi"}}
	add := func(r *room) {
		n := c.names(r)
		n.At = c.now().UnixMilli()
		past = append(append(past, r.history.after(have[r.Name])...), n)
	}
	if u != nil {
		u.streams++
		past[0].Nick = u.nick
		for _, r := range u.rooms {
			past[0].In = append(past[0].In, r.Name)
			add(r)
		}
	} else {
		if s.look = c.open[look]; s.look == nil || s.look.Private {
			s.look = c.open[home]
		}
		past[0].In = []string{s.look.Name}
		add(s.look)
	}
	c.subs[s] = true
	return s, past, nil
}

func (c *chat) unsubscribe(s *chatSub) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.subs, s)
	if u := c.users[s.token]; u != nil {
		u.streams--
		u.gone = c.now()
	}
}

func botAnswer(text string, now time.Time) string {
	if !strings.HasPrefix(text, "!") {
		return ""
	}
	cmd, arg, _ := strings.Cut(text[1:], " ")
	switch strings.ToLower(cmd) {
	case "ajutor", "help":
		return "!cafea, !ora, !oltean am reparat bug-ul, !praz. Tu ai /join, /part, /list, /me, /slap NICK, /asl, /nick, /register și /quit."
	case "cafea", "coffee":
		return "Harvest Coffee, Str. Câmpia Islaz 29. Robert face cea mai bună cafea din Craiova."
	case "ora", "time":
		if loc, err := time.LoadLocation("Europe/Bucharest"); err == nil {
			return "La Craiova e " + now.In(loc).Format("15:04") + "."
		}
	case "oltean":
		if arg != "" {
			return toOltean(arg)
		}
		return "!oltean am reparat bug-ul"
	case "praz":
		return "Nu mai e. Luă bunica tot."
	}
	return ""
}

// ---- HTTP ----

func (s *server) chatRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/chat/join", func(w http.ResponseWriter, r *http.Request) {
		var in joining
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"nick":"praz42","asl":"Go / cafea / Parcul Romanescu","rooms":["craiova"]}`)
			return
		}
		if !s.joins.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, words(r, oops("that's a lot of joining, wait a few minutes", "prea multe intrări, așteaptă câteva minute")))
			return
		}
		in.addr, in.ro = s.client(r), r.Header.Get("X-Lang") == "ro"
		t, no, err := s.chat.join(in)
		if err != nil {
			status := http.StatusConflict
			if errors.Is(err, errHeld) || errors.Is(err, errProof) {
				status = http.StatusUnauthorized // the page asks for the key file
			}
			fail(w, status, words(r, err))
			return
		}
		reply(w, http.StatusOK, map[string]any{"token": t, "nick": in.Nick, "refused": no})
	})
	mux.HandleFunc("POST /api/chat/say", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Text, Channel string
			proof
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"text":"salut"} with your token in X-Chat-Token`)
			return
		}
		notice, err := s.chat.say(r.Header.Get("X-Chat-Token"), in.Channel, in.Text, in.proof)
		if err != nil {
			fail(w, http.StatusForbidden, words(r, err))
			return
		}
		reply(w, http.StatusOK, map[string]string{"notice": notice})
	})
	mux.HandleFunc("GET /api/chat/stream", s.chatStream)
}

func (s *server) chatStream(w http.ResponseWriter, r *http.Request) {
	sub, past, err := s.chat.subscribe(r.Header.Get("X-Chat-Token"), s.client(r), r.URL.Query().Get("c"), haves(r.Header.Get("X-Chat-Have")))
	if err != nil {
		fail(w, http.StatusForbidden, words(r, err))
		return
	}
	defer s.chat.unsubscribe(sub)
	h := w.Header()
	h.Set("Content-Type", "application/x-ndjson; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Accel-Buffering", "no") // nginx, pass it on as it comes
	rc := http.NewResponseController(w)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	write := func(events ...chatEvent) bool {
		// the server's own write timeout is for ordinary answers, and this one doesn't end
		if err := rc.SetWriteDeadline(time.Now().Add(10 * time.Second)); err != nil {
			log.Print("chat: ", err)
			return false
		}
		for _, e := range events {
			if enc.Encode(e) != nil {
				return false
			}
		}
		return rc.Flush() == nil
	}
	for len(past) > 0 { // a piece at a time, each with its own deadline, for a slow phone
		n := min(250, len(past))
		if !write(past[:n]...) {
			return
		}
		past = past[n:]
	}
	beat := time.NewTicker(chatBeat)
	defer beat.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-s.quit:
			return
		case es, ok := <-sub.ch:
			if !ok || !write(es...) {
				return
			}
		case <-beat.C:
			if !write(chatEvent{Kind: "ping"}) {
				return
			}
		}
	}
}
