# language: de
@documents
Funktionalität: Dokumente
  Als Liegenschaftsverwalter
  möchte ich sehen, welche Briefe noch zu versenden sind
  damit ich sie ausdrucke, verschicke und als versendet festhalte

  Grundlage:
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Anna Keller" existiert
    Und "Anna Keller" mietet die Wohnung "2.01" seit "2014-01-01" für "950" Franken mit "150" Franken Akonto
    Und im Gebäude "Ahornhof" gibt es eine Heizkostenrechnung über "4000" Franken für 2024
    Und für "Anna Keller" im Gebäude "Ahornhof" gibt es die Nebenkostenabrechnung 2024
    Und die Abrechnung 2024 von "Anna Keller" ist versendet
    Und die Zahlungsfrist der Abrechnung 2024 von "Anna Keller" ist abgelaufen
    Und "Anna Keller" wünscht Korrespondenz per Brief
    Und "Anna Keller" hat für die Abrechnung 2024 bereits eine Zahlungserinnerung erhalten
    Und der Liegenschaftsverwalter ist bei den zu versendenden Dokumenten

  Szenario: Brief liegt zum Versand bereit
    Dann ist die "Zahlungserinnerung" an "Anna Keller" zu versenden

  Szenario: Brief als versendet markieren
    Wenn der Liegenschaftsverwalter die "Zahlungserinnerung" an "Anna Keller" als versendet markiert
    Dann ist die "Zahlungserinnerung" an "Anna Keller" nicht mehr zu versenden
    Und bietet die Seite die "Zahlungserinnerung" an "Anna Keller" zum Ausdrucken an
    Und ist die "Zahlungserinnerung" an "Anna Keller" als versendet festgehalten

  Szenario: Hochgeladenes Dokument ist nie zu versenden
    Angenommen "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Dann liegt das Dokument "Ausweiskopie" zu "Anna Keller", heute hochgeladen, ohne Versandstatus vor
    Wenn der Liegenschaftsverwalter die zu versendenden Dokumente ansieht
    Dann ist die "Zahlungserinnerung" an "Anna Keller" zu versenden
    Und ist das Dokument "Ausweiskopie" zu "Anna Keller" nicht zu versenden

  Szenario: Eine Mahnung lässt sich nicht löschen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mieters "Anna Keller"
    Dann kann der Liegenschaftsverwalter die "Zahlungserinnerung" nicht löschen

  # #677 (Anna P-3): die Liste sagt, wo Dokumente hochgeladen werden
  Szenario: Die Seite sagt, wo Dokumente hochgeladen werden
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Dann erklärt die Seite "Dokumente" "Ein Dokument laden Sie auf der Seite des Mieters unter «Dokument hochladen» hoch."

  # #677 (Anna P-4, Weber P-4): der Name des Mieters führt zum Mieter
  Szenario: Vom Dokument zum Mieter
    Angenommen "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Und der Liegenschaftsverwalter beim Dokument "Ausweiskopie" den Mieter "Anna Keller" öffnet
    Dann ist der Liegenschaftsverwalter auf der Detailseite von "Anna Keller"

  # #677 (Anna P-4): ein altes Dokument eines Mieters ist schnell gefunden
  Szenario: Nur die Dokumente eines Mieters ansehen
    Angenommen "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Und der Mieter "Beat Huber" existiert
    Und "Beat Huber" hat das hochgeladene Dokument "Ausweiskopie"
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Und der Liegenschaftsverwalter nur die Dokumente von "Anna Keller" ansieht
    Dann liegt das Dokument "Ausweiskopie" zu "Anna Keller", heute hochgeladen, ohne Versandstatus vor
    Und liegt kein Dokument zu "Beat Huber" vor

  # #677 (V-3): «Alle» und «Zu versenden» behalten den gewählten Mieter; die Zeile nennt Datei und Uhrzeit
  Szenario: Der gewählte Mieter gilt auch für «Alle» und «Zu versenden»
    Angenommen "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Und der Mieter "Beat Huber" existiert
    Und "Beat Huber" hat das hochgeladene Dokument "Ausweiskopie"
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Und der Liegenschaftsverwalter nur die Dokumente von "Anna Keller" ansieht
    Und der Liegenschaftsverwalter die Ansicht "Zu versenden" wählt
    Und der Liegenschaftsverwalter die Ansicht "Alle" wählt
    Dann liegt das Dokument "Ausweiskopie" zu "Anna Keller", heute hochgeladen, ohne Versandstatus vor
    Und nennt das Dokument "Ausweiskopie" die Datei "Ausweiskopie.pdf" und die Uhrzeit, zu der es heute hochgeladen wurde
    Und liegt kein Dokument zu "Beat Huber" vor

  # #677 (Persona Sven S-1): wer mit den Pfeiltasten durch die Mieter geht, bleibt im Filter, auch bei einem Mieter ohne Dokumente
  Szenario: Nach dem Filtern bleibt der Fokus im Filter «Mieter», auch ohne Dokumente
    Angenommen der Mieter "Beat Huber" existiert
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Und der Liegenschaftsverwalter im Filter «Mieter» mit der Tastatur "Beat Huber" wählt
    Dann zeigt «Dokumente» "Noch keine Dokumente", und der Fokus bleibt im Filter «Mieter»

  # #1181 (Helga H-1, Sven S-4): auch in «Dokumente» unterscheiden sich zwei Dokumente eines Mieters mit demselben Titel
  Szenario: In «Dokumente» tragen zwei Dokumente mit demselben Titel eine Nummer
    Angenommen "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Und "Anna Keller" hat das hochgeladene Dokument "Ausweiskopie"
    Wenn der Liegenschaftsverwalter alle Dokumente ansieht
    Dann heissen die Dokumente zu "Anna Keller" "Ausweiskopie (1 von 2)" und "Ausweiskopie (2 von 2)", auch auf ihren Schaltflächen

  # #1627: unter dem Titel stehen die ersten zwei Sätze; wie ein Brief als versendet markiert wird, steht unverändert
  # hinter «Mehr dazu», anfangs zugeklappt
  Szenario: Die Seite Dokumente zeigt zwei Sätze und den Rest hinter «Mehr dazu»
    Dann zeigt die Hilfe zu "Dokumente" ohne Aufklappen "Mahnungen, Nebenkostenabrechnungen und andere Schreiben an Mieter sowie Dokumente, die Sie zu Mietern hochgeladen haben."
    Und steht in der Hilfe zu "Dokumente" hinter «Mehr dazu» "Markieren Sie einen Brief am Tag, an dem Sie ihn zur Post bringen, als versendet"
    Und steht in der Hilfe zu "Dokumente" hinter «Mehr dazu» "Drucken Sie den Brief danach aus und schicken Sie ihn am selben Tag."
