# Fachreview #1524 «Mietzinsgrundlage beim Mietvertrag erfassen», Runde 2 (Feature-Review)

Gegenstand: `git diff e963bdf a99e337` ohne `docs/reviews/1524-fachreview-1.md` (Worktree `review-1524-fach2`). Vorbericht: `docs/reviews/1524-fachreview-1.md`. Entscheide #1532: V-1 Option A, V-3 Option A.

Fedlex-Stand unverändert gegenüber Runde 1 (per SPARQL heute geprüft): OR Stand 1. Oktober 2026, VMWG Stand 1. Oktober 2025. Die Zitate aus Runde 1 gelten weiter.

Geschlossen: V-1, V-2, V-3, V-4, V-5, V-6, M-1 (M-2 gehört zu #1525 und bleibt dort).

| ID | Rolle | Schwere | Befund |
|----|-------|---------|--------|
| V-7 | Verwalter | Minor | Eine Basis ohne Stand und Monat wird gespeichert (Regel 3 aus Runde 1: «Stand, Monat und Basis nur zusammen»). `backend/src/services/rent-basis.ts:67-68` prüft nur Stand/Monat ohne Basis, nicht umgekehrt, und die Basis nicht gegen die acht Basen. Folge im Formular: Der Verwalter gibt einen Monat ein, die Basis wird vorbelegt, dann leert er den Monat wieder. Die Basis bleibt gewählt, und ohne Datum kommt «Zur Mietzinsgrundlage fehlt das Datum …», obwohl er sichtbar nichts erfasst hat. Fix: `rentBasisBody` (`src/lib/contract-form/rent-basis.ts:65`) sendet die Basis nur mit Stand oder Monat. Das Backend lässt in `cpiBase` nur einen Wert aus `CPI_BASES` zu und speichert keine Basis ohne Stand und Monat. |
| V-8 | Verwalter | Minor | Die Vorbelegung überschreibt eine gewählte Basis. `RentBasisFields.svelte:21-24` setzt die Basis bei jedem Verlassen des Monatsfelds neu, auch wenn der Monat gleich bleibt. Ein indexierter Mietvertrag (Art. 269b OR) läuft oft auf der Basis, die bei Vertragsabschluss galt (z. B. Mai 2000 = 100). Wählt der Verwalter diese Basis und tabbt danach noch einmal durch den Monat, steht wieder die neuere Basis da, und #1525 rechnet auf der falschen Basis. Fix: nur vorbelegen, wenn die Basis leer ist oder noch die Vorbelegung des vorigen Monats enthält. |
| V-9 | Verwalter | Minor | Der Landesindex wird mit drei Stellen nach dem Komma angenommen (`rent-basis.ts:30`, Regel 2 aus Runde 1), aber mit zwei gespeichert: `backend/migrations/0048_rent_basis.sql:8` und `backend/src/db/rent-basis.ts:6` `DECIMAL(7, 2)`. Aus 106.875 wird stumm 106.88. Fix: Das BFS veröffentlicht den LIK auf allen Basen mit einer Stelle nach dem Komma. Deshalb die Prüfung auf höchstens zwei Stellen setzen (Meldung `backend_rent_basis_cpi` bleibt), oder die Spalte auf `DECIMAL(7, 3)`. Die Migration ist noch nicht auf `main`. |
| V-10 | Verwalter | Minor | Der Datenexport `tabellen/mietverträge.csv` hat keine Spalten für die Mietzinsgrundlage (`backend/src/services/data-export.service.ts:441`). Die Tabelle führt sonst jedes Feld, das der Verwalter erfasst, auch «Notizen». Die Mietzinsgrundlage steht in `daten.json`, geht also nicht verloren. Ein Verwalter, der den Bestand in Excel an einen Treuhänder übergibt, sieht sie aber nicht, obwohl gerade sie bei einer Übergabe gebraucht wird. Ein Befund ist das erst jetzt, weil `reference_index` nie erfasst werden konnte. Fix: fünf Spalten nach `ownRate`, Werte wie gespeichert (README: Datum als Jahr-Monat-Tag). Überschriften in der Tabelle Wortlaut. |

## Wortlaut

| key | de | fr | it | en |
|---|---|---|---|---|
| COLUMNS.referenceRate | Referenzzinssatz (%) | Taux hypothécaire de référence (%) | Tasso d’interesse di riferimento (%) | Reference interest rate (%) |
| COLUMNS.cpi | Landesindex der Konsumentenpreise (Punkte) | Indice suisse des prix à la consommation (IPC) (points) | Indice nazionale dei prezzi al consumo (IPC) (punti) | Swiss consumer price index (CPI) (points) |
| COLUMNS.cpiMonth | Monat des Landesindex | Mois de l’IPC | Mese dell’IPC | CPI month |
| COLUMNS.cpiBase | Basis des Landesindex (= 100) | Base de l’IPC (= 100) | Base dell’IPC (= 100) | CPI base (= 100) |
| COLUMNS.rentFixedOn | Letzte Mietzinsfestsetzung | Dernière fixation du loyer | Ultima fissazione della pigione | Rent last set on |

## Nicht bestätigt

- **Ab wann die Basis Dezember 1982 galt** (ab Januar 1983): nur aus dem Muster der übrigen Revisionen erschlossen, nicht an einer BFS-Quelle gelesen (gesucht mit `mmx search`). Die übrigen sieben Basen und ihre Wechsel sind bestätigt, siehe «Geprüft».
- **Basen vor Dezember 1982** (September 1977, September 1966 usw., vs.ch nennt «Basis September 1977») fehlen in `CPI_BASES`. Für einen Monat vor 1983 gibt `baseOf` deshalb keine Basis zurück, und der Verwalter kann den Landesindex nicht erfassen. Das betrifft nur einen Mietzins, der seit über 40 Jahren nicht angepasst wurde. Das werte ich nicht als Befund; es ist nicht gegen echte Mietverträge geprüft.
- **Testwerte** LIK März 2024 = 106.9 und September 2025 = 107.1 (Basis Dezember 2020): weiterhin nicht an BFS-Zahlen geprüft (wie in Runde 1).
- **Rechtliche Punkte aus Runde 1** (Bezugstag der Kostensteigerung, Wirkung von Art. 19 Abs. 3 VMWG, erste Bekanntgabe des Referenzzinssatzes, Amtskürzel): unverändert offen, für #1525.

Geprüft: Regeln in `backend/src/services/rent-basis.ts` gegen V-2 Regeln 1–6, nachgerechnet:
- 1.8 ab 2010: 7.2 Viertel, abgelehnt. 3.125 am 01.04.2008: angenommen. 1.75 am 01.01.2010: 7 Viertel, angenommen, Grenze inklusive.
- Monat 2024-04 bei Festsetzung 15.04.2024: angenommen. 2024-05 bei 01.04.2024: abgelehnt.

Alle Texte `contracts_rent_basis_*` und `backend_rent_basis_*` in de/fr/it/en stimmen Wort für Wort mit der Tabelle Wortlaut aus Runde 1 überein. «Basis wählen / Choisir la base / Scegliere la base / Choose base» folgt der Konvention der übrigen `_choose`-Texte (fr/it im Infinitiv).

Anzeigeformate (Fall: Darstellung):
- «1.5000»: «1.50 %»
- «3.1250»: «3.125 %»
- «100.00»: «100.0 Punkte»
- Landesindex mit Monat und Basis: «… (März 2024, Basis Dezember 2020 = 100)» über `Intl` mit `month: 'long'`
- Teilweise erfasst: «Nicht erfasst»

Die Szenarien in `contract-edit.feature` (Z. 528 ff.) und `contract-detail.feature` (Z. 642 ff.) enthalten die Beispielzeilen aus Runde 1 mit der Spalte Basis, V-6 und M-1. Die Glossarzeilen in `UBIQUITOUS_LANGUAGE.md` und `docs/design/i18n-begriffe.md` entsprechen dem Vorschlag aus Runde 1 und den Entscheiden in #1532.

`CPI_BASES` enthält die acht Basen. Laut dem Tabellenkopf der Stadt Bern (Quelle BFS, Stand November 2026) sind das genau Dez. 2025, Dez. 2020, Dez. 2015, Dez. 2010, Dez. 2005, Mai 2000, Mai 1993 und Dez. 1982. Wechsel geprüft:
- BFS Aktuell «Dezember 2010 = 100»: «Ab Januar 2011 … mit dem neuen Basismonat (Dezember 2010 = 100) neu gestartet»
- Basis Mai 2000: ab Juni 2000 (Stadt Bern, Jahrbuch: «ab Juni 2000 … verknüpft»)
- Basis Mai 1993: Mai 1993 noch auf Basis 1982 (138.5 Punkte, statistikportal.li)
- Basis Dezember 2025: ab Januar 2026 (Runde 1)

`baseOf` gibt also jeweils die neueste Basis strikt vor dem Monat zurück. Das stimmt auch an den Rändern: 2025-12 ergibt Dez. 2020, 2026-01 ergibt Dez. 2025, 2000-05 ergibt Mai 1993, 2015-06 ergibt Dez. 2010 (wie im Szenario).

Der Mieterexport führt die Mietzinsgrundlage zu Recht.
