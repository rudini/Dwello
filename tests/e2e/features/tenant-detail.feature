# language: de
@tenants
Funktionalität: Mieterdetail
  Als Liegenschaftsverwalter
  möchte ich einen Mieter mit seiner Wohnung, seiner Miete und allen Mietverträgen sehen
  damit ich Auskunft geben und den Mieter verwalten kann

  Grundlage:
    Angenommen das Gebäude "Ulmenhof" in "Winterthur" existiert
    Und im Gebäude "Ulmenhof" gibt es die leere Wohnung "1.01"
    Und im Gebäude "Ulmenhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Lea Frei" existiert

  Szenario: Aktuelle Miete
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2015-01-01" bis "2019-12-31" für "700" Franken
    Und "Lea Frei" mietet die Wohnung "2.01" seit "2020-01-01" für "800" Franken mit "150" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann mietet der Mieter die Wohnung "2.01" für "CHF 950.00" im Monat
    Und enthält die Vertragshistorie die Wohnungen "2.01" und "1.01"

  Szenario: Bevorstehender Einzug
    Angenommen "Lea Frei" mietet die Wohnung "2.01" seit "2099-11-01" für "800" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann zieht der Mieter am "01.11.2099" in die Wohnung "2.01" ein

  Szenario: Mieter ohne Mietvertrag löschen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mieter löscht
    Dann ist der Liegenschaftsverwalter auf der Mieterliste
    Und findet der Liegenschaftsverwalter den Mieter "Lea Frei" nicht mehr

  # #1258: die drei Absagen beim Löschen sind gleich gebaut: Titel, Grund, was zu tun ist
  Szenario: Mieter mit Mietverträgen bleibt erhalten
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2015-01-01" bis "2019-12-31" für "700" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mieter löschen will
    Dann heisst der Dialog "Lea Frei kann nicht gelöscht werden"
    Und nennt der Dialog "Zu diesem Mieter ist mindestens ein Mietvertrag erfasst."
    Und nennt der Dialog "Wurde ein Mietvertrag irrtümlich erfasst, löschen Sie ihn auf seiner Seite."
    Und bietet der Dialog nur "Schliessen" an

  Szenario: Mieter bearbeiten
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mieter bearbeiten will
    Dann ist der Liegenschaftsverwalter auf der Bearbeitungsseite von "Lea Frei"

  Szenario: Neuen Mietvertrag für den Mieter erfassen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter einen Mietvertrag für den Mieter erfassen will
    Dann ist der Liegenschaftsverwalter auf der Seite "Neuer Mietvertrag"

  Szenario: Wohnung des Mieters öffnen
    Angenommen "Lea Frei" mietet die Wohnung "2.01" seit "2020-01-01" für "800" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter die Wohnung des Mieters öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Wohnung 2.01"

  Szenario: Mietvertrag aus der Historie öffnen
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2015-01-01" bis "2019-12-31" für "700" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mietvertrag der Wohnung "1.01" aus der Historie öffnet
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Lea Frei"

  Szenario: E-Mail an den Mieter schreiben
    Angenommen "Lea Frei" hat eine E-Mail-Adresse
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann kann der Liegenschaftsverwalter "Lea Frei" eine E-Mail schreiben

  Szenario: Mieter ohne E-Mail-Adresse
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann kann der Liegenschaftsverwalter "Lea Frei" keine E-Mail schreiben

  # #459 (#332): 10 Jahre nach dem Ende des Jahres des letzten Ereignisses (Art. 958f Abs. 1, Art. 127 OR; Art. 6 Abs. 4 DSG)
  Szenario: Ehemaligen Mieter nach Ablauf der Aufbewahrung anonymisieren
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2010-01-01" bis "2014-12-31" für "700" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mieter anonymisieren will
    Dann nennt die Bestätigung die Folge "Name, Kontaktdaten und Dokumente von Lea Frei werden endgültig entfernt. Die Beträge der Abrechnungen bleiben."
    Wenn der Liegenschaftsverwalter das Anonymisieren bestätigt
    Dann meldet Dwello, dass "Lea Frei" anonymisiert ist
    Und heisst der Mieter "Anonymisierter Mieter"
    Wenn der Liegenschaftsverwalter die Seite "/tenants" öffnet
    Dann findet der Liegenschaftsverwalter den Mieter "Lea Frei" nicht mehr

  # #1518 (Fachreview 1518-1 R-1, Code-Review 1518-1 C-2): das Konto lautet auf den Namen des Mieters; der Betrag bleibt
  Szenario: Anonymisieren entfernt Bank und Nummer des Mietzinsdepots
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2010-01-01" bis "2014-12-31" für "700" Franken
    Und der Mietvertrag von "Lea Frei" hat ein Mietzinsdepot von "2100" Franken bei der "UBS" mit der Nummer "CH93 0076 2011 6238 5295 7"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Wenn der Liegenschaftsverwalter den Mieter anonymisieren will
    Und der Liegenschaftsverwalter das Anonymisieren bestätigt
    Dann meldet Dwello, dass "Lea Frei" anonymisiert ist
    Wenn der Liegenschaftsverwalter den Mietvertrag von "Lea Frei" öffnet
    Dann zeigt das Mietzinsdepot den Betrag "CHF 2’100.00"
    Und zeigt das Mietzinsdepot weder Bank noch Nummer

  Szenario: Mieter vor Ablauf der Aufbewahrung nicht anonymisieren
    Angenommen "Lea Frei" mietete die Wohnung "1.01" von "2020-01-01" bis "2025-12-31" für "700" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann kann der Liegenschaftsverwalter den Mieter erst ab dem "01.01.2036" anonymisieren

  # #652: ein Screenreader hört bei jeder Aktion, für welchen Mieter sie gilt
  Szenario: Die Aktionen der Detailseite nennen den Mieter
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Lea Frei"
    Dann liest ein Screenreader die Aktionen der Seite so:
      | Bearbeiten: Lea Frei           |
      | Mietvertrag erfassen: Lea Frei |
      | Löschen: Lea Frei              |
