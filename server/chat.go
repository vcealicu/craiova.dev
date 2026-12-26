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

// #craiova, one channel that looks like 1999. People join with a nick, read a stream of JSON
// lines and post messages. The last lines are kept in memory for whoever joins next and nothing
// they say is written to disk. There are no private messages, on purpose. A nick can be registered,
// and that's in nicks.go.

const (
	chatHistory  = 100
	chatUsers    = 150
	chatPerIP    = 4
	chatStreams  = 300
	chatText     = 300 // characters
	chatLinger   = 20 * time.Second
	chatBeat     = 20 * time.Second
	chatBanTime  = 24 * time.Hour
	chatBot      = "PrazServ"
	chatDefTopic = "Bine ai venit pe #craiova. Aici A/S/L înseamnă ani de cod / stack / Linux. !ajutor pentru restul."
)

type chatEvent struct {
	ID    int64      `json:"id"`
	At    int64      `json:"t"` // unix milliseconds
	Kind  string     `json:"k"` // msg, me, join, part, nick, topic, kick, ban, clear, reg, drop, names
	Nick  string     `json:"n,omitempty"`
	Text  string     `json:"x,omitempty"`
	Names []chatName `json:"names,omitempty"`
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
}

type chatSub struct {
	ch    chan chatEvent
	token string
	addr  string
}

type chat struct {
	mu      sync.Mutex
	users   map[string]*chatUser // by token
	subs    map[*chatSub]bool
	history []chatEvent
	topic   string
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
	c := &chat{users: map[string]*chatUser{}, subs: map[*chatSub]bool{}, bans: map[string]time.Time{}, topic: chatDefTopic, secret: newSecret(), now: time.Now}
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
	return c, nil
}

func newToken() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err) // no randomness, nothing sensible to do
	}
	return hex.EncodeToString(b)
}

// send gives everybody an event. Call it with the lock held.
func (c *chat) send(e chatEvent) {
	c.next++
	e.ID, e.At = c.next, c.now().UnixMilli()
	if e.Kind != "names" {
		c.history = append(c.history, e)
		if len(c.history) > chatHistory {
			c.history = slices.Clone(c.history[len(c.history)-chatHistory:])
		}
	}
	for s := range c.subs {
		select {
		case s.ch <- e:
		default: // too slow to keep up, and it will reconnect
			delete(c.subs, s)
			close(s.ch)
		}
	}
}

func (c *chat) names() chatEvent {
	out := []chatName{{Nick: chatBot, Op: true, Reg: true, ASL: "3 luni / Go / Debian"}}
	for _, u := range c.users {
		_, reg := c.nicks.get(u.nick, c.now())
		out = append(out, chatName{u.nick, u.op, reg, u.asl})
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
	return chatEvent{Kind: "names", Text: c.topic, Names: out}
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
	errNick   = errors.New("a nick is 2 to 16 letters, digits or _ [ ] { } | ^ -, and doesn't start with a digit")
	errTaken  = errors.New("that nick is taken")
	errFull   = errors.New("the channel is full, try again later")
	errMany   = errors.New("too many people from your address")
	errJoin   = errors.New("join first")
	errBanned = errors.New("you're banned from the channel for now")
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

func (c *chat) join(nick, asl, addr string, p proof) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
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
	if clean, why := c.clean(asl, 40); why == "" {
		asl = clean
	} else {
		asl = ""
	}
	t := newToken()
	c.users[t] = &chatUser{nick: nick, addr: addr, asl: asl, credit: 5, paid: c.now(), gone: c.now()}
	c.send(chatEvent{Kind: "join", Nick: nick})
	c.send(c.names())
	return t, nil
}

// clean takes out control characters and says no to what nobody should post in public.
func (c *chat) clean(s string, most int) (string, string) {
	s = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) && r != '\u200d' {
			return -1
		}
		return r
	}, strings.ToValidUTF8(s, "")))
	switch {
	case s == "":
		return "", "nothing to say"
	case utf8.RuneCountInString(s) > most:
		return "", fmt.Sprintf("%d characters at most", most)
	case rePhone.MatchString(s), reEmail.MatchString(s):
		return "", "no phone numbers or email addresses here, everyone can read this"
	case reOldASL.MatchString(s):
		return "", "not that ASL. Here it's years of code / stack / Linux, like /asl 12 / Go / Debian"
	case c.hasBlocked(s):
		return "", "not here"
	}
	return s, ""
}

// A ban goes on the address and on the nick. No address starts with #.
func nickBan(nick string) string { return "#" + strings.ToLower(nick) }

// say handles a line from somebody, a message or a command. What it returns is for them alone.
// The proof is for /nick, when the new one is registered.
func (c *chat) say(token, line string, p proof) (string, error) {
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
		return "slow down, one line at a time", nil
	}
	u.credit--

	if !strings.HasPrefix(line, "/") {
		text, why := c.clean(line, chatText)
		if why != "" {
			return why, nil
		}
		if text == u.last {
			return "you just said that", nil
		}
		u.last = text
		c.send(chatEvent{Kind: "msg", Nick: u.nick, Text: text})
		if a := botAnswer(text, now); a != "" {
			c.send(chatEvent{Kind: "msg", Nick: chatBot, Text: a})
		}
		return "", nil
	}
	cmd, arg, _ := strings.Cut(line[1:], " ")
	cmd, arg = strings.ToLower(cmd), strings.TrimSpace(arg)
	first, rest, _ := strings.Cut(arg, " ")
	switch cmd {
	case "me":
		text, why := c.clean(arg, chatText)
		if why == "" {
			c.send(chatEvent{Kind: "me", Nick: u.nick, Text: text})
		}
		return why, nil
	case "slap":
		_, who := c.find(first)
		if who == nil && !strings.EqualFold(first, chatBot) {
			return "slap who?", nil
		}
		name := chatBot
		if who != nil {
			name = who.nick
		}
		c.send(chatEvent{Kind: "me", Nick: u.nick, Text: "slaps " + name + " around a bit with a large leek"})
		return "", nil
	case "nick":
		if until, ok := c.bans[nickBan(arg)]; ok && now.Before(until) {
			return errTaken.Error(), nil
		}
		owner, err := c.owns(arg, p)
		if err != nil {
			return err.Error(), nil
		}
		if err := c.nickFree(arg, u.op, owner); err != nil {
			return err.Error(), nil
		}
		c.send(chatEvent{Kind: "nick", Nick: u.nick, Text: arg})
		u.nick = arg
		c.send(c.names())
		return "", nil
	case "asl":
		text, why := c.clean(arg, 40)
		if why != "" {
			return "years of code / stack / Linux, like /asl 12 / Go / Debian", nil
		}
		u.asl = text
		c.send(chatEvent{Kind: "me", Nick: u.nick, Text: "is " + text})
		c.send(c.names())
		return "", nil
	case "drop":
		return c.release(u, first), nil
	case "register":
		return "your browser does that one, with a key. There's a button for it on /chat", nil
	case "quit", "part":
		c.remove(token, "Leaving")
		return "bye", nil
	case "op":
		if subtle.ConstantTimeCompare([]byte(arg), []byte(c.opKey)) != 1 {
			u.strikes += 4
			return "wrong key", nil
		}
		u.op = true
		c.send(c.names())
		return "you're an operator. /kick NICK, /ban NICK, /topic TEXT, /drop NICK, /clear", nil
	case "topic", "kick", "ban", "clear":
		if !u.op {
			return "operators only", nil
		}
	default:
		return "no such command. /me, /slap, /asl, /nick, /register, /drop, /quit, or !ajutor for the bot", nil
	}
	// operators from here on
	switch cmd {
	case "topic":
		c.topic = arg
		c.send(chatEvent{Kind: "topic", Nick: u.nick, Text: arg})
		c.send(c.names())
	case "clear":
		c.history = nil
		c.send(chatEvent{Kind: "clear", Nick: u.nick})
	default:
		t, who := c.find(first)
		if who == nil {
			return "no such nick", nil
		}
		if cmd == "ban" {
			c.bans[who.addr], c.bans[nickBan(who.nick)] = now.Add(chatBanTime), now.Add(chatBanTime)
			for s := range c.subs { // a registered nick can be connected from two places
				if s.token == t {
					c.bans[s.addr] = now.Add(chatBanTime)
				}
			}
			// what they said goes with them
			c.history = slices.DeleteFunc(c.history, func(e chatEvent) bool { return e.Nick == who.nick })
		}
		if rest == "" {
			rest = "Requested"
		}
		c.send(chatEvent{Kind: cmd, Nick: who.nick, Text: u.nick + " (" + rest + ")"})
		c.drop(t)
		c.send(c.names())
	}
	return "", nil
}

// drop forgets a user and closes their streams, saying nothing.
func (c *chat) drop(token string) {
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
		c.send(chatEvent{Kind: "part", Nick: u.nick, Text: why})
		c.send(c.names())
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
	for a, until := range c.bans {
		if now.After(until) {
			delete(c.bans, a)
		}
	}
}

func (c *chat) subscribe(token, addr string) (*chatSub, []chatEvent, error) {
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
	s := &chatSub{ch: make(chan chatEvent, 64), token: token, addr: addr}
	c.subs[s] = true
	if u != nil {
		u.streams++
	}
	names := c.names()
	names.At = c.now().UnixMilli()
	return s, append(slices.Clone(c.history), names), nil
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
		return "!cafea, !ora, !oltean am reparat bug-ul, !praz. Tu ai /me, /slap NICK, /asl, /nick, /register și /quit."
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
		var in struct {
			Nick, ASL string
			proof
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"nick":"praz42","asl":"12 / Go / Debian"}`)
			return
		}
		if !s.joins.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, "that's a lot of joining, wait a few minutes")
			return
		}
		t, err := s.chat.join(in.Nick, in.ASL, s.client(r), in.proof)
		if err != nil {
			status := http.StatusConflict
			if errors.Is(err, errHeld) || errors.Is(err, errProof) {
				status = http.StatusUnauthorized // the page asks for the key file
			}
			fail(w, status, err.Error())
			return
		}
		reply(w, http.StatusOK, map[string]string{"token": t, "nick": in.Nick})
	})
	mux.HandleFunc("POST /api/chat/say", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Text string
			proof
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"text":"salut"} with your token in X-Chat-Token`)
			return
		}
		notice, err := s.chat.say(r.Header.Get("X-Chat-Token"), in.Text, in.proof)
		if err != nil {
			fail(w, http.StatusForbidden, err.Error())
			return
		}
		reply(w, http.StatusOK, map[string]string{"notice": notice})
	})
	mux.HandleFunc("GET /api/chat/stream", s.chatStream)
}

func (s *server) chatStream(w http.ResponseWriter, r *http.Request) {
	sub, past, err := s.chat.subscribe(r.Header.Get("X-Chat-Token"), s.client(r))
	if err != nil {
		fail(w, http.StatusForbidden, err.Error())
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
	if !write(past...) {
		return
	}
	beat := time.NewTicker(chatBeat)
	defer beat.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-s.quit:
			return
		case e, ok := <-sub.ch:
			if !ok || !write(e) {
				return
			}
		case <-beat.C:
			if !write(chatEvent{Kind: "ping"}) {
				return
			}
		}
	}
}
