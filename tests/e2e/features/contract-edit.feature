# language: de
@contracts
Funktionalität: Mietvertrag bearbeiten
  Als Liegenschaftsverwalter
  möchte ich Mietzins und Vertragsdaten anpassen
  damit Mietzinserhöhungen und Korrekturen im Mietvertrag stehen

  Grundlage:
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Anna Keller" existiert
    Und "Anna Keller" mietet die Wohnung "2.01" seit "2024-04-01" für "950" Franken
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"

  Szenario: Mietzins anpassen
    Wenn der Liegenschaftsverwalter den Mietzins auf "980" Franken ändert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und sieht der Liegenschaftsverwalter die Bestätigung, dass der Mietvertrag von "Anna Keller" gespeichert ist
    Und zeigt der Mietvertrag das Monatlich total "CHF 980.00"

  Szenario: Mietzins fehlt
    Wenn der Liegenschaftsverwalter den Mietzins leert
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Nettomiete ist erforderlich."

  Szenario: Mietzins in Schweizer Schreibweise
    Wenn der Liegenschaftsverwalter den Mietzins auf "1'450" Franken ändert
    Dann zeigt der Mietvertrag das Monatlich total "CHF 1’450.00"

  Szenario: Bearbeitung abbrechen
    Wenn der Liegenschaftsverwalter die Bearbeitung abbricht
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"

  # Ein Tippfehler im Jahr soll den Mietvertrag nicht rückwirkend beenden
  Szenario: Vergangenes Vertragsende verlangt eine Bestätigung
    Wenn der Liegenschaftsverwalter das Vertragsende "2025-03-31" speichern will
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Bitte bestätigen Sie, dass der Mietvertrag am 31.03.2025 endete, oder korrigieren Sie das Vertragsende."

  Szenario: Vergangenes Vertragsende bestätigen
    Wenn der Liegenschaftsverwalter das Vertragsende "2025-03-31" speichert und die Folge bestätigt
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag "Befristet bis 31.03.2025"

  # Die Abrechnung 2025 enthält schon Mietstage bis Ende Jahr
  Szenario: Vertragsende vor dem Ende einer Abrechnung
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter das Vertragsende "2025-03-31" speichert und die Folge bestätigt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."

  # Die Abrechnung 2025 rechnet ab dem 01.01.2025: ein späterer Vertragsbeginn änderte ihre Mietstage
  Szenario: Vertragsbeginn nach dem Beginn einer Abrechnung
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2025-05-01" speichert
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."

  # #133: die Abrechnung 2025 rechnet ab dem 01.01.2025; «Abgerechnet bis» darin änderte ihre Mietstage
  Szenario: «Abgerechnet bis» nach dem Beginn einer Abrechnung
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2025-06-30" ausserhalb von Dwello abgerechnet sind
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."

  # #120, #358: eine versendete Abrechnung sperrt das Datum, bis sie ersetzt ist
  Szenario: Vertragsbeginn nach dem Beginn einer versendeten Abrechnung
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2025-05-01" speichert
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Stimmt es, berichtigen Sie zuerst jede dieser Abrechnungen."

  Szenario: Vertragsbeginn nach dem Berichtigen der Abrechnung ändern
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Und die Abrechnung 2025 von "Anna Keller" ist ersetzt
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2025-05-01" speichert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und beginnt der Mietvertrag von "Anna Keller" laut Liste seit "01.05.2025"

  # Ohne die Mietverträge der Wohnung ist eine Überschneidung nicht auszuschliessen (#143)
  Szenario: Mietverträge der Wohnung lassen sich nicht laden
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann sieht der Liegenschaftsverwalter bei der Wohnung den Hinweis "Dwello prüft beim Speichern, ob die Wohnung frei ist"
    Und sieht der Liegenschaftsverwalter beim Vertragsbeginn den Hinweis "«Erneut versuchen» steht oben auf der Seite."

  # #665 (Persona Sven B-13): wer mit der Tastatur zum Vertragsbeginn kommt, hört den Hinweis mit dem Feld
  Szenario: Der Vertragsbeginn nennt die nicht geladenen Mietverträge
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann liest ein Screenreader beim Vertragsbeginn den Hinweis "Dwello prüft beim Speichern, ob die Wohnung frei ist" vor
    Und liest ein Screenreader beim Vertragsbeginn den Hinweis "«Erneut versuchen» steht oben auf der Seite." vor

  # #666 (Personas Marco und Helga B-13): das Wichtigste zuerst, in einfachen Worten, kurz genug fürs Telefon
  Szenario: Der Hinweis auf nicht geladene Mietverträge sagt zuerst, dass Dwello beim Speichern prüft
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann sieht der Liegenschaftsverwalter bei der Wohnung den Hinweis "Dwello prüft beim Speichern, ob die Wohnung frei ist"
    Und sieht der Liegenschaftsverwalter bei der Wohnung den Hinweis "Die anderen Mietverträge dieser Wohnung liessen sich nicht laden. Ihre Eingaben bleiben erhalten."
    Und sieht der Liegenschaftsverwalter beim Vertragsbeginn den Hinweis "«Erneut versuchen» steht oben auf der Seite."

  # Statt die Seite neu zu laden, bleibt die Eingabe erhalten (#151)
  Szenario: Mietverträge der Wohnung erneut laden
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann ist die Nettomiete "980" noch eingetragen
    Und sieht der Liegenschaftsverwalter bei der Wohnung keinen Hinweis mehr
    Und sieht der Liegenschaftsverwalter beim Vertragsbeginn keinen Hinweis mehr

  Szenario: Mietverträge der Wohnung lassen sich auch beim zweiten Mal nicht laden
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietverträge der Wohnung erneut zu laden versucht
    Dann meldet Dwello den Fehler "Die Mietverträge der Wohnung konnten wieder nicht geladen werden."

  # #669 (Persona Sven P-1): wer es nochmals versucht und Erfolg hat, sieht keine Fehlermeldung mehr
  Szenario: Nach dem Laden bleibt keine Fehlermeldung eines früheren Versuchs stehen
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietverträge der Wohnung erneut zu laden versucht
    Und die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann zeigt Dwello keine Fehlermeldung mehr

  # #669 (Persona Sven P-3): der Screenreader sagt den Hinweis, nicht den Namen der Schaltfläche dazu
  Szenario: Der angekündigte Hinweis oben im Formular endet nicht mit «Erneut versuchen»
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann kündigt ein Screenreader bei der Wohnung den Hinweis "Dwello prüft beim Speichern, ob die Wohnung frei ist" ohne "Erneut versuchen" an

  # #669 (Persona Sven S-1, WCAG 2.2.1): wer die Meldung mit der Tastatur erreicht, kann sie lesen und schliessen
  Szenario: Die Erfolgsmeldung bleibt stehen, solange der Fokus auf «Meldung schliessen» liegt
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Und der Liegenschaftsverwalter 10 Sekunden auf «Meldung schliessen» bleibt
    Dann steht die Erfolgsmeldung noch da

  # #669 (code review C-1, Persona Sven S-6): das offene Menü verdeckt die Meldungen nicht
  Szenario: Die Fehlermeldung nach dem erneuten Versuch bleibt über dem offenen Menü sichtbar
    Angenommen das Browserfenster ist 390 Pixel breit
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietverträge der Wohnung erneut zu laden versucht
    Und der Liegenschaftsverwalter hat das Menü geöffnet
    Dann liegt die Fehlermeldung über dem offenen Menü

  # #669 (Persona Sven P-4): «Meldung schliessen» kommt mit der Tabulatortaste vor der Fusszeile, nicht erst danach
  Szenario: Die Fehlermeldung nach dem erneuten Versuch lässt sich vor der Fusszeile schliessen
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietverträge der Wohnung erneut zu laden versucht
    Und der Liegenschaftsverwalter von «Meldung schliessen» mit der Tabulatortaste weitergeht
    Dann ist der Liegenschaftsverwalter in der Fusszeile bei "Datenschutz"

  # #669 (Persona Helga P-1, U-8): die Meldung lag bei 150 % über dem Vertragsbeginn, wo der Fokus hinspringt
  Szenariogrundriss: Die Meldung nach dem Laden verdeckt den Vertragsbeginn nicht
    Angenommen das Browserfenster ist <Breite> auf <Höhe> Pixel gross
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann verdeckt die Erfolgsmeldung nicht, was den Fokus hat

    Beispiele:
      | Breite | Höhe |
      | 390    | 844  |
      | 1024   | 768  |
      | 960    | 600  |

  # #669 (Persona Helga P-2): «geladen» sagte nicht, ob sich der Mietvertrag mit einem anderen überschneidet
  Szenario: Die Meldung nach dem Laden sagt, dass sich nichts überschneidet
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann bestätigt Dwello das Laden mit "Die anderen Mietverträge dieser Wohnung sind geladen. Der Zeitraum überschneidet sich mit keinem davon."

  Szenario: Die Meldung nach dem Laden sagt, dass sich der Zeitraum überschneidet
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.01" befristet von "2022-01-01" bis "2024-03-31" für "900" Franken mit "100" Franken Akonto
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2024-01-01" einträgt
    Und die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann warnt Dwello nach dem Laden mit "Die anderen Mietverträge dieser Wohnung sind geladen. Der Zeitraum überschneidet sich mit einem davon. Welcher es ist, steht im Hinweis «Zeitraum überschneidet sich»."

  # #669 (code review C-3): ohne Vertragsbeginn ist nichts auf eine Überschneidung geprüft
  Szenario: Die Meldung nach dem Laden ohne Vertragsbeginn sagt nur, dass die Mietverträge geladen sind
    Angenommen die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn leert
    Und die Mietverträge der Wohnung "2.01" sich wieder laden lassen
    Und der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt
    Dann bestätigt Dwello das Laden mit "Die Mietverträge der Wohnung sind geladen."

  # #669 (Persona Helga P-5): bei 150 % lag der Hinweis unter dem ersten Bildschirm
  Szenario: Der Hinweis oben im Formular steht bei 150 % im ersten Bildschirm
    Angenommen das Browserfenster ist 960 auf 600 Pixel gross
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann steht der Hinweis oben im Formular ganz im ersten Bildschirm

  # #667 (Dr. Weber W-03, W-07): auch beim Bearbeiten nennt die Ablehnung den anderen Mietvertrag und sagt, was zu tun ist
  Szenario: Die Ablehnung beim Bearbeiten sagt, was zu tun ist
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.01" befristet von "2022-01-01" bis "2024-03-31" für "900" Franken mit "100" Franken Akonto
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2024-01-01" speichert
    Dann sieht der Liegenschaftsverwalter die Ablehnung "Der Zeitraum überschneidet sich mit dem Mietvertrag von Bruno Meier (01.01.2022 – 31.03.2024, befristet). Der Vertragsbeginn muss nach dem 31.03.2024 liegen. Prüfen Sie ihn im unterschriebenen Mietvertrag. Stimmt er, prüfen Sie das Vertragsende des anderen Mietvertrags."
    Und sieht der Liegenschaftsverwalter bei der Wohnung keinen Hinweis mehr
    Und sieht der Liegenschaftsverwalter beim Vertragsbeginn keinen Hinweis mehr

  # Eine Kündigung lässt sich nur gemeinsam oder durch die Schlichtungsbehörde oder ein Gericht aufheben
  Szenario: Kündigung aufheben
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann erfährt der Liegenschaftsverwalter bei «Kündigung aufheben», wann sich eine Kündigung aufheben lässt
    Wenn der Liegenschaftsverwalter die Kündigung aufhebt
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und ist der Mietvertrag unbefristet

  # #1148 (Fachreview 1148-1 V-1): eine falsch gewählte Art des Vertragsendes lässt sich korrigieren
  Szenario: Eine Kündigung als Aufhebungsvereinbarung korrigieren
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter als Vertragsdauer "Unbefristet, beendet auf den 31.03.2099 (Aufhebungsvereinbarung)" speichert
    Dann zeigt der Mietvertrag "Unbefristet, beendet auf den 31.03.2099 (Aufhebungsvereinbarung)"

  Szenario: Aufhebungsvereinbarung zurücknehmen
    Angenommen der Mietvertrag von "Anna Keller" ist mit einer Aufhebungsvereinbarung auf den "2099-03-31" beendet
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann erfährt der Liegenschaftsverwalter bei «Aufhebungsvereinbarung zurücknehmen», dass das nur gemeinsam geht
    Wenn der Liegenschaftsverwalter als Vertragsdauer "Aufhebungsvereinbarung zurücknehmen" speichert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und ist der Mietvertrag unbefristet

  # A-10: auch unter «Bearbeiten» führt der Weg über das Löschen des Entwurfs
  Szenario: Entwurf löschen und Mietvertrag speichern
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2025-05-01" speichert
    Und der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag speichert
    Dann ist der Liegenschaftsverwalter im Abrechnungsassistenten für das Gebäude "Ahornhof" und 2025
    Und beginnt der Mietvertrag von "Anna Keller" laut Liste seit "01.05.2025"
    Und findet die Abrechnungsliste keine Abrechnung 2025 von "Anna Keller"

  # #669 (Code-Review C-2, Fachreview V-6): ohne die Mietverträge der Wohnung bleibt der Entwurf, «Erneut versuchen» steht oben
  Szenario: Entwurf löschen, solange die Mietverträge der Wohnung nicht geladen sind
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und die Mietverträge der Wohnung "2.01" lassen sich nicht laden
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2025-05-01" speichert
    Und der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag speichert
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Dwello hat den Entwurf nicht gelöscht: Die anderen Mietverträge dieser Wohnung liessen sich nicht laden, darum lässt sich nicht prüfen, ob die Wohnung frei ist. Laden Sie die Mietverträge oben auf der Seite mit «Erneut versuchen» und löschen Sie den Entwurf danach noch einmal."

  # #133 (Fachreview V-10): deckt «Abgerechnet bis» die ganze Periode des Entwurfs ab, entsteht keine neue Abrechnung
  Szenario: Entwurf löschen, den «Abgerechnet bis» ganz abdeckt
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2025-12-31" ausserhalb von Dwello abgerechnet sind
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Für diesen Mietvertrag erstellt Dwello in dieser Abrechnungsperiode keine Abrechnung."
    Wenn der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag speichert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag «Abgerechnet bis» "31.12.2025"
    Und findet die Abrechnungsliste keine Abrechnung 2025 von "Anna Keller"

  # B-15 (#152): ein Mieterwechsel oder ein Wechsel der Wohnung ist ein neuer Mietvertrag
  Szenario: Mieter und Wohnung stehen im Mietvertrag fest
    Dann nennt der Mietvertrag den Mieter "Anna Keller" und die Wohnung "2.01"
    Und kann der Liegenschaftsverwalter Mieter und Wohnung nicht ändern
    Und erfährt der Liegenschaftsverwalter, dass er bei einem Mieterwechsel einen neuen Mietvertrag erfasst

  # #89: bestehende Mietverträge haben keine vereinbarte Verwaltungspauschale, bis der Liegenschaftsverwalter nachträgt,
  # was im unterschriebenen Mietvertrag steht; eine neue Pauschale braucht das amtliche Formular (Art. 269d Abs. 3 OR)
  Szenario: Vereinbarte Verwaltungspauschale nachtragen
    Angenommen im Mietvertrag von "Anna Keller" ist keine Verwaltungspauschale vereinbart
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter einträgt, dass im Mietvertrag die Verwaltungspauschale zum Satz des Abrechnungslaufs vereinbart ist
    Dann zeigt der Mietvertrag bei der Verwaltungspauschale "Vereinbart, Satz des Abrechnungslaufs"

  # #447 (Entscheid in #402, Punkt 2): auch beim Bearbeiten heisst ein eigener Satz von 0 % «Nein»
  Szenario: Eigener Satz von 0 % wird beim Bearbeiten abgelehnt
    Angenommen der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter einträgt, dass im Mietvertrag die Verwaltungspauschale mit einem eigenen Satz von "0" % vereinbart ist
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Ein eigener Satz von 0 % heisst: keine Verwaltungspauschale. Wählen Sie dann «Nein»."

  # #133: vor dem Wechsel zu Dwello hat der Liegenschaftsverwalter die Nebenkosten selbst abgerechnet
  Szenario: Ausserhalb von Dwello abgerechnete Zeit eintragen
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2025-12-31" ausserhalb von Dwello abgerechnet sind
    Dann zeigt der Mietvertrag «Abgerechnet bis» "31.12.2025"

  # #453 (#337): eine Abrechnung entsteht erst nach dem Ende ihrer Periode; ein Datum vor dem Vertragsbeginn wirkt nicht
  Szenario: «Abgerechnet bis» in der Zukunft
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2099-12-31" ausserhalb von Dwello abgerechnet sind
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Abgerechnet bis kann nicht in der Zukunft liegen. Tragen Sie den letzten Tag der letzten Abrechnung ein, die ausserhalb von Dwello erstellt wurde."

  Szenario: «Abgerechnet bis» vor dem Vertragsbeginn
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2024-03-31" ausserhalb von Dwello abgerechnet sind
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Abgerechnet bis liegt vor dem Vertragsbeginn 01.04.2024. Lassen Sie das Feld leer, wenn für diesen Mietvertrag noch nichts ausserhalb von Dwello abgerechnet ist."

  # #499: eine Periode mit einer versendeten Dwello-Abrechnung ist nicht ausserhalb von Dwello abgerechnet; der Weg über
  # das Berichtigen endete in einer Sackgasse (Persona Dr. Weber 453 P-1)
  Szenario: «Abgerechnet bis» über eine versendete Abrechnung
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2025-06-30" ausserhalb von Dwello abgerechnet sind
    Dann sagt Dwello bei «Abgerechnet bis» "«Abgerechnet bis» kann nur Tage ohne Dwello-Abrechnung decken. Tragen Sie höchstens den Tag vor dem Beginn dieser Abrechnung ein: 31.12.2024."
    Und nennt Dwello bei «Abgerechnet bis» die Abrechnung 2025 von "Anna Keller"
    Aber rät die Fehlermeldung nicht zum Berichtigen

  # #499 (Fachreview V-2): beginnt der Mietvertrag in der Periode der versendeten Abrechnung, bleibt kein Tag davor
  Szenario: «Abgerechnet bis» über eine versendete Abrechnung ab dem Vertragsbeginn
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2024 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2024-06-30" ausserhalb von Dwello abgerechnet sind
    Dann sagt Dwello bei «Abgerechnet bis» "«Abgerechnet bis» kann nur Tage ohne Dwello-Abrechnung decken. Dwello rechnet diesen Mietvertrag ab Vertragsbeginn ab: Lassen Sie das Feld leer."
    Und nennt Dwello bei «Abgerechnet bis» die Abrechnung 2024 von "Anna Keller"

  Szenario: «Abgerechnet bis» bis zum Tag vor einer versendeten Abrechnung
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis "2024-12-31" ausserhalb von Dwello abgerechnet sind
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag «Abgerechnet bis» "31.12.2024"

  # #480: auch ein Mietvertrag, der bis «Abgerechnet bis» endet, erhält keine Abrechnung
  Szenario: Hilfe zu «Abgerechnet bis»
    Dann erfährt der Liegenschaftsverwalter, dass Dwello die Nebenkosten erst ab dem Tag nach «Abgerechnet bis» abrechnet
    Und erfährt der Liegenschaftsverwalter, dass Dwello keine Abrechnung erstellt, wenn der Mietvertrag bis «Abgerechnet bis» endet

  # F-23 (#155): beim Tod des Mieters geht der Mietvertrag auf die Erben über, er endet nicht
  Szenario: Beim Tod des Mieters läuft der Mietvertrag weiter
    Dann erfährt der Liegenschaftsverwalter, dass der Mietvertrag beim Tod des Mieters weiterläuft
    Und erfährt der Liegenschaftsverwalter, dass er die Adresse der Erben als Korrespondenzadresse einträgt

  # #1267: die Erben können kündigen oder mit dem Vermieter eine Aufhebungsvereinbarung treffen
  Szenario: Nach dem Tod des Mieters endet der Mietvertrag auch mit einer Aufhebungsvereinbarung
    Dann erfährt der Liegenschaftsverwalter, dass er das Vertragsende auch nach einer Aufhebungsvereinbarung mit den Erben erfasst

  # #1267 (Fachreview 1266-1 V-1, M-1): der Eintritt eines Dritten wird als Aufhebungsvereinbarung erfasst
  Szenario: Beim Eintritt eines Dritten endet der Mietvertrag mit einer Aufhebungsvereinbarung
    Dann erfährt der Liegenschaftsverwalter, dass er beim Eintritt eines Dritten «Aufhebungsvereinbarung» wählt

  # B-16 (#156): der neue Mietvertrag desselben Mieters beginnt frühestens am Tag nach dem Vertragsende
  Szenario: Neuer Mietvertrag nach dem Vertragsende
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter aus dem Mietvertrag einen neuen Mietvertrag erfassen will
    Dann ist im Mietvertrag der Mieter "Anna Keller" gewählt
    Und schlägt der neue Mietvertrag den Vertragsbeginn "2099-04-01" vor

  # #368: der neue Mietvertrag desselben Mieters übernimmt die vereinbarten Nebenkosten des alten
  Szenario: Der neue Mietvertrag übernimmt die vereinbarten Nebenkosten
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Und im Mietvertrag von "Anna Keller" ist "Lift" nicht vereinbart
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter aus dem Mietvertrag einen neuen Mietvertrag erfassen will
    Und der Liegenschaftsverwalter "Anna Keller" die Wohnung "2.01" ab "2099-04-01" für "980" Franken mit "150" Franken Akonto bis zur Prüfung erfasst
    Dann zeigt die Prüfung "Vereinbarte Nebenkosten" mit "Heizung"
    Aber zeigt die Prüfung "Vereinbarte Nebenkosten" ohne "Lift"

  # #91: die vereinbarten Nebenkosten stehen beim Mietvertrag; nicht vereinbarte rechnet Dwello nicht ab
  Szenario: Nebenkosten als nicht vereinbart eintragen
    Wenn der Liegenschaftsverwalter einträgt, dass im Mietvertrag "Lift" nicht vereinbart ist
    Dann nennt der Mietvertrag die vereinbarten Nebenkosten "Heizung"
    Aber nicht die Nebenkosten "Lift"

  # #368 (#407 Punkt 3): mit dem amtlichen Formular neu eingeführte Nebenkosten gelten ab einem Tag
  Szenario: Nebenkosten ab einem Tag als vereinbart eintragen
    Wenn der Liegenschaftsverwalter einträgt, dass im Mietvertrag "Lift" ab "2025-10-01" vereinbart ist
    Dann nennt der Mietvertrag die vereinbarten Nebenkosten "Lift (ab 01.10.2025)"

  # Persona Marco W10c P-1: ohne Häkchen rechnet Dwello keine Nebenkosten ab, das soll nicht unbemerkt geschehen
  # Persona Helga 66b P-2: bei einer Nebenkostenpauschale bleiben die Häkchen leer (#66)
  Szenario: Das Formular warnt, wenn keine Nebenkosten vereinbart sind
    Wenn der Liegenschaftsverwalter alle Nebenkosten abwählt
    Dann warnt das Formular "Ohne Häkchen rechnet Dwello diesem Mieter keine Nebenkosten ab."
    Und warnt das Formular "Bezahlt der Mieter alle Nebenkosten mit einer Nebenkostenpauschale, lassen Sie die Häkchen leer."

  # #66: eine Mietzinserhöhung folgt Art. 269d OR, nicht nur den Kündigungsfristen
  Szenario: Der laufende Mietvertrag nennt die Regeln einer Mietzinserhöhung
    Dann erfährt der Liegenschaftsverwalter, dass eine Mietzinserhöhung das amtliche Formular braucht und frühestens auf den nächsten Kündigungstermin gilt

  # #66, #76: ein befristeter Mietvertrag hat vor seinem Ende keinen Kündigungstermin; #388: auch eine vorgesehene
  # Erhöhung braucht das amtliche Formular
  Szenario: Der laufende befristete Mietvertrag nennt die Regel einer Mietzinserhöhung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Lea Graf" existiert
    Und "Lea Graf" mietet die Wohnung "2.02" befristet von "2024-01-01" bis "2099-12-31" für "900" Franken mit "20" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Lea Graf"
    Dann erfährt der Liegenschaftsverwalter, dass bei einem befristeten Mietvertrag eine Mietzinserhöhung erst nach dem Vertragsende möglich ist
    Und erfährt der Liegenschaftsverwalter, dass er eine Erhöhung begründet und mit dem amtlichen Formular mitteilt

  # #429: die Nebenkostenpauschale steht beim Mietvertrag und zählt im Monatlich total
  Szenario: Nebenkostenpauschale nachtragen
    Wenn der Liegenschaftsverwalter die Nebenkostenpauschale auf "120" Franken setzt
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag die Nebenkostenpauschale "CHF 120.00"
    Und zeigt der Mietvertrag das Monatlich total "CHF 1’070.00"

  # #464: ein neues Akonto gilt ab einem Datum; das bisherige bleibt für die Zeit davor
  Szenario: Akonto ab einem Datum ändern
    Angenommen der Mietvertrag von "Anna Keller" hat "150" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter das Akonto ab "2025-07-01" auf "200" Franken ändert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag das Akonto "CHF 150.00" vom "01.04.2024" bis "30.06.2025"
    Und zeigt der Mietvertrag das Akonto "CHF 200.00" ab "01.07.2025"

  # #464 (#90): das Akonto zählt als vereinbart, nicht als bezahlt; eine Erhöhung braucht das amtliche Formular
  Szenario: Die Hilfe zum Akonto nennt, wie Dwello es abrechnet
    Dann erfährt der Liegenschaftsverwalter, dass Dwello das vereinbarte Akonto abrechnet und fehlende Zahlungen ausserhalb von Dwello geregelt werden
    Und erfährt der Liegenschaftsverwalter, dass eine Erhöhung des Akontos das amtliche Formular braucht

  # #464 (F-3): ein neues Akonto darf eine schon erstellte Abrechnung nicht stillschweigend ändern
  Szenario: Akonto in einer schon abgerechneten Zeit
    Angenommen für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter das Akonto ab "2025-07-01" auf "200" Franken ändert
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Gilt das neue Akonto schon ab 01.07.2025, berichtigen Sie zuerst diese Abrechnung. Gilt es erst später, wählen Sie ein «Gültig ab» ab 01.01.2026."

  # #464 (Persona Helga 464-2 P-1): das Formular nennt die Akonto-Beträge, die schon eingetragen sind
  Szenario: Das Formular nennt die eingetragenen Akonto-Beträge
    Angenommen der Mietvertrag von "Anna Keller" hat "150" Franken Akonto
    Und der Mietvertrag von "Anna Keller" hat ab "2099-01-01" "200" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Dann zeigt der Mietvertrag das Akonto "CHF 150.00" vom "01.04.2024" bis "31.12.2098"
    Und zeigt der Mietvertrag das Akonto "CHF 200.00" ab "01.01.2099"

  # #464 (Fachreview 464-3 V-12): ein «Gültig ab» am neuen Vertragsbeginn korrigiert das erste Akonto
  Szenario: Vertragsbeginn und erstes Akonto zusammen korrigieren
    Angenommen der Mietvertrag von "Anna Keller" hat "150" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Vertragsbeginn "2024-03-15" mit "180" Franken Akonto ab "2024-03-15" speichert
    Dann zeigt der Mietvertrag das Monatlich total "CHF 1’130.00"

  # #668 (Persona Sven S-4): Überschrift und Seitentitel nennen den Mieter, wie die Seite des Mietvertrags
  Szenario: Die Bearbeitungsseite nennt den Mieter
    Dann heisst die Bearbeitungsseite "Mietvertrag von Anna Keller bearbeiten"

  # #668 (Persona Sven S-3): wer einen Screenreader nutzt, hört das Monatlich total, wenn es sich beim Tippen ändert
  Szenario: Das Formular sagt das geänderte Monatlich total an
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Dann sagt das Formular das Monatlich total "CHF 980.00" an

  # #668 (Fallback-Review #1150): nach einem Tippfehler bleibt kein früher angesagtes Total zu hören
  Szenario: Nach einem Tippfehler sagt das Formular kein Monatlich total an
    Angenommen der Liegenschaftsverwalter hat die Nettomiete "980" eingetragen und das Formular hat "CHF 980.00" angesagt
    Wenn der Liegenschaftsverwalter die Nettomiete "9x0" einträgt
    Dann sagt das Formular kein Monatlich total an

  # #668 (Persona Helga H15-3): der Hinweis unter «Befristet» spricht auch den Wechsel in eine andere Wohnung an
  Szenario: Der Hinweis unter «Befristet» nennt auch den Wechsel in eine andere Wohnung
    Wenn der Liegenschaftsverwalter den Mietvertrag befristen will
    Dann fragt der Hinweis zum Vertragsende "Zieht der Mieter aus oder in eine andere Wohnung?"

  # #668 (Persona Sven N-3, Code-Review n-4): wer das Formular mit ungespeicherten Änderungen verlässt, wird gefragt
  Szenario: Abbrechen mit ungespeicherten Änderungen fragt nach
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter die Bearbeitung abbricht
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668
  Szenario: Ungespeicherte Änderungen verwerfen
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter die Bearbeitung abbricht und die Änderungen verwirft
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag das Monatlich total "CHF 950.00"

  # #668
  Szenario: Nach der Rückfrage weiter bearbeiten
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter die Bearbeitung abbricht und weiter bearbeitet
    Dann ist die Nettomiete "980" noch eingetragen

  # #668
  Szenario: Der Link zum Mietvertrag fragt bei ungespeicherten Änderungen nach
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter bei Mieter und Wohnung den Mietvertrag öffnet
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668
  Szenario: Der Hinweis unter «Befristet» fragt vor dem Verlassen nach
    Wenn der Liegenschaftsverwalter den Mietvertrag befristen will
    Und der Liegenschaftsverwalter dem Hinweis zum Vertragsende folgt
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668
  Szenario: Die Hauptnavigation fragt bei ungespeicherten Änderungen nach
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter in der Hauptnavigation "Mietverträge" wählt
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668 (Fallback-Review #1150, entschieden): auch «Abmelden» fragt, bevor es die Sitzung beendet
  Szenario: Abmelden fragt bei ungespeicherten Änderungen nach
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter sich im Benutzermenü abmelden will
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668 (Fallback-Review #1150): wer nach der Rückfrage weiter bearbeitet, bleibt angemeldet und kann speichern
  Szenario: Nach der Rückfrage beim Abmelden weiter bearbeiten und speichern
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter sich im Benutzermenü abmelden will und weiter bearbeitet
    Und der Liegenschaftsverwalter den Mietvertrag speichert
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag das Monatlich total "CHF 980.00"

  # #668 (Fachreview 668-n3 V-2): nach dem Verwerfen geht Dwello dorthin, wohin der Liegenschaftsverwalter wollte
  Szenario: Nach dem Verwerfen öffnet Dwello die gewählte Seite
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter in der Hauptnavigation "Mietverträge" wählt und die Änderungen verwirft
    Dann ist der Liegenschaftsverwalter auf der Mietvertragsliste

  # #668 (Fachreview 668-n3 V-1): jeder Weg aus dem Formular fragt, auch der Breadcrumb
  Szenario: Der Breadcrumb fragt bei ungespeicherten Änderungen nach
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter im Breadcrumb "Mietverträge" wählt
    Dann fragt Dwello vor dem Verlassen "Änderungen verwerfen?"

  # #668 (Code-Review 668-closing C-5): nach «Zurück» und dem Verwerfen öffnet ein weiteres «Zurück» das Formular nicht wieder
  Szenario: Nach dem Verwerfen führt «Zurück» weiter zurück
    Angenommen der Liegenschaftsverwalter ist auf der Mietvertragsliste
    Und der Liegenschaftsverwalter den Mietvertrag von "Anna Keller" ansieht
    Und ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter den Mietvertrag bearbeiten will
    Und heisst die Bearbeitungsseite "Mietvertrag von Anna Keller bearbeiten"
    Wenn der Liegenschaftsverwalter die Nettomiete "980" einträgt
    Und der Liegenschaftsverwalter im Browser zurückgeht und die Änderungen verwirft
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter im Browser zurückgeht
    Dann ist der Liegenschaftsverwalter auf der Mietvertragsliste

  # #1524 (#1514, #1532): die Mietzinsgrundlage der letzten Mietzinsfestsetzung ist die Grundlage einer Mietzinsanpassung
  Szenario: Mietzinsgrundlage erfassen
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  | 1.75       |
      | Landesindex der Konsumentenpreise | 106.9      |
      | Monat des Landesindex             | 2024-03    |
      | Basis des Landesindex             | 2020-12    |
      | Letzte Mietzinsfestsetzung        | 2024-04-01 |
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"
    Und zeigt der Mietvertrag die Mietzinsgrundlage:
      | Referenzzinssatz                  | 1.75 %                                                |
      | Landesindex der Konsumentenpreise | 106.9 Punkte (März 2024, Basis Dezember 2020 = 100) |
      | Letzte Mietzinsfestsetzung        | 01.04.2024                                            |

  Szenario: Mietzinsgrundlage ändern
    Angenommen im Mietvertrag von "Anna Keller" ist die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  | 1.75       |
      | Landesindex der Konsumentenpreise | 106.9      |
      | Monat des Landesindex             | 2024-03-01 |
      | Basis des Landesindex             | 2020-12-01 |
      | Letzte Mietzinsfestsetzung        | 2024-04-01 |
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  | 1.5        |
      | Landesindex der Konsumentenpreise | 107.1      |
      | Monat des Landesindex             | 2025-09    |
      | Basis des Landesindex             | 2020-12    |
      | Letzte Mietzinsfestsetzung        | 2025-10-01 |
    Dann zeigt der Mietvertrag die Mietzinsgrundlage:
      | Referenzzinssatz                  | 1.50 %                                                    |
      | Landesindex der Konsumentenpreise | 107.1 Punkte (September 2025, Basis Dezember 2020 = 100) |
      | Letzte Mietzinsfestsetzung        | 01.10.2025                                                |

  # Review 1524-ui C-2, Fachreview 1524-2 V-7: die vorbelegte Basis bleibt nicht allein stehen
  Szenario: Mietzinsgrundlage entfernen
    Angenommen im Mietvertrag von "Anna Keller" ist die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  | 1.75       |
      | Landesindex der Konsumentenpreise | 106.9      |
      | Monat des Landesindex             | 2024-03-01 |
      | Basis des Landesindex             | 2020-12-01 |
      | Letzte Mietzinsfestsetzung        | 2024-04-01 |
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  |  |
      | Landesindex der Konsumentenpreise |  |
      | Monat des Landesindex             |  |
      | Letzte Mietzinsfestsetzung        |  |
    Dann zeigt der Mietvertrag, dass die Mietzinsgrundlage nicht erfasst ist

  # Fachreview 1524-1 V-6: viele Mietverträge nennen nur den Referenzzinssatz
  Szenario: Nur den Referenzzinssatz erfassen
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz           | 1.75       |
      | Letzte Mietzinsfestsetzung | 2024-04-01 |
    Dann zeigt der Mietvertrag die Mietzinsgrundlage:
      | Referenzzinssatz                  | 1.75 %       |
      | Landesindex der Konsumentenpreise | Nicht erfasst |
      | Letzte Mietzinsfestsetzung        | 01.04.2024   |

  # Fachreview 1524-1 V-2: vor dem Referenzzinssatz in Viertelprozenten galten kantonale Hypothekarzinssätze
  Szenario: Ein Hypothekarzinssatz vor 2010 darf Achtelprozente haben
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz           | 3.125      |
      | Letzte Mietzinsfestsetzung | 2008-04-01 |
    Dann zeigt der Mietvertrag die Mietzinsgrundlage:
      | Referenzzinssatz           | 3.125 %    |
      | Letzte Mietzinsfestsetzung | 01.04.2008 |

  # #1532: die Basis ist mit der Basis vorbelegt, die im Monat des Landesindex galt
  Szenario: Die Basis des Landesindex ist nach dem Monat vorbelegt
    Wenn der Liegenschaftsverwalter beim Landesindex den Monat "2015-06" einträgt
    Dann ist als Basis des Landesindex "Dezember 2010 = 100" gewählt

  # Copilot review of #1538, Review 1524-copilot C-1: ein Tippfehler im Monat macht die vorbelegte Basis nicht zur gewählten
  Szenario: Nach einem ungültigen Monat folgt die Basis wieder dem Monat
    Wenn der Liegenschaftsverwalter beim Landesindex den Monat "2015-06" einträgt
    Und der Liegenschaftsverwalter beim Landesindex den Monat "März 24" einträgt
    Und der Liegenschaftsverwalter beim Landesindex den Monat "2024-03" einträgt
    Dann ist als Basis des Landesindex "Dezember 2020 = 100" gewählt

  # Copilot review of #1538: wer im Monatsfeld mit der Eingabetaste speichert, verlässt das Feld nicht
  Szenario: Die Basis des Landesindex ist auch beim Speichern mit der Eingabetaste vorbelegt
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst und im Monat des Landesindex mit der Eingabetaste speichert:
      | Landesindex der Konsumentenpreise | 106.9      |
      | Letzte Mietzinsfestsetzung        | 2024-04-01 |
      | Monat des Landesindex             | 2024-03    |
    Dann zeigt der Mietvertrag die Mietzinsgrundlage:
      | Landesindex der Konsumentenpreise | 106.9 Punkte (März 2024, Basis Dezember 2020 = 100) |

  # Copilot review of #1538: ein Datum, das es nicht gibt, löscht die gespeicherte Festsetzung nicht still
  Szenario: Ein ungültiges Datum der letzten Mietzinsfestsetzung wird nicht gespeichert
    Angenommen im Mietvertrag von "Anna Keller" ist die Mietzinsgrundlage erfasst:
      | Letzte Mietzinsfestsetzung | 2024-04-01 |
    Und der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Letzte Mietzinsfestsetzung | 2024-06-31 |
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Dieses Datum gibt es nicht. Bitte geben Sie es als TT.MM.JJJJ ein, zum Beispiel 31.12.2024."
    Wenn der Liegenschaftsverwalter die Bearbeitung abbricht und die Änderungen verwirft
    Dann zeigt der Mietvertrag die Mietzinsgrundlage:
      | Letzte Mietzinsfestsetzung | 01.04.2024 |

  # Fachreview 1524-1 M-1: auch eine Senkung zählt, und das Formular zum Anfangsmietzins nennt die Werte des Vormieters
  Szenario: Die Mietzinsgrundlage sagt, wo die Werte stehen
    Dann erfährt der Liegenschaftsverwalter bei der Mietzinsgrundlage, dass die Werte im Mietvertrag oder in der Mitteilung der letzten Mietzinsanpassung stehen

  Szenariogrundriss: Ungültige Mietzinsgrundlage wird abgelehnt
    Wenn der Liegenschaftsverwalter die Mietzinsgrundlage erfasst:
      | Referenzzinssatz                  | <Referenzzinssatz> |
      | Landesindex der Konsumentenpreise | <Landesindex>      |
      | Monat des Landesindex             | <Monat>            |
      | Basis des Landesindex             | <Basis>            |
      | Letzte Mietzinsfestsetzung        | <Festsetzung>      |
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "<Meldung>"

    Beispiele:
      | Referenzzinssatz | Landesindex | Monat   | Basis   | Festsetzung | Meldung |
      | 1.8              |             |         |         | 2024-04-01  | Seit 2008 gibt es den Referenzzinssatz nur in Viertelprozenten, zum Beispiel 1,5 oder 1,75. Prüfen Sie den Wert im Mietvertrag oder in der Mitteilung der letzten Mietzinsanpassung. |
      | 12               |             |         |         | 2024-04-01  | Bitte geben Sie den Referenzzinssatz in Prozent von 0,01 bis 10 ein, zum Beispiel 1,75. |
      |                  | 106.9       |         | 2020-12 | 2024-04-01  | Zum Landesindex fehlt der Monat. Tragen Sie den Monat ein, zu dem der Stand gehört, zum Beispiel 03.2024, oder leeren Sie den Landesindex. |
      |                  |             | 2024-03 |         | 2024-04-01  | Zum Monat fehlt der Stand des Landesindex. Tragen Sie die Punkte ein, zum Beispiel 106,9, oder leeren Sie den Monat. |
      |                  | 106.9       | 2024-13 | 2020-12 | 2024-04-01  | Bitte geben Sie den Monat als MM.JJJJ ein, zum Beispiel 03.2024 für März 2024. |
      |                  | 106.9       | 03.2024.99 | 2020-12 | 2024-04-01  | Bitte geben Sie den Monat als MM.JJJJ ein, zum Beispiel 03.2024 für März 2024. |
      |                  | 106.9       | 2024-05 | 2020-12 | 2024-04-01  | Der Monat des Landesindex liegt nach der letzten Mietzinsfestsetzung. Die Mietzinsgrundlage nennt einen früheren Stand: Prüfen Sie Monat und Datum. |
      |                  | 0           | 2024-03 | 2020-12 | 2024-04-01  | Bitte geben Sie den Landesindex in Punkten ein, grösser als 0 und unter 1000, zum Beispiel 106,9. |
      |                  | 106.9       | 2024-03 | keine   | 2024-04-01  | Zum Landesindex fehlt die Basis. Wählen Sie die Basis, die beim Landesindex steht, zum Beispiel Dezember 2020 = 100. |
      | 1.75             |             |         |         |             | Zur Mietzinsgrundlage fehlt das Datum der letzten Mietzinsfestsetzung. Tragen Sie den Vertragsbeginn ein oder den Tag, ab dem die letzte Anpassung gilt. |
      |                  |             |         |         | 2099-01-01  | Die letzte Mietzinsfestsetzung liegt in der Zukunft. Tragen Sie eine Mietzinsanpassung erst ein, wenn sie gilt. |

  # #1627: Mieterwechsel und falsche Wahl stehen am Abschnitt (Persona Helga zu #1627, P-1), die zwei seltenen Fälle
  # unverändert hinter «Mehr dazu», anfangs zugeklappt; der Hinweis «Laufender Mietvertrag» bleibt sichtbar
  Szenario: Mieter und Wohnung zeigen Mieterwechsel und falsche Wahl und die seltenen Fälle hinter «Mehr dazu»
    Dann zeigt die Hilfe zu "Mieter und Wohnung" ohne Aufklappen "Mieter und Wohnung lassen sich nicht ändern."
    Und zeigt die Hilfe zu "Mieter und Wohnung" ohne Aufklappen "Haben Sie den falschen Mieter oder die falsche Wohnung gewählt, löschen Sie den Mietvertrag auf seiner Seite und erfassen Sie ihn neu."
    Und heisst «Mehr dazu» in der Hilfe zu "Mieter und Wohnung" "Mehr dazu: Tod des Mieters, Eintritt eines anderen"
    Und steht in der Hilfe zu "Mieter und Wohnung" hinter «Mehr dazu» "Stirbt der Mieter, endet der Mietvertrag nicht von selbst"
    Und steht in der Hilfe zu "Mieter und Wohnung" hinter «Mehr dazu» "Tritt jemand anders in den Mietvertrag ein"
    Und bleibt der Hinweis "Laufender Mietvertrag" sichtbar
