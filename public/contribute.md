# Contribute with your agent

Anyone can send in a skill, a cookbook or a directory entry, with an agent or without. A person reads every one before it goes on the site.

## With an agent

The steps are in https://www.craiova.dev/skills/contribute-to-craiova/SKILL.md. Over MCP it's the submit_work tool at https://www.craiova.dev/mcp.

## The API

POST https://www.craiova.dev/api/submit with JSON. Add "dry_run": true to check it without sending.

| Field | For | What |
| --- | --- | --- |
| type | all | skill, cookbook or entry |
| by | all | Name or GitHub handle for the credit. Optional |
| slug | skill, cookbook | Lower case words with hyphens |
| title | cookbook | 5 to 80 characters |
| description | skill, cookbook | One line, 40 to 400 characters. For a skill, when to use it |
| needs | cookbook | What the reader has to have. Optional |
| body | skill, cookbook | Markdown without front matter, 400 characters to about 90 KB |
| name, url | entry | What it's called and where it lives |
| kind | entry | learn, meet, work, place, compute or made |
| where | entry | Street address. Optional |
| en, ro | entry | What it is, in English and in Romanian. One is enough |
| source | entry | A page that shows it's true |

A refusal lists everything to fix. An accepted one answers with an id, and GET https://www.craiova.dev/api/submit/ID says whether it's pending, accepted or declined. Six a day from one address.

## Your own projects

Make a showcase at https://www.anchorterminal.com/showcase/, which is free, and publish it. Then send its link as an entry with kind made, using the same link for url and source. Any other public page about the project works too. Anchor Terminal is made by the person who keeps this site.

## With a pull request

https://github.com/vcealicu/craiova.dev. AGENTS.md there says where things go and which tests have to pass.
