# Code-Review deps #1485, Runde 1 (25f1794..4ad6898)

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| – | – | – | Keine Befunde. |

Geprüft: Es ändern sich nur die vier Dateien `package.json`, `bun.lock`, `backend/package.json` und `backend/bun.lock`. Die Blöcke `scripts` sind unverändert, die Diff-Hunks beginnen erst bei `dependencies` (package.json:40, backend/package.json:39). In beiden `package.json` stimmen die `workspaces`-Abschnitte der Lockfiles Zeile für Zeile mit den Abhängigkeiten überein. pdfkit steht überall auf 0.20.2 (backend/package.json:45, backend/bun.lock:14 und :303). Die Abhängigkeiten von pdfkit 0.20.2 sind unverändert, und es gibt weder einen 0.21-Eintrag noch einen neuen transitiven Eintrag aus dessen Baum. In beiden Manifesten gibt es nur Minor- und Patch-Sprünge. Die transitiven Major-Sprünge (minimatch 11 über @eslint/config-array, obug 3, linkify-it 6 und uc.micro 3 über mailparser (nur dev), devalue 6 verschachtelt unter svelte) betreffen keinen direkten Import im Repo (grep in src, backend/src, tools, tests, scripts). @ts-morph/common behält minimatch 10 verschachtelt. Commit-Betreff `chore(build): bump deps group, keep pdfkit 0.20`: 47 Zeichen, Conventional Commits, Imperativ, ohne Punkt. Der Body nennt den Grund für pdfkit und #1492.

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt: `bun install --frozen-lockfile` (root), `bun run lint`, `bun run check`, Backend `bun run type-check`, `bunx vitest run`, Backend `api-docs.pg.test.ts` (5 pass). Die volle Backend-Suite lief beim Auftrag noch, ihr Ergebnis fehlt.
- `backend/bun.lock`:113: Die Abhängigkeit `@swc/helpers` von fontkit (im Baum von pdfkit) steigt von 0.5.18 auf 0.5.24 und braucht kein tslib mehr. Ob die PDF-Erzeugung (Abrechnungen, QR-Rechnung) im gebündelten Backend damit läuft, zeigt nur die noch laufende Backend-Suite bzw. der Docker-/`bun run build`-Start. Gelesen wurde nur das Lockfile.
- fallow 3.40 auf 3.50 (`package.json`, `bun.lock`:586): Das ist das Werkzeug des Commit-Gates und von `ci.yml`:281. Das Paket `fallow-type-aware` fällt weg, im Repo verweist nichts darauf (grep). Ob `fallow audit` mit 3.50 in CI dasselbe Urteil fällt, ist nicht geprüft, nur dass der Commit durch den Hook kam.
- `bun.lock`: `eslint-plugin-svelte` bekommt zusätzlich ein verschachteltes `svelte-eslint-parser@1.13.0` (mit eigenem eslint-scope 8 und espree 10), obwohl das hochgezogene 1.12.0 dessen `^1.10.1` erfüllt. Laut Bericht ist Lint grün, deshalb ist das kein Befund. Ob die Lockfile-Auflösung so beabsichtigt ist, wurde nicht geprüft.
- Die Zahl «29 of its 30 updates» im Commit-Body wurde nicht mit PR #1485 abgeglichen (kein Netzzugriff verwendet). Gezählt sind 31 Manifest-Einträge, jose und @types/node kommen in beiden Verzeichnissen vor. Das passt zu 29 verschiedenen Paketen plus pdfkit.
