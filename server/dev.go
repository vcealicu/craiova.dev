package main

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
)

var (
	reVersioned = regexp.MustCompile(`^/v/[0-9a-f]+/`)
	reTerminal  = regexp.MustCompile(`(?i)^(curl|wget|httpie)/`)
)

// devSite does what deploy/nginx.conf does, near enough to work on the site without nginx.
func devSite(root string) http.Handler {
	exists := func(p string) bool {
		st, err := os.Stat(filepath.Join(root, filepath.FromSlash(p)))
		return err == nil && !st.IsDir()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := path.Clean("/" + r.URL.Path)
		if strings.Contains(p, "/.") && !strings.HasPrefix(p, "/.well-known/") {
			http.NotFound(w, r)
			return
		}
		if reVersioned.MatchString(p) {
			p = "/" + reVersioned.ReplaceAllString(p, "")
		}
		if p == "/register" || p == "/ro/register" {
			http.Redirect(w, r, strings.TrimSuffix(p, "register")+"chat#register", http.StatusFound)
			return
		}
		if p == "/" && reTerminal.MatchString(r.UserAgent()) {
			p = "/term.txt"
		}
		if p == "/" || p == "/ro" {
			p = strings.TrimSuffix(p, "/") + "/index"
		}
		if strings.Contains(r.Header.Get("Accept"), "text/markdown") && exists(p+".md") {
			p += ".md"
		}
		for _, try := range []string{p, p + ".html"} {
			if exists(try) {
				if strings.HasSuffix(try, ".md") {
					w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
				}
				w.Header().Set("Cache-Control", "no-store")
				w.Header().Set("Vary", "Accept, User-Agent")
				b, err := os.Open(filepath.Join(root, filepath.FromSlash(try)))
				if err != nil {
					break
				}
				defer b.Close()
				st, err := b.Stat()
				if err != nil {
					break
				}
				http.ServeContent(w, r, try, st.ModTime(), b)
				return
			}
		}
		page, err := os.ReadFile(filepath.Join(root, "error", "404.html"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusNotFound)
		w.Write(page)
	})
}
