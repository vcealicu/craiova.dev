package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

// The two maps on /craiova, drawn from public/js/streets.js (deploy/cmd/build-streets makes that).
// The streets are a picture of their own, and the names and pins are in the page, so they're text.

// frame is a piece of the town, in metres from the map's north-west corner.
type frame struct{ X, Y, W, H int }

var (
	centreMap = frame{3700, 3720, 2700, 3130}
	wholeMap  = frame{1900, 1750, 7900, 6500}
)

type streets struct {
	Points []int    `json:"points"`
	Names  []string `json:"names"`
	Ways   [][]int  `json:"ways"`
	Parks  [][]int  `json:"parks"`
	Water  [][]int  `json:"water"`
	Tram   [][]int  `json:"tram"`
	Areas  []struct {
		Name string `json:"name"`
		X, Y int
	} `json:"areas"`
}

func readStreets(root string) (*streets, error) {
	b, err := os.ReadFile(filepath.Join(root, "public", "js", "streets.js"))
	if err != nil {
		return nil, err
	}
	_, b, ok := bytes.Cut(b, []byte("export default "))
	if !ok {
		return nil, errors.New("streets.js isn't what build-streets writes")
	}
	s := &streets{}
	if err := json.Unmarshal(bytes.TrimRight(b, ";\n"), s); err != nil {
		return nil, fmt.Errorf("streets.js: %w", err)
	}
	return s, nil
}

// metres is the same projection as in build-streets.
func metres(lat, lon float64) (int, int) {
	return int(math.Round((lon - 23.73) * 111320 * math.Cos(44.315*math.Pi/180))), int(math.Round((44.36 - lat) * 110574))
}

func (f frame) Box() string { return fmt.Sprintf("0 0 %d %d", f.W, f.H) }

// near says if any of a line is in the frame, or close to it.
func (f frame) near(l []int) bool {
	x0, y0, x1, y1 := 1<<30, 1<<30, -1<<30, -1<<30
	for i := 0; i < len(l); i += 2 {
		x0, x1, y0, y1 = min(x0, l[i]), max(x1, l[i]), min(y0, l[i+1]), max(y1, l[i+1])
	}
	return x1 > f.X && x0 < f.X+f.W && y1 > f.Y && y0 < f.Y+f.H
}

func (f frame) path(b *strings.Builder, l []int, closed bool) {
	for i := 0; i < len(l); i += 2 {
		switch i {
		case 0:
			fmt.Fprintf(b, "M%d %d", l[0]-f.X, l[1]-f.Y)
		case 2:
			fmt.Fprintf(b, "l%d %d", l[2]-l[0], l[3]-l[1])
		default:
			fmt.Fprintf(b, " %d %d", l[i]-l[i-2], l[i+1]-l[i-1])
		}
	}
	if closed {
		b.WriteString("z")
	}
}

// picture is the streets, parks, water and tram lines. thick makes the lines right for the scale.
func (s *streets) picture(f frame, thick float64) string {
	var roads [4]strings.Builder
	for _, w := range s.Ways {
		l := make([]int, 0, 2*len(w)-4)
		for _, p := range w[2:] {
			l = append(l, s.Points[2*p], s.Points[2*p+1])
		}
		if f.near(l) {
			f.path(&roads[w[0]], l, false)
		}
	}
	shapes := func(list [][]int, closed bool) string {
		var b strings.Builder
		for _, l := range list {
			if f.near(l) {
				f.path(&b, l, closed)
			}
		}
		return b.String()
	}
	line := func(d, colour string, width float64, more string) string {
		return fmt.Sprintf(`<path d="%s" stroke="%s" stroke-width="%.0f"%s/>`+"\n", d, colour, width*thick, more)
	}
	return fmt.Sprintf(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s">`+"\n<!-- © OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright -->\n", f.Box()) +
		fmt.Sprintf(`<path fill="#101540" d="M0 0h%dv%dH0z"/>`+"\n", f.W, f.H) +
		`<path fill="#1f6a43" d="` + shapes(s.Parks, true) + "\"/>\n" +
		`<path fill="#4a6fc4" d="` + shapes(s.Water, true) + "\"/>\n" +
		`<g fill="none" stroke-linecap="round" stroke-linejoin="round">` + "\n" +
		line(roads[1].String(), "#3d4a86", 9, "") + line(roads[0].String(), "#ee9ca9", 8, "") +
		line(roads[2].String(), "#c9cfe4", 14, "") + line(roads[3].String(), "#f0b32e", 20, "") +
		line(shapes(s.Tram, false), "#d63a4c", 9, fmt.Sprintf(` stroke-linecap="butt" stroke-dasharray="%.0f %.0f"`, 22*thick, 13*thick)) + "</g>\n</svg>\n"
}

// mark is something on a map with words or a number on it.
type mark struct {
	N      int
	X, Y   int
	Name   string
	ID     string // what it links to, further down the page
	Street bool
	Turn   float64
}

func (s *streets) pins(list []sight, name func(sight) string) ([]mark, error) {
	var out []mark
	for i, x := range list {
		px, py := metres(x.Lat, x.Lon)
		if px < centreMap.X || py < centreMap.Y || px > centreMap.X+centreMap.W || py > centreMap.Y+centreMap.H {
			return nil, fmt.Errorf("town.json: %s isn't on the map of the centre", x.ID)
		}
		out = append(out, mark{N: i + 1, X: px - centreMap.X, Y: py - centreMap.Y, Name: name(x), ID: x.ID})
	}
	return out, nil
}

// The streets worth naming on the map of the centre.
var named = []string{"Calea București", "Calea Unirii", "Bulevardul Nicolae Titulescu", "Bulevardul 1 Mai", "Bulevardul Știrbei Vodă", "Strada Brestei", "Bulevardul Ilie Balaci", "Strada Câmpia Islaz", "Bulevardul Carol I"}

// labels puts each name beside the longest straight piece of its street.
func (s *streets) labels(f frame, clear []mark) []mark {
	var out []mark
	for _, want := range named {
		best, m := 0.0, mark{Street: true}
		for _, w := range s.Ways {
			if w[1] < 0 || s.Names[w[1]] != want {
				continue
			}
			for i := 2; i < len(w); i++ {
				for j := i + 1; j < len(w) && j < i+5; j++ {
					ax, ay, bx, by := s.Points[2*w[i]]-f.X, s.Points[2*w[i]+1]-f.Y, s.Points[2*w[j]]-f.X, s.Points[2*w[j]+1]-f.Y
					x, y, d := (ax+bx)/2, (ay+by)/2, math.Hypot(float64(bx-ax), float64(by-ay))
					half := 20 * utf8.RuneCountInString(want)
					if x < half/2+60 || y < half/2+60 || x > f.W-half/2-60 || y > f.H-half/2-60 || d <= best {
						continue
					}
					free := true
					for _, c := range append(clear, out...) {
						free = free && math.Hypot(float64(c.X-x), float64(c.Y-y)) > 260
					}
					if !free {
						continue
					}
					turn := math.Atan2(float64(by-ay), float64(bx-ax)) * 180 / math.Pi
					if turn > 90 {
						turn -= 180
					} else if turn < -90 {
						turn += 180
					}
					best = d
					m.X, m.Y, m.Turn, m.Name = x, y, math.Round(turn), short4(want)
				}
			}
		}
		if best > 0 {
			out = append(out, m)
		}
	}
	return out
}

func short4(name string) string {
	return strings.NewReplacer("Bulevardul ", "Bd. ", "Strada ", "Str. ").Replace(name)
}

// quarters are the neighbourhoods' names where OpenStreetMap has them. The ones with something
// written about them link to it.
func (s *streets) quarters(f frame, list []quarter) []mark {
	plain := func(n string) string { return strings.ReplaceAll(n, " - ", "-") }
	about := map[string]string{}
	for _, q := range list {
		about[q.NameRO] = q.ID
	}
	var out []mark
	for _, a := range s.Areas {
		n := plain(a.Name)
		if n == "Centrul Istoric" || a.X < f.X+350 || a.X > f.X+f.W-350 || a.Y < f.Y+150 || a.Y > f.Y+f.H-120 {
			continue
		}
		out = append(out, mark{X: a.X - f.X, Y: a.Y - f.Y, Name: n, ID: about[n]})
	}
	return out
}
