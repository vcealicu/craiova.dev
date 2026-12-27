# Commit like an Oltean

In Oltenia the perfectul simplu is the past tense for something done today, so it fits a commit message. "am reparat bug-ul" becomes "reparai bug-ul".

## Convert one

```sh
curl 'https://www.craiova.dev/api/oltean?t=am+reparat+bug-ul'
```

The answer is JSON with in and out, and t takes 1,000 bytes. Over MCP it's the to_oltean tool at https://www.craiova.dev/mcp

## The Git hook

```sh
curl -fsSL -o .git/hooks/prepare-commit-msg https://www.craiova.dev/hooks/prepare-commit-msg && chmod +x .git/hooks/prepare-commit-msg
```

It's under 90 lines of Perl and runs on your machine without calling this site.

## The endings

| | a repara | a citi | a face | a șterge |
| --- | --- | --- | --- | --- |
| eu | reparai | citii | făcui | ștersei |
| tu | reparași | citiși | făcuși | șterseși |
| el, ea | repară | citi | făcu | șterse |
| noi | repararăm | citirăm | făcurăm | șterserăm |
| voi | repararăți | citirăți | făcurăți | șterserăți |
| ei, ele | reparară | citiră | făcură | șterseră |

It goes by endings and a short list of exceptions, so it gets a word wrong now and then.
