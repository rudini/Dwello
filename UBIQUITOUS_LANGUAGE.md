# Ubiquitous Language - Dwello

Die Ubiquitous Language (nach Eric Evans, Domain-Driven Design) definiert ein gemeinsames Vokabular zwischen Entwicklern und Fachexperten. Alle Begriffe in diesem Glossar sind verbindlich und sollen konsistent in Code, Dokumentation, UI und Kommunikation verwendet werden.

> **Konvention:** Deutsch ist die kanonische Domänensprache. Englische Code-Bezeichner sind in Klammern angegeben, wo sie vom deutschen Begriff abweichen.

---

## Liegenschaftsverwaltung (Kernentitäten)

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Gebäude** | Wohn- oder Mischgebäude mit Adresse, PLZ, Ort, Kanton, Baujahr und Gebäudetyp. Zentrale Entität, der alle Wohnungen zugeordnet sind. | `buildings` Tabelle |
| **Liegenschaft** | Synonym für Gebäude im Verwaltungskontext. | — |
| **Gebäudetyp** | Klassifikation: Mehrfamilienhaus, Einfamilienhaus, Geschäftshaus, Gewerbegebäude, Mischnutzung. | `building_type` Feld |
| **Baujahr** | Jahr der Erstellung des Gebäudes. | `year_built` Feld |
| **Gebäuderegister** | Eidgenössisches Gebäude- und Wohnungsregister (GWR) des Bundesamts für Statistik; Gemeinde oder Kanton tragen die Angaben nach. Dwello übernimmt beim Erfassen eines Gebäudes daraus Adresse, Kanton, Baujahr, Gebäudetyp und die Wohnungen. Enthält keine Geschäftsräume. | `src/lib/server/building-register.ts` (geo.admin.ch, #479) |
| **Wohnung** | Einzelne Mieteinheit innerhalb eines Gebäudes. Besitzt Wohnungsnummer, Stockwerk, Fläche (m²) und Zimmeranzahl. | `apartments` Tabelle |
| **Wohnungsnummer** | Bezeichnung der Wohnung im Gebäude (z.B. 3.01), pro Gebäude eindeutig. | `number` Feld |
| **Stockwerk** | Lage der Wohnung: UG, EG, 1. OG, 2. OG usw.; Untergeschosse unter dem UG werden gezählt: 2. UG, 3. UG. | `floor` Feld (Zahl: -1 = UG, -2 = 2. UG, 0 = EG) |
| **Fläche** | Nettowohnfläche in Quadratmetern (m²). Grundlage für flächenbasierte Verteilschlüssel. Kann ab einem Tag ändern (Gültig ab). | `area` Feld |
| **Zimmeranzahl** | Anzahl Zimmer (z.B. 3.5 Zimmer). Schweizer Konvention mit halben Zimmern. Kann ab einem Tag ändern (Gültig ab). | `rooms` Feld |
| **Gültig ab (Fläche und Zimmeranzahl)** | Tag, ab dem eine Wohnung nach einem Umbau (z. B. einer Zusammenlegung) eine andere Fläche und Zimmeranzahl hat. Die bisherigen Werte gelten bis zum Tag davor. Im Verteilschlüssel zählt jede Wohnung an jedem Tag mit ihren Werten dieses Tages; Heizkosten mit Heizprofil fallen nach dem Heizprofil auf die Tage vor und ab dem Tag, alle anderen Kosten nach Tagen. Ohne Tag korrigiert der Liegenschaftsverwalter die zuletzt erfassten Werte. In der Oberfläche «Neue Fläche und Zimmeranzahl gelten ab». | `apartments.earlier_sizes` (`earlierSizes`, #1301) |
| **Mietstatus** | Status einer Wohnung: Vermietet (`occupied`, ein Vertrag läuft), Vermietet ab {Datum} (`relet`, nur ein künftiger Vertrag ist abgeschlossen), Leer (`vacant`), Gesperrt (`reserved`), Aufgehoben seit {Datum} (`discontinued`, ab dem Tag «Aufgehoben ab»). «Vermietet bis {Datum}» ist kein eigener Mietstatus, sondern zeigt das Vertragsende des laufenden Mietvertrags an, solange kein Mietvertrag ab dem Tag danach erfasst ist. **Leer:** Es gibt keinen laufenden und keinen künftigen Mietvertrag; die Wohnung kann vermietet werden. **Gesperrt:** Der Vermieter hat die Wohnung gesperrt, z.B. während einer Renovation. **Aufgehoben:** Ab dem Tag «Aufgehoben ab» gibt es die Wohnung nicht mehr (aufgehobene Wohnung); dieser Mietstatus geht jedem anderen vor. Sie ist weder leer noch vermietbar und zählt in der Belegung nicht mit; ein Mietvertrag muss vor diesem Tag enden. Vor diesem Tag hat sie ihren Mietstatus aus den Mietverträgen oder von Hand. | `status` Feld; «Aufgehoben» berechnet aus `discontinued_from` (#1311) |
| **Aufgehobene Wohnung** | Wohnung, die es ab einem Datum nicht mehr gibt (Umbau, Zusammenlegung); ab diesem Datum hat sie den Mietstatus «Aufgehoben seit {Datum}». Im Verteilschlüssel zählt sie bis zum Tag davor nach Tagen; solange sie leer steht, trägt ihren Anteil der Vermieter. Ab diesem Datum verteilt Dwello die Nebenkosten des Gebäudes nur noch auf die übrigen Wohnungen; Abrechnungen ab diesem Datum rechnen ohne sie. Heizkosten mit Heizprofil fallen nach dem Heizprofil auf die Tage vor und ab dem Datum, alle anderen Kosten nach Tagen. | `apartments.discontinued_from` (`discontinuedFrom`, #1284, #1311) |
| **frei (Wohnung)** | Für den Zeitraum eines Mietvertrags hat die Wohnung keinen anderen Mietvertrag. Nicht dasselbe wie der Mietstatus «Leer»: Eine vermietete Wohnung ist ab dem Tag nach dem Vertragsende frei. | Prüfung beim Speichern (`CONTRACT_OVERLAP`) |
| **Mieter** | Person, die eine Wohnung mietet. Enthält Name, Kontaktdaten, Korrespondenzadresse, Korrespondenzkanal und Sprache. Aktiv mit laufendem Mietvertrag, künftig mit nur einem künftigen Mietvertrag, ehemalig, wenn alle seine Mietverträge beendet sind; ein Mieter ohne Mietvertrag hat keinen dieser Status. | `tenants` Tabelle |
| **Mieter anonymisieren** | Entfernt bei einem ehemaligen Mieter nach Ablauf der Aufbewahrung Name, Kontaktdaten, Korrespondenzadresse und Dokumente; die Beträge seiner Abrechnungen bleiben (Art. 6 Abs. 4 DSG). | `anonymiseTenant` |
| **Anonymisierter Mieter** | Ehemaliger Mieter, den der Vermieter nach Ablauf der Aufbewahrung anonymisiert hat; Dwello zeigt ihn ohne Namen, Kontaktdaten und Dokumente, mit den Beträgen seiner Abrechnungen. | `tenants.anonymised_on` |
| **Korrespondenzadresse** | Adresse des Mieters (mit Land, Vorgabe Schweiz), an die Abrechnungen und Mahnungen gehen. Nach dem Auszug trägt der Vermieter die neue Adresse ein. | `address`, `postal_code`, `city` Felder; Land geplant (#102) |
| **Korrespondenzkanal** | Wie der Mieter Post erhält: Brief (`letter`) oder E-Mail (`email`). | `correspondence_channel` Feld |
| **Vermieter** | Eigentümer oder Liegenschaftsverwalter, der die Wohnung vermietet. | — |
| **Liegenschaftsverwalter** | Person oder Firma, die Gebäude im Auftrag des Eigentümers verwaltet. In Dwello der fachliche Akteur; als Benutzer hat er die Rolle Administrator oder Verwalter (#1527). | — |

---

## Mietvertrag

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Mietvertrag** | Rechtliche Vereinbarung zwischen Mieter und Vermieter über die Nutzung einer Wohnung. | `rental_contracts` Tabelle |
| **Vertragsbeginn** | Startdatum des Mietverhältnisses. | `start_date` Feld |
| **Vertragsende** | Letzter Tag des Mietverhältnisses. Bei einem befristeten Vertrag das vereinbarte Ende, bei einem gekündigten unbefristeten Vertrag in der Regel der Kündigungstermin, bei einer Aufhebungsvereinbarung der vereinbarte Tag, sonst der mit dem Mieter vereinbarte Tag (z.B. Ersatzmieter nach Art. 264 OR); leer bei einem unbefristeten Vertrag ohne Kündigung und ohne Aufhebungsvereinbarung. | `end_date` Feld |
| **Befristet / Unbefristet** | Befristet: Der Vertrag endet ohne Kündigung am vereinbarten Vertragsende; bleibt der Mieter danach und lässt ihn der Vermieter bleiben, ohne zu widersprechen, gilt er als unbefristet (stillschweigende Fortsetzung, Art. 266 Abs. 2 OR). Unbefristet: Der Vertrag läuft, bis er gekündigt oder mit einer Aufhebungsvereinbarung beendet wird. | `end_date`, `terminated` |
| **Auszug bestätigt** | Der Vermieter hat bestätigt, dass der Mieter nach dem vereinbarten Vertragsende eines befristeten Mietvertrags ausgezogen ist. Dwello fragt dann nicht mehr, ob der Mietvertrag unbefristet weiterläuft. Ändert sich das Vertragsende, fällt die Bestätigung weg. | `moved_out` Feld |
| **Kündigungstermin** | Tag, auf den ein unbefristeter Mietvertrag gekündigt werden kann: laut Mietvertrag, sonst ein ortsüblicher Termin, ohne Ortsgebrauch das Ende einer dreimonatigen Mietdauer (Art. 266a Abs. 1, 266c OR). Ist der Vertrag gekündigt, der Tag, auf den gekündigt wurde. Von der Kündigung bis zu diesem Tag läuft der Vertrag weiter und heisst **gekündigt**. | `end_date` mit `terminated = true`, ohne `by_agreement` |
| **Kündigung aufheben** | In Dwello: Der gekündigte Vertrag wird wieder unbefristet ohne Vertragsende, wenn Mieter und Vermieter die Kündigung im Einvernehmen zurücknehmen oder die Schlichtungsbehörde oder ein Gericht sie für ungültig erklärt. Nach dem Eingang kann eine Kündigung nicht einseitig zurückgenommen werden. | `end_date: null` |
| **Aufhebungsvereinbarung** | Mieter und Vermieter beenden einen unbefristeten Mietvertrag im Einvernehmen auf einen vereinbarten Tag, ohne Kündigung und ohne Kündigungsfrist, z.B. beim Wechsel in eine andere Wohnung desselben Vermieters. Der Vertrag bleibt unbefristet; bis zu diesem Tag läuft er weiter. In Listen heisst er **einvernehmlich** beendet. | `end_date` mit `terminated = true` und `by_agreement = true` |
| **Kündigungsfrist** | Zeit zwischen dem Eingang der Kündigung und dem Kündigungstermin. Für Wohnungen mindestens 3 Monate auf einen Kündigungstermin, oder länger, wenn der Mietvertrag es vorsieht (Art. 266a, 266c OR). Kommt die Kündigung zu spät, gilt sie auf den nächsten Termin. Für ausserordentliche Kündigungen (z.B. Zahlungsrückstand, Art. 257d OR) gelten andere Fristen. | — |
| **Vertragsstatus** | Laufend, künftig oder beendet, abgeleitet aus Vertragsbeginn und -ende. | Berechnung |
| **Nachmieter** | Mieter, dessen Mietvertrag für dieselbe Wohnung nach dem Vertragsende eines gekündigten, mit einer Aufhebungsvereinbarung beendeten oder befristeten Mietvertrags beginnt. | — |
| **Ersatzmieter** | Zumutbarer, zahlungsfähiger neuer Mieter, den der Mieter bei vorzeitiger Rückgabe vorschlägt und der bereit ist, den Mietvertrag zu den gleichen Bedingungen zu übernehmen (Art. 264 Abs. 1 OR). | — |
| **Mieterwechsel** | Ein Mietvertrag einer Wohnung endet, und ein neuer Mietvertrag mit einem anderen Mieter beginnt. Jeder Mietvertrag erhält seine eigene Nebenkostenabrechnung. | — |
| **Hinweis auf fehlende Abrechnungen** | Warnung, die die Tage ohne Abrechnung eines Mietvertrags nennt: eine ganze beendete Abrechnungsperiode mit ihrem Namen (z.B. 2023), sonst mit den Daten; seit Vertragsbeginn, bei «Abgerechnet bis» ab dem Tag danach. Die beendeten Abrechnungsperioden schneidet er nach der Abrechnungsperiode des Gebäudes. | — |
| **Abgerechnet bis** | Datum am Mietvertrag: Bis zu diesem Tag sind die Nebenkosten ausserhalb von Dwello abgerechnet. Abrechnungsläufe und der Hinweis auf fehlende Abrechnungen übergehen einen Mietvertrag in Abrechnungsperioden, die bis dahin enden oder in denen der Mietvertrag bis dahin endet (übergangener Mietvertrag); reicht die Abrechnungsperiode darüber hinaus, zählen Mietstage und Akontobeiträge erst ab dem Tag danach. | `billed_until` Feld |
| **Nettomiete** | Monatliche Grundmiete in CHF (ohne Nebenkosten). Auch: Mietzins. | `base_rent` Feld |
| **Zusatzmiete** | Zusätzliche monatliche Kosten (Garage, Parkplatz, Keller). | `additional_rent` Feld |
| **Akonto** | Monatlicher Vorschuss des Mieters für Nebenkosten. Wird mit der Nebenkostenabrechnung verrechnet. Ein Mietvertrag kann mehrere Beträge mit «Gültig ab» haben. Dwello rechnet das vereinbarte Akonto ab, nicht das bezahlte; fehlende Zahlungen regelt der Vermieter ausserhalb von Dwello. | `monthly_advance_payment` Feld (#464, #477) |
| **Gültig ab (Akonto)** | Tag, ab dem ein Akonto-Betrag des Mietvertrags gilt; der Erste eines Monats, der erste Betrag ab dem Vertragsbeginn. Der frühere Betrag gilt bis zum Tag davor. Die Nebenkostenabrechnung zählt jeden Betrag für seine Monate. | `contract_advance_payments.valid_from` (#464, #477) |
| **Nebenkostenpauschale** | Fester Betrag des Mieters für im Mietvertrag vereinbarte Nebenkosten. Sie wird nicht abgerechnet: keine Nachzahlung und keine Rückerstattung. Für ihre Höhe ist auf Durchschnittswerte dreier Jahre abzustellen (Art. 4 Abs. 2 VMWG). Nicht zu verwechseln mit der Verwaltungspauschale. Dwello erfasst sie im Mietvertrag als «Nebenkostenpauschale pro Monat» und zählt sie im Monatlich total. Nebenkosten, die der Mieter pauschal bezahlt, erhalten bei «Vereinbarte Nebenkosten» kein Häkchen. Zahlt der Mieter alle Nebenkosten pauschal, hat sein Mietvertrag in Dwello kein Akonto und kein Häkchen. | `flat_rate_utility_charge` Feld (#66, #429) |
| **Monatlich total** | Nettomiete + Zusatzmiete + Akonto + Nebenkostenpauschale: der Betrag, den der Mieter laut Mietvertrag jeden Monat bezahlt. Das Akonto ist ein Vorschuss, den die Nebenkostenabrechnung abrechnet; die Nebenkostenpauschale rechnet sie nicht ab. | Berechnung |
| **Referenzindex** | Schweizer Referenzzinssatz für die Mietzinsindexierung. | `reference_index` Feld |
| **Vereinbarte Nebenkosten** | Die Kategorien, die der Mietvertrag dem Mieter als Nebenkosten auferlegt (Art. 257a Abs. 2 OR). Nur sie fliessen in seine Nebenkostenabrechnung; den Anteil seiner Wohnung an den übrigen trägt der Vermieter. Ein neuer Mietvertrag beginnt mit allen umlagefähigen Kategorien angekreuzt, ausser einer, den der Liegenschaftsverwalter aus dem bisherigen Mietvertrag desselben Mieters erfasst: Er übernimmt dessen vereinbarte Kategorien (#368). Für eine Kategorie, die danach umlagefähig wird oder neu erfasst wird, ist beim Mietvertrag noch nichts angegeben: Dwello rechnet sie nicht ab und fragt im Abrechnungslauf nach, sobald sie Kosten hat. | `contract_categories` Tabelle (`agreed`) |
| **Nicht vereinbart** | Der Liegenschaftsverwalter hat angegeben, dass der Mietvertrag die Kategorie nicht vorsieht; Dwello fragt nicht mehr nach. | `agreed = false` |
| **Vereinbart ab** | Tag, ab dem eine Kategorie im Mietvertrag vereinbart ist, z.B. weil der Vermieter sie mit dem amtlichen Formular neu eingeführt hat (Art. 269d Abs. 3 OR). Leer: ab Vertragsbeginn. Dwello rechnet die Kategorie nur für die Tage ab diesem Datum ab. | geplant (#407) |
| **Vereinbarte Verwaltungspauschale** | Ob der Mietvertrag eine Verwaltungspauschale vereinbart: «Ja, zum Satz des Abrechnungslaufs», «Ja, mit eigenem Satz» oder «Nein». Pflichtwahl beim Erfassen eines Mietvertrags, ohne Vorgabe. Bestehende Mietverträge gelten als «Nein», bis der Vermieter einträgt, was der Mietvertrag sagt. Eine neue Verwaltungspauschale während des Mietverhältnisses braucht das amtliche Formular (Art. 269d Abs. 3 OR). | `management_fee_agreed` Feld |
| **Eigener Satz** | Prozentsatz der Verwaltungspauschale, der im Mietvertrag steht; geht dem Satz des Abrechnungslaufs vor. Grösser als 0 bis 10 %. | `management_fee_percent` Feld |
| **Mietzinsdepot** | Sicherheit in Geld, die der Mieter leistet und die der Vermieter bei einer Bank auf einem Sparkonto oder Depot auf den Namen des Mieters hinterlegt; bei Wohnräumen höchstens drei Monatszinse (Art. 257e OR). Dwello erfasst es nicht. | — |
| **Freigabe des Mietzinsdepots** | Die Bank gibt das Mietzinsdepot heraus: mit Zustimmung beider Parteien, gestützt auf einen rechtskräftigen Zahlungsbefehl oder ein rechtskräftiges Gerichtsurteil. Hat der Vermieter innert einem Jahr nach Ende des Mietverhältnisses keinen Anspruch rechtlich geltend gemacht, kann der Mieter es von der Bank zurückverlangen (Art. 257e Abs. 3 OR). In der Oberfläche «bis das Mietzinsdepot freigegeben ist». | — |

---

## Rechnungswesen

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Rechnung** | Forderung eines Rechnungsstellers für Leistungen oder Lieferungen am Gebäude (z.B. Hauswartung, Heizöl); ihre hochgeladene Datei ist der Beleg. | `invoices` Tabelle |
| **Lieferant / Rechnungssteller** | Firma oder Person, die die Rechnung ausstellt. | `billing_entity_name` Feld |
| **Rechnungsnummer** | Nummer der Rechnung beim Lieferanten. | `invoice_number` Feld |
| **Rechnungsdatum** | Datum der Rechnungsstellung. | `invoice_date` Feld |
| **Leistungszeitraum** | Zeitraum, für den eine Rechnung gilt (Beginn und Ende oder keines von beiden). | `service_period_start`, `service_period_end` |
| **Betrag** | Rechnungsbetrag in CHF. | `amount` Feld |
| **Fälligkeitsdatum** | Datum, bis zu dem die Rechnung bezahlt werden muss. | `due_date` Feld |
| **Zahlungsdatum** | Datum der tatsächlichen Bezahlung. | `paid_date` Feld |
| **Beschreibung** | Beschreibung der erbrachten Leistung auf der Rechnung. | `description` Feld |
| **Umlagefähige Rechnung** | Die Rechnung fliesst in die Nebenkostenabrechnung ein. | `is_valid_utility_cost` Feld |
| **Abgerechnet (Rechnung)** | Die Rechnung ist in einer Nebenkostenabrechnung enthalten, gleich welchen Status diese hat (Entwurf, versendet, bezahlt oder ersetzt). | Berechnung |
| **Gutschrift (eines Rechnungsstellers)** | Dokument eines Rechnungsstellers, das einen Betrag zurückerstattet oder eine Rechnung mindert. Senkt die tatsächlichen Aufwendungen (Art. 257b Abs. 1 OR); Dwello erfasst sie nicht als eigene Rechnung, sondern zieht sie vom Betrag der zugehörigen Rechnung ab. Ist diese Rechnung schon abgerechnet, braucht es eine berichtigte Abrechnung. Nicht zu verwechseln mit der Rückerstattung an den Mieter. | — |
| **Akontorechnung (eines Rechnungsstellers)** | Teilrechnung eines Rechnungsstellers über einen Vorschuss auf seine Leistungen; die Schlussrechnung zieht sie ab. In Dwello wird die Schlussrechnung mit dem Total der Leistungen und dem Leistungszeitraum laut Beleg erfasst; erfasste Akontorechnungen werden gelöscht, auch abgerechnete, und ihre Abrechnungen werden neu berechnet (Entwurf) oder berichtigt. Nicht zu verwechseln mit dem Akonto des Mieters. | — |
| **Schlussrechnung (eines Rechnungsstellers)** | Rechnung eines Rechnungsstellers über das Total seiner Leistungen, die seine Akontorechnungen abzieht. Dwello erfasst sie mit dem Total vor dem Abzug. | — |
| **Mahnung eines Rechnungsstellers** | Zahlungserinnerung zu einer Rechnung; Mahngebühren und Verzugszinsen sind keine Nebenkosten. Nicht zu verwechseln mit der Mahnung an einen Mieter. | — |
| **Beleg** | Hochgeladene Datei einer Rechnung (Scan, Foto oder PDF), höchstens eine pro Rechnung. Wird mit der Rechnung gelöscht. Erleichtert die Belegeinsicht des Mieters (Art. 257b Abs. 2 OR); die Originalrechnung bewahrt der Liegenschaftsverwalter auf. | `invoice_documents` Tabelle |
| **Aufbewahrungsfrist** (Rechnung) | Datum, bis zu dem der Liegenschaftsverwalter eine Rechnung aufbewahrt: der 31.12. des Jahres, in dem die Abrechnungsperiode des Gebäudes endet, die das spätere Datum von Rechnungsdatum und Ende des Leistungszeitraums enthält, plus 10 Jahre (Art. 958f OR; Art. 152 DBG). Löschen bleibt möglich, Dwello nennt dabei das Datum. Rechnungen für wertvermehrende Investitionen bewahrt er bis zum Verkauf des Gebäudes auf. | `keepUntil` (#1410) |
| **Behalten** (Rechnungen einer Abrechnungsperiode) | Entscheid des Liegenschaftsverwalters, die Rechnungen einer Abrechnungsperiode eines Gebäudes nach Ablauf der Aufbewahrungsfrist zu behalten. Die Aufgabe in der Übersicht entfällt, Dwello löscht nichts (wie «Dokumente geprüft»). | `buildings.kept_invoice_periods` (#1410) |

---

## Nebenkostenkategorien

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Kategorie** | Klassifikation der Kostenart. Bestimmt, ob Kosten auf Mieter umgelegt werden dürfen. | `categories` Tabelle (`name_de`, `name`) |
| **Heizkosten (Kategorie)** | Kategorie für die Kosten der Heizung (z.B. Heizung, Kaminfeger). Separat abgerechnetes Warmwasser gehört nicht dazu. | `is_heating_cost` Feld |
| **Brennstoff (Kategorie)** | Merkmal einer umlagefähigen Heizkosten-Kategorie für Heizmaterial im Tank oder Lager (z.B. Heizöl, Pellets). Nur eine solche Kategorie hat einen Tankbestand. In der Kategorie des Tankbestands eines Gebäudes ist eine Rechnung ohne Leistungszeitraum oder mit einem Leistungszeitraum von einem Tag (dem Tag der Lieferung) eine Lieferung in den Tank; sie zählt zum Verbrauch (Heizmaterial). Eine Rechnung mit einem Leistungszeitraum über mehr als einen Tag (z.B. Tankrevision, Service, Wartung; Art. 5 Abs. 2 lit. e und g VMWG) ist keine Lieferung: Sie zählt wie jede Rechnung mit den Tagen ihres Leistungszeitraums in der Abrechnungsperiode, auch mit Anfangs- und Endbestand (#1469). Ist gar kein Tankbestand erfasst oder fragt der Abrechnungslauf bei einem Gebäude ohne Tank nicht nach ihm, siehe Verbrauch (Heizmaterial) (#1474, #1480). | `is_fuel` Feld; Lieferung: `getInvoicesForStatement` |
| **Vordefinierte Kategorie** | Mit Dwello gelieferte Kategorie (die mit Namen genannten Kategorien der Listen unter «Umlagefähig» und «Nicht umlagefähig»); Gegenstück zur eigenen Kategorie des Liegenschaftsverwalters. In der Oberfläche «Von Dwello». | `type = 'predefined'` |
| **Eigene Kategorie** | Kategorie, die der Liegenschaftsverwalter erfasst hat. | `type = 'custom'` |
| **Umlagefähigkeit** | Ob die Kosten einer Kategorie in die Nebenkostenabrechnung fliessen können (Art. 257b OR, Art. 4–6c VMWG); bezahlen muss der Mieter sie nur, wenn der Mietvertrag sie vorsieht (Art. 257a Abs. 2 OR). Beim Erfassen Pflichtwahl, ohne Vorgabe. | `is_allowed_utility_cost` Feld |
| **Grund der Umlagefähigkeit** | Fester Satz einer vordefinierten Kategorie, warum ihre Kosten umlagefähig sind oder nicht, mit dem Gesetzesartikel. Entfällt, sobald der Liegenschaftsverwalter die Umlagefähigkeit ändert. Nicht zu verwechseln mit dem Grund der Änderung. | — |
| **Vollservicevertrag (Lift)** | Vertrag mit dem Lifthersteller, der neben der Wartung auch Reparaturen und Ersatzteile deckt. Umlagefähig ist nur der Anteil der Wartung; den Rest trägt der Vermieter (Art. 256 Abs. 1 OR). | — |

### Umlagefähig

Heizung, Warmwasser, Kaltwasser, Abwasser, Allgemeinstrom, Hauswart, Lift, Gartenpflege, Schneeräumung, Kehricht, TV/Kabelanschluss, Kaminfeger, sowie eigene Kategorien, die als umlagefähig erfasst sind.

### Nicht umlagefähig

Verwaltung, Reparaturen, Renovation, Liegenschaftssteuer, Hypothekarzinsen, Gebäudeversicherung, Wertvermehrende Investitionen, Schädlingsbekämpfung, Feuerlöscher-Wartung. Diese Kosten trägt der Vermieter. Der Verwaltungsaufwand für die Nebenkosten wird nicht als Rechnung, sondern über die **Verwaltungspauschale** abgerechnet.

---

## KI-Kategorisierung

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Kategorisierung** | Automatischer Vorschlag einer Kategorie für eine Rechnung durch ein Sprachmodell (KI). | `/api/v1/invoices/categorize` |
| **KI-Kategorie** | Von der KI vorgeschlagene Kategorie. | `llm_category_id` Feld |
| **Konfidenz** | Wie sicher die KI bei einem Vorschlag ist (0–100 %), für die Kategorie und für jede ausgelesene Angabe. | `llm_confidence` Feld (0–1) |
| **Auslesen** | Die KI liest Rechnungssteller, Rechnungsnummer, Rechnungsdatum, Fälligkeitsdatum, Leistungszeitraum, Beschreibung und Betrag aus einer hochgeladenen Datei; ihre Werte sind Vorschläge. | — |
| **Vorschlag der KI (Kategorie)** | Einstufung einer neuen Kategorie als umlagefähig oder nicht umlagefähig durch die KI, mit Begründung und Artikel. Nur beim Erfassen; ab Konfidenz 70 %; der Liegenschaftsverwalter entscheidet. | — |
| **Manuell überschrieben** | Der Liegenschaftsverwalter hat die KI-Kategorie geändert. | `was_manually_overridden` Feld |
| **Grund der Änderung** | Begründung, warum die KI-Kategorie überschrieben wurde. | `manual_override_reason` Feld |

---

## Verteilschlüssel

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Verteilschlüssel** | Formel zur Aufteilung der Gebäudekosten auf die einzelnen Wohnungen. | `distribution_keys` Tabelle |
| **Pro Fläche (m²)** | Verteilung proportional zur Fläche. | Vordefiniert, `{area}` |
| **Pro Zimmer** | Verteilung proportional zur Zimmeranzahl. | Vordefiniert, `{rooms}` |
| **Pro Einheit** | Gleichmässige Verteilung auf alle Wohnungen. | Vordefiniert, `{units}` |
| **Heizung (Fläche 70 % / Einheit 30 %)** | Gemischter Schlüssel für Heizkosten: 70 % nach Fläche, 30 % zu gleichen Teilen pro Wohnung. | Vordefiniert, `0.7 * {area} / {area_total} + 0.3 * {units} / {units_total}` |
| **Eigener Verteilschlüssel** | Eigene Formel aus den Bausteinen `{area}`, `{rooms}`, `{units}`, `{volume}` und ihren Summen über alle Wohnungen des Gebäudes (`{area_total}`, `{rooms_total}`, `{units_total}`, `{volume_total}`). Die Formel muss für jede Wohnung des Gebäudes eine Zahl von 0 oder mehr ergeben und für mindestens eine mehr als 0; «Formel testen» und das Speichern prüfen nur vier Beispielwohnungen (#737). Lässt sie sich für ein Gebäude nicht berechnen, verteilt Dwello nicht gleichmässig pro Wohnung, sondern hält den Abrechnungslauf an und lehnt «Neu berechnen» und die berichtigte Abrechnung ab, auch wenn der Verteilschlüssel nur die Veränderung Tankbestand verteilt (#1221, #1323); der Hinweis nennt die erste Wohnung, für die die Formel scheitert, und den Grund (#1315). Eine Abrechnung mit einer solchen Rechnung ist nicht aktuell (#1309). | `formula` Feld |
| **Baustein** | Platzhalter in der Formel eines eigenen Verteilschlüssels für einen Wert der Wohnung: `{area}` (Wohnfläche), `{rooms}` (Zimmeranzahl), `{volume}` (Raumvolumen), `{units}` (1 je Wohnung). Die Summen über das Gebäude (`{area_total}` …) heissen «Summen des Gebäudes» (#737). | `FORMULA_VARIABLES` |
| **Gleichmässig pro Wohnung** | Verteilung einer Rechnung ohne Verteilschlüssel: gleiche Anteile für alle Wohnungen des Gebäudes (wie „Pro Einheit“). | Berechnung |
| **Wohnungsanteil** | Anteil einer Wohnung an den Gebäudekosten gemäss Verteilschlüssel. | Berechnung |

---

## Heizprofil

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Heizrechnung** | Rechnung einer Heizkosten-Kategorie; so nennen sie die Hinweise des Abrechnungslaufs (#451). | `invoices` einer Kategorie mit `is_heating_cost` |
| **Heizprofil** | Monatliche Prozentverteilung der Heizkosten über 12 Monate. | `heating_profiles` Tabelle |
| **Monatsanteil** | Prozent eines Monats im Heizprofil; die zwölf Monatsanteile ergeben 100 % (auf ±0.1 Prozentpunkte genau). | `january_pct` … `december_pct` |
| **Anteil nach Heizprofil** | Summe der Monatsanteile über die Tage, an denen der Mietvertrag läuft, geteilt durch die Summe der Monatsanteile über die abgerechneten Tage (ohne Leistungszeitraum die Abrechnungsperiode, mit Leistungszeitraum dessen Tage in der Periode). Ein angebrochener Monat zählt mit dem Teil seiner Tage (Monatsanteil × Tage / Tage des Monats). Lieferungen (siehe Verbrauch (Heizmaterial)) zählen immer über die ganze Periode, auch ohne Anfangs- oder Endbestand. Gerechnet aus diesen Monatswerten, auf zwei Stellen gerundet wie im PDF: geplant, #232. | `utility_statements.heating_share` (`percent`); an der Abrechnungsposition `period_share` |
| **Tankbestand** | Wert des Heizmaterials im Tank oder Lager (Öl, Flüssiggas, Pellets, Holz) an einem Stichtag, in CHF. | `fuel_stocks` Tabelle |
| **Stichtag** | Tag, für den ein Tankbestand erfasst wird. Der Tankbestand am Tag vor Beginn der Abrechnungsperiode heisst Anfangsbestand, der an ihrem letzten Tag Endbestand. | `reading_date` Feld |
| **Heizmaterial** | Brennstoff der Heizung im Tank oder Lager (Wort aus Art. 8 Abs. 2 VMWG: «Anfangs- und Endbestand von Heizmaterialien»). | — |
| **Veränderung Tankbestand** | Anfangsbestand minus Endbestand des Heizmaterials im Tank oder Lager. Zusammen mit den Lieferungen der Abrechnungsperiode ergibt sie den Verbrauch, der zu den Heizkosten zählt (Art. 5 Abs. 2 lit. a VMWG). Negativ, wenn der Endbestand höher ist als der Anfangsbestand. | Berechnung |
| **Verbrauch (Heizmaterial)** | Anfangsbestand plus Lieferungen in den Tank der Abrechnungsperiode minus Endbestand, in CHF; das wird als Heizkosten abgerechnet (Art. 5 Abs. 2 lit. a VMWG). Lieferungen in den Tank sind nur die Rechnungen der Kategorie des Tankbestands ohne Leistungszeitraum oder mit einem eintägigen (siehe Brennstoff (Kategorie)); die anderen Rechnungen dieser Kategorie gehören nicht zum Verbrauch, sie zählen mit den Tagen ihres Leistungszeitraums in der Periode (#1469). Eine Lieferung zählt ganz in der Abrechnungsperiode ihres Lieferdatums: der Tag ihres Leistungszeitraums, ohne Leistungszeitraum das Rechnungsdatum (#451). Fehlt der Anfangs- oder Endbestand, zählen die Lieferungen der Periode über die ganze Periode, wie eine Rechnung ohne Leistungszeitraum: nach den Mietstagen in der Periode oder nach dem Heizprofil (#1470). Ist für ein Gebäude gar kein Tankbestand erfasst, gibt es keine Kategorie des Tankbestands; dann ist in jeder Brennstoff-Kategorie eine Rechnung mit eintägigem Leistungszeitraum eine Lieferung: Sie zählt ganz in der Abrechnungsperiode ihres Lieferdatums, über die ganze Periode wie eine Rechnung ohne Leistungszeitraum (#1474). Ebenso bei einem Gebäude ohne Tank in einer Abrechnungsperiode, nach deren Tankbestand der Abrechnungslauf nicht fragt: Dort ist in jeder Brennstoff-Kategorie, auch in der des früheren Tankbestands, eine Rechnung mit eintägigem Leistungszeitraum eine Lieferung von Heizmaterial, nicht in einen Tank; abgerechnet wird ihr Einkauf (#1480). Ist für die Abrechnungsperiode ein Tankbestand erfasst, zählt in jeder anderen Brennstoff-Kategorie eine Rechnung mit eintägigem Leistungszeitraum ebenfalls wie eine Lieferung: Sie zählt ganz in der Abrechnungsperiode ihres Lieferdatums, über die ganze Periode nach den Mietstagen oder nach dem Heizprofil. Sie gehört nicht zum Verbrauch aus dem Tank; eine solche Kategorie hat keinen eigenen Tankbestand, abgerechnet wird ihr Einkauf (#1478). | Berechnung |
| **Gebäude ohne Tank** | Merkmal eines Gebäudes: Es hat keinen Tank und kein Lager für Heizmaterial (z.B. Fernwärme, Erdgas aus der Leitung, Wärmepumpe), oder der Tank ist stillgelegt, auch wenn das Gebäude danach Heizmaterial ohne erfassten Tankbestand bezieht (z.B. Pellets oder Holz, deren Bestand nicht erfasst wird). Der Abrechnungslauf fragt dann nicht nach dem Tankbestand, ausser die Abrechnungsperiode hat noch Heizmaterial (Anfangsbestand über 0) oder einen erfassten Tankbestand mit Stichtag in der Periode. In einer Abrechnungsperiode, nach deren Tankbestand er nicht fragt, ist eine Rechnung einer Brennstoff-Kategorie mit eintägigem Leistungszeitraum eine Lieferung über die ganze Periode; abgerechnet wird ihr Einkauf (siehe Verbrauch (Heizmaterial), #1480). In der Oberfläche «Kein Tank oder Tank stillgelegt». | `no_tank` Feld |
| **Vordefinierte Heizprofile** | Mit Dwello gelieferte Heizprofile: Heizung Mittelland, Heizung Bergregion, Heizung Tessin, Heizung + Warmwasser. | `type = 'predefined'` |
| **Eigenes Heizprofil** | Vom Liegenschaftsverwalter erfasstes Profil. | `type = 'custom'` |
| **Quelle der Monatsanteile** | Woher die Monatsanteile eines Heizprofils stammen: bei einem vordefinierten Heizprofil Merkblatt, Herausgeber und Tabelle, bei einem eigenen «Eigenes Profil des Vermieters». Steht im PDF unter der Zeile zum Heizprofil, wie die Abrechnung erstellt wurde (#465). | `heating_profiles.source_de` … `source_en`; `utility_statements.heating_share` (`sources`) |
| **Zähler (Heizung, Warmwasser)** | Gerät in der Wohnung, das den Verbrauch an Wärme oder Warmwasser misst; abgelesen ergibt es den **Zählerstand**. Dwello rechnet nicht nach Zählerständen ab. | — |
| **Heizkostenverteiler** | Kleines Gerät an einem Heizkörper, das den Anteil der Wohnung am Wärmeverbrauch erfasst; kein Zähler. Wer solche Geräte hat, rechnet nach Verbrauch ab, nicht mit Dwello. | — |

---

## Nebenkostenabrechnung

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Nebenkostenabrechnung** | Abrechnung der tatsächlichen Nebenkosten pro Mietvertrag und Abrechnungsperiode, mindestens jährlich (Art. 4 Abs. 1 VMWG). Vergleicht die Akontobeiträge mit dem effektiven Kostenanteil. | `utility_statements` Tabelle |
| **Abrechnungsnummer** | Nummer einer Nebenkostenabrechnung, NK-{Gebäude}-{Jahr}-NNNN; {Gebäude} sind die ersten acht Zeichen der Kennung des Gebäudes, Jahr = Ende der Abrechnungsperiode; laufend je Gebäude und Jahr. Wird nie zweimal vergeben, die Nummer eines gelöschten Entwurfs bleibt eine Lücke. | `statement_number` Feld, Zähler `statement_numbers` |
| **Abrechnungsdatum** | Datum der Nebenkostenabrechnung. Beim Entwurf der Tag der Erstellung; Dwello setzt es auf den Tag, an dem die Abrechnung als versendet markiert wird oder erneut per Brief zugestellt wird (#534). Ab ihm läuft die Zahlungsfrist. Ein Zahlungsdatum davor nimmt Dwello nach einer Bestätigung an, eines vor dem Ende der Abrechnungsperiode nicht. | `statement_date` Feld |
| **Erneut per Brief zustellen** | Aktion auf einer versendeten oder überfälligen Abrechnung, die den Mieter nicht erreicht hat, etwa nach einer unzustellbaren E-Mail. Dwello datiert sie auf den Tag des erneuten Zustellens, rechnet die Zahlungsfrist ab dann (eine spätere bleibt), legt das PDF als Dokument per Brief ab, und der Verlauf nennt beide Wege. Frühere Mahnungen zählen danach nicht mehr (#534). | `POST /statements/:id/redeliver` |
| **Versendetes PDF** | Das PDF einer Abrechnung, wie Dwello es beim Versand als Dokument abgelegt hat (#449). Ändert sich danach die Zahlungsfrist oder die Bemerkung, erstellt Dwello ein **neues PDF**. Das versendete bleibt unverändert, und der Verlauf nennt beide (#524). Nach einem erneuten Zustellen oder einem als versendet markierten neuen PDF gilt das zuletzt versendete; der Verlauf nennt jedes (#965). | Dokument `type = 'statement'`; neues PDF `type = 'new_pdf'` (#968) |
| **Abrechnungslauf** | Erstellt die Abrechnungen einer Periode für ausgewählte Gebäude, mit Heizprofil und Satz der Verwaltungspauschale (für Mietverträge mit vereinbarter Verwaltungspauschale ohne eigenen Satz). | Wizard „Abrechnungen erstellen“ |
| **Abrechnungsperiode** | Zeitraum der Abrechnung (z.B. 01.01.–31.12., 01.07.–30.06., 01.11.–31.10.). Jedes Gebäude hat seine eigene (Kalenderjahr, Juli – Juni, November – Oktober), gewählt beim Erfassen; ab der ersten Abrechnung des Gebäudes bleibt sie fest. Ein Gebäude rechnet nur ganze Abrechnungsperioden ab. Der Abrechnungslauf schlägt die letzte ganze Abrechnungsperiode vor, die die meisten Gebäude haben. | `period_start`, `period_end`; am Gebäude `accounting_period` (`calendar`, `july-june`, `november-october`) |
| **Tage ohne Abrechnung** | Zusammenhängende Tage einer beendeten Abrechnungsperiode, an denen ein Mietvertrag Mietstage hat und die keine seiner Abrechnungen abdeckt. | Berechnung |
| **Abrechnungsposition** | Einzelne Kostenzeile in der Nebenkostenabrechnung (Kategorie, Gesamtbetrag, Mieteranteil). | `utility_statement_line_items` Tabelle |
| **Nebenkosten des Gebäudes** | Summe aller umlagefähigen Rechnungen des Gebäudes in der Abrechnungsperiode. | Berechnung |
| **Kosten des Gebäudes** | Betrag einer Abrechnungsposition für das ganze Gebäude in der Abrechnungsperiode, vor der Verteilung auf die Wohnungen. Eine Rechnung mit Leistungszeitraum zählt mit den Tagen in der Periode, Heizmaterial aus dem Tank mit dem Verbrauch. | Berechnung |
| **Kostenabstimmung** | Vergleich je Gebäude und Abrechnungsperiode: pro Abrechnungsposition die Kosten des Gebäudes nach den heutigen Rechnungen, was die Abrechnungen der Periode (Entwürfe eingeschlossen, ersetzte nicht) den Mietern belasten, ohne Verwaltungspauschale, und die Differenz, die der Vermieter trägt (Leerstand, nicht oder später vereinbarte Kategorien, Tage ausserhalb von Dwello abgerechnet, Nebenkostenpauschale, Mietverträge ohne Abrechnung, Rundung). Verwaltungspauschale und nicht umlagefähige Rechnungen stehen getrennt darunter. In der Vorschau des Abrechnungslaufs und unter «Berichte». Jede Position lässt sich aufklappen und zeigt ihre Rechnungen mit dem Anteil, der in der Abrechnungsperiode zählt. | Berechnung (#1126) |
| **Eigene Nebenkosten** | Summe der Mieteranteile aller Abrechnungspositionen einer Abrechnung, vor der Verwaltungspauschale. Auf der Abrechnung: „Zwischensumme“. | Berechnung |
| **Verwaltungspauschale** | Abgeltung des Aufwands für die Nebenkostenabrechnung: ein Prozentsatz der eigenen Nebenkosten des Mieters. Nur zulässig, wenn im Mietvertrag vereinbart (vereinbarte Verwaltungspauschale; sonst 0 %). Üblich sind bis 3 %; ein höherer Satz muss dem tatsächlichen Aufwand entsprechen (Art. 4 Abs. 3 VMWG). Höchstens 10 % (Plausibilitätsgrenze, kein Rechtssatz). | `management_fee`, `management_fee_percent` |
| **Satz des Abrechnungslaufs** | Prozentsatz der Verwaltungspauschale, den der Liegenschaftsverwalter im Abrechnungslauf wählt (vorgeschlagen aus den Einstellungen); gilt für Mietverträge mit «Ja, zum Satz des Abrechnungslaufs». 0 bis 10 %. | Eingabe im Wizard „Abrechnungen erstellen“ (nicht gespeichert; die Abrechnung hält in `management_fee_percent` den angewandten Satz) |
| **Akontobeiträge** | Summe des im Mietvertrag vereinbarten Akontos während der Mietstage in der Abrechnungsperiode, jeder Betrag für die Monate, in denen er galt; ein angebrochener Monat nach Tagen. Dwello zieht das vereinbarte Akonto ab, nicht das bezahlte; fehlende Zahlungen regelt der Vermieter ausserhalb der Abrechnung. | `total_advance_payments` |
| **Saldo** | Kostenanteil inklusive Verwaltungspauschale minus Akontobeiträge, plus eine übertragene Nachzahlung bzw. minus eine übertragene Rückerstattung der vorherigen Abrechnung; bei einer berichtigten Abrechnung zusätzlich minus, was der Mieter auf die ersetzten Abrechnungen schon bezahlt hat (plus, was der Vermieter schon zurückerstattet hat). Gerundet auf 5 Rappen zugunsten des Mieters. Positiv = Nachzahlung, negativ = Rückerstattung; Saldo 0.00 oder unter dem Mindestbetrag: keine Zahlung, kein Zahlteil. | `balance`, `prior_payments`; Rundung zugunsten des Mieters: geplant (#79) |
| **Bereits bezahlt / Bereits zurückerstattet** | Zeile der berichtigten Abrechnung: was der Mieter auf die ersetzten Abrechnungen schon bezahlt hat; bei einer Rückerstattung «Bereits zurückerstattet», was der Vermieter schon erstattet hat. Wird vom Saldo abgezogen bzw. dazugezählt. Dwello füllt das Feld mit der Summe der festgehaltenen Teilzahlungen vor. In der Mahnung und im PDF einer Abrechnung nach einer Teilzahlung nennt die Zeile «Bereits bezahlt» (bei einer Rückerstattung «Bereits zurückerstattet») diese Summe; auf einer berichtigten Abrechnung heisst sie dort «Bereits bezahlt auf diese Abrechnung». | `prior_payments` |
| **Teilzahlung** | Zahlung auf eine versendete Abrechnung, die kleiner ist als der offene Betrag: vom Mieter auf eine Nachzahlung, vom Vermieter auf eine Rückerstattung. Die Abrechnung bleibt «Versendet» bzw. «Überfällig». Der Rest bleibt fällig und wird ab der ersten Zahlungsfrist weiter gemahnt. | `paid_amount` (Summe), `payments` |
| **Offener Betrag** | Saldo minus die festgehaltenen Teilzahlungen. Die Mahnung, das PDF der Abrechnung nach einer Teilzahlung und ihre QR-Teile nennen ihn. | — |
| **Offene Rückerstattung** | Bei einer Rückerstattung: Saldo minus das, was der Vermieter schon zurückerstattet hat. Das PDF der Abrechnung nach einer Teilrückerstattung nennt sie. | — |
| **Bereits verrechnet mit NK-…** | Zeile der berichtigten Abrechnung: der Saldo der ersetzten Abrechnung, den die nächste versendete Abrechnung schon als Übertrag enthält. Wird wie «Bereits bezahlt» vom Saldo abgezogen bzw. bei einer Rückerstattung dazugezählt. | `paid_amount` der ersetzten Abrechnung, `carried_from_id` der nächsten (#448) |
| **Mindestbetrag** | Fester Betrag von CHF 5.00. Ist der gerundete Saldo kleiner (Nachzahlung oder Rückerstattung), wird er übertragen; auf der Schlussabrechnung gilt kein Mindestbetrag. | geplant (#403) |
| **Übertrag** | Ein Saldo unter dem Mindestbetrag (CHF 5.00), Nachzahlung oder Rückerstattung, wird nicht eingefordert oder ausbezahlt, sondern in der nächsten Abrechnung desselben Mietvertrags verrechnet. Die Schlussabrechnung überträgt nichts weiter; einen Übertrag der vorherigen Abrechnung rechnet sie ein. Verrechnet keine Abrechnung ihn mehr, gleicht der Liegenschaftsverwalter ihn von Hand aus (offener Übertrag). | geplant (#403) |
| **Offener Übertrag** | Ein Übertrag, den keine Abrechnung mehr verrechnet, weil der Mietvertrag in seiner Periode endet, eine spätere versendete Abrechnung einen anderen verrechnet hat oder der Mieter danach alle Nebenkosten pauschal bezahlt. Der Liegenschaftsverwalter fordert ihn ein, verzichtet auf eine Nachzahlung oder zahlt eine Rückerstattung aus, und markiert ihn dann als ausgeglichen. | Aufgabe «Übertrag ausgleichen» (#506) |
| **Von Hand ausgeglichen** | Ein Übertrag, der ausserhalb einer Abrechnung bezahlt, ausbezahlt oder erlassen ist. Keine Abrechnung verrechnet ihn mehr; eine berichtigte Abrechnung rechnet ihn als bezahlt an. | `carry_settled_on` (#506) |
| **Schlussabrechnung** | Nebenkostenabrechnung der Abrechnungsperiode, in der der Mietvertrag endet (Vertragsende zwischen Beginn und Ende der Periode, beide eingeschlossen). Ohne Mindestbetrag: jeder Saldo wird eingefordert oder zurückerstattet; einen Übertrag der vorherigen Abrechnung rechnet sie ein. | Berechnung (#448) |
| **Rundung auf 5 Rappen** | Differenz zwischen dem Saldo und dem Saldo vor Rundung. Gerundet wird nur zugunsten des Mieters: eine Nachzahlung ab-, eine Rückerstattung aufgerundet. Im PDF mit + oder – vom gezeigten Betrag aus: +, wenn er durch die Rundung grösser wird. | Berechnung; zugunsten des Mieters: geplant (#79) |
| **Abgerechnete Tage** | Die Tage, die eine Rechnung in der Abrechnungsperiode abrechnet: ohne Leistungszeitraum die Tage der Abrechnungsperiode, mit Leistungszeitraum dessen Tage innerhalb der Abrechnungsperiode. Rechnen alle Rechnungen einer Abrechnungsposition dieselben Tage ab, sind das die abgerechneten Tage der Position (`billed_days`); sonst gelten sie je Rechnung (`invoice_parts`). | `billed_days`, `invoice_parts` (nicht gespeichert bei einem Mietvertrag über die ganze Periode) |
| **Mietstage der Position** | Anzahl der Tage, an denen der Mietvertrag läuft, innerhalb der abgerechneten Tage einer Rechnung oder Abrechnungsposition. | `position_rental_days`, je Rechnung `invoice_parts` (`days`) |
| **Zeitanteil** | Anteil eines Mietvertrags an einer Abrechnungsposition nach der Zeit: Mietstage der Position geteilt durch die abgerechneten Tage; bei mehreren Rechnungen nach ihren Beträgen für die abgerechneten Tage gewichtet. Heizkosten mit Heizprofil im Abrechnungslauf bei Ein- oder Auszug: je Rechnung der Anteil nach Heizprofil, bei mehreren Rechnungen nach ihren Beträgen gewichtet, ausser die Monate der Abrechnungsperiode haben darin zusammen 0 % (dann nach Tagen). Mieteranteil = Wohnungsanteil × Zeitanteil (im PDF: «Ihr Anteil»). | `period_share` |
| **Nicht aktuelle Abrechnung** | Abrechnung, für deren Abrechnungsperiode seit dem Erstellen Rechnungen erfasst, gelöscht oder so geändert wurden, dass die Abrechnung sie anders abrechnen würde (Betrag oder abgerechnete Tage, Kategorie, Verteilschlüssel, Umlagefähigkeit), oder deren Anfangs- oder Endbestand (Stichtag oder Wert) sich geändert hat. Nicht aktuell ist auch eine Abrechnung, die eine Rechnung abrechnet, deren Verteilschlüssel sich für die Wohnungen des Gebäudes nicht berechnen lässt (#1309); sie lässt sich erst neu berechnen oder berichtigen, wenn der Verteilschlüssel stimmt. Es zählen nur Rechnungen und Tankbestand der Kategorien, die ihr Mietvertrag beim Erstellen vereinbarte, und Rechnungen ohne Kategorie. Ein Entwurf ist auch nicht aktuell, wenn er jetzt einen anderen Übertrag verrechnen würde; der Liegenschaftsverwalter berechnet ihn vor dem Versand neu. Nicht aktuell ist auch eine Abrechnung, wenn seit dem Erstellen eine Wohnung ihres Gebäudes geändert oder gelöscht oder ein Verteilschlüssel ihrer Positionen geändert wurde und die Neuberechnung deshalb einen anderen Saldo oder eine andere Position ergäbe (#1328, #1395); die Kostenabstimmung nennt sie aus diesem Grund nur, wenn sie ein Entwurf ist. Eine versendete, bezahlte oder erledigte Abrechnung berichtigt er, wenn die Neuberechnung den Saldo oder eine Position ihres Mietvertrags ändert oder sich die Abrechnung nicht neu berechnen lässt; sinkt der Saldo dabei nicht, kann er stattdessen «Nicht berichtigen» wählen, bis eine weitere Änderung ein anderes Ergebnis ergibt. Eine ersetzte Abrechnung zählt nicht. Eine gelöschte Rechnung, deren Aufbewahrungsfrist abgelaufen ist, zählt nicht (#1410). In der Oberfläche «nicht aktuell». | Berechnung (`statementChanges`: `changedInvoices`, `fuelStockChanged`, `carryChanged`, `valuesChanged`, `uncalculableKeys`; `correctionDue`) |
| **Berichtigte Abrechnung** | Neue Nebenkostenabrechnung, die eine versendete, bezahlte oder erledigte Abrechnung ersetzt («ersetzt NK-…»). Die alte bleibt unverändert erhalten und erhält den Status «Ersetzt». Was Mieter oder Vermieter auf die ersetzte Abrechnung schon bezahlt haben oder was die nächste Abrechnung schon als Übertrag enthält, wird angerechnet. Forderungen aus der Nebenkostenabrechnung verjähren in der Regel nach fünf Jahren (Art. 128 Ziff. 1 OR); ab wann die Frist läuft, ist nicht einheitlich geklärt. | `replaces_id`, Status `replaced` |
| **Nicht berichtigt** | Entscheid des Liegenschaftsverwalters, eine versendete, bezahlte oder erledigte Abrechnung nicht zu berichtigen, obwohl eine Neuberechnung den Saldo oder eine Abrechnungsposition des Mietvertrags ändern würde. Der Verlauf der Abrechnung hält ihn mit Datum fest; die Aufgabe «Abrechnung berichtigen» erscheint erst wieder, wenn eine weitere Änderung ein anderes Ergebnis gibt. Er ändert die Abrechnung nicht und ist kein Verzicht auf eine Forderung. | `correction_declined` Feld |
| **Mietstage** | Anzahl Tage, die ein Mietvertrag in der Abrechnungsperiode läuft, ab dem Tag nach «Abgerechnet bis», wenn dieses Datum in die Periode fällt. Grundlage für die anteilsmässige Berechnung. | `rental_days` |
| **Leerstand** | Zeit, in der eine Wohnung keinen laufenden Mietvertrag hat. Den Anteil der Nebenkosten dafür trägt der Vermieter (für Heizkosten Art. 7 Abs. 1 VMWG); Dwello rechnet ihn keinem Mieter an. Die Ausnahme von Art. 7 Abs. 2 VMWG wendet Dwello nicht an. | Berechnung |
| **Proration** | Anteilsmässige Berechnung der Nebenkosten bei unterjährigem Ein-/Auszug. | Berechnung |

### Abrechnungsstatus

| Status | Bedeutung |
|--------|-----------|
| **Entwurf** | Abrechnung erstellt, noch nicht versendet. (`draft`) |
| **Versendet** | Abrechnung dem Mieter zugestellt. (`sent`) |
| **Bezahlt** | Nachzahlung oder Rückerstattung vollständig bezahlt: Die festgehaltenen Zahlungen erreichen den Saldo. Das Zahlungsdatum ist der Tag der letzten Zahlung. Lässt sich mit «Zahlung zurücksetzen» zurücknehmen. (`paid`) |
| **Erledigt** | Status einer versendeten Abrechnung, auf die keine Zahlung folgt: Saldo 0.00, oder ein Saldo unter dem Mindestbetrag, der übertragen wird (nicht auf der Schlussabrechnung). Ein übertragener Betrag ist damit nicht bezahlt; er wird mit der nächsten Abrechnung eingefordert oder zurückerstattet; verrechnet keine Abrechnung ihn mehr, gleicht der Liegenschaftsverwalter ihn von Hand aus (offener Übertrag). Kein Zahlungsdatum, keine Mahnung, kein «Zahlung zurücksetzen». (`settled`) |
| **Überfällig** | Versendet und Zahlungsfrist überschritten, auch nach einer Teilzahlung, solange ein offener Betrag bleibt. (`overdue`) |
| **Ersetzt** | Durch eine berichtigte Abrechnung ersetzt; wird nicht gemahnt und zählt nicht als Abrechnung der Periode; Zahlungsdatum und Saldo der ersetzten Abrechnung bleiben erhalten. (`replaced`) |

## Jahresbericht

Begriffe des Jahresberichts auf der Seite «Auswertungen» (#1409, vom Product Owner am 09.11.2026 entschieden).

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Jahresbericht** | Bericht je Gebäude und Kalenderjahr: der vereinbarte Mietertrag und die Kosten, die der Vermieter selbst trägt; auf der Seite «Auswertungen», als CSV und PDF. Er prüft keine Zahlungen und vergleicht nicht mit einem Pauschalabzug. | `GET /api/v1/reports/annual` (#1409) |
| **Mietertrag (Jahresbericht)** | Nettomiete, Zusatzmiete und Nebenkostenpauschale, die die Mietverträge für das Jahr vereinbaren; ein angebrochener Monat nach Tagen. Ohne Akontobeiträge, Nachzahlungen, Rückerstattungen und Verwaltungspauschale. | Berechnung |
| **Nebenkosten, die Sie tragen (Jahresbericht)** | «davon tragen Sie» der Kostenabstimmung der Abrechnungsperiode, die im Jahr endet, je Kategorie. Nicht zu verwechseln mit «Eigene Nebenkosten». | Berechnung |
| **Unterhalt und Verwaltung (Jahresbericht)** | Die nicht umlagefähigen Rechnungen nach Rechnungsdatum, ohne die Kategorien «Hypothekarzinsen» und «Wertvermehrende Investitionen». | Berechnung |
| **Wertvermehrende Investitionen (Jahresbericht)** | Rechnungen der Kategorie «Wertvermehrende Investitionen»; getrennt gezeigt, nicht abziehbar (Art. 34 Bst. d DBG). | Berechnung |

---

## Zahlungsverkehr und Dokumente

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Zahlungsfrist** | Datum, bis zu dem die Abrechnung bezahlt sein muss. Bei einer Rückerstattung das Datum, bis zu dem der Vermieter zurückerstattet (Anzeige: „Rückerstattung bis“). | `payment_deadline` Feld, `payment_deadline_days` Config |
| **Zahlung zurücksetzen** | Nimmt die zuletzt festgehaltene Zahlung einer Abrechnung zurück, auch eine Teilzahlung. Die Teilzahlungen davor bleiben, und der Status wird wieder Versendet bzw. Überfällig. Der Verlauf und das Protokoll halten das Zurücksetzen mit Datum und Betrag der zurückgesetzten Zahlung fest. | `payment_resets` |
| **Zahlungsfrist einer Mahnung** | Datum, bis zu dem der Mieter nach einer Mahnung bezahlen soll; 10 Tage ab dem Datum des Briefs. Die Zahlungsfrist der Abrechnung bleibt unverändert, die Abrechnung bleibt «Überfällig». Die nächste Mahnstufe ist erst möglich, wenn die Mahnung als versendet markiert ist, und ab dem Tag nach ihrer Zahlungsfrist; beim Markieren erstellt Dwello den Brief neu und setzt die Frist ab diesem Tag. | `documents` (Zahlungsfrist des Briefs) |
| **Mahnung** | Vom Liegenschaftsverwalter ausgelöste Zahlungsaufforderung zu einer versendeten Abrechnung. Eine Mahnung einer inzwischen bezahlten oder ersetzten Abrechnung lässt sich nicht mehr als versendet markieren. Nach einer Teilzahlung nennt sie den Betrag der Abrechnung, was bereits bezahlt ist und den offenen Betrag. | `documents` Tabelle |
| **Nicht mehr versenden** | Anzeige bei einer Mahnung «Zu versenden», deren Abrechnung bezahlt oder ersetzt ist, bevor der Brief zur Post ging. Der Brief bleibt unter «Dokumente», zählt aber nicht als «Zu versenden» und lässt sich nicht als versendet markieren. Wird die Zahlung zurückgesetzt, ist er wieder «Zu versenden». Kein eigener Versandstatus. | `notToSend` (`document.service.ts`) |
| **Mahnstufe** | Zahlungserinnerung (1. Stufe), 2. Mahnung, 3. Mahnung. | `reminder_level` Feld |
| **Mahnfrist** | Anzahl Tage nach Ablauf der Zahlungsfrist bis zur Mahnung. | `reminder_after_days` Config |
| **Dokument** | Brief oder E-Mail an einen Mieter (z.B. Mahnung) mit PDF, vom Liegenschaftsverwalter hochgeladene Datei zu einem Mieter, oder das PDF vor der Änderung einer Abrechnung. | `documents` Tabelle |
| **PDF vor der Änderung** | Dokument zu einer Abrechnung, die ohne Dokument des Versands versendet wurde: das gespeicherte PDF, bevor eine Änderung es verwirft, datiert auf seine Erstellung. Ob der Mieter es erhalten hat, ist nicht bekannt. Kein Versand, kein Versandstatus, zählt nicht für Mahnungen. | `documents.type = 'pdf_before_change'` |
| **Dokumente geprüft** | Der Vermieter hat die hochgeladenen Dokumente eines ehemaligen Mieters, die vor dem Vertragsende seines letzten Mietvertrags hochgeladen wurden, durchgesehen und gelöscht, was er nicht mehr braucht. Dwello speichert den Tag am letzten Mietvertrag und nennt die Aufgabe in der Übersicht nicht mehr. Ändert sich das Vertragsende, fällt die Prüfung weg. | `documents_checked_on` Feld |
| **Hochgeladenes Dokument** | Datei, die der Liegenschaftsverwalter zu einem Mieter ablegt, z.B. Übergabeprotokoll oder Betreibungsauszug. | `documents.type = 'upload'` |
| **Ausweiskopie** | Kopie eines amtlichen Ausweises des Mieters, als hochgeladenes Dokument abgelegt. | `documents.type = 'upload'` |
| **Versandstatus** | Zu versenden (`to_send`, Brief noch zu verschicken) oder Versendet (`sent`). | `status` Feld |

---

## QR-Rechnung (Schweizer Zahlungsstandard)

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **QR-Rechnung** | Schweizer Standard-Zahlungsbeleg gemäss ISO 20022. Enthält QR-Code mit allen Zahlungsinformationen. | PDF-Generierung |
| **Zahlteil** | Abtrennbarer Teil der QR-Rechnung mit QR-Code und Zahlungsinformationen. | PDF-Komponente |
| **Empfangsschein** | Teil der QR-Rechnung links neben dem Zahlteil, den der Zahlende als Quittung behält (Begriff der SIX). | PDF-Komponente |
| **QR-Referenz** | Eindeutige Referenznummer auf der QR-Rechnung zur Zahlungszuordnung. | `qr_bill_reference` |
| **IBAN** | Internationale Bankkontonummer des Kontos, auf das die Mieter Nachzahlungen überweisen; das Konto gehört dem Kontoinhaber. | `iban` Config |
| **Zahlungsempfänger** | Wer auf der QR-Rechnung unter «Konto / Zahlbar an» steht: der Kontoinhaber; das Land folgt aus der PLZ (9485–9498 Liechtenstein, sonst Schweiz). | `creditor*` in `QRBillData` |
| **Kontoinhaber** | Person oder Firma, der das Konto der IBAN gehört; steht auf der QR-Rechnung von Abrechnung und Mahnung unter «Konto / Zahlbar an» (Zahlteil und Empfangsschein) und im QR-Code als Zahlungsempfänger. Solange «Kontoinhaber ist der Absender» gesetzt ist, ist es der Absender mit seiner Firmenadresse. Sonst hat er eigene Angaben: Name, Strasse und Hausnummer, PLZ und Ort (Schweiz oder Liechtenstein, Land aus der PLZ). Mit einer IBAN sind dann Name, PLZ und Ort Pflicht. | `account_holder_name`, `account_holder_address`, `account_holder_postal_code`, `account_holder_city` Config |

---

## Schweizer Mietrecht

| Begriff | Definition |
|---------|-----------|
| **Obligationenrecht (OR)** | Schweizer Bundesgesetz, das die Mietvertragsbestimmungen regelt. Insbesondere Art. 257a-257b OR für Nebenkosten. |
| **Verordnung über die Miete (VMWG)** | Bundesratsverordnung (SR 221.213.11, amtlich «Verordnung über die Miete und Pacht von Wohn- und Geschäftsräumen»); regelt unter anderem Nebenkostenabrechnung, Verwaltungskosten und Heizkosten (Art. 4–8 VMWG). |
| **Umlagefähige Nebenkosten** | Kosten einer umlagefähigen Kategorie. Bezahlen muss der Mieter sie nur, wenn sie zu den vereinbarten Nebenkosten seines Mietvertrags gehören. |
| **Datenschutzgesetz (DSG)** | Schweizer Datenschutzgesetz. Relevant für die Verarbeitung von Mieterdaten. |
| **Betreiber** | Person oder Firma, die eine Dwello-Installation auf einem Server einrichtet und betreibt: der Vermieter selbst oder ein Anbieter in seinem Auftrag. Name, Adresse und Kontakt aus `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_CONTACT`. Verantwortlich für die Anmeldung, das Protokoll des Servers und die Cookies; für die erfassten Daten nur Auftragsbearbeiter, wenn er nicht der Vermieter selbst ist. Die Texte der Sicherung an den Liegenschaftsverwalter (#718) nennen ihn «die Person, die Dwello betreut»; die übrigen Texte und die Datenschutzerklärung (Rolle nach DSG) sagen weiter «Betreiber»; für den Fall, dass er Dwello selbst betreut, steht dabei «Betreuen Sie Dwello selbst, finden Sie das Vorgehen in der Installationsanleitung.» mit einem Link auf `docs/installation.md` online (auf dem Notfallblatt als ausgeschriebene Adresse) (#860). |
| **Verantwortlicher (DSG)** | Wer über Zweck und Mittel der Bearbeitung von Personendaten entscheidet (Art. 5 Bst. j DSG). Für die Daten, die in Dwello erfasst werden, auch die der Mieter, der Vermieter; für Anmeldung, Protokoll des Servers und Cookies der Betreiber. |
| **Auftragsbearbeiter (DSG)** | Wer Personendaten im Auftrag des Verantwortlichen bearbeitet (Art. 5 Bst. k DSG), etwa ein Anbieter, der Dwello für den Vermieter betreibt. |
| **Protokoll des Servers** | Aufzeichnung des Servers über Anmeldungen, Verlängerungen der Sitzung und Abmeldungen, mit Kennung des Kontos und E-Mail-Adresse, sowie über Fehler; auf einer frischen Installation steht darin auch der Einrichtungscode; nur der Betreiber liest es, er bestimmt die Aufbewahrung. Nicht zu verwechseln mit dem Protokoll unter «Einstellungen». |
| **Konto mit Passwort** | Zugang zu einer Dwello-Installation mit E-Mail-Adresse und Passwort, ohne Anbieter wie Google. Der Liegenschaftsverwalter legt es bei der Einrichtung mit dem Einrichtungscode an, ein Benutzer über den Einladungslink; ein vergessenes Passwort setzt er über einen neuen Einladungslink neu, oder der Betreiber setzt es mit einem Befehl auf dem Server zurück (#1527). Dwello speichert das Passwort nur als Argon2id-Hash; die Kopfzeile zeigt die E-Mail-Adresse. Nicht zu verwechseln mit der Anmeldung über einen Anbieter. Code: Tabelle `local_accounts` (#576). |
| **Sperre (Anmeldung)** | Nach 5 Fehlversuchen ist die Anmeldung mit Passwort 15 Minuten gesperrt; die Anmeldeseite nennt die Uhrzeit, bis zu der sie gilt. Der Befehl des Betreibers hebt sie auf, eine erfolgreiche Anmeldung setzt die Zahl der Fehlversuche zurück. Jeder Fehlversuch und jede Sperre kommt mit der eingetippten E-Mail-Adresse ins Protokoll des Servers. Code: `local_accounts.locked_until` (#576). |
| **Einrichtung** | Seite «Dwello einrichten», die eine frische Installation (ohne Konto mit Passwort und ohne Anbieter wie Google) jedem Besucher zeigt. Dort legt der Liegenschaftsverwalter mit dem Einrichtungscode das Konto mit Passwort an und ist danach angemeldet. Besteht ein Konto, führt sie zur Anmeldung. Code: `/setup` (#577). |
| **Einrichtungscode** | Zufälliger Code, den Dwello bei jedem Start erzeugt, solange kein Konto mit Passwort besteht, und ins Protokoll des Servers schreibt (`docker logs dwello-backend`). Nur wer ihn kennt, kann bei der Einrichtung das Konto anlegen; es gilt der zuletzt erzeugte (#577). |
| **Sicherung** | Verschlüsselte Kopie der ganzen Datenbank (auch Belege und Dokumente) und der Schlüssel, die Dwello jeden Tag und vor jedem Update im Ordner `backups` neben `docker-compose.prod.yml` anlegt. Dwello behält die jüngste jedes Tages der letzten 7 Tage und je eine pro Monat während 12 Monaten. In Code und Architekturtexten «Backup». Nicht zu verwechseln mit dem Export oder Download einer Datei (#718, #860). |
| **Export aller Daten** | ZIP-Datei, die ein Administrator unter «Einstellungen» › «Alle Daten exportieren» herunterlädt. Sie enthält alle Daten in Dwello, als Datendatei (JSON) und als Tabellen (CSV), mit Belegen, Dokumenten, PDF der Abrechnungen und Mietverträge und dem Protokoll, ohne Gelöschtes. Jeder Export kommt ins Protokoll; Dwello liest ihn nicht wieder ein. Nicht zu verwechseln mit der Sicherung und dem Export eines Mieters (#496). |
| **Datendatei** | «daten.json» im Export aller Daten und im Export eines Mieters, dieselben Daten mit ihren Beziehungen, für ein anderes Programm (#496). |
| **Export eines Mieters** | ZIP-Datei, die ein Administrator auf der Seite eines Mieters unter «Daten des Mieters» herunterlädt: alles, was Dwello über diesen Mieter speichert (Kontaktdaten, Mietverträge, Abrechnungen, Mahnungen und Dokumente), mit einer Datendatei. Für die Herausgabe der Daten an den Mieter (Art. 28 DSG). Nicht zu verwechseln mit dem Export aller Daten (#435). |
| **Wiederherstellungscode** | Code aus 6 Gruppen zu 4 Zeichen, aus dem der Schlüssel der Sicherungen entsteht. Dwello zeigt ihn beim Einrichten der Sicherung; der Liegenschaftsverwalter gibt ihn zur Bestätigung erneut ein, erst dann sichert Dwello. Ein neuer Code gilt für Sicherungen ab dann; ältere bleiben nur mit dem alten lesbar. Nicht zu verwechseln mit dem Einrichtungscode (#718, #860). |
| **Notfallblatt** | PDF in der Sprache des Liegenschaftsverwalters mit Wiederherstellungscode, Datum, Adresse der Installation, Ort der Sicherungen und dem Vorgehen im Notfall, zum Ausdrucken und getrennten Aufbewahren (#718, #860). |
| **Wiederherstellung** | Einspielen einer Sicherung durch den Betreiber mit einem Befehl, der den Wiederherstellungscode verlangt. Ersetzt Daten und Schlüssel; danach laufen spätere Migrationen (#718, #860). |
| **Update** | Einspielen einer neuen Version von Dwello (Frontend und Backend, nicht PostgreSQL, Ollama, Caddy), das der Liegenschaftsverwalter nach einer Bestätigung startet. Schritte: Sichern, Herunterladen, Neu starten. Dwello sichert vor jedem Update; gelingt die Sicherung nicht, startet das Update nicht, und es ändert sich nichts. Schlägt es danach fehl, läuft die bisherige Version weiter, oder der Betreiber stellt die Sicherung von vor dem Update wieder her. Nur mit eingerichteter Sicherung (#1453, #1454, #1457). |
| **Suche nach neuen Versionen** | Einstellung unter «Einstellungen» › «Updates». Ist sie eingeschaltet, fragt Dwello einmal am Tag GitHub nach der neuesten Version. Ausgeschaltet geht keine Anfrage hinaus, und Dwello vergisst die bekannte Version (#1453, #1454). |
| **Hinweis zur neuen Version** | Zeile oben auf jeder Seite nach der Anmeldung, solange eine neuere Version bekannt ist. «Später» blendet sie bis zur nächsten Anmeldung aus (#1453, #1454). |
| **KI-Modell** | Sprachmodell, mit dem die lokale KI (Ollama) Rechnungen kategorisiert und ausliest. Fehlt es, lädt Dwello es von Ollama herunter (rund 6 GB): beim Start, wenn der Liegenschaftsverwalter die lokale KI wählt, und wenn er es unter «Einstellungen» › «KI» erneut herunterlädt. Bis dahin erfasst der Liegenschaftsverwalter Rechnungen von Hand. Nicht zu verwechseln mit einem Anbieter der KI ausserhalb des Servers. |
| **KI-Einstellung** | Wahl unter «Einstellungen» › «KI», welche KI Rechnungen kategorisiert und ausliest: lokale KI, KI eines Anbieters oder keine KI. Sie gilt ab der nächsten Rechnung. Hat der Betreiber Umgebungsvariablen gesetzt, gelten diese, und die Seite ist gesperrt. Jeder Wechsel steht im Protokoll. Code: Tabelle `ki_settings` (#580). |
| **Zugangsschlüssel für KI-Programme** | Geheimer Schlüssel, den der Liegenschaftsverwalter unter «Einstellungen» › «Zugangsschlüssel für KI-Programme» mit einem Namen erstellt und einem KI-Programm seiner Wahl (etwa Claude Desktop) gibt. Damit liest das Programm über den MCP-Server von Dwello seine Daten, ändert aber nichts und erhält keine Dokumente, Belege oder PDFs. Dwello zeigt den Schlüssel nur beim Erstellen und speichert ihn nur umgerechnet (Hash). Er gilt bis zum Kalendertag 90 Tage nach dem Erstellen und lässt sich jederzeit widerrufen. Erstellen, Widerrufen, Ablauf und jeder Abruf stehen im Protokoll. Nicht zu verwechseln mit dem API-Schlüssel eines Anbieters der KI. Code: Tabelle `access_keys`, Pfad `/mcp` (#817). |
| **KI-Programm** | Programm ausserhalb von Dwello, etwa Claude Desktop, dem der Liegenschaftsverwalter einen Zugangsschlüssel für KI-Programme gibt, damit es seine Daten liest. Sein Anbieter bearbeitet die Daten nach eigenen Regeln. Nicht zu verwechseln mit der KI, die Rechnungen kategorisiert (KI-Einstellung, Anbieter der KI) (#942). |
| **Lokale KI** | KI auf dem Server des Betreibers (Ollama) mit dem KI-Modell. Rechnungen verlassen den Server nicht. Die Oberfläche sagt «Lokale KI auf diesem Server». |
| **Anbieter der KI** | Firma, deren KI über ihre Adresse Rechnungen und Kategorien erhält. Der Liegenschaftsverwalter nennt Name und Land und bestätigt die drei Punkte zum Datenschutz; die Datenschutzerklärung nennt beide, unabhängig von der Adresse. Nicht zu verwechseln mit einem Anbieter für die Anmeldung (Google) oder einem Anbieter, der Dwello betreibt (Betreiber). |
| **Adresse der KI** | Internetadresse (OpenAI-kompatibel), unter der der Anbieter der KI Anfragen annimmt. |
| **API-Schlüssel** | Geheimer Schlüssel aus dem Konto beim Anbieter der KI. Dwello speichert ihn verschlüsselt, zeigt ihn nie wieder an und schickt ihn nur an die Adresse, für die er gespeichert wurde. |
| **Verbindung prüfen** | Testanfrage ohne erfasste Daten (ein festes Testbild und ein fester Text) an die Adresse der KI. Sie meldet, ob der Schlüssel gilt, die Adresse antwortet und das Modell Bilder liest. |

---

## Einstellungen

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Verwaltungspauschale** | Einstellung: Satz, den der Abrechnungslauf vorschlägt. | `management_fee_pct` Config |
| **Standard-Heizprofil** | Vorgeschlagenes Heizprofil für den Abrechnungslauf. | `default_heating_profile_id` Config |
| **Standard-Verteilschlüssel** | Vorgeschlagener Verteilschlüssel für neue Rechnungen. | `default_distribution_key_id` Config |
| **Firmenname** | Name des Liegenschaftsverwalters/der Verwaltungsfirma. | `company_name` Config |
| **Firmenadresse** | Firmenname, Adresse, PLZ und Ort des Liegenschaftsverwalters für den Kopf von Abrechnungen und Mahnungen und, solange der Kontoinhaber der Absender ist, für die QR-Rechnung. Mit einer IBAN sind Firmenname, PLZ und Ort Pflicht. | `company_name`, `company_address`, `company_postal_code`, `company_city` Config |
| **Absender** | Block «Absender» der Einstellungen: Firmenname, Firmenadresse, Telefon und E-Mail des Liegenschaftsverwalters; steht im Kopf und im Gruss jeder Abrechnung und jeder Mahnung. | `company_*` Config |
| **Protokoll** | Liste unter «Einstellungen», die mit Datum und Uhrzeit Anmeldungen und Änderungen festhält, die Abrechnungen beeinflussen (Verwaltungspauschale, Umlagefähigkeit von Kategorien und Rechnungen, zurückgesetzte Zahlungen, berichtigte Abrechnungen), ausserdem jeden Wechsel der KI mit Anbieter und Land (#580), das Erstellen, Widerrufen und Ablaufen eines Zugangsschlüssels für KI-Programme und jeden Abruf eines KI-Programms mit der Art der abgefragten Daten und dem Namen des Schlüssels, ohne Inhalte (#817), ausserdem jeden Export aller Daten (#496). Einträge bleiben, bis der Liegenschaftsverwalter sie löscht. Nicht zu verwechseln mit dem Protokoll des Servers und dem Übergabeprotokoll. | `audit_log` Tabelle |

---

## Benutzer und Rollen

| Begriff | Definition | Code / Schema |
|---------|-----------|---------------|
| **Benutzer** | Person, die sich bei einer Dwello-Installation anmelden darf, mit E-Mail-Adresse, Rolle und Status (aktiv oder deaktiviert). Ein Administrator fügt Benutzer unter «Einstellungen» › «Benutzer» hinzu; die Person meldet sich unter dieser Adresse mit dem Konto mit Passwort an, dessen Passwort sie über den Einladungslink festlegt, oder über Google, wenn der Betreiber die Adresse in `ALLOWED_EMAILS` zugelassen hat. Das Konto der Einrichtung, die Benutzer einer bestehenden Installation und eine zugelassene Adresse, die sich anmeldet, ohne in der Liste zu stehen, sind Administratoren; Besucher der öffentlichen Demo werden bei ihrer ersten Anmeldung Verwalter. Fachlich ist jeder Benutzer Liegenschaftsverwalter; die Rolle bestimmt, was er in Dwello darf. Nicht zu verwechseln mit dem Betreiber. | `users` Tabelle (#1527) |
| **Rolle** | Was ein Benutzer in Dwello darf: Administrator oder Verwalter. Jeder Benutzer hat genau eine Rolle, die ein Administrator ändert. Die Oberfläche zeigt nur, was die Rolle erlaubt; das Backend lehnt alles andere ab. | `users.role` (`'administrator'` \| `'manager'`) |
| **Administrator** | Rolle, die alles darf, was ein Verwalter darf, und dazu Benutzer hinzufügt, ihre Rolle ändert, sie deaktiviert, wieder aktiviert und entfernt, den Export aller Daten und den Export eines Mieters herunterlädt, Dwello aktualisiert und die Einstellungen «Absender und Konto», «KI», «Zugangsschlüssel für KI-Programme», Sicherung, «Updates» und «Protokoll» öffnet (#1533). Es gibt immer mindestens einen aktiven Administrator: Der letzte lässt sich weder deaktivieren noch eine andere Rolle geben. | `role = 'administrator'` |
| **Verwalter** | Rolle für die tägliche Arbeit: erfasst, ändert und löscht Gebäude, Wohnungen, Mieter, Mietverträge, Rechnungen, Abrechnungen und Dokumente, versendet Abrechnungen und Mahnungen und ändert Kategorien, Verteilschlüssel und Heizprofile. Keine Benutzerverwaltung, keine Exporte. Besucher der öffentlichen Demo sind Verwalter. Nicht zu verwechseln mit dem Liegenschaftsverwalter, dem fachlichen Akteur, der jede Rolle haben kann. | `role = 'manager'` |
| **Deaktivierter Benutzer** | Benutzer, dem ein Administrator den Zugang entzogen hat. Er bleibt in der Liste, bis ein Administrator ihn entfernt, und lässt sich wieder aktivieren; seine offenen Sitzungen enden bei seiner nächsten Anfrage, und jede Anmeldung wird abgelehnt. In der Oberfläche «deaktiviert». | `users.active = false` |
| **Einladungslink** | Link, den Dwello beim Hinzufügen eines Benutzers und auf Wunsch eines Administrators erstellt. Der Administrator kopiert ihn und gibt ihn der Person; Dwello versendet ihn nicht. Er gilt 7 Tage und nur einmal, und ein neuer Link ersetzt den früheren. Wer ihn öffnet, legt das Passwort des Kontos mit Passwort für diese Adresse fest, auch ein neues, wenn er es vergessen hat, und ist danach angemeldet. Dwello zeigt ihn nur beim Erstellen und speichert ihn nur als Hash. | `users.invitation_hash` (#1527) |

---

## Mehrsprachigkeit

Die Oberfläche gibt es auf Deutsch, Französisch, Italienisch und Englisch (Deutsch ist Standard). Jeder Mieter hat eine **Sprache** (`language`, Standard Deutsch), festgelegt im Mieterformular und auf der Mieterseite angezeigt. Die Nebenkostenabrechnung (PDF) wird in dieser Sprache erstellt, die Mahnungen ebenfalls (geplant, #106).

| Kürzel | Sprache |
|--------|---------|
| `de` | Deutsch |
| `fr` | Französisch |
| `it` | Italienisch |
| `en` | Englisch |
