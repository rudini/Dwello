# language: de
@contracts
Funktionalität: Mietvertragsdetail
  Als Liegenschaftsverwalter
  möchte ich einen Mietvertrag mit Mieter, Wohnung und Mietzins sehen
  damit ich Auskunft geben und den Vertrag verwalten kann

  Grundlage:
    Angenommen das Gebäude "Ahornhof" in "Winterthur" existiert
    Und im Gebäude "Ahornhof" gibt es die leere Wohnung "2.01"
    Und der Mieter "Anna Keller" existiert
    Und "Anna Keller" mietet die Wohnung "2.01" seit "2024-04-01" für "950" Franken

  Szenario: Mietvertrag anzeigen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann sieht der Liegenschaftsverwalter die Wohnung "2.01" im Mietvertrag
    Und zeigt der Mietvertrag das Monatlich total "CHF 950.00"

  Szenario: Mietvertrag beenden
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beendet
    Dann endet der Mietvertrag heute

  # #653: ein Dialog mit Feldern beginnt im ersten Feld, so folgt die Bestätigung erst nach den Feldern
  Szenario: Der Dialog zum Beenden beginnt beim Vertragsende
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beenden will
    Dann steht der Fokus bei "Vertragsende" des Dialogs

  # #511 (Persona Dr. Weber 461, P-3, P-4): das Vertragsende ist nicht immer der Kündigungstermin; kündigt der
  # Vermieter, braucht es das amtliche Formular (Art. 266l bis 266o OR)
  Szenario: Der Dialog zum Beenden erklärt Vertragsende und Kündigung durch den Vermieter
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beenden will
    Dann erklärt der Dialog beim Vertragsende "in der Regel der Kündigungstermin oder der mit dem Mieter vereinbarte Tag"
    Und erklärt der Dialog beim Eingang der Kündigung "Kündigen Sie selbst, braucht es das amtliche Formular"

  # Der Mieter kündigt auf einen späteren Termin: der Vertrag läuft bis dahin weiter
  Szenario: Mietvertrag auf ein künftiges Datum beenden
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-12-31" beendet
    Dann zeigt der Mietvertrag "Unbefristet, gekündigt auf den 31.12.2099"
    Und hat der Mietvertrag den Status "Laufend"

  # Die Kündigung wird oft erst nach dem Auszug erfasst
  Szenario: Mietvertrag auf ein vergangenes Datum beenden
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beendet und die Folge bestätigt
    Dann zeigt der Mietvertrag "Unbefristet, gekündigt auf den 31.03.2025"
    Und hat der Mietvertrag den Status "Beendet"
    # A-6 (#115): ein gekündigter Mietvertrag läuft nicht stillschweigend weiter
    Und fragt der Mietvertrag nicht, ob der Mieter noch in der Wohnung wohnt

  Szenario: Vergangenes Vertragsende ohne Bestätigung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beenden will
    Dann meldet der Dialog "Bitte bestätigen Sie, dass der Mietvertrag am 31.03.2025 endete, oder korrigieren Sie das Vertragsende."
    Und ist der Mietvertrag unbefristet

  # Bei 150 % Zoom ist das Fenster nur 600 Pixel hoch
  Szenario: Dialog im kleinen Fenster
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und das Browserfenster ist 960 auf 600 Pixel gross
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beenden will
    Dann kann der Liegenschaftsverwalter den Mietvertrag im Dialog beenden

  # Die Abrechnung 2025 enthält schon Mietstage bis Ende Jahr
  Szenario: Vertragsende vor dem Ende einer Abrechnung
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beendet und die Folge bestätigt
    Dann meldet der Dialog "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."
    Und ist der Mietvertrag unbefristet

  Szenario: Künftiger Mietvertrag
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "2.02" seit "2099-11-01" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Dann hat der Mietvertrag den Status "Künftig"

  # A-7 (#116): ein begonnener Mietvertrag wird nur gelöscht, wenn der Liegenschaftsverwalter den Irrtum bestätigt
  Szenario: Laufender Mietvertrag wird nur mit Bestätigung gelöscht
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will, ohne den Irrtum zu bestätigen
    Dann meldet der Dialog "Bitte bestätigen Sie, dass dieser Mietvertrag irrtümlich erfasst wurde, oder brechen Sie ab."
    Und ist der Mietvertrag unbefristet

  # #654: die Meldung gehört zur Wahl, die abgeschickt wurde; wer den Irrtum danach bestätigt, sieht sie nicht mehr
  Szenario: Die Meldung verschwindet, sobald der Irrtum bestätigt ist
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will, ohne den Irrtum zu bestätigen
    Und der Liegenschaftsverwalter den Irrtum danach bestätigt
    Dann meldet der Dialog keinen Fehler mehr

  Szenario: Irrtümlich erfassten Mietvertrag löschen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "2.02" seit "2024-04-01" für "950" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag löscht und bestätigt, dass er irrtümlich erfasst wurde
    Dann ist der Liegenschaftsverwalter auf der Mietvertragsliste
    Und der Mietvertrag von "Bruno Meier" ist nicht mehr auffindbar

  # Die Abrechnung braucht seine Mietstage: er bleibt
  # #1258: die drei Absagen beim Löschen sind gleich gebaut: Titel, Grund, was zu tun ist
  Szenario: Mietvertrag mit Abrechnung kann nicht gelöscht werden
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will
    Dann heisst der Dialog "Mietvertrag von Anna Keller kann nicht gelöscht werden"
    Und nennt der Dialog "Die Nebenkostenabrechnung unten rechnet die Mietstage dieses Mietvertrags ab, also die Tage, an denen er in der Abrechnungsperiode lief."
    Und nennt der Dialog "Öffnen Sie jeden Entwurf oben und wählen Sie «Abrechnung löschen». Danach lässt sich der Mietvertrag löschen."
    Und bietet der Dialog nur "Schliessen" an
    Und ist der Mietvertrag unbefristet

  # #1258 (Fachreview V-8): neben einer versendeten Abrechnung hilft das Löschen des Entwurfs nicht
  Szenario: Löschdialog erklärt den Entwurf neben einer versendeten Abrechnung
    Angenommen für "Anna Keller" gibt es die Abrechnung 2024 im Gebäude "Ahornhof"
    Und die Abrechnung 2024 von "Anna Keller" ist versendet
    Und für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will
    Dann nennt der Dialog "Die 2 Nebenkostenabrechnungen unten rechnen die Mietstage dieses Mietvertrags ab"
    Und nennt der Dialog "Einen Entwurf aus der Liste zu löschen, hilft hier nicht: Der Mietvertrag bleibt wegen der versendeten oder bezahlten Abrechnung erhalten."

  # Irrtümlich erfasst, noch nicht begonnen: er hat keine Mietstage
  Szenario: Künftigen Mietvertrag löschen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "2.02" seit "2099-11-01" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag löscht
    Dann ist der Liegenschaftsverwalter auf der Mietvertragsliste
    Und der Mietvertrag von "Bruno Meier" ist nicht mehr auffindbar

  # #788: der Mietvertrag hat nach dem Laden der Seite begonnen; ob er begonnen hat, entscheidet das Backend
  Szenario: Mietvertrag löschen, der inzwischen begonnen hat
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietet die Wohnung "2.02" seit "2099-11-01" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Und der Mietvertrag von "Bruno Meier" beginnt danach am "2024-04-01"
    Wenn der Liegenschaftsverwalter den Mietvertrag löscht
    Dann meldet der Dialog "Der Mietvertrag hat inzwischen begonnen. Laden Sie die Seite neu und bestätigen Sie beim Löschen, dass er irrtümlich erfasst wurde."

  Szenario: Zur Bearbeitung des Mietvertrags wechseln
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag bearbeiten will
    Dann heisst die Bearbeitungsseite "Mietvertrag von Anna Keller bearbeiten"

  Szenario: Mieter öffnen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mieter öffnet
    Dann ist der Liegenschaftsverwalter auf der Detailseite von "Anna Keller"

  Szenario: Wohnung öffnen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Wohnung des Mietvertrags öffnet
    Dann ist der Liegenschaftsverwalter auf der Seite "Wohnung 2.01"

  Szenario: Nebenkostenabrechnungen des Mietvertrags anzeigen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Dann ist der Liegenschaftsverwalter auf der Seite "Nebenkostenabrechnungen"

  Szenario: Rechnungen des Gebäudes anzeigen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Rechnungen des Gebäudes anzeigt
    Dann ist der Liegenschaftsverwalter auf der Seite "Rechnungen"

  Szenario: E-Mail an den Mieter schreiben
    Angenommen "Anna Keller" hat eine E-Mail-Adresse
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann kann der Liegenschaftsverwalter "Anna Keller" eine E-Mail schreiben

  Szenario: Mieter ohne E-Mail-Adresse
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann kann der Liegenschaftsverwalter "Anna Keller" keine E-Mail schreiben

  Szenario: Mieter anrufen
    Angenommen "Anna Keller" hat die Telefonnummer "+41 52 123 45 67"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann kann der Liegenschaftsverwalter "Anna Keller" unter "+41 52 123 45 67" anrufen

  Szenario: Gekündigter Mietvertrag bleibt unbefristet
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beendet
    Dann zeigt der Mietvertrag "Unbefristet, gekündigt auf den 31.03.2099"
    Wenn der Liegenschaftsverwalter den Mietvertrag bearbeiten will
    Dann zeigt die Vertragsdauer "Unbefristet, gekündigt auf den 31.03.2099"
    Und nennt die Mietvertragsliste den Mietvertrag von "Anna Keller" "gekündigt"

  # #1148: Mieter und Vermieter beenden einen unbefristeten Mietvertrag im Einvernehmen, ohne Kündigung, z.B. beim
  # Wechsel in eine andere Wohnung desselben Vermieters (Aufhebungsvereinbarung)
  Szenario: Der Dialog fragt, ob gekündigt oder eine Aufhebungsvereinbarung getroffen wurde
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beenden will
    Dann fragt der Dialog, ob der Mietvertrag mit einer "Kündigung" oder einer "Aufhebungsvereinbarung" endet

  Szenario: Mietvertrag mit einer Aufhebungsvereinbarung beenden
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag mit einer Aufhebungsvereinbarung auf den "2099-03-31" beendet
    Dann zeigt der Mietvertrag "Unbefristet, beendet auf den 31.03.2099 (Aufhebungsvereinbarung)"
    Wenn der Liegenschaftsverwalter den Mietvertrag bearbeiten will
    Dann zeigt die Vertragsdauer "Unbefristet, beendet auf den 31.03.2099 (Aufhebungsvereinbarung)"
    Und nennt die Mietvertragsliste den Mietvertrag von "Anna Keller" "einvernehmlich"

  Szenario: Bei einer Aufhebungsvereinbarung fragt der Dialog nicht nach dem Eingang der Kündigung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag mit einer Aufhebungsvereinbarung beenden will
    Dann erklärt der Dialog die Aufhebungsvereinbarung "im Einvernehmen"
    Und fragt der Dialog nicht nach dem Tag, an dem die Kündigung angekommen ist

  Szenario: Nächste Schritte nach einer Aufhebungsvereinbarung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag mit einer Aufhebungsvereinbarung auf den "2099-03-31" beendet
    Dann sagen die nächsten Schritte "Der Mietvertrag endet mit einer Aufhebungsvereinbarung."
    Und sagen die nächsten Schritte nicht "gekündigt"

  # #1277 (Fachreview 1277-1 M-1): beim Eintritt eines Dritten genügen die Zustimmung oder das Urteil (Art. 263 OR,
  # Art. 121 ZGB)
  Szenario: Die Aufhebungsvereinbarung beim Eintritt eines Dritten braucht keine Unterschriften
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag mit einer Aufhebungsvereinbarung beenden will
    Dann erklärt der Dialog die Aufhebungsvereinbarung "Tritt jemand anders in den Mietvertrag ein, etwa mit Ihrer schriftlichen Zustimmung bei Geschäftsräumen oder durch ein Urteil bei der Scheidung, braucht es keine unterschriebene Vereinbarung: Es genügen Ihre Zustimmung oder das Urteil."

  # #1277 (Personas Helga und Dr. Weber 1148): wer nicht liest, erfasste eine Aufhebungsvereinbarung als Kündigung
  Szenario: Der Dialog schlägt keine Art des Vertragsendes vor
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beenden will
    Dann ist im Dialog weder die Kündigung noch die Aufhebungsvereinbarung gewählt

  Szenario: Ohne die Art des Vertragsendes beendet der Dialog den Mietvertrag nicht
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beenden will, ohne die Art zu wählen
    Dann meldet der Dialog bei der Art des Vertragsendes "Wählen Sie, wie der Mietvertrag endet: mit einer Kündigung oder einer Aufhebungsvereinbarung."
    Und ist der Mietvertrag unbefristet

  # A-6 (#115): wie ein gekündigter läuft ein mit einer Aufhebungsvereinbarung beendeter Mietvertrag nicht weiter
  Szenario: Ein mit einer Aufhebungsvereinbarung beendeter Mietvertrag läuft nicht stillschweigend weiter
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag mit einer Aufhebungsvereinbarung auf den "2025-03-31" beendet und die Folge bestätigt
    Dann zeigt der Mietvertrag "Unbefristet, beendet auf den 31.03.2025 (Aufhebungsvereinbarung)"
    Und fragt der Mietvertrag nicht, ob der Mieter noch in der Wohnung wohnt

  Szenario: Der Eingang einer Kündigung gilt nicht für eine Aufhebungsvereinbarung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beenden will und die Kündigung am "2098-12-15" erhalten hat
    Und der Liegenschaftsverwalter stattdessen eine Aufhebungsvereinbarung wählt und den Mietvertrag beendet
    Dann zeigt der Mietvertrag "Unbefristet, beendet auf den 31.03.2099 (Aufhebungsvereinbarung)"
    Und zeigt der Mietvertrag keinen Eingang einer Kündigung

  Szenario: Befristeter Mietvertrag
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2099-12-31" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Dann zeigt der Mietvertrag "Befristet bis 31.12.2099"

  # A-4: nach der Kündigung zeigt der Mietvertrag, was jetzt zu tun ist
  Szenario: Nächste Schritte nach der Kündigung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beendet
    Und der Liegenschaftsverwalter den nächsten Schritt "Nachmieter erfassen" wählt
    Dann ist der Liegenschaftsverwalter auf der Seite "Neuer Mietvertrag"
    Und gilt der neue Mietvertrag für die Wohnung "2.01"

  # A-5 (#114): nach dem Vertragsende fehlt die neue Adresse oft noch; der Schritt bleibt, solange die Adresse die der Wohnung ist
  Szenario: Nach dem Vertragsende bleibt der Schritt zur neuen Adresse
    Angenommen der Mietvertrag von "Anna Keller" ist auf den "2024-12-31" gekündigt
    Und die Korrespondenzadresse von "Anna Keller" ist noch die Adresse des Gebäudes "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann bitten die nächsten Schritte, die neue Adresse von "Anna Keller" einzutragen: "Dorthin geht die Nebenkostenabrechnung."
    Wenn der Liegenschaftsverwalter den nächsten Schritt "Neue Adresse eintragen" wählt
    Dann ist der Liegenschaftsverwalter auf der Bearbeitungsseite von "Anna Keller"

  # F-23 (#155): beim Tod des Mieters geht der Mietvertrag auf die Erben über, «Beenden» sagt es (Fachreview W10 M-1)
  Szenario: Beenden nennt den Tod des Mieters
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beenden will
    Dann erfährt der Liegenschaftsverwalter im Dialog «Mietvertrag beenden», dass der Mietvertrag beim Tod des Mieters weiterläuft

  # A-3 (#112): aus dem Eingang der Kündigung weist der Dialog auf eine zu kurze Kündigungsfrist hin, ohne zu sperren
  Szenario: Kündigung mit zu kurzer Frist
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beenden will und die Kündigung am "2099-02-15" erhalten hat
    Dann weist der Dialog darauf hin, dass zwischen Eingang und Vertragsende weniger als 3 Monate liegen
    Wenn der Liegenschaftsverwalter den Mietvertrag trotzdem beendet
    Dann zeigt der Mietvertrag "Unbefristet, gekündigt auf den 31.03.2099"
    Und zeigt der Mietvertrag die Kündigung als erhalten am "15.02.2099"

  Szenario: Kündigung mit genügend Frist
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beenden will und die Kündigung am "2098-12-15" erhalten hat
    Dann zeigt der Dialog keinen Hinweis auf die Frist

  # B-16 (#156): wer innerhalb des Hauses umzieht, braucht einen neuen Mietvertrag
  Szenario: Neuer Mietvertrag für denselben Mieter nach der Kündigung
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2099-03-31" beendet
    Und der Liegenschaftsverwalter als nächsten Schritt einen neuen Mietvertrag für "Anna Keller" erfassen will
    Dann ist der Liegenschaftsverwalter auf der Seite "Neuer Mietvertrag"
    Und ist im Mietvertrag der Mieter "Anna Keller" gewählt

  # A-10: die Ablehnung führt zum Entwurf und bietet den Weg über das Löschen an
  # #663 (Decided): der Entwurf öffnet in einem neuen Tab, so bleibt der Dialog mit seinen Angaben offen
  Szenario: Abgelehnter Entwurf ist verlinkt
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beendet und die Folge bestätigt
    Und der Liegenschaftsverwalter den genannten Entwurf öffnet
    Dann öffnet sich die Abrechnung 2025 von "Anna Keller" in einem neuen Tab

  Szenario: Entwurf löschen und Mietvertrag beenden
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beendet und die Folge bestätigt
    Und der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag beendet
    Dann ist der Liegenschaftsverwalter im Abrechnungsassistenten für das Gebäude "Ahornhof" und 2025
    Und endet der Mietvertrag von "Anna Keller" am "31.03.2025"
    Und findet die Abrechnungsliste keine Abrechnung 2025 von "Anna Keller"

  # #141: lehnt das Backend das Vertragsende trotzdem ab, bleibt der Entwurf erhalten
  Szenario: Abgelehntes Vertragsende behält den Entwurf
    Angenommen für "Anna Keller" gibt es die Abrechnung 2024 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2024-06-30" beendet und die Folge bestätigt
    Dann meldet der Dialog "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."
    Und für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Wenn der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag beendet
    Dann meldet der Dialog "Löschen Sie zuerst die Entwürfe und erstellen Sie die Nebenkostenabrechnungen danach neu."
    Und ist der Mietvertrag unbefristet
    Und findet die Abrechnungsliste die Abrechnung 2024 von "Anna Keller"

  # A-10: Mietstage in der letzten Abrechnungsperiode ohne Abrechnung
  Szenario: Fehlende Abrechnung am Mietvertrag
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die fehlende Abrechnung des letzten Jahres erstellen will
    Dann ist der Liegenschaftsverwalter im Abrechnungsassistenten für das Gebäude "Ahornhof" und das letzte Jahr

  # Eine Lücke in einer älteren Abrechnungsperiode zeigt sich auch, wenn die letzte abgerechnet ist (#142)
  Szenario: Fehlende Abrechnung einer älteren Periode am Mietvertrag
    Angenommen "Anna Keller" hat die Abrechnung des letzten Jahres für das Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann meldet der Mietvertrag die fehlende Abrechnung 2024
    Und meldet der Mietvertrag keine fehlende Abrechnung des letzten Jahres
    Und erfährt der Liegenschaftsverwalter, dass er eine ausserhalb von Dwello abgerechnete Periode mit «Abgerechnet bis» einträgt

  # #133: eine Periode, die bis «Abgerechnet bis» endet, ist ausserhalb von Dwello abgerechnet und fehlt nicht
  Szenario: Ausserhalb von Dwello abgerechnete Perioden fehlen nicht
    Angenommen der Mietvertrag von "Anna Keller" ist bis Ende des letzten Jahres ausserhalb von Dwello abgerechnet
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann zeigt der Mietvertrag «Abgerechnet bis» am Ende des letzten Jahres
    Und meldet der Mietvertrag keine fehlende Abrechnung

  # #1088: die fehlenden Abrechnungen folgen der Abrechnungsperiode des Gebäudes, jede eine ganze Periode; Anna Keller
  # zog im April 2024 ein (Fachreview 1088-1 V-2)
  Szenario: Fehlende Abrechnungen folgen der Abrechnungsperiode des Gebäudes
    Angenommen das Gebäude "Ahornhof" rechnet von Juli bis Juni ab
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann meldet der Mietvertrag die fehlende Abrechnung "01.07.2023 – 30.06.2024"
    Und meldet der Mietvertrag die fehlende Abrechnung "01.07.2024 – 30.06.2025"
    Und meldet der Mietvertrag die fehlende Abrechnung "01.07.2025 – 30.06.2026"

  # #741 (PO 07.11.2026, Persona Marco #142, Persona Helga P-8): auf dem Handy reichen Abrechnen und Rechnungen jeder fehlenden
  # Abrechnung über die volle Breite der Warnung; der kürzere Text nennt kein Bedienelement; die älteste Periode
  # steht zuerst, wie der Text verlangt (#741 Entscheid 4, Persona Marco P-1)
  Szenario: Fehlende Abrechnungen auf dem Handy
    Angenommen das Browserfenster ist 390 auf 844 Pixel gross
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann reichen Abrechnen und Rechnungen der fehlenden Abrechnung 2024 über die volle Breite der Warnung
    Und nennt der Mietvertrag die fehlenden Abrechnungen von 2024 bis zum letzten Jahr, die älteste zuerst
    Und erklärt der Mietvertrag die fehlenden Abrechnungen mit "Beginnen Sie mit der ältesten Periode und erfassen Sie zuerst ihre Rechnungen. Abgerechnet werden alle Mietverträge des Gebäudes, die noch keine Abrechnung haben."

  # #211: der Hinweis führt zu den Rechnungen des Gebäudes in der fehlenden Periode; #454 (#408 Punkt 1): gefiltert nach
  # der Abrechnungsperiode, wie eine Abrechnung sie nimmt
  Szenario: Rechnungen der fehlenden Periode anzeigen
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Rechnungen der fehlenden Abrechnung 2024 anzeigt
    Dann zeigt die Rechnungsliste die Rechnungen der Abrechnungsperiode vom "2024-01-01" bis "2024-12-31" im Gebäude "Ahornhof"

  Szenario: Abrechnungen eines Mietvertrags anzeigen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Ben Meier" existiert
    Und "Ben Meier" mietet die Wohnung "2.02" seit "2024-04-01" für "900" Franken
    Und für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und für "Ben Meier" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Dann erfährt der Liegenschaftsverwalter, dass die Liste nur die Abrechnungen des Mietvertrags von "Anna Keller" in der Wohnung "2.01" zeigt
    Und sieht der Liegenschaftsverwalter die Abrechnung 2025 von "Anna Keller"
    Aber nicht die Abrechnung 2025 von "Ben Meier"
    Und zählt die Liste 1 Entwurf

  # #673 (Helga P-3): von den Abrechnungen eines Mietvertrags zurück zu ihm, ohne Zurück im Browser
  Szenario: Von den Abrechnungen eines Mietvertrags zurück zum Mietvertrag
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Wenn der Liegenschaftsverwalter von der Abrechnungsliste zum Mietvertrag geht
    Dann ist der Liegenschaftsverwalter auf der Detailseite des Mietvertrags von "Anna Keller"

  # #673 (Marco P-4): «Filter zurücksetzen» hebt die Suche auf; aus dem Mietvertrag führt «Alle Abrechnungen anzeigen»
  Szenario: Filter zurücksetzen behält den Mietvertrag
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Und der Liegenschaftsverwalter die Abrechnungen von "Anna Keller" sucht
    Wenn der Liegenschaftsverwalter die Filter der Abrechnungsliste zurücksetzt
    Dann erfährt der Liegenschaftsverwalter, dass die Liste nur die Abrechnungen des Mietvertrags von "Anna Keller" in der Wohnung "2.01" zeigt

  # #673 (fach-review V-1): auch im Hinweis ohne Treffer hebt «Filter zurücksetzen» nur die Suche auf
  Szenario: Filter zurücksetzen ohne Treffer behält den Mietvertrag
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Und der Liegenschaftsverwalter die Abrechnungen von "Ben Meier" sucht
    Wenn der Liegenschaftsverwalter die Filter im Hinweis ohne Treffer zurücksetzt
    Dann erfährt der Liegenschaftsverwalter, dass die Liste nur die Abrechnungen des Mietvertrags von "Anna Keller" in der Wohnung "2.01" zeigt

  # #673 (Marco P-4): nur nach dem Mietvertrag gefiltert täte «Filter zurücksetzen» dasselbe wie «Alle Abrechnungen anzeigen»
  Szenario: Nur nach dem Mietvertrag gefiltert gibt es kein Filter zurücksetzen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Dann erfährt der Liegenschaftsverwalter, dass die Liste nur die Abrechnungen des Mietvertrags von "Anna Keller" in der Wohnung "2.01" zeigt
    Aber die Abrechnungsliste bietet nicht an, die Filter zurückzusetzen

  # #673 (Marco P-5): die Abrechnungen eines Mietvertrags gehören zu einem Gebäude, eine Wahl des Gebäudes fände nichts
  Szenario: Die Abrechnungen eines Mietvertrags bieten keine Wahl des Gebäudes
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter die Nebenkostenabrechnungen des Mietvertrags anzeigt
    Dann erfährt der Liegenschaftsverwalter, dass die Liste nur die Abrechnungen des Mietvertrags von "Anna Keller" in der Wohnung "2.01" zeigt
    Aber die Abrechnungsliste bietet keine Wahl des Gebäudes an

  # A-8 (#117): der Löschdialog eines beendeten Mietvertrags führt zu seinen Abrechnungen
  Szenario: Löschdialog eines beendeten Mietvertrags nennt seine Abrechnungen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2018-01-01" bis "2025-12-31" für "900" Franken
    Und für "Bruno Meier" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will
    Dann nennt der Dialog "Die Nebenkostenabrechnung unten rechnet die Mietstage dieses Mietvertrags ab, also die Tage, an denen er in der Abrechnungsperiode lief."
    Und verlinkt der Dialog die Abrechnung 2025 von "Bruno Meier"

  Szenario: Abrechnung aus dem Löschdialog öffnen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2018-01-01" bis "2025-12-31" für "900" Franken
    Und für "Bruno Meier" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will
    Und der Liegenschaftsverwalter im Dialog die Abrechnung 2025 von "Bruno Meier" öffnet
    Dann ist der Liegenschaftsverwalter auf der Detailseite der Abrechnung 2025 von "Bruno Meier"

  Szenario: Löschdialog eines beendeten Mietvertrags ohne Abrechnung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2018-01-01" bis "2021-12-31" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag löschen will
    Dann nennt der Dialog "Zu diesem Mietvertrag gibt es in Dwello keine Nebenkostenabrechnung."

  # A-6 (#115): nach dem Ende eines befristeten Mietvertrags fragt der Mietvertrag, ob der Mieter noch in der Wohnung
  # wohnt; dann läuft er unbefristet weiter (Art. 266 Abs. 2 OR)
  Szenario: Befristeten Mietvertrag unbefristet weiterführen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag unbefristet weiterführt
    Dann ist der Mietvertrag unbefristet
    Und hat der Mietvertrag den Status "Laufend"

  # #457 (#410 Punkt 3): wer den Mietzins nach dem Vertragsende länger annimmt, hat den Mietvertrag meist schon fortgesetzt
  Szenario: Der Hinweis nach dem Vertragsende nennt die stillschweigende Fortsetzung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Dann sagt der Hinweis zum abgelaufenen Mietvertrag "Haben Sie den Mietzins nach dem Vertragsende längere Zeit angenommen, läuft der Mietvertrag meist schon unbefristet weiter und endet nur mit einer Kündigung oder einer Aufhebungsvereinbarung."

  Szenario: Mieter ist nach dem befristeten Mietvertrag ausgezogen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-12-31" für "900" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter bestätigt, dass der Mieter ausgezogen ist
    Dann zeigt der Mietvertrag "Befristet bis 31.12.2025"
    Und fragt der Mietvertrag nicht mehr, ob der Mieter noch in der Wohnung wohnt

  # Die Abrechnung 2025 rechnet die Mietstage nur bis zum Vertragsende
  Szenario: Unbefristet weiterführen nach einem Entwurf bis zum Vertragsende
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-06-30" für "900" Franken
    Und für "Bruno Meier" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag unbefristet weiterführt
    Dann meldet der Mietvertrag "Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen."
    Und zeigt der Mietvertrag "Befristet bis 30.06.2025"

  Szenario: Entwurf löschen und Mietvertrag unbefristet weiterführen
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-06-30" für "900" Franken
    Und für "Bruno Meier" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag unbefristet weiterführt
    Und der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag unbefristet weiterführt
    Dann ist der Liegenschaftsverwalter im Abrechnungsassistenten für das Gebäude "Ahornhof" und 2025
    Und ist der Mietvertrag von "Bruno Meier" unbefristet
    Und findet die Abrechnungsliste keine Abrechnung 2025 von "Bruno Meier"

  # Eine versendete Abrechnung ändert Dwello nicht: der Mietvertrag läuft erst unbefristet weiter, wenn sie ersetzt ist
  # (#120, #358)
  Szenario: Unbefristet weiterführen nach einer versendeten Abrechnung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-06-30" für "900" Franken
    Und für "Bruno Meier" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag unbefristet weiterführt
    Dann meldet der Mietvertrag "Berichtigen Sie zuerst jede dieser Abrechnungen."
    Und zeigt der Mietvertrag "Befristet bis 30.06.2025"

  Szenario: Unbefristet weiterführen nach dem Berichtigen der Abrechnung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Bruno Meier" existiert
    Und "Bruno Meier" mietete die Wohnung "2.02" von "2024-01-01" bis "2025-06-30" für "900" Franken
    Und für "Bruno Meier" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Und die Abrechnung 2025 von "Bruno Meier" ist ersetzt
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Bruno Meier"
    Wenn der Liegenschaftsverwalter den Mietvertrag unbefristet weiterführt
    Dann ist der Mietvertrag unbefristet

  # #464 (Entscheid zu F-13): ein später eingetragenes Akonto lässt sich löschen; das bisherige gilt dann weiter
  Szenario: Ein späteres Akonto löschen
    Angenommen der Mietvertrag von "Anna Keller" hat "150" Franken Akonto
    Und der Mietvertrag von "Anna Keller" hat ab "2025-07-01" "200" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter das Akonto "CHF 200.00" löscht
    Dann zeigt der Mietvertrag das Monatlich total "CHF 1’100.00"
    Und bestätigt Dwello "Akonto ab 01.07.2025 gelöscht"

  # #464 (Fachreview 464-2 V-6): ein Akonto, das eine erstellte Abrechnung zählt, bleibt, bis sie berichtigt ist
  Szenario: Ein Akonto, das eine Abrechnung zählt, lässt sich nicht löschen
    Angenommen der Mietvertrag von "Anna Keller" hat "150" Franken Akonto
    Und der Mietvertrag von "Anna Keller" hat ab "2025-07-01" "200" Franken Akonto
    Und für "Anna Keller" gibt es die versendete Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter das Akonto "CHF 200.00" löscht
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Das Akonto ab 01.07.2025 zählt in der Abrechnung"

  # #464 (Code-Review 464-2 C-10, C-11): ein Vertragsende vor einem späteren Akonto nennt dieses Akonto
  Szenario: Mietvertrag vor einem späteren Akonto beenden
    Angenommen der Mietvertrag von "Anna Keller" hat ab "2099-01-01" "200" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2098-12-31" beendet
    Dann sieht der Liegenschaftsverwalter die Fehlermeldung "Ab 01.01.2099 gilt ein anderes Akonto. Löschen Sie zuerst dieses Akonto, oder wählen Sie ein späteres Vertragsende."

  # #664 (Persona Helga M1): «Beenden» neben «Löschen» klang wie «sofort beenden»; die Aktion öffnet nur die Eingabe
  # des Vertragsendes
  Szenario: Das Vertragsende wird mit «Enddatum erfassen» eingetragen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann bietet der Mietvertrag "Enddatum erfassen" an

  # #664 (Persona Helga M4): ab dem Vertragsende nennt der Mietvertrag den Auszug und ab wann die Schlussabrechnung
  # erstellt werden kann, das Ende der Abrechnungsperiode des Vertragsendes
  Szenario: Der beendete Mietvertrag nennt den Auszug und wann die Schlussabrechnung kommt
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag beendet
    Dann nennt der Mietvertrag den Auszug von "Anna Keller" heute mit der Schlussabrechnung nach dem Ende des Jahres

  # #664: nach dem Ende der Abrechnungsperiode und solange die Schlussabrechnung fehlt, ist sie fällig
  Szenario: Der beendete Mietvertrag nennt die fällige Schlussabrechnung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Sarah Meier" existiert
    Und "Sarah Meier" mietet die Wohnung "2.02" seit "2021-08-01" für "1200" Franken
    Und der Mietvertrag von "Sarah Meier" ist auf den "2025-06-30" gekündigt
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Sarah Meier"
    Dann nennt der Mietvertrag den Auszug "Auszug von Sarah Meier am 30.06.2025, Schlussabrechnung fällig"

  Szenario: Vom Auszug zur Schlussabrechnung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Sarah Meier" existiert
    Und "Sarah Meier" mietet die Wohnung "2.02" seit "2021-08-01" für "1200" Franken
    Und der Mietvertrag von "Sarah Meier" ist auf den "2025-06-30" gekündigt
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Sarah Meier"
    Wenn der Liegenschaftsverwalter die Schlussabrechnung erstellen will
    Dann ist der Liegenschaftsverwalter im Abrechnungsassistenten für das Gebäude "Ahornhof" und 2025

  # #664: mit der Schlussabrechnung ist nichts mehr offen
  Szenario: Mit der Schlussabrechnung nennt der Mietvertrag den Auszug nicht mehr
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Sarah Meier" existiert
    Und "Sarah Meier" mietet die Wohnung "2.02" seit "2021-08-01" für "1200" Franken
    Und der Mietvertrag von "Sarah Meier" ist auf den "2025-06-30" gekündigt
    Und für "Sarah Meier" im Gebäude "Ahornhof" gibt es die Nebenkostenabrechnung 2025
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Sarah Meier"
    Dann meldet der Mietvertrag die fehlende Abrechnung 2024
    Und nennt der Mietvertrag keinen Auszug

  # #664 (Fachreview 664-1 M-1): ob der Mieter nach dem befristeten Vertragsende ausgezogen ist, ist offen, bis der
  # Liegenschaftsverwalter es bestätigt (Art. 266 Abs. 2 OR); bis dahin nennt Dwello keinen Auszug
  Szenario: Der abgelaufene befristete Mietvertrag nennt den Auszug erst nach der Bestätigung
    Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
    Und der Mieter "Sarah Meier" existiert
    Und "Sarah Meier" mietete die Wohnung "2.02" befristet von "2021-08-01" bis "2025-06-30" für "1200" Franken mit "100" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Sarah Meier"
    Dann sagt der Hinweis zum abgelaufenen Mietvertrag "noch in der Wohnung"
    Und nennt der Mietvertrag keinen Auszug
    Wenn der Liegenschaftsverwalter bestätigt, dass der Mieter ausgezogen ist
    Dann nennt der Mietvertrag den Auszug "Auszug von Sarah Meier am 30.06.2025, Schlussabrechnung fällig"

  # #664 (Persona Sven M3): die Ablehnung nennt den Entwurf mit Mieter und Abrechnungsperiode, nicht nur mit seiner Nummer
  Szenario: Abgelehnter Entwurf ist mit Mieter und Abrechnungsperiode benannt
    Angenommen für "Anna Keller" gibt es die Abrechnung 2025 im Gebäude "Ahornhof"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter den Mietvertrag auf den "2025-03-31" beendet und die Folge bestätigt
    Dann nennt die Ablehnung den Entwurf für "Anna Keller", 2025

  # #740: ein Screenreader findet den Titel eines Hinweises in der Liste der Überschriften
  Szenario: Der Hinweis zu fehlenden Abrechnungen hat eine Überschrift
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann steht der Titel des Hinweises zu fehlenden Abrechnungen als Überschrift

  # #740: im schmalen Fenster stehen die Aktionen untereinander als ein Block, statt «Löschen» allein über dem Hinweis
  Szenario: Aktionen des Mietvertrags im schmalen Fenster
    Angenommen das Browserfenster ist 390 Pixel breit
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann stehen die Aktionen des Mietvertrags als ein Block, alle gleich breit wie der Seitentitel

  # #652: ein Screenreader hört bei jeder Aktion, für welchen Mietvertrag sie gilt
  Szenario: Die Aktionen der Detailseite nennen den Mietvertrag
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann liest ein Screenreader die Aktionen der Seite so:
      | Bearbeiten: Mietvertrag von Anna Keller           |
      | Enddatum erfassen: Mietvertrag von Anna Keller    |
      | Löschen: Mietvertrag von Anna Keller              |

  # #1518: Dwello hält fest, wo die Sicherheit des Mieters liegt (Art. 257e OR)
  Szenario: Mietzinsdepot erfassen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter ein Mietzinsdepot von "2850" Franken bei der "Zürcher Kantonalbank" mit der Nummer "1100-1234.567" erfasst, einbezahlt am "2024-03-15"
    Dann zeigt das Mietzinsdepot den Betrag "CHF 2’850.00"
    Und zeigt das Mietzinsdepot die Bank "Zürcher Kantonalbank" und die Nummer "1100-1234.567"
    Und zeigt das Mietzinsdepot den Stand "Hinterlegt seit 15.03.2024"
    Und warnt das Mietzinsdepot nicht vor dem Höchstbetrag

  # #1518: bei Wohnräumen höchstens drei Monatszinse (Art. 257e Abs. 2 OR); Dwello warnt und speichert trotzdem
  Szenario: Mietzinsdepot über drei Monatszinsen
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter ein Mietzinsdepot von "3000" Franken bei der "Zürcher Kantonalbank" mit der Nummer "1100-1234.567" erfasst, einbezahlt am "2024-03-15"
    Dann zeigt das Mietzinsdepot den Betrag "CHF 3’000.00"
    Und warnt das Mietzinsdepot "höchstens drei Monatszinse"

  # #1518, Fachreview 1518-1 V-3: drei Monatszinse sind dreimal das Monatlich total, das Akonto zählt mit
  Szenario: Die Grenze des Mietzinsdepots zählt das Akonto mit
    Angenommen der Mietvertrag von "Anna Keller" hat "100" Franken Akonto
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter ein Mietzinsdepot von "3000" Franken bei der "Zürcher Kantonalbank" mit der Nummer "1100-1234.567" erfasst, einbezahlt am "2024-03-15"
    Dann zeigt das Mietzinsdepot den Betrag "CHF 3’000.00"
    Und warnt das Mietzinsdepot nicht vor dem Höchstbetrag

  # #1518: der Stand des Mietzinsdepots mit seinem Datum
  Szenariogrundriss: Freigabe des Mietzinsdepots festhalten
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "<Stand>" am "2025-04-30" festhält
    Dann zeigt das Mietzinsdepot den Stand "<Anzeige>"

    Beispiele:
      | Stand              | Anzeige                          |
      | Freigabe beantragt | Freigabe beantragt am 30.04.2025 |
      | Freigegeben        | Freigegeben am 30.04.2025        |

  # #1518, Fachreview 1518-1 V-4: freigegeben wird erst, was einbezahlt ist
  Szenario: Freigabe vor der Einzahlung
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken, einbezahlt am "2024-03-15"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "Freigegeben" am "2024-01-31" festhält
    Dann meldet das Mietzinsdepot "Dieses Datum liegt vor dem Tag der Einzahlung."

  # #1518, Fachreview 1518-1 V-5: ein irrtümlich erfasstes Mietzinsdepot
  Szenario: Mietzinsdepot entfernen
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter das Mietzinsdepot entfernt
    Dann sagt das Mietzinsdepot "Für diesen Mietvertrag ist kein Mietzinsdepot erfasst."

  # #1518 (Persona Marco 1518 P-1): der Tag der Einzahlung bleibt sichtbar, auch wenn das Mietzinsdepot freigegeben ist
  Szenario: Ein freigegebenes Mietzinsdepot nennt den Tag der Einzahlung
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken, einbezahlt am "2024-03-15"
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "Freigegeben" am "2025-04-30" festhält
    Dann zeigt das Mietzinsdepot den Stand "Freigegeben am 30.04.2025"
    Und zeigt das Mietzinsdepot einbezahlt am "15.03.2024"

  # #1518 (Persona Marco 1518 P-2): ein anderer Stand übernimmt nicht den Tag des gespeicherten
  Szenario: Ein anderer Stand des Mietzinsdepots beginnt ohne Datum
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Und der Liegenschaftsverwalter hat beim Mietzinsdepot den Stand "Freigegeben" am "2025-04-30" festgehalten
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "Freigabe beantragt" wählt
    Dann ist beim Mietzinsdepot kein Datum des Stands eingetragen

  # #1518 (Code-Review 1518-1 C-1): was fehlt, sagt der Dialog am Feld, das den Fokus erhält
  Szenario: Mietzinsdepot ohne Betrag
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter ein Mietzinsdepot ohne Betrag speichern will
    Dann meldet das Mietzinsdepot "Geben Sie den Betrag des Mietzinsdepots ein, zum Beispiel 2850."
    Und steht der Fokus bei "Betrag" des Dialogs

  Szenario: Freigabe des Mietzinsdepots ohne Datum
    Angenommen der Mietvertrag von "Anna Keller" hat ein Mietzinsdepot von "2850" Franken
    Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter beim Mietzinsdepot den Stand "Freigegeben" ohne Datum festhalten will
    Dann meldet das Mietzinsdepot "Geben Sie das Datum ein, an dem die Bank das Mietzinsdepot herausgegeben hat."
    Und steht der Fokus bei "Freigegeben am" des Dialogs

  # #1518 (Persona Dr. Weber 1518 P-1): ein Tag, den es nicht gibt, wird nicht still verworfen
  Szenario: Mietzinsdepot mit einem Tag der Einzahlung, den es nicht gibt
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Wenn der Liegenschaftsverwalter ein Mietzinsdepot von "2850" Franken einbezahlt am "2022-02-31" speichern will
    Dann meldet das Mietzinsdepot "Dieses Datum gibt es nicht."
    Und steht der Fokus bei "Einbezahlt am (optional)" des Dialogs

  # #1524 (#1514): ohne Mietzinsgrundlage kann Dwello später keine Mietzinsanpassung berechnen
  Szenario: Der Mietvertrag ohne Mietzinsgrundlage sagt, was fehlt
    Angenommen der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Anna Keller"
    Dann zeigt der Mietvertrag, dass die Mietzinsgrundlage nicht erfasst ist
