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

func entries(p page, list []entry) string {
	var b strings.Builder
	for _, e := range list {
		fmt.Fprintf(&b, "- [%s](%s)", p.Name(e), e.URL)
		if w := p.WhereIs(e); w != "" {
			b.WriteString(", " + w)
		}
		b.WriteString(". " + p.L(e.EN, e.RO))
		fmt.Fprintf(&b, " [%s, %s](%s)\n", p.L("source", "sursa"), e.Checked, e.Source)
	}
	return b.String()
}

func twinKind(p page) string {
	return "# " + p.Title + "\n\n" + p.Lead + "\n\n" + entries(p, p.Listed) + "\n" +
		p.L("The rest of the directory is at ", "Restul directorului e la ") + siteURL + p.U("/directory") + ".md, " +
		p.L("and to add something see ", "iar ca să adaugi ceva vezi ") + siteURL + p.U("/contribute") + ".md\n"
}

func twinGame(p page) string {
	g := p.Game
	return "# " + p.Title + "\n\n" + p.L(g.BlurbEN, g.BlurbRO) + "\n\n## " + p.L("How to play", "Cum se joacă") + "\n\n" + p.L(g.HowEN, g.HowRO) + "\n\n" +
		p.L("It runs in a browser at ", "Merge în browser, la ") + p.Self() + p.L(", on a phone or a computer, free and without an account. The score is counted in ", ", pe telefon sau pe calculator, gratis și fără cont. Scorul se numără în ") + p.L(g.UnitEN, g.UnitRO) +
		p.L(". The ten best are at ", ". Primele zece scoruri sunt la ") + siteURL + "/api/scores?game=" + g.ID + "\n"
}

func twinChat(p page) string {
	return "# " + p.Title + "\n\n" + p.L(
		`The town's chat room, in the style of an IRC client from 1999. It's at `+p.Self()+` and needs a browser and a nick, with no account. There's no API for agents, because it's for people.

- #craiova is for everyone, #dev is for code and AI, and #jocuri is where high scores are announced.
- Anyone can make up to three channels of their own, open or by invite link. One that nobody visits for 90 days is removed.
- Typing /register ties a nick to a key made in the browser. There's no password and no email.
- The last 1,000 messages of each channel are kept in a file on the server, and older ones are deleted. Wiping or closing a channel deletes its messages, and a ban deletes what that person wrote. A report goes to the operators with the last 20 lines.
- No addresses, phone numbers or real ages. Insults, hate and spam get a ban.
`,
		`Chatul orașului, în stilul unui client de IRC din 1999. E la `+p.Self()+` și îți trebuie un browser și un nick, fără cont. Nu are API pentru agenți, că e pentru oameni.

- #craiova e pentru toată lumea, #dev e pentru cod și AI, iar pe #jocuri se anunță recordurile.
- Oricine poate face până la trei canale, deschise sau cu link de invitație. Unul pe care nu intră nimeni 90 de zile dispare.
- Cu /register nick-ul se leagă de o cheie făcută în browser. Fără parolă și fără email.
- Ultimele 1.000 de mesaje de pe fiecare canal se păstrează într-un fișier pe server, iar cele mai vechi se șterg. Când un canal e golit sau închis se șterg și mesajele lui, iar după un ban se șterge ce-a scris omul acela. Un raport ajunge la operatori cu ultimele 20 de rânduri.
- Fără adrese, telefoane sau vârste reale. Insultele, ura și spamul se lasă cu ban.
`)
}

func twinLoom(p page) string {
	return "# " + p.Title + "\n\n" + p.L(
		`Type a name or any words at `+p.Self()+` and get an Oltenian carpet as a PNG. The same words always give the same carpet. It's worked out in the browser, so nothing typed there is sent anywhere. The generator is `+repoURL+`/blob/main/public/js/kilim.js

In Oltenia the real ones were woven on an upright loom, in wool dyed with plants until about 1900, with birds, flowers and people in the field. UNESCO lists the craft for Romania and Moldova. The Museum of Oltenia has over 200 of them, and its ethnography section is in Casa Băniei. [Source](https://www.digi24.ro/regional/digi24-craiova/peste-100-de-covoare-oltenesti-propuse-pentru-patrimoniul-cultural-mondial-299943)
`,
		`Scrii un nume sau orice cuvinte la `+p.Self()+` și primești o scoarță oltenească, ca PNG. Aceleași cuvinte dau mereu aceeași scoarță. Se calculează în browser, deci nu se trimite nimic nicăieri. Generatorul e `+repoURL+`/blob/main/public/js/kilim.js

În Oltenia cele adevărate se țeseau la război vertical, din lână vopsită cu plante până prin 1900, cu păsări, flori și oameni în câmp. Meșteșugul e pe lista UNESCO, pentru România și Moldova. Muzeul Olteniei are peste 200 de scoarțe, iar secția de etnografie e la Casa Băniei. [Sursa](https://www.digi24.ro/regional/digi24-craiova/peste-100-de-covoare-oltenesti-propuse-pentru-patrimoniul-cultural-mondial-299943)
`)
}

func twinOltean(p page) string {
	return "# " + p.Title + "\n\n" + p.L(
		"In Oltenia the perfectul simplu is the past tense for something done today, so it fits a commit message. \"am reparat bug-ul\" becomes \"reparai bug-ul\".",
		"În Oltenia perfectul simplu e timpul pentru ce-ai făcut azi, deci se potrivește la un commit. „am reparat bug-ul” devine „reparai bug-ul”.") + `

## ` + p.L("Convert one", "Convertește unul") + `

` + "```sh\ncurl '" + siteURL + "/api/oltean?t=am+reparat+bug-ul'\n```\n\n" +
		p.L("The answer is JSON with in and out, and t takes 1,000 bytes. Over MCP it's the to_oltean tool at ", "Răspunsul e JSON, cu in și out, iar t ia 1.000 de bytes. Prin MCP e unealta to_oltean de la ") + siteURL + `/mcp

## ` + p.L("The Git hook", "Hook-ul de Git") + `

` + "```sh\ncurl -fsSL -o .git/hooks/prepare-commit-msg " + siteURL + "/hooks/prepare-commit-msg && chmod +x .git/hooks/prepare-commit-msg\n```\n\n" +
		p.L("It's under 90 lines of Perl and runs on your machine without calling this site.", "Sunt sub 90 de linii de Perl și rulează la tine, fără să cheme site-ul ăsta.") + `

## ` + p.L("The endings", "Terminațiile") + `

| | a repara | a citi | a face | a șterge |
| --- | --- | --- | --- | --- |
| eu | reparai | citii | făcui | ștersei |
| tu | reparași | citiși | făcuși | șterseși |
| el, ea | repară | citi | făcu | șterse |
| noi | repararăm | citirăm | făcurăm | șterserăm |
| voi | repararăți | citirăți | făcurăți | șterserăți |
| ei, ele | reparară | citiră | făcură | șterseră |

` + p.L("It goes by endings and a short list of exceptions, so it gets a word wrong now and then.", "Merge după terminații și o listă scurtă de excepții, deci din când în când greșește un cuvânt.") + "\n"
}

func twinDirectory(p page) string {
	var b strings.Builder
	b.WriteString("# " + p.Title + "\n\n" + p.L("Updated ", "Actualizat ") + p.Dir.Updated + ". JSON: " + siteURL + "/directory.json\n\n")
	for _, k := range p.Dir.Kinds {
		b.WriteString("## " + p.L(k.EN, k.RO) + "\n\n" + entries(p, p.Of(k.ID)) + "\n")
	}
	b.WriteString("## " + p.L("Missing", "Lipsesc") + "\n\n")
	for _, g := range p.Dir.Gaps {
		b.WriteString("- " + p.L(g.EN, g.RO) + "\n")
	}
	b.WriteString("\n" + p.L("To add something, edit directory/directory.json in ", "Ca să adaugi ceva, modifică directory/directory.json în ") + repoURL + "\n")
	return b.String()
}

func twinTown(p page) string {
	var b strings.Builder
	src := func(u string) string { return "[" + p.L("source", "sursa") + "](" + u + ")\n" }
	b.WriteString("# " + p.Title + "\n\n" + p.Description + "\n\n## " + p.L("What to see", "Ce vezi") + "\n\n")
	for _, s := range p.Town.Sights {
		b.WriteString("- **" + p.L(s.Name, s.NameRO) + "**")
		if s.Where != "" {
			b.WriteString(", " + p.L(s.Where, s.WhereRO))
		}
		b.WriteString(". " + p.L(s.EN, s.RO) + " " + src(s.Source))
	}
	b.WriteString("\n## " + p.L("Neighbourhoods", "Cartierele") + "\n\n")
	for _, q := range p.Town.Quarters {
		b.WriteString("- **" + p.L(q.Name, q.NameRO) + "**. " + p.L(q.EN, q.RO) + " " + src(q.Source))
	}
	b.WriteString("\n## " + p.L("Five and a half centuries, in short", "Cinci secole și jumătate, pe scurt") + "\n\n")
	for _, e := range p.Town.History {
		fmt.Fprintf(&b, "- %d. %s %s", e.Year, p.L(e.EN, e.RO), src(e.Source))
	}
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

func twinGames(p page) string {
	return "# Sala de net\n\n" + p.L("An internet café from Craiova in 1999. The games run in a browser, free and without an account, and the leaderboards are at ", "O sală de net din Craiova anului 1999. Jocurile merg în browser, gratis și fără cont, iar clasamentele sunt la ") + siteURL + "/api/scores\n\n" + gameList(p)
}

func llms(s *site) string {
	p := page{site: s, Lang: "en"}
	kinds := ""
	for _, k := range kindPages {
		if n := len(p.Of(k.Kind)); n >= enoughForAPage {
			en, _ := split(k.Title)
			lead, _ := split(k.Lead)
			kinds += "- [" + en + "](" + siteURL + "/directory/" + k.Slug + ".md): " + lead + "\n"
		}
	}
	return `# craiova.dev

> Craiova, a city in Romania, and the people who build things there: IT companies, courses, robotics teams, events, coworking, coffee and cakes. Also games, a chat, and agent skills and cookbooks anyone can add to. Free, MIT, no sign-in.

Every page linked here has a Markdown copy at the same address with .md on the end, and answers with it when asked for text/markdown. The front page's is ` + siteURL + `/index.md. Romanian versions start with /ro/. Skills and cookbooks are in English only.

## Craiova

- [Directory](` + siteURL + `/directory.md): all ` + fmt.Sprint(len(s.Dir.Entries)) + ` entries, with a source and the date each was checked
- [Directory as JSON](` + siteURL + `/directory.json): the same, for programs, in English and Romanian
` + kinds + `- [Craiova, in short](` + siteURL + `/craiova.md): the town's history from 1475, its neighbourhoods and the main sights, with sources

## For agents

- [MCP server](` + siteURL + `/mcp): Streamable HTTP, no sign-in. Search the directory, read any page, send something in, turn a commit message into Oltenian
- [MCP server card](` + siteURL + `/mcp/server-card): its name, version and protocol versions, as JSON
- [Agent skills index](` + siteURL + `/.well-known/agent-skills/index.json): every skill with its SKILL.md and a digest
- [Contribute](` + siteURL + `/contribute.md): send in a place, a project, a correction, a skill or a cookbook, over the API or MCP. A person reviews it
- [Commit converter](` + siteURL + `/oltean.md): GET with the text in t, JSON back

` + section(p, 2, "Skills", "skills", s.Skills) + section(p, 2, "Cookbooks", "cookbooks", s.Cookbooks) + `## For people

- [Games](` + siteURL + `/games.md): ` + fmt.Sprint(len(s.Games)) + ` of them, in the browser
- [Chat](` + siteURL + `/chat.md): the town's chat room, with channels anyone can make
- [The loom](` + siteURL + `/loom.md): an Oltenian carpet from any words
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

func sitemap(pages []page) string {
	var b strings.Builder
	b.WriteString("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">\n")
	for _, p := range pages {
		b.WriteString("  <url>\n    <loc>" + p.Self() + "</loc>\n")
		b.WriteString("    <lastmod>" + p.Changed + "</lastmod>\n")
		if !p.OnlyEN {
			b.WriteString("    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"" + siteURL + p.EN() + "\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"ro\" href=\"" + siteURL + p.ROPath() + "\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"" + p.XDefault() + "\"/>\n")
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
