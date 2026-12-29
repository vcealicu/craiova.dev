// build-streets turns OpenStreetMap's Craiova into public/js/streets.js, which the driving game and the
// map on /craiova are drawn from. Run it from deploy/ when the town changes:
//
//	go run ./cmd/build-streets                    asks Overpass for the map
//	go run ./cmd/build-streets -in craiova.json   uses an answer you already have
//
// The map data is © OpenStreetMap contributors, under the ODbL.
package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const (
	south, west, north, east = 44.27, 23.73, 44.36, 23.90

	overpass = "https://overpass-api.de/api/interpreter"
	slack    = 2.5 // metres a street may move when its points are thinned out
	biggest  = 64 << 20
)

var query = fmt.Sprintf(`[out:json][timeout:120][bbox:%g,%g,%g,%g];(`, south, west, north, east) +
	`way[highway~"^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)(_link)?$"];` +
	`nwr[place~"^(suburb|neighbourhood|quarter)$"];nwr[tourism~"^(museum|attraction|gallery|zoo)$"][name];nwr[historic][name];` +
	`nwr[leisure~"^(park|stadium)$"][name];nwr[amenity~"^(theatre|university)$"][name];nwr[railway=station];way[railway=tram];way[natural=water];);out geom;`

type point struct {
	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
}

type element struct {
	Type     string            `json:"type"`
	ID       int64             `json:"id"`
	Lat      float64           `json:"lat"`
	Lon      float64           `json:"lon"`
	Tags     map[string]string `json:"tags"`
	Nodes    []int64           `json:"nodes"`
	Geometry []point           `json:"geometry"`
	Members  []struct {
		Role     string  `json:"role"`
		Geometry []point `json:"geometry"`
	} `json:"members"`
}

// out is what the browser gets. Everything's in whole metres from the north-west corner.
type out struct {
	Date   string   `json:"date"`
	Size   [2]int   `json:"size"`
	Points []int    `json:"points"` // x, y, x, y
	Names  []string `json:"names"`
	Ways   [][]int  `json:"ways"`   // class, name or -1, then points
	Parks  [][]int  `json:"parks"`  // x, y, x, y, and round again
	Water  [][]int  `json:"water"`  // the same
	Tram   [][]int  `json:"tram"`   // the same, but not round
	Places []place  `json:"places"` // somewhere to go
	Areas  []place  `json:"areas"`  // neighbourhoods
}

type place struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
	X    int    `json:"x"`
	Y    int    `json:"y"`
}

func class(highway string) int {
	switch strings.TrimSuffix(highway, "_link") {
	case "trunk", "primary":
		return 3
	case "secondary", "tertiary":
		return 2
	case "pedestrian":
		return 0
	}
	return 1
}

func project(p point) (int, int) {
	const perLat = 110574.0
	perLon := 111320 * math.Cos((south+north)/2*math.Pi/180)
	return int(math.Round((p.Lon - west) * perLon)), int(math.Round((north - p.Lat) * perLat))
}

func line(g []point) []int {
	var l []int
	for _, p := range g {
		x, y := project(p)
		if n := len(l); n == 0 || l[n-2] != x || l[n-1] != y {
			l = append(l, x, y)
		}
	}
	return l
}

// thin says which points of a line can stay out without it moving more than slack (Douglas and Peucker).
// The ones in keep always stay.
func thin(l []int, keep func(i int) bool) []int {
	n := len(l) / 2
	stay := make([]bool, n)
	var split func(a, b int)
	split = func(a, b int) {
		far, at := slack, -1
		for i := a + 1; i < b; i++ {
			if d := off(l, i, a, b); d > far {
				far, at = d, i
			}
		}
		if at > 0 {
			stay[at] = true
			split(a, at)
			split(at, b)
		}
	}
	last := 0
	for i := range n {
		if i == 0 || i == n-1 || keep(i) {
			stay[i] = true
			split(last, i)
			last = i
		}
	}
	var in []int
	for i, ok := range stay {
		if ok {
			in = append(in, i)
		}
	}
	return in
}

func off(l []int, i, a, b int) float64 {
	x, y, ax, ay := float64(l[2*i]), float64(l[2*i+1]), float64(l[2*a]), float64(l[2*a+1])
	dx, dy := float64(l[2*b])-ax, float64(l[2*b+1])-ay
	t := 0.0
	if d := dx*dx + dy*dy; d > 0 {
		t = math.Max(0, math.Min(1, ((x-ax)*dx+(y-ay)*dy)/d))
	}
	return math.Hypot(x-ax-t*dx, y-ay-t*dy)
}

func (e element) middle() (int, int) {
	switch {
	case e.Type == "node":
		return project(point{e.Lat, e.Lon})
	case len(e.Geometry) == 0:
		for _, m := range e.Members {
			if m.Role != "inner" {
				e.Geometry = append(e.Geometry, m.Geometry...)
			}
		}
	}
	lo, hi := point{90, 180}, point{-90, -180}
	for _, p := range e.Geometry {
		lo = point{math.Min(lo.Lat, p.Lat), math.Min(lo.Lon, p.Lon)}
		hi = point{math.Max(hi.Lat, p.Lat), math.Max(hi.Lon, p.Lon)}
	}
	return project(point{(lo.Lat + hi.Lat) / 2, (lo.Lon + hi.Lon) / 2})
}

func convert(b []byte, date string) (*out, error) {
	var in struct {
		Remark   string    `json:"remark"`
		Elements []element `json:"elements"`
	}
	if err := json.Unmarshal(b, &in); err != nil {
		return nil, err
	}
	if in.Remark != "" { // Overpass answers 200 with half a map when it runs out of time
		return nil, errors.New("overpass says " + in.Remark)
	}
	o := &out{Date: date, Parks: [][]int{}, Water: [][]int{}, Tram: [][]int{}, Places: []place{}, Areas: []place{}, Names: []string{}}
	o.Size[0], o.Size[1] = project(point{south, east})

	var roads []element
	used := map[int64]int{}
	for _, e := range in.Elements {
		if e.Type == "way" && e.Tags["highway"] != "" && len(e.Nodes) > 1 && len(e.Nodes) == len(e.Geometry) && e.Tags["area"] != "yes" {
			roads = append(roads, e)
			for i, n := range e.Nodes {
				if used[n]++; i == 0 || i == len(e.Nodes)-1 {
					used[n]++ // an end is worth keeping even if nothing meets it
				}
			}
		}
	}
	roads = reachable(roads)
	if len(roads) == 0 {
		return nil, errors.New("no streets in there")
	}
	at, names := map[int64]int{}, map[string]int{}
	for _, e := range roads {
		var l []int
		for _, p := range e.Geometry {
			x, y := project(p)
			l = append(l, x, y)
		}
		name := -1
		if s := strings.TrimSpace(e.Tags["name"]); s != "" {
			if _, ok := names[s]; !ok {
				names[s] = len(o.Names)
				o.Names = append(o.Names, s)
			}
			name = names[s]
		}
		w := []int{class(e.Tags["highway"]), name}
		for _, i := range thin(l, func(i int) bool { return used[e.Nodes[i]] > 1 }) {
			id := e.Nodes[i]
			if _, ok := at[id]; !ok {
				at[id] = len(o.Points) / 2
				o.Points = append(o.Points, l[2*i], l[2*i+1])
			}
			w = append(w, at[id])
		}
		o.Ways = append(o.Ways, w)
	}

	round := func(e element) [][]int {
		var rings [][]int
		add := func(g []point) {
			if len(g) < 4 {
				return
			}
			l, r := line(g), []int{}
			for _, i := range thin(l, func(int) bool { return false }) {
				r = append(r, l[2*i], l[2*i+1])
			}
			if len(r) >= 6 {
				rings = append(rings, r)
			}
		}
		add(e.Geometry)
		for _, m := range e.Members {
			if m.Role == "outer" {
				add(m.Geometry)
			}
		}
		return rings
	}
	seen := map[string]bool{}
	for _, e := range in.Elements {
		t := e.Tags
		switch {
		case t["highway"] != "":
			continue
		case t["railway"] == "tram":
			l, r := line(e.Geometry), []int{}
			for _, i := range thin(l, func(int) bool { return false }) {
				r = append(r, l[2*i], l[2*i+1])
			}
			if len(r) >= 4 {
				o.Tram = append(o.Tram, r)
			}
			continue
		case t["natural"] == "water":
			o.Water = append(o.Water, round(e)...)
			continue
		case t["leisure"] == "park":
			o.Parks = append(o.Parks, round(e)...)
		}
		name := t["name:ro"]
		if name == "" {
			name = strings.TrimSpace(t["name"])
		}
		x, y := e.middle()
		if name == "" || x < 0 || y < 0 || x > o.Size[0] || y > o.Size[1] {
			continue
		}
		kind := first(t["place"], t["tourism"], t["amenity"], t["leisure"], t["railway"], t["historic"])
		if seen[name] {
			continue
		}
		seen[name] = true
		p := place{name, kind, x, y}
		if t["place"] != "" {
			o.Areas = append(o.Areas, p)
		} else {
			o.Places = append(o.Places, p)
		}
	}
	for _, l := range [][]place{o.Areas, o.Places} {
		sort.Slice(l, func(i, j int) bool { return l[i].Name < l[j].Name })
	}
	return o, nil
}

func first(l ...string) string {
	for _, s := range l {
		if s != "" {
			return s
		}
	}
	return ""
}

// reachable keeps the biggest piece of the network, so there's a way from any street to any other.
func reachable(roads []element) []element {
	up := map[int64]int64{}
	var top func(n int64) int64
	top = func(n int64) int64 {
		if p, ok := up[n]; ok && p != n {
			up[n] = top(p)
			return up[n]
		}
		up[n] = n
		return n
	}
	for _, e := range roads {
		for _, n := range e.Nodes[1:] {
			up[top(n)] = top(e.Nodes[0])
		}
	}
	size, best := map[int64]int{}, int64(0)
	for _, e := range roads {
		r := top(e.Nodes[0])
		if size[r] += len(e.Nodes); size[r] > size[best] {
			best = r
		}
	}
	var in []element
	for _, e := range roads {
		if top(e.Nodes[0]) == best {
			in = append(in, e)
		}
	}
	return in
}

func ask() ([]byte, error) {
	req, err := http.NewRequest("POST", overpass, strings.NewReader(url.Values{"data": {query}}.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("User-Agent", "craiova.dev build-streets")
	res, err := (&http.Client{Timeout: 3 * time.Minute}).Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, errors.New("overpass answered " + res.Status)
	}
	return io.ReadAll(io.LimitReader(res.Body, biggest))
}

func (o *out) js() string {
	b, _ := json.Marshal(o)
	return "// Craiova's streets, made by deploy/cmd/build-streets. Map data © OpenStreetMap contributors, ODbL.\n" +
		"// https://www.openstreetmap.org/copyright\nexport default " + string(b) + ";\n"
}

func main() {
	log.SetFlags(0)
	in := flag.String("in", "", "an answer from Overpass, instead of asking for one")
	to := flag.String("out", filepath.Join("..", "public", "js", "streets.js"), "where it goes")
	flag.Parse()
	var b []byte
	var err error
	if *in != "" {
		b, err = os.ReadFile(*in)
	} else {
		b, err = ask()
	}
	if err != nil {
		log.Fatal("build-streets: ", err)
	}
	o, err := convert(b, time.Now().UTC().Format(time.DateOnly))
	if err != nil {
		log.Fatal("build-streets: ", err)
	}
	s := o.js()
	if err := os.WriteFile(*to, []byte(s), 0o644); err != nil {
		log.Fatal("build-streets: ", err)
	}
	fmt.Printf("  [⚙] %d streets, %d points, %d places, %d neighbourhoods, %d KB\n", len(o.Ways), len(o.Points)/2, len(o.Places), len(o.Areas), len(s)>>10)
}
