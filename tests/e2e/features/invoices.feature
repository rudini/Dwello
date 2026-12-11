# language: de
@invoices
Funktionalität: Rechnungsliste
  Als Liegenschaftsverwalter
  möchte ich alle Rechnungen überblicken
  damit ich sehe, welche Kosten in die Nebenkostenabrechnung einfliessen

  Grundlage:
    Angenommen das Gebäude "Seeblick" in "Winterthur" existiert
    Und "Hauswart Huber" stellt dem Gebäude "Seeblick" "450.00" Franken für "Treppenhausreinigung Q1" in der Kategorie "Hauswart" in Rechnung
    Und der Liegenschaftsverwalter ist auf der Rechnungsliste

  Szenario: Rechnungen nach Rechnungssteller suchen
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Hauswart Huber" sucht
    Dann sieht der Liegenschaftsverwalter die Rechnung von "Hauswart Huber" über "CHF 450.00" in der Kategorie "Hauswart"
    Und die Rechnungsliste enthält genau 1 Rechnung

  Szenario: Rechnungen nach Gebäude filtern
    Wenn der Liegenschaftsverwalter die Rechnungen nach dem Gebäude "Seeblick" filtert
    Dann sieht der Liegenschaftsverwalter die Rechnung von "Hauswart Huber" über "CHF 450.00" in der Kategorie "Hauswart"
    Und die Rechnungsliste enthält genau 1 Rechnung

  # #662: eine Wahl im Filter gilt sofort, ohne «Suchen»; ein nicht gesuchter Text gilt nicht und weicht der Suche (#680)
  Szenario: Eine Wahl im Filter zeigt die Rechnungen sofort, ohne den nicht gesuchten Text
    Angenommen "Dachdecker Meier" stellt dem Gebäude "Seeblick" "3200.00" Franken für "Dachreparatur" in der Kategorie "Reparaturen" in Rechnung
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Dachdecker Meier" sucht
    Und der Liegenschaftsverwalter "Hauswart Huber" in die Suche eingibt
    Und der Liegenschaftsverwalter im Filter "Umlagefähigkeit" "Nicht umlagefähig" wählt
    Dann sieht der Liegenschaftsverwalter die Rechnung von "Dachdecker Meier" über "CHF 3’200.00" in der Kategorie "Reparaturen"
    Und die Rechnungsliste enthält genau 1 Rechnung
    Und zeigt die Suche "Dachdecker Meier"
    Und bleibt der Fokus im Filter "Umlagefähigkeit"

  # #1622: auf dem Telefon stehen nur die Suche und «Suchen»; die übrigen Filter öffnen sich hinter «Filter» und bleiben
  # offen, solange einer gesetzt ist
  Szenario: Filter auf dem Telefon öffnen sich hinter «Filter»
    Angenommen der Liegenschaftsverwalter benutzt ein Telefon
    Dann sieht der Liegenschaftsverwalter die Suche der Liste, aber den Filter "Gebäude" nicht
    Wenn der Liegenschaftsverwalter die Filter der Liste öffnet
    Und der Liegenschaftsverwalter im Filter "Gebäude" "Seeblick" wählt
    Dann die Rechnungsliste enthält genau 1 Rechnung
    Und sieht der Liegenschaftsverwalter den Filter "Gebäude" auch nach erneutem Laden der Seite

  Szenario: Rechnungen eines Jahres anzeigen
    Angenommen im Gebäude "Seeblick" gibt es eine Heizkostenrechnung über "3600.00" Franken für 2024
    Und im Gebäude "Seeblick" gibt es eine Heizkostenrechnung über "4100.00" Franken für 2025
    Wenn der Liegenschaftsverwalter die Rechnungen des Jahres 2024 im Gebäude "Seeblick" anzeigt
    Dann die Rechnungsliste enthält genau 1 Rechnung

  # #454 (#408 Punkt 1): der Filter «Abrechnungsperiode» zeigt die Rechnungen, die eine Abrechnung der Periode nimmt:
  # ohne Leistungszeitraum nach Rechnungsdatum, mit Leistungszeitraum, wenn er die Periode berührt (Regel 1); PO
  # 2026-10-20 (Fachreview 454-1 E-1): auch die nicht umlagefähigen, getrennt nach Umlagefähigkeit
  Szenario: Rechnungen einer Abrechnungsperiode anzeigen
    Angenommen im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Heizung" über "900" Franken vom "2026-01-20" für die Zeit vom "2025-10-01" bis "2025-12-31"
    Und im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Hauswart" über "300" Franken vom "2025-11-15"
    Und im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Hauswart" über "200" Franken vom "2025-09-30"
    Und im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Hauswart" über "250" Franken vom "2025-12-20" für die Zeit vom "2026-01-01" bis "2026-03-31"
    Und im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Reparaturen" über "400" Franken vom "2025-11-20"
    Wenn der Liegenschaftsverwalter die Rechnungen der Abrechnungsperiode vom "2025-10-01" bis "2025-12-31" im Gebäude "Seeblick" anzeigt
    Dann nennt die Rechnungsliste den Filter "Rechnungen von Seeblick, die in die Abrechnungsperiode 01.10.2025 – 31.12.2025 fallen (nach Leistungszeitraum, sonst Rechnungsdatum)"
    Und nennt die Rechnungsliste die Rechnung "Heizung 2026-01-20" unter "Umlagefähige Kosten"
    Und nennt die Rechnungsliste die Rechnung "Hauswart 2025-11-15" unter "Umlagefähige Kosten"
    Und nennt die Rechnungsliste die Rechnung "Reparaturen 2025-11-20" unter "Nicht umlagefähige Kosten"
    Und die Rechnungsliste enthält genau 3 Rechnungen

  # Fachreview 454-1 V-11: ein Leistungszeitraum über die Periode hinaus zählt nur mit seinen Tagen in der Periode
  # (900 × 31 / 90 Tage = 310.00), wie im PDF (#241)
  Szenario: Teil einer Rechnung in der Abrechnungsperiode nennen
    Angenommen im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Hauswart" über "900" Franken vom "2026-01-10" für die Zeit vom "2025-12-01" bis "2026-02-28"
    Wenn der Liegenschaftsverwalter die Rechnungen der Abrechnungsperiode vom "2025-10-01" bis "2025-12-31" im Gebäude "Seeblick" anzeigt
    Dann nennt die Rechnungsliste bei der Rechnung "Hauswart 2026-01-10" "davon CHF 310.00 in der Abrechnungsperiode"

  Szenario: Nicht umlagefähige Rechnungen anzeigen
    Angenommen "Dachdecker Meier" stellt dem Gebäude "Seeblick" "3200.00" Franken für "Dachreparatur" in der Kategorie "Reparaturen" in Rechnung
    Wenn der Liegenschaftsverwalter die nicht umlagefähigen Rechnungen im Gebäude "Seeblick" anzeigt
    Dann sieht der Liegenschaftsverwalter die Rechnung von "Dachdecker Meier" über "CHF 3’200.00" in der Kategorie "Reparaturen"
    Und die Rechnungsliste enthält genau 1 Rechnung

  # #687: nicht umlagefähig ist kein Fehler, also keine Warnung
  Szenario: Nicht umlagefähige Rechnung ohne Warnung in der Liste
    Angenommen "Dachdecker Meier" stellt dem Gebäude "Seeblick" "3200.00" Franken für "Dachreparatur" in der Kategorie "Reparaturen" in Rechnung
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Dachdecker Meier" sucht
    Dann bezeichnet die Rechnungsliste die Rechnung von "Dachdecker Meier" ohne Warnung als nicht umlagefähig

  Szenario: Manuell kategorisierte Rechnung
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Hauswart Huber" sucht
    Dann ist die Rechnung von "Hauswart Huber" als "Manuell" kategorisiert

  Szenario: Zur Erfassung einer neuen Rechnung wechseln
    Wenn der Liegenschaftsverwalter eine neue Rechnung erfassen will
    Dann ist der Liegenschaftsverwalter auf der Seite "Neue Rechnung"

  Szenario: Rechnung ansehen
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Hauswart Huber" sucht
    Und der Liegenschaftsverwalter die Rechnung von "Hauswart Huber" ansieht
    Dann ist der Liegenschaftsverwalter auf der Detailseite der Rechnung von "Hauswart Huber"

  Szenario: Rechnung aus der Liste bearbeiten
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Hauswart Huber" sucht
    Und der Liegenschaftsverwalter die Rechnung von "Hauswart Huber" bearbeiten will
    Dann ist der Liegenschaftsverwalter auf der Seite "Rechnung bearbeiten"

  Szenario: Mehrere Rechnungen hochladen und erstellen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" und das Foto der Rechnung von "Gartenbau Grün" hochlädt
    Dann erinnert Dwello daran, die Originalrechnungen aufzubewahren
    Und schlägt die KI für die Rechnung von "Elektro Blitz" den Betrag "1250.00", die Rechnungsnummer "R-1001" und die Kategorie "Allgemeinstrom" vor
    Und ist bei der Rechnung von "Elektro Blitz" das Rechnungsdatum als unsicher markiert
    Wenn der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Gartenbau Grün" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "2 Rechnungen erstellt"
    Und verlinkt Dwello die erstellte Rechnung von "Elektro Blitz" vom "31.03.2026"
    Wenn der Liegenschaftsverwalter die Rechnungen nach dem Gebäude "Seeblick" filtert
    Dann die Rechnungsliste enthält genau 3 Rechnung
    Wenn der Liegenschaftsverwalter die Rechnung von "Elektro Blitz" ansieht
    Dann öffnet der Beleg die PDF-Rechnung von "Elektro Blitz"

  # Ohne Grafikkarte liest die KI eine Datei über eine Minute lang (#419); die KI-Ersatzattrappe liest «… Langsam» nach 35 s
  Szenario: Dwello wartet auf eine KI, die zum Lesen länger als eine halbe Minute braucht
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz Langsam" hochlädt
    Dann schlägt die KI nach dem langen Lesen für die Rechnung von "Elektro Blitz Langsam" den Betrag "1250.00" vor

  Szenario: Eine Datei, die weder PDF noch Bild ist, blockiert die anderen nicht
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" und die Word-Datei "notizen.docx" hochlädt
    Dann sagt die Datei "notizen.docx" "Dwello nimmt nur PDF-, JPG- und PNG-Dateien an. Speichern Sie die Datei als PDF und wählen Sie sie erneut."
    Wenn der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "1 Rechnung erstellt"

  # #245: eine abgelehnte Datei zählt nicht als gelesen (Fachreview 233-2 V-10)
  Szenario: Dwello sagt, was nach dem Lesen zu tun ist, und meldet eine entfernte Datei
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" und die Word-Datei "notizen.docx" hochlädt
    Dann meldet Dwello "Bitte prüfen: 1. Nicht möglich: 1."
    Wenn der Liegenschaftsverwalter die Datei "notizen.docx" entfernt
    Dann meldet Dwello "notizen.docx entfernt."

  # #743: ist die letzte Datei entfernt, kann der Liegenschaftsverwalter das Gebäude wieder wählen; auch ein Screenreader hört es
  Szenario: Nach der letzten entfernten Datei meldet Dwello, dass das Gebäude wieder wählbar ist
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die Word-Datei "notizen.docx" hochlädt
    Und der Liegenschaftsverwalter die Datei "notizen.docx" entfernt
    Dann meldet Dwello "notizen.docx entfernt. Sie können das Gebäude wieder wählen."

  # Persona Sven 743 P-1: ein Rechnungsdatum, das nach dem Fehler eingetippt und wieder gelöscht wird, nennt beim
  # nächsten Erstellen wieder seinen Fehler
  Szenario: Ein wieder gelöschtes Rechnungsdatum nennt beim nächsten Erstellen seinen Fehler
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt, während die KI nicht verfügbar ist
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" das Rechnungsdatum "2026-03-31" eingibt und wieder löscht
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Bitte geben Sie ein Datum ein." nicht mehr
    Wenn der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Bitte geben Sie ein Datum ein."

  # #743 (Fachreview 743-1 V-2): auch beim Hochladen hat die Rechnungsnummer höchstens 50 Zeichen; Dwello kürzt sie nicht
  # und erstellt die Rechnung nicht
  Szenario: Bei einer zu langen Rechnungsnummer beim Hochladen sagt Dwello, was zu tun ist
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt, während die KI nicht verfügbar ist
    Und der Liegenschaftsverwalter bei der Datei den Rechnungssteller "Elektro Blitz", die Beschreibung "Treppenhauslicht", den Betrag "180.00" und das Rechnungsdatum "2026-03-31" erfasst
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" die Kategorie "Allgemeinstrom" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" die Rechnungsnummer "R-12345678901234567890123456789012345678901234567890" eingibt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Höchstens 50 Zeichen. Kürzen Sie den Text."
    Und hat die Datei von "Elektro Blitz" die Rechnungsnummer "R-12345678901234567890123456789012345678901234567890"

  # #742: auch wer einen Screenreader nutzt, hört, wie viele Rechnungen Dwello erstellen wird
  Szenario: Dwello meldet, wie viele Rechnungen bereit zum Erstellen sind
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Dann meldet Dwello "Bitte prüfen: 1. Bereit zum Erstellen: 1."

  Szenario: Eine hochgeladene Datei gross ansehen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Und der Liegenschaftsverwalter die Datei von "Elektro Blitz" gross ansieht
    Dann zeigt ein neuer Tab die Datei als PDF

  # #245: der Hinweis sagt, dass die KI diese Datei nicht gelesen hat, und geht, sobald die Pflichtfelder ausgefüllt sind; die Felder in der Reihenfolge des Formulars
  # #548: «Füllen Sie die Felder mit einer Fehlermeldung aus.» geht mit dem Hinweis, sobald der Verteilschlüssel gewählt ist, nicht erst beim nächsten Erstellen
  Szenario: Rechnung ohne KI aus einer Datei erfassen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt, während die KI nicht verfügbar ist
    Dann sagt die Datei von "Elektro Blitz" "Die KI hat diese Datei nicht gelesen. Füllen Sie die Felder aus."
    Und sagt die Datei von "Elektro Blitz" "Füllen Sie aus: Rechnungsdatum, Betrag, Rechnungssteller, Beschreibung."
    Wenn der Liegenschaftsverwalter bei der Datei den Rechnungssteller "Elektro Blitz", die Beschreibung "Treppenhauslicht", den Betrag "180.00" und das Rechnungsdatum "2026-03-31" erfasst
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt die Datei von "Elektro Blitz" "Wählen Sie eine Kategorie."
    Und sagt die Datei von "Elektro Blitz" "Füllen Sie die Felder mit einer Fehlermeldung aus."
    Und sagt die Datei von "Elektro Blitz" nicht "Die KI hat diese Datei nicht gelesen"
    Wenn der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" die Kategorie "Allgemeinstrom" wählt
    Dann sagt die Datei von "Elektro Blitz" nicht "Wählen Sie eine Kategorie."
    Wenn der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Dann bietet Dwello "1 Rechnung erstellen" an
    Und hat die Datei von "Elektro Blitz" keinen Hinweis mehr
    Wenn der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "1 Rechnung erstellt"

  # #548 (Persona Helga P-1): die gewählte Kategorie bringt ihren Verteilschlüssel mit; das Feld fragt dann nicht mehr danach
  Szenario: Die Kategorie bringt den Verteilschlüssel und nimmt seinen Fehler zurück
    Angenommen im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Allgemeinstrom" über "120" Franken vom "2026-01-15"
    Und der Liegenschaftsverwalter ist auf der Rechnungsliste
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt, während die KI nicht verfügbar ist
    Und der Liegenschaftsverwalter bei der Datei den Rechnungssteller "Elektro Blitz", die Beschreibung "Treppenhauslicht", den Betrag "180.00" und das Rechnungsdatum "2026-03-31" erfasst
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Wählen Sie, wie die Kosten verteilt werden."
    Wenn der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" die Kategorie "Allgemeinstrom" wählt
    Dann bietet Dwello "1 Rechnung erstellen" an
    Und sieht der Liegenschaftsverwalter die Fehlermeldung "Wählen Sie, wie die Kosten verteilt werden." nicht mehr

  # #245: eine schon erfasste Rechnung verlangt nichts zum Ausfüllen (Marco 233)
  Szenario: Eine schon erfasste Rechnung wird nicht doppelt erstellt
    Angenommen die Rechnung von "Hauswart Huber" hat die Rechnungsnummer "R-1001"
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Hauswart Huber" hochlädt
    Dann sagt die Datei von "Hauswart Huber" "Diese Rechnung ist schon erfasst."
    Und ist die Datei von "Hauswart Huber" nicht zum Erstellen ausgewählt
    Und sagt die Datei von "Hauswart Huber" nicht "Wählen Sie eine Kategorie."

  # #245: zuerst der Weg, den auch ein Anfänger gehen kann (Anna 233 P-4)
  Szenario: Eine Datei mit mehreren Rechnungen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Sammelscan" hochlädt
    Dann sagt die Datei von "Sammelscan" "Diese Datei enthält mehrere Rechnungen. Erfassen Sie jede mit «Rechnung erfassen» und fügen Sie diese Datei danach auf ihrer Seite mit «Beleg hinzufügen» an, oder laden Sie jede Rechnung als eigene Datei hoch."
    Und ist die Datei von "Sammelscan" nicht zum Erstellen ausgewählt

  # Die KI-Ersatzattrappe erkennt am Rechnungssteller, was auf der Rechnung steht (backend/scripts/llm-stub.ts)
  # #455: eine kurze Zeile mit dem abgezogenen und dem vorgeschlagenen Betrag, die Regel als Hilfetext darunter
  Szenario: Schlussrechnung mit abgezogenen Akontorechnungen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Werke Schlussrechnung" hochlädt
    Dann sagt die Datei von "Werke Schlussrechnung" "Auf der Rechnung sind Akontorechnungen von CHF 1’000.00 abgezogen. Als Betrag ist das Total vor dem Abzug vorgeschlagen: CHF 1’250.00."
    Und erklärt der Hinweis zu den Akontorechnungen von "Werke Schlussrechnung" "Haben Sie die Akontorechnungen schon erfasst, löschen Sie sie auf ihrer Seite mit «Rechnung löschen», auch wenn sie schon abgerechnet sind. Sind ihre Dateien hier ausgewählt, entfernen Sie diese mit «Datei entfernen». Sonst zählen sie doppelt. Übernehmen Sie den Leistungszeitraum der Rechnung. War eine Akontorechnung schon abgerechnet, führen Sie danach die Abrechnungen mit ihr nach: Entwürfe mit «Neu berechnen», versendete oder bezahlte mit «Abrechnung berichtigen». So trägt jede Abrechnungsperiode ihre tatsächlichen Kosten."

  # #455: eine Akontorechnung allein zählt sonst mit der Schlussrechnung doppelt (Art. 257b Abs. 1 OR)
  Szenario: Eine Akontorechnung ist nicht zum Erstellen ausgewählt
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Werke Akontorechnung" hochlädt
    Dann sagt die Datei von "Werke Akontorechnung" "Das ist eine Akontorechnung: ein Vorschuss, den der Rechnungssteller später mit der Schlussrechnung abrechnet. Erfassen Sie in der Regel nur die Schlussrechnung mit dem Total. Kommt die Schlussrechnung erst nach der Abrechnung dieser Periode, setzen Sie das Häkchen bei «Diese Rechnung erstellen» und erfassen Sie die Akontorechnung; löschen Sie sie, wenn Sie die Schlussrechnung erfassen."
    Und ist die Datei von "Werke Akontorechnung" nicht zum Erstellen ausgewählt
    Und sagt die Datei von "Werke Akontorechnung" nicht "Wählen Sie eine Kategorie."

  # #455: kommt die Schlussrechnung erst nach der Abrechnung, erfasst der Liegenschaftsverwalter die Akontorechnung selbst
  Szenario: Eine ausgewählte Akontorechnung erstellen
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Werke Akontorechnung" hochlädt
    Und der Liegenschaftsverwalter die Datei von "Werke Akontorechnung" zum Erstellen auswählt
    Dann sagt die Datei von "Werke Akontorechnung" "Wählen Sie eine Kategorie."
    Wenn der Liegenschaftsverwalter bei der Datei von "Werke Akontorechnung" die Kategorie "Allgemeinstrom" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Werke Akontorechnung" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "1 Rechnung erstellt"

  # #245: der Rest bekommt dieselbe Datei als Beleg; die Zeile sagt, warum sie nicht ausgewählt ist
  Szenario: Rechnung mit Kosten, die nicht umlagefähig sind
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Lift Service und Reparatur" hochlädt
    Dann sagt die Datei von "Lift Service und Reparatur" "Die Rechnung enthält Kosten, die nicht umlagefähig sind (z. B. Reparaturen). Tragen Sie hier nur den umlagefähigen Betrag ein. Erfassen Sie den Rest danach mit «Rechnung erfassen» als zweite Rechnung in der Kategorie Reparaturen und fügen Sie dort diese Datei mit «Beleg hinzufügen» an."
    Und ist die Datei von "Lift Service und Reparatur" nicht zum Erstellen ausgewählt
    Und erklärt die Auswahl der Datei von "Lift Service und Reparatur" "Das Häkchen bei «Diese Rechnung erstellen» fehlt, weil Sie zuerst den Betrag aufteilen müssen. Setzen Sie es danach."
    Wenn der Liegenschaftsverwalter bei der Datei von "Lift Service und Reparatur" die Kategorie "Reparaturen" wählt
    Dann sagt die Datei von "Lift Service und Reparatur" nicht "nicht umlagefähig sind"
    Und erklärt die Auswahl der Datei von "Lift Service und Reparatur" nichts mehr

  # #535: nach dem Erstellen sagt das Ergebnis, dass der Rest noch zu erfassen ist, und wo (Persona Marco 245 P-1)
  Szenario: Nach dem Erstellen nennt Dwello den Rest einer Rechnung mit Kosten, die nicht umlagefähig sind
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Lift Service und Reparatur" hochlädt
    Und der Liegenschaftsverwalter bei der Datei von "Lift Service und Reparatur" die Kategorie "Lift" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Lift Service und Reparatur" den Verteilschlüssel "Pro Einheit" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Lift Service und Reparatur" den umlagefähigen Betrag "180.00" einträgt
    Und der Liegenschaftsverwalter die Datei von "Lift Service und Reparatur" zum Erstellen auswählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "1 Rechnung erstellt"
    Und sagt Dwello "Erfassen Sie noch den Rest als zweite Rechnung in der Kategorie Reparaturen und fügen Sie dort dieselbe Datei mit «Beleg hinzufügen» an."
    Und führt Dwello von dort zum Erfassen einer Rechnung

  # #245: die Gutschrift nennt ihren Betrag und die Zeile, in der er abgezogen wird, und warum sie nicht ausgewählt ist
  Szenario: Eine Gutschrift ist nicht zum Erstellen ausgewählt
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Werke Gutschrift" hochlädt
    Dann sagt die Datei von "Werke Gutschrift" "Das ist eine Gutschrift über CHF 1’250.00. Erstellen Sie daraus keine Rechnung. Verringern Sie den Betrag der Rechnung, zu der sie gehört, um die Gutschrift: in der Zeile dieser Rechnung, wenn ihre Datei hier ausgewählt ist, sonst auf ihrer Seite mit «Rechnung bearbeiten». Bewahren Sie die Gutschrift mit der Originalrechnung auf."
    Und ist die Datei von "Werke Gutschrift" nicht zum Erstellen ausgewählt
    Und erklärt die Auswahl der Datei von "Werke Gutschrift" "Das Häkchen bei «Diese Rechnung erstellen» fehlt, weil aus einer Gutschrift keine Rechnung entsteht. Ist die Datei doch eine Rechnung, setzen Sie es."
    Und sagt die Datei von "Werke Gutschrift" nicht "Wählen Sie eine Kategorie."

  Szenario: Hochladen abbrechen verwirft die Dateien
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Und der Liegenschaftsverwalter das Hochladen abbrechen will
    Dann fragt Dwello zurück "Hochgeladene Dateien und Ihre Eingaben gehen verloren."
    Wenn der Liegenschaftsverwalter das Abbrechen bestätigt
    Und der Liegenschaftsverwalter die Rechnungen nach dem Gebäude "Seeblick" filtert
    Dann die Rechnungsliste enthält genau 1 Rechnung

  # #245: auch eine Datei, deren Lesen scheiterte, nennt die Pflichtfelder (Code-Review 233-4 C-25)
  Szenario: Das Auslesen einer Datei scheitert
    Angenommen das Auslesen von Dateien ist gestört
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Dann sagt die Datei von "Elektro Blitz" "Die Datei wurde nicht gelesen, weil Dwello nicht geantwortet hat. Wählen Sie «Erneut versuchen» oder füllen Sie die Felder aus."
    Und sagt die Datei von "Elektro Blitz" "Füllen Sie aus: Rechnungsdatum, Betrag, Rechnungssteller, Beschreibung."
    Und meldet Dwello "Nicht gelesen: 1."
    Und bietet die Datei von "Elektro Blitz" "Angaben eingeben" an

  Szenario: Das Erstellen scheitert
    Angenommen das Erstellen von Rechnungen ist gestört
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt die Datei von "Elektro Blitz" "Die Rechnung wurde nicht erstellt, weil Dwello nicht geantwortet hat. Versuchen Sie es noch einmal."

  Szenario: Unsichere und nicht gefundene Angaben werden getrennt genannt
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Dann sagt die Datei von "Elektro Blitz" "Prüfen Sie: Rechnungsdatum."
    Und sagt die Datei von "Elektro Blitz" "Ergänzen Sie, wenn auf der Rechnung angegeben: Fälligkeitsdatum."
    Und erklärt Dwello "Dwello speichert die Datei jeder erstellten Rechnung als Beleg. Dateien, aus denen Sie keine Rechnung erstellen, speichert Dwello nicht."

  # #245: «Noch offen» nennt den Grund; nach dem Erstellen verwirft der Knopf nur die übrigen Dateien
  Szenario: Nur vollständige Rechnungen werden gezählt und erstellt
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnungen von "Elektro Blitz" und "Werke Schlussrechnung" hochlädt
    Und der Liegenschaftsverwalter bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Dann sagt die Datei von "Werke Schlussrechnung" "Wählen Sie eine Kategorie."
    Und bietet Dwello "1 Rechnung erstellen (1 unvollständig)" an
    Wenn der Liegenschaftsverwalter die Rechnungen erstellt
    Dann sagt Dwello "1 Rechnung erstellt"
    Und nennt Dwello die Datei von "Werke Schlussrechnung" als noch offen, weil "Wählen Sie eine Kategorie."
    Wenn der Liegenschaftsverwalter das Hochladen abbrechen will
    Dann fragt Dwello zurück "Erstellte Rechnungen bleiben gespeichert. Die übrigen Dateien und Ihre Eingaben gehen verloren."
    Und bietet Dwello zum Verwerfen "Übrige Dateien verwerfen" an

  Szenario: Die KI antwortet nichts Lesbares
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt, während die KI nichts Lesbares antwortet
    Dann sagt die Datei von "Elektro Blitz" "Die KI hat keine lesbare Antwort gegeben. Wählen Sie «Erneut versuchen» oder füllen Sie die Felder aus."

  Szenario: Der Hinweis auf abgezogene Akontorechnungen bleibt bei der Rechnung
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Werke Schlussrechnung" hochlädt
    Und der Liegenschaftsverwalter bei der Datei von "Werke Schlussrechnung" die Kategorie "Allgemeinstrom" wählt
    Und der Liegenschaftsverwalter bei der Datei von "Werke Schlussrechnung" den Verteilschlüssel "Pro Fläche (m²)" wählt
    Und der Liegenschaftsverwalter die Rechnungen erstellt
    Und der Liegenschaftsverwalter die Rechnung von "Werke Schlussrechnung" ansieht
    Dann steht beim Betrag der Rechnung "Auf dem Beleg sind Akontorechnungen von CHF 1’000.00 abgezogen. Der Betrag ist das Total vor dem Abzug."
    Und erinnert der Beleg nicht an abgezogene Akontorechnungen

  # #455 (#268): der Dateiknopf des Browsers spricht die Sprache des Browsers, nicht die von Dwello
  Szenario: Die Dateien werden in der Sprache von Dwello ausgewählt
    Wenn der Liegenschaftsverwalter das Hochladen von Rechnungen öffnet
    Dann bietet der Dialog die Dateien mit "Dateien auswählen" zur Auswahl an

  # #455 (#268): Escape schliesst die offene Auswahl der Kategorie, nicht das Hochladen
  Szenario: Escape in der Auswahl der Kategorie bricht das Hochladen nicht ab
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Und der Liegenschaftsverwalter die Auswahl der Kategorie bei der Datei von "Elektro Blitz" mit Escape schliesst
    Dann fragt Dwello nicht, ob das Hochladen abgebrochen werden soll

  # #455 (#268): die Rechnungen derselben Kategorie im Gebäude geben den Verteilschlüssel vor, nicht ein leerer Standard
  Szenario: Der Verteilschlüssel der Rechnungen derselben Kategorie wird vorgeschlagen
    Angenommen "EW Winterthur" stellt dem Gebäude "Seeblick" "300.00" Franken für "Allgemeinstrom Q4" in der Kategorie "Allgemeinstrom" in Rechnung
    Und der Liegenschaftsverwalter ist auf der Rechnungsliste
    Wenn der Liegenschaftsverwalter für das Gebäude "Seeblick" die PDF-Rechnung von "Elektro Blitz" hochlädt
    Dann schlägt Dwello bei der Datei von "Elektro Blitz" den Verteilschlüssel "Pro Fläche (m²)" vor

  # #681: die leere Rechnungssuche bietet das Zurücksetzen bei ihrem Ergebnis an, nicht erst beim Suchformular
  Szenario: Leere Rechnungssuche setzt die Filter zurück
    Angenommen der Liegenschaftsverwalter ist auf der Rechnungsliste
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Gibt es nicht" sucht
    Und der Liegenschaftsverwalter wieder alle Rechnungen anzeigt
    Dann steht der Fokus auf dem Ergebnis der Liste

  # #680: die Suche zeigt immer genau, wonach die Liste gefiltert ist; ein nicht gesuchter Text fällt weg
  Szenario: Ein nicht gesuchter Text fällt weg, wenn die Rechnungsliste über die Hauptnavigation wieder geöffnet wird
    Wenn der Liegenschaftsverwalter "Gibt es nicht" in die Suche eingibt
    Und der Liegenschaftsverwalter in der Hauptnavigation "Rechnungen" wählt
    Dann zeigt die Suche ""

  Szenario: Ein nicht gesuchter Text fällt weg, wenn der Browser die Rechnungsliste wieder zeigt
    Wenn der Liegenschaftsverwalter nach dem Rechnungssteller "Hauswart Huber" sucht
    Und der Liegenschaftsverwalter "Gibt es nicht" in die Suche eingibt
    Und der Liegenschaftsverwalter über die Adresszeile eine andere Seite öffnet
    Und der Liegenschaftsverwalter im Browser zurückgeht
    Dann zeigt die Suche "Hauswart Huber"

  # #658 (Decided): Filter und Zeilen richten sich nach der Breite ihres Bereichs, nicht des Fensters; nichts ist abgeschnitten
  Szenariogrundriss: Die Rechnungsliste zeigt bei jeder Breite alles ganz
    Angenommen das Browserfenster ist <Breite> Pixel breit
    Dann zeigt die Seite nichts abgeschnitten

    Beispiele:
      | Breite |
      | 853    |
      | 1024   |
      | 1280   |
      | 1440   |

  # #658 (Persona Helga 658 P-2): ein langer Kategoriename passt in die Wahl, auch wo die Filter zu zweit nebeneinander stehen
  Szenariogrundriss: Eine Kategorie mit langem Namen ist in der Wahl ganz zu sehen
    Angenommen das Browserfenster ist <Breite> Pixel breit
    Wenn der Liegenschaftsverwalter im Filter "Kategorie" "Wertvermehrende Investitionen" wählt
    Dann zeigt die Seite nichts abgeschnitten

    Beispiele:
      | Breite |
      | 640    |
      | 960    |
      | 1440   |
      | 1920   |

  # #1410 (Entscheid PO): «Behalten» beendet die Aufgabe für dieses Gebäude und diese Abrechnungsperiode, wie «Als geprüft markieren» (#459)
  Szenario: Rechnungen nach Ablauf der Aufbewahrungsfrist behalten
    Angenommen im Gebäude "Seeblick" gibt es die leere Wohnung "1.01"
    Und die Rechnung von "Hauswart Huber" ist vom "2014-03-31"
    Wenn der Liegenschaftsverwalter die Rechnungen der Abrechnungsperiode vom "2014-01-01" bis "2014-12-31" im Gebäude "Seeblick" anzeigt
    Dann sagt die Rechnungsliste zur Aufbewahrungsfrist "Die Aufbewahrungsfrist von 1 Rechnung dieser Abrechnungsperiode endete am 31.12.2024."
    Wenn der Liegenschaftsverwalter die Rechnungen dieser Abrechnungsperiode behält
    Dann bestätigt Dwello das Behalten mit "Sie behalten die Rechnungen 2014 von Seeblick. Dwello nennt sie in der Übersicht nicht mehr."
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sind im Gebäude "Seeblick" "0/1" Wohnungen vermietet
    Und nennt die Übersicht keine Aufgabe "Rechnungen 2014 von Seeblick können gelöscht werden"
