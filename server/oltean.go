package main

import (
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// "am reparat" -> "reparai". The same rules are in public/js/oltean.js and in the Git hook.
// testdata/oltean.json is run against all three.

type irregularVerb struct{ stem, set, stem3 string } // stem3 from the third person on, when it differs

var (
	irregular = map[string]irregularVerb{
		"fost": {"fu", "s", ""}, "dat": {"dăd", "u", ""}, "stat": {"stăt", "u", ""}, "fiert": {"fier", "s", ""}, "frânt": {"frân", "s", ""},
		"spart": {"spăr", "s", "spar"}, "ras": {"ră", "s", "ra"}, "rămas": {"rămă", "s", "răma"},
	}
	endings = map[string][6]string{
		"a": {"ai", "ași", "ă", "arăm", "arăți", "ară"},
		"i": {"ii", "iși", "i", "irăm", "irăți", "iră"},
		"u": {"ui", "uși", "u", "urăm", "urăți", "ură"},
		"â": {"âi", "âși", "î", "ârăm", "ârăți", "âră"},
		"s": {"sei", "seși", "se", "serăm", "serăți", "seră"},
	}
	auxiliaries = map[string]int{"am": 1, "ai": 2, "a": 3, "ați": 5, "au": 6}
	clitics     = map[string]string{"m": "mă", "te": "te", "s": "se", "ne": "ne", "v": "vă", "l": "îl", "i": "îi", "le": "le", "mi": "îmi", "ți": "îți", "și": "își", "n": "nu"}
	between     = strings.Fields("mai tot și cam prea doar chiar iar")
	nouns       = strings.Fields("pat sat lat cat scut but cuțit permis acces proces succes vis nas pas ceas glas autobus plus minus sens interes")

	reWord    = regexp.MustCompile(`[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*`)
	reLabial  = regexp.MustCompile(`^(.*[pb])t$`)
	reVowelT  = regexp.MustCompile(`^(.*)([aiuâ])t$`)
	reVowelS  = regexp.MustCompile(`^(.*[aeiouăâînr])s$`)
	rePlain   = regexp.MustCompile(`^[\p{L}\p{M}]+$`)
	reNegated = regexp.MustCompile(`(?i)^(nu|să|că)$`)
	cedillas  = strings.NewReplacer("ş", "ș", "ţ", "ț", "Ş", "Ș", "Ţ", "Ț")
)

func init() {
	for _, prefix := range []string{"", "a", "ex", "re", "dis", "sus"} {
		irregular[prefix+"tras"] = irregularVerb{prefix + "tră", "s", prefix + "tra"}
	}
}

// conjugate gives the perfectul simplu for a participle, or "" when the word isn't one.
// Persons go eu, tu, el, noi, voi, ei.
func conjugate(participle string, person int) string {
	if slices.Contains(nouns, participle) {
		return ""
	}
	var stem, set string
	if v, ok := irregular[participle]; ok {
		stem, set = v.stem, v.set
		if person > 2 && v.stem3 != "" {
			stem = v.stem3
		}
	} else if utf8.RuneCountInString(participle) < 3 {
		return ""
	} else if m := reLabial.FindStringSubmatch(participle); m != nil {
		stem, set = m[1], "s"
	} else if m := reVowelT.FindStringSubmatch(participle); m != nil {
		stem, set = m[1], m[2]
	} else if m := reVowelS.FindStringSubmatch(participle); m != nil {
		stem, set = m[1], "s"
	} else {
		return ""
	}
	if !strings.ContainsAny(participle, "aeiouăâî") {
		return ""
	}
	if set == "a" && person == 3 && strings.HasSuffix(stem, "i") {
		return stem + "e" // tăiat, tăie
	}
	return stem + endings[set][person-1]
}

func startsUpper(s string) bool {
	r, _ := utf8.DecodeRuneInString(s)
	return unicode.IsUpper(r)
}

func capitalise(s string) string {
	r, n := utf8.DecodeRuneInString(s)
	return string(unicode.ToUpper(r)) + s[n:]
}

func toOltean(text string) string {
	text = cedillas.Replace(text)
	// Words sit at odd places in t and what's between them at even ones.
	var t []string
	last := 0
	for _, loc := range reWord.FindAllStringIndex(text, -1) {
		t = append(t, text[last:loc[0]], text[loc[0]:loc[1]])
		last = loc[1]
	}
	t = append(t, text[last:])

	split := func(r rune) bool { return r == '-' || r == '’' || r == '\'' }
	for i := 1; i < len(t); i += 2 {
		parts := strings.FieldsFunc(strings.ToLower(t[i]), split)
		aux := parts[len(parts)-1]
		person, ok := auxiliaries[aux]
		if !ok || len(parts) > 2 {
			continue
		}
		clitic := ""
		if len(parts) == 2 {
			if clitic, ok = clitics[parts[0]]; !ok {
				continue
			}
			if aux == "am" && parts[0] == "ne" {
				person = 4
			}
		}
		j := i + 2
		var out []string
		if clitic != "" {
			out = append(out, clitic)
		}
		var mid []string
		for len(mid) < 2 && j < len(t) && slices.Contains(between, strings.ToLower(t[j])) && t[j-1] == " " {
			mid = append(mid, strings.ToLower(t[j]))
			j += 2
		}
		if j >= len(t) || t[j-1] != " " {
			continue
		}
		word := t[j]
		if w, ok := strings.CutSuffix(word, "-o"); ok {
			word = w
			out = append(out, "o")
		}
		if !rePlain.MatchString(word) || word != strings.ToLower(word) {
			continue
		}
		verb := conjugate(word, person)
		if verb == "" {
			continue
		}
		joined := strings.Join(append(append(out, mid...), verb), " ")
		from := i
		if strings.HasPrefix(clitic, "î") && i >= 3 && reNegated.MatchString(t[i-2]) && t[i-1] == " " {
			joined = t[i-2] + "-" + strings.TrimPrefix(joined, "î")
			from = i - 2
		}
		if startsUpper(t[from]) {
			joined = capitalise(joined)
		}
		t = slices.Replace(t, from, j+1, joined)
		i = from
	}
	return strings.Join(t, "")
}
