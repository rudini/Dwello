# Marco – Bankauszug (camt, ZIP) hochladen und Teilzahlung prüfen

Handy 390 × 844, Touch. App: Persona-Stack (:3300), Demodaten. Gespeichert nur in «Seepark Residenz» (Abrechnung NK-22222222-2025-0002 von Sarah Meier).

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Minor | Bankauszug hochladen, Vorschläge | «1 Gutschrift nicht zugeordnet» nennt weder Betrag noch Datum der Gutschrift. Ich soll sie «im E-Banking prüfen», weiss aber nicht welche. Bei «Bereits übernommen» zeigt Dwello Betrag und Datum, hier nicht. |
| P-2 | Minor | Bankauszug hochladen, nach «Zahlungen übernehmen» | Nach dem Übernehmen lande ich auf der Liste. Die Meldung sagt nur «1 Zahlung übernommen …». Dass noch eine Gutschrift offen ist, die ich prüfen muss, sehe ich nicht mehr, und ich kann es auch nicht mehr nachlesen, ausser ich lade die Datei noch einmal hoch. |
| P-3 | Minor | Abrechnung NK-22222222-2025-0002 (Sarah Meier) | «Bezahlt: CHF 100.00, offen: CHF 137.15» steht erst im Abschnitt «Zahlung», nach der ganzen Kostenaufstellung (auf etwa 4560 px von 6070 px Seitenhöhe). Oben steht nur «Status: Überfällig», direkt unter dem gefüllten Knopf «Als bezahlt markieren». Wer nicht weit scrollt, sieht die Teilzahlung nicht und markiert die Abrechnung womöglich als ganz bezahlt. |

## Beobachtungen

- Tempo gut: Dashboard etwa 1.4 s, Liste, Upload-Seite und Detail jeweils unter 0.2 s, Bankauszug lesen etwa 0.6 s, Zahlungen übernehmen etwa 0.9 s. Kein Warten.
- Layout auf dem Handy: auf keiner Seite seitliches Scrollen (scrollWidth 390). Alle Knöpfe und Links auf der Upload-Seite und auf dem Detail sind 48 px hoch. Ich habe nichts gefunden, das zu klein zum Tippen ist.
- Die Hilfe unter «Datei der Bank» ist gut: Sie sagt, dass ZIP geht und wie die Datei bei der Bank heisst. Der Erklärtext zu «nicht zugeordnet» ist allerdings lang (sieben Zeilen auf dem Handy), und die Liste der Gründe liest sich schwer.
- Der Vorschlag selbst ist klar: «Sarah Meier, Abrechnung NK-22222222-2025-0002, … Teilzahlung über CHF 100.00 vom 18.11.2026; offen bleiben CHF 137.15». So habe ich sofort verstanden, was passiert.
- Beim Vorschlag und im Kopf der Abrechnung steht als Periode «01.01.2025 – 31.12.2025», in der Liste bei Sarah Meier aber «01.01.2025 – 30.06.2025, 181 Mietstage». Zuerst dachte ich, das sei eine andere Abrechnung. Die Nummer passt aber. Im Detail wird es mit «Ihr Mietverhältnis in dieser Periode» erklärt.
- Auf der Upload-Seite steht «Bankauszug hochladen» zweimal untereinander, einmal im Brotkrümelpfad und einmal als Titel.
- Die Erfolgsmeldung nach dem Übernehmen liegt unten im Bild über dem Suchfeld. Ob sie von selbst verschwindet, habe ich nicht abgewartet.
- In der Liste steht bei Sarah Meier jetzt «Nachzahlung CHF 237.15 Bezahlt: CHF 100.00, offen: CHF 137.15». Das ist gut, das sieht man ohne Klick. Status bleibt «Überfällig», das stimmt, die Frist ist vorbei.
- Den gleichen Auszug noch einmal gelesen (nicht bestätigt): Dwello zeigt «Bereits übernommen: CHF 100.00 vom 18.11.2026 für Sarah Meier …» und übernimmt sie nicht doppelt. Das beruhigt.
- «Zahlung zurücksetzen» auf dem Detail: Ich weiss nicht, ob damit die übernommene Teilzahlung gelöscht wird. Ich habe nicht getippt.
- Im Verlauf steht «Erstellt 05.12.2026, 00:58», aber «Versendet 04.11.2026», also versendet vor dem Erstellen. Wohl eine Eigenheit der Demodaten.
- Hans Müller stand bei meinem ersten Blick schon auf «Bezahlt», die Zahl der bezahlten Abrechnungen ist von 9 auf 10 gestiegen. Das kommt von einer anderen Persona, nicht von mir.

## Aufgabe geschafft: ja

## Aufwand

Etwa 3 Minuten reine Bedienzeit, 6 Schritte: Menü, Nebenkostenabrechnungen, Bankauszug hochladen, Datei auswählen, Bankauszug lesen, Zahlungen übernehmen. Danach noch 1 Tipp auf Sarah Meier und langes Scrollen bis «Zahlung».

## Ablauf

- Vorschlag geprüft. Erwartet: Ich sehe, was übernommen wird und welche Gutschrift nicht passt (Betrag, Datum). Gesehen: Der Vorschlag ist vollständig, zur nicht zugeordneten Gutschrift kommt nur «1 Gutschrift nicht zugeordnet» ohne Angaben (P-1).
- «Zahlungen übernehmen» getippt. Erwartet: eine Bestätigung auf derselben Seite, mit dem Hinweis auf die offene Gutschrift. Gesehen: Wechsel auf die Liste, Meldung «1 Zahlung übernommen. Eine Abrechnung mit einer Teilzahlung bleibt mit dem Rest offen.» Die nicht zugeordnete Gutschrift wird nicht mehr erwähnt (P-2).
- Abrechnung von Sarah Meier geöffnet. Erwartet: oben neben dem Status «bezahlt 100, offen 137.15». Gesehen: oben nur «Überfällig» und «Als bezahlt markieren», der Betrag steht weit unten im Abschnitt «Zahlung» (P-3).

## Vorschläge

- P-1: Nebenkostenabrechnungen → Bankauszug hochladen → `marco-bankauszug.zip` wählen → Bankauszug lesen. Unter «1 Gutschrift nicht zugeordnet» steht kein Betrag und kein Datum (in der Datei: CHF 80.00 vom 19.11.2026, ohne QR-Referenz). Hilfreich wäre eine Liste wie bei «Bereits übernommen»: «CHF 80.00 vom 19.11.2026, ohne QR-Referenz», wenn möglich mit dem Grund pro Gutschrift. Dann kann der lange allgemeine Text kürzer werden.
- P-2: wie bei P-1, danach «Zahlungen übernehmen». Die Meldung auf der Liste erwähnt die nicht zugeordnete Gutschrift nicht. Hilfreich wäre ein zweiter Satz, zum Beispiel «1 Gutschrift nicht zugeordnet: CHF 80.00 vom 19.11.2026. Prüfen Sie sie im E-Banking.», oder eine Ergebnisseite statt des direkten Wechsels auf die Liste.
- P-3: Liste → «Sarah Meier NK-22222222-2025-0002» antippen. «Bezahlt / offen» erscheint erst nach der Kostenaufstellung. Hilfreich wäre die Zeile «Bezahlt: CHF 100.00, offen: CHF 137.15» direkt beim Status oben. Bei einer Teilzahlung sollte «Als bezahlt markieren» nicht der gefüllte Hauptknopf sein, oder vor dem Markieren sagen, dass noch CHF 137.15 offen sind.

## Nicht geprüft

- «Mahnung senden», «Zahlung zurücksetzen» und «Als bezahlt markieren» bei Sarah Meier habe ich nicht getippt. Die Datensätze sollen für die Datenprüfung so bleiben.
- Ob die Erfolgsmeldung von selbst verschwindet, habe ich nicht abgewartet.
- Eine fehlerhafte oder falsche Datei (zum Beispiel ein PDF statt camt) habe ich nicht hochgeladen. Das gehörte nicht zur Aufgabe.

Screenshots und Skripte liegen in `/tmp/claude-0/s/153335224647/scratchpad/marco-1516camt/` (`04-import.png`, `06-proposals.png`, `07-after-take.png`, `08-sarah.png`, `09-zahlung.png`, `10-verlauf.png`, `11-reread.png`).
