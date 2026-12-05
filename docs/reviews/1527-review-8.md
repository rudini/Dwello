# Review 8 zu #1527 (PR #1539), Delta 8d85f5b..9f7e68b

| ID | Schwere | Datei:Zeile | Befund |
|----|---------|-------------|--------|
| C-20 | Minor | tools/fitness/fitness.test.ts:526-533 | Der neue Test deckt nicht ab, dass eine Strafe ohne Gegenstück auf der Basis blockiert (`?? 0` in `fitness.ts:220`). Wird `?? 0` zu `?? Infinity`, bleibt der Test grün. Das ist genau der Fall, nach dem der Auftrag fragt: eine Strafe, die fallow auf der Basis weglässt, weil sie dort 0 ist. Fehlen die `penalties` auf einer Seite, greift der bestehende Test in Zeile 518 nur für den Fall, dass beide Seiten keine haben. |

Keine Blocker und keine Major.

Geprüft:
- Merges 12ff03a und 9ae8bb3: 12ff03a hat keinen Remerge-Diff, ist also ohne Konflikt. 9ae8bb3 löst nur `messages/{de,fr,it,en}.json`. Die Blöcke `settings_administrator_*`/`invite_*` und `contracts_deposit_*` sind beide erhalten.
- Schlüssel: Jede Datei hat 2829 Schlüssel, alle vier denselben Satz, ohne Duplikate, und das JSON ist gültig. Gegenüber `main` (bb3f688) fehlen nur `audit_privacy_demo` und `demo_notice_key`, und kein Schlüssel des Branches (8d85f5b) fehlt. Jede Zeile des Branches steht unverändert in HEAD. Die Zeilen von `main`, die in HEAD anders lauten (`login_password_forgot`, `privacy_*`, `terms_*`), hat `main` seit der Merge-Basis 29e7e69 nicht geändert, also gilt dort zu Recht der Wert des Branches.
- 0861a5b: Die Datei ist nur umbenannt (Inhalt unverändert). Die Nummer 0051 folgt auf `0050_contract_deposit.sql`, und `0050_contract_deposit.sql` berührt `users` nicht. Ausserhalb von `docs/reviews` verweist nichts mehr auf `0050_users`. `withoutDescriptions` filtert mit `endsWith`, der neue Name ist eindeutig.
- 9f7e68b: `onlyCoupling` verlangt `penalties` auf beiden Seiten, sonst blockiert der Rückgang wie bisher. Eine neue Strafe auf HEAD zählt gegen 0. Ein Wert, der keine Zahl ist (NaN, ein Objekt), lässt den Vergleich scheitern und blockiert also. Eine Strafe, die auf HEAD fehlt, wird übergangen, und das ist richtig, weil fallow sie dann nicht abzieht. Die Prüfungen von Wartbarkeit, XS, neuen Dateien und Ratchet sind unverändert. Die Doku in `fitness-functions.md:20` beschreibt die Regel richtig.

## Nicht bestätigt

- Vom Aufrufer gemeldet, nicht selbst ausgeführt:
  - `fitness --base origin/main --structure`: 0 Fehler (Health 86.9 → 86.7, nur Kopplung).
  - lint und check.
  - `vitest --changed origin/main`: 1443 bestanden.
  - Backend `migrations.pg` und `users.pg`: 81 bestanden.
- Form von fallows `health_score.penalties`: Der Worktree hat kein `node_modules`, und `structure.ts:8` typisiert `penalties` nicht. Folgende Annahmen beruhen deshalb auf dem gemeldeten Lauf des Aufrufers:
  - dass der Schlüssel `coupling` heisst und die Werte Zahlen sind;
  - dass der Score gleich 100 minus der Summe der Strafen ist. Nur dann ist «keine andere Strafe steigt» gleichbedeutend mit «die Kopplung erklärt den Rückgang». Der Code prüft nicht, ob der Anstieg der Kopplung den Rückgang deckt.
- Ob `Gate change approved: #1533` im Text des PR steht und ob #1533 die Regel so entschieden hat: Weder der PR noch das Issue sind gelesen, gelesen ist nur die Commit-Nachricht.
- Dass der neue Test rot war: Die Commit-Nachricht sagt es. Beim Lesen fällt der erste `expect` ohne die Änderung (Rückgang von 86.9 auf 86.7 ergibt `structure-health`).
