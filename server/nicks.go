package main

import (
	"crypto/ecdsa"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// A nick can be registered, and then only its owner can use it. There's no password. The browser
// makes a key pair, the public half goes in nicks.jsonl, and joining means signing something the
// server just made up. A copied file or a leaked backup is no use for getting in.
//
// The file has a line for every change and the last line for a nick is the one that counts.
// It's rewritten on start with only what's still true.

const (
	nicksMost  = 5000
	nickExpiry = 365 * 24 * time.Hour // a nick nobody has used for this long is free again
	nickSeen   = 30 * 24 * time.Hour  // how often "seen" is written down
	proofTime  = 2 * time.Minute
)

type nickRec struct {
	Nick string `json:"nick"`
	Key  string `json:"key,omitempty"` // P-256 public key, SPKI in base64
	At   string `json:"at,omitempty"`
	Seen string `json:"seen,omitempty"` // to the month or so, see nickSeen
	Gone bool   `json:"gone,omitempty"` // given up or released
}

func (r nickRec) id() string                 { return strings.ToLower(r.Nick) }
func (r nickRec) gone() bool                 { return r.Gone }
func (r nickRec) expired(now time.Time) bool { return longAgo(r.Seen, now, nickExpiry) }
func (r nickRec) check() error {
	if !reNick.MatchString(r.Nick) {
		return errNick
	}
	if r.Gone {
		return nil
	}
	_, err := parseKey(r.Key)
	return err
}

type nicks struct{ *journal[nickRec] }

var (
	errHeld      = oops("that nick is registered. Load its key file, or pick another nick", "nick-ul ăsta e înregistrat. Încarcă fișierul cu cheia sau alege altul")
	errProof     = oops("that isn't the key this nick was registered with", "asta nu e cheia cu care e înregistrat nick-ul")
	errStale     = oops("that took too long, try again", "a durat prea mult, mai încearcă")
	errKey       = oops("send a P-256 public key, SPKI in base64", "trimite o cheie publică P-256, SPKI în base64")
	errNicksFull = oops("no room for more registered nicks right now", "momentan nu mai e loc de nick-uri înregistrate")
)

func openNicks(path string, now time.Time) (*nicks, error) {
	j, err := openJournal[nickRec]("nicks", path, now)
	return &nicks{j}, err
}

func (n *nicks) get(nick string, now time.Time) (nickRec, bool) {
	rec, ok := n.recs[strings.ToLower(nick)]
	return rec, ok && !rec.expired(now)
}

// used notes that the owner was here.
func (n *nicks) used(rec nickRec, now time.Time) {
	if !longAgo(rec.Seen, now, nickSeen) {
		return
	}
	rec.Seen = now.UTC().Format(time.DateOnly)
	if err := n.put(rec); err != nil {
		log.Print(err) // they're still let in
	}
}

func parseKey(s string) (*ecdsa.PublicKey, error) {
	der, err := base64.StdEncoding.DecodeString(s)
	if err != nil || len(der) != 91 { // what a P-256 key takes
		return nil, errKey
	}
	k, err := x509.ParsePKIXPublicKey(der)
	if err != nil {
		return nil, errKey
	}
	pub, ok := k.(*ecdsa.PublicKey)
	if !ok || pub.Params().Name != "P-256" {
		return nil, errKey
	}
	return pub, nil
}

// proof is a challenge from this server and its signature, r and s of 32 bytes each in base64,
// which is what a browser's crypto.subtle.sign gives.
type proof struct {
	Challenge string `json:"challenge"`
	Sig       string `json:"sig"`
}

// signedText is what gets signed. It names the site, the reason and the nick, so a signature for
// one thing can't be used for another.
func signedText(what, nick, challenge string) string {
	return "craiova.dev\n" + what + "\n" + strings.ToLower(nick) + "\n" + challenge
}

// A challenge is a time and the server's own seal on it, so there's nothing to keep in memory.
func (c *chat) challenge(now time.Time) string {
	at := strconv.FormatInt(now.Unix(), 10)
	return at + "." + c.seal(at)
}

func (c *chat) seal(at string) string {
	m := hmac.New(sha256.New, c.secret)
	m.Write([]byte(at))
	return hex.EncodeToString(m.Sum(nil))
}

func (c *chat) proves(p proof, what, nick, key string, now time.Time) error {
	at, seal, _ := strings.Cut(p.Challenge, ".")
	if !hmac.Equal([]byte(seal), []byte(c.seal(at))) {
		return errStale // made up, or from before a restart
	}
	sec, err := strconv.ParseInt(at, 10, 64)
	if err != nil || now.Sub(time.Unix(sec, 0)).Abs() > proofTime {
		return errStale
	}
	pub, err := parseKey(key)
	if err != nil {
		return err
	}
	sig, err := base64.StdEncoding.DecodeString(p.Sig)
	if err != nil || len(sig) != 64 {
		return errProof
	}
	sum := sha256.Sum256([]byte(signedText(what, nick, p.Challenge)))
	if !ecdsa.Verify(pub, sum[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])) {
		return errProof
	}
	return nil
}

// owns says whether a nick is registered and, if it is, whether this proof is its owner's.
func (c *chat) owns(nick string, p proof) (bool, error) {
	rec, ok := c.nicks.get(nick, c.now())
	if !ok {
		return false, nil
	}
	if p.Sig == "" {
		return false, errHeld
	}
	if err := c.proves(p, "join", nick, rec.Key, c.now()); err != nil {
		return false, err
	}
	c.nicks.used(rec, c.now())
	return true, nil
}

// register keeps the nick somebody is using right now for the key they show.
func (c *chat) register(token, key string, p proof) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	u, now := c.users[token], c.now()
	if u == nil {
		return "", errJoin
	}
	if err := c.proves(p, "register", u.nick, key, now); err != nil {
		return "", err
	}
	if rec, ok := c.nicks.get(u.nick, now); ok {
		if rec.Key == key {
			return u.nick, nil // the first answer got lost on the way
		}
		return "", errHeld
	}
	if len(c.nicks.recs) >= nicksMost {
		if c.nicks.expire(now); len(c.nicks.recs) >= nicksMost {
			return "", errNicksFull
		}
	}
	day := now.UTC().Format(time.DateOnly)
	if err := c.nicks.put(nickRec{Nick: u.nick, Key: key, At: day, Seen: day}); err != nil {
		return "", err
	}
	c.everywhere(u, chatEvent{Kind: "reg", Nick: u.nick})
	c.refresh(u)
	return u.nick, nil
}

// release is /drop. The owner can give up a nick, and an operator can free anyone's.
func (c *chat) release(u *chatUser, in *room, nick string) string {
	rec, ok := c.nicks.get(nick, c.now())
	switch {
	case nick == "":
		return u.t("/drop "+u.nick+" gives your nick up for good", "/drop "+u.nick+" renunță de tot la nick")
	case !u.op && !strings.EqualFold(nick, u.nick):
		return u.t("you can only drop the nick you're using", "poți renunța doar la nick-ul pe care îl folosești")
	case !ok:
		return u.t(nick+" isn't registered", nick+" nu e înregistrat")
	}
	if err := c.nicks.put(nickRec{Nick: rec.Nick, Gone: true}); err != nil {
		log.Print(err)
		return u.t("couldn't save that, try again", "nu s-a salvat, mai încearcă")
	}
	e := chatEvent{Kind: "drop", Nick: rec.Nick}
	if _, who := c.find(rec.Nick); who != nil {
		c.everywhere(who, e)
		c.refresh(who)
	} else if in != nil {
		c.send(in, e)
	}
	return ""
}

func (c *chat) close() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	return errors.Join(c.nicks.f.Close(), c.rooms.f.Close())
}

func newSecret() []byte {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		panic(err) // no randomness, nothing sensible to do
	}
	return b
}

// ---- HTTP ----

func (s *server) nickRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/chat/challenge", func(w http.ResponseWriter, r *http.Request) {
		reply(w, http.StatusOK, map[string]string{"challenge": s.chat.challenge(time.Now())})
	})
	mux.HandleFunc("POST /api/chat/register", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Key string `json:"key"`
			proof
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&in) != nil {
			fail(w, http.StatusBadRequest, `send {"key":"...","challenge":"...","sig":"..."} with your token in X-Chat-Token`)
			return
		}
		if !s.regs.allow(s.client(r), time.Now()) {
			fail(w, http.StatusTooManyRequests, words(r, oops("enough nicks from your address for today", "ajung nick-urile de la adresa ta pentru azi")))
			return
		}
		nick, err := s.chat.register(r.Header.Get("X-Chat-Token"), in.Key, in.proof)
		switch {
		case errors.Is(err, errJoin):
			fail(w, http.StatusForbidden, words(r, err))
		case errors.Is(err, errHeld), errors.Is(err, errNicksFull):
			fail(w, http.StatusConflict, words(r, err))
		case errors.Is(err, errKey), errors.Is(err, errProof), errors.Is(err, errStale):
			fail(w, http.StatusBadRequest, words(r, err))
		case err != nil:
			log.Print(err)
			fail(w, http.StatusInternalServerError, words(r, oops("couldn't save the nick, try again", "nick-ul nu s-a salvat, mai încearcă")))
		default:
			reply(w, http.StatusOK, map[string]string{"nick": nick})
		}
	})
}
