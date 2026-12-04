# language: de
@wip
Funktionalität: Benutzer und Rollen
  Als Administrator von Dwello
  möchte ich weiteren Personen mit einer Rolle Zugang geben und ihn wieder entziehen,
  damit mehrere Personen die Liegenschaften verwalten, aber nur Administratoren Zugang und Einstellungen von Dwello ändern

  # #1527: der angemeldete Liegenschaftsverwalter ist Administrator (seine Adresse steht in ALLOWED_EMAILS).
  # Ein hinzugefügter Benutzer meldet sich mit Google oder Microsoft unter seiner Adresse an, oder mit dem
  # Passwort, das er über den Einladungslink festlegt.

  Szenario: Benutzer öffnen
    Angenommen der Liegenschaftsverwalter ist auf den Einstellungen
    Wenn der Liegenschaftsverwalter die Benutzer öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Benutzer"

  Szenario: Benutzer hinzufügen
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter einen Benutzer mit der Rolle "Verwalter" hinzufügt
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Zustand "aktiv"
    Und zeigen die Benutzer den Einladungslink für den Benutzer

  Szenario: Ein hinzugefügter Benutzer legt sein Passwort fest und arbeitet mit Dwello
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und ein Besucher hat den Einladungslink des Benutzers geöffnet
    Wenn der Besucher ein Passwort festlegt und sich damit anmeldet
    Dann ist der Besucher auf der Seite "Übersicht"

  Szenario: Rolle eines Benutzers ändern
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter dem Benutzer die Rolle "Administrator" gibt
    Dann führen die Benutzer den Benutzer mit der Rolle "Administrator" und dem Zustand "aktiv"

  Szenario: Benutzer deaktivieren
    Angenommen der Liegenschaftsverwalter hat einen Benutzer mit der Rolle "Verwalter" hinzugefügt
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer deaktiviert
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Zustand "deaktiviert"

  Szenario: Benutzer wieder aktivieren
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter"
    Und der Liegenschaftsverwalter ist auf der Seite "Benutzer"
    Wenn der Liegenschaftsverwalter den Benutzer wieder aktiviert
    Dann führen die Benutzer den Benutzer mit der Rolle "Verwalter" und dem Zustand "aktiv"

  Szenario: Ein deaktivierter Benutzer kann nicht mehr weiterarbeiten
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Und der Benutzer wurde inzwischen deaktiviert
    Wenn der Besucher die Übersicht öffnet
    Dann ist der Besucher auf der Seite "Anmelden"
    Und sieht der Besucher den Hinweis "Ihr Zugang zu Dwello ist deaktiviert. Wenden Sie sich an einen Administrator von Dwello."

  Szenario: Ein deaktivierter Benutzer kann sich nicht anmelden
    Angenommen der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle "Verwalter", der ein Passwort hat
    Und ein Besucher hat die Anmeldeseite geöffnet
    Wenn der Besucher sich mit der E-Mail-Adresse und dem Passwort des Benutzers anmeldet
    Dann ist der Besucher auf der Seite "Anmelden"
    Und sieht der Besucher den Hinweis "Ihr Zugang zu Dwello ist deaktiviert. Wenden Sie sich an einen Administrator von Dwello."

  # Die Einrichtung hat ihr Konto, das Administrator ist; das Szenario deaktiviert es, damit der Liegenschaftsverwalter
  # der einzige aktive Administrator ist. Die Szenarien der frischen Installation laufen nacheinander.
  @frische-installation
  Szenario: Der letzte Administrator bleibt Administrator
    Angenommen der Liegenschaftsverwalter ist der einzige aktive Administrator
    Wenn der Liegenschaftsverwalter die Seite "Benutzer" öffnet
    Dann kann der Liegenschaftsverwalter sich selbst weder deaktivieren noch eine andere Rolle geben
    Und lesen die Benutzer beim Liegenschaftsverwalter "Sie sind der einzige aktive Administrator. Geben Sie zuerst einem anderen Benutzer die Rolle «Administrator»."

  Szenario: Ein Verwalter sieht in den Einstellungen nur, was zur täglichen Arbeit gehört
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Einstellungen öffnet
    Dann führen die Einstellungen den Eintrag "Kategorien"
    Und führen die Einstellungen keinen Eintrag "Benutzer", "Absender und Konto", "KI", "Zugangsschlüssel", "Protokoll" und "Export aller Daten"

  Szenariogrundriss: Ein Verwalter kann die Seiten des Administrators nicht öffnen
    Angenommen ein Besucher ist als Benutzer mit der Rolle "Verwalter" angemeldet
    Wenn der Besucher die Seite "<Seite>" aufruft
    Dann sieht der Besucher den Hinweis "Diese Seite können nur Administratoren öffnen. Wenden Sie sich an einen Administrator von Dwello."

    Beispiele:
      | Seite                 |
      | /config/users         |
      | /config/sender        |
      | /config/ki            |
      | /config/access-keys   |
      | /config/audit-log     |
      | /config/backup        |
