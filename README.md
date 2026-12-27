<img src="public/img/logo-dark.svg" width="320" alt="craiova.dev">

The site at [craiova.dev](https://www.craiova.dev). Who builds software in Craiova, where to learn and where to meet, how the town got here, an internet café with thirteen games, a chat that looks like 1999, and skills and cookbooks that anyone can add to.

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
./deploy/deploy.sh             # pull, test, build craiovad, sync, reload nginx, check the live site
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
| `reports.jsonl` | Reports from the chat, each with the last 20 lines of its channel. Delete them when you're done |
| `submissions/` | What people sent in, one JSON file each |
| `op.key` | The key that makes you an operator in the chat, made on first start |
| `blocked.txt` | Optional. Words nobody may use in the chat, one on a line |

Back up that folder. What people say in the chat isn't in it, except for the 20 lines that go with a report.

## Look after it

**The chat.** Join, then `/op` and the contents of `op.key`. In `#craiova`, `#dev` and `#jocuri`, `/kick NICK why` and `/ban NICK why` then put somebody out of the whole chat (a ban is 24 hours and takes down what they wrote). You also have `/topic TEXT`, `/clear` and `/drop NICK` (frees a registered nick). A few nicks are reserved, `admin` and `robert` among them. As an operator you can take one with `/nick robert` and then `/register` it, and from then on only your key opens it. It's a public room on the internet, so somebody has to look in on it.

**Channels.** Anyone with a registered nick can make three, open or by invite, and they run them. An operator can `/join` any of them, invite or not, and everyone inside sees it. There you can do all the owner can, `/close NAME` too, but a kick or a ban counts only in that channel. A channel nobody has been in for 90 days goes away. The limits are at the top of `server/rooms.go` and `server/chat.go`.

**Reports.** Anyone can report somebody, and it's added to `reports.jsonl`. Operators who are in the chat see a line about it right away, but nothing is sent to you otherwise, so read the file now and then (`tail -n 5 /var/www/craiova.dev/data/reports.jsonl`).

**Registered nicks.** There are no passwords. The browser makes a P-256 key pair, the server keeps the public key in `nicks.jsonl`, and joining means signing a challenge that's good for two minutes. If somebody loses their key, `/drop` the nick and they can register it again. Do that only for people you know, because whoever registers next has it.

**Submissions.** Nothing sent in shows up on the site by itself.

```sh
alias review='/var/www/craiova.dev/bin/craiovad review'
review                                    # what's waiting
review show 3fa1c09b
review accept 3fa1c09b                    # writes it into this repository
review decline 3fa1c09b "we have one"     # the sender can read why
```

Run `accept` from the repository, then build the pages, commit and deploy. Read the diff before you commit, because a skill is instructions that other people's agents will follow.

**The pictures.** After adding a skill or a cookbook, draw its share image with `python3 tools/og.py` while the local server is running, then build the pages again. After changing the logo, `node tools/art.mjs` and `python3 tools/logo.py`.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md), or ask your agent, which will find [AGENTS.md](AGENTS.md).

## Licence

MIT. The typefaces are [Handjet](https://github.com/rosettatype/handjet) and [Recursive](https://github.com/arrowtype/recursive), both under the SIL Open Font License, with their licences in `public/fonts/`.
