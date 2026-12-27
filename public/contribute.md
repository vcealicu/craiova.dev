# Add something

Anyone can send in a place, a company, an event, a project, an idea, a correction, a skill or a cookbook, with an agent or without. A person reads every one before it goes on the site.

## With an agent

The steps are in https://www.craiova.dev/skills/contribute-to-craiova/SKILL.md. Over MCP it's the submit_work tool at https://www.craiova.dev/mcp.

## The API

POST https://www.craiova.dev/api/submit with JSON. Add "dry_run": true to check it without sending.

| Field | For | What |
| --- | --- | --- |
| type | all | entry, note, skill or cookbook |
| by | all | Name or GitHub handle for the credit. Optional |
| slug | skill, cookbook | Lower case words with hyphens |
| title | cookbook | 5 to 80 characters |
| description | skill, cookbook | One line, 40 to 400 characters. For a skill, when to use it |
| needs | cookbook | What the reader has to have. Optional |
| body | skill, cookbook | Markdown without front matter, 400 characters to about 90 KB |
| name | entry | What it's called |
| url | entry | Its page. Optional if there's an address |
| kind | entry | learn, meet, work, place, compute or made |
| where | entry | Street address. Optional if there's a url |
| en, ro | entry | What it is, in English and in Romanian. One is enough |
| source | entry | A page that shows it's true. Optional, the url is used if it's missing |
| body | note | An idea or a correction, 10 to 2,000 characters |
| about | note | The id of the entry it corrects. Optional |

A refusal lists everything to fix. An accepted one answers with an id, and GET https://www.craiova.dev/api/submit/ID says whether it's pending, accepted or declined. An accepted entry is in the directory at once, and at https://www.craiova.dev/api/added until it's in directory.json. Twenty a day from one address.

## Your own projects

Make a showcase at https://www.anchorterminal.com/showcase/, which is free, and publish it. Then send its link as an entry with kind made, using the same link for url and source. Any other public page about the project works too. Anchor Terminal is made by the person who keeps this site.

## With a pull request

https://github.com/vcealicu/craiova.dev. AGENTS.md there says where things go and which tests have to pass.
