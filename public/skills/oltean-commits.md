---
name: oltean-commits
description: Use when the user wants Git commit messages in Oltenian Romanian, in the perfectul simplu (reparai, ștersei, făcui). For repos in Craiova, or for anyone who misses it.
---

# Commit like an Oltean

Standard Romanian says "am reparat". In Oltenia the thing you did today is in the perfectul simplu, so it's "reparai". It's shorter, it's the past tense, and it's about something that happened just now, which makes it the correct tense for a commit.

## Rules

1. First person singular, perfectul simplu, no pronoun. `reparai login-ul`.
2. Only for what was done today. Older history is "am reparat", because it no longer counts as recent.
3. Under 60 characters. Keep identifiers, file names and error text as they are.
4. Technical nouns stay in English with a Romanian article and a hyphen (`bug-ul`, `deploy-ul`, `cache-ul`).
5. If the repo uses Conventional Commits, keep the prefix. `fix: reparai cache-ul`.
6. Diacritics with a comma below (ș, ț), never the cedilla.

## Endings

| Participle | First person | Example |
| --- | --- | --- |
| -at | -ai | adăugat, adăugai |
| -it | -ii | citit, citii |
| -ut | -ui | făcut, făcui |
| -ât | -âi | coborât, coborâi |
| -s | -sei | șters, ștersei |
| -pt | -psei | rupt, rupsei |

The ones that don't follow the table are fost (fusei), dat (dădui), stat (stătui), spart (spărsei), tras (trăsei) and rămas (rămăsei).

## Examples

- `adăugai testele pe care le promisei ieri` is wrong. Yesterday is "le-am promis".
- `ștersei node_modules și instalai din nou`
- `făcui rollback la deploy-ul de vineri`
- `mutai config-ul în env`

There's a converter at https://www.craiova.dev/api/oltean?t=am%20reparat%20bug-ul and it's used by the `prepare-commit-msg` hook at https://www.craiova.dev/hooks/prepare-commit-msg.
