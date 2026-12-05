# Persona-Review: Dr. Weber, #1527 / #1533 (mehrere Benutzer, Rollen, Datenschutz und Nutzungsbedingungen)

Desktop 1440 × 900, Maus. Teil 1 als Administratorin (Sitzung des Persona-Kits, «Vera Verwalter», verwalter@example.com), Teil 2 als Verwalterin weber-1527@example.ch in einem neuen Browser-Kontext ohne Kit-Cookie. Gespeichert habe ich nur das Passwort über den Einladungslink.

Skripte und Screenshots: `/tmp/claude-0/s/447884775333/scratchpad/persona-weber/` (`p1.mjs`, `p2a.mjs`, `p2b.mjs`, `p3.mjs`, `p1-*.png`, `p2-*.png`, `p3-*.png`, Textauszüge `p1.txt`, `p2b.txt`).

## Befunde

| ID | Schwere | Bildschirm | Befund |
|----|---------|------------|--------|
| P-1 | Major | /privacy, «Anmeldung» | Was Dwello über einen Benutzer speichert, ist unvollständig: Genannt sind E-Mail-Adresse, Rolle, Status und der Einladungslink (Hash). Dass Dwello das Passwort speichert, das die Verwalterin über den Link festlegt (in welcher Form), steht nirgends. Der Abschnitt beschreibt als Anmeldung nur «Sie können sich über Google anmelden»; die Anmeldung mit Passwort, über die eingeladene Benutzer hereinkommen, fehlt in diesem Abschnitt ganz. Sie erscheint nur nebenbei im Protokoll-Absatz («oder mit Passwort»). |
| P-2 | Major | /terms, «Verantwortung für Abrechnungen» | Wer verantwortlich ist, steht widersprüchlich da. Derselbe Abschnitt sagt zuerst «bleibt der **Liegenschaftsverwalter** verantwortlich» und «Der **Liegenschaftsverwalter** ist dafür verantwortlich, die Mieter … zu informieren», dann «bleibt der **Vermieter** verantwortlich, auch wenn andere Benutzer sie erfasst haben». Die Datenschutzerklärung nennt nur den Vermieter. Seit es die Rolle «Verwalter» gibt, liest eine Verwalterin «Liegenschaftsverwalter» als sich selbst: Sie hält sich dann für die Richtigkeit der Abrechnungen und die Information der Mieter verantwortlich, was der Satz über den Vermieter gleich wieder bestreitet. |
| P-3 | Minor | /invite (Link ein zweites Mal geöffnet) | Der Text sagt «Er ist abgelaufen oder wurde bereits benutzt. Bitten Sie die Person, die Ihnen den Link gegeben hat, um einen neuen.» Wer das Passwort schon festgelegt hat und nur die E-Mail mit dem Link wieder öffnet, braucht keinen neuen Link, sondern die Anmeldung. Einen Verweis «Anmelden» hat die Seite nicht. Folgt man dem Rat, erstellt der Administrator einen neuen Link, und das bestehende Passwort wird ersetzt. |
| P-4 | Minor | /login | Der Text «Melden Sie sich mit der E-Mail-Adresse und dem Passwort an, die bei der Einrichtung festgelegt wurden» passt nicht zu einer eingeladenen Verwalterin: Sie hat ihr Passwort über den Einladungslink festgelegt, nicht bei einer «Einrichtung». Ich war unsicher, ob mein Passwort hier überhaupt gilt. |
| P-5 | Minor | /config als Verwalterin | Die Unterzeile lautet weiterhin «Ihre Angaben, Vorgaben für die Abrechnung, Daten und Sicherheit.», sichtbar ist aber nur der Bereich «Abrechnung» (Kategorien, Verteilschlüssel, Heizprofile). Ein Hinweis, dass weitere Einstellungen nur ein Administrator sieht, fehlt. Ich habe nach «Ihre Angaben» und «Daten und Sicherheit» gesucht. |

## Beobachtungen

- Die Absage auf Administrator-Seiten ist klar (/config/ki, /config/users, auch /config/sender: HTTP 403, Titel «Fehler - Dwello»): «Sie haben keinen Zugriff auf diese Seite. Diese Seite können nur Benutzer mit der Rolle «Administrator» öffnen. Brauchen Sie hier etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat.» Dazu kommen «Zurück» und «Zur Übersicht». Sie sagt, was los ist und was zu tun ist. Gut.
- Die Seite «Passwort festlegen» ist knapp und verständlich: Sie nennt meine Adresse, «Mindestens 8 Zeichen …» steht als Hilfetext am Feld, und nach dem Speichern war ich direkt auf der Übersicht angemeldet. In der Kopfzeile steht meine E-Mail-Adresse, weil ich keinen Namen habe. Datenschutz und Nutzungsbedingungen sind nur im Fuss verlinkt, nicht beim Festlegen des Passworts (die Anmeldeseite verlinkt beide im Text).
- «Verantwortlich» in der Datenschutzerklärung ist für den Vermieter gut gelöst: Er ist verantwortlich, der Betreiber für Anmeldung, Server-Protokoll und Cookies, und weitere Benutzer sehen und ändern alle Daten, auch die der Mieter, «für Sie und nach Ihren Vorgaben». Art. 8 (Zugang nur, wer ihn braucht, deaktivieren, sobald er nicht mehr nötig ist) und Art. 9 (Vereinbarung über die Auftragsbearbeitung mit einer Treuhand) stehen in den Nutzungsbedingungen und passen zu den Knöpfen der Benutzerseite («Deaktivieren», «Rolle ändern», «Neuen Einladungslink erstellen»; «Entfernen» erst nach dem Deaktivieren, wie die Datenschutzerklärung sagt).
- Der Text richtet sich mit «Sie» an den Vermieter. Liest eine Verwalterin ihn, ist unklar, wo sie selbst Auskunft über ihre eigenen Daten (E-Mail, Rolle, Anmeldungen) verlangt. Aus «Für die Anmeldung … ist der Betreiber verantwortlich» lässt es sich ableiten, gesagt wird es nicht.
- Im Protokoll stehen Anmeldungen «ohne Namen und E-Mail-Adresse» (so steht es auch in der Datenschutzerklärung). Mit mehreren Benutzern lässt sich dort nicht nachvollziehen, wer sich angemeldet oder etwas geändert hat. Gesehen habe ich zweimal «Anmeldung mit Passwort» um 01:58, ohne Angabe, wer. Ob Hinzufügen, Rollenwechsel und Deaktivieren eines Benutzers protokolliert werden, sagt die Datenschutzerklärung nicht. Geprüft habe ich das nicht, weil ich nichts ändern durfte.
- Die Protokollseite sagt «Auch jeder Export aller Daten steht hier». Die Aufzählung des Protokolls in der Datenschutzerklärung nennt den Export nicht.
- Die Rollenbeschreibung auf der Benutzerseite nennt als Administrator-Einstellung auch «Sicherung». Auf der Einstellungsseite des Administrators finde ich keinen Eintrag «Sicherung».
- Der Hilfetext zur E-Mail-Adresse auf der Benutzerseite nennt «Google oder Microsoft, wenn Dwello das anbietet». Die Datenschutzerklärung nennt nur Google. Das passt zu dieser Installation (die Anmeldeseite bietet nur Google an), dürfte aber bei einer Installation mit Microsoft zur Lücke werden.
- Die Nutzungsbedingungen sagen, ein Administrator lade die Auskunft für einen Mieter mit «Daten exportieren» herunter. Das passt zur Rollenbeschreibung (Daten exportieren nur Administrator). Ob eine Verwalterin den Knopf auf der Mieterseite nicht sieht, habe ich nicht nachgesehen.
- Cookies nach dem Festlegen des Passworts: «dwello_session» (HttpOnly) und «dwello_xsrf», beide 7 Tage gültig, sowie «PARAGLIDE_LOCALE». Das stimmt mit dem Abschnitt «Cookies» überein.

## Aufgabe geschafft: ja

## Aufwand

Etwa 20 Minuten und 14 Schritte: Datenschutz, Nutzungsbedingungen, Einstellungen, Benutzer und Protokoll als Administratorin gelesen; Einladungslink geöffnet, Passwort festgelegt; Einstellungen, /config/ki, /config/users und /config/sender als Verwalterin geöffnet; Link zweimal erneut geöffnet (angemeldet und in einem neuen Kontext); Anmeldeseite gelesen.

## Ablauf

- **/privacy, «Anmeldung»:** Erwartet hatte ich eine Aufzählung aller Angaben, die Dwello über einen Benutzer speichert, Passwort eingeschlossen, und beide Anmeldewege. Gesehen: E-Mail, Rolle, Status, Einladungslink-Hash, nur Google als Anmeldeweg. Zum Passwort steht nichts (P-1).
- **/terms, «Verantwortung für Abrechnungen»:** Erwartet hatte ich, dass durchgehend eine verantwortliche Person genannt wird. Gesehen: zweimal «Liegenschaftsverwalter», einmal «Vermieter» im selben Abschnitt (P-2).
- **/config als Verwalterin:** Erwartet hatte ich die Bereiche, die die Unterzeile ankündigt, oder einen Hinweis auf die fehlenden. Gesehen: nur «Abrechnung» unter der unveränderten Unterzeile (P-5; Screenshot `p2-03-_config.png`).
- **Link ein zweites Mal:** Erwartet hatte ich einen Hinweis, dass das Passwort schon festgelegt ist, mit einem Weg zur Anmeldung. Gesehen: Titel «Passwort festlegen» und die Meldung (Rolle «alert»), der Link gelte nicht mehr, ich solle um einen neuen bitten; kein Verweis auf die Anmeldung (P-3; `p2-10-second-signedin.png`, `p2-11-second-fresh.png`). Angemeldet sah ich dieselbe Meldung.
- **/login:** Erwartet hatte ich einen Text, der auch auf das Passwort aus dem Einladungslink passt. Gesehen: «… die bei der Einrichtung festgelegt wurden» (P-4; `p3-login.png`).

## Vorschläge

- **P-1:** /privacy öffnen, Abschnitt «Anmeldung». Ergänzen, dass Dwello für die Anmeldung mit Passwort das Passwort nur in umgerechneter Form (Hash) speichert, aus der es sich nicht zurückrechnen lässt, und dass es niemand sieht, auch kein Administrator. Den Anmeldeweg «mit E-Mail-Adresse und Passwort» neben Google nennen.
- **P-2:** /terms öffnen, Abschnitt «Verantwortung für Abrechnungen». Durchgehend «Vermieter» schreiben, wie in der Datenschutzerklärung, oder ausdrücklich sagen, dass die Rolle «Verwalter» nicht der verantwortliche Liegenschaftsverwalter ist. Auch die Unterzeile der Seite («wofür der Liegenschaftsverwalter verantwortlich ist») angleichen.
- **P-3:** Einladungslink öffnen, Passwort festlegen, Link erneut öffnen. In die Meldung aufnehmen: «Haben Sie Ihr Passwort schon festgelegt, melden Sie sich an.», mit einem Verweis auf die Anmeldung; erst danach der Rat, um einen neuen Link zu bitten.
- **P-4:** /login abgemeldet öffnen. Text etwa: «Melden Sie sich mit Ihrer E-Mail-Adresse und Ihrem Passwort an, das Sie bei der Einrichtung oder über Ihren Einladungslink festgelegt haben.»
- **P-5:** Als Verwalterin /config öffnen. Die Unterzeile an die sichtbaren Bereiche anpassen und darunter einen Hinweis geben, etwa: «Weitere Einstellungen öffnet nur ein Administrator.»

## Nicht geprüft

- Was beim Deaktivieren oder Entfernen eines Benutzers mit einer offenen Sitzung geschieht und ob diese Änderungen ins Protokoll kommen: Ich durfte ausser dem Passwort nichts speichern. Als Administratorin habe ich die Benutzerseite nur gelesen.
- Ob «Daten exportieren» auf der Mieterseite für die Verwalterin ausgeblendet ist: Ich habe als Verwalterin keine Mieterseite geöffnet.
- Einen abgelaufenen (nicht benutzten) Link: Der Zustand lässt sich nicht herstellen. Die Meldung beim zweiten Öffnen deckt beide Fälle mit einem Text ab.
