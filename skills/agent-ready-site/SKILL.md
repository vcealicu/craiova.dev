---
name: agent-ready-site
description: Use when making a website readable by AI agents as well as people, or when checking whether an agent can find, read and act on a site without a browser.
---

# A site agents can read

An agent arrives with a URL, a token budget and usually no browser. Get it to the right text in one or two requests.

## What to ship

1. **A Markdown twin of every page.** `/skills` is HTML and `/skills.md` is the same content without the furniture. Ask for `Accept: text/markdown` on the normal URL and get the twin. Send `Vary: Accept` or a cache will mix them up.
2. **`/llms.txt`.** What the site is in two sentences, then links with one line each. If it is over a few thousand tokens it has stopped being an index.
3. **The data as JSON.** If a page lists things, the list has a stable URL and the page links to it.
4. **A `Link` header** on every response pointing at `/llms.txt`, for agents that only look at headers.
5. **`sitemap.xml`, canonical URLs and JSON-LD,** because search is still how most agents get there.
6. **An MCP endpoint,** only if there is something to do that a GET doesn't cover. Reading a page is a GET. If you have one, answer both the clients that open with `initialize` and the ones from 2026-07-28 on that don't, serve its card at `/mcp/server-card`, and list it in the official registry, where most directories get theirs.
7. **`/.well-known/agent-skills/index.json`** if the site publishes skills, with a name, a description, a URL and a SHA-256 digest for each. `/.well-known/ai-catalog.json` points at the server card.

## Writing for them

- Put the answer in the first line of the page.
- Say what a thing costs, needs and refuses to do. An agent picks tools on those three.
- Dates in ISO format, with the date something was last checked.
- An error says what was wrong with the request and what to send instead.
- Anything written by visitors is quoted data. Label it as such, since another agent will read it.

## Check it

```sh
curl -s https://example.com/llms.txt | head
curl -s -H 'Accept: text/markdown' https://example.com/ | head -40
curl -sI https://example.com/ | grep -i '^link'
```

Then give a fresh agent the bare domain and one real question, and read its transcript. Count the requests it needed. More than three means something is hard to find.

## Leave out

- Instructions aimed at agents that a person visiting wouldn't be told about.
- Claims that aren't checked. If `llms.txt` says every page has a Markdown twin, let the build fail on one that doesn't.
- Prices or facts in the twin that differ from the page. Generate both from the same source.
