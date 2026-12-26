package main

import (
	"bufio"
	"bytes"
	"crypto/ecdsa"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"math/big"
	"net/http"
	"os"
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

// nicks has no lock of its own. The chat's lock covers it.
type nicks struct {
	f    *os.File
	size int64
	recs map[string]nickRec // by lower-case nick
}

var (
	errHeld      = errors.New("that nick is registered. Load its key file, or pick another nick")
	errProof     = errors.New("that isn't the key this nick was registered with")
	errStale     = errors.New("that took too long, try again")
	errKey       = errors.New("send a P-256 public key, SPKI in base64")
	errNicksFull = errors.New("no room for more registered nicks right now")
)

func openNicks(path string, now time.Time) (*nicks, error) {
	n := &nicks{recs: map[string]nickRec{}}
	b, err := os.ReadFile(path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, fmt.Errorf("read nicks: %w", err)
	}
	lines, bad := 0, 0
	for r := bufio.NewReader(bytes.NewReader(b)); ; {
		line, err := r.ReadBytes('\n')
		if err == io.EOF {
			break // a line with no newline was cut short by a crash
		}
		n.size += int64(len(line))
		lines++
		var rec nickRec
		if json.Unmarshal(line, &rec) != nil || !reNick.MatchString(rec.Nick) {
			bad++
			log.Printf("nicks: line %d makes no sense, leaving it there", lines)
			continue
		}
		if rec.Gone {
			delete(n.recs, strings.ToLower(rec.Nick))
		} else if _, err := parseKey(rec.Key); err == nil {
			n.recs[strings.ToLower(rec.Nick)] = rec
		} else {
			bad++
			log.Printf("nicks: line %d has a bad key, leaving it there", lines)
		}
	}
	n.expire(now)
	// With a bad line in there the file stays as it is, so a person can still repair it.
	if bad == 0 && lines > len(n.recs) {
		var out bytes.Buffer
		for _, rec := range n.recs {
			line, err := json.Marshal(rec)
			if err != nil {
				return nil, err
			}
			out.Write(append(line, '\n'))
		}
		if err := os.WriteFile(path+".tmp", out.Bytes(), 0o600); err != nil {
			return nil, fmt.Errorf("rewrite nicks: %w", err)
		}
		if err := os.Rename(path+".tmp", path); err != nil {
			return nil, fmt.Errorf("rewrite nicks: %w", err)
		}
		n.size = int64(out.Len())
	}
	if n.f, err = os.OpenFile(path, os.O_RDWR|os.O_CREATE, 0o600); err != nil {
		return nil, fmt.Errorf("open nicks: %w", err)
	}
	if err := n.f.Truncate(n.size); err != nil {
		n.f.Close()
		return nil, fmt.Errorf("drop half line: %w", err)
	}
	return n, nil
}

// put writes a line and only then changes what's in memory. A write that fails is undone, so the
// next one starts on a fresh line.
func (n *nicks) put(rec nickRec) error {
	line, err := json.Marshal(rec)
	if err != nil {
		return err
	}
	line = append(line, '\n')
	if _, err = n.f.WriteAt(line, n.size); err == nil {
		err = n.f.Sync()
	}
	if err != nil {
		return errors.Join(fmt.Errorf("save nick: %w", err), n.f.Truncate(n.size))
	}
	n.size += int64(len(line))
	if rec.Gone {
		delete(n.recs, strings.ToLower(rec.Nick))
	} else {
		n.recs[strings.ToLower(rec.Nick)] = rec
	}
	return nil
}

func (n *nicks) get(nick string, now time.Time) (nickRec, bool) {
	rec, ok := n.recs[strings.ToLower(nick)]
	return rec, ok && !rec.expired(now)
}

func (r nickRec) expired(now time.Time) bool {
	seen, err := time.Parse(time.DateOnly, r.Seen)
	return err == nil && now.Sub(seen) > nickExpiry
}

func (n *nicks) expire(now time.Time) {
	for k, rec := range n.recs {
		if rec.expired(now) {
			delete(n.recs, k)
		}
	}
}

// used notes that the owner was here.
func (n *nicks) used(rec nickRec, now time.Time) {
	if seen, err := time.Parse(time.DateOnly, rec.Seen); err == nil && now.Sub(seen) < nickSeen {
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
	c.send(chatEvent{Kind: "reg", Nick: u.nick})
	c.send(c.names())
	return u.nick, nil
}

// release is /drop. The owner can give up a nick, and an operator can free anyone's.
func (c *chat) release(u *chatUser, nick string) string {
	rec, ok := c.nicks.get(nick, c.now())
	switch {
	case nick == "":
		return "/drop " + u.nick + " gives your nick up for good"
	case !u.op && !strings.EqualFold(nick, u.nick):
		return "you can only drop the nick you're using"
	case !ok:
		return nick + " isn't registered"
	}
	if err := c.nicks.put(nickRec{Nick: rec.Nick, Gone: true}); err != nil {
		log.Print(err)
		return "couldn't save that, try again"
	}
	c.send(chatEvent{Kind: "drop", Nick: rec.Nick})
	c.send(c.names())
	return ""
}

func (c *chat) close() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.nicks.f.Close()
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
			fail(w, http.StatusTooManyRequests, "enough nicks from your address for today")
			return
		}
		nick, err := s.chat.register(r.Header.Get("X-Chat-Token"), in.Key, in.proof)
		switch {
		case errors.Is(err, errJoin):
			fail(w, http.StatusForbidden, err.Error())
		case errors.Is(err, errHeld), errors.Is(err, errNicksFull):
			fail(w, http.StatusConflict, err.Error())
		case errors.Is(err, errKey), errors.Is(err, errProof), errors.Is(err, errStale):
			fail(w, http.StatusBadRequest, err.Error())
		case err != nil:
			log.Print(err)
			fail(w, http.StatusInternalServerError, "couldn't save the nick, try again")
		default:
			reply(w, http.StatusOK, map[string]string{"nick": nick})
		}
	})
}
