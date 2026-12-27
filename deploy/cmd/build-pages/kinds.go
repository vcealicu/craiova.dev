package main

// A page for each kind of thing in the directory, for people who search for "firme IT Craiova" and
// for links that should land on more than an anchor. The whole list stays at /directory.

const enoughForAPage = 3 // fewer than this reads as an empty page

type kindPage struct {
	Kind, Slug  string
	Title, Head string // Head is the browser's and the search engine's, with the words people type
	Description string
	Lead        string // under the heading
	Colour      string
}

var kindPages = []kindPage{
	{"work", "companies", "IT companies in Craiova || Firme IT din Craiova",
		"IT and software companies in Craiova, Romania || Firme IT și de software din Craiova",
		"Who writes software in Craiova, from Oxygen XML Editor and Advanced Installer to the electronics in cars and trains. Addresses, links and sources. || Cine face software în Craiova, de la Oxygen XML Editor și Advanced Installer la electronica din mașini și trenuri. Adrese, linkuri și surse.",
		"Who writes software here, from Oxygen XML Editor and Advanced Installer to the electronics in cars and locomotives. || Cine face software aici, de la Oxygen XML Editor și Advanced Installer până la electronica din mașini și locomotive.", "indigo"},
	{"learn", "learn", "Where to learn computing in Craiova || Unde înveți informatică în Craiova",
		"Learn programming and robotics in Craiova || Cursuri de programare, informatică și robotică în Craiova",
		"Computing at the University of Craiova, a free summer school, practice for students and the high school robotics teams, each with a source. || Informatică și calculatoare la Universitatea din Craiova, o școală de vară gratuită, practică pentru studenți și echipele de robotică din licee.",
		"Two places at the university, a free summer school, practice for students and the robotics teams in the high schools. || Două locuri la universitate, o școală de vară gratuită, practică pentru studenți și echipele de robotică din licee.", "leek"},
	{"meet", "events", "Tech events in Craiova || Evenimente IT în Craiova",
		"Tech events and hackathons in Craiova || Evenimente IT și hackathoane în Craiova",
		"The hackathon, the school robotics regional and the AI evening in Craiova, with the last dates, who runs them and where they were checked. || Hackathonul, regionala de robotică și seara de AI din Craiova, cu ultimele date, cine le organizează și de unde s-au verificat.",
		"The hackathon, the school robotics regional and the AI evening. Dates move, so look at the link before you set off. || Hackathonul, regionala de robotică și seara de AI. Datele se mai schimbă, deci uită-te pe link înainte să pleci de acasă.", "madder"},
	{"place", "places", "Where to sit in Craiova || Unde stai în Craiova",
		"Cafés and coworking in Craiova, where to work with a laptop || Cafenele și coworking în Craiova, unde lucrezi cu laptopul",
		"Coffee, cakes, coworking and the office park in Craiova, with addresses and opening days. Harvest Coffee is the best place in town to write code. || Cafea, prăjituri, coworking și parcul de birouri din Craiova, cu adrese și zile de program. La Harvest Coffee se scrie cel mai bine cod.",
		"Coffee, cakes, coworking and the office park. Where to sit with a laptop, and where to take a break from it. || Cafea, prăjituri, coworking și parcul de birouri. Unde stai cu laptopul și unde iei pauză de la el.", "night"},
	{"made", "projects", "Made in Craiova || Făcute în Craiova",
		"Apps and projects made in Craiova || Aplicații și proiecte făcute în Craiova",
		"Things people and companies from Craiova made, from a festival app written in 24 hours to an electric train. Add your own, no account needed. || Lucruri făcute de oameni și firme din Craiova, de la o aplicație de festival scrisă în 24 de ore la un tren electric. Adaugă-l și pe al tău, fără cont.",
		"From a festival app written in 24 hours to an electric train. || De la o aplicație de festival scrisă în 24 de ore până la un tren electric.", "indigo"},
}

// KindURL is the page for a kind, or its place in the whole list if it's too short to have one.
func (p page) KindURL(kind string) string {
	for _, k := range kindPages {
		if k.Kind == kind && len(p.Of(kind)) >= enoughForAPage {
			return p.U("/directory/" + k.Slug)
		}
	}
	return p.U("/directory") + "#k-" + kind
}

type row struct {
	page
	E   entry
	Top bool // the only list on the page, so its names are second-level headings
}

func (p page) Row(e entry) row { return row{p, e, p.KindID != ""} }

// schemaType is what a search engine calls an entry.
func (e entry) schemaType() string {
	switch e.ID {
	case "harvest":
		return "CafeOrCoffeeShop"
	case "tiramisarie":
		return "Bakery"
	case "epparc":
		return "Place"
	case "ace", "inf":
		return "CollegeOrUniversity"
	}
	return map[string]string{"learn": "EducationalOrganization", "meet": "EventSeries", "work": "Organization", "place": "LocalBusiness", "compute": "Organization", "made": "CreativeWork"}[e.Kind]
}

func (p page) listLD() map[string]any {
	items := []any{}
	for i, e := range p.Listed {
		thing := map[string]any{"@type": e.schemaType(), "name": p.Name(e), "url": e.URL, "description": p.L(e.EN, e.RO)}
		if e.Where != "" && (e.Kind == "work" || e.Kind == "place" || e.Kind == "learn") {
			thing["address"] = map[string]any{"@type": "PostalAddress", "streetAddress": p.WhereIs(e), "addressLocality": "Craiova", "addressCountry": "RO"}
		}
		items = append(items, map[string]any{"@type": "ListItem", "position": i + 1, "item": thing})
	}
	return map[string]any{"@type": "ItemList", "numberOfItems": len(items), "itemListElement": items}
}
