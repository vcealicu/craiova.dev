package main

import (
	"fmt"
	"html"
	"regexp"
	"strings"
	"unicode"
)

// A renderer for the Markdown used in this repo: headings, paragraphs, lists, tables, fenced
// code, links, bold and inline code. Anything else comes out as plain text, never as raw HTML.

type heading struct {
	ID, Text string
}

var (
	reCode   = regexp.MustCompile("`([^`]+)`")
	reLink   = regexp.MustCompile(`\[([^\]]+)\]\(([^)\s]+)\)`)
	reBold   = regexp.MustCompile(`\*\*([^*]+)\*\*`)
	reNum    = regexp.MustCompile(`^\d+\. `)
	reNotURL = regexp.MustCompile(`[^a-z0-9]+`)
)

func slug(s string) string {
	s = strings.NewReplacer("ă", "a", "â", "a", "î", "i", "ș", "s", "ț", "t").Replace(strings.ToLower(s))
	return strings.Trim(reNotURL.ReplaceAllString(s, "-"), "-")
}

func inline(s string) string {
	// Code first, parked behind placeholders so nothing inside it is touched.
	var code []string
	s = reCode.ReplaceAllStringFunc(s, func(m string) string {
		code = append(code, "<code>"+html.EscapeString(m[1:len(m)-1])+"</code>")
		return fmt.Sprintf("\x00%d\x00", len(code)-1)
	})
	s = html.EscapeString(s)
	s = reLink.ReplaceAllStringFunc(s, func(m string) string {
		p := reLink.FindStringSubmatch(m)
		href := strings.TrimPrefix(p[2], siteURL)
		if !strings.HasPrefix(href, "/") && !strings.HasPrefix(href, "https://") && !strings.HasPrefix(href, "http://") {
			return p[1]
		}
		return `<a href="` + href + `">` + p[1] + `</a>`
	})
	s = reBold.ReplaceAllString(s, "<strong>$1</strong>")
	for i, c := range code {
		s = strings.Replace(s, fmt.Sprintf("\x00%d\x00", i), c, 1)
	}
	return s
}

func cells(line string) []string {
	line = strings.Trim(strings.TrimSpace(line), "|")
	parts := strings.Split(line, "|")
	for i := range parts {
		parts[i] = strings.TrimSpace(parts[i])
	}
	return parts
}

func isBlockStart(l string) bool {
	return strings.HasPrefix(l, "#") || strings.HasPrefix(l, "```") || strings.HasPrefix(l, "- ") ||
		strings.HasPrefix(l, "|") || reNum.MatchString(l)
}

func render(src string) (string, []heading) {
	var b strings.Builder
	var toc []heading
	lines := strings.Split(strings.ReplaceAll(src, "\r\n", "\n"), "\n")
	for i := 0; i < len(lines); {
		l := lines[i]
		switch {
		case strings.TrimSpace(l) == "":
			i++
		case strings.HasPrefix(l, "```"):
			lang := strings.TrimSpace(l[3:])
			var body []string
			for i++; i < len(lines) && !strings.HasPrefix(lines[i], "```"); i++ {
				body = append(body, lines[i])
			}
			i++
			text := strings.Join(body, "\n")
			if lang == "go" {
				// the first line names the file for the test that compiles it
				text = strings.TrimPrefix(text, "// file: main.go\n")
			}
			fmt.Fprintf(&b, "<div class=\"code\" data-lang=\"%s\"><pre tabindex=\"0\"><code>%s</code></pre></div>\n", html.EscapeString(lang), highlight(lang, text))
		case strings.HasPrefix(l, "#"):
			n := len(l) - len(strings.TrimLeft(l, "#"))
			text := strings.TrimSpace(l[n:])
			id := slug(strings.ReplaceAll(text, "`", ""))
			if n == 2 {
				toc = append(toc, heading{id, strings.ReplaceAll(text, "`", "")})
			}
			if n > 1 { // the page has its own h1
				fmt.Fprintf(&b, "<h%d id=\"%s\">%s</h%d>\n", n, id, inline(text), n)
			}
			i++
		case strings.HasPrefix(l, "|"):
			b.WriteString("<div class=\"table\" tabindex=\"0\"><table>\n<thead><tr>")
			for _, c := range cells(l) {
				b.WriteString("<th>" + inline(c) + "</th>")
			}
			b.WriteString("</tr></thead>\n<tbody>\n")
			for i += 2; i < len(lines) && strings.HasPrefix(lines[i], "|"); i++ {
				b.WriteString("<tr>")
				for _, c := range cells(lines[i]) {
					b.WriteString("<td>" + inline(c) + "</td>")
				}
				b.WriteString("</tr>\n")
			}
			b.WriteString("</tbody></table></div>\n")
		case strings.HasPrefix(l, "- ") || reNum.MatchString(l):
			tag, ordered := "ul", reNum.MatchString(l)
			if ordered {
				tag = "ol"
			}
			b.WriteString("<" + tag + ">\n")
			for i < len(lines) && (ordered && reNum.MatchString(lines[i]) || !ordered && strings.HasPrefix(lines[i], "- ")) {
				item := lines[i][strings.Index(lines[i], " ")+1:]
				for i++; i < len(lines) && strings.HasPrefix(lines[i], "  "); i++ {
					item += " " + strings.TrimSpace(lines[i])
				}
				b.WriteString("<li>" + inline(item) + "</li>\n")
			}
			b.WriteString("</" + tag + ">\n")
		default:
			para := []string{l}
			for i++; i < len(lines) && strings.TrimSpace(lines[i]) != "" && !isBlockStart(lines[i]); i++ {
				para = append(para, lines[i])
			}
			b.WriteString("<p>" + inline(strings.Join(para, " ")) + "</p>\n")
		}
	}
	return b.String(), toc
}

var keywords = map[string]map[string]bool{
	"go": words("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota string int int64 bool error any byte"),
	"js": words("function return if else const let var true false null new"),
	"sh": words("if then else fi for do done case esac while in function export set exit echo cd"),
}

func words(s string) map[string]bool {
	m := map[string]bool{}
	for _, w := range strings.Fields(s) {
		m[w] = true
	}
	return m
}

// highlight colours comments, strings, keywords and numbers. Four things are enough to read by.
func highlight(lang, src string) string {
	if lang == "" {
		return html.EscapeString(src)
	}
	comment := map[string]string{"go": "//", "js": "//", "sh": "#", "ini": "#", "nginx": "#"}[lang]
	kw := keywords[lang]
	var b strings.Builder
	span := func(class, s string) {
		b.WriteString(`<span class="` + class + `">` + html.EscapeString(s) + `</span>`)
	}
	r := []rune(src)
	isWord := func(c rune) bool { return unicode.IsLetter(c) || unicode.IsDigit(c) || c == '_' }
	for i := 0; i < len(r); {
		c := r[i]
		lineStart := i == 0 || r[i-1] == '\n'
		rest := string(r[i:min(i+2, len(r))])
		switch {
		case comment != "" && strings.HasPrefix(rest, comment) && (lineStart || unicode.IsSpace(r[i-1])),
			lang == "ini" && c == ';' && lineStart:
			j := i
			for j < len(r) && r[j] != '\n' {
				j++
			}
			span("c", string(r[i:j]))
			i = j
		case lang == "ini" && c == '[' && lineStart:
			j := i
			for j < len(r) && r[j] != '\n' {
				j++
			}
			span("k", string(r[i:j]))
			i = j
		case c == '"' || c == '`' && lang == "go" || c == '\'' && lang != "" && lang != "ini":
			j := i + 1
			for j < len(r) && r[j] != c {
				if r[j] == '\\' && c != '`' {
					j++
				}
				j++
			}
			j = min(j+1, len(r))
			span("s", string(r[i:j]))
			i = j
		case isWord(c):
			j := i
			for j < len(r) && isWord(r[j]) {
				j++
			}
			w := string(r[i:j])
			switch {
			case kw[w]:
				span("k", w)
			case unicode.IsDigit(c):
				span("n", w)
			case lang == "go" && j < len(r) && r[j] == '(':
				span("f", w)
			default:
				b.WriteString(html.EscapeString(w))
			}
			i = j
		default:
			b.WriteString(html.EscapeString(string(c)))
			i++
		}
	}
	return b.String()
}
