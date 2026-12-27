package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type testKey struct {
	priv *ecdsa.PrivateKey
	pub  string
}

func newKey(t *testing.T) testKey {
	t.Helper()
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKIXPublicKey(&k.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	return testKey{k, base64.StdEncoding.EncodeToString(der)}
}

func (k testKey) sign(t *testing.T, what, nick, challenge string) proof {
	t.Helper()
	sum := sha256.Sum256([]byte(signedText(what, nick, challenge)))
	r, s, err := ecdsa.Sign(rand.Reader, k.priv, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])
	return proof{challenge, base64.StdEncoding.EncodeToString(sig)}
}

func testChat(t *testing.T) (*chat, string) {
	t.Helper()
	dir := t.TempDir()
	c, err := openChat(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.close() })
	return c, dir
}

func mustJoin(t *testing.T, c *chat, nick, addr string, p proof) string {
	t.Helper()
	tok, _, err := c.join(joining{Nick: nick, addr: addr, proof: p})
	if err != nil {
		t.Fatalf("%s can't join: %v", nick, err)
	}
	return tok
}

func TestRegisterOverHTTP(t *testing.T) {
	_, ts := testServer(t)
	k := newKey(t)
	join := func(nick string, p proof) (int, string) {
		code, out := call(t, ts, "POST", "/api/chat/join", "", map[string]string{"nick": nick, "challenge": p.Challenge, "sig": p.Sig})
		tok, _ := out["token"].(string)
		return code, tok
	}
	challenge := func() string {
		_, out := call(t, ts, "GET", "/api/chat/challenge", "", nil)
		return out["challenge"].(string)
	}
	register := func(tok string, k testKey, p proof) int {
		code, _ := call(t, ts, "POST", "/api/chat/register", tok, map[string]string{"key": k.pub, "challenge": p.Challenge, "sig": p.Sig})
		return code
	}
	_, tok := join("Oltean", proof{})
	good := k.sign(t, "register", "Oltean", challenge())
	if code := register("nope", k, good); code != 403 {
		t.Errorf("registering without joining got %d", code)
	}
	if code := register(tok, k, k.sign(t, "register", "somebody", challenge())); code != 400 {
		t.Errorf("a signature for another nick got %d", code)
	}
	if code := register(tok, newKey(t), good); code != 400 {
		t.Errorf("a signature by another key got %d", code)
	}
	if code := register(tok, testKey{pub: "bm90IGEga2V5"}, good); code != 400 {
		t.Errorf("a broken key got %d", code)
	}
	for range 2 { // the second is a retry after a lost answer
		if code := register(tok, k, good); code != 200 {
			t.Errorf("registering got %d", code)
		}
	}
	if code := register(tok, newKey(t), good); code != 400 {
		t.Errorf("taking over a registered nick got %d", code)
	}
	call(t, ts, "POST", "/api/chat/say", tok, map[string]string{"text": "/quit"})

	if code, _ := join("oltean", proof{}); code != 401 {
		t.Errorf("a registered nick with no proof got %d", code)
	}
	if code, _ := join("oltean", newKey(t).sign(t, "join", "oltean", challenge())); code != 401 {
		t.Errorf("a registered nick with the wrong key got %d", code)
	}
	if code, _ := join("oltean", good); code != 401 {
		t.Errorf("a signature for registering let somebody join, %d", code)
	}
	code, one := join("oltean", k.sign(t, "join", "OLTEAN", challenge()))
	if code != 200 {
		t.Fatalf("the owner got %d", code)
	}
	if _, two := join("oltean", k.sign(t, "join", "oltean", challenge())); two != one {
		t.Error("the owner's second tab is somebody else")
	}
	call(t, ts, "POST", "/api/chat/say", one, map[string]string{"text": "/quit"})

	// /nick into a registered one
	_, ana := join("ana", proof{})
	say := func(p proof) string {
		_, out := call(t, ts, "POST", "/api/chat/say", ana, map[string]string{"text": "/nick oltean", "challenge": p.Challenge, "sig": p.Sig})
		n, _ := out["notice"].(string)
		return n
	}
	if say(proof{}) != errHeld.Error() {
		t.Error("/nick took a registered nick")
	}
	if n := say(k.sign(t, "join", "oltean", challenge())); n != "" {
		t.Errorf("the owner's /nick got %q", n)
	}
}

func TestChallenge(t *testing.T) {
	c, _ := testChat(t)
	other, _ := testChat(t)
	k, now := newKey(t), time.Now()
	for name, p := range map[string]struct {
		challenge string
		want      error
	}{
		"fresh":           {c.challenge(now), nil},
		"old":             {c.challenge(now.Add(-3 * time.Minute)), errStale},
		"from the future": {c.challenge(now.Add(3 * time.Minute)), errStale},
		"another server":  {other.challenge(now), errStale},
		"made up":         {fmt.Sprintf("%d.%064d", now.Unix(), 0), errStale},
		"empty":           {"", errStale},
	} {
		if err := c.proves(k.sign(t, "join", "ana", p.challenge), "join", "ana", k.pub, now); err != p.want {
			t.Errorf("%s: got %v", name, err)
		}
	}
}

func TestReservedNicks(t *testing.T) {
	c, _ := testChat(t)
	k := newKey(t)
	tok := mustJoin(t, c, "boss", "10.0.0.1", proof{})
	c.say(tok, "", "/op "+c.opKey, proof{})
	c.say(tok, "", "/nick vlad", proof{})
	if _, err := c.register(tok, k.pub, k.sign(t, "register", "vlad", c.challenge(time.Now()))); err != nil {
		t.Fatal(err)
	}
	c.say(tok, "", "/quit", proof{})
	mustJoin(t, c, "vlad", "10.0.0.1", k.sign(t, "join", "vlad", c.challenge(time.Now())))
}

func TestDropAndBan(t *testing.T) {
	c, _ := testChat(t)
	k := newKey(t)
	reg := func(tok, nick string) {
		t.Helper()
		if _, err := c.register(tok, k.pub, k.sign(t, "register", nick, c.challenge(time.Now()))); err != nil {
			t.Fatal(err)
		}
	}
	ana, dan := mustJoin(t, c, "ana", "10.0.0.1", proof{}), mustJoin(t, c, "dan", "10.0.0.2", proof{})
	reg(ana, "ana")
	if n, _ := c.say(dan, "", "/drop ana", proof{}); n == "" || len(c.nicks.recs) != 1 {
		t.Error("somebody dropped a nick that isn't theirs")
	}
	if n, _ := c.say(ana, "", "/drop", proof{}); n == "" || len(c.nicks.recs) != 1 {
		t.Error("/drop with no nick dropped it")
	}
	if n, _ := c.say(ana, "", "/drop ana", proof{}); n != "" || len(c.nicks.recs) != 0 {
		t.Errorf("the owner can't drop it: %q", n)
	}
	reg(ana, "ana")
	c.say(dan, "", "/op "+c.opKey, proof{})
	c.say(dan, "", "/ban ana spam", proof{})
	if _, _, err := c.join(joining{Nick: "ana", addr: "10.9.9.9", proof: k.sign(t, "join", "ana", c.challenge(time.Now()))}); err != errBanned {
		t.Errorf("a banned owner came back from another address: %v", err)
	}
	if n, _ := c.say(dan, "", "/drop ana", proof{}); n != "" || len(c.nicks.recs) != 0 {
		t.Errorf("an operator can't free a nick: %q", n)
	}
}

func TestNicksFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nicks.jsonl")
	now, k := time.Now(), newKey(t)
	day := func(ago time.Duration) string { return now.Add(-ago).UTC().Format(time.DateOnly) }
	open := func() *nicks {
		t.Helper()
		n, err := openNicks(path, now)
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	lines := func() int {
		b, _ := os.ReadFile(path)
		return strings.Count(string(b), "\n")
	}
	n := open()
	for _, r := range []nickRec{
		{Nick: "Ana", Key: k.pub, At: day(0), Seen: day(0)},
		{Nick: "old", Key: k.pub, At: day(0), Seen: day(2 * nickExpiry)},
		{Nick: "bye", Key: k.pub, At: day(0), Seen: day(0)},
		{Nick: "bye", Gone: true},
	} {
		if err := n.put(r); err != nil {
			t.Fatal(err)
		}
	}
	if _, ok := n.get("old", now); ok {
		t.Error("a nick nobody used for two years is still held")
	}
	n.f.Close()

	// a crash halfway through a line
	b, _ := os.ReadFile(path)
	os.WriteFile(path, append(b, `{"nick":"half","ke`...), 0o600)
	n = open()
	if _, ok := n.get("ANA", now); !ok || len(n.recs) != 1 || lines() != 1 {
		t.Errorf("after a restart there are %d nicks on %d lines", len(n.recs), lines())
	}
	if st, _ := os.Stat(path); st.Mode().Perm() != 0o600 {
		t.Errorf("the file is %v", st.Mode())
	}

	// seen is written once a month, not every time
	rec, _ := n.get("ana", now)
	n.used(rec, now)
	if lines() != 1 {
		t.Error("a visit the same day was written down")
	}
	n.used(rec, now.Add(nickSeen+48*time.Hour))
	if lines() != 2 {
		t.Error("a visit a month later wasn't written down")
	}
	n.f.Close()

	// a line somebody broke by hand stays for them to fix, and new ones still go in
	b, _ = os.ReadFile(path)
	os.WriteFile(path, append([]byte("oops\n"), b...), 0o600)
	n = open()
	if err := n.put(nickRec{Nick: "dan", Key: k.pub, At: day(0), Seen: day(0)}); err != nil {
		t.Fatal(err)
	}
	n.f.Close()
	b, _ = os.ReadFile(path)
	if !strings.HasPrefix(string(b), "oops\n") {
		t.Error("the broken line was thrown away")
	}
	if n = open(); len(n.recs) != 2 {
		t.Errorf("%d nicks around a broken line", len(n.recs))
	}

	// a disk that says no changes nothing
	n.f.Close()
	if err := n.put(nickRec{Nick: "ion", Key: k.pub}); err == nil || len(n.recs) != 2 {
		t.Error("a nick that wasn't saved is held anyway")
	}
}

func TestNicksAreCapped(t *testing.T) {
	c, _ := testChat(t)
	k := newKey(t)
	today := time.Now().UTC().Format(time.DateOnly)
	for i := range nicksMost {
		c.nicks.recs[fmt.Sprint("n", i)] = nickRec{Nick: fmt.Sprint("n", i), Key: k.pub, Seen: today}
	}
	tok := mustJoin(t, c, "ana", "10.0.0.1", proof{})
	reg := func() error {
		_, err := c.register(tok, k.pub, k.sign(t, "register", "ana", c.challenge(time.Now())))
		return err
	}
	if err := reg(); !errors.Is(err, errNicksFull) {
		t.Errorf("one past the limit got %v", err)
	}
	c.nicks.recs["n1"] = nickRec{Nick: "n1", Key: k.pub, Seen: "2020-01-01"}
	if err := reg(); err != nil {
		t.Errorf("with an expired one to replace, got %v", err)
	}
}

// The browser's half, run for real. Node has the same crypto.subtle.
func TestBrowserSigns(t *testing.T) {
	if _, err := exec.LookPath("node"); err != nil {
		t.Skip("no node here")
	}
	c, _ := testChat(t)
	js := `const kept = {}; Object.assign(globalThis, {
  document: { documentElement: { lang: 'en' }, querySelector: () => null, querySelectorAll: () => [] }, addEventListener() {},
  localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } },
  fetch: async () => ({ json: async () => ({ challenge: process.argv[2] }) }) });
const n = await import(process.argv[1]);
const k = await n.make('Praz_42'), p = await n.prove('join', 'Praz_42', n.keyFor('praz_42'));
const back = await n.load({ size: 1, text: async () => JSON.stringify(k) }), not = await n.load({ size: 1, text: async () => '{"site":"craiova.dev","nick":"x","key":"AAAA","pub":""}' });
console.log(JSON.stringify({ pub: k.pub, back, not, ...p }));`
	cmd := exec.Command("node", "--input-type=module", "-e", js, "file://"+abs(t, "../public/js/nick.js"), c.challenge(time.Now()))
	cmd.Stderr = os.Stderr
	b, err := cmd.Output()
	if err != nil {
		t.Fatal(err)
	}
	var out struct {
		Pub, Back string
		Not       *string
		proof
	}
	if err := json.Unmarshal(b, &out); err != nil {
		t.Fatal(err)
	}
	if err := c.proves(out.proof, "join", "praz_42", out.Pub, time.Now()); err != nil {
		t.Errorf("Go doesn't accept what the browser signed: %v", err)
	}
	if out.Back != "Praz_42" || out.Not != nil {
		t.Errorf("a key file gave back %q and a broken one %v", out.Back, out.Not)
	}
}
