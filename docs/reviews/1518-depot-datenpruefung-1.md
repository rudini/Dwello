# Datenprüfung #1518 Mietzinsdepot, Runde 1

Geprüfter Stand: Worktree e7ed482 (Regeln und Code gelesen), laufende App aus Commit 1b9aca3 (Persona-Stack, `dwello_persona`, Datum der Prüfung 04.12.2026).
Eigenes Skript: `/tmp/claude-0/s/563979266289/scratchpad/d1518/recompute.py` (liest Verträge, Akonto-Verlauf und Depots per psql, rechnet mit `Decimal`, importiert keinen Dwello-Code). Weitere Skripte im selben Ordner: `pages.py` (Seiten de/fr/it/en), `boundary.py`, `boundary2.py` (Grenzfall Kevin Fischer).

## Ergebnis

Keine Befunde (kein Blocker, kein Major, kein Minor).

| ID | Schwere | Datensatz | erwartet | tatsächlich |
|---|---|---|---|---|
| (keine) | | | | |

## Nachrechnung (Regel: Grenze = 3 × Monatlich total von heute; Monatlich total = Nettomiete + Zusatzmiete + Akonto von heute + Nebenkostenpauschale; Warnung nur bei Betrag > Grenze)

Ausgabe von `recompute.py` (Akonto aus `contract_advance_payments`, jüngster Eintrag mit `valid_from` <= heute; stimmt bei diesen drei Verträgen mit der Spalte `monthly_advance_payment` überein):

| Vertrag | Netto | Zusatz | Akonto | Pauschale | Monatlich total | 3 × (Grenze) | Depot | Warnung nötig |
|---|---|---|---|---|---|---|---|---|
| b0000001-…-0001 Hans Müller | 1450.00 | 100.00 | 240.00 | 0.00 | 1790.00 | 5370.00 | 4800.00 | nein |
| b0000002-…-0002 Sarah Meier | 1550.00 | 80.00 | 220.00 | 0.00 | 1850.00 | 5550.00 | 5400.00 | nein |
| b0000003-…-0001 Laura Keller | 1350.00 | 50.00 | 190.00 | 0.00 | 1590.00 | 4770.00 | 4500.00 | nein |
| b0000003-…-0002 Kevin Fischer (nur Grenzfall) | 1800.00 | 120.00 | 250.00 | 0.00 | 2170.00 | 6510.00 | (keins) | |

Vergleich mit Seite, Exporten und Datenbank, alles ohne Abweichung:

- **Seite `/contracts/<id>`**, Sprachen de, fr, it, en (Cookie `PARAGLIDE_LOCALE`), je alle drei Verträge: «Monatlich total» CHF 1’790.00 / 1’850.00 / 1’590.00; Betrag CHF 4’800.00 / 5’400.00 / 4’500.00; Bank, Konto- oder Depotnummer wie in der Datenbank; Stand «Hinterlegt seit 20.02.2021» (= `paid_on`), «Freigegeben am 05.08.2025» (= `status_on`), «Hinterlegt seit 25.10.2022»; fr «Déposée depuis le», «Libérée le»; it «Depositato dal», «Svincolato il»; en «Deposited since», «Released on». Keine Warnung auf den drei Seiten (Suche nach «257e» ohne Treffer), wie erwartet.
- **Datenexport** (`GET /api/v1/export?language=de|fr|it|en`, das ist die Quelle von `tabellen/mietverträge.csv` und `daten.json`): Spalten «Mietzinsdepot», «Bank des Mietzinsdepots», «Konto- oder Depotnummer», «Mietzinsdepot einbezahlt am», «Stand des Mietzinsdepots», «Freigabe beantragt oder freigegeben am» (fr, it, en mit den Texten aus dem Fachreview). Werte der drei Verträge = Datenbank (4800.00 / 2021-02-20 / Hinterlegt; 5400.00 / 2022-06-15 / Freigegeben / 2025-08-05; 4500.00 / 2022-10-25 / Hinterlegt). Stand-Wörter fr «Déposée» / «Libérée», it «Depositato» / «Svincolato», en «Deposited» / «Released». Alle anderen Verträge haben leere Depot-Spalten, Kevin Fischer (b0000003-…-0002) ebenso. In `daten.json` trägt genau dieselben drei Verträge ein `deposit`-Objekt (amount, bank, account, paidOn, status, statusOn), alle anderen `null`.
- **Mieterexport** (`GET /api/v1/tenants/<id>/export`, Mieter a0000001-…-0001, -0006, -0008): `daten.json` enthält `contracts[0].deposit` mit denselben Werten wie die Datenbank.
- **Datenbank** `contract_deposits`: drei Zeilen (4800.00 held; 5400.00 released, status_on 2025-08-05; 4500.00 held); die Check-Regel (`status = 'held'` genau dann, wenn `status_on` leer) hält.

## Grenzfall Kevin Fischer (b0000003-0003-0003-0003-000000000002), Grenze 6510.00

Depot per `PUT /api/v1/contracts/<id>/deposit` erfasst, Seite danach abgerufen, am Ende per `DELETE` entfernt (`select count(*) from contract_deposits` danach: 3, wie vorher). Reproduktion: `python3 /tmp/claude-0/s/563979266289/scratchpad/d1518/boundary.py`.

| Betrag | Seite warnt? | genannte Grenze |
|---|---|---|
| 0.01 | nein | |
| 2170.00 (1 × total) | nein | |
| 6509.99 | nein | |
| 6510.00 (genau 3 ×) | nein | |
| 6510.01 | ja | CHF 6’510.00 |
| 6511.00 | ja | CHF 6’510.00 |

Warntext bei 6510.01: de «… Das sind hier CHF 6’510.00, dreimal das heutige Monatlich total. …»; fr «… Ici, cela fait CHF 6’510.00, soit trois fois le total mensuel actuel …»; it «… Qui sono CHF 6’510.00, tre volte il totale mensile attuale …»; en «… Here that is CHF 6’510.00, three times the current monthly total …». Wortlaut und Grenze stimmen mit dem Fachreview und meiner Rechnung überein (Grenze auf Basis Nettomiete wäre 5400.00, also wird nicht netto gerechnet).

Rundung der Grenze: `Math.round(total * 300) / 100` gegen `Decimal` auf 300 000 zufälligen Beträgen (Teile in Rappen, Fliesskomma-Summe in JS-Reihenfolge) gerechnet, jeweils mit Betrag = Grenze, Grenze + 0.01, Grenze − 0.01: 0 Abweichungen bei Grenze und Warnentscheid.

## Hinweise (keine Befunde)

- Die Seite rechnet das Akonto zum Stichtag «heute, höchstens Vertragsende» (`currentAdvance`, Fachentscheid F-5), nicht strikt «heute». Bei beendeten Verträgen mit späterem Akonto-Wechsel wäre «Monatlich total» deshalb das des Vertragsendes. Bei den drei Verträgen (je nur ein Akonto-Eintrag) ohne Wirkung; die Seite zeigt ohnehin dasselbe «Monatlich total» wie die Warnung.
- Mein Grenzfall hat im Protokoll (audit_log) von Kevin Fischer vermutlich Einträge für Erfassen und Entfernen hinterlassen; die Datensätze selbst sind wie vorher.

Geprüft: Verträge b0000001-0001-0001-0001-000000000001, b0000002-0002-0002-0002-000000000002, b0000003-0003-0003-0003-000000000001 (Seite in vier Sprachen, Datenexport CSV-Quelle und JSON in vier Sprachen, Mieterexport JSON), Grenzfall b0000003-0003-0003-0003-000000000002 (Betrag 6510.00 / 6510.01, vier Sprachen), Rundung der Grenze.

## Nicht bestätigt

- **Warnhinweis im Dialog beim Tippen** (`contract-deposit-dialog-warning`, gleiche Funktion `exceededDepositLimit` mit dem getippten Betrag): nicht im Browser geprüft, weil im Worktree kein `node_modules` liegt und ich keinen Browser starten oder installieren durfte. Geprüft sind die Seiten-Warnung (serverseitig gerendert) und die Funktion rechnerisch.
- **Zeile «Einbezahlt am» auf der Seite**: die laufende App (1b9aca3) zeigt sie nicht, sie kommt mit e7ed482. Gelesen: `ContractDeposit.svelte` zeigt `formatDate(deposit.paidOn)`; der Wert `paid_on` ist in Datenbank, Seite («Hinterlegt seit …») und Exporten gleich. Die Zeile selbst ist nicht gerendert gesehen.
- **ZIP des Datenexports in der Einstellungen-Seite** (`POST /config/export`): nicht ausgelöst, weil der Button einen Protokolleintrag schreibt (Daten der Persona-Datenbank). Geprüft habe ich die Backend-Antwort `GET /api/v1/export`, aus der der BFF die CSV-Dateien und `daten.json` ohne weitere Umrechnung der Depotwerte baut (`src/routes/config/export/+server.ts`). Ebenso beim Mieterexport: ZIP über `/tenants/<id>/export` nicht geladen, nur die JSON-Antwort des Backends.
- **PDF und QR-Rechnung**: von dieser Änderung nicht berührt (keine Abrechnung, kein Saldo), nichts zu prüfen.
