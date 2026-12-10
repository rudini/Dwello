# language: de
@statements
Funktionalität: Zahlungen aus dem Bankauszug übernehmen
  Als Liegenschaftsverwalter
  möchte ich den Bankauszug meiner Bank hochladen
  damit Dwello die Zahlungen mit der QR-Referenz einer Abrechnung festhält und ich sie nicht einzeln erfasse (#1516)

  Grundlage:
    Angenommen das Gebäude "Lindenhof" in "Winterthur" existiert
    Und im Gebäude "Lindenhof" gibt es die leere Wohnung "3.01"
    Und das Heizprofil "Winter" verteilt die Heizkosten so:
      | Monat     | Anteil |
      | Januar    | 18     |
      | Februar   | 14     |
      | März      | 11     |
      | April     | 5      |
      | Mai       | 2      |
      | Juni      | 0      |
      | Juli      | 0      |
      | August    | 0      |
      | September | 2      |
      | Oktober   | 8      |
      | November  | 14     |
      | Dezember  | 26     |
    Und im Gebäude "Lindenhof" gibt es eine Heizkostenrechnung über "1000" Franken für 2024
    Und der Mieter "Eva Frei" existiert
    Und "Eva Frei" mietete die Wohnung "3.01" von "2024-01-01" bis "2024-03-31" für "950" Franken
    Und für "Eva Frei" im Gebäude "Lindenhof" gibt es die Nebenkostenabrechnung 2024 mit dem Heizprofil "Winter"
    Und die Abrechnung 2024 von "Eva Frei" ist versendet
    Und die Abrechnung 2024 von "Eva Frei" ging vor 20 Tagen hinaus

  Szenario: Von der Abrechnungsliste zum Hochladen des Bankauszugs
    Angenommen der Liegenschaftsverwalter ist auf der Abrechnungsliste
    Wenn der Liegenschaftsverwalter den Bankauszug hochladen will
    Dann ist der Liegenschaftsverwalter auf der Seite "Bankauszug hochladen"

  Szenario: Eine Zahlung mit der QR-Referenz der Abrechnung übernehmen
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann schlägt Dwello für "Eva Frei" die Zahlung über "CHF 442.90" von vor 5 Tagen vor
    Wenn der Liegenschaftsverwalter die Zahlungen übernimmt
    Dann bestätigt Dwello die Übernahme mit "1 Zahlung übernommen."
    Und ist der Liegenschaftsverwalter auf der Seite "Nebenkostenabrechnungen"
    Wenn der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Und hat die Abrechnung den Status "Bezahlt"
    Und nennt der Verlauf "Bezahlt" von vor 5 Tagen

  # #1591: wer eine übernommene Zahlung prüft, findet Betrag und Herkunft auf der Abrechnung
  @wip
  Szenario: Die bezahlte Abrechnung nennt Betrag und Herkunft der Zahlung
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter die Zahlungen übernimmt
    Und der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann nennt das Panel Zahlung "Bezahlt: CHF 442.90" von vor 5 Tagen
    Und nennt der Verlauf die Zahlung über "CHF 442.90" aus dem Bankauszug von vor 5 Tagen

  Szenario: Vor der Bestätigung hält Dwello keine Zahlung fest
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Und der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann hat die Abrechnung den Status "Versendet"
    Und nennt das Panel Zahlung keine Teilzahlung

  Szenario: Eine kleinere Gutschrift wird als Teilzahlung übernommen
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "100.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann schlägt Dwello für "Eva Frei" die Teilzahlung über "CHF 100.00" von vor 5 Tagen vor
    Und nennt der Vorschlag für "Eva Frei" "offen bleiben CHF 342.90"
    Wenn der Liegenschaftsverwalter die Zahlungen übernimmt
    Und der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann hat die Abrechnung den Status "Versendet"
    Und nennt das Panel Zahlung "Bezahlt: CHF 100.00, offen: CHF 342.90"

  Szenario: Ein Bankauszug in einer ZIP-Datei
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug als ZIP-Datei hochlädt
    Dann schlägt Dwello für "Eva Frei" die Zahlung über "CHF 442.90" von vor 5 Tagen vor

  Szenario: Denselben Bankauszug noch einmal hochladen hält keine Zahlung doppelt fest
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "100.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat die Zahlungen aus dem Bankauszug übernommen
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die Gutschrift über "CHF 100.00" für "Eva Frei" als bereits übernommen
    Und schlägt Dwello keine Zahlung vor
    Und sagt Dwello zu den Vorschlägen "Im Bankauszug ist keine Zahlung, die Dwello übernehmen kann."

  Szenario: Eine Gutschrift ohne passende QR-Referenz zählt Dwello als nicht zugeordnet
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "80.00" Franken ohne QR-Referenz gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann sagt Dwello zum Bankauszug "1 Gutschrift nicht zugeordnet"
    Und schlägt Dwello keine Zahlung vor
    Und sagt Dwello zu den Vorschlägen "Ordnen Sie die Gutschriften unten selbst zu"

  Szenario: Eine Datei, die kein Bankauszug ist, weist Dwello zurück
    Wenn der Liegenschaftsverwalter eine PDF-Datei als Bankauszug hochlädt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Diese Datei ist kein Bankauszug im Format camt.053 oder camt.054. Laden Sie im E-Banking die Gutschriften als camt-Datei (XML) herunter und wählen Sie diese aus."

  Szenario: Eine Gutschrift über mehr als den offenen Betrag zählt Dwello als nicht zugeordnet
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "500.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann sagt Dwello zum Bankauszug "1 Gutschrift nicht zugeordnet"
    Und schlägt Dwello keine Zahlung vor

  Szenario: Eine Gutschrift vor dem Abrechnungsdatum nennt Dwello vor dem Übernehmen
    Angenommen im Bankauszug ist vor 25 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt der Vorschlag für "Eva Frei" "Gebucht vor dem Abrechnungsdatum"

  # Copilot-Review von #1536: ein Teil kann schon festgehalten sein
  Szenario: Bricht die Übernahme ab, sagt Dwello, wie man sieht, was schon übernommen ist
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Und die Übernahme der Zahlungen schlägt fehl
    Wenn der Liegenschaftsverwalter die Zahlungen übernehmen will
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Dwello konnte nicht alle Zahlungen übernehmen. Lesen Sie den Bankauszug erneut: Schon übernommene Zahlungen stehen dann unter «Bereits übernommen»."

  # Copilot-Review von #1536
  Szenario: Während Dwello die Zahlungen übernimmt, lässt sich der Bankauszug nicht noch einmal lesen
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Und die Übernahme der Zahlungen bekommt noch keine Antwort
    Wenn der Liegenschaftsverwalter die Zahlungen übernehmen will
    Dann lässt sich der Bankauszug nicht noch einmal lesen

  # #1517: Zahlungen ohne QR-Referenz zuordnen
  Szenario: Eine Gutschrift ohne QR-Referenz mit dem offenen Betrag und dem Namen des Mieters schlägt Dwello vor
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken von "Eva Frei" ohne QR-Referenz gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann schlägt Dwello für "Eva Frei" die Zahlung über "CHF 442.90" von vor 5 Tagen vor
    Wenn der Liegenschaftsverwalter die Zahlungen übernimmt
    Und der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann hat die Abrechnung den Status "Bezahlt"

  Szenario: Eine Gutschrift ohne QR-Referenz mit einem anderen Betrag nennt Dwello mit dem Grund
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "500.00" Franken von "Eva Frei" ohne QR-Referenz gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die nicht zugeordnete Gutschrift über "CHF 500.00" mit dem Grund "Der Betrag ist nicht der offene Betrag"
    Und nennt Dwello die nicht zugeordnete Gutschrift über "CHF 500.00" mit dem Grund "CHF 57.10 mehr"
    Und nennt Dwello zur Gutschrift über "CHF 500.00" den Auftraggeber "Eva Frei" und die Mitteilung "Nebenkosten 2024"
    Und schlägt Dwello keine Zahlung vor

  Szenario: Eine Gutschrift über mehr als den offenen Betrag nennt Dwello mit dem Grund
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "500.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die nicht zugeordnete Gutschrift über "CHF 500.00" mit dem Grund "Mehr als der offene Betrag"

  Szenario: Eine nicht zugeordnete Gutschrift ordnet der Liegenschaftsverwalter einer offenen Abrechnung zu
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "100.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die nicht zugeordnete Gutschrift über "CHF 100.00" mit dem Grund "Keine passende Abrechnung"
    Wenn der Liegenschaftsverwalter die Gutschrift über "CHF 100.00" der Abrechnung 2024 von "Eva Frei" zuordnet
    Und der Liegenschaftsverwalter die Zahlungen übernimmt
    Dann bestätigt Dwello die Übernahme mit "1 Zahlung übernommen."
    Und bestätigt Dwello die Übernahme mit "Eine Abrechnung mit einer Teilzahlung bleibt mit dem Rest offen."
    Wenn der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann nennt das Panel Zahlung "Bezahlt: CHF 100.00, offen: CHF 342.90"
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die Gutschrift über "CHF 100.00" für "Eva Frei" als bereits übernommen

  Szenario: Eine ignorierte Gutschrift nennt Dwello beim nächsten Hochladen nicht mehr
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "80.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter die Gutschrift über "CHF 80.00" ignoriert
    Und der Liegenschaftsverwalter die Zahlungen übernimmt
    Dann bestätigt Dwello die Übernahme mit "1 Gutschrift ignoriert."
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann sagt Dwello zu früher ignorierten Gutschriften "1 Gutschrift früher ignoriert"
    Und nennt Dwello keine nicht zugeordnete Gutschrift

  # Fachprüfung 1517-1 V-1, Product Owner 2026-12-09: eine Überzahlung bleibt nicht «Überfällig»
  Szenario: Bei einer Überzahlung hält der Liegenschaftsverwalter den offenen Betrag fest
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "500.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann nennt Dwello die nicht zugeordnete Gutschrift über "CHF 500.00" mit dem Grund "CHF 57.10 zu viel"
    Wenn der Liegenschaftsverwalter für die Gutschrift über "CHF 500.00" den offenen Betrag der Abrechnung 2024 von "Eva Frei" festhält
    Und der Liegenschaftsverwalter die Zahlungen übernimmt
    Und der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann hat die Abrechnung den Status "Bezahlt"

  # Fachprüfung 1517-1 R7: ohne Wahl und ohne Vorschlag hält Dwello nichts fest
  Szenario: Ohne Zuordnung und ohne Vorschlag übernimmt Dwello nichts
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "80.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter die Zahlungen übernehmen will
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Wählen Sie bei mindestens einer Gutschrift eine Abrechnung oder «Ignorieren»."

  # Fachprüfung 1517-1 V-4: zusammen höchstens der offene Betrag
  Szenario: Zwei Zuordnungen über dem offenen Betrag weist Dwello zurück
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "300.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Und im Bankauszug ist vor 4 Tagen eine Gutschrift über "200.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter die Gutschrift über "CHF 300.00" der Abrechnung 2024 von "Eva Frei" zuordnet
    Und der Liegenschaftsverwalter die Gutschrift über "CHF 200.00" der Abrechnung 2024 von "Eva Frei" zuordnet
    Und der Liegenschaftsverwalter die Zahlungen übernehmen will
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "ergeben zusammen mehr als ihren offenen Betrag (CHF 442.90)"

  # #1590: ein Vorschlag lässt sich auslassen, die Schaltfläche nennt Anzahl und Summe
  Szenario: Die Schaltfläche nennt Anzahl und Summe der Zahlungen
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann schlägt Dwello für "Eva Frei" die Zahlung über "CHF 442.90" von vor 5 Tagen vor
    Und nennt die Schaltfläche zum Übernehmen "1 Zahlung über CHF 442.90 übernehmen"

  Szenario: Einen Vorschlag lässt der Liegenschaftsverwalter für später offen
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und im Bankauszug ist vor 4 Tagen eine Gutschrift über "80.00" Franken von "Max Muster" ohne QR-Referenz gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Dann nennt die Schaltfläche zum Übernehmen "1 Zahlung über CHF 442.90 übernehmen"
    Wenn der Liegenschaftsverwalter die Zahlung für "Eva Frei" für später offen lässt
    Und der Liegenschaftsverwalter die Gutschrift über "CHF 80.00" ignoriert
    Dann nennt die Schaltfläche zum Übernehmen "Zahlungen übernehmen"
    Wenn der Liegenschaftsverwalter die Zahlungen übernimmt
    Dann bestätigt Dwello die Übernahme mit "1 Gutschrift ignoriert."
    Wenn der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung 2024 von "Eva Frei"
    Dann hat die Abrechnung den Status "Versendet"
    Wenn der Liegenschaftsverwalter den Bankauszug hochlädt
    Dann schlägt Dwello für "Eva Frei" die Zahlung über "CHF 442.90" von vor 5 Tagen vor

  # Fachprüfung 1590-1 V-1
  Szenario: Lässt der Liegenschaftsverwalter alle Vorschläge für später offen, übernimmt Dwello nichts
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "442.90" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter die Zahlung für "Eva Frei" für später offen lässt
    Und der Liegenschaftsverwalter die Zahlungen übernehmen will
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Sie haben nichts zum Übernehmen gewählt."

  # Fachprüfung 1590-1 V-9: bei einer Überzahlung zählt der offene Betrag
  Szenario: Bei einer Überzahlung nennt die Schaltfläche den offenen Betrag
    Angenommen im Bankauszug ist vor 5 Tagen eine Gutschrift über "500.00" Franken mit der QR-Referenz der Abrechnung 2024 von "Eva Frei" gebucht
    Und der Liegenschaftsverwalter hat den Bankauszug hochgeladen
    Wenn der Liegenschaftsverwalter für die Gutschrift über "CHF 500.00" den offenen Betrag der Abrechnung 2024 von "Eva Frei" festhält
    Dann nennt die Schaltfläche zum Übernehmen "1 Zahlung über CHF 442.90 übernehmen"
