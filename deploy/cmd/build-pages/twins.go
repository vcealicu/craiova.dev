package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// The Markdown twins, llms.txt, the sitemap and what curl gets. All from the same data as the HTML.

func twinHome(p page) string {
	var b strings.Builder
	b.WriteString("# craiova.dev\n\n" + p.L(
		"Who builds software in Craiova, Romania, where to learn and where to meet, plus games, skills for AI agents and cookbooks. Open source, MIT, at "+repoURL+".",
		"Cine face software în Craiova, unde înveți și unde te întâlnești cu alții, plus jocuri, skill-uri pentru agenți AI și rețete. Open source, MIT, la "+repoURL+".") + "\n\n")
	b.WriteString("## " + p.L("Directory", "Director") + "\n\n" + fmt.Sprintf(p.L("%d places, companies, teams and events. ", "%d locuri, firme, echipe și evenimente. "), len(p.Dir.Entries)) +
		siteURL + p.U("/directory") + ".md, " + p.L("or as JSON at ", "sau JSON la ") + siteURL + "/directory.json\n\n")
	b.WriteString("## " + p.L("How Craiova got here", "Cum ajunse Craiova aici") + "\n\n")
	for _, e := range p.Dir.History {
		fmt.Fprintf(&b, "- %d. %s [%s](%s)\n", e.Year, p.L(e.EN, e.RO), p.L("source", "sursa"), e.Source)
	}
	b.WriteString("\n## " + p.L("Games", "Jocuri") + "\n\n" + gameList(p) + "\n")
	b.WriteString(section(p, 2, p.L("Skills", "Skill-uri"), "skills", p.Skills))
	b.WriteString(section(p, 2, p.L("Cookbooks", "Rețete"), "cookbooks", p.Cookbooks))
	return strings.TrimRight(b.String(), "\n") + "\n"
}

func section(p page, level int, title, kind string, docs []doc) string {
	var b strings.Builder
	b.WriteString(strings.Repeat("#", level) + " " + title + "\n\n")
	for _, d := range docs {
		fmt.Fprintf(&b, "- [%s](%s/%s/%s.md): %s\n", d.Title, siteURL, kind, d.Slug, d.Description)
	}
	return b.String() + "\n"
}

func twinSkills(p page) string {
	return section(p, 1, p.L("Skills", "Skill-uri"), "skills", p.Skills) + p.L("Install one", "Instalează unul") + "\n\n```sh\n" + install("NAME") + "\n```\n"
}

func install(name string) string {
	return "curl -fsSL --create-dirs -o ~/.claude/skills/" + name + "/SKILL.md " + siteURL + "/skills/" + name + "/SKILL.md"
}

func (p page) Install() string { return install(p.Doc.Slug) }

func twinCookbooks(p page) string {
	return section(p, 1, p.L("Cookbooks", "Rețete"), "cookbooks", p.Cookbooks)
}

func twinDirectory(p page) string {
	var b strings.Builder
	b.WriteString("# " + p.Title + "\n\n" + p.L("Updated ", "Actualizat ") + p.Dir.Updated + ". JSON: " + siteURL + "/directory.json\n\n")
	for _, k := range p.Dir.Kinds {
		b.WriteString("## " + p.L(k.EN, k.RO) + "\n\n")
		for _, e := range p.Of(k.ID) {
			fmt.Fprintf(&b, "- [%s](%s)", p.Name(e), e.URL)
			if w := p.WhereIs(e); w != "" {
				b.WriteString(", " + w)
			}
			b.WriteString(". " + p.L(e.EN, e.RO))
			fmt.Fprintf(&b, " [%s, %s](%s)\n", p.L("source", "sursa"), e.Checked, e.Source)
		}
		b.WriteString("\n")
	}
	b.WriteString("## " + p.L("Missing", "Lipsesc") + "\n\n")
	for _, g := range p.Dir.Gaps {
		b.WriteString("- " + p.L(g.EN, g.RO) + "\n")
	}
	b.WriteString("\n" + p.L("To add something, edit directory/directory.json in ", "Ca să adaugi ceva, modifică directory/directory.json în ") + repoURL + "\n")
	return b.String()
}

func twinContribute(p page) string {
	return "# " + p.Title + "\n\n" + p.L(
		"Anyone can send in a place, a company, an event, a project, an idea, a correction, a skill or a cookbook, with an agent or without. A person reads every one before it goes on the site.",
		"Oricine poate trimite un loc, o firmă, un eveniment, un proiect, o idee, o corectură, un skill sau o rețetă, cu agent sau fără. Un om citește tot înainte să apară pe site.") + `

## With an agent

The steps are in ` + siteURL + `/skills/contribute-to-craiova/SKILL.md. Over MCP it's the submit_work tool at ` + siteURL + `/mcp.

## The API

POST ` + siteURL + `/api/submit with JSON. Add "dry_run": true to check it without sending.

| Field | For | What |
| --- | --- | --- |
| type | all | entry, note, skill or cookbook |
| by | all | Name or GitHub handle for the credit. Optional |
| slug | skill, cookbook | Lower case words with hyphens |
| title | cookbook | 5 to 80 characters |
| description | skill, cookbook | One line, 40 to 400 characters. For a skill, when to use it |
| needs | cookbook | What the reader has to have. Optional |
| body | skill, cookbook | Markdown without front matter, 400 characters to about 90 KB |
| name | entry | What it's called |
| url | entry | Its page. Optional if there's an address |
| kind | entry | learn, meet, work, place, compute or made |
| where | entry | Street address. Optional if there's a url |
| en, ro | entry | What it is, in English and in Romanian. One is enough |
| source | entry | A page that shows it's true. Optional, the url is used if it's missing |
| body | note | An idea or a correction, 10 to 2,000 characters |
| about | note | The id of the entry it corrects. Optional |

A refusal lists everything to fix. An accepted one answers with an id, and GET ` + siteURL + `/api/submit/ID says whether it's pending, accepted or declined. An accepted entry is in the directory at once, and at ` + siteURL + `/api/added until it's in directory.json. Twenty a day from one address.

## Your own projects

Make a showcase at https://www.anchorterminal.com/showcase/, which is free, and publish it. Then send its link as an entry with kind made, using the same link for url and source. Any other public page about the project works too. Anchor Terminal is made by the person who keeps this site.

## With a pull request

` + repoURL + `. AGENTS.md there says where things go and which tests have to pass.
`
}

func gameList(p page) string {
	var b strings.Builder
	for _, g := range p.Games {
		fmt.Fprintf(&b, "- [%s](%s%s/%s): %s\n", p.L(g.EN, g.RO), siteURL, p.U("/games"), g.ID, p.L(g.BlurbEN, g.BlurbRO))
	}
	return b.String()
}

func twinGames(p page) string { return "# Sala de net\n\n" + gameList(p) }

func llms(s *site) string {
	p := page{site: s, Lang: "en"}
	return `# craiova.dev

> The developer and AI directory for Craiova, Romania: who builds software here, where to learn and where to meet. Also games, a chat, and skills and cookbooks anyone can add to. Free, MIT, no sign-in.

Every page has a Markdown twin at the same address with .md on the end, and answers with it when asked for text/markdown.

## Craiova

- [Directory](` + siteURL + `/directory.md): companies, courses, robotics teams, events, desks and compute in Craiova, with a source and a checked date each
- [Directory as JSON](` + siteURL + `/directory.json): the same, for programs
- [MCP server](` + siteURL + `/mcp): Streamable HTTP, no sign-in. Search the directory, read a skill or cookbook, submit work, turn a commit message into Oltenian
- [Contribute](` + siteURL + `/contribute.md): send in a skill, a cookbook or a directory entry, over the API or MCP. A person reviews it
- [Commit converter](` + siteURL + `/api/oltean?t=am%20reparat%20bug-ul): GET with the text in t, JSON back

` + section(p, 2, "Skills", "skills", s.Skills) + section(p, 2, "Cookbooks", "cookbooks", s.Cookbooks) + `## For people

- [Games](` + siteURL + `/games): eighteen of them
- [Chat](` + siteURL + `/chat): the town's chat room, with channels anyone can make
- [The loom](` + siteURL + `/loom): a carpet from any words
- [Repository](` + repoURL + `): add an entry with a pull request
`
}

func index(s *site) string {
	pick := func(docs []doc) []map[string]string {
		var out []map[string]string
		for _, d := range docs {
			out = append(out, map[string]string{"slug": d.Slug, "title": d.Title, "description": d.Description})
		}
		return out
	}
	b, _ := json.MarshalIndent(map[string]any{"skills": pick(s.Skills), "cookbooks": pick(s.Cookbooks), "games": s.Games}, "", "  ")
	return string(b) + "\n"
}

func sitemap(s *site, pages []page) string {
	var b strings.Builder
	b.WriteString("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">\n")
	for _, p := range pages {
		b.WriteString("  <url>\n    <loc>" + p.Self() + "</loc>\n")
		if p.Doc != nil && p.Doc.Updated != "" {
			b.WriteString("    <lastmod>" + p.Doc.Updated + "</lastmod>\n")
		} else if p.Path == "/directory" {
			b.WriteString("    <lastmod>" + s.Dir.Updated + "</lastmod>\n")
		}
		if !p.OnlyEN {
			b.WriteString("    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"" + siteURL + p.EN() + "\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"ro\" href=\"" + siteURL + p.ROPath() + "\"/>\n")
		}
		b.WriteString("    <image:image><image:loc>" + p.OG() + "</image:loc></image:image>\n  </url>\n")
	}
	return b.String() + "</urlset>\n"
}

// terminal is what `curl craiova.dev` prints: a carpet drawn by tools/art.mjs, then a menu.
func terminal(s *site, root string) string {
	art, err := os.ReadFile(filepath.Join(root, "tools", "carpet.ans"))
	if err != nil {
		art = nil
	}
	const y, g, w, d, r = "\x1b[1;33m", "\x1b[32m", "\x1b[1;37m", "\x1b[2m", "\x1b[0m"
	var b strings.Builder
	b.Write(art)
	b.WriteString("\n  " + y + "craiova.dev" + r + "  who builds software in Craiova, and what they know\n")
	list := func(title, kind string, docs []doc) {
		b.WriteString("\n  " + w + title + r + "\n")
		for _, d := range docs {
			fmt.Fprintf(&b, "    %s%-24s%s %s\n", g, d.Slug, r, short(d))
		}
		b.WriteString("    " + d + "curl " + siteURL + "/" + kind + "/NAME.md" + r + "\n")
	}
	fmt.Fprintf(&b, "\n  %sDirectory%s, %d entries\n    %scurl %s/directory.md%s\n", w, r, len(s.Dir.Entries), d, siteURL, r)
	if e := (page{site: s}).Pick(); e != nil {
		fmt.Fprintf(&b, "\n  %sBest place to code%s is %s, %s\n", w, r, e.Name, e.Where)
	}
	list("Skills", "skills", s.Skills)
	list("Cookbooks", "cookbooks", s.Cookbooks)
	fmt.Fprintf(&b, "\n  %sGames%s and the chat need a browser, but this doesn't\n    %scurl '%s/api/oltean?t=am+reparat+bug-ul'%s\n\n", w, r, d, siteURL, r)
	return b.String()
}

func short(d doc) string {
	if d.Title != d.Slug {
		return d.Title
	}
	s := strings.TrimPrefix(d.Description, "Use when ")
	if i := strings.IndexAny(s, ".,"); i > 0 {
		s = s[:i]
	}
	return s
}
