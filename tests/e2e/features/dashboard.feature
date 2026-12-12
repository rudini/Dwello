# language: de
@dashboard
Funktionalität: Übersicht
  Als Liegenschaftsverwalter
  möchte ich auf einen Blick sehen, was jetzt zu tun ist und welche Fristen anstehen
  damit ich nichts verpasse, auch wenn ich die App nur selten öffne

  Grundlage:
    Angenommen das Gebäude "Seeblick" in "Winterthur" existiert
    Und im Gebäude "Seeblick" gibt es die leere Wohnung "1.01"
    Und im Gebäude "Seeblick" gibt es die leere Wohnung "1.02"
    Und der Mieter "Anna Keller" existiert
    Und "Anna Keller" mietet die Wohnung "1.01" seit "2020-01-01" für "900" Franken

  # F-1 (#55): nur «x/y vermietet», ohne Anteil in Prozent
  Szenario: Belegung pro Gebäude
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sind im Gebäude "Seeblick" "1/2" Wohnungen vermietet
    Und nennt die Belegung von "Seeblick" keinen Anteil in Prozent
    # Persona Anna P-1: auch eine nie vermietete leere Wohnung wird genannt
    Und nennt die Belegung von "Seeblick" "Wohnung 1.02 leer"
    Und erklärt die Belegung "Die Nebenkosten einer leeren Wohnung tragen Sie als Vermieter."

  # F-4 (#58): dieselben Worte wie Gebäudekarten und Wohnungsseiten
  Szenario: Künftig vermietete Wohnung in der Belegung
    Angenommen der Mieter "Carla Rossi" existiert
    Und "Carla Rossi" mietet die Wohnung "1.02" seit "2099-11-01" für "900" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Belegung von "Seeblick" "1 vermietet ab 01.11.2099"

  # P-18 (#145): seit wann die Wohnung leer ist und wer ihre Nebenkosten trägt
  Szenario: Leere Wohnung in der Belegung
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2019-01-01" bis "2024-03-31" für "800" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Belegung von "Seeblick" "Wohnung 1.02 leer seit 01.04.2024"
    Und erklärt die Belegung "Die Nebenkosten einer leeren Wohnung tragen Sie als Vermieter."

  # #731 (Decided): die zwei unklaren Mietstatus sind bei den Kennzahlen erklärt, mit den Sätzen der Legende
  Szenariogrundriss: Kennzahl mit Mietstatus erklärt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann erklärt die Übersicht bei den Kennzahlen "<Kennzahl>" mit "<Erklärung>"

    Beispiele:
      | Kennzahl       | Erklärung                                                                                                                         |
      | Vermietet ab … | Ein künftiger Mietvertrag ist abgeschlossen; die Wohnung ist ab seinem Vertragsbeginn vermietet, auch wenn sie bis dahin leer ist. |
      | Gesperrt       | Sie haben die Wohnung von Hand gesperrt, zum Beispiel während einer Renovation.                                                   |

  Szenario: Gebäude aus der Belegung öffnen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter in der Belegung das Gebäude "Seeblick" öffnet
    Dann ist der Liegenschaftsverwalter auf der Detailseite von "Seeblick"

  Szenariogrundriss: Kennzahl öffnen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Kennzahl "<Kennzahl>" öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "<Seite>"

    Beispiele:
      | Kennzahl  | Seite     |
      | Gebäude   | Gebäude   |
      | Wohnungen | Wohnungen |

  Szenariogrundriss: Gefilterte Kennzahl öffnen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Kennzahl "<Kennzahl>" öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "<Seite>"
    Und die Liste zeigt nur "<Status>"

    Beispiele:
      | Kennzahl            | Seite                   | Status          |
      | Vermietet           | Wohnungen               | Vermietet       |
      | Vermietet ab …      | Wohnungen               | Vermietet ab …  |
      | Leer                | Wohnungen               | Leer            |
      | Gesperrt            | Wohnungen               | Gesperrt        |
      | Überfällige Beträge | Nebenkostenabrechnungen | Überfällig      |

  Szenariogrundriss: Abrechnungen nach Status öffnen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Abrechnungen "<Status>" öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Nebenkostenabrechnungen"
    Und die Liste zeigt nur "<Status>"

    Beispiele:
      | Status     |
      | Entwürfe   |
      | Versendet  |
      | Bezahlt    |
      | Überfällig |

    # #403 (2): versendet ohne Zahlung
    Beispiele:
      | Status   |
      | Erledigt |

  Szenariogrundriss: Häufige Arbeit direkt beginnen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Schnellaktion "<Schnellaktion>" wählt
    Dann ist der Liegenschaftsverwalter auf der Seite "<Seite>"

    Beispiele:
      | Schnellaktion          | Seite                  |
      | Mieter erfassen        | Neuer Mieter           |
      | Mietvertrag erfassen   | Neuer Mietvertrag      |
      | Rechnung erfassen      | Neue Rechnung          |
      | Abrechnungen erstellen | Abrechnungen erstellen |

  # F-10a (#64): eine Mahnung schlägt die Übersicht erst nach der Mahnfrist vor (Vorgabe 14 Tage nach der Zahlungsfrist);
  # dass sie es vorher nicht tut, prüft src/__tests__/overview.test.ts: die Aufgabe zählt auch die Abrechnungen
  # parallel laufender Szenarien
  Szenario: Überfällige Abrechnung als nächste Aufgabe
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist seit 15 Tagen abgelaufen ist
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Überfällige Abrechnungen prüfen"
    Und die Frist "Zahlungsfrist Anna Keller" ist "seit 15 Tagen abgelaufen"

  # #1659: neben dem Menü ist die Übersicht schmaler als das Fenster; Aufgabe und Frist richten sich nach ihrem Platz
  Szenario: Übersicht neben dem Menü ohne seitliches Scrollen
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist seit 15 Tagen abgelaufen ist
    Und das Browserfenster ist 820 Pixel breit
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Überfällige Abrechnungen prüfen"
    Und scrollt die Seite nicht seitwärts

  Szenario: Aufgabe führt zu den betroffenen Abrechnungen
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist seit 15 Tagen abgelaufen ist
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Aufgabe "Überfällige Abrechnungen prüfen" beginnt
    Dann ist der Liegenschaftsverwalter auf der Seite "Nebenkostenabrechnungen"
    Und die Liste zeigt nur "Überfällig"

  Szenario: Entwürfe als Aufgabe
    Angenommen "Anna Keller" hat eine Abrechnung im Entwurf
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Abrechnungen prüfen und versenden"

  # #454 (#408 Punkt 7, #386): ein Entwurf, dem eine danach erfasste Rechnung fehlt, ist nicht aktuell; die Übersicht
  # nennt ihn vor den Entwürfen zum Zustellen und führt zu den Entwürfen des Gebäudes und der Periode
  # ein aktueller Entwurf in einem anderen Gebäude: die Entwurfsaufgabe zählt nur ihn, unabhängig von parallelen Läufen;
  # der Text nennt seit #1328 auch Wohnungen und Verteilschlüssel (Entscheid PO)
  Szenario: Nicht aktuelle Entwürfe als eigene Aufgabe
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "2.01" seit "2020-01-01" für "900" Franken
    Und "Bruno Meier" hat die Abrechnung des letzten Jahres für das Gebäude "Ahornhof"
    Und "Anna Keller" hat eine Abrechnung im Entwurf
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe zu nicht aktuellen Entwürfen die Entwürfe von "Seeblick" des letzten Jahres
    Und sagt die Aufgabe zu nicht aktuellen Entwürfen "Seit dem Erstellen hat sich etwas geändert, womit sie rechnen: die Rechnungen oder der Tankbestand ihrer Abrechnungsperiode, der Übertrag aus einer früheren Abrechnung, eine Wohnung oder ein Verteilschlüssel. Berechnen Sie diese Entwürfe neu, bevor Sie sie zustellen."
    Und steht die Aufgabe zu nicht aktuellen Entwürfen vor der Aufgabe "Abrechnungen prüfen und versenden"

  # #981 (A): ein Entwurf, der jetzt einen anderen Übertrag verrechnen würde, ist nicht aktuell und darum eine Aufgabe
  # (Fachreview 529-1 V-5); 2025 entstand, bevor die Abrechnung 2024 mit ihrer Nachzahlung 3.00 versendet war
  Szenario: Ein Entwurf mit geändertem Übertrag ist nicht aktuell
    Angenommen das Gebäude "Rosenhof" in "Winterthur" existiert
    Und im Gebäude "Rosenhof" gibt es die leere Wohnung "1.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "1.01" seit "2020-01-01" für "900" Franken mit "100" Franken Akonto
    Und im Mietvertrag von "Bruno Meier" ist keine Verwaltungspauschale vereinbart
    Und im Gebäude "Rosenhof" gibt es eine Heizkostenrechnung über "1203" Franken für 2024
    Und für "Bruno Meier" im Gebäude "Rosenhof" gibt es die Nebenkostenabrechnung 2024
    Und im Gebäude "Rosenhof" gibt es eine Heizkostenrechnung über "1250" Franken für 2025
    Und für "Bruno Meier" im Gebäude "Rosenhof" gibt es die Nebenkostenabrechnung 2025
    Und die Abrechnung 2024 von "Bruno Meier" ist versendet
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe zu nicht aktuellen Entwürfen die Entwürfe von "Rosenhof" 2025
    Und sagt die Aufgabe zu nicht aktuellen Entwürfen "der Übertrag aus einer früheren Abrechnung"

  Szenario: Von den nicht aktuellen Entwürfen zu den Entwürfen des Gebäudes
    Angenommen "Anna Keller" hat eine Abrechnung im Entwurf
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die nicht aktuellen Entwürfe von "Seeblick" des letzten Jahres öffnet
    Dann zeigt die Abrechnungsliste die Entwürfe von "Seeblick" des letzten Jahres

  # #454 (#408 Punkt 7): eine versendete Abrechnung mit demselben Hinweis wird berichtigt, nicht zugestellt
  Szenario: Versendete Abrechnung mit danach erfasster Rechnung als Aufgabe
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist in 10 Tagen abläuft
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Abrechnung berichtigen" für "Anna Keller"
    Und sagt die Aufgabe "Abrechnung berichtigen" für "Anna Keller" "wurde 1 Rechnung der Abrechnungsperiode erfasst, geändert oder gelöscht. Berichtigen Sie die Abrechnung mit «Abrechnung berichtigen». Die berichtigte Abrechnung rechnet an, was schon bezahlt ist."

  # code review 454-1 C-1: auch eine überfällige Abrechnung wird berichtigt
  Szenario: Überfällige Abrechnung mit danach erfasster Rechnung als Aufgabe
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist seit 15 Tagen abgelaufen ist
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Abrechnung berichtigen" für "Anna Keller"

  # PO 2026-10-20 (Fachreview 454-1 E-3): nur wenn das Neuberechnen den Saldo oder eine Position dieses Mietvertrags
  # ändert; Bruno trägt von einer Rechnung für die Zeit nach seinem Auszug nichts
  Szenario: Keine Aufgabe «Abrechnung berichtigen», wenn die Änderung den Mieter nicht trifft
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" ist im letzten Jahr aus der Wohnung "1.02" ausgezogen
    Und "Bruno Meier" hat eine versendete Abrechnung, deren Zahlungsfrist in 10 Tagen abläuft
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung für die Zeit nach dem Auszug von "Bruno Meier"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann ist die Frist "Zahlungsfrist Bruno Meier" "in 10 Tagen"
    Und nicht die Aufgabe "Abrechnung berichtigen" für "Bruno Meier"
    # PO 2026-10-20 (Fachreview 454-2 V-17 A): die Abrechnung sagt dasselbe
    Wenn der Liegenschaftsverwalter die Abrechnung des letzten Jahres von "Bruno Meier" öffnet
    Dann weist die Abrechnung darauf hin: "ändert das weder den Saldo noch eine Position. Sie müssen die Abrechnung nicht berichtigen."

  # PO 2026-10-20 (Fachreview 454-1 E-5): auch nach mehr als fünf Jahren, mit dem Hinweis auf die Verjährung
  Szenario: Aufgabe «Abrechnung berichtigen» für eine Abrechnungsperiode vor mehr als fünf Jahren
    Angenommen für "Anna Keller" gibt es die Abrechnung vom "2020-01-01" bis "2020-12-31" im Gebäude "Seeblick"
    Und die Abrechnung 2020 von "Anna Keller" ist versendet
    Und im Gebäude "Seeblick" gibt es eine Rechnung der Kategorie "Hauswart" über "300" Franken vom "2020-06-15"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sagt die Aufgabe "Abrechnung berichtigen" für "Anna Keller" "Diese Abrechnungsperiode endete vor mehr als fünf Jahren. Lassen Sie sich beraten, ob die Forderung verjährt ist."

  # PO 2026-10-20 (Fachreview 454-1 E-6): der Liegenschaftsverwalter darf auf das Berichtigen verzichten; der Verlauf der
  # Abrechnung hält es fest
  Szenario: Abrechnung nicht berichtigen
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist in 10 Tagen abläuft
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Aufgabe "Abrechnung berichtigen" für "Anna Keller" beginnt
    Und der Liegenschaftsverwalter die Abrechnung nicht berichtigt
    Dann nennt der Verlauf "Nicht berichtigt" am heutigen Tag
    Und weist die Abrechnung darauf hin: "haben Sie entschieden, die Abrechnung nicht zu berichtigen."
    Und bietet die Abrechnung «Nicht berichtigen» nicht mehr an
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann ist die Frist "Zahlungsfrist Anna Keller" "in 10 Tagen"
    Und nicht die Aufgabe "Abrechnung berichtigen" für "Anna Keller"

  Szenario: Von der Aufgabe «Abrechnung berichtigen» zur Abrechnung
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist in 10 Tagen abläuft
    Und im Gebäude "Seeblick" gibt es danach eine Rechnung des letzten Jahres
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Aufgabe "Abrechnung berichtigen" für "Anna Keller" beginnt
    Dann ist der Liegenschaftsverwalter auf der Detailseite der Abrechnung des letzten Jahres von "Anna Keller"

  Szenario: Bevorstehende Zahlungsfrist
    Angenommen "Anna Keller" hat eine versendete Abrechnung, deren Zahlungsfrist in 10 Tagen abläuft
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann ist die Frist "Zahlungsfrist Anna Keller" "in 10 Tagen"

  Szenario: Bevorstehendes Vertragsende
    Angenommen der Mietvertrag von "Anna Keller" endet in 30 Tagen
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann ist die Frist "Vertragsende Anna Keller" "in 30 Tagen"

  Szenario: Erinnerung bleibt nach dem Auszug des letzten Mieters
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" ist im letzten Jahr aus der Wohnung "2.01" ausgezogen
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" das Gebäude "Ahornhof"

  Szenario: Erinnerung endet mit der Abrechnung jedes Mietvertrags der Periode
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" ist im letzten Jahr aus der Wohnung "2.01" ausgezogen
    Und "Bruno Meier" hat die Abrechnungen der letzten beiden Jahre für das Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" das Gebäude "Seeblick", aber nicht das Gebäude "Ahornhof"

  # #211: die Erinnerung prüft jede abgelaufene Abrechnungsperiode seit dem Vertragsbeginn, nicht nur die letzte
  Szenario: Erinnerung nennt eine ältere Periode ohne Abrechnung
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.01" von "2023-01-01" bis "2023-12-31" für "900" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" für das Gebäude "Ahornhof" die Periode "2023"

  # #1088: die Erinnerung folgt der Abrechnungsperiode des Gebäudes
  Szenario: Die Erinnerung folgt der Abrechnungsperiode des Gebäudes
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und das Gebäude "Ahornhof" rechnet von Juli bis Juni ab
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.01" von "2022-07-01" bis "2023-06-30" für "900" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" für das Gebäude "Ahornhof" die Periode "01.07.2022 – 30.06.2023"

  # #133: eine Periode bis «Abgerechnet bis» ist ausserhalb von Dwello abgerechnet
  Szenario: Erinnerung übergeht ausserhalb von Dwello abgerechnete Perioden
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.01" von "2023-01-01" bis "2023-12-31" für "900" Franken
    Und der Mietvertrag von "Bruno Meier" ist bis "2023-12-31" ausserhalb von Dwello abgerechnet
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" das Gebäude "Seeblick", aber nicht das Gebäude "Ahornhof"

  # Eine Abrechnung im Gebäude genügt nicht: jeder Mietvertrag der Periode braucht seine eigene
  Szenario: Erinnerung bleibt, bis jeder Mietvertrag der Periode abgerechnet ist
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und der Mieter "Carla Huber" existiert
    Und "Bruno Meier" ist im letzten Jahr aus der Wohnung "2.01" ausgezogen
    Und "Carla Huber" ist im letzten Jahr aus der Wohnung "2.02" ausgezogen
    Und "Bruno Meier" hat die Abrechnungen der letzten beiden Jahre für das Gebäude "Ahornhof"
    Und "Carla Huber" hat die Abrechnung des vorletzten Jahres für das Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Aufgabe "Nebenkostenabrechnungen erstellen" das Gebäude "Ahornhof"

  # A-4: in der Kündigungszeit ist ein Nachmieter zu suchen; die Frist «Vertragsende» nennt den Vertrag nicht zweimal
  Szenario: Gekündigter Mietvertrag in der Übersicht
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Nachmieter für Wohnung 1.01 suchen" für "Anna Keller"

  Szenario: Gekündigter Mietvertrag kurz vor dem Ende
    Angenommen der Mietvertrag von "Anna Keller" ist in 30 Tagen gekündigt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Nachmieter für Wohnung 1.01 suchen" für "Anna Keller"
    Und nennt die Übersicht keine Frist "Vertragsende Anna Keller"

  Szenario: Nachmieter erfasst
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2099-03-31" gekündigt
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "1.01" seit "2099-04-01" für "950" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht keine Aufgabe für den Mietvertrag von "Anna Keller"

  # A-5 (#114): solange der Entwurf an die verlassene Wohnung ginge, steht die neue Adresse als Aufgabe da
  Szenario: Alte Adresse eines ausgezogenen Mieters als Aufgabe
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2024-06-30" für "900" Franken
    Und der Mietvertrag von "Bruno Meier" ist auf den "2024-06-30" gekündigt
    Und die Korrespondenzadresse von "Bruno Meier" ist noch die Adresse des Gebäudes "Seeblick"
    Und für "Bruno Meier" im Gebäude "Seeblick" gibt es die Nebenkostenabrechnung 2024
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Neue Adresse eintragen" für "Bruno Meier"

  # A-5 mit A-6 (#114, #115): nach einem vereinbarten Ende ist der Mieter vielleicht geblieben; die Übersicht fragt
  # danach, statt eine neue Adresse zu verlangen
  Szenario: Abgelaufener befristeter Mietvertrag ohne bestätigten Auszug verlangt keine neue Adresse
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2024-06-30" für "900" Franken
    Und die Korrespondenzadresse von "Bruno Meier" ist noch die Adresse des Gebäudes "Seeblick"
    Und für "Bruno Meier" im Gebäude "Seeblick" gibt es die Nebenkostenabrechnung 2024
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Befristeten Mietvertrag prüfen" für "Bruno Meier"
    Und nennt die Übersicht keine Aufgabe "Neue Adresse eintragen" für "Bruno Meier"

  Szenario: Rechnungen von der Übersicht aus hochladen
    Angenommen der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Schnellaktion "Rechnungen hochladen" wählt
    Dann kann der Liegenschaftsverwalter das Gebäude und die Dateien der Rechnungen wählen

  # A-6 (#115): nach einem abgelaufenen befristeten Mietvertrag ohne Nachmieter fragt die Übersicht, ob der Mieter
  # noch in der Wohnung wohnt (Art. 266 Abs. 2 OR)
  Szenario: Abgelaufener befristeter Mietvertrag ohne Nachmieter
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Befristeten Mietvertrag prüfen" für "Bruno Meier"

  Szenario: Aufgabe führt zum abgelaufenen befristeten Mietvertrag
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Aufgabe "Befristeten Mietvertrag prüfen" für "Bruno Meier" beginnt
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Bruno Meier"

  Szenario: Abgelaufener befristeter Mietvertrag mit Nachmieter
    Angenommen der Mieter "Bruno Meier" existiert
    Und der Mieter "Carla Huber" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und "Carla Huber" mietet die Wohnung "1.02" seit "2026-01-01" für "950" Franken
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht keine Aufgabe für den Mietvertrag von "Bruno Meier"

  Szenario: Mieter nach dem befristeten Mietvertrag ausgezogen
    Angenommen der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "1.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und der Liegenschaftsverwalter hat bestätigt, dass "Bruno Meier" ausgezogen ist
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht keine Aufgabe für den Mietvertrag von "Bruno Meier"

  # gekündigte Mietverträge laufen nicht stillschweigend weiter: nur die Suche nach einem Nachmieter
  Szenario: Abgelaufener gekündigter Mietvertrag
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2025-12-31" gekündigt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Nachmieter für Wohnung 1.01 suchen" für "Anna Keller"
    Aber nicht die Aufgabe "Befristeten Mietvertrag prüfen" für "Anna Keller"

  # #1311 (Decided): eine aufgehobene Wohnung ist nicht mehr vermietbar und zählt in der Belegung nicht mit
  Szenario: Aufgehobene Wohnung in der Belegung
    Angenommen die Wohnung "1.02" ist aufgehoben ab "2025-07-01"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sind im Gebäude "Seeblick" "1/1" Wohnungen vermietet
    Aber nennt die Belegung von "Seeblick" nicht "Wohnung 1.02 leer"
    Und erklärt die Übersicht bei den Kennzahlen "Aufgehoben" mit "Die Wohnung gibt es ab dem Tag unter «Aufgehoben ab» nicht mehr; ab diesem Tag kann sie nicht vermietet werden."

  # #1410 (Entscheid PO): nach Ablauf der Aufbewahrungsfrist eine Aufgabe je Gebäude und Abrechnungsperiode
  Szenario: Die Übersicht nennt Rechnungen nach Ablauf der Aufbewahrungsfrist
    Angenommen "Hauswart Huber" stellt dem Gebäude "Seeblick" "450.00" Franken für "Treppenhausreinigung" in der Kategorie "Hauswart" in Rechnung
    Und die Rechnung von "Hauswart Huber" ist vom "2014-03-31"
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sagt die Aufgabe "Rechnungen 2014 von Seeblick können gelöscht werden" "Die Aufbewahrungsfrist von 1 Rechnung dieser Abrechnungsperiode endete am 31.12.2024."

  Szenario: Aufgabe führt zu den Rechnungen nach Ablauf der Aufbewahrungsfrist
    Angenommen "Hauswart Huber" stellt dem Gebäude "Seeblick" "450.00" Franken für "Treppenhausreinigung" in der Kategorie "Hauswart" in Rechnung
    Und die Rechnung von "Hauswart Huber" ist vom "2014-03-31"
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Wenn der Liegenschaftsverwalter die Rechnungen der Aufgabe "Rechnungen 2014 von Seeblick können gelöscht werden" ansieht
    Dann zeigt die Rechnungsliste die Rechnungen der Abrechnungsperiode vom "2014-01-01" bis "2014-12-31" im Gebäude "Seeblick"

  # #1410: die Aufgabe endet, sobald die Rechnungen gelöscht sind
  Szenario: Gelöschte Rechnungen nennt die Übersicht nicht mehr zum Löschen
    Angenommen "Hauswart Huber" stellt dem Gebäude "Seeblick" "450.00" Franken für "Treppenhausreinigung" in der Kategorie "Hauswart" in Rechnung
    Und die Rechnung von "Hauswart Huber" ist vom "2014-03-31"
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Und sagt die Aufgabe "Rechnungen 2014 von Seeblick können gelöscht werden" "1 Rechnung"
    Wenn die Rechnung von "Hauswart Huber" inzwischen gelöscht ist
    Und der Liegenschaftsverwalter die Übersicht öffnet
    Dann sind im Gebäude "Seeblick" "1/2" Wohnungen vermietet
    Und nennt die Übersicht keine Aufgabe "Rechnungen 2014 von Seeblick können gelöscht werden"

  # #1519 (#1512 Punkt 3): nach dem Vertragsende erinnert die Übersicht an die Freigabe des Mietzinsdepots und nennt den
  # Tag ein Jahr nach dem Ende; bis dahin muss der Vermieter Forderungen rechtlich geltend machen, sonst kann der Mieter
  # das Mietzinsdepot ohne ihn von der Bank zurückverlangen (Art. 257e Abs. 3 OR)
  Szenario: Mietzinsdepot nach dem Vertragsende als Aufgabe
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2700" Franken
    Und der Mietvertrag von "Anna Keller" endete vor 30 Tagen
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sagt die Aufgabe "Mietzinsdepot von Anna Keller freigeben" "Geben Sie das Mietzinsdepot frei, wenn Sie nichts mehr fordern."
    Und nennt die Aufgabe "Mietzinsdepot von Anna Keller freigeben" als Frist den Tag ein Jahr nach dem Vertragsende vor 30 Tagen

  # #1519: auch nach Ablauf des Jahres bleibt die Aufgabe, bis das Mietzinsdepot freigegeben ist
  Szenario: Mietzinsdepot nach Ablauf der Jahresfrist als Aufgabe
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2700" Franken
    Und der Mietvertrag von "Anna Keller" ist auf den "2025-06-30" gekündigt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sagt die Aufgabe "Mietzinsdepot von Anna Keller freigeben" "Die Frist von einem Jahr für Ihre Forderungen endete am 30.06.2026."

  # #1519 (Fachreview 1519-1 V-1): die beantragte Freigabe bleibt Aufgabe, bis die Bank das Mietzinsdepot herausgegeben hat
  Szenario: Beantragte Freigabe des Mietzinsdepots bleibt eine Aufgabe
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2700" Franken
    Und der Mietvertrag von "Anna Keller" ist auf den "2025-06-30" gekündigt
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter hat beim Mietzinsdepot den Stand "Freigabe beantragt" am "2025-07-10" festgehalten
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann sagt die Aufgabe "Mietzinsdepot von Anna Keller freigeben" "Die Freigabe wurde am 10.07.2025 bei der Bank beantragt."

  # #1519: die Aufgabe endet, sobald das Mietzinsdepot freigegeben ist
  Szenario: Freigegebenes Mietzinsdepot ist keine Aufgabe mehr
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2700" Franken
    Und der Mietvertrag von "Anna Keller" ist auf den "2025-06-30" gekündigt
    Und der Liegenschaftsverwalter öffnet die Übersicht
    Und sagt die Aufgabe "Mietzinsdepot von Anna Keller freigeben" "30.06.2026"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "Freigegeben" am "2025-07-15" festhält
    Und der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Nachmieter für Wohnung 1.01 suchen" für "Anna Keller"
    Aber nennt die Übersicht keine Aufgabe "Mietzinsdepot von Anna Keller"

  # #1519: ohne erfasstes Mietzinsdepot gibt es nichts freizugeben
  Szenario: Ohne Mietzinsdepot keine Aufgabe zur Freigabe
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2025-06-30" gekündigt
    Wenn der Liegenschaftsverwalter die Übersicht öffnet
    Dann nennt die Übersicht die Aufgabe "Nachmieter für Wohnung 1.01 suchen" für "Anna Keller"
    Aber nennt die Übersicht keine Aufgabe "Mietzinsdepot von Anna Keller"
