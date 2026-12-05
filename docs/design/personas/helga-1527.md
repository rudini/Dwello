# Helga – #1527 Benutzer mit den Rollen Administrator und Verwalter

Persona: Helga, 68, Desktop 1440 × 900 bei 150 % Zoom (auch 200 % angesehen), Maus. Angemeldet als Administrator «Vera Verwalter». Aufgabe: meine Tochter (tochter-1527@example.ch) als «Verwalter» hinzufügen, vorher herausfinden, was ein Verwalter und was nur ein Administrator darf, den Einladungslink kopieren, verstehen, wofür er ist, und herausfinden, wie ich ihr den Zugang später wieder wegnehme (nicht ausführen).

Gespeichert habe ich nur: den Benutzer tochter-1527@example.ch (Verwalter) und zwei neue Einladungslinks für sie. Die Benutzer anna-1527, sven-1527 und weber-1527 hat jemand anders angelegt; ich habe sie nicht angefasst.

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Major | Einstellungen › Benutzer, Liste | Nach «Neuen Einladungslink erstellen» in der Zeile meiner Tochter passiert dort, wo ich geklickt habe, sichtbar nichts. Der Link erscheint ganz oben auf der Seite, bei 200 % rund 2600 Pixel weiter oben, ausserhalb des Bildes. Auch der Fokus springt nicht dorthin. Ich hätte nochmals geklickt, und dann gilt jeder frühere Link nicht mehr. |
| P-2 | Minor | Einstellungen › Benutzer, Liste | Meine Tochter steht gleich nach dem Hinzufügen mit dem Status «aktiv» in der Liste, obwohl sie den Link noch gar nicht geöffnet und kein Passwort festgelegt hat. Ich hätte gemeint, sie sei schon fertig eingerichtet. |
| P-3 | Minor | Einstellungen › Benutzer, Liste | Beim Knopf «Deaktivieren» steht keine Erklärung. Ich weiss nicht, ob meine Tochter dann gelöscht wird, ob ich sie später wieder einschalten kann und ob das, was sie erfasst hat, bleibt. Darum habe ich ihn nicht angerührt. |
| P-4 | Minor | Einstellungen › Benutzer, Einladungslink | «Er gilt 7 Tage und nur einmal»: Ich verstehe nicht, ob «einmal» heisst «einmal öffnen» oder «einmal ein Passwort festlegen». Wenn meine Tochter den Link anklickt und das Fenster wieder schliesst: Ist er dann schon verbraucht? |
| P-5 | Minor | Einstellungen › Benutzer, nach «Benutzer hinzufügen» | Nach dem Hinzufügen blieb die Seite dort stehen, wo der Knopf war. Die grüne Meldung «tochter-1527@example.ch steht jetzt in der Liste der Benutzer.», die Überschrift «Einladungslink für …» und der Link selbst waren über dem Bildrand. Zu sehen war nur der Erklärtext und «Link kopieren» (Bildschirmfoto 04b). Für wen der Link ist, sah ich erst nach dem Hinaufscrollen. |

## Beobachtungen

- Die Erklärung der Rollen steht direkt über der Auswahl, und ich habe sie verstanden: Ein Verwalter erfasst und ändert Gebäude, Wohnungen, Mieter, Mietverträge, Rechnungen, Abrechnungen und Dokumente und versendet Abrechnungen und Mahnungen. Ein Administrator darf zusätzlich Benutzer verwalten, Daten exportieren, Dwello aktualisieren und die Einstellungen zu Absender und Konto, KI, Zugangsschlüsseln, Sicherung, Updates und Protokoll öffnen. Das ist ein langer Absatz. Die Wörter «Zugangsschlüssel für KI-Programme» und «Sicherung» sagen mir nichts. Für meine Entscheidung hat er aber gereicht: Meine Tochter wird «Verwalter».
- «Verwalter» ist schon vorausgewählt. Das war gut, ich hätte sonst gezögert.
- Der Hilfetext zur E-Mail-Adresse sagt «über Google oder Microsoft, wenn Dwello das anbietet». Ob mein Dwello das anbietet, weiss ich nicht.
- Auf dem ganzseitigen Bildschirmfoto direkt nach dem Hinzufügen (04-added) war im Formular «Benutzer hinzufügen» keine der beiden Rollen angekreuzt. Nachdem ich die Seite neu geladen hatte, war «Verwalter» wieder angekreuzt. Einen zweiten Benutzer habe ich nicht angelegt, darum weiss ich nicht, was Dwello ohne Rolle tut.
- «Link kopieren» hat funktioniert. In der Zwischenablage stand genau der angezeigte Link, und unten rechts erschien «Der Link ist kopiert.» (06c).
- Wofür der Link ist, habe ich verstanden: Ich gebe ihn meiner Tochter per E-Mail oder Nachricht, Dwello verschickt ihn nicht selbst. Mit dem Link legt sie ihr Passwort fest. Er gilt 7 Tage. Verliert sie ihn, erstelle ich mit «Neuen Einladungslink erstellen» einen neuen. Der Satz unter der Liste sagt, dass der alte Link dann nicht mehr gilt und dass das auch bei einem vergessenen Passwort hilft. Gut ist auch die Warnung «Wer den Link hat, kann ein Passwort für diesen Benutzer festlegen».
- Wie ich ihr den Zugang wegnehme, finde ich über den Knopf «Deaktivieren» in ihrer Zeile. Was er genau bewirkt, siehe P-3.
- Lange E-Mail-Adressen brechen mitten im Wort um, zum Beispiel «tochter-1527@exampl / e.ch» und «anna-1527@example.c / h» (bei 150 %). Das liest sich schlecht.
- Bei meiner eigenen Zeile steht «Sie sind der einzige aktive Administrator. Geben Sie zuerst einem anderen aktiven Benutzer die Rolle «Administrator».» Das ist verständlich, aber im ersten Moment war mir nicht klar, wozu ich das «zuerst» tun soll. Gemeint ist wohl: bevor ich mich selbst ändern kann.
- Bei 150 % zeigt die Seitenleiste nur die Einträge bis «Dokumente». «Einstellungen» sieht man dort nicht, ohne in der Leiste zu scrollen. Ich bin über die Adresse /config eingestiegen. Auf der Seite Einstellungen ist «Benutzer» unter «Daten und Sicherheit» gut zu finden, mit dem Satz «Wer Dwello nutzen darf und mit welcher Rolle».
- Bei 200 % kann man nicht seitwärts scrollen, und Knöpfe und Felder sind gross genug.

## Aufgabe geschafft: ja

Meine Tochter ist als Verwalter angelegt, und der Link liegt kopiert bereit. Den ersten Link habe ich allerdings verloren, weil ich die Seite neu geladen habe, bevor ich ihn kopiert hatte. Darum habe ich einen neuen erstellt, und dabei bin ich in P-1 gelaufen.

## Aufwand

Etwa 15 Minuten und 7 Durchgänge im Browser: Übersicht, Einstellungen, Benutzer, Hinzufügen, neu geladen, neuer Link und Kopieren bei 150 %, neuer Link bei 200 %.

## Ablauf

- Benutzer hinzufügen. Erwartet: eine Bestätigung und den Link gleich dort, wo ich hinschaue. Gesehen: Die Seite blieb an der alten Stelle stehen, Meldung und Link-Überschrift waren über dem Bildrand, nur «Link kopieren» und der Erklärtext waren sichtbar (P-5).
- Liste nach dem Hinzufügen. Erwartet: etwas wie «eingeladen» oder «wartet auf Anmeldung». Gesehen: «aktiv» (P-2).
- «Neuen Einladungslink erstellen» in der Zeile meiner Tochter. Erwartet: Der Link erscheint bei der Zeile oder die Seite springt zu ihm. Gesehen: Der Knopf ist kurz hervorgehoben, sonst bleibt alles gleich. Der Link steht ganz oben (07c gegen 07d, P-1).
- Zugang wegnehmen. Erwartet: ein Knopf mit einer kurzen Erklärung, was dann geschieht. Gesehen: nur «Deaktivieren» ohne Erklärung (P-3).

## Vorschläge

- **P-1:** Einstellungen › Benutzer öffnen, bis zur Zeile tochter-1527@example.ch scrollen und «Neuen Einladungslink erstellen» klicken: Bei der Zeile ändert sich nichts. Was helfen würde: Den Link (oder wenigstens eine Meldung «Neuer Link erstellt, siehe oben») bei der Zeile anzeigen, oder nach dem Klick zur Link-Box springen und den Fokus auf deren Überschrift setzen.
- **P-2:** Einen Benutzer hinzufügen und die Liste ansehen: Dort steht «aktiv». Was helfen würde: ein eigener Status wie «eingeladen, hat noch kein Passwort festgelegt», bis die Person den Link benutzt hat.
- **P-3:** In einer Zeile auf «Deaktivieren» schauen. Was helfen würde: ein Satz beim Knopf, etwa «Die Person kann sich nicht mehr anmelden. Was sie erfasst hat, bleibt. Sie können sie später wieder aktivieren.» (falls das so stimmt), und eine Bestätigung, die das noch einmal sagt.
- **P-4:** Den Erklärtext beim Einladungslink lesen. Was helfen würde: «Er gilt 7 Tage. Sobald die Person ein Passwort festgelegt hat, gilt er nicht mehr.» (falls das gemeint ist).
- **P-5:** Bei 150 % eine Adresse eintragen und «Benutzer hinzufügen» klicken: Meldung und Überschrift sind über dem Bildrand. Was helfen würde: nach dem Speichern zur Meldung oder zur Link-Box springen, Fokus auf ihre Überschrift.

## Nicht geprüft

- **«Deaktivieren»:** nicht geklickt, weil die Aufgabe das verbietet. Darum weiss ich nicht, ob eine Bestätigung kommt und was sie sagt.
- **Die Einladungsseite (/invite?token=…):** nicht geöffnet. Ich wollte den Link meiner Tochter nicht verbrauchen, falls schon das Öffnen zählt (siehe P-4). Was sie dort sieht, weiss ich darum nicht.
- **Anmeldung als Verwalter:** Ob meine Tochter wirklich nur das darf, was der Text sagt, konnte ich nicht prüfen. Ich habe nur die Sitzung des Administrators.
- **Ein zweiter Benutzer:** nicht angelegt, weil die Aufgabe nur einen erlaubt. Darum ist offen, was Dwello tut, wenn nach dem Speichern keine Rolle angekreuzt ist.
- **Bildschirmfotos und Skripte:** in /tmp/claude-0/s/447884775333/scratchpad/persona-helga/ (03-users.png, 04-added.png, 04b-viewport.png, 06a-after-newlink.png, 06c-copied.png, 07c-200-after.png, 07d-200-linkpanel.png).
