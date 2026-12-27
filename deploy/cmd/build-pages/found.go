package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"strings"
	"time"
	"unicode/utf8"
)

// How the site gets found: what agents look for under /.well-known, and what search engines want in
// the head of a page and in the sitemap.

// agentSkills is the index an agent can install from, https://github.com/cloudflare/agent-skills-discovery-rfc
func agentSkills(s *site) string {
	type skill struct {
		Name        string `json:"name"`
		Type        string `json:"type"`
		Description string `json:"description"`
		URL         string `json:"url"`
		Digest      string `json:"digest"`
	}
	list := []skill{}
	for _, d := range s.Skills {
		sum := sha256.Sum256([]byte(d.Raw))
		list = append(list, skill{d.Slug, "skill-md", d.Description, "/skills/" + d.Slug + "/SKILL.md", "sha256:" + hex.EncodeToString(sum[:])})
	}
	b, _ := json.MarshalIndent(map[string]any{"$schema": "https://schemas.agentskills.io/discovery/0.2.0/schema.json", "skills": list}, "", "  ")
	return string(b) + "\n"
}

// aiCatalog says where the MCP server's card is. The card itself comes from craiovad.
func aiCatalog() string {
	b, _ := json.MarshalIndent(map[string]any{"specVersion": "1.0", "entries": []any{map[string]string{
		"identifier": "urn:air:craiova.dev:mcp:craiova", "type": "application/mcp-server-card+json", "url": siteURL + "/mcp/server-card"}}}, "", "  ")
	return string(b) + "\n"
}

// TitleTag is what a browser tab and a search result show. Head has more words in it than the
// heading on the page, where there's a picture beside it to help.
func (p page) TitleTag() string {
	t := p.Title
	if p.Head != "" {
		t = p.Head
	}
	if p.Path == "/" {
		return t
	}
	return t + " | craiova.dev"
}

const longestMeta = 160 // about where a search result cuts it

// Meta is the description, cut at the end of a sentence or a word if it's too long.
func (p page) Meta() string {
	if utf8.RuneCountInString(p.Description) <= longestMeta {
		return p.Description
	}
	short := string([]rune(p.Description)[:longestMeta-1])
	if i := strings.LastIndex(short, ". "); i > longestMeta/2 {
		return short[:i+1]
	}
	return strings.TrimRight(short[:strings.LastIndex(short, " ")], ",;") + "…"
}

// Search engines only believe a sitemap's dates if a date moves when the text does. So the last
// text of every page is kept as a hash in deploy/site/dates.json, and a page gets a new date when
// its Markdown copy comes out different.
type dated struct {
	Hash string `json:"hash"`
	Date string `json:"date"`
}

type dates struct {
	was, now map[string]dated
	today    string
}

func readDates(path string) (*dates, error) {
	d := &dates{was: map[string]dated{}, now: map[string]dated{}, today: time.Now().UTC().Format(time.DateOnly)}
	b, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return d, nil
	} else if err != nil {
		return nil, err
	}
	return d, json.Unmarshal(b, &d.was)
}

func (d *dates) of(path, text string) string {
	sum := sha256.Sum256([]byte(text))
	next := dated{hex.EncodeToString(sum[:6]), d.today}
	if old := d.was[path]; old.Hash == next.Hash {
		next = old
	}
	d.now[path] = next
	return next.Date
}

func (d *dates) json() string {
	b, _ := json.MarshalIndent(d.now, "", " ")
	return string(b) + "\n"
}
