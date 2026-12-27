# Commit ca-n Oltenia

În Oltenia perfectul simplu e timpul pentru ce-ai făcut azi, deci se potrivește la un commit. „am reparat bug-ul” devine „reparai bug-ul”.

## Convertește unul

```sh
curl 'https://www.craiova.dev/api/oltean?t=am+reparat+bug-ul'
```

Răspunsul e JSON, cu in și out, iar t ia 1.000 de bytes. Prin MCP e unealta to_oltean de la https://www.craiova.dev/mcp

## Hook-ul de Git

```sh
curl -fsSL -o .git/hooks/prepare-commit-msg https://www.craiova.dev/hooks/prepare-commit-msg && chmod +x .git/hooks/prepare-commit-msg
```

Sunt sub 90 de linii de Perl și rulează la tine, fără să cheme site-ul ăsta.

## Terminațiile

| | a repara | a citi | a face | a șterge |
| --- | --- | --- | --- | --- |
| eu | reparai | citii | făcui | ștersei |
| tu | reparași | citiși | făcuși | șterseși |
| el, ea | repară | citi | făcu | șterse |
| noi | repararăm | citirăm | făcurăm | șterserăm |
| voi | repararăți | citirăți | făcurăți | șterserăți |
| ei, ele | reparară | citiră | făcură | șterseră |

Merge după terminații și o listă scurtă de excepții, deci din când în când greșește un cuvânt.
