# language: de
@legal
Funktionalität: Datenschutz
  Als Liegenschaftsverwalter
  möchte ich wissen, welche Daten Dwello speichert und an wen sie gehen
  damit ich meine Mieter korrekt über die Bearbeitung ihrer Daten informieren kann

  Grundlage:
    Angenommen der Liegenschaftsverwalter liest die Datenschutzerklärung

  Szenariogrundriss: Auskunft zur Datenbearbeitung
    Dann sieht der Liegenschaftsverwalter den Abschnitt "<Abschnitt>"

    Beispiele:
      | Abschnitt                   |
      | Verantwortlich              |
      | Welche Daten Dwello speichert |
      | Aufbewahrung                |
      | Anmeldung                   |
      | Weitergabe an Dritte        |
      | Cookies                     |
      | KI-Programme mit Zugangsschlüssel |

  Szenario: KI auf dem Server des Betreibers
    Dann erfährt der Liegenschaftsverwalter unter "Weitergabe an Dritte", dass Rechnungen und neue Kategorien für die KI den Server nicht verlassen

  Szenario: Ungespeicherte Angaben bleiben nur im Browser
    Dann erfährt der Liegenschaftsverwalter unter "Welche Daten Dwello speichert", dass ungespeicherte Angaben bis zum Speichern oder Erstellen, Verwerfen oder Abmelden nur in diesem Browser bleiben

  Szenario: Hochgeladene Dokumente der Mieter
    Dann erfährt der Liegenschaftsverwalter unter "Welche Daten Dwello speichert", dass Dwello die zu Mietern hochgeladenen Dokumente speichert

  Szenario: Anmeldungen im Protokoll des Servers
    Dann erfährt der Liegenschaftsverwalter unter "Anmeldung", dass jede Anmeldung und jede Verlängerung der Sitzung mit der E-Mail-Adresse protokolliert wird

  # #459 (#332): das Ende der Aufbewahrung; Wortlaut nach Fachprüfung 459-B R-3 (Product Owner 2026-10-22)
  Szenario: Ehemalige Mieter nach Ablauf der Aufbewahrung anonymisieren
    Dann nennt die Datenschutzerklärung unter "Aufbewahrung" "Ist ein Mieter ehemalig und sind seit dem Ende des Jahres, in dem das Letzte davon geschah (sein letzter Mietvertrag endete, die letzte Abrechnung oder Mahnung ging an ihn), 10 Jahre vergangen, können Sie ihn anonymisieren: Dwello entfernt dann Name, Kontaktdaten und Dokumente; die Beträge der Abrechnungen bleiben."

  # Protokoll unter den Einstellungen (#357, Fachprüfung R-1, R-2): Zweck, Inhalt und Aufbewahrung, getrennt vom Protokoll des Servers;
  # #1529: jeder Eintrag nennt den Benutzer
  Szenario: Anmeldungen und Änderungen im Protokoll unter den Einstellungen
    Dann nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "jede Anmeldung mit dem gewählten Anbieter oder mit Passwort,"
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Damit Sie später nachvollziehen können, wer sich angemeldet und wer was geändert hat, hält Dwello im Protokoll"
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Jeder Eintrag nennt die E-Mail-Adresse des Benutzers, der sich angemeldet, etwas geändert oder die Daten exportiert hat; keinen Benutzer nennen nur das Ablaufen eines Zugangsschlüssels und die Abrufe eines KI-Programms. Dazu hält Dwello fest, wenn ein Benutzer hinzugefügt, in seiner Rolle geändert, deaktiviert, wieder aktiviert oder entfernt wird, mit seiner E-Mail-Adresse und Rolle. Die E-Mail-Adresse bleibt in allen Einträgen, auch wenn der Benutzer entfernt wird, bis Sie den Eintrag löschen."
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Das Protokoll sehen nur Administratoren."
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Die Einträge bleiben, auch wenn Sie die Rechnung löschen, bis Sie sie im Protokoll löschen."

  Szenario: Anmeldung nur über die eingerichteten Anbieter
    Dann nennt die Datenschutzerklärung unter "Anmeldung" "Google"
    Und nennt die Datenschutzerklärung unter "Anmeldung" nicht "Microsoft"

  # #576: mit einem Konto mit Passwort kennt Dwello das Passwort nur umgerechnet, und Fehlversuche kommen ins Protokoll
  Szenario: Anmeldung mit Passwort in der Datenschutzerklärung
    Angenommen ein Konto mit Passwort ist eingerichtet
    Wenn der Liegenschaftsverwalter die Datenschutzerklärung erneut liest
    Dann erfährt der Liegenschaftsverwalter unter "Anmeldung", dass Dwello das Passwort nur umgerechnet speichert, sodass es sich nicht zurückrechnen lässt
    Und erfährt der Liegenschaftsverwalter unter "Anmeldung", dass jeder Fehlversuch mit der eingetippten E-Mail-Adresse protokolliert wird

  Szenario: Dienste Dritter, die der Browser aufruft
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" nicht "CARTO"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" nicht "OpenPLZ"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "Google Maps"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" nicht "Google Fonts"

  Szenario: Alle Cookies, die Dwello setzt
    Dann nennt die Datenschutzerklärung unter "Cookies" "dwello_session"
    Und nennt die Datenschutzerklärung unter "Cookies" "dwello_xsrf"
    Und nennt die Datenschutzerklärung unter "Cookies" "dwello_oauth_state"
    Und nennt die Datenschutzerklärung unter "Cookies" "dwello_login"
    Und nennt die Datenschutzerklärung unter "Cookies" "PARAGLIDE_LOCALE"

  Szenario: Die Datenschutzerklärung spricht wie Dwello von der KI
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "KI"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" nicht "Sprachmodell"

  # #458 (#330): Verantwortung geteilt, der Vermieter für die erfassten Daten, der Betreiber für Anmeldung, Protokoll und Cookies
  Szenario: Der Vermieter ist für die erfassten Daten verantwortlich
    Dann nennt die Datenschutzerklärung unter "Verantwortlich" "Für die Daten, die in Dwello erfasst werden, auch die der Mieter, ist der Vermieter verantwortlich, für den diese Dwello-Installation geführt wird"
    Und nennt die Datenschutzerklärung unter "Verantwortlich" "Dwello wird von Muster Hosting AG, Bahnhofstrasse 1, 8001 Zürich betrieben."
    Und nennt die Datenschutzerklärung unter "Verantwortlich" "betrieb@muster-hosting.ch"
    Und erklärt die Datenschutzerklärung unter "Verantwortlich", wer der Betreiber ist
    Und erfährt der Liegenschaftsverwalter unter "Verantwortlich", dass ein Anbieter die erfassten Daten nur in seinem Auftrag bearbeitet und der Betreiber für Anmeldung, Protokoll des Servers und Cookies verantwortlich ist

  Szenario: Auskunft über die eigenen Daten
    Dann erfährt der Liegenschaftsverwalter unter "Verantwortlich", dass seine Mieter und andere erfasste Personen bei ihm Auskunft über ihre Daten verlangen können

  # #458 (#346): Rechte über die Auskunft hinaus (Art. 28, 32, 49 DSG)
  Szenario: Weitere Rechte der Mieter
    Dann erfährt der Liegenschaftsverwalter unter "Verantwortlich", dass erfasste Personen bei ihm Berichtigung, Herausgabe und Löschung verlangen und eine Verletzung beim EDÖB anzeigen können

  # #458 (#333): OPERATOR_SERVER_COUNTRY in playwright.config.ts
  Szenario: Land des Servers
    Dann nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Die Daten liegen in der Datenbank des Betreibers dieser Dwello-Installation. Der Server steht in folgendem Land: Liechtenstein."

  Szenario: Wie lange Dwello Daten aufbewahrt
    Dann erfährt der Liegenschaftsverwalter unter "Aufbewahrung", dass Dwello nichts von selbst löscht und wer zur Buchführung verpflichtet ist, Geschäftsbücher und Buchungsbelege 10 Jahre aufbewahrt

  Szenario: Was Google bei der Anmeldung erfährt
    Dann nennt die Datenschutzerklärung unter "Anmeldung" "Google" in "USA" mit seiner Datenschutzerklärung "https://policies.google.com/privacy"
    Und erfährt der Liegenschaftsverwalter unter "Anmeldung", dass Google erfährt, wann und von welcher IP-Adresse diese Installation genutzt wird

  Szenario: Dwello übernimmt kein Profilbild
    Dann nennt die Datenschutzerklärung unter "Anmeldung" "E-Mail-Adresse"
    Und nennt die Datenschutzerklärung unter "Anmeldung" nicht "Profilbild"

  Szenario: Wozu das Protokoll des Servers dient
    Dann erfährt der Liegenschaftsverwalter unter "Anmeldung", dass nur der Betreiber das Protokoll des Servers zur Sicherheit und Fehlersuche liest und selbst bestimmt, wie lange es aufbewahrt wird

  # #458 (#333): MAIL_PROVIDER_NAME und MAIL_PROVIDER_COUNTRY in playwright.config.ts; ohne sie der Text von früher (DOM-Test)
  Szenario: E-Mails über den Mailserver eines Anbieters
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "werden über den Mailserver von Muster Mail AG (Liechtenstein) zugestellt. Dabei erhält Muster Mail AG Name und E-Mail-Adresse des Mieters"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" nicht "Resend"

  # #1176: mit einem eigenen Kontoinhaber (#1166) steht dessen Name und Adresse auf dem Zahlteil des PDF, das der
  # Mailserver erhält; mit einer IBAN tragen auch Zahlungserinnerung und Mahnung IBAN und Zahlungsreferenz (Fachreview
  # 1176-1 R-1, R-3, R-4)
  Szenario: Die Datenschutzerklärung nennt Kontoinhaber und IBAN der Mahnung beim Versand per E-Mail
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "der Saldo sowie IBAN und Zahlungsreferenz. Ist eine IBAN erfasst, enthalten auch Zahlungserinnerung und Mahnung IBAN und Zahlungsreferenz. Nennt die QR-Rechnung einen anderen Kontoinhaber als den Absender, enthält das PDF auch dessen Name und Adresse."

  # #671 (Fachreview 671-1): Zahlungserinnerung und Mahnung wie in docs/design/i18n-begriffe.md, nicht beide «rappel»/«reminder»
  Szenariogrundriss: Die Datenschutzerklärung nennt auf Französisch und Englisch Zahlungserinnerungen und Mahnungen
    Wenn der Liegenschaftsverwalter die Sprache "<Sprache>" wählt
    Dann nennt die Datenschutzerklärung unter "<Abschnitt>" "<Versand>"
    Und nennt die Datenschutzerklärung unter "<Abschnitt>" "<Inhalt>"

    Beispiele:
      | Sprache  | Abschnitt                | Versand                                                                                    | Inhalt                                                                   |
      | Français | Transmission à des tiers | Les décomptes des charges, les rappels de paiement et les rappels suivants envoyés par e-mail | pour un rappel de paiement ou un rappel suivant, l’adresse et le montant dû |
      | English  | Sharing with third parties  | Utility cost statements, payment reminders and further reminders sent by email          | for a payment reminder or further reminder, the address and the amount due |

  Szenario: Länder und Datenschutzerklärungen der Dienste, die der Browser aufruft
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "Google Maps" in "USA" mit seiner Datenschutzerklärung "https://policies.google.com/privacy"

  Szenario: Wie lange die Anmeldung gilt
    Dann erfährt der Liegenschaftsverwalter unter "Cookies", dass "dwello_session" und "dwello_xsrf" 7 Tage gelten

  Szenario: Cookies im Browser ablehnen
    Dann erfährt der Liegenschaftsverwalter unter "Cookies", dass er Cookies im Browser ablehnen kann, sich dann aber nicht anmelden kann

  # #458 (#347); #1528: Stand der Ergänzung zum Betrachter; #1529: Benutzer im Protokoll; #1517: ignorierte Gutschriften; #1685: der Administrator eines Links und Schlüssels; #1688: Benutzer bei der ersten Anmeldung mit Google
  Szenario: Stand der Datenschutzerklärung
    Dann nennt die Seite den Stand "16. Dezember 2026"

  # Gebäuderegister (#479): der Server von Dwello fragt geo.admin.ch, nicht der Browser
  Szenario: Die Adresssuche fragt das Gebäuderegister des Bundes
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "swisstopo" in "Schweiz" mit seiner Datenschutzerklärung "https://www.swisstopo.admin.ch/en/legal-framework"
    Und erfährt der Liegenschaftsverwalter unter "Weitergabe an Dritte", dass swisstopo den Suchbegriff und die IP-Adresse des Servers erhält, nicht die des Browsers

  # #577, Fachreview 577 R-2: fehlt das KI-Modell, lädt Dwello es selbst bei Ollama herunter
  Szenario: Der Download des KI-Modells bei Ollama
    # #580 (Fachreview 580 F-6, F-17): auch wenn der Liegenschaftsverwalter die lokale KI wählt oder das Modell erneut herunterlädt
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "lädt Dwello es bei Ollama (Ollama Inc., USA) herunter, rund 6 GB: beim Start, wenn Sie die lokale KI wählen, und wenn Sie es unter «Einstellungen» › «KI» erneut herunterladen."
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "Ollama erhält dabei die IP-Adresse des Servers und den Namen des Modells, keine Daten, die Sie in Dwello erfassen"

  # #817: Lesezugriff für ein KI-Programm mit einem Zugangsschlüssel; Wortlaut nach Fachprüfung 817-1 (R-1, R-2, R-5)
  Szenario: KI-Programme mit Zugangsschlüssel in der Datenschutzerklärung
    Dann nennt die Datenschutzerklärung unter "KI-Programme mit Zugangsschlüssel" "Dieses Programm bearbeitet die Daten nach seinen eigenen Regeln. Dwello hat darauf keinen Einfluss."
    Und nennt die Datenschutzerklärung unter "KI-Programme mit Zugangsschlüssel" "nennen Sie Ihren Mietern das Programm, seinen Anbieter und das Land, in dem er die Daten bearbeitet"
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "jeden Abruf eines KI-Programms mit der Art der abgefragten Daten (etwa «Mieter») und dem Namen des Zugangsschlüssels, ohne Inhalte"

  # #718, Fachreview 718b R-4: ohne Ordner für die Sicherung (wie in diesem Stack) sichert Dwello nichts
  Szenario: Ohne Sicherung nennt die Datenschutzerklärung keine
    Dann nennt die Datenschutzerklärung unter "Aufbewahrung" "löscht Dwello keine gespeicherten Daten von selbst"
    Und nennt die Datenschutzerklärung unter "Aufbewahrung" nicht "Sicherung"

  # #1453 (Fachreview update-1 R-1 bis R-3): die tägliche Suche nach neuen Versionen, das Update und «Was ist neu?» gehen
  # zu GitHub; der Stack läuft wie eine Installation aus den veröffentlichten Images
  Szenario: Die Suche nach neuen Versionen und das Update bei GitHub
    Dann nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "Einmal am Tag fragt der Server von Dwello bei GitHub (GitHub, Inc., USA) nach, welches die neueste Version von Dwello ist."
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "GitHub erhält dabei die IP-Adresse des Servers, keine Daten, die Sie in Dwello erfassen"
    Und nennt die Datenschutzerklärung unter "Weitergabe an Dritte" "GitHub" in "USA" mit seiner Datenschutzerklärung "https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
    Und nennt die Datenschutzerklärung unter "Cookies" "dwello_update_later"

  # #1517 (Fachprüfung 1517-1 R-1 und 1517-2 R-3, Product Owner 2026-12-09): was vom Bankauszug bleibt
  Szenario: Was vom hochgeladenen Bankauszug gespeichert bleibt
    Dann nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Es bleiben die Zahlungen, die Sie daraus übernehmen, mit der Referenz der Bank (fehlt sie, einem daraus berechneten Schlüssel)."
    Und nennt die Datenschutzerklärung unter "Welche Daten Dwello speichert" "Von Gutschriften, die Sie ignorieren, bleiben die Referenz der Bank (fehlt sie, ein daraus berechneter Schlüssel), der Buchungstag und der Betrag, damit Dwello sie beim nächsten Hochladen nicht wieder nennt."
