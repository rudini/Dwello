# Fachreview #1487, Runde 1 (vor der Umsetzung), Commit cc8e578

| ID | Rolle | Schwere | Befund |
|----|-------|---------|--------|
| V-1 | Verwalter | Major | «nach Heizprofil» stünde nach `item.byProfile` auch bei einer Heizkosten-Position, deren Rechnungen alle nach Mietstagen geteilt sind (Leistungszeitraum nur in Monaten mit 0 % im Heizprofil): die Zelle widerspräche den Zeilen darunter. |

## V-1 (Major): «nach Heizprofil» bei einer Position, die nach Tagen geteilt ist

**Evidenz:**
- `backend/src/services/statement-pdf.service.ts:164`: `byProfile` ist für **jede** Heizkosten-Position `true`, sobald der Abrechnungslauf ein Heizprofil anwendet (`!!run.heating`), unabhängig davon, wie ihre Rechnungen geteilt wurden (`:121` `byProfile: heating && byProfile`).
- `backend/src/services/calculation.service.ts:173-183`: Eine Heizkostenrechnung, deren Leistungszeitraum im Heizprofil zusammen 0 % hat, bekommt kein `profile` (`if (billed.percentage <= 0) return part;`). Sie wird nach Tagen geteilt (#137).
- `backend/src/services/pdf-layout.ts:106` und `pdf-cost-table.ts:125`: Für so einen Teil zeigt das PDF unter der Position `{days}/{total}`, nicht den Anteil nach Heizprofil. Bei `item.segments` gilt dasselbe: Ein Teil ohne `profileShare` verwendet `segmentLinePercent` («× Zeitanteil x %») statt `segmentLineProfile` (`pdf-segments.ts:31-35`).
- UBIQUITOUS_LANGUAGE.md:207 (Zeitanteil): «… ausser die Monate der Abrechnungsperiode haben darin zusammen 0 % (dann nach Tagen)».
- Die Detailseite setzt «nach Heizprofil» enger, nämlich nur dort, wo der Zeitanteil gleich dem gespeicherten Anteil nach Heizprofil ist (`src/lib/server/statement.ts:35-36`). Die Vorgabe des Issues («die Worte der Detailseite») und das gewählte Kriterium `item.byProfile` decken sich also nicht.

**Warum falsch:** Ein Beispiel ist eine Heizkosten-Position mit einer einzigen Rechnung «Kaminfeger, Leistungszeitraum 01.06.–31.08.2024» (Heizprofil «Winter»: Juni bis August 0 %) und einer Mieterin vom 01.01. bis 31.07. Die Rechnung wird nach Tagen geteilt: 31/92 = 33.70 %. In der Zelle stünde «33.70 % / nach Heizprofil», darunter «31/92». Das ist ein sachlich falscher Hinweis auf einem Dokument für die Mieterin (Art. 4 Abs. 2 VMWG verlangt nachvollziehbare Belege; ohne Fedlex-Zitat in dieser Runde **unsicher** als Rechtsfrage, als Verwalter-Befund aber klar). Das Issue verlangt die Zeile nur für eine Position, «die nach dem Heizprofil geteilt ist» («a position shared by the Heizprofil»). Eine Position, die vollständig nach Tagen geteilt ist, gehört nicht dazu. Der Befund widerspricht also nicht dem Entscheid des Product Owners, sondern präzisiert das Kriterium.

**Fix:** In `timeShare()` den Zusatz nur setzen, wenn `item.byProfile` gilt und
- die Position weder `invoiceParts` noch `segments` hat, oder
- mindestens ein Rechnungsteil ein `profile` hat bzw. mindestens ein Teil (segment) einen `profileShare`.

Gemischte Positionen (ein Teil nach Heizprofil, einer nach Tagen) behalten den Zusatz. Das passt zur Fussnote `sharesNoteHeatingParts`: «Bei Heizkosten ist der Zeitanteil der Anteil nach dem Heizprofil …; Haben diese Monate im Heizprofil zusammen 0 %, zählen stattdessen Ihre Mietstage darin.» Dazu ein Test in `statement-pdf-render.test.ts`: eine Heizkosten-Position mit `byProfile: true`, deren einziger Rechnungsteil kein `profile` hat, zeigt keinen Zusatz.

## Wortlaut

Kein Korrekturbedarf. Die vier Texte stimmen mit dem Entscheid vom 01.12.2026 und mit `statements_time_share_profile` (messages/*.json:1582) überein. Sie passen auch zu den bestehenden PDF-Texten: de «Anteil nach Heizprofil» / «Heizkosten nach Heizprofil» (`pdf-texts/de.ts:57,64,131`), fr «part selon le profil de chauffage» (`fr.ts:64,130`), it «quota secondo il profilo di riscaldamento» (`it.ts:64,130`), en «share under the heating profile» (`en.ts:64,130`). Glossar und `docs/design/i18n-begriffe.md:86,145` stimmen ebenfalls.

| key | de | fr | it | en |
|-----|----|----|----|----|
| timeShareProfile | nach Heizprofil | selon le profil de chauffage | secondo il profilo di riscaldamento | under the heating profile |

## Nicht bestätigt

- Ob die PDF-Textextraktion die zweizeilige Zelle als «43.00 % nach Heizprofil 430.00» liest (Reihenfolge der Zeilen im Textstrom). Das zeigt erst der E2E-Lauf. Ich habe nur `pdf-cost-table.ts` gelesen und nichts ausgeführt.
- Art. 4 VMWG ist in dieser Runde nicht auf Fedlex nachgeschlagen. Die rechtliche Einordnung in V-1 ist deshalb **unsicher**. Der Befund stützt sich auf das Glossar (UBIQUITOUS_LANGUAGE.md:207) und den Code.

Geprüft: Das Szenario entspricht dem Issue und dem Glossar (Liegenschaftsverwalter, Heizprofil, Zeitanteil). Die Rechnung 43.00 % = 18+14+11 von 100, × 1000.00 = 430.00 stimmt. Hauswart: Bei einer einzigen Wohnung ist der Wohnungsanteil 600.00, und 600.00 × 91/366 = 149.18 (2024 ist ein Schaltjahr; 01.01.–31.03. sind 91 Tage). Die Rechnung hat keinen Leistungszeitraum und zählt deshalb über die ganze Periode. Die Zeile bleibt ohne Zusatz, wie es der Entscheid für Tage verlangt. Die drei Zeilen der Spec-Änderung stehen in cc8e578 wegen des neuen Szenarios jetzt an den Stellen 658/819/916 (Zeile 1067 bleibt unverändert). Sie sind noch nicht geändert, das ist für diese Runde vorgesehen.
