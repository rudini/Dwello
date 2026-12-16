# ADR 0004: Kein zusätzliches Rate Limiting, Fehler nur im Log

- **Status:** angenommen (Product Owner, 26.10.2026, #725); ergänzt 16.12.2026 (#1701)
- **Szenario:** Sicherheit und Betrieb einer selbst betriebenen Installation für einen Vermieter

## Kontext

Weder die Web-App (`src/hooks.server.ts`) noch das Backend (`backend/src/app.ts`) begrenzen Anfragen. Für den Betrieb gab es kein Monitoring; `SENTRY_DSN` stand in `.env.example`, las aber nichts.

Eine Installation hat einen Vermieter (Einzelnutzer-MVP, unter 50 Wohnungen). Das Erraten von Zugangsdaten ist schon begrenzt:

- 5 falsche Passwörter sperren das Konto für 15 Minuten (`backend/src/services/local-account.service.ts`), seit #1701 ausser in bekannten Browsern (siehe Ergänzung).
- Falsche Einrichtungscodes werden seit #1701 nacheinander beantwortet, einer pro Sekunde (`backend/src/services/setup.service.ts`); bis dahin sperrten 5 falsche Codes die Einrichtung für 15 Minuten.
- Die Anmeldung mit Google begrenzt Google selbst.
- Seit #719/#753 ist nur die Web-App von aussen erreichbar.

## Entscheidung

1. **Kein zusätzliches Rate Limiting**, weder auf den Anmelde-Routen noch auf allen Routen. Wer mehr will, drosselt im Reverse Proxy (`docs/installation.md`, Abschnitt 8).
2. **Fehler nur im Log** des Servers (`docker logs`), über `src/lib/server/error-handler.ts` und die Ausgaben des Backends. Kein Error-Tracker wie Sentry; `SENTRY_DSN` ist aus `.env.example` entfernt.

## Verworfene Optionen

- **Anmelde-Routen pro IP begrenzen:** schützt zusätzlich vor vielen Versuchen auf verschiedene Adressen. Bei einem einzigen Konto deckt die Kontosperre das schon ab. Die Begrenzung hätte Code und eine neue Meldung in vier Sprachen gebraucht.
- **Alle Routen begrenzen:** könnte die eigene Arbeit stören (viele Rechnungen hochladen), mit dem meisten Aufwand.
- **Sentry wahlweise:** Fehlermeldungen können Mieterdaten enthalten. Die Datenschutzerklärung müsste den Empfänger nennen, und der Vermieter würde ein weiteres Werkzeug kaum ansehen.
- **Strukturierte Logs (JSON):** brächte erst einem Betreiber mit eigenem Werkzeug etwas.

## Tradeoffs und verbleibende Risiken

- Viele Anfragen auf die Web-App (Überlastung) bremst Dwello selbst nicht. Dafür ist der Reverse Proxy oder der Hoster zuständig.
- Fehler im Betrieb bemerkt nur, wer `docker logs` liest. Dwello meldet sie niemandem.
- Ändert sich die Annahme «ein Vermieter pro Installation», etwa durch mehrere Konten, ist dieser Entscheid neu zu prüfen.

## Ergänzung (Product Owner, 16.12.2026, #1701)

Mit mehreren Konten (#1527) konnte ein Fremder, der eine Adresse kennt, deren Konto mit 5 Anfragen alle 15 Minuten dauerhaft sperren, und die Einrichtung blockieren. Weiterhin gibt es keine Begrenzung pro IP-Adresse (Punkt 1 gilt); stattdessen:

- **Bekannter Browser:** Ein Browser, der sich schon einmal mit dem richtigen Passwort angemeldet hat, trägt das Cookie «dwello_device» (Zufallswert und Prüfwert, an das Konto gebunden). Er gilt nur bis zum nächsten neuen Passwort. Seine Fehlversuche zählen nur für ihn, im Arbeitsspeicher und getrennt von denen unbekannter Adressen; die Sperre des Kontos hält ihn nicht auf. Unbekannte Browser teilen sich die Sperre des Kontos wie bisher, so bleibt Erraten auf 5 Versuche je 15 Minuten und Konto begrenzt (`backend/src/services/known-browser.service.ts`).
- **Unbekannte Adressen** zählen und sperren gleich wie bekannte, damit die Antwort nicht verrät, welche Adresse ein Konto hat.
- **Einrichtungscode:** Falsche Codes werden nacheinander beantwortet, einer pro Sekunde, statt die Einrichtung zu sperren; gleichzeitige Versuche sind nicht schneller, der Code mit 40 Bit bleibt unerratbar. Der richtige Code wartet nie.
- **Verworfen: Sperre pro IP-Adresse.** Hinter Caddy sähe Dwello nur Caddy als Absender, ohne Caddy könnte ein Absender seine Adresse selbst angeben, und wer viele Adressen hat, bekäme je Adresse 5 Versuche.

Verbleibendes Risiko: Ein neuer Browser des Besitzers ist während einer Sperre durch Fremde ebenfalls gesperrt. An einem Computer, den mehrere benutzen, bleibt der Browser auch nach «Abmelden» bekannt.
