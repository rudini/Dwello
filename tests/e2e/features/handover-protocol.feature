# language: de
@contracts
Funktionalität: Übergabeprotokoll
  Als Liegenschaftsverwalter
  möchte ich bei Einzug und Auszug die Wohnung Raum für Raum auf dem Telefon protokollieren
  damit ich ein PDF zum Unterschreiben habe und Mängel rechtzeitig festhalte

  Grundlage:
    Angenommen das Gebäude "Birkenhof" in "Thun" existiert
    Und im Gebäude "Birkenhof" gibt es die leere Wohnung "1.01"
    Und der Mieter "Nina Roth" existiert

  Szenario: Übergabeprotokoll beim Einzug auf dem Telefon
    Angenommen "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter benutzt ein Telefon
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Einzug beginnt
    Dann schlägt das Protokoll als Übergabetag den "01.04.2025" vor
    Wenn der Liegenschaftsverwalter in "Küche" bei "Boden" den Mangel "Kratzer vor dem Herd" erfasst
    Und der Liegenschaftsverwalter beim Zählerstand "Strom" "12345.6" erfasst
    Und der Liegenschaftsverwalter "3" übergebene Schlüssel erfasst
    Und der Liegenschaftsverwalter das Übergabeprotokoll erstellt
    Und der Liegenschaftsverwalter das Dokument "Übergabeprotokoll Einzug" herunterlädt
    Dann steht im PDF "Übergabeprotokoll Einzug"
    Und steht im PDF "Nina Roth"
    Und steht im PDF "Kratzer vor dem Herd"
    Und steht im PDF "12345.6"
    Und steht im PDF "Übergebene Schlüssel: 3"
    Und steht im PDF "Unterschrift Mieter"

  Szenario: Übergabeprotokoll beim Auszug mit einem Mangel, für den der Mieter haftet
    Angenommen "Nina Roth" mietete die Wohnung "1.01" von "2023-04-01" bis "2026-03-31" für "1200" Franken mit "150" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Auszug beginnt
    Dann schlägt das Protokoll als Übergabetag den "31.03.2026" vor
    Wenn der Liegenschaftsverwalter in "Zimmer 1" bei "Wände und Decke" den Mangel "Loch in der Wand" erfasst, für den der Mieter haftet
    Und der Liegenschaftsverwalter in "Küche" bei "Boden" den Mangel "Abgenutzte Fugen" als normale Abnützung erfasst
    Und der Liegenschaftsverwalter das Übergabeprotokoll erstellt
    Und der Liegenschaftsverwalter das Dokument "Übergabeprotokoll Auszug" herunterlädt
    Dann steht im PDF "Loch in der Wand"
    Und steht im PDF "Mieter haftet"
    Und steht im PDF "Abgenutzte Fugen"
    Und steht im PDF "normale Abnützung"
    Und steht im PDF "Art. 267a OR"

  Szenario: Das Übergabeprotokoll liegt danach beim Mieter
    Angenommen "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Einzug beginnt
    Und der Liegenschaftsverwalter das Übergabeprotokoll erstellt
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mieters "Nina Roth"
    Und liegt beim Mieter das Dokument "Übergabeprotokoll Einzug", heute erstellt

  Szenario: Ohne Vertragsende gibt es noch kein Protokoll zum Auszug
    Angenommen "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Dann bietet der Mietvertrag das Übergabeprotokoll zum Einzug an
    Und bietet der Mietvertrag kein Übergabeprotokoll zum Auszug an

  Szenario: Das Erstellen des Übergabeprotokolls scheitert
    Angenommen "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Einzug beginnt
    Und das Erstellen von Übergabeprotokollen für "Nina Roth" ist gestört
    Und der Liegenschaftsverwalter in "Küche" bei "Boden" den Mangel "Kratzer vor dem Herd" erfasst
    Und der Liegenschaftsverwalter das Übergabeprotokoll erstellt
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Das Übergabeprotokoll wurde nicht erstellt, weil Dwello nicht geantwortet hat. Wählen Sie noch einmal «Protokoll erstellen»."
    Und ist in "Küche" bei "Boden" weiterhin der Mangel "Kratzer vor dem Herd" erfasst

  # #1523: Art. 256a Abs. 1 OR, the new tenant can ask to see the protocol of the previous return
  Szenario: Beim Einzug ist das Protokoll zum Auszug des Vormieters erreichbar
    Angenommen der Mieter "Paul Graf" existiert
    Und "Paul Graf" mietete die Wohnung "1.01" von "2023-04-01" bis "2025-03-31" für "1100" Franken
    Und zum Auszug von "Paul Graf" am "2025-03-31" gibt es ein Übergabeprotokoll
    Und "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Einzug beginnt
    Und der Liegenschaftsverwalter das Protokoll zum Auszug des Vormieters herunterlädt
    Dann steht im PDF "Übergabeprotokoll Auszug"
    Und steht im PDF "Paul Graf"

  Szenario: Ohne Protokoll zum Auszug des Vormieters sagt das Einzugsprotokoll es
    Angenommen der Mieter "Paul Graf" existiert
    Und "Paul Graf" mietete die Wohnung "1.01" von "2023-04-01" bis "2025-03-31" für "1100" Franken
    Und "Nina Roth" mietet die Wohnung "1.01" seit "2025-04-01" für "1200" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Nina Roth"
    Wenn der Liegenschaftsverwalter das Übergabeprotokoll zum Einzug beginnt
    Dann steht beim Vormieter "Dwello hat kein Protokoll zum Auszug des Vormieters. Haben Sie eines auf Papier oder als Datei, zeigen Sie dieses."
