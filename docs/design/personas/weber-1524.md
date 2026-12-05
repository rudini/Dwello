# Dr. Weber – Slice 1524: Mietzinsgrundlage beim Mietvertrag von Laura Keller

Desktop 1440 × 900, Maus. Persona-App auf http://localhost:3300 (Demodaten). Gespeichert nur im Mietvertrag von Laura Keller (Alpenblick, Wohnung 0.01). Skripte und Screenshots: `/tmp/claude-0/s/172877748342/scratchpad/weber-1524/`.

## Befunde

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Minor | Mietvertrag bearbeiten, «Referenzzinssatz in %» | Achtelprozente werden für eine Festsetzung zwischen August 2008 und 31.12.2009 angenommen (3,125 mit 01.10.2008, 01.06.2009, 31.12.2009 gespeichert), ab 01.01.2010 abgelehnt. Die Fehlermeldung sagt aber «Seit 2008 gibt es den Referenzzinssatz nur in Viertelprozenten», und der Hilfetext nennt «Vor September 2008» als Grenze. Regel, Fehlermeldung und Hilfetext nennen drei verschiedene Zeitpunkte. Ein Tippfehler wie 3,125 statt 3,25 bei einer Festsetzung von 2009 bleibt deshalb unbemerkt. |
| P-2 | Minor | Mietvertrag bearbeiten, «Basis des Landesindex» | Eine Basis, die *nach* dem Monat des Landesindex liegt, wird ohne Hinweis gespeichert (Monat 09.2022 mit «Dezember 2025 = 100»). Ein Mietvertrag von 2022 kann diese Basis nicht nennen, denn sie gab es damals noch nicht. Die Vorbelegung ist richtig, aber eine falsch gewählte Basis wird nicht abgefangen. |
| P-3 | Minor | Mietvertrag bearbeiten, «Letzte Mietzinsfestsetzung» | Eine Festsetzung vor dem Vertragsbeginn wird angenommen (01.10.2022 bei Vertragsbeginn 01.11.2022). Der eigene Hilfetext sagt dagegen «der Vertragsbeginn oder der Tag, ab dem die letzte Erhöhung oder Senkung gilt». Für diesen Mietvertrag kann die Nettomiete nicht vor dem Vertragsbeginn gegolten haben. |
| P-4 | Minor | Mietvertrag bearbeiten, Einleitung «Mietzinsgrundlage» | «Das Formular zum Anfangsmietzins nennt die Werte für den Mietzins des bisherigen Mieters; sie gelten nicht für diesen Mietvertrag.» Der Satz ist mir zu absolut. Das Formular nach Art. 270 Abs. 2 OR / Art. 19 Abs. 3 VMWG nennt den Mietzins des Vormieters und begründet eine Erhöhung. Ich kenne kantonale Formulare, deren Begründung den Referenzzinssatz und den Landesindex des *neuen* Mietzinses nennt. Wer den Satz wörtlich nimmt, übersieht dann die richtigen Werte. Ich bin mir nicht sicher, ob das für jedes kantonale Formular gilt; deshalb sollte jemand mit Fachwissen den Satz prüfen. |
| P-5 | Minor | Mietvertrag bearbeiten, Einleitung «Mietzinsgrundlage» | «Steht nirgends etwas, finden Sie frühere Werte … beim BWO … und beim BFS» sagt nicht, *welchen* Stand ich nachschlagen soll. Gemeint ist der Stand bei der Festsetzung: beim Referenzzinssatz der Satz, der beim Vertragsabschluss galt, beim Landesindex der damals zuletzt veröffentlichte Stand. Ohne diese Angabe nimmt ein Laie leicht den Monat des Vertragsbeginns, und dessen Stand war bei der Unterschrift noch gar nicht veröffentlicht. |
| P-6 | Minor | Mietvertrag bearbeiten, Mietvertrag ansehen | Die Hilfetexte geben Beispiele mit Komma («1,75», «106,9»), die Eingabe «1,25» wird aber als «1.25» ins Feld zurückgeschrieben und als «1.25 %» bzw. «104.6 Punkte» angezeigt. Beides wird angenommen; die Schreibweise wechselt jedoch zwischen Hilfe und Anzeige. Das verunsichert beim Abgleich mit dem Vertrag. |
| P-7 | Minor | Mietvertrag bearbeiten, «Basis des Landesindex» | Eine Basis ohne Punkte und ohne Monat wird still gespeichert (nur «Dezember 2020 = 100» und Datum). Die Vertragsseite zeigt dann «Landesindex … Nicht erfasst», die Bearbeitungsseite aber weiter die Basis. Der umgekehrte Fall (Monat ohne Punkte) wird mit einer klaren Meldung abgelehnt; das ist uneinheitlich. |

## Beobachtungen

- Die rechtlichen Hinweise oben auf der Bearbeitungsseite halte ich für richtig. Eine Erhöhung gilt frühestens auf den nächsten Kündigungstermin. Sie muss mit amtlichem Formular begründet sein und beim Mieter mindestens 10 Tage vor Beginn der Kündigungsfrist eintreffen. Ohne Formular oder Begründung ist sie nichtig (Art. 269d OR). Auch «Haben Sie eine Senkung nicht an den Mieter weitergegeben, gilt der frühere Satz» halte ich für richtig.
- «Vor September 2008 nannten Mietverträge den Hypothekarzinssatz der Kantonalbank» stimmt: Der Referenzzinssatz wurde am 10.09.2008 erstmals veröffentlicht.
- Die Liste der Basen (Dez 2025, Dez 2020, Dez 2015, Dez 2010, Dez 2005, Mai 2000, Mai 1993, Dez 1982) ist vollständig für die heute noch relevanten Verträge; ältere (Sept. 1977) fehlen, was ich vertreten kann.
- Vorbelegung der Basis passt zum Monat: 09.2022 → Dez 2020, 01.2021 → Dez 2020, 12.2020 → Dez 2015, 12.2025 → Dez 2020, 01.2026 → Dez 2025, 05.2000 → Mai 1993 (der Stand Mai 2000 wurde noch auf Basis Mai 1993 veröffentlicht), 06.1993 → Mai 1993, 05.1993 → Dez 1982, 12.1982 → keine Vorbelegung. Das ist durchwegs die Basis, auf der der Stand des Monats zuerst veröffentlicht wurde.
- Ändere ich den Monat, nachdem ich selbst eine Basis gewählt habe (z. B. Dez 2015, die das BFS für 2022 weiter mitführt), überschreibt die Vorbelegung meine Wahl ohne Hinweis. Wer die Felder in der Reihenfolge der Seite ausfüllt, merkt davon nichts.
- Bei einem ungültigen Monat («13.2022») wird die Basis trotzdem vorbelegt; das Speichern wird dann korrekt abgelehnt.
- Der Monat 12.2026 (laufender Monat, Stand noch nicht veröffentlicht) wird mit Festsetzung 01.12.2026 angenommen. Ein Mietvertrag kann diesen Stand nicht nennen. Das ist ein Grenzfall, der mich nicht behindert hat.
- Der Hinweis «Die Mietzinsgrundlage ist nicht erfasst … Tragen Sie sie unter «Bearbeiten» ein» erscheint nur, wenn gar nichts erfasst ist. Ist nur das Datum erfasst, steht zweimal «Nicht erfasst» ohne Erklärung.
- Ausserhalb der Bereiche (Referenzzinssatz 0,01 bis 10 %, Landesindex grösser 0 und unter 1000): Die Meldungen sind klar und sagen, was zu tun ist.
- Die Meldungen zu fehlender Basis, fehlendem Monat, fehlenden Punkten, fehlendem Datum, Monat nach Festsetzung und Festsetzung in der Zukunft sind sachlich richtig und verständlich.
- Gespeichert wird mit Bestätigung «Mietvertrag von Laura Keller gespeichert».

## Aufgabe geschafft: ja

Die Grundlage eines Mietvertrags vom Herbst 2022 ist gespeichert und wird korrekt angezeigt: Referenzzinssatz 1,25 % (gültig ab März 2020 bis Juni 2023), Landesindex 104,6 Punkte September 2022 auf Basis Dezember 2020 = 100, letzte Mietzinsfestsetzung 01.11.2022.

## Aufwand

Etwa 30 Minuten und 11 Durchläufe mit rund 30 Eingabeversuchen (davon 14 Grenzfälle der Eingabeprüfung).

## Ablauf

- Achtelprozent 3,125 mit Festsetzung 01.10.2008, 01.06.2009 und 31.12.2009. Erwartet: abgelehnt, weil der Referenzzinssatz seit dem 10.09.2008 nur in Viertelprozenten veröffentlicht wird und die Meldung selbst «Seit 2008» sagt. Gesehen: gespeichert. Erst ab 01.01.2010 wird abgelehnt (P-1).
- Monat 09.2022 mit von Hand gewählter Basis Dezember 2025 = 100. Erwartet: Hinweis, dass die Basis nach dem Monat liegt. Gesehen: gespeichert (P-2).
- Festsetzung 01.10.2022 bei Vertragsbeginn 01.11.2022. Erwartet: Hinweis, dass die Festsetzung vor dem Vertragsbeginn liegt. Gesehen: gespeichert (P-3).
- Eingabe «1,25». Erwartet: Anzeige «1,25 %» wie im Hilfetext-Beispiel. Gesehen: «1.25 %» und «104.6 Punkte» (P-6).
- Nur Basis und Datum. Erwartet: Meldung wie bei «Monat ohne Punkte». Gesehen: gespeichert, Basis bleibt auf der Bearbeitungsseite stehen, Vertragsseite zeigt «Nicht erfasst» (P-7).

## Vorschläge

- **P-1:** Mietvertrag von Laura Keller → «Bearbeiten» → Referenzzinssatz «3,125», Letzte Mietzinsfestsetzung «01.06.2009» → «Änderungen speichern»: Der Wert wird gespeichert. Mit «01.01.2010» wird er abgelehnt. Vorschlag: Die Grenze auf den 10.09.2008 legen (erste Veröffentlichung) und Meldung und Hilfetext mit demselben Datum formulieren. Falls 2008/2009 bewusst offen bleibt, weil für Übergangsfälle noch der Kantonalbanksatz galt, soll die Meldung das sagen statt «Seit 2008».
- **P-2:** Bearbeiten → Punkte «104,6», Monat «09.2022», Basis von Hand «Dezember 2025 = 100», Festsetzung «01.11.2022» → speichern: angenommen. Vorschlag: Eine Basis ablehnen oder als Hinweis melden, die nach dem Monat des Landesindex beginnt («Diese Basis gab es im September 2022 noch nicht. Wählen Sie die Basis, die beim Landesindex steht.»).
- **P-3:** Bearbeiten → Referenzzinssatz «1,25», Festsetzung «01.10.2022» → speichern: angenommen. Vorschlag: Eine Festsetzung vor dem Vertragsbeginn ablehnen, mit einer Meldung wie «Die letzte Mietzinsfestsetzung liegt vor dem Vertragsbeginn. Tragen Sie den Vertragsbeginn ein oder ein späteres Datum.»
- **P-4:** Bearbeiten → Abschnitt «Mietzinsgrundlage», Einleitung lesen. Vorschlag: den Satz von einer Fachperson prüfen lassen und z. B. so fassen: «Das Formular zum Anfangsmietzins nennt den Mietzins des bisherigen Mieters. Werte, die dort zu diesem Mietzins stehen, gelten nicht für diesen Mietvertrag; nennt das Formular die Grundlage des neuen Mietzinses, tragen Sie diese ein.»
- **P-5:** Bearbeiten → Abschnitt «Mietzinsgrundlage», letzter Satz der Einleitung. Vorschlag: ergänzen, welcher Stand gemeint ist, z. B. «… den Referenzzinssatz, der bei der Unterschrift des Mietvertrags galt, und den damals zuletzt veröffentlichten Stand des Landesindex».
- **P-6:** Bearbeiten → Referenzzinssatz «1,25», Punkte «104,6» eingeben, speichern → Vertragsseite zeigt «1.25 %» und «104.6 Punkte», Bearbeitungsseite «1.25». Vorschlag: Beispiele in den Hilfetexten in derselben Schreibweise wie die Anzeige (Punkt wie bei den Beträgen), oder die Anzeige wie die Beispiele.
- **P-7:** Bearbeiten → Punkte und Monat leer, Basis «Dezember 2020 = 100», Festsetzung «01.11.2022» → speichern: angenommen. Vorschlag: wie bei «Monat ohne Punkte» ablehnen («Zur Basis fehlt der Stand des Landesindex …») oder die Basis beim Speichern leeren.

## Nicht geprüft

- Weitere Sprachen (fr/it/en): nicht Teil der Aufgabe.
- Ob die Mietzinsgrundlage später in eine Berechnung einer Mietzinsanpassung einfliesst: Ich fand auf beiden Seiten keine solche Funktion.
- Die genauen BFS-Werte des Landesindex 2022 konnte ich nicht nachschlagen. Den Stand 104,6 (September 2022, Basis Dezember 2020) habe ich als plausibles Beispiel eingesetzt; die App prüft die Werte ohnehin nicht gegen eine Tabelle.
- Erfassen der Grundlage beim Anlegen eines neuen Mietvertrags: Die Aufgabe nannte nur die Bearbeitungs- und die Vertragsseite, und ausserhalb von Alpenblick durfte ich nicht speichern.
