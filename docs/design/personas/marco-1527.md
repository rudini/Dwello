# Marco – Benutzer hinzufügen, deaktivieren, entfernen (#1527)

Persona: Marco, 38, Smartphone 390 × 844, Touch. Angemeldet als Administrator «Vera Verwalter» (persona-kit), Persona-App auf :3300.
Aufgabe: Helfer marco-team-1527@example.ch als Verwalter hinzufügen, Link kopieren, später deaktivieren und endgültig entfernen.
Skripte und Screenshots: `/tmp/claude-0/s/447884775333/scratchpad/persona-marco-1527/`

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Major | Einstellungen › Benutzer, Karte eines Benutzers | Nach «Neuen Einladungslink erstellen» passiert im sichtbaren Bereich nichts: Der neue Link erscheint ganz oben auf der Seite (rund 1900 px weiter oben), die Seite bleibt bei der Karte stehen, der Fokus fällt auf den Seitenkörper. Auf dem Handy denke ich, der Knopf habe nicht funktioniert, und tippe nochmals; jeder Tipp macht aber den vorherigen Link ungültig. |
| P-2 | Minor | Einstellungen › Benutzer, nach «Benutzer entfernen» | Nach dem Bestätigen verschwindet die Karte einfach. Die Bestätigung «marco-team-1527@example.ch steht nicht mehr in der Liste der Benutzer.» steht oben auf der Seite, ausserhalb des Bildschirms; ich sehe nur die nächsten Karten (anna-…, sven-…) und muss raten, ob es geklappt hat. |
| P-3 | Minor | Dialog «Benutzer entfernen» | Der Dialog nennt nicht, wen ich entferne: nur «Der Benutzer wird aus der Liste entfernt …». Bei fünf, sechs fast gleich aussehenden Karten untereinander ist das bei einer nicht rückgängig zu machenden Aktion ein Verwechslungsrisiko; die E-Mail gehört in den Dialog. |
| P-4 | Minor | Einstellungen › Benutzer, «Deaktivieren» | Deaktivieren wirkt sofort, ohne jeden Hinweis, was es bedeutet: Im sichtbaren Bereich ändert sich nur «Status: aktiv» zu «deaktiviert», die Knöpfe werden zu «Wieder aktivieren» und «Benutzer entfernen». Ob der Helfer sich jetzt noch anmelden oder mit dem Link ein Passwort setzen kann, steht nirgends; dass «Neuen Einladungslink erstellen» bei einem deaktivierten Benutzer weiter angeboten wird, verunsichert mich zusätzlich. |
| P-5 | Minor | Einstellungen › Benutzer, Formular «Benutzer hinzufügen» nach dem Speichern | Beim ersten Öffnen ist «Verwalter» vorgewählt; nach dem Hinzufügen ist im geleerten Formular keine Rolle mehr gewählt (beide Radios leer, auch im Bedienbaum ohne «checked»). Wer gleich die nächste Person erfasst, merkt den Unterschied kaum. |

## Beobachtungen

- Der Weg ist kurz und klar: Benutzermenü (Personen-Symbol oben rechts) › «Einstellungen» › «Benutzer» unter «Daten und Sicherheit», mit Beschreibung «Wer Dwello nutzen darf und mit welcher Rolle». Im Hamburger-Menü sind die Einstellungen nicht; ich habe zuerst dort gesucht.
- Hinzufügen: E-Mail eintippen, «Verwalter» war schon gewählt, «Benutzer hinzufügen». Danach: grüne Meldung «marco-team-1527@example.ch steht jetzt in der Liste der Benutzer.», darunter Karte «Einladungslink für marco-team-1527@example.ch» mit dem Link, Erklärung (Dwello versendet ihn nicht, gilt 7 Tage und nur einmal, wird nur jetzt gezeigt) und «Link kopieren». Die Seite war so gescrollt, dass Erklärung und Kopierknopf im Bild waren, die grüne Meldung und der Titel darüber aber nicht. Gut gelöst, dass der Link umbricht statt seitlich zu scrollen.
- «Link kopieren»: Meldung unten «Der Link ist kopiert.» mit Schliessen-Kreuz; die Zwischenablage enthielt wirklich die `…/invite?token=…`-Adresse.
- Die Rollen-Erklärung (Verwalter / Administrator) ist lang (11 Zeilen auf dem Handy), aber verständlich; ich musste lange scrollen bis zum Knopf.
- Jede Karte hat vier Knöpfe untereinander (Rolle ändern, Deaktivieren, Neuen Einladungslink erstellen, ggf. Benutzer entfernen) plus Auswahlfeld; bei sechs Benutzern wird die Seite rund 4000–5000 px lang.
- Der Hinweis «Auch wenn jemand sein Passwort vergessen hat: Über den neuen Link legt die Person ein neues Passwort fest. Ein früherer Link gilt dann nicht mehr.» steht ganz unten nach allen Karten, weit weg vom Knopf, zu dem er gehört.
- Bei meinem eigenen Konto (verwalter@example.com) steht statt Knöpfen: «Sie sind der einzige aktive Administrator. Geben Sie zuerst einem anderen aktiven Benutzer die Rolle «Administrator».» Klar. (Während meines Laufs hat eine andere Persona sven-1527@example.ch zum Administrator gemacht; das ist nicht mein Datensatz und kein Befund.)
- Entfernen-Dialog: erscheint unten als Blatt, roter Knopf «Benutzer entfernen» und «Abbrechen», Text sagt klar, dass es nicht rückgängig zu machen ist und man die Person sonst neu hinzufügt. Was mit den Einträgen des Helfers im Protokoll oder mit von ihm erfassten Daten passiert, steht nicht dabei.
- Kein seitliches Scrollen auf keinem Schritt (scrollWidth immer 390), nichts abgeschnitten, Knöpfe gross genug zum Tippen.

## Aufgabe geschafft: ja

Helfer hinzugefügt (Verwalter), Link kopiert, deaktiviert, endgültig entfernt. verwalter@example.com und die übrigen Benutzer habe ich nicht verändert.

## Aufwand

Etwa 3–4 Minuten reine Bedienzeit, rund 14 Tipps (Menü, Einstellungen, Benutzer, Feld, Tippen, Hinzufügen, Kopieren, dazu Neuer Link + Kopieren, Deaktivieren, Entfernen, Bestätigen), viel Scrollen.

## Ablauf

1. Einstellungen gesucht – erwartet im Hamburger-Menü (wo Gebäude, Mieter usw. stehen), gesehen: dort nicht, sondern im Benutzermenü oben rechts.
2. Nach «Benutzer hinzufügen» – erwartet die Bestätigung oben im Bild, gesehen: Bildschirm zeigt die Mitte der Link-Karte (Erklärung und «Link kopieren»), Meldung und Link-Titel sind oberhalb. Kopieren ging trotzdem.
3. «Neuen Einladungslink erstellen» bei meinem Helfer (zum zweiten Mal den Link holen) – erwartet: Link erscheint bei der Karte oder die Seite springt hin; gesehen: nach 0,5 / 2 / 4 Sekunden unverändert dieselbe Karte im Bild, Fokus auf dem Seitenkörper; der Link stand oben auf der Seite (P-1).
4. «Deaktivieren» – erwartet eine kurze Erklärung oder Bestätigung, gesehen: sofortige Änderung, nur das Wort «deaktiviert» und andere Knöpfe (P-4).
5. «Benutzer entfernen» – erwartet einen Dialog mit dem Namen, gesehen: Dialog ohne E-Mail (P-3).
6. Bestätigt – erwartet eine sichtbare Meldung, gesehen: Karte weg, Meldung ausserhalb des Bildschirms oben (P-2).
7. Formular nach dem Hinzufügen – erwartet weiter «Verwalter» vorgewählt, gesehen: keine Rolle gewählt (P-5).

## Vorschläge

- **P-1:** Einstellungen › Benutzer auf 390 × 844 öffnen, zur Karte eines Benutzers scrollen, «Neuen Einladungslink erstellen» tippen: der Bildschirm bleibt gleich (Screenshot `09-newlink-4s.png`, scrollY 2261, Link-Titel auf y ≈ 320). Hilfreich: den Link in der Karte selbst zeigen oder nach dem Erstellen zur Link-Karte scrollen und den Fokus auf ihren Titel setzen; dazu in der Karte eine kurze Meldung «Neuer Link erstellt – siehe oben».
- **P-2:** Einen deaktivierten Benutzer entfernen und bestätigen (`12-removed.png`): Karte verschwindet, Meldung nur ganz oben (`12-top.png`). Hilfreich: nach dem Entfernen zur Meldung scrollen und fokussieren, oder die Meldung als Einblendung unten wie bei «Der Link ist kopiert.».
- **P-3:** «Benutzer entfernen» auf einer Karte tippen (`11-remove-tap.png`). Hilfreich: «marco-team-1527@example.ch wird aus der Liste entfernt …» im Text oder Titel des Dialogs.
- **P-4:** «Deaktivieren» tippen (`10-deact-tap.png`). Hilfreich: ein Satz an der Karte oder als Meldung, z. B. «… kann sich nicht mehr anmelden. Sie können den Zugang wieder aktivieren.», und klären, ob ein Einladungslink bei einem deaktivierten Benutzer Sinn ergibt (sonst den Knopf ausblenden).
- **P-5:** Einen Benutzer hinzufügen, danach das Formular ansehen (`06-radio.png`). Hilfreich: nach dem Speichern wieder «Verwalter» vorwählen wie beim ersten Öffnen.

## Nicht geprüft

- Ob nach dem Deaktivieren oben auf der Seite eine Meldung erschien: Ich habe nur den sichtbaren Bereich und die Karte gelesen, die Seite danach nicht nach oben gescrollt; danach war der Zustand schon weiter (entfernt).
- Den Einladungslink selbst öffnen (Passwort setzen als Helfer): nicht Teil der Aufgabe, und es hätte ein zweites Konto angemeldet.
- Was passiert, wenn man nach P-5 ohne gewählte Rolle «Benutzer hinzufügen» tippt: hätte einen weiteren Benutzer gespeichert, der nicht zu meiner Aufgabe gehört.
- Hinweis: Durch den zweiten Link (Schritt 3) wurde der zuerst kopierte Link ungültig; der Helfer ist inzwischen ohnehin entfernt.
