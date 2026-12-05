# Helga – Zahlung aus dem Bankauszug übernehmen (camt)

Persona: Helga, 68, Desktop 1440 × 900 bei 150 % Zoom (Gegenprobe 200 %), Maus. App: Persona-Stack http://localhost:3300 mit Demodaten. Gespeichert habe ich nur im Gebäude «Musterhaus Zentrum» (Zahlung von Hans Müller, Wohnung 1.01).

| ID | Schwere | Bildschirm | Befund |
|---|---|---|---|
| P-1 | Minor | Bankauszug hochladen | Der Hilfetext unter «Datei der Bank» ist für mich voller Fachwörter: «camt.054», «camt.053», «ISO 20022», «Buchungsdetails». Ich weiss nicht, welches davon ich im E-Banking anklicken muss, und «QR-Referenz» im Einleitungssatz wird nirgends erklärt (dass das die lange Nummer auf dem Einzahlungsschein ist, den der Mieter bekommen hat, hätte ich gerne gelesen). |
| P-2 | Minor | Bankauszug hochladen | Drei Wörter für dieselbe Datei: Überschrift «Bankauszug», Hilfetext «Gutschriften als Datei» und dann «Ein Kontoauszug … geht auch». Ich war unsicher, ob «Bankauszug» und «Kontoauszug» dasselbe sind und was ich bei der Bank holen soll. |
| P-3 | Minor | Bankauszug hochladen, Vorschlag | Der Vorschlag zeigt Hans Müller, die Abrechnung und «Zahlung über CHF 215.80 vom 20.11.2026», sagt aber nicht, was beim Übernehmen passiert (dass die Abrechnung danach als «Bezahlt» gilt) und nicht, dass der Betrag genau der Nachzahlung entspricht. Der Knopf heisst «Zahlungen übernehmen» (Mehrzahl), obwohl es nur eine ist; ich habe kurz gezögert, ob noch mehr mitgespeichert wird. |

## Beobachtungen

- Der Weg war leicht zu finden: Auf der Liste der Nebenkostenabrechnungen steht oben gleich neben «Abrechnungen erstellen» der Knopf «Bankauszug hochladen».
- Der Satz «Festgehalten wird erst, wenn Sie bestätigen.» hat mich beruhigt; ich wusste, dass das Hochladen allein nichts verändert. Ebenso «Dwello speichert die Datei nicht.»
- Ohne Datei auf «Bankauszug lesen» geklickt: rote Meldung «Wählen Sie die Datei Ihrer Bank aus.» direkt beim Feld. Klar.
- Falsche Datei (rechnung.pdf): Meldung «Diese Datei ist kein Bankauszug im Format camt.053 oder camt.054. Laden Sie im E-Banking die Gutschriften als camt-Datei (XML) herunter und wählen Sie diese aus.» Ich verstehe, dass die Datei falsch ist und was ich tun soll; nur «camt» bleibt ein Rätselwort (siehe P-1). Der Dateiname «rechnung.pdf» blieb sichtbar, so sah ich, welche Datei ich erwischt hatte.
- Nach dem Übernehmen landete ich wieder auf der Liste; oben rechts kam ein grüner Hinweis «1 Zahlung übernommen.». Er nennt nicht, für wen, und lag über dem Suchfeld. Bei Hans Müller stand jetzt «Bezahlt» statt «Überfällig», die Zahl oben wechselte von 9 auf 10 Bezahlt und von 6 auf 5 Überfällig.
- In der Abrechnung von Hans Müller: «Status: Bezahlt», «Bezahlt am 20.11.2026» und im Verlauf «Bezahlt 20.11.2026». Daneben ein Knopf «Zahlung zurücksetzen» – gut zu wissen, dass ich einen Fehler rückgängig machen könnte.
- Dieselbe Datei nochmals hochgeladen: «Im Bankauszug ist keine Zahlung, die Dwello übernehmen kann …» und darunter «Bereits übernommen – Diese Gutschriften hat Dwello schon aus einem früheren Bankauszug festgehalten. Sie werden nicht noch einmal übernommen.» mit Betrag, Datum und Name. Das finde ich sehr gut, ich hätte sonst Angst vor doppelter Buchung.
- «Gutschrift» verstehe ich (Geld, das auf mein Konto kam). «Übernehmen» und «festhalten» sind verständlich.
- Bei 200 % Zoom passt die Seite ohne Seitwärtsscrollen; alles gut lesbar.
- Der Dateiauswahl-Knopf ist gross und klar beschriftet; neben ihm steht «Keine Datei ausgewählt» bzw. der Dateiname.

## Aufgabe geschafft: ja

## Aufwand

Etwa 4 Minuten, 9 Schritte: Liste öffnen, «Bankauszug hochladen», leer abschicken (Probe), falsche Datei wählen und lesen, richtige Datei wählen und lesen, Vorschlag prüfen, «Zahlungen übernehmen», Liste prüfen, Abrechnung Hans Müller öffnen.

## Ablauf

- Hilfetext lesen. Erwartet: ein Satz, welche Datei ich bei meiner Bank holen soll. Gesehen: «camt.054», «camt.053», «ISO 20022», «Buchungsdetails», «XML» – ich hätte nicht gewusst, was ich im E-Banking wähle (P-1, P-2).
- Vorschlag prüfen. Erwartet: ein Hinweis, dass die Abrechnung danach bezahlt ist, und ein Knopf für genau diese eine Zahlung. Gesehen: nur Name, Abrechnung, Betrag und Datum; Knopf in der Mehrzahl (P-3).
- Nach dem Übernehmen. Erwartet: eine Bestätigung mit dem Namen des Mieters. Gesehen: «1 Zahlung übernommen.» ohne Namen; ich musste Hans Müller in der Liste selbst suchen.

## Vorschläge

- **P-1:** Nebenkostenabrechnungen → «Bankauszug hochladen» → Hilfetext unter «Datei der Bank» lesen. Hilfe: zuerst in Alltagssprache sagen, was zu holen ist («die Liste der Zahlungseingänge als Datei, nicht als PDF»), die Formatnamen danach als Zusatz für die Bank. «QR-Referenz» kurz erklären: die Referenznummer auf dem QR-Einzahlungsschein, den Dwello mit der Abrechnung erstellt hat.
- **P-2:** gleiche Seite, Überschrift und Hilfetext vergleichen. Hilfe: ein Wort durchziehen oder sagen, dass «Kontoauszug» und «Gutschriften» beide als Bankauszug gelten.
- **P-3:** Bankauszug mit einer passenden Gutschrift lesen → Abschnitt «Zahlungen zum Übernehmen». Hilfe: pro Vorschlag ein Satz wie «Die Abrechnung gilt danach als bezahlt.» und «Betrag entspricht der Nachzahlung»; Knopf bei einer einzigen Zahlung in der Einzahl («Zahlung übernehmen»).

## Nicht geprüft

- Einen Bankauszug mit mehreren Gutschriften oder mit einer Gutschrift, deren Betrag nicht zur Nachzahlung passt: meine Datei enthielt nur die eine passende Zahlung; andere Dateien gehören anderen Personas.
- Eine ZIP-Datei: nicht Teil meiner Aufgabe.
- Den Datei-Dialog des Betriebssystems selbst (ob er PDF-Dateien überhaupt anzeigt): im Testbrowser wird die Datei direkt gesetzt, die Fehlermeldung des Servers habe ich gesehen.
- «Zahlung zurücksetzen»: nicht ausprobiert, weil die Zahlung als Ergebnis meiner Aufgabe stehen bleiben soll.
