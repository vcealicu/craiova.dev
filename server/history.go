package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
)

// What was said, one file for each channel in chat/ in the data folder, so a deploy doesn't empty
// the room. A file has the last messages and no more. Who came and went isn't in it. What's taken
// down in the chat, by /clear, a ban or closing the channel, is taken out of the file as well.
//
// The chat's lock covers all of this.

const (
	chatHistory = 1000      // messages kept in each channel
	chatBytes   = 256 << 10 // and this much text. A thousand ordinary messages are about 60 KB
	chatFolder  = "chat"    // in the data folder
	chatSlack   = 100       // lines past the limit before the file is written again
)

// remembered are the events worth showing to somebody who comes later.
var remembered = map[string]bool{"msg": true, "me": true, "topic": true, "kick": true, "ban": true, "clear": true}

type history struct {
	path  string
	past  []chatEvent
	bytes int
	lines int  // in the file
	stale bool // the file has something it shouldn't, or a write failed, so write all of it next time
}

func weight(e chatEvent) int { return len(e.Nick) + len(e.Text) }

func historyPath(data, name string) string { return filepath.Join(data, chatFolder, name+".jsonl") }

// readHistory brings back a channel. A line it can't read is skipped, since one bad message is no
// reason to lose the rest or to keep the chat closed.
func readHistory(data, name string) (*history, error) {
	h := &history{path: historyPath(data, name)}
	b, err := os.ReadFile(h.path)
	if errors.Is(err, fs.ErrNotExist) {
		return h, nil
	} else if err != nil {
		return nil, fmt.Errorf("read #%s: %w", name, err)
	}
	h.stale = len(b) > 0 && b[len(b)-1] != '\n' // cut short by a crash
	for _, l := range bytes.Split(b, []byte{'\n'}) {
		if len(l) == 0 {
			continue
		}
		h.lines++
		var e chatEvent
		if err := json.Unmarshal(l, &e); err != nil || !remembered[e.Kind] || e.ID <= 0 || e.ID > 1<<53 { // JavaScript can't count further
			log.Printf("chat: skipping line %d of #%s", h.lines, name)
			continue
		}
		h.push(chatEvent{ID: e.ID, At: e.At, Kind: e.Kind, Chan: name, Nick: e.Nick, Text: e.Text})
	}
	return h, nil
}

// push adds an event and lets go of the oldest ones.
func (h *history) push(e chatEvent) {
	h.past = append(h.past, e)
	h.bytes += weight(e)
	drop := max(0, len(h.past)-chatHistory)
	for i := range h.past {
		if i >= drop && h.bytes <= chatBytes {
			drop = i
			break
		}
		h.bytes -= weight(h.past[i])
	}
	if drop > 0 {
		clear(h.past[:drop]) // so their text can go
		h.past = h.past[drop:]
	}
}

// add remembers an event and writes it down. If the disk says no, the chat goes on without it.
func (h *history) add(e chatEvent) {
	if !remembered[e.Kind] {
		return
	}
	h.push(e)
	if h.stale || h.lines >= chatHistory+chatSlack {
		h.write()
		return
	}
	if err := h.appendLine(e); err != nil {
		h.stale = true // there may be half a line at the end now
		log.Print("chat: ", err)
	}
}

func line(e chatEvent) ([]byte, error) {
	e.Chan = "" // the file's name says it
	b, err := json.Marshal(e)
	return append(b, '\n'), err
}

// appendLine opens the file each time. There can be 300 channels, and most of them are quiet.
func (h *history) appendLine(e chatEvent) error {
	b, err := line(e)
	if err != nil {
		return err
	}
	f, err := os.OpenFile(h.path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if err := errors.Join(err, f.Close()); err != nil {
		return err
	}
	h.lines++
	return nil
}

// write puts what's remembered in the file and nothing else. The old file is there until the new one is whole.
func (h *history) write() {
	h.stale = true
	var out bytes.Buffer
	for _, e := range h.past {
		b, err := line(e)
		if err != nil {
			log.Print("chat: ", err)
			return
		}
		out.Write(b)
	}
	err := os.WriteFile(h.path+".tmp", out.Bytes(), 0o600)
	if err == nil {
		err = os.Rename(h.path+".tmp", h.path)
	}
	if err != nil {
		log.Print("chat: ", err)
		return
	}
	h.lines, h.stale = len(h.past), false
}

// forget takes down what somebody said, here and in the file.
func (h *history) forget(nick string) {
	was := len(h.past)
	h.past = slices.DeleteFunc(h.past, func(e chatEvent) bool { return strings.EqualFold(e.Nick, nick) })
	if len(h.past) == was {
		return
	}
	h.bytes = 0
	for _, e := range h.past {
		h.bytes += weight(e)
	}
	h.write()
}

// wipe forgets everything and removes the file.
func (h *history) wipe() {
	h.past, h.bytes, h.lines, h.stale = nil, 0, 0, false
	if err := os.Remove(h.path); err != nil && !errors.Is(err, fs.ErrNotExist) {
		h.stale = true
		log.Print("chat: ", err)
	}
}

// after is what somebody hasn't seen, when they say the last number they have.
func (h *history) after(id int64) []chatEvent {
	i, _ := slices.BinarySearchFunc(h.past, id+1, func(e chatEvent, id int64) int { return int(e.ID - id) })
	return h.past[i:]
}

// openHistory reads every channel's messages. A file whose channel is gone goes too, but only when
// it's as old as an unused channel gets, because the channel's own line may just need repairing.
func (c *chat) openHistory() error {
	dir := filepath.Join(c.data, chatFolder)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	for n, r := range c.open {
		h, err := readHistory(c.data, n)
		if err != nil {
			return err
		}
		r.history = h
		if len(h.past) > 0 {
			c.next = max(c.next, h.past[len(h.past)-1].ID) // in case the clock went back
		}
	}
	files, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, f := range files {
		name, ok := strings.CutSuffix(f.Name(), ".jsonl")
		if info, err := f.Info(); !ok || c.open[name] != nil || err != nil || c.now().Sub(info.ModTime()) < roomExpiry {
			continue
		}
		if err := os.Remove(filepath.Join(dir, f.Name())); err != nil {
			log.Print("chat: ", err)
		}
	}
	return nil
}

// haves reads the last number a page has in each channel, like craiova:1766800000000001,dev:1766800000000009.
func haves(s string) map[string]int64 {
	out := map[string]int64{}
	for _, p := range strings.Split(s, ",") {
		name, id, _ := strings.Cut(p, ":")
		if n, err := strconv.ParseInt(id, 10, 64); err == nil && n > 0 && len(out) < roomsIn {
			out[name] = n
		}
	}
	return out
}
