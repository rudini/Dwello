# language: de
Funktionalität: Zugangsschlüssel für KI-Programme
  Als Liegenschaftsverwalter
  möchte ich einem KI-Programm meiner Wahl Lesezugriff auf meine Daten geben
  damit es mir Fragen zu meinen Liegenschaften beantworten kann

  # #817: ein Schlüssel gilt bis zum Kalendertag 90 Tage nach dem Erstellen. Dass ein abgelaufener Schlüssel abgelehnt
  # wird und mit dem Zeitpunkt des Ablaufs ins Protokoll kommt, auch ohne Abruf (Fachprüfung 817-1 V-1), prüft
  # access-key.pg.test.ts, denn ein Szenario kann keinen Schlüssel 90 Tage altern lassen.
  Szenario: Zugangsschlüssel öffnen
    Angenommen der Liegenschaftsverwalter ist auf den Einstellungen
    Wenn der Liegenschaftsverwalter die Zugangsschlüssel für KI-Programme öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Zugangsschlüssel für KI-Programme"

  Szenario: Zugangsschlüssel erstellen und nur einmal sehen
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Wenn der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Dann zeigt Dwello den neuen Zugangsschlüssel mit dem Hinweis "Kopieren Sie den Schlüssel jetzt. Dwello zeigt ihn nur dieses eine Mal."
    Und warnt Dwello beim neuen Zugangsschlüssel "Wer den Schlüssel hat, kann Ihre Daten lesen. Tragen Sie ihn in den Einstellungen des KI-Programms ein, nicht in eine Nachricht an das Programm oder an andere. Ist er in falsche Hände geraten, widerrufen Sie ihn."
    Wenn der Liegenschaftsverwalter den neuen Zugangsschlüssel schliesst
    Dann zeigt Dwello den neuen Zugangsschlüssel nicht mehr
    Und nennt die Liste der Zugangsschlüssel "Claude Desktop Büro", erstellt heute, noch nie benutzt, läuft in 90 Tagen ab
    Wenn der Liegenschaftsverwalter im Protokoll nachsieht
    Dann nennt das Protokoll mit heutigem Datum "Zugangsschlüssel «Claude Desktop Büro» erstellt"

  # Personas Helga und Marco 817 P-1, Code-Review 817-3 C-13: ein langer Schlüssel wird nicht von Hand markiert; was in der
  # Zwischenablage steht, prüft access-keys-page.dom.test.ts
  Szenario: Den neuen Zugangsschlüssel und die Adresse kopieren
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Und der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Wenn der Liegenschaftsverwalter den neuen Zugangsschlüssel kopiert
    Dann bestätigt Dwello das Kopieren mit "Der Schlüssel ist kopiert."
    Wenn der Liegenschaftsverwalter die Adresse für das KI-Programm beim neuen Zugangsschlüssel kopiert
    Dann bestätigt Dwello das Kopieren mit "Die Adresse ist kopiert."

  # Code-Review 817-1 C-2: die Ablehnung des Backends steht im Dialog
  Szenario: Zugangsschlüssel ohne Namen
    Angenommen der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Wenn der Liegenschaftsverwalter einen Zugangsschlüssel ohne Namen erstellen will
    Dann sagt der Dialog zum Erstellen "Geben Sie dem Zugangsschlüssel einen Namen."

  Szenario: Ein KI-Programm liest die Gebäude
    Angenommen das Gebäude "Lindenhof" in "Bern" existiert
    Und der Liegenschaftsverwalter hat den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Wenn ein KI-Programm mit dem Zugangsschlüssel "Claude Desktop Büro" die Gebäude abfragt
    Dann erhält das KI-Programm das Gebäude "Lindenhof"
    Und nennt die Liste der Zugangsschlüssel "Claude Desktop Büro" heute zuletzt benutzt
    Wenn der Liegenschaftsverwalter im Protokoll nachsieht
    Dann nennt das Protokoll mit heutigem Datum "KI-Programm mit Zugangsschlüssel «Claude Desktop Büro»: Gebäude abgefragt"

  Szenario: Zugangsschlüssel widerrufen
    Angenommen der Liegenschaftsverwalter hat den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Wenn der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" widerrufen will
    Dann warnt Dwello vor dem Widerrufen "Ein KI-Programm mit dem Zugangsschlüssel «Claude Desktop Büro» erhält danach keine Daten mehr. Das lässt sich nicht rückgängig machen."
    Wenn der Liegenschaftsverwalter das Widerrufen bestätigt
    Dann bestätigt Dwello das Widerrufen mit "Zugangsschlüssel «Claude Desktop Büro» widerrufen"
    Und nennt die Liste der Zugangsschlüssel "Claude Desktop Büro" nicht mehr
    Und erhält ein KI-Programm mit dem Zugangsschlüssel "Claude Desktop Büro" keine Daten mehr
    Wenn der Liegenschaftsverwalter im Protokoll nachsieht
    Dann nennt das Protokoll mit heutigem Datum "Zugangsschlüssel «Claude Desktop Büro» widerrufen"

  # #1081 (#658, U-20, U-21, U-24): auf dem Telefon, bei 1024 Pixeln und mit 150 % Zoom verdeckte die Meldung, was den Fokus hat
  Szenariogrundriss: Die Erfolgsmeldung verdeckt nicht, was den Fokus hat
    Angenommen das Browserfenster ist <Breite> auf <Höhe> Pixel gross
    Und der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Und der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Und beim neuen Zugangsschlüssel steht das Kopieren der Adresse am unteren Rand des Fensters
    Wenn der Liegenschaftsverwalter die Adresse für das KI-Programm beim neuen Zugangsschlüssel kopiert
    Dann bestätigt Dwello das Kopieren mit "Die Adresse ist kopiert."
    Und verdeckt die Erfolgsmeldung nicht, was den Fokus hat

    Beispiele:
      | Breite | Höhe |
      | 390    | 844  |
      | 1024   | 768  |
      | 960    | 600  |

  # #1096: die Seite bewegt sich für eine Meldung nie, weder wenn sie erscheint noch wenn sie geht
  Szenariogrundriss: Die Erfolgsmeldung bewegt die Seite nicht
    Angenommen das Browserfenster ist <Breite> auf <Höhe> Pixel gross
    Und der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Und der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Und beim neuen Zugangsschlüssel steht das Kopieren der Adresse am unteren Rand des Fensters
    Wenn der Liegenschaftsverwalter die Adresse für das KI-Programm beim neuen Zugangsschlüssel kopiert
    Dann verdeckt die Erfolgsmeldung nicht, was den Fokus hat
    Und bleibt die Seite an ihrer Stelle, bis die Erfolgsmeldung wieder geht

    Beispiele:
      | Breite | Höhe |
      | 390    | 844  |
      | 1024   | 768  |
      | 960    | 600  |

  # #1113 (Helga P-2 in #1096): die Meldung lag über «Schliessen» neben dem gerade benutzten Knopf
  Szenariogrundriss: Die Erfolgsmeldung verdeckt nichts, was zum neuen Zugangsschlüssel gehört
    Angenommen das Browserfenster ist <Breite> auf <Höhe> Pixel gross
    Und der Liegenschaftsverwalter ist auf der Seite "Zugangsschlüssel für KI-Programme"
    Und der Liegenschaftsverwalter den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Und beim neuen Zugangsschlüssel steht das Kopieren der Adresse am unteren Rand des Fensters
    Wenn der Liegenschaftsverwalter die Adresse für das KI-Programm beim neuen Zugangsschlüssel kopiert
    Dann verdeckt die Erfolgsmeldung nichts, was zum neuen Zugangsschlüssel gehört

    Beispiele:
      | Breite | Höhe |
      | 390    | 844  |
      | 960    | 600  |
      | 720    | 450  |

  # #1685: ein Schlüssel endet, sobald der Administrator, der ihn erstellt hat, kein aktiver Administrator mehr ist;
  # das Protokoll hält es wie ein Widerrufen fest
  @wip
  Szenario: Die Zugangsschlüssel eines deaktivierten Administrators enden
    Angenommen ein weiterer Administrator hat den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Und der weitere Administrator wurde inzwischen deaktiviert
    Dann erhält ein KI-Programm mit dem Zugangsschlüssel "Claude Desktop Büro" keine Daten mehr
    Wenn der Liegenschaftsverwalter im Protokoll nachsieht
    Dann nennt das Protokoll mit heutigem Datum "Zugangsschlüssel «Claude Desktop Büro» widerrufen"

  @wip
  Szenario: Ein Zugangsschlüssel gilt weiter, wenn ein anderer Administrator deaktiviert wird
    Angenommen das Gebäude "Lindenhof" in "Bern" existiert
    Und der Liegenschaftsverwalter hat den Zugangsschlüssel "Claude Desktop Büro" erstellt
    Und ein weiterer Administrator wurde inzwischen deaktiviert
    Wenn ein KI-Programm mit dem Zugangsschlüssel "Claude Desktop Büro" die Gebäude abfragt
    Dann erhält das KI-Programm das Gebäude "Lindenhof"
