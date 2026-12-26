---
title: A file before a database
description: An append-only log you can grep, back up with cp and replay after a crash. Good for a surprising number of sites.
needs: Go 1.22 or later
updated: 2026-12-26
---

Postgres and Redis are good at what they do. A guestbook, a leaderboard or a form with 40 entries a day doesn't need either. One process that appends JSON lines to a file and keeps the totals in memory is less to run, and the backup is `cp`. The leaderboard for the games here works this way, and so do the registered nicks in the chat.

## The rules

1. One process writes the file. If you need two, you need a database.
2. Append, never edit. A correction is a new line.
3. A crash can cut the last line in half. Expect it, drop it and carry on.
4. Anything in memory can be rebuilt from the file.

## The log

```go
// file: main.go
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os"
	"sync"
)

type Entry struct {
	Name  string `json:"name"`
	Score int    `json:"score"`
}

type Log struct {
	mu sync.Mutex
	f  *os.File
}

// Open replays every whole line through apply and leaves the file ready to append to.
func Open(path string, apply func(Entry)) (*Log, error) {
	f, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE, 0o600)
	if err != nil {
		return nil, fmt.Errorf("open log: %w", err)
	}
	r := bufio.NewReader(f)
	var good int64 // where the last whole line ended
	for {
		line, err := r.ReadBytes('\n')
		if err == io.EOF {
			break // whatever is in line has no newline, so it was cut short
		}
		if err != nil {
			f.Close()
			return nil, fmt.Errorf("read log: %w", err)
		}
		good += int64(len(line))
		var e Entry
		if json.Unmarshal(bytes.TrimSpace(line), &e) != nil {
			log.Printf("skipping a bad line ending at byte %d", good)
			continue
		}
		apply(e)
	}
	if err := f.Truncate(good); err != nil {
		f.Close()
		return nil, fmt.Errorf("drop half line: %w", err)
	}
	if _, err := f.Seek(good, io.SeekStart); err != nil {
		f.Close()
		return nil, fmt.Errorf("seek log: %w", err)
	}
	return &Log{f: f}, nil
}

func (l *Log) Append(e Entry) error {
	b, err := json.Marshal(e)
	if err != nil {
		return err
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if _, err := l.f.Write(append(b, '\n')); err != nil {
		return fmt.Errorf("append: %w", err)
	}
	return l.f.Sync() // on disk before we tell anyone it's saved
}

func main() {
	total := 0
	l, err := Open("scores.jsonl", func(e Entry) { total += e.Score })
	if err != nil {
		log.Fatal(err)
	}
	if err := l.Append(Entry{Name: "ANA", Score: 42}); err != nil {
		log.Fatal(err)
	}
	fmt.Println("before this one:", total)
}
```

## When startup gets slow

On [one site that does this](https://github.com/vcealicu/layer8report), replaying 100,000 entries took 663 ms. Writing the totals to a checkpoint file every few minutes, with the position in the log they cover, brought it to 12 ms. Write the checkpoint to a temporary name, sync it and rename it over the old one. If it's missing or damaged, replay everything. Wait until startup annoys you before adding it.

## Questions you can answer without a query planner

```sh
wc -l scores.jsonl
grep '"ANA"' scores.jsonl | tail
jq -s 'group_by(.name) | map({name: .[0].name, best: (map(.score) | max)})' scores.jsonl
```

## When to stop

The day you want a join, a second writer or a question you didn't plan for, import the file into Postgres with one `COPY` and move on. The log is still a good record of what happened, so keep it.
