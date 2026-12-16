# language: de
Funktionalität: Benutzer und Rollen
  Als Administrator von Dwello
  möchte ich weiteren Personen mit einer Rolle Zugang geben und ihn wieder entziehen,
  damit mehrere Personen die Liegenschaften verwalten, aber nur Administratoren Zugang und Einstellungen von Dwello ändern

  # #1527: der angemeldete Liegenschaftsverwalter ist Administrator (seine Adresse steht in ALLOWED_EMAILS).
  # Ein hinzugefügter Benutzer meldet sich mit dem Passwort an, das er über den Einladungslink festlegt, oder über
  # Google, wenn der Betreiber seine Adresse in ALLOWED_EMAILS zugelassen hat; nicht hinzugefügt lehnt Dwello ihn ab (#1688).

  Szenario: Benutzer öffnen
    Angenommen der Liegenschaftsverwalter ist auf den Einstellungen
    Wenn der Liegenschaftsverwalter die Benutzer öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Benutzer"

  # #1688: Persona Helga fand sich in der Liste nicht; die Kopfzeile zeigt den Namen, die Liste nur Adressen
  Szenario: Die Benutzer zeigen dem Liegenschaftsverwalter, welche Zeile seine ist
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Dann kennzeichnen die Benutzer die Zeile des Liegenschaftsverwalters mit "Das sind Sie"

  # #1688: der erste Satz gilt immer; der Teil über Google nur, wo Dwello die Anmeldung mit Google anbietet, wie hier
  # (ohne Google: users-page.dom.test.ts)
  Szenario: Die Hilfe zur E-Mail-Adresse erklärt die Anmeldung mit Google, weil Dwello sie anbietet
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Dann erklärt die Hilfe zur E-Mail-Adresse "Die Person meldet sich unter dieser Adresse mit dem Passwort an, das sie über den Einladungslink festlegt. Mit Google kann sie sich erst anmelden, wenn sie hier hinzugefügt ist. Ausserdem muss der Betreiber Ihrer Dwello-Installation ihre Adresse dafür zugelassen haben. Fehlt diese Zulassung, meldet sie sich mit dem Passwort an."

  Szenario: Benutzer hinzufügen
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter einen Benutzer mit der Rolle "Verwalter" hinzufügt
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Status "aktiv"
    Und zeigen die Benutzer den Einladungslink für den Benutzer

  # Personas Helga, Marco, Sven (#1527): der Link erscheint oben auf der Seite, weit weg vom Knopf
  Szenario: Nach dem Hinzufügen steht der Fokus auf dem Einladungslink, und für den nächsten ist «Verwalter» gewählt
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter einen Benutzer mit der Rolle "Administrator" hinzufügt
    Dann steht der Fokus auf dem Einladungslink für den Benutzer
    Und ist für den nächsten Benutzer die Rolle "Verwalter" gewählt

  Szenario: Ein hinzugefügter Benutzer legt sein Passwort fest und arbeitet mit Dwello
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und ein Besucher hat den Einladungslink des Benutzers geöffnet
    Wenn der Besucher ein Passwort festlegt
    Dann ist der Besucher auf der Seite "Übersicht"

  Szenario: Ein Einladungslink gilt nur einmal
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Benutzer hat über den Einladungslink sein Passwort festgelegt
    Wenn ein Besucher den Einladungslink des Benutzers öffnet
    Dann sieht der Besucher beim Einladungslink den Hinweis "Dieser Link gilt nicht mehr. Bitten Sie die Person, die Ihnen den Link gegeben hat, oder eine andere Person, die Dwello verwaltet, um einen neuen."

  # #1685: ein Einladungslink endet, sobald der Administrator, der ihn erstellt hat, kein aktiver Administrator mehr ist
  Szenariogrundriss: Die Einladungslinks eines Administrators gelten nicht mehr, wenn er <Änderung> wird
    Angenommen ein weiterer Administrator hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der weitere Administrator wurde inzwischen <Änderung>
    Wenn ein Besucher den Einladungslink des Benutzers öffnet
    Dann sieht der Besucher beim Einladungslink den Hinweis "Dieser Link gilt nicht mehr. Bitten Sie die Person, die Ihnen den Link gegeben hat, oder eine andere Person, die Dwello verwaltet, um einen neuen."

    Beispiele:
      | Änderung      |
      | deaktiviert   |
      | zum Verwalter |

  Szenario: Ein Einladungslink gilt weiter, wenn ein anderer Administrator deaktiviert wird
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und ein weiterer Administrator wurde inzwischen deaktiviert
    Und ein Besucher hat den Einladungslink des Benutzers geöffnet
    Wenn der Besucher ein Passwort festlegt
    Dann ist der Besucher auf der Seite "Übersicht"

  Szenario: Von einem nicht mehr gültigen Einladungslink zur Anmeldung
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Benutzer hat über den Einladungslink sein Passwort festgelegt
    Und ein Besucher hat den Einladungslink des Benutzers geöffnet
    Wenn der Besucher beim Einladungslink die Anmeldung wählt
    Dann ist der Besucher auf der Seite "Anmelden"

  # Auch für ein vergessenes Passwort: der neue Link ersetzt den früheren
  Szenario: Neuen Einladungslink erstellen
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter für den Benutzer einen neuen Einladungslink erstellt
    Dann zeigen die Benutzer den Einladungslink für den Benutzer
    Und gilt der frühere Einladungslink des Benutzers nicht mehr

  Szenario: Der neue Einladungslink erhält den Fokus
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter für den Benutzer einen neuen Einladungslink erstellt
    Dann steht der Fokus auf dem Einladungslink für den Benutzer

  # #1529: Hinzufügen, Ändern, Deaktivieren, wieder Aktivieren und Entfernen eines Benutzers sind eigene Einträge im
  # Protokoll; die übrigen prüft audit-log-users.pg.test.ts
  Szenario: Hinzufügen und Deaktivieren eines Benutzers stehen im Protokoll
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Benutzer wurde inzwischen deaktiviert
    Und der Liegenschaftsverwalter ist auf den Einstellungen
    Wenn der Liegenschaftsverwalter das Protokoll öffnet
    Dann nennt das Protokoll mit heutigem Datum "Benutzer «E-Mail Benutzer» mit der Rolle «Verwalter» hinzugefügt"
    Und nennt das Protokoll mit heutigem Datum "Benutzer «E-Mail Benutzer» deaktiviert"

  Szenario: Rolle eines Benutzers ändern
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter dem Benutzer die Rolle "Administrator" gibt
    Dann führen die Benutzer den Benutzer mit der Rolle "Administrator" und dem Status "aktiv"

  # Persona Sven (#1527): danach stand der Fokus oben auf der Seite und die Auswahl auf der früheren Rolle
  Szenario: Nach dem Ändern der Rolle bleibt der Fokus beim Benutzer und die Auswahl zeigt die neue Rolle
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter dem Benutzer die Rolle "Administrator" gibt
    Dann steht der Fokus beim Benutzer auf «Rolle ändern»
    Und zeigt die Auswahl der Rolle beim Benutzer "Administrator"

  # ein eigener Administrator: der Liegenschaftsverwalter der übrigen Szenarien bleibt Administrator
  Szenario: Sich selbst die Rolle Verwalter geben verlangt eine Bestätigung mit der Folge
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Administrator" angemeldet
    Wenn der Besucher sich selbst auf der Seite "Benutzer" die Rolle "Verwalter" geben will
    Dann fragt Dwello den Besucher "Geben Sie sich die Rolle «Verwalter», können Sie Benutzer und die Einstellungen der Administratoren nicht mehr öffnen. Zurückgeben kann Ihnen die Rolle nur ein anderer Administrator."

  # #1685 (Fachreview 1685 V-1): seine Einladungslinks und Zugangsschlüssel enden mit, und das lässt sich nicht zurücknehmen
  Szenario: Einen anderen Administrator deaktivieren verlangt eine Bestätigung mit der Folge
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Administrator" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer deaktiviert
    Dann fragt Dwello den Liegenschaftsverwalter "Einladungslinks und Zugangsschlüssel für KI-Programme, die <Adresse des Benutzers> erstellt hat, gelten danach nicht mehr. Das lässt sich nicht rückgängig machen, auch wenn <Adresse des Benutzers> später wieder Administrator ist. Braucht jemand noch einen davon, erstellen Sie einen neuen."

  Szenario: Benutzer deaktivieren
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer deaktiviert
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Status "deaktiviert"

  # Fachreview 1527-2 V-17: ein Link für einen deaktivierten Benutzer scheitert beim Öffnen
  Szenario: Für einen deaktivierten Benutzer gibt es keinen neuen Einladungslink
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter"
    Wenn der Liegenschaftsverwalter die Seite "/config/users" öffnet
    Dann bieten die Benutzer beim Benutzer «Benutzer entfernen» an, aber keinen neuen Einladungslink

  Szenario: Benutzer wieder aktivieren
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter"
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer wieder aktiviert
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Status "aktiv"

  # #1533: nur ein deaktivierter Benutzer lässt sich entfernen, mit seinem Konto mit Passwort
  Szenario: Einen deaktivierten Benutzer entfernen
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter"
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer entfernen will
    Dann fragt Dwello den Liegenschaftsverwalter "<Adresse des Benutzers> wird aus der Liste der Benutzer entfernt, das Konto mit Passwort dieser Adresse gelöscht. Das lässt sich nicht rückgängig machen. Soll die Person Dwello später wieder nutzen, fügen Sie sie neu hinzu."
    Wenn der Liegenschaftsverwalter das Entfernen des Benutzers bestätigt
    Dann führen die Benutzer den Benutzer nicht mehr

  Szenario: Ein deaktivierter Benutzer kann nicht mehr weiterarbeiten
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Und der Benutzer wurde inzwischen deaktiviert
    Wenn der Besucher die Übersicht öffnet
    Dann ist der Besucher auf der Seite "Anmelden"
    Und sieht der Besucher den Hinweis "Ihr Zugang zu Dwello ist deaktiviert. Wenden Sie sich an die Person, die Ihnen den Zugang gegeben hat."

  # Eine Sitzung, die vor dem Deaktivieren begann, gilt auch nach dem wieder Aktivieren nicht mehr: er meldet sich neu an
  Szenario: Nach dem wieder Aktivieren meldet sich ein Benutzer neu an
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Und der Benutzer wurde inzwischen deaktiviert und wieder aktiviert
    Wenn der Besucher die Übersicht öffnet
    Dann ist der Besucher auf der Seite "Anmelden"

  Szenario: Ein deaktivierter Benutzer kann sich nicht anmelden
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter", der ein Passwort hat
    Und ein Besucher hat die Anmeldeseite geöffnet
    Wenn der Besucher sich mit der E-Mail-Adresse und dem Passwort des Benutzers anmeldet
    Dann ist der Besucher auf der Seite "Anmelden"
    Und sieht der Besucher den Hinweis "Ihr Zugang zu Dwello ist deaktiviert. Wenden Sie sich an die Person, die Ihnen den Zugang gegeben hat."

  # Die Einrichtung hat ihr Konto, das Administrator ist; das Szenario deaktiviert es, damit der Liegenschaftsverwalter
  # der einzige aktive Administrator ist. Die Szenarien der frischen Installation laufen nacheinander.
  @frische-installation
  Szenario: Der letzte Administrator bleibt Administrator
    Angenommen der Liegenschaftsverwalter ist der einzige aktive Administrator
    Wenn der Liegenschaftsverwalter die Seite "/config/users" öffnet
    Dann kann der Liegenschaftsverwalter sich selbst weder deaktivieren noch eine andere Rolle geben
    Und lesen die Benutzer beim Liegenschaftsverwalter "Sie sind der einzige aktive Administrator. Geben Sie zuerst einem anderen aktiven Benutzer die Rolle «Administrator»."

  Szenario: Ein Verwalter sieht in den Einstellungen nur, was zur täglichen Arbeit gehört
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Einstellungen öffnet
    Dann führen die Einstellungen den Eintrag "Kategorien"
    Und führen die Einstellungen keinen der Einträge "Benutzer", "Absender und Konto", "KI", "Zugangsschlüssel für KI-Programme", "Neuer Wiederherstellungscode", "Updates", "Protokoll" und "Alle Daten exportieren"

  # Personas Anna, Dr. Weber (#1527): die übrigen Einstellungen fehlen ohne Erklärung
  Szenario: Ein Verwalter erfährt in den Einstellungen, wer die übrigen Einstellungen ändert
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Einstellungen öffnet
    Dann erklären die Einstellungen dem Besucher "Weitere Einstellungen öffnet nur ein Administrator: «Absender und Konto», «Benutzer», «KI», «Neuer Wiederherstellungscode», «Zugangsschlüssel für KI-Programme», «Protokoll», «Updates» und «Alle Daten exportieren». Brauchen Sie dort etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat."

  # «Sicherung einrichten» (/backup) führt einen Verwalter zur Übersicht; das Backend verweigert ihm den Code
  Szenariogrundriss: Ein Verwalter kann die Seiten der Administratoren nicht öffnen
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Seite "<Seite>" aufruft
    Dann sieht der Besucher auf der Fehlerseite "Diese Seite können nur Benutzer mit der Rolle «Administrator» öffnen. Brauchen Sie hier etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat."

    Beispiele:
      | Seite                 |
      | /config/users         |
      | /config/sender        |
      | /config/ki            |
      | /config/access-keys   |
      | /config/audit-log     |
      | /config/backup        |

  # Exporte sind den Administratoren vorbehalten (#1515); «Alle Daten exportieren» prüft die Liste der Einstellungen
  Szenario: Ein Verwalter exportiert keine Daten eines Mieters
    Angenommen der Mieter "Anna Muster" existiert
    Und ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Detailseite von "Anna Muster" öffnet
    Dann zeigt die Detailseite dem Besucher den Mieter "Anna Muster"
    Und bietet die Detailseite des Mieters dem Besucher nicht "Daten exportieren" an

  # #1528: ein Betrachter sieht alle Daten und lädt PDF herunter, ändert aber nichts
  Szenario: Einem Benutzer die Rolle Betrachter geben
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter dem Benutzer die Rolle "Betrachter" gibt
    Dann führen die Benutzer den Benutzer mit der Rolle "Betrachter" und dem Status "aktiv"

  Szenario: Ein Betrachter sieht ein Gebäude, kann es aber nicht ändern
    Angenommen das Gebäude "Erlenhof" in "Winterthur" existiert
    Und ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher die Detailseite des Gebäudes "Erlenhof" öffnet
    Dann zeigt die Detailseite dem Besucher das Gebäude "Erlenhof"
    Und bietet die Detailseite des Gebäudes dem Besucher nur "Rechnungen ansehen" an

  # Das Backend lehnt die Änderung selbst ab, nicht nur die Oberfläche
  Szenario: Dwello lehnt die Änderung eines Betrachters auch über die Schnittstelle ab
    Angenommen das Gebäude "Erlenhof" in "Winterthur" existiert
    Und ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher Dwello die Umbenennung des Gebäudes "Erlenhof" direkt schickt, ohne eine Seite zu benutzen
    Dann lehnt Dwello die Änderung ab, weil der Besucher die Rolle «Betrachter» hat
    Und heisst das Gebäude "Erlenhof" weiterhin so

  # Fachreview 1528-1 V-2: das PDF bleibt, auch wenn alle Knöpfe zum Ändern fehlen
  Szenario: Ein Betrachter lädt das PDF einer Abrechnung herunter
    Angenommen die Verwaltung hat die IBAN "CH93 0076 2011 6238 5295 7" hinterlegt
    Und das Gebäude "Lindenhof" in "Winterthur" existiert
    Und im Gebäude "Lindenhof" gibt es die leere Wohnung "1.01"
    Und der Mieter "Eva Frei" existiert
    Und "Eva Frei" mietet die Wohnung "1.01" seit "2024-01-01" für "950" Franken
    Und im Gebäude "Lindenhof" gibt es eine Rechnung der Kategorie "Hauswart" über "3000" Franken vom "2025-12-31"
    Und für "Eva Frei" im Gebäude "Lindenhof" gibt es die Nebenkostenabrechnung 2025
    Und ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher auf der Detailseite der Abrechnung 2025 von "Eva Frei" das PDF herunterlädt
    Dann erhält der Besucher die Abrechnung als PDF

  Szenariogrundriss: Ein Betrachter kann die Seiten zum Erfassen und Ändern nicht öffnen
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher die Seite "<Seite>" aufruft
    Dann sieht der Besucher auf der Fehlerseite "Diese Seite dient dazu, Daten zu erfassen oder zu ändern; das können nur Benutzer mit der Rolle «Administrator» oder «Verwalter». Brauchen Sie hier etwas, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat."

    Beispiele:
      | Seite                         |
      | /buildings/new                |
      | /tenants/new                  |
      | /contracts/new                |
      | /invoices/new                 |
      | /statements/generate          |
      | /statements/payment-import    |
      | /config/categories/new        |

  Szenario: Ein Betrachter erfährt in den Einstellungen, was seine Rolle erlaubt
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher die Einstellungen öffnet
    Dann erklären die Einstellungen dem Besucher "Mit der Rolle «Betrachter» sehen Sie die Daten in Dwello und laden PDF herunter, ändern aber nichts. Brauchen Sie eine Änderung, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat."

  # Persona Anna 1528 P-1, P-2: where a visit starts, not only in the settings
  Szenario: Ein Betrachter erfährt auf der Übersicht, was seine Rolle erlaubt
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher die Übersicht öffnet
    Dann erklärt die Übersicht dem Besucher "Mit der Rolle «Betrachter» sehen Sie die Daten in Dwello und laden PDF herunter, ändern aber nichts. Brauchen Sie eine Änderung, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat."

  Szenario: Ein Betrachter exportiert keine Daten eines Mieters
    Angenommen der Mieter "Anna Muster" existiert
    Und ein Besucher ist als Benutzer mit der Rolle "Betrachter" angemeldet
    Wenn der Besucher die Detailseite von "Anna Muster" öffnet
    Dann zeigt die Detailseite dem Besucher den Mieter "Anna Muster"
    Und bietet die Detailseite des Mieters dem Besucher nicht "Daten exportieren" an

  # Fachreview 1528-1 V-3: die Bestätigung nennt die Folge der gewählten Rolle
  Szenario: Sich selbst die Rolle Betrachter geben verlangt eine Bestätigung mit der Folge
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Administrator" angemeldet
    Wenn der Besucher sich selbst auf der Seite "Benutzer" die Rolle "Betrachter" geben will
    Dann fragt Dwello den Besucher "Geben Sie sich die Rolle «Betrachter», können Sie keine Daten mehr ändern und weder Benutzer noch die Einstellungen der Administratoren öffnen. Zurückgeben kann Ihnen die Rolle nur ein anderer Administrator."
