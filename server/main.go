// craiovad is the small part of craiova.dev that can't be a file: the leaderboards, the
// #craiova chat, the commit converter and the MCP endpoint. nginx serves everything else from public/, and the site works
// without this running, only with no leaderboard.
//
//	go run . -static ../public        the whole site at http://127.0.0.1:48820
//	craiovad review                   what people have sent in
package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/netip"
	"os"
	"os/signal"
	"path/filepath"
	"sync"
	"syscall"
	"time"
)

type server struct {
	board     *board
	limit     *limiter
	content   *content
	build     string
	proxied   bool
	chat      *chat
	joins     *limiter
	regs      *limiter
	makes     *limiter
	reports   *limiter
	wrong     *limiter      // operator keys that weren't. Only by address, or strangers could lock the operator out
	subs      sync.Mutex    // one submission is saved at a time
	addedList []publicEntry // accepted entries, and when they were read. subs guards both
	addedAt   time.Time
	sends     *limiter
	data      string
	quit      chan struct{} // closed on the way out, so open streams let go
}

func main() {
	log.SetFlags(0) // journald has the time
	addr := flag.String("addr", "127.0.0.1:48820", "listen address")
	data := flag.String("data", "", "folder for the scores, nicks and submissions (a temporary one if empty)")
	public := flag.String("content", "../public", "the built site, read for the MCP tools")
	static := flag.String("static", "", "also serve this folder, for working on the site without nginx")
	proxied := flag.Bool("proxied", false, "nginx is in front, so take the client address from X-Real-IP")
	if len(os.Args) > 1 && os.Args[1] == "review" {
		if err := review(os.Args[2:]); err != nil {
			log.Fatal(err)
		}
		return
	}
	if len(os.Args) > 1 && os.Args[1] == "registry" {
		if err := registry(os.Args[2:]); err != nil {
			log.Fatal(err)
		}
		return
	}
	flag.Parse()
	if err := run(*addr, *data, *public, *static, *proxied); err != nil {
		log.Fatal(err)
	}
}

func run(addr, data, public, static string, proxied bool) error {
	if data == "" {
		tmp, err := os.MkdirTemp("", "craiovad")
		if err != nil {
			return err
		}
		defer os.RemoveAll(tmp)
		data = tmp
	}
	b, err := openBoard(filepath.Join(data, "scores.jsonl"))
	if err != nil {
		return err
	}
	c, err := loadContent(public)
	if err != nil {
		return err
	}
	room, err := openChat(data)
	if err != nil {
		return err
	}
	s := &server{chat: room, joins: newLimiter(60, 1000, 10*time.Minute), regs: newLimiter(5, 200, 24*time.Hour), makes: newLimiter(6, 100, 24*time.Hour), reports: newLimiter(6, 100, 24*time.Hour), data: data, sends: newLimiter(20, 200, 24*time.Hour), wrong: newLimiter(10, 1<<30, time.Hour), quit: make(chan struct{}), board: b, content: c, build: buildID(), proxied: proxied, limit: newLimiter(60, 3000, time.Hour)}
	srv := &http.Server{
		Addr:              addr,
		Handler:           s.routes(static),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      20 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	failed := make(chan error, 1)
	go func() {
		for t := time.NewTicker(5 * time.Second); ; {
			select {
			case <-t.C:
				room.sweep()
			case <-ctx.Done():
				return
			}
		}
	}()
	go func() { failed <- srv.ListenAndServe() }()
	log.Printf("craiovad %s on http://%s", s.build, addr)
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	close(s.quit)
	quit, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return errors.Join(srv.Shutdown(quit), b.close(), room.close())
}

func buildID() string {
	path, err := os.Executable()
	if err != nil {
		return "unknown"
	}
	f, err := os.Open(path)
	if err != nil {
		return "unknown"
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "unknown"
	}
	return hex.EncodeToString(h.Sum(nil))[:12]
}

func (s *server) routes(static string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		reply(w, http.StatusOK, map[string]string{"build": s.build})
	})
	mux.HandleFunc("GET /api/scores", s.getScores)
	mux.HandleFunc("POST /api/scores", s.postScore)
	mux.HandleFunc("GET /api/oltean", func(w http.ResponseWriter, r *http.Request) {
		t := r.URL.Query().Get("t")
		if t == "" || len(t) > maxCommit {
			fail(w, http.StatusBadRequest, "put a commit message in t, 1,000 bytes at most, like ?t=am+reparat+bug-ul")
			return
		}
		w.Header().Set("Access-Control-Allow-Origin", "*")
		reply(w, http.StatusOK, map[string]string{"in": t, "out": toOltean(t)})
	})
	mux.HandleFunc("/mcp", s.mcp)
	s.registryRoutes(mux)
	s.chatRoutes(mux)
	s.nickRoutes(mux)
	s.roomRoutes(mux)
	s.submitRoutes(mux)
	s.reviewRoutes(mux)
	if static != "" {
		mux.Handle("/", devSite(static))
	}
	return mux
}

const maxCommit = 1000

func (s *server) getScores(w http.ResponseWriter, r *http.Request) {
	out := map[string][]score{}
	if g := r.URL.Query().Get("game"); g != "" {
		if maxScore[g] == 0 {
			fail(w, http.StatusNotFound, errGame.Error())
			return
		}
		out[g] = s.board.top(g, 10)
	} else {
		for g := range maxScore {
			out[g] = s.board.top(g, 5)
		}
	}
	reply(w, http.StatusOK, out)
}

func (s *server) postScore(w http.ResponseWriter, r *http.Request) {
	if !s.limit.allow(s.client(r), time.Now()) {
		fail(w, http.StatusTooManyRequests, "that's a lot of scores, try again in an hour")
		return
	}
	var in score
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 512))
	if err := dec.Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, `send {"game":"prazul","name":"ABC","score":12}`)
		return
	}
	was := s.board.top(in.Game, 1)
	rank, err := s.board.add(in)
	switch {
	case errors.Is(err, errGame), errors.Is(err, errName), errors.Is(err, errPick), errors.Is(err, errScore):
		fail(w, http.StatusBadRequest, err.Error())
		return
	case err != nil:
		log.Print(err)
		fail(w, http.StatusInternalServerError, "couldn't save the score")
		return
	}
	if rank == 1 && (len(was) == 0 || was[0].Name != in.Name || was[0].Score != in.Score) {
		s.chat.announce("jocuri", fmt.Sprintf("%s luă locul întâi la %s cu %d.", in.Name, s.content.games[in.Game], in.Score))
	}
	reply(w, http.StatusOK, map[string]any{"rank": rank, "top": s.board.top(in.Game, 10)})
}

// client is the address the limits go by. IPv6 counts by /64, since one house has a whole one.
func (s *server) client(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if v := r.Header.Get("X-Real-IP"); s.proxied && v != "" {
		host = v
	}
	a, err := netip.ParseAddr(host)
	if err != nil {
		return host
	}
	if a = a.Unmap(); a.Is6() {
		if p, err := a.Prefix(64); err == nil {
			return p.String()
		}
	}
	return a.String()
}

func reply(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v) // the client has gone if this fails
}

func fail(w http.ResponseWriter, status int, msg string) {
	reply(w, status, map[string]string{"error": msg})
}
