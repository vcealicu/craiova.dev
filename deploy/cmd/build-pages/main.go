// build-pages turns skills/, cookbooks/ and directory/ into the static site in public/.
//
//	cd deploy && go run ./cmd/build-pages
//
// Every page comes out as HTML and as a Markdown twin beside it, from the same data. It only
// touches the files it makes. The hand-written ones (css, js, fonts, img) stay as they are.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"html/template"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

const (
	siteURL = "https://www.craiova.dev"
	repoURL = "https://github.com/vcealicu/craiova.dev"
)

type doc struct {
	Slug, Title, Description, Needs, Updated string
	Raw, Body                                string // Raw is the whole file, Body is without the front matter
	HTML                                     template.HTML
	TOC                                      []heading
}

type kind struct {
	ID string `json:"id"`
	EN string `json:"en"`
	RO string `json:"ro"`
}

type entry struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	Name    string `json:"name"`
	NameRO  string `json:"name_ro,omitempty"`
	URL     string `json:"url"`
	Where   string `json:"where,omitempty"`
	WhereRO string `json:"where_ro,omitempty"`
	EN      string `json:"en"`
	RO      string `json:"ro"`
	Source  string `json:"source"`
	Checked string `json:"checked"`
	Pick    bool   `json:"pick,omitempty"` // the one place to go first
}

type gap struct {
	EN string `json:"en"`
	RO string `json:"ro"`
}

// event is a line in the town's history.
type event struct {
	Year   int    `json:"year"`
	EN     string `json:"en"`
	RO     string `json:"ro"`
	Source string `json:"source"`
}

type directory struct {
	Updated string  `json:"updated"`
	Kinds   []kind  `json:"kinds"`
	Entries []entry `json:"entries"`
	History []event `json:"history"`
	Gaps    []gap   `json:"gaps"`
}

// town is directory/town.json, what the page about Craiova itself is made from.
type town struct {
	Checked  string    `json:"checked"`
	History  []event   `json:"history"`
	Sights   []sight   `json:"sights"`
	Quarters []quarter `json:"quarters"`
}

type sight struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	NameRO  string `json:"name_ro"`
	Where   string `json:"where"`
	WhereRO string `json:"where_ro"`
	EN      string `json:"en"`
	RO      string `json:"ro"`
	Source  string `json:"source"`

	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
}

type quarter struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	NameRO string `json:"name_ro"`
	EN     string `json:"en"`
	RO     string `json:"ro"`
	Source string `json:"source"`
}

type game struct {
	ID      string `json:"id"`
	EN      string `json:"en"`
	RO      string `json:"ro"`
	BlurbEN string `json:"blurb_en"`
	BlurbRO string `json:"blurb_ro"`
	HowEN   string `json:"how_en"`
	HowRO   string `json:"how_ro"`
	UnitEN  string `json:"unit_en"`
	UnitRO  string `json:"unit_ro"`
}

var games = []game{
	{"colinde", "Here Come the Carolers", "Vin colindătorii",
		"A dinosaur is running home through Craiova with the shopping, and there's a whole band of carolers after him. They know all the verses.",
		"Un dinozaur fuge spre casă prin Craiova, cu cumpărăturile, și are după el o ceată întreagă de colindători. Știu toate strofele.",
		"Tap or Space to jump, and hold for a higher one. Pull down or press the down arrow to duck. A second tap in the air throws a covrig, and that keeps them busy. Tripping doesn't end it, it only lets them get closer.",
		"Atingi sau apeși Space ca să sari, iar dacă ții apăsat sari mai sus. Tragi în jos sau apeși săgeata în jos ca să te apleci. A doua atingere în aer aruncă un covrig și îi ține ocupați. Dacă te împiedici nu se termină, doar se apropie.",
		"points", "puncte"},
	{"secole", "Five Centuries in a Hurry", "Cinci secole în fugă",
		"Ten years of Craiova's history on its real streets. Bring bricks for Casa Băniei on horseback, light the first street lamps, stop the first tram where people are waiting.",
		"Zece ani din istoria Craiovei, pe străzile ei adevărate. Aduci cărămizi călare pentru Casa Băniei, aprinzi primele felinare și oprești primul tramvai în stații.",
		"Point with a finger or the mouse button held down, or turn with left and right. Down is the brake. The dots show the way, and going through a side street is allowed. In 1987 you're on rails, so hold to brake.",
		"Arăți încotro cu degetul sau cu mouse-ul apăsat, ori cotești din stânga și dreapta. În jos e frâna. Punctele îți arată drumul, dar poți s-o iei și pe străduțe. În 1987 mergi pe șine, așa că ții apăsat ca să frânezi.",
		"points", "puncte"},
	{"suveica", "Suveica", "Suveica",
		"You're the shuttle on a loom. Make up a pattern, then weave its opposite, row after row. Your pattern is also the tune.",
		"Ești suveica de la război. Faci un model, apoi îl țeși invers, rând după rând. Modelul tău e și melodia.",
		"Tap or Space changes the thread. The first row is yours. After that every stitch has to be the other colour from the one under it. More changes pay more, and moths eat stitches.",
		"Atinge sau apasă Space ca să schimbi firul. Primul rând e al tău. Apoi fiecare ochi trebuie să aibă cealaltă culoare față de cel de sub el. Cu mai multe schimbări iei mai multe puncte, iar moliile mai mănâncă din ochiuri.",
		"points", "puncte"},
	{"tiramisu", "Tiramisarie", "Tiramisarie",
		"Alin has a queue at the counter. Dunk the biscuits, spread the cream, dust the cocoa, and don't let anything fall into the coffee.",
		"Alin are coadă la tejghea. Înmoaie pișcoturile, întinde crema, dă cu cacao și vezi să nu-ți cadă ceva în cafea.",
		"Hold your finger, the mouse or Space to dunk, and let go while the coffee is between the marks. Hold for cream, tap for cocoa and salt. A clean tray pays more every time and gives you a life back.",
		"Ține apăsat cu degetul, cu mouse-ul sau pe Space ca să înmoi și dă drumul cât e cafeaua între semne. La cremă ții apăsat, la cacao și la sare atingi. O tavă fără greșeală aduce tot mai mult și îți dă o viață înapoi.",
		"points", "puncte"},
	{"ortodox", "Who's More Orthodox", "Cine-i mai ortodox",
		"Robert, Paul and Alin can't agree, so they settle it like in 1992. Coffee, dogs, cakes, and hair from Turkey. Bunica is waiting at the end.",
		"Robert, Paul și Alin nu cad de acord, așa că o rezolvă ca în 1992. Cafea, câini, torturi și păr din Turcia. La capăt așteaptă bunica.",
		"Pick one of them. Arrows to move and jump, Space to hit, X and C for what each of them does best. On a phone the buttons are under the fight. Hold back to block. The second move needs a full fasting bar.",
		"Alege unul. Te miști și sari cu săgețile, dai cu Space, iar cu X și C faci ce știe fiecare mai bine. Pe telefon ai butoane sub ring. Mergi în spate ca să te aperi. A doua mișcare merge doar cu postul plin.",
		"points", "puncte"},
	{"toni", "Toni vs. Every Boss", "Toni și toți boșii",
		"The pothole, the counter clerk, the actual boss, the heatwave. Toni doesn't hit any of them. He dodges so closely that they get tired.",
		"Groapa, doamna de la ghișeu, șeful, canicula. Toni nu dă în niciunul. Trece atât de aproape pe lângă ei, că obosesc singuri.",
		"Drag anywhere, move the mouse or use the arrows. The closer something goes past you, the more it takes out of the boss. Beat one and you get a heart back.",
		"Trage cu degetul oriunde, mișcă mouse-ul sau folosește săgețile. Cu cât trece ceva mai aproape de tine, cu atât obosește bossul mai tare. Când scapi de unul, primești o inimă.",
		"points", "puncte"},
	{"garda", "Night Shift", "Garda de noapte",
		"Liliana and Costin are both doctors and both on call. Two patients, two heartbeats, and they never agree on the speed.",
		"Liliana și Costin sunt amândoi doctori și amândoi de gardă. Doi pacienți, două inimi, și niciodată nu bat la fel.",
		"Tap the left half for Liliana's patient and the right half for Costin's, or use the left and right arrows. Press when the beat is in the box, and hold the long ones.",
		"Atinge jumătatea stângă pentru pacientul Lilianei și pe cea dreaptă pentru al lui Costin, sau folosește săgețile stânga și dreapta. Apasă când bătaia e în chenar, iar pe cele lungi ține apăsat.",
		"points", "puncte"},
	{"ana", "Two Minutes, Doctor", "Două minute, doctore",
		"Ana is a pharma rep and she only needs two minutes with the doctor. The queue has been waiting since six, and they look up.",
		"Ana e reprezentant medical și n-are nevoie decât de două minute cu doctorul. Coada stă de la șase și mai ridică ochii.",
		"Hold your finger, the mouse or Space to talk, and let go before anybody stares. The longer you talk without stopping, the more it's worth. Behind the laundry trolley nobody sees you.",
		"Ține apăsat cu degetul, cu mouse-ul sau pe Space ca să vorbești și dă drumul până nu se uită cineva. Cu cât vorbești mai mult fără oprire, cu atât iei mai multe puncte. După căruciorul cu rufe nu te vede nimeni.",
		"points", "puncte"},
	{"pilot", "Ionuț Is Landing", "Aterizează Ionuț",
		"Ionuț flies out of Craiova and back. Wait for the sheep to leave the runway, take off, mind the storks and put it down softly.",
		"Ionuț pleacă din Craiova și se întoarce. Așteaptă să plece oile de pe pistă, decolează, ai grijă la berze și pune-l jos ușor.",
		"Hold your finger, the mouse or Space to speed up and climb. Let go to come down, with short presses near the ground. The softer the landing, the more people clap.",
		"Ține apăsat cu degetul, cu mouse-ul sau pe Space ca să prinzi viteză și să urci. Dă drumul ca să cobori, iar lângă pistă apasă scurt. Cu cât aterizezi mai moale, cu atât aplaudă mai mulți.",
		"points", "puncte"},
	// the next four are the easy ones, and the site says so
	{"polo", "Colonel and Morita", "Colonel și Morita",
		"Tea rides Colonel, a dark brown Hungarian sport horse. Ana rides Morita, an almost white polo mare from Singureni. Pick one, and the other plays on your team.",
		"Tea îl călărește pe Colonel, cal de sport unguresc, maro închis. Ana o călărește pe Morita, iapă de polo de la Singureni, aproape albă. Alegi unul, iar celălalt joacă în echipa ta.",
		"Drag your finger and the horse goes that way, then lift it to hit the ball. With a mouse, the horse follows it and a click hits. Arrows and Space work too. Every goal gives you more time, and carrots make horses fast.",
		"Tragi cu degetul și calul merge într-acolo, apoi îl ridici ca să lovești mingea. Cu mouse-ul, calul vine după el și un click lovește. Merge și cu săgețile și Space. Fiecare gol îți dă timp, iar morcovii dau viteză.",
		"points", "puncte"},
	{"gropi", "Potholes", "Gropi",
		"The road was fixed last week and it's full of holes again. You have a Dacia, a cake in the back and somebody waiting for it.",
		"Strada fu reparată săptămâna trecută și e iar plină de gropi. Ai o Dacie, un tort pe bancheta din spate și pe cineva care îl așteaptă.",
		"Slide your finger, move the mouse or use the arrows. A tap or Space honks at dogs and slow cars. Yellow squares give you something to carry and green ones take it, if it survives the bumps. With asphalt you fix the holes.",
		"Tragi cu degetul, miști mouse-ul sau folosești săgețile. O atingere sau Space claxonează câinii și mașinile încete. În pătratele galbene iei ceva de dus, iar în cele verzi îl lași, dacă scapă de hopuri. Cu asfalt astupi gropile.",
		"points", "puncte"},
	{"bugs", "Bugs in Production", "Bug-uri în producție",
		"They climb out of the servers and you tap them before they reach the client. Leave the cat alone.",
		"Ies din servere și le atingi până nu ajung la client. De pisică nu te lega.",
		"Tap or click the bugs, or use the arrows and Space. The gold one is worth three. The cat costs you a life.",
		"Atinge bug-urile sau dă click, ori folosește săgețile și Space. Cel auriu face cât trei. Pisica te costă o viață.",
		"bugs", "bug-uri"},
	{"cobilita", "The Cobiliță", "Cobilița",
		"Two baskets on a wooden yoke, and the whole garden is falling. Leeks, quinces, peppers, catch what you can.",
		"Două coșuri la cobiliță și toată grădina pică deodată. Praji, gutui, ardei, prinde ce poți.",
		"Move with your finger, the mouse or left and right. It falls faster as you go and your yoke gets shorter. A golden leek is worth five and gives you a life back.",
		"Mută-te cu degetul, cu mouse-ul sau cu stânga și dreapta. Pică tot mai repede și cobilița se tot scurtează. Prazul de aur face cât cinci și îți dă o viață înapoi.",
		"in the basket", "în coș"},
	{"perechi", "Pairs", "Perechi",
		"Find the two that match. There's no clock, so take your time and look well at the start.",
		"Găsește-le pe cele două la fel. Nu e cu timp, deci ia-o încet și uită-te bine la început.",
		"Tap two cards, or use the arrows and Space. Turning over a new one is free. You only lose a life for one you'd already seen.",
		"Atinge două cărți sau folosește săgețile și Space. Una nouă întorci pe gratis. Pierzi o viață doar dacă o văzuseși deja.",
		"pairs", "perechi"},
	{"prazul", "The Leek", "Prazul",
		"You're a leek in the market and you eat bugs. Every bug makes you longer, and every fifth one brings a crate.",
		"Ești un praz în piață și mănânci bug-uri. Cu fiecare crești, iar la fiecare al cincilea mai apare o ladă.",
		"Arrow keys or WASD, or swipe. The gold bug is a hotfix. It's worth five and it won't wait.",
		"Săgeți sau WASD, sau glisează. Bug-ul auriu e un hotfix. Face cât cinci și nu te așteaptă.",
		"bugs", "bug-uri"},
	{"podul", "Friday Deploy", "Deploy de vineri",
		"Carry the servers over the suspension bridge in Romanescu Park. It's Friday, it's windy, and the stack gets taller.",
		"Du serverele peste podul suspendat din Parcul Romanescu. E vineri, bate vântul și turnul crește.",
		"Left and right to lean, or press the side you want to lean to. Every 60 metres somebody adds a server.",
		"Stânga și dreapta ca să te apleci, sau apasă pe partea în care vrei. La fiecare 60 de metri cineva mai pune un server.",
		"metres", "metri"},
	{"tramvaiul", "Clear the Line", "Eliberați linia",
		"Drive the tram. A tram can't go round a car parked on the tracks, but it does have a bell.",
		"Conduci tramvaiul. Nu poți ocoli o mașină parcată pe șine, dar ai clopoțel.",
		"Up and down to switch tracks, Space for the bell, or swipe and tap. Some drivers hear it. Pick people up by passing right beside a stop.",
		"Sus și jos ca să schimbi linia, Space pentru clopoțel, sau glisează și atinge. Unii șoferi aud. Ca să iei oamenii, treci chiar pe lângă stație.",
		"passengers", "călători"},
	{"facui", "Făcui!", "Făcui!",
		"Commits come down the loom in standard Romanian. Type them back the way we say it here, before they reach the floor.",
		"Commit-urile coboară pe război în româna de la București. Scrie-le cum zicem noi, până nu ajung jos.",
		"\"am reparat\" becomes \"reparai\". Type only the verb. Diacritics don't matter. Three misses and it's over.",
		"„am reparat” devine „reparai”. Scrie doar verbul. Merge și fără diacritice. La trei scăpate s-a terminat.",
		"commits", "commit-uri"},
	{"harvest", "Rush Hour at Harvest", "Coadă la Harvest",
		"Four counters, a lot of developers and one barista. Slide everyone a coffee before they reach the end of the bar.",
		"Patru tejghele, mulți programatori și un singur barista. Dă-i fiecăruia o cafea până nu ajunge la capătul barului.",
		"Tap a counter to slide a coffee down it, or use up, down and Space. X2 wants two. A cup nobody catches is a cup on the floor.",
		"Atinge o tejghea ca să trimiți cafeaua pe ea, sau folosește sus, jos și Space. X2 vrea două. Cana pe care n-o prinde nimeni ajunge pe jos.",
		"coffees", "cafele"},
	{"monolitul", "Break the Monolith", "Spărsei monolitul",
		"Somebody wrote it in 2009 and everybody's afraid of it. It has a heart, and when that goes the rest comes down too.",
		"Cineva îl scrise în 2009 și toți se tem de el. Are o inimă, iar când cedează cade și restul.",
		"Mouse, finger or left and right. JARs explode, CRON brings modules back and bugs slow you down. When the bar on top is full, tap or press Space for a git push -f.",
		"Mouse, deget sau stânga și dreapta. JAR explodează, CRON aduce modulele înapoi, iar bug-urile te încetinesc. Când se umple bara de sus, atingi sau apeși Space pentru un git push -f.",
		"points", "puncte"},
	{"blocul", "Block of Flats", "Blocul",
		"Drop each floor on the one below. Whatever sticks out gets cut off, and the next floor has to fit on what's left.",
		"Lasă fiecare etaj peste cel de dedesubt. Ce iese în afară se taie, iar următorul trebuie să încapă pe ce rămâne.",
		"Space, click or tap to drop. Land it level and you lose nothing. Three level ones in a row and the block gets wider.",
		"Space, click sau atinge ca să lași etajul. Dacă pică la nivelă, nu pierzi nimic. La trei la rând blocul se lățește.",
		"floors", "etaje"},
	{"pisica", "Calea București", "Calea București",
		"You're a cat and dinner is across the road. When you get there, dinner is on the other side.",
		"Ești o pisică și mâncarea e peste drum. Când ajungi, mâncarea e pe partea cealaltă.",
		"Arrow keys or swipe, one hop at a time. Tap to go straight ahead. The grass is safe. The tram doesn't stop.",
		"Săgeți sau glisează, câte un salt. Atinge ca să mergi înainte. Pe iarbă ești în siguranță. Tramvaiul nu oprește.",
		"crossings", "traversări"},
}

type site struct {
	Skills, Cookbooks []doc
	Dir               directory
	Games             []game
	AssetV            string
	Town              town
	Map               *streets
}

type page struct {
	*site
	Lang               string
	Path               string // clean URL, without the language
	Title, Description string
	Head               string // the title for the tab and for search, when it isn't the heading's
	Lead               string
	OnlyEN             bool    // no Romanian version of this page
	Listed             []entry // what the page is a list of
	KindID, Colour     string  // on the page for one kind of entry
	Changed            string  // the day its text last did
	Doc                *doc
	DocKind            string
	Game               *game
	BodyClass          string
	Script             string
	NoIndex            bool
	JSONLD             map[string]any
}

func (p page) RO() bool { return p.Lang == "ro" }

// Prompt is what somebody pastes into their agent.
func (p page) Prompt() string {
	return p.L("Read https://www.craiova.dev/skills/contribute-to-craiova/SKILL.md and help me send something to craiova.dev. Look at what we've worked on together and suggest one skill or cookbook that other developers would want, or ask me for a place in Craiova that's missing. Show me the whole text and wait for my yes before you submit it.",
		"Citește https://www.craiova.dev/skills/contribute-to-craiova/SKILL.md și ajută-mă să trimit ceva pe craiova.dev. Uită-te la ce am lucrat împreună și propune un skill sau o rețetă care le-ar folosi și altora, sau întreabă-mă ce loc din Craiova lipsește. Arată-mi tot textul și așteaptă să zic da înainte să-l trimiți.")
}

// L picks the language of the page.
func (p page) L(en, ro string) string {
	if p.RO() {
		return ro
	}
	return en
}

// Pins, StreetNames and Areas are what's written on the maps.
func (p page) Pins() ([]mark, error) {
	return p.Map.pins(p.Town.Sights, func(s sight) string { return p.L(s.Name, s.NameRO) })
}

func (p page) StreetNames() ([]mark, error) {
	pins, err := p.Pins()
	return p.Map.labels(centreMap, pins), err
}

func (p page) Areas() []mark     { return p.Map.quarters(wholeMap, p.Town.Quarters) }
func (p page) CentreBox() string { return centreMap.Box() }
func (p page) WholeBox() string  { return wholeMap.Box() }
func (p page) Next(i int) int    { return i + 1 }

// U is a link to a page in the same language.
func (p page) U(path string) string {
	if p.RO() {
		return "/ro" + strings.TrimSuffix(path, "/") + trailing(path)
	}
	return path
}

func trailing(path string) string {
	if path == "/" {
		return "/"
	}
	return ""
}

func (p page) Asset(path string) string { return "/v/" + p.AssetV + path }
func (p page) Self() string             { return siteURL + p.U(p.Path) }
func (p page) EN() string               { return p.Path }
func (p page) ROPath() string           { q := p; q.Lang = "ro"; return q.U(p.Path) }
func (p page) Repo() string             { return repoURL }
func (p page) XDefault() string         { return siteURL + p.EN() }
func (p page) Here(path string) bool    { return p.Path == path || strings.HasPrefix(p.Path, path+"/") }
func (p page) Alt() string {
	return p.L("The page's title beside a piece of Oltenian weaving", "Titlul paginii lângă o țesătură oltenească")
}

// OG is the page's share image, drawn by tools/og.py.
func (p page) OG() string {
	name := strings.ReplaceAll(strings.Trim(p.Path, "/"), "/", "-")
	if name == "" || p.NoIndex {
		name = "home"
	}
	if p.RO() {
		name = "ro-" + name
	}
	return siteURL + "/img/og/" + name + ".png"
}

func (p page) TwinURL() string {
	if p.Path == "/" {
		return p.U("/") + "index.md"
	}
	return p.U(p.Path) + ".md"
}

func (p page) Of(k string) []entry {
	var out []entry
	for _, e := range p.Dir.Entries {
		if e.Kind == k {
			out = append(out, e)
		}
	}
	return out
}

func (p page) Pick() *entry {
	for i := range p.Dir.Entries {
		if p.Dir.Entries[i].Pick {
			return &p.Dir.Entries[i]
		}
	}
	return nil
}

func (p page) Name(e entry) string {
	if p.RO() && e.NameRO != "" {
		return e.NameRO
	}
	return e.Name
}

func (p page) WhereIs(e entry) string {
	if p.RO() && e.WhereRO != "" {
		return e.WhereRO
	}
	return e.Where
}

// LD is the page as a search engine wants it: the thing itself, where it sits and whose it is.
func (p page) LD() (template.JS, error) {
	org := map[string]any{"@type": "Organization", "@id": siteURL + "/#org", "name": "craiova.dev", "url": siteURL + "/", "logo": siteURL + "/img/icon-512.png", "sameAs": []string{repoURL}}
	web := map[string]any{"@type": "WebSite", "@id": siteURL + "/#site", "name": "craiova.dev", "url": siteURL + "/", "inLanguage": []string{"en", "ro"},
		"description": "Craiova, Romania, and the people who build things there. Companies, courses, events, places, games, and skills for AI agents.", "publisher": map[string]any{"@id": siteURL + "/#org"}, "image": siteURL + "/img/icon-512.png",
		"about": map[string]any{"@type": "City", "name": "Craiova", "sameAs": []string{"https://en.wikipedia.org/wiki/Craiova", "https://ro.wikipedia.org/wiki/Craiova"}}}
	graph := []any{web, org}
	if p.Path != "/" && !p.NoIndex {
		thing := map[string]any{"name": p.Title, "description": p.Meta(), "url": p.Self(), "image": p.OG(), "inLanguage": p.Lang,
			"isPartOf": map[string]any{"@id": siteURL + "/#site"}, "author": map[string]any{"@id": siteURL + "/#org"}}
		if p.Listed != nil {
			thing["mainEntity"] = p.listLD()
		}
		if p.Changed != "" {
			thing["dateModified"] = p.Changed
		}
		for k, v := range p.JSONLD {
			thing[k] = v
		}
		crumb := func(i int, name, url string) map[string]any {
			return map[string]any{"@type": "ListItem", "position": i, "name": name, "item": url}
		}
		crumbs := []any{crumb(1, "craiova.dev", siteURL+p.U("/"))}
		if parent, _, ok := strings.Cut(strings.TrimPrefix(p.Path, "/"), "/"); ok {
			crumbs = append(crumbs, crumb(2, map[string]string{"skills": p.L("Skills", "Skill-uri"), "cookbooks": p.L("Cookbooks", "Rețete"), "games": p.L("Games", "Jocuri"), "directory": p.L("Directory", "Director")}[parent], siteURL+p.U("/"+parent)))
		}
		crumbs = append(crumbs, crumb(len(crumbs)+1, p.Title, p.Self()))
		graph = append(graph, thing, map[string]any{"@type": "BreadcrumbList", "itemListElement": crumbs})
	}
	b, err := json.Marshal(map[string]any{"@context": "https://schema.org", "@graph": graph})
	return template.JS(b), err
}

func (p page) DocURL() string { return "/" + p.DocKind + "/" + p.Doc.Slug }
func (p page) Source() string {
	if p.DocKind == "skills" {
		return repoURL + "/blob/main/skills/" + p.Doc.Slug + "/SKILL.md"
	}
	return repoURL + "/blob/main/cookbooks/" + p.Doc.Slug + ".md"
}

func readDoc(path, slug string) (doc, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return doc{}, err
	}
	d := doc{Slug: slug, Raw: string(b), Title: slug}
	head, body, ok := strings.Cut(strings.TrimPrefix(d.Raw, "---\n"), "\n---\n")
	if !strings.HasPrefix(d.Raw, "---\n") || !ok {
		return doc{}, fmt.Errorf("%s: no front matter", path)
	}
	for _, l := range strings.Split(head, "\n") {
		k, v, _ := strings.Cut(l, ": ")
		switch k {
		case "title":
			d.Title = v
		case "description":
			d.Description = v
		case "needs":
			d.Needs = v
		case "updated":
			d.Updated = v
		case "name":
			if v != slug {
				return doc{}, fmt.Errorf("%s: name is %q, the folder is %q", path, v, slug)
			}
		}
	}
	if d.Description == "" {
		return doc{}, fmt.Errorf("%s: no description", path)
	}
	d.Body = strings.TrimSpace(body) + "\n"
	h, toc := render(d.Body)
	d.HTML, d.TOC = template.HTML(h), toc
	return d, nil
}

func load(root string) (*site, error) {
	s := &site{Games: games}
	dirs, err := filepath.Glob(filepath.Join(root, "skills", "*", "SKILL.md"))
	if err != nil {
		return nil, err
	}
	sort.Strings(dirs)
	for _, p := range dirs {
		d, err := readDoc(p, filepath.Base(filepath.Dir(p)))
		if err != nil {
			return nil, err
		}
		s.Skills = append(s.Skills, d)
	}
	files, err := filepath.Glob(filepath.Join(root, "cookbooks", "*.md"))
	if err != nil {
		return nil, err
	}
	sort.Strings(files)
	for _, p := range files {
		d, err := readDoc(p, strings.TrimSuffix(filepath.Base(p), ".md"))
		if err != nil {
			return nil, err
		}
		s.Cookbooks = append(s.Cookbooks, d)
	}
	b, err := os.ReadFile(filepath.Join(root, "directory", "directory.json"))
	if err != nil {
		return nil, err
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields() // a typo in a pull request should fail here and not on the page
	if err := dec.Decode(&s.Dir); err != nil {
		return nil, fmt.Errorf("directory.json: %w", err)
	}
	if err := s.Dir.check(); err != nil {
		return nil, fmt.Errorf("directory.json: %w", err)
	}
	if b, err = os.ReadFile(filepath.Join(root, "directory", "town.json")); err != nil {
		return nil, err
	}
	dec = json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&s.Town); err != nil {
		return nil, fmt.Errorf("town.json: %w", err)
	}
	if s.Map, err = readStreets(root); err != nil {
		return nil, err
	}
	s.AssetV, err = assetHash(filepath.Join(root, "public"))
	return s, err
}

func (d directory) check() error {
	kinds, ids := map[string]bool{}, map[string]bool{}
	for _, k := range d.Kinds {
		kinds[k.ID] = true
	}
	for _, e := range d.Entries {
		switch {
		case e.ID == "" || ids[e.ID]:
			return fmt.Errorf("%q: the id is missing or used twice", e.Name)
		case !kinds[e.Kind]:
			return fmt.Errorf("%s: no such kind %q", e.ID, e.Kind)
		case e.Name == "" || e.EN == "" || e.RO == "":
			return fmt.Errorf("%s: name, en and ro are all needed", e.ID)
		case !strings.HasPrefix(e.URL, "https://") && !strings.HasPrefix(e.URL, "http://"):
			return fmt.Errorf("%s: url has to start with https://", e.ID)
		case len(e.Checked) != 10:
			return fmt.Errorf("%s: checked is a date like 2026-12-26", e.ID)
		}
		ids[e.ID] = true
	}
	return nil
}

func assetHash(public string) (string, error) {
	h := sha256.New()
	for _, dir := range []string{"css", "js", "fonts", "img"} {
		err := filepath.WalkDir(filepath.Join(public, dir), func(p string, e fs.DirEntry, err error) error {
			if err != nil || e.IsDir() {
				return err
			}
			b, err := os.ReadFile(p)
			h.Write([]byte(p[len(public):]))
			h.Write(b)
			return err
		})
		if err != nil {
			return "", err
		}
	}
	return hex.EncodeToString(h.Sum(nil))[:10], nil
}

type writer struct {
	public  string
	tmpl    *template.Template
	written int
	dates   *dates
	urls    []page
}

func (w *writer) file(rel, content string) error {
	p := filepath.Join(w.public, filepath.FromSlash(rel))
	if old, err := os.ReadFile(p); err == nil && string(old) == content {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		return err
	}
	w.written++
	return os.WriteFile(p, []byte(content), 0o644)
}

func (w *writer) page(name string, p page, twin func(page) string) error {
	langs := []string{"en", "ro"}
	if p.OnlyEN {
		langs = langs[:1]
	}
	en, ro := p, p
	en.Title, ro.Title = split(p.Title)
	en.Description, ro.Description = split(p.Description)
	en.Head, ro.Head = split(p.Head)
	en.Lead, ro.Lead = split(p.Lead)
	for i, q := range []page{en, ro}[:len(langs)] {
		q.Lang = langs[i]
		text := ""
		if twin != nil {
			text = twin(q)
			q.Changed = w.dates.of(q.U(q.Path), text)
			if q.Doc != nil && q.Doc.Updated != "" {
				q.Changed = q.Doc.Updated
			}
		} else if !q.NoIndex {
			return fmt.Errorf("%s has no Markdown twin, and llms.txt says every page does", q.Path)
		}
		var b bytes.Buffer
		if err := w.tmpl.ExecuteTemplate(&b, name, q); err != nil {
			return fmt.Errorf("%s %s: %w", name, q.Path, err)
		}
		rel := strings.TrimPrefix(q.U(q.Path), "/")
		if rel == "" || strings.HasSuffix(rel, "/") {
			rel += "index"
		}
		if err := w.file(rel+".html", b.String()); err != nil {
			return err
		}
		if twin != nil {
			if err := w.file(rel+".md", text); err != nil {
				return err
			}
		}
		if !q.NoIndex {
			w.urls = append(w.urls, q)
		}
	}
	return nil
}

// "english || romanian" keeps the two together where they're written.
func split(s string) (string, string) {
	en, ro, ok := strings.Cut(s, " || ")
	if !ok {
		return s, s
	}
	return en, ro
}

// build writes the pages into out, which is root/public except in the test that checks they're current.
func build(root, out string) (int, error) {
	s, err := load(root)
	if err != nil {
		return 0, err
	}
	tmpl, err := template.ParseGlob(filepath.Join(root, "deploy", "site", "*.tmpl"))
	if err != nil {
		return 0, err
	}
	seen := filepath.Join(root, "deploy", "site", "dates.json")
	days, err := readDates(seen)
	if err != nil {
		return 0, err
	}
	w := &writer{public: out, tmpl: tmpl, dates: days}
	ld := func(kind string) map[string]any { return map[string]any{"@type": kind} }

	home := page{site: s, Path: "/", BodyClass: "home", Script: "home",
		Title:       "craiova.dev, the developer and AI directory for Craiova || craiova.dev, directorul de programatori și AI din Craiova",
		Description: "Who builds software in Craiova, Romania, where to learn, meet and sit with a laptop, a bit of history, a chat, twenty-two games and skills for your AI agent. || Cine face software în Craiova, unde înveți, unde te întâlnești cu alții și unde stai cu laptopul. Plus istorie, chat, 22 de jocuri și skill-uri pentru agentul tău."}
	if err := w.page("home", home, twinHome); err != nil {
		return 0, err
	}

	list := page{site: s, Path: "/skills", Title: "Skills for your AI agent || Skill-uri pentru agentul tău AI",
		Description: "Markdown files that tell an AI agent how to do a job. Copy one and it works. || Fișiere Markdown care îi spun unui agent AI cum să facă o treabă. Copiezi unul și merge."}
	list.JSONLD = ld("CollectionPage")
	if err := w.page("skills", list, twinSkills); err != nil {
		return 0, err
	}
	list.Path, list.Title = "/cookbooks", "Cookbooks || Rețete"
	list.Description = "Setups with every command in them, from deploying without sudo to running local models. || Instalări cu toate comenzile, de la deploy fără sudo până la modele locale."
	list.JSONLD = ld("CollectionPage")
	if err := w.page("cookbooks", list, twinCookbooks); err != nil {
		return 0, err
	}

	for _, group := range []struct {
		kind string
		docs []doc
	}{{"skills", s.Skills}, {"cookbooks", s.Cookbooks}} {
		for i := range group.docs {
			d := &group.docs[i]
			p := page{site: s, Path: "/" + group.kind + "/" + d.Slug, Title: d.Title, Description: d.Description, OnlyEN: true, Doc: d, DocKind: group.kind}
			j := ld("TechArticle")
			j["headline"] = d.Title
			j["license"] = "https://opensource.org/license/mit"
			p.JSONLD = j
			if err := w.page("doc", p, func(page) string { return d.Raw }); err != nil {
				return 0, err
			}
			if group.kind == "skills" { // the path an installer expects
				if err := w.file("skills/"+d.Slug+"/SKILL.md", d.Raw); err != nil {
					return 0, err
				}
			}
		}
	}

	dir := page{site: s, Path: "/directory", Title: "What's in Craiova || Ce găsești în Craiova",
		Description: "IT companies, computing courses, robotics teams, hackathons, coworking, coffee and cakes in Craiova, each with a source and the date it was checked. || Firme IT, facultăți, echipe de robotică, hackathoane, coworking, cafea și prăjituri în Craiova, fiecare cu sursă și data verificării.", Script: "directory"}
	dir.Head = "Craiova's IT companies, courses, events and places || Firme IT, cursuri, evenimente și locuri din Craiova"
	dir.JSONLD, dir.Listed = ld("CollectionPage"), s.Dir.Entries
	if err := w.page("directory", dir, twinDirectory); err != nil {
		return 0, err
	}
	for _, k := range kindPages {
		list := dir.Of(k.Kind)
		if len(list) < enoughForAPage {
			continue
		}
		p := page{site: s, Path: "/directory/" + k.Slug, Title: k.Title, Head: k.Head, Description: k.Description, Lead: k.Lead, Listed: list, KindID: k.Kind, Colour: k.Colour, JSONLD: ld("CollectionPage")}
		if k.Kind == "place" {
			p.Script = "posters" // for the picture of Harvest
		}
		if err := w.page("kind", p, twinKind); err != nil {
			return 0, err
		}
	}

	about := page{site: s, Path: "/craiova", Title: "Craiova, in short || Craiova, pe scurt", Head: "Craiova, a short history, its neighbourhoods and what to see || Craiova, istorie pe scurt, cartiere și obiective turistice",
		Description: "Craiova from its first mention in 1475 to today, its neighbourhoods and the sights to see first. In short, with a source for each thing. || Craiova de la prima atestare din 1475 până azi, cartierele și obiectivele turistice de văzut întâi. Pe scurt, cu sursă la fiecare."}
	place := func(sc sight) map[string]any {
		return map[string]any{"@type": "TouristAttraction", "name": sc.NameRO, "geo": map[string]any{"@type": "GeoCoordinates", "latitude": sc.Lat, "longitude": sc.Lon}, "address": map[string]any{"@type": "PostalAddress", "addressLocality": "Craiova", "addressCountry": "RO"}}
	}
	about.JSONLD = ld("WebPage")
	see := []any{}
	for _, x := range s.Town.Sights {
		see = append(see, place(x))
	}
	about.JSONLD["mainEntity"] = map[string]any{"@type": "TouristDestination", "name": "Craiova", "includesAttraction": see}
	for name, svg := range map[string]string{"centre": s.Map.picture(centreMap, 1), "town": s.Map.picture(wholeMap, 2.1)} {
		if err := w.file("img/map-"+name+".svg", svg); err != nil {
			return 0, err
		}
	}
	if err := w.page("town", about, twinTown); err != nil {
		return 0, err
	}

	hall := page{site: s, Path: "/games", Title: "Sala de net, twenty-two browser games and a chat || Sala de net, 22 de jocuri în browser și un chat",
		Description: "An internet café from Craiova in 1999, with twenty-two arcade games, leaderboards and the #craiova chat channel. Free, no account. || O sală de net din Craiova anului 1999, cu 22 de jocuri arcade, clasamente și canalul #craiova. Gratis și fără cont.", Script: "games", BodyClass: "arcade"}
	hall.JSONLD = ld("CollectionPage")
	if err := w.page("games", hall, twinGames); err != nil {
		return 0, err
	}
	for i := range s.Games {
		g := &s.Games[i]
		p := page{site: s, Path: "/games/" + g.ID, Title: g.EN + " || " + g.RO, Head: g.EN + ", a free browser game from Craiova || " + g.RO + ", joc gratis în browser, din Craiova", Description: g.BlurbEN + " || " + g.BlurbRO,
			Game: g, Script: "arcade", BodyClass: "arcade playing"}
		p.JSONLD = map[string]any{"@type": []string{"VideoGame", "WebApplication"}, "gamePlatform": "Web browser", "applicationCategory": "Game", "operatingSystem": "Any",
			"offers": map[string]any{"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
		if err := w.page("game", p, twinGame); err != nil {
			return 0, err
		}
	}

	talk := page{site: s, Path: "/chat", Title: "Craiova's chat room || Chatul Craiovei", Head: "Craiova chat, free and without an account || Chat Craiova, gratis și fără cont", Script: "chat", BodyClass: "arcade talk",
		Description: "The town's chat room, and it looks like 1999. Pick a nick, talk about anything, or make a channel of your own and send people the link. No account. || Chatul orașului, ca în 1999. Alegi un nick, vorbești despre orice sau îți faci canalul tău și trimiți linkul. Fără cont."}
	talk.JSONLD = ld("WebPage")
	if err := w.page("chat", talk, twinChat); err != nil {
		return 0, err
	}
	send := page{site: s, Path: "/contribute", Title: "Add something || Adaugă ceva", Head: "Add a place, a company or your project in Craiova || Adaugă un loc, o firmă sau proiectul tău din Craiova", Script: "contribute",
		Description: "Add a place, a company, an event, your project or an idea to craiova.dev. No account, and it takes a minute. || Adaugă pe craiova.dev un loc, o firmă, un eveniment, proiectul tău sau o idee. Fără cont, într-un minut."}
	send.JSONLD = ld("WebPage")
	if err := w.page("contribute", send, twinContribute); err != nil {
		return 0, err
	}

	desk := page{site: s, Path: "/review", Title: "To review || De citit", Description: "For whoever has the key.", NoIndex: true, Script: "review"}
	desk.JSONLD = ld("WebPage")
	if err := w.page("review", desk, nil); err != nil {
		return 0, err
	}

	loom := page{site: s, Path: "/loom", Title: "The loom || Războiul de țesut", Head: "Oltenian carpet generator, woven from your name || Generator de scoarțe oltenești din numele tău", Script: "loom",
		Description: "Type a name and get an Oltenian carpet nobody else has. || Scrie un nume și primești o scoarță oltenească pe care n-o mai are nimeni."}
	loom.JSONLD = ld("WebApplication")
	if err := w.page("loom", loom, twinLoom); err != nil {
		return 0, err
	}
	olt := page{site: s, Path: "/oltean", Title: "Commit like an Oltean || Commit ca-n Oltenia", Head: "Commit like an Oltean, a perfectul simplu converter || Convertor la perfectul simplu, commit ca-n Oltenia", Script: "oltean",
		Description: "Turns \"am reparat bug-ul\" into \"reparai bug-ul\", with a Git hook that does it for you. || Face din „am reparat bug-ul” „reparai bug-ul”, cu un hook de Git care o face singur."}
	olt.JSONLD = ld("WebApplication")
	if err := w.page("oltean", olt, twinOltean); err != nil {
		return 0, err
	}
	lost := page{site: s, Path: "/error/404", Title: "Nothing here", Description: "This page doesn't exist.", OnlyEN: true, NoIndex: true, BodyClass: "lost", Script: "lost"}
	lost.JSONLD = ld("WebPage")
	if err := w.page("lost", lost, nil); err != nil {
		return 0, err
	}

	for rel, content := range map[string]string{
		"llms.txt":                            llms(s),
		"robots.txt":                          "User-agent: *\nAllow: /\n\nSitemap: " + siteURL + "/sitemap.xml\n",
		"sitemap.xml":                         sitemap(w.urls),
		"index.json":                          index(s),
		"term.txt":                            terminal(s, root),
		".well-known/agent-skills/index.json": agentSkills(s),
		".well-known/ai-catalog.json":         aiCatalog(),
	} {
		if err := w.file(rel, content); err != nil {
			return 0, err
		}
	}
	raw, err := json.MarshalIndent(s.Dir, "", "  ")
	if err != nil {
		return 0, err
	}
	if err := w.file("directory.json", string(raw)+"\n"); err != nil {
		return 0, err
	}
	if out == filepath.Join(root, "public") { // and not from the test that checks they're current
		return w.written, os.WriteFile(seen, []byte(days.json()), 0o644)
	}
	return w.written, nil
}

func main() {
	log.SetFlags(0)
	root := flag.String("root", "..", "the repository")
	flag.Parse()
	n, err := build(*root, filepath.Join(*root, "public"))
	if err != nil {
		log.Fatal("build-pages: ", err)
	}
	fmt.Printf("  [⚙] pages built, %d files changed\n", n)
}
