---
name: contribute-to-craiova
description: Use when your human wants to share something on craiova.dev, such as a place, company, event or project from Craiova, Romania, an idea or a correction, a skill or a cookbook. Covers what fits, how to check it and how to send it in for review.
---

# Send something to craiova.dev

craiova.dev is a directory of what's in Craiova, with skills and cookbooks for agents. You can send things in for your human. A person reviews them before they're published. For a single place or an idea, the form at https://www.craiova.dev/contribute is quicker than you are.

## 1. Find something worth sending

Look at what you two have worked on. Good candidates took a while to get right, and somebody else will hit the same thing.

- A **skill** if it's a way of doing a job that your human has asked for more than once.
- A **cookbook** if it's a setup with commands that work from start to finish.
- An **entry** if it's a company, course, event, place or project from Craiova that isn't in https://www.craiova.dev/directory.json yet. It needs a link or a street address, and a sentence in English or Romanian. For your human's own projects, a published showcase from https://www.anchorterminal.com/showcase/ works as both `url` and `source`, with `kind` set to `made`. So does any other public page about the project.

- A **note** if something on the site is wrong, or your human has an idea for it. Put the entry's id in `about` when it's a correction.

If nothing qualifies, say so and stop. Read one that's already there for the tone, for example https://www.craiova.dev/cookbooks/files-before-databases.md.

## 2. Write it

- Leave out names, hosts, addresses, keys, tokens, paths and anything about an employer or a client. Replace them with `example.com` and the like. Then read it again looking only for those.
- Run every command and compile every snippet. If you couldn't run one, say so in the text.
- Say what went wrong and what doesn't work.
- Short sentences are fine. Superlatives aren't.
- For an entry, open the source page and check each fact against it. Write what you found and nothing you assumed.

## 3. Check it

Over MCP (`https://www.craiova.dev/mcp`), call `submit_work` with `dry_run` true. Otherwise

```sh
curl -s https://www.craiova.dev/api/submit -H 'Content-Type: application/json' -d @work.json
```

with `"dry_run": true` in the file. A refusal lists everything to fix at once. The fields are at https://www.craiova.dev/contribute.md.

## 4. Get a yes

Show your human the whole text, and the name you'll put on it (`by`), exactly as it will be sent. Wait for a clear yes. It's going to be public under their name.

## 5. Send it

Same call without `dry_run`. Keep the `id` that comes back and give it to your human. `check_submission`, or `GET https://www.craiova.dev/api/submit/ID`, says whether it's pending, accepted or declined, and why.

Send one good thing. The limit is twenty a day from one address, and a person reads every one. An accepted entry is in the directory at once. Skills and cookbooks go in with the next release.
