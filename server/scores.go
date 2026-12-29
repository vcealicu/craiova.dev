package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
)

// The leaderboard is an append-only file and a short table in memory for each game. Only a score
// that makes the table is written, so the file grows with good scores and not with traffic.

const keepScores = 50

// More than a person could get, with room to spare, because refusing a real score is worse than keeping a silly one.
var maxScore = map[string]int{"colinde": 20000, "secole": 10000, "suveica": 30000, "tiramisu": 5000, "ortodox": 10000, "toni": 20000, "garda": 50000, "ana": 20000, "pilot": 10000, "polo": 20000, "gropi": 20000, "bugs": 5000, "cobilita": 5000, "perechi": 5000, "prazul": 370, "podul": 20000, "tramvaiul": 5000, "facui": 3000, "monolitul": 20000, "harvest": 5000, "blocul": 1000, "pisica": 1000}

type score struct {
	Game  string `json:"game"`
	Name  string `json:"name"`
	Score int    `json:"score"`
	At    string `json:"at"`
}

type board struct {
	mu     sync.Mutex
	f      *os.File
	tables map[string][]score
}

var (
	reName   = regexp.MustCompile(`^[A-Z0-9]{3}$`)
	badNames = strings.Fields("KKK NZI SS1 PLM PLA PIZ PZD MUE MUI CUR FUT CAC FUK FUC FAG SEX CUM TIT ASS DIK COC NIG")

	errGame  = errors.New("no such game")
	errName  = errors.New("the name is three letters or digits")
	errPick  = errors.New("pick another three letters")
	errScore = errors.New("that score can't be right")
)

func openBoard(path string) (*board, error) {
	f, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE, 0o600)
	if err != nil {
		return nil, fmt.Errorf("open scores: %w", err)
	}
	b := &board{f: f, tables: map[string][]score{}}
	r := bufio.NewReader(f)
	var good int64
	for {
		line, err := r.ReadBytes('\n')
		if err == io.EOF {
			break // a line with no newline was cut short by a crash
		}
		if err != nil {
			f.Close()
			return nil, fmt.Errorf("read scores: %w", err)
		}
		good += int64(len(line))
		var s score
		if json.Unmarshal(bytes.TrimSpace(line), &s) != nil || s.valid() != nil {
			log.Printf("scores: skipping a bad line ending at byte %d", good)
			continue
		}
		b.place(s)
	}
	if err := f.Truncate(good); err != nil {
		f.Close()
		return nil, fmt.Errorf("drop half line: %w", err)
	}
	if _, err := f.Seek(good, io.SeekStart); err != nil {
		f.Close()
		return nil, fmt.Errorf("seek scores: %w", err)
	}
	return b, nil
}

func (s score) valid() error {
	most, ok := maxScore[s.Game]
	switch {
	case !ok:
		return errGame
	case !reName.MatchString(s.Name):
		return errName
	case slices.Contains(badNames, s.Name):
		return errPick
	case s.Score <= 0 || s.Score > most:
		return errScore
	}
	return nil
}

// place puts s in its table and returns its rank from 1, or 0 when it didn't make it.
func (b *board) place(s score) int {
	t := b.tables[s.Game]
	i, _ := slices.BinarySearchFunc(t, s, func(have, want score) int {
		if have.Score >= want.Score { // first to a score keeps the place
			return -1
		}
		return 1
	})
	if i >= keepScores {
		return 0
	}
	t = slices.Insert(t, i, s)
	b.tables[s.Game] = t[:min(len(t), keepScores)]
	return i + 1
}

func (b *board) add(s score) (int, error) {
	if err := s.valid(); err != nil {
		return 0, err
	}
	s.At = time.Now().UTC().Format(time.DateOnly)
	line, err := json.Marshal(s)
	if err != nil {
		return 0, err
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	t := b.tables[s.Game]
	// The page sends again when it didn't get an answer, and the first one may have been saved.
	if i := slices.IndexFunc(t, func(o score) bool { return o.Name == s.Name && o.Score == s.Score && o.At == s.At }); i >= 0 {
		return i + 1, nil
	}
	if len(t) == keepScores && t[len(t)-1].Score >= s.Score {
		return 0, nil
	}
	if _, err := b.f.Write(append(line, '\n')); err != nil {
		return 0, fmt.Errorf("append score: %w", err)
	}
	if err := b.f.Sync(); err != nil {
		return 0, fmt.Errorf("sync scores: %w", err)
	}
	return b.place(s), nil
}

func (b *board) top(game string, n int) []score {
	b.mu.Lock()
	defer b.mu.Unlock()
	t := b.tables[game]
	return append([]score{}, t[:min(n, len(t))]...) // never null in the JSON
}

func (b *board) close() error {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.f.Close()
}

// limiter allows n things per window for each key, and forgets everyone when the window turns.
type limiter struct {
	mu     sync.Mutex
	n      int
	all    int // for everyone together, so many addresses can't do what one can't
	window time.Duration
	start  time.Time
	seen   map[string]int
	total  int
}

const maxKeys = 20000

func newLimiter(n, all int, window time.Duration) *limiter {
	return &limiter{n: n, all: all, window: window, seen: map[string]int{}}
}

func (l *limiter) allow(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now.Sub(l.start) >= l.window {
		l.start, l.total = now, 0
		clear(l.seen)
	}
	if l.total >= l.all || l.seen[key] >= l.n || len(l.seen) >= maxKeys {
		return false
	}
	l.seen[key]++
	l.total++
	return true
}
