package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"os"
	"time"
)

// A journal is a small table kept in a file of JSON lines. Every change is a line and the last one
// for an id counts. On start the file is rewritten with only what's still true. Nicks and channels
// are both kept like this.
//
// It has no lock of its own. The chat's lock covers it.
type journal[T record] struct {
	what string // for the log
	f    *os.File
	size int64
	recs map[string]T // by id
}

type record interface {
	id() string
	check() error // says what's wrong with a line somebody edited
	gone() bool
	expired(now time.Time) bool
}

func openJournal[T record](what, path string, now time.Time) (*journal[T], error) {
	n := &journal[T]{what: what, recs: map[string]T{}}
	b, err := os.ReadFile(path)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, fmt.Errorf("read %s: %w", what, err)
	}
	lines, bad := 0, 0
	for r := bufio.NewReader(bytes.NewReader(b)); ; {
		line, err := r.ReadBytes('\n')
		if err == io.EOF {
			break // a line with no newline was cut short by a crash
		}
		n.size += int64(len(line))
		lines++
		var rec T
		err = json.Unmarshal(line, &rec)
		if err == nil {
			err = rec.check()
		}
		if err != nil {
			bad++
			log.Printf("%s: leaving line %d as it is, %v", what, lines, err)
			continue
		}
		if rec.gone() {
			delete(n.recs, rec.id())
		} else {
			n.recs[rec.id()] = rec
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
			return nil, fmt.Errorf("rewrite %s: %w", what, err)
		}
		if err := os.Rename(path+".tmp", path); err != nil {
			return nil, fmt.Errorf("rewrite %s: %w", what, err)
		}
		n.size = int64(out.Len())
	}
	if n.f, err = os.OpenFile(path, os.O_RDWR|os.O_CREATE, 0o600); err != nil {
		return nil, fmt.Errorf("open %s: %w", what, err)
	}
	if err := n.f.Truncate(n.size); err != nil {
		n.f.Close()
		return nil, fmt.Errorf("drop half line: %w", err)
	}
	return n, nil
}

// put writes a line and only then changes what's in memory. A write that fails is undone, so the
// next one starts on a fresh line.
func (n *journal[T]) put(rec T) error {
	line, err := json.Marshal(rec)
	if err != nil {
		return err
	}
	line = append(line, '\n')
	if _, err = n.f.WriteAt(line, n.size); err == nil {
		err = n.f.Sync()
	}
	if err != nil {
		return errors.Join(fmt.Errorf("save %s: %w", n.what, err), n.f.Truncate(n.size))
	}
	n.size += int64(len(line))
	if rec.gone() {
		delete(n.recs, rec.id())
	} else {
		n.recs[rec.id()] = rec
	}
	return nil
}

func (n *journal[T]) expire(now time.Time) {
	for k, rec := range n.recs {
		if rec.expired(now) {
			delete(n.recs, k)
		}
	}
}

// longAgo says whether a date in one of these files is further back than most.
func longAgo(date string, now time.Time, most time.Duration) bool {
	d, err := time.Parse(time.DateOnly, date)
	return err == nil && now.Sub(d) > most
}
