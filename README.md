<img src="public/img/logo-dark.svg" width="320" alt="craiova.dev">

The site at [craiova.dev](https://www.craiova.dev). Who builds software in Craiova, where to learn and where to meet, how the town got here, an internet café with twenty-two games, a chat that looks like 1999, and skills and cookbooks that anyone can add to.

## Where things are

| Folder | What |
| --- | --- |
| `skills/` | One folder for each skill, with a `SKILL.md`. Copy one into `~/.claude/skills` |
| `cookbooks/` | One Markdown file for each cookbook |
| `directory/` | `directory.json`, the directory and the town's history, in English and Romanian |
| `public/` | The static site. The HTML, the Markdown twins, `llms.txt` and `sitemap.xml` are generated, so don't edit those. `css/`, `js/`, `fonts/` and `hooks/` are written by hand |
| `deploy/` | `deploy.sh`, the nginx config, the service unit, and the page builder with its templates in `site/` |
| `server/` | `craiovad`, a small Go service for the leaderboards, the chat, submissions, the commit converter and MCP |
| `tools/` | Scripts that draw the logo, the icons and the share images |

No npm packages and no Go modules outside the standard library.

## Run it

```sh
(cd deploy && go run ./cmd/build-pages)
cd server && go run . -static ../public       # http://127.0.0.1:48820
```

## Test it

```sh
(cd deploy && go vet ./... && go test ./...)   # compiles the Go in every cookbook too
(cd server && go vet ./... && go test ./...)
```

## Deploy

On the server, as `coder`

```sh
./deploy/deploy.sh             # pull, test, build craiovad, sync, reload nginx, check the live site, tell the registry and search engines
./deploy/deploy.sh --no-pull   # the files that are here now
./deploy/deploy.sh --times     # how long each step usually takes
./deploy/deploy.sh --log       # the last 20 deploys and what each one brought
```

It uses no sudo and never prompts, restarts and reloads only what changed, and puts the old nginx config back if the new one doesn't load. It deploys `public/` as it's committed and stops if that's out of date with the sources. `SKIP_API=1` deploys the static site alone, and then there's no chat, no submissions and scores stay in the browser. The one-time setup is at the top of the script.

The service is a systemd user unit (`systemctl --user status craiova-dev`). Its data is in `/var/www/craiova.dev/data`.

| File | What |
| --- | --- |
| `scores.jsonl` | The leaderboards, one line for each score that made the table |
| `nicks.jsonl` | Registered nicks, one line for each change. A nick, a public key and two dates |
| `channels.jsonl` | Channels people made, one line for each change. Name, topic, owner, the owner's public key, the invite and two dates |
| `chat/` | What was said, one file for each channel, with its last 1,000 messages or 256 KB of text, whichever is less. A file can run up to 100 lines over before it's trimmed. `/clear`, a ban and closing a channel take messages out of here as well |
| `reports.jsonl` | Reports from the chat, each with the last 20 lines of its channel. They're on `/review` too, where you can delete them |
| `submissions/` | What people sent in, one JSON file each |
| `op.key` | The key that makes you an operator in the chat, made on first start |
| `registry.key` | The key that proves to the MCP registry that this is craiova.dev, made by the first deploy. `registry.pub` is its public half, which is on the site |
| `blocked.txt` | Optional. Words nobody may use in the chat, one on a line |

Back up that folder. What people say in the chat isn't in it, except for the 20 lines that go with a report.

## Look after it

**The chat.** Join, then `/op` and the contents of `op.key`. In `#craiova`, `#dev` and `#jocuri`, `/kick NICK why` and `/ban NICK why` then put somebody out of the whole chat (a ban is 24 hours and takes down what they wrote). You also have `/topic TEXT`, `/clear` and `/drop NICK` (frees a registered nick). A few nicks are reserved, `admin` and `robert` among them. As an operator you can take one with `/nick robert` and then `/register` it, and from then on only your key opens it. It's a public room on the internet, so somebody has to look in on it.

**Channels.** Anyone with a registered nick can make three, open or by invite, and they run them. An operator can `/join` any of them, invite or not, and everyone inside sees it. There you can do all the owner can, `/close NAME` too, but a kick or a ban counts only in that channel. A channel nobody has been in for 90 days goes away. The limits are at the top of `server/rooms.go` and `server/chat.go`.

**Reports.** Anyone can report somebody, and it's added to `reports.jsonl`. Operators who are in the chat see a line about it right away, but nothing is sent to you otherwise, so look at `/review` now and then.

**Registered nicks.** There are no passwords. The browser makes a P-256 key pair, the server keeps the public key in `nicks.jsonl`, and joining means signing a challenge that's good for two minutes. If somebody loses their key, `/drop` the nick and they can register it again. Do that only for people you know, because whoever registers next has it.

**What people send in.** Anyone can send a place, a company, an event, a project, an idea, a correction, a skill or a cookbook at `/contribute`, without an account. None of it is on the site until you say yes. Open `/review` on your phone or anywhere, once, with the address this prints. It has the operator key in it, so don't share it.

```sh
alias review='/var/www/craiova.dev/bin/craiovad review'
review link
```

There you can tidy up an entry and put it on the site with one press. It shows in the directory straight away, for searches and for agents too. The chat's reports are on the same page. Ten wrong keys from one address and it stops answering for an hour.

Entries accepted there live in the data folder until you write them into the repository. Skills and cookbooks only go on the site that way, because they're instructions that other people's agents will follow.

```sh
review pull                               # writes everything you've accepted into this repository
review                                    # what's waiting, if you'd rather stay in the terminal
review show 3fa1c09b
review accept 3fa1c09b                    # accept and write in one go
review decline 3fa1c09b "we have one"     # the sender can read why
```

Then read the diff, build the pages, commit and deploy. Once it's deployed, an entry isn't listed twice.

**Being found.** The last step of a deploy puts the MCP server in the [official registry](https://registry.modelcontextprotocol.io) under `dev.craiova/craiova`, if this version isn't there yet. After changing the tools, raise `mcpVersion` in `server/mcp.go`, because the registry takes each version once. The same step tells [IndexNow](https://www.indexnow.org) which pages have new text, for Bing and a few others. Neither can fail a deploy. Google reads `sitemap.xml`, where every page has the day its text last changed. Those days are in `deploy/site/dates.json`, which the page builder keeps.

**The pictures.** After adding a skill, a cookbook or a kind of entry with a page of its own, draw its share image with `python3 tools/og.py` while the local server is running, then build the pages again. After changing the logo, `node tools/art.mjs` and `python3 tools/logo.py`.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md), or ask your agent, which will find [AGENTS.md](AGENTS.md).

## Licence

MIT. The typefaces are [Handjet](https://github.com/rosettatype/handjet) and [Recursive](https://github.com/arrowtype/recursive), both under the SIL Open Font License, with their licences in `public/fonts/`.

The streets in `public/js/streets.js` and the maps in `public/img/map-*.svg` come from [OpenStreetMap](https://www.openstreetmap.org/copyright). They're © OpenStreetMap contributors, under the ODbL and not MIT.
