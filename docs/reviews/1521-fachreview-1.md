# Fachreview #1521 Übergabeprotokoll, Runde 1

Gegenstand: `tests/e2e/features/handover-protocol.feature` (Commit 7a5a537, Worktree `review-1521-fach`) und der Entwurf des Aufrufers (Punkte 1–5).
Rechtsquelle: OR, Fedlex-Fassung Stand 1. Oktober 2026 (`eli/cc/27/317_321_377/20261001`, de/fr/it).

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| V-1 | Verwalter | Major | Ohne dritten Zustand «nicht vorhanden» bestätigt das unterschriebene PDF Teile, die es nicht gibt (Geschirrspüler, Spiegelschrank, Balkon), als «in Ordnung». |
| V-2 | Verwalter | Major | In der Standardliste fehlen Nebenräume (Balkon/Sitzplatz, Keller/Estrich), Storen, Abdeckung, Reinigung und Briefkasten. Genau diese Punkte vergessen ungeübte Vermieter, und #1513 will das verhindern. |
| M-1 | Mietrecht | Major | Der Satz zu Art. 267a OR im Entwurf behauptet, die Meldung sei «am Übergabetag» erfolgt. Das stimmt nur, wenn der Mieter das Protokoll an diesem Tag erhält. Es fehlt der Hinweis, was der Vermieter sonst tun muss. Die Beschreibung des Mangels muss Pflicht sein. |
| M-2 | Mietrecht | Major | Der Mieter unterschreibt unter «Mieter haftet» ohne Platz für Einwände. Die Unterschrift lässt sich deshalb als Anerkennung der Haftung lesen. Es fehlen «Bemerkungen des Mieters» und der Satz, dass die Haftung die Beurteilung des Vermieters ist. |
| V-3 | Verwalter | Minor | Die Zimmeranzahl muss jene am Übergabetag sein (`apartments.earlier_sizes`, #1301), nicht die heutige. Fix: Wert für den Übergabetag nehmen, Unit-Test mit Umbau. |
| V-4 | Verwalter | Minor | Ausser auf der Mieterseite steht «hochgeladen» auch auf `/documents` (`documents_uploaded_to`, `src/routes/documents/DocumentItem.svelte:35`) und im Hinweis `tenants_former_documents_text` («haben Sie hochgeladen: {titles}»). Fix: Variante «erstellt» auch auf `/documents` (Key `documents_handover_created_to` unten). Den Hinweis zur Aufbewahrung wie entworfen beibehalten, er rät ohnehin, Übergabeprotokolle zu behalten. |
| V-5 | Verwalter | Minor | Die Vorgabe für «Anwesend» enthält nur den Mieter. In der Praxis stehen alle Anwesenden im Protokoll, auch der Vermieter oder seine Vertretung. Fix: Vorgabe «{Mieter}, {Absender aus den Einstellungen}». |
| V-6 | Verwalter | Minor | Ein Mangel, der schon beim Einzug bestand, ist beim Auszug weder Abnützung noch Haftung des Mieters. Die Auswahl «Mieter haftet» / «normale Abnützung» ist entschieden (#1513, Punkt 4). Fix: Hilfetext, siehe `handover_liability_help`. |
| V-7 | Verwalter | Minor | `documents.contract_id` darf beim Löschen eines Mietvertrags nicht mitlöschen (andere Fremdschlüssel auf `rental_contracts` haben `cascade`, `backend/src/db/schema.ts:195,208`). Das Auszugsprotokoll braucht es für Art. 256a OR und für das Mietzinsdepot. Fix: `on delete set null` und ein Test. |

## Details zu Blocker/Major

### V-1 «nicht vorhanden»
- Beleg: Entwurf Punkt 3 lässt offen, ob fehlende Teile «in Ordnung» bleiben. Beide Parteien unterschreiben das PDF als Beweis des Zustands. Ein «in Ordnung» bei einem fehlenden Geschirrspüler ist eine falsche Angabe. Beim nächsten Auszug kann der Vermieter dann ein «fehlendes Teil» rügen, das es nie gab.
- Fix: Drei Zustände je Teil: «in Ordnung» (Vorgabe), «Mangel», «nicht vorhanden». Im PDF erscheint «nicht vorhanden» ohne Bemerkung. Ein ganzer Raum lässt sich nicht ausblenden: Bei Balkon oder Keller ohne Gegenstück setzt der Vermieter dessen zwei bis drei Teile auf «nicht vorhanden». Das hält die Bedienung einfach. In der Tabelle unten steht «nicht vorhanden» mit Übersetzungen.

### V-2 Standardliste (Entscheid, Texte unten)
- Beleg: In der Schweizer Praxis (Formulare HEV, Mieterverband, Verwaltungen) gehören Keller/Estrich und Balkon/Sitzplatz zum Mietobjekt. Auch die Storen werden geprüft, ebenso die Reinigung (Auszug) und der Briefkasten. Ein dort nicht gemeldeter Mangel ist nach Art. 267a Abs. 2 OR verloren, siehe M-1.
- Entscheid zur Zimmeranzahl: n = abgerundete Zimmeranzahl am Übergabetag (3.5 → Zimmer 1–3, 1.0 und 1.5 → Zimmer 1). Das halbe Zimmer ist nach Schweizer Zählweise meist Wohnküche, Essplatz oder Korridorfläche, kein eigener Raum. Es steckt in «Küche» bzw. «Eingang und Korridor». Das Wohnzimmer zählt zur Zimmeranzahl und ist eines der «Zimmer n»; die Räume nicht als Wohn- oder Schlafzimmer benennen.
- Fix: die Liste a) unten. Ein zweites Bad oder ein separates WC hält der Vermieter unter «Weitere Bemerkungen» fest. Ein «Raum hinzufügen» ist für ein MVP nicht nötig.

### M-1 Meldung nach Art. 267a OR
- Fedlex, Art. 267a OR (Stand 1.10.2026): «1 Bei der Rückgabe muss der Vermieter den Zustand der Sache prüfen und Mängel, für die der Mieter einzustehen hat, diesem sofort melden. 2 Versäumt dies der Vermieter, so verliert er seine Ansprüche, soweit es sich nicht um Mängel handelt, die bei übungsgemässer Untersuchung nicht erkennbar waren. 3 Entdeckt der Vermieter solche Mängel später, so muss er sie dem Mieter sofort melden.»
- Warum falsch: Entwurf Punkt 4 lässt das PDF sagen, die Mängel seien «am Übergabetag gemeldet». Gemeldet ist aber erst, was der Mieter erhält. Fehlt der Mieter bei der Rückgabe oder geht er ohne Exemplar, wäre der Satz falsch. Der Vermieter würde sich dann darauf verlassen und die Frist verpassen. Ein Mangel ohne Beschreibung ist keine genügende Meldung, denn der Mieter muss erkennen, wofür er haften soll.
- Fix:
  - PDF: Der Satz nennt kein Datum (`handoverPdf.noteMoveOut`) und erwähnt Abs. 3.
  - Seite Auszug: Ein Hinweis sagt, was zu tun ist: Exemplar sofort übergeben, sonst sofort eingeschrieben senden (`handover_move_out_hint`).
  - «Mangel beschreiben» ist Pflicht bei Einzug und Auszug.
  - «Mieter haftet» / «normale Abnützung» ist beim Auszug Pflicht, ohne Vorauswahl. Der Entwurf ist hier richtig.
  - Im Szenario bleibt «Art. 267a OR» stehen. Die PDF-Texte schreiben Artikel mit normalen Leerzeichen (`backend/src/services/pdf-texts/de.ts:154`), daher passt `steht im PDF`.

### M-2 Unterschrift und Einwände des Mieters
- Beleg: Entwurf Punkt 4 sieht unter der Tabelle mit «Mieter haftet» nur die Unterschriftszeilen vor. Art. 267 Abs. 1 OR (Stand 1.10.2026): «Der Mieter muss die Sache in dem Zustand zurückgeben, der sich aus dem vertragsgemässen Gebrauch ergibt.» Ob ein Schaden über diesen Gebrauch hinausgeht, ist eine Wertung des Vermieters. Unterschreibt der Mieter ohne Vorbehalt, kann man das als Anerkennung lesen. Die gängigen Schweizer Formulare haben deshalb ein Feld für Bemerkungen des Mieters. Dwello sollte neutral bleiben und dem Mieter weder eine Anerkennung vordrucken noch eine absprechen.
- Fix: Das PDF bekommt vor den Unterschriften das Feld «Bemerkungen des Mieters» mit leeren Zeilen und den Satz `handoverPdf.signatureConfirm`. Beim Auszug kommt zusätzlich `handoverPdf.signatureAssessment` dazu. Optional ein Szenario-Schritt `Und steht im PDF "Bemerkungen des Mieters"`.

## a) Standardräume und Teile

Reihenfolge der Räume: Eingang und Korridor, Küche, Bad und WC, Zimmer 1 … n, Balkon oder Sitzplatz, Keller oder Estrich, Ganze Wohnung. Jeder Teil hat die Zustände «in Ordnung» / «Mangel» / «nicht vorhanden».

| key | de | fr | it | en |
|---|---|---|---|---|
| handover_room_entrance | Eingang und Korridor | Entrée et couloir | Ingresso e corridoio | Entrance and hallway |
| handover_room_kitchen | Küche | Cuisine | Cucina | Kitchen |
| handover_room_bathroom | Bad und WC | Salle de bains et WC | Bagno e WC | Bathroom and toilet |
| handover_room_numbered | Zimmer {n} | Pièce {n} | Locale {n} | Room {n} |
| handover_room_balcony | Balkon oder Sitzplatz | Balcon ou terrasse | Balcone o terrazza | Balcony or patio |
| handover_room_cellar | Keller oder Estrich | Cave ou galetas | Cantina o solaio | Cellar or attic |
| handover_room_general | Ganze Wohnung | Tout l’appartement | Tutto l’appartamento | Whole apartment |
| handover_item_walls | Wände und Decke | Murs et plafond | Pareti e soffitto | Walls and ceiling |
| handover_item_floor | Boden | Sol | Pavimento | Floor |
| handover_item_windows | Fenster und Storen | Fenêtres et stores | Finestre e tapparelle | Windows and blinds |
| handover_item_doors | Türen | Portes | Porte | Doors |
| handover_item_electrics | Steckdosen, Schalter und Lampen | Prises, interrupteurs et lampes | Prese, interruttori e lampade | Sockets, switches and lights |
| handover_item_stove | Herd und Backofen | Cuisinière et four | Piano di cottura e forno | Hob and oven |
| handover_item_fridge | Kühlschrank | Réfrigérateur | Frigorifero | Fridge |
| handover_item_dishwasher | Geschirrspüler | Lave-vaisselle | Lavastoviglie | Dishwasher |
| handover_item_hood | Dampfabzug | Hotte de ventilation | Cappa aspirante | Extractor hood |
| handover_item_sink | Spülbecken und Armaturen | Évier et robinetterie | Lavello e rubinetteria | Sink and taps |
| handover_item_worktop | Abdeckung | Plan de travail | Piano di lavoro | Worktop |
| handover_item_cupboards | Schränke | Armoires | Armadi | Cupboards |
| handover_item_washbasin | Lavabo | Lavabo | Lavabo | Washbasin |
| handover_item_toilet | WC | WC | WC | Toilet |
| handover_item_shower | Dusche oder Badewanne | Douche ou baignoire | Doccia o vasca da bagno | Shower or bath |
| handover_item_taps | Armaturen | Robinetterie | Rubinetteria | Taps |
| handover_item_mirror_cabinet | Spiegelschrank | Armoire de toilette | Armadietto a specchio | Mirror cabinet |
| handover_item_railing | Geländer | Garde-corps | Ringhiera | Railing |
| handover_item_cleaning | Reinigung | Nettoyage | Pulizia | Cleaning |
| handover_item_letterbox | Briefkasten | Boîte aux lettres | Buca delle lettere | Letterbox |

Zuordnung der Teile:
- Eingang und Korridor sowie jedes Zimmer {n}: walls, floor, windows, doors, electrics.
- Küche: dieselben fünf, dazu stove, fridge, dishwasher, hood, sink, worktop, cupboards.
- Bad und WC: walls, floor, windows, doors, electrics, washbasin, toilet, shower, taps, mirror_cabinet.
- Balkon oder Sitzplatz: floor, railing.
- Keller oder Estrich: walls, floor, doors.
- Ganze Wohnung: cleaning, letterbox.

## b) PDF-Texte

| key | de | fr | it | en |
|---|---|---|---|---|
| handoverPdf.titleMoveIn | Übergabeprotokoll Einzug | Procès-verbal de remise – entrée | Verbale di consegna – entrata | Handover report – move-in |
| handoverPdf.titleMoveOut | Übergabeprotokoll Auszug | Procès-verbal de remise – sortie | Verbale di consegna – uscita | Handover report – move-out |
| handoverPdf.landlord | Vermieter | Bailleur | Locatore | Landlord |
| handoverPdf.tenant | Mieter | Locataire | Inquilino | Tenant |
| handoverPdf.apartment | Wohnung {number}, {address} | Appartement {number}, {address} | Appartamento {number}, {address} | Apartment {number}, {address} |
| handoverPdf.contractStart | Vertragsbeginn | Début du contrat | Inizio del contratto | Contract start |
| handoverPdf.contractEnd | Vertragsende | Fin du contrat | Fine del contratto | Contract end |
| handoverPdf.handoverDay | Übergabetag | Jour de la remise | Giorno della consegna | Handover day |
| handoverPdf.present | Anwesend | Personnes présentes | Presenti | Present |
| handoverPdf.sectionCondition | Zustand der Wohnung | État de l’appartement | Stato dell’appartamento | Condition of the apartment |
| handoverPdf.colItem | Teil | Élément | Elemento | Item |
| handoverPdf.colState | Zustand | État | Stato | Condition |
| handoverPdf.colNote | Bemerkung | Remarque | Osservazione | Note |
| handoverPdf.colLiability | Haftung | Responsabilité | Responsabilità | Liability |
| handoverPdf.stateOk | in Ordnung | en ordre | in ordine | in order |
| handoverPdf.stateDefect | Mangel | défaut | difetto | defect |
| handoverPdf.stateAbsent | nicht vorhanden | inexistant | non presente | not present |
| handoverPdf.liabilityTenant | Mieter haftet | à la charge du locataire | a carico dell’inquilino | tenant liable |
| handoverPdf.liabilityWear | normale Abnützung | usure normale | usura normale | normal wear and tear |
| handoverPdf.sectionMeters | Zählerstände | Relevés de compteur | Letture dei contatori | Meter readings |
| handoverPdf.meterElectricity | Strom | Électricité | Elettricità | Electricity |
| handoverPdf.meterWater | Wasser | Eau | Acqua | Water |
| handoverPdf.meterHeating | Heizung | Chauffage | Riscaldamento | Heating |
| handoverPdf.notRecorded | nicht abgelesen | pas relevé | non letto | not read |
| handoverPdf.sectionKeys | Schlüssel | Clés | Chiavi | Keys |
| handoverPdf.keysHandedOver | Übergebene Schlüssel: {count} | Clés remises : {count} | Chiavi consegnate: {count} | Keys handed over: {count} |
| handoverPdf.sectionRemarks | Weitere Bemerkungen | Autres remarques | Altre osservazioni | Further remarks |
| handoverPdf.sectionTenantRemarks | Bemerkungen des Mieters | Remarques du locataire | Osservazioni dell’inquilino | Tenant’s remarks |
| handoverPdf.noteMoveIn | Mängel, die bei der Übergabe nicht festgestellt wurden, meldet der Mieter dem Vermieter, sobald er sie bemerkt. Seine Rechte daraus bleiben bestehen (Art. 257g und 258 OR). | Le locataire signale au bailleur les défauts qui n’ont pas été constatés lors de la remise dès qu’il les remarque. Ses droits à cet égard demeurent (art. 257g et 258 CO). | L’inquilino segnala al locatore i difetti non constatati alla consegna non appena li nota. I suoi diritti al riguardo restano salvi (art. 257g e 258 CO). | The tenant reports to the landlord any defects not found at the handover as soon as he or she notices them. The tenant’s rights in respect of them remain (Art. 257g and 258 CO). |
| handoverPdf.noteMoveOut | Mit diesem Protokoll meldet der Vermieter dem Mieter die Mängel mit «Mieter haftet» (Art. 267a OR). Mängel, die bei der üblichen Prüfung nicht erkennbar waren, meldet er sofort, wenn er sie später entdeckt. | Par le présent procès-verbal, le bailleur avise le locataire des défauts marqués « à la charge du locataire » (art. 267a CO). S’il découvre plus tard des défauts qui ne pouvaient pas être découverts à l’aide des vérifications usuelles, il les signale immédiatement. | Con il presente verbale il locatore dà notizia all’inquilino dei difetti indicati «a carico dell’inquilino» (art. 267a CO). Se scopre più tardi difetti irriconoscibili mediante l’ordinaria verifica, ne dà subito notizia. | With this report the landlord notifies the tenant of the defects marked «tenant liable» (Art. 267a CO). If the landlord later discovers defects that could not be found by the usual inspection, he or she notifies them immediately. |
| handoverPdf.signatureConfirm | Vermieter und Mieter bestätigen mit ihrer Unterschrift den festgehaltenen Zustand und dass sie je ein Exemplar erhalten haben. Ist der Mieter mit einem Eintrag nicht einverstanden, schreibt er dies unter «Bemerkungen des Mieters». | Par leur signature, le bailleur et le locataire confirment l’état constaté et la réception d’un exemplaire chacun. Si le locataire n’est pas d’accord avec une mention, il l’indique sous « Remarques du locataire ». | Con la loro firma locatore e inquilino confermano lo stato constatato e di aver ricevuto un esemplare ciascuno. Se l’inquilino non è d’accordo con un’indicazione, lo annota sotto «Osservazioni dell’inquilino». | By signing, the landlord and the tenant confirm the condition recorded and that each has received a copy. If the tenant disagrees with an entry, he or she notes this under «Tenant’s remarks». |
| handoverPdf.signatureAssessment | «Mieter haftet» und «normale Abnützung» geben die Beurteilung des Vermieters wieder. | « À la charge du locataire » et « usure normale » reflètent l’appréciation du bailleur. | «A carico dell’inquilino» e «usura normale» riflettono la valutazione del locatore. | «Tenant liable» and «normal wear and tear» are the landlord’s assessment. |
| handoverPdf.placeDate | Ort, Datum | Lieu, date | Luogo, data | Place, date |
| handoverPdf.signLandlord | Unterschrift Vermieter | Signature du bailleur | Firma del locatore | Landlord’s signature |
| handoverPdf.signTenant | Unterschrift Mieter | Signature du locataire | Firma dell’inquilino | Tenant’s signature |

Einsatz der Texte:
- `colLiability`, `noteMoveOut` und `signatureAssessment` nur beim Auszug, `noteMoveIn` nur beim Einzug.
- Die Tabelle listet alle Teile, auch jene «in Ordnung», denn sie belegt, was geprüft wurde.

## c) UI-Texte

| key | de | fr | it | en |
|---|---|---|---|---|
| handover_panel_title | Übergabeprotokoll | Procès-verbal de remise | Verbale di consegna | Handover report |
| handover_panel_help | Halten Sie beim Einzug und beim Auszug zusammen mit dem Mieter den Zustand der Wohnung fest. Dwello erstellt daraus ein PDF, das Sie beide auf Papier unterschreiben, und legt es beim Mieter ab. | Lors de l’entrée et de la sortie, constatez avec le locataire l’état de l’appartement. Dwello en crée un PDF que vous signez tous les deux sur papier et le classe chez le locataire. | All’entrata e all’uscita constati con l’inquilino lo stato dell’appartamento. Dwello ne crea un PDF che firmate entrambi su carta e lo archivia presso l’inquilino. | At move-in and move-out, record the condition of the apartment together with the tenant. Dwello creates a PDF from it that you both sign on paper and files it with the tenant. |
| handover_move_in_button | Einzug protokollieren | Établir le procès-verbal d’entrée | Redigere il verbale di entrata | Record move-in |
| handover_move_out_button | Auszug protokollieren | Établir le procès-verbal de sortie | Redigere il verbale di uscita | Record move-out |
| handover_move_out_unavailable | Das Protokoll zum Auszug können Sie erstellen, sobald der Mietvertrag ein Vertragsende hat. | Vous pourrez établir le procès-verbal de sortie dès qu’une fin du contrat est saisie pour le contrat de bail. | Potrà redigere il verbale di uscita non appena per il contratto di locazione sarà indicata la fine del contratto. | You can record the move-out once the rental contract has a contract end. |
| handover_move_in_title | Übergabeprotokoll Einzug | Procès-verbal de remise – entrée | Verbale di consegna – entrata | Handover report – move-in |
| handover_move_out_title | Übergabeprotokoll Auszug | Procès-verbal de remise – sortie | Verbale di consegna – uscita | Handover report – move-out |
| handover_intro | Gehen Sie mit dem Mieter Raum für Raum durch. Alles gilt als «in Ordnung», bis Sie etwas anderes wählen. | Parcourez l’appartement pièce par pièce avec le locataire. Tout est « en ordre » tant que vous ne choisissez pas autre chose. | Percorra l’appartamento locale per locale con l’inquilino. Tutto è «in ordine» finché non sceglie altro. | Go through the apartment room by room with the tenant. Everything counts as «in order» until you choose otherwise. |
| handover_move_out_hint | Melden Sie dem Mieter die Mängel, für die er haftet, sofort. Sonst verlieren Sie Ihre Ansprüche dafür, ausser für Mängel, die bei der üblichen Prüfung nicht erkennbar waren (Art. 267a OR). Geben Sie dem Mieter ein unterschriebenes Exemplar gleich bei der Rückgabe. War er nicht dabei oder hat er keines erhalten, schicken Sie es ihm sofort eingeschrieben. | Avisez immédiatement le locataire des défauts dont il répond. Sinon, vous perdez vos prétentions à ce titre, sauf pour les défauts qui ne pouvaient pas être découverts à l’aide des vérifications usuelles (art. 267a CO). Remettez au locataire un exemplaire signé lors de la restitution. S’il était absent ou n’en a pas reçu, envoyez-le-lui immédiatement par recommandé. | Dia subito notizia all’inquilino dei difetti di cui risponde. Altrimenti perde le Sue pretese al riguardo, salvo per i difetti irriconoscibili mediante l’ordinaria verifica (art. 267a CO). Consegni all’inquilino un esemplare firmato al momento della restituzione. Se era assente o non ne ha ricevuto uno, glielo invii subito per raccomandata. | Notify the tenant immediately of the defects the tenant is liable for. Otherwise you lose your claims for them, except for defects that could not be found by the usual inspection (Art. 267a CO). Give the tenant a signed copy at the return. If the tenant was not there or did not get one, send it immediately by registered mail. |
| handover_day | Übergabetag | Jour de la remise | Giorno della consegna | Handover day |
| handover_day_help_move_in | Tag, an dem der Mieter die Wohnung übernimmt. Vorgeschlagen ist der Vertragsbeginn. | Jour où le locataire reprend l’appartement. Le début du contrat est proposé. | Giorno in cui l’inquilino prende in consegna l’appartamento. È proposto l’inizio del contratto. | Day the tenant takes over the apartment. The contract start is suggested. |
| handover_day_help_move_out | Tag, an dem der Mieter die Wohnung zurückgibt. Vorgeschlagen ist das Vertragsende. | Jour où le locataire restitue l’appartement. La fin du contrat est proposée. | Giorno in cui l’inquilino restituisce l’appartamento. È proposta la fine del contratto. | Day the tenant returns the apartment. The contract end is suggested. |
| handover_present | Anwesend | Personnes présentes | Presenti | Present |
| handover_present_help | Namen aller Personen, die bei der Übergabe dabei sind, auch Ihren. | Noms de toutes les personnes présentes lors de la remise, y compris le vôtre. | Nomi di tutte le persone presenti alla consegna, compreso il Suo. | Names of everyone present at the handover, including yours. |
| handover_state | Zustand | État | Stato | Condition |
| handover_state_ok | in Ordnung | en ordre | in ordine | in order |
| handover_state_defect | Mangel | défaut | difetto | defect |
| handover_state_absent | nicht vorhanden | inexistant | non presente | not present |
| handover_defect_note | Mangel beschreiben | Décrire le défaut | Descrivere il difetto | Describe the defect |
| handover_defect_note_help | Was, wo und wie gross, zum Beispiel «Kratzer im Boden vor dem Fenster, etwa 10 cm». | Quoi, où et quelle taille, par exemple « rayure dans le sol devant la fenêtre, environ 10 cm ». | Che cosa, dove e quanto grande, per esempio «graffio nel pavimento davanti alla finestra, circa 10 cm». | What, where and how large, for example «scratch in the floor by the window, about 10 cm». |
| handover_defect_note_required | Beschreiben Sie den Mangel. | Décrivez le défaut. | Descriva il difetto. | Describe the defect. |
| handover_liability | Haftet der Mieter? | Le locataire en répond-il ? | L’inquilino ne risponde? | Is the tenant liable? |
| handover_liability_tenant | Mieter haftet | à la charge du locataire | a carico dell’inquilino | tenant liable |
| handover_liability_wear | normale Abnützung | usure normale | usura normale | normal wear and tear |
| handover_liability_help | «Normale Abnützung»: Spuren gewöhnlichen Wohnens, etwa vergilbte Wände oder abgelaufene Böden nach Jahren. «Mieter haftet»: Schäden darüber hinaus, etwa Löcher, Brandflecken oder fehlende Teile. Bestand der Mangel schon beim Einzug, haftet der Mieter nicht: Wählen Sie «normale Abnützung» und schreiben Sie es in die Beschreibung. | « Usure normale » : traces d’un usage ordinaire, par exemple des murs jaunis ou des sols usés après des années. « À la charge du locataire » : dégâts allant au-delà, par exemple des trous, des brûlures ou des pièces manquantes. Si le défaut existait déjà à l’entrée, le locataire n’en répond pas : choisissez « usure normale » et indiquez-le dans la description. | «Usura normale»: tracce di un uso ordinario, per esempio pareti ingiallite o pavimenti consumati dopo anni. «A carico dell’inquilino»: danni che vanno oltre, per esempio buchi, bruciature o parti mancanti. Se il difetto esisteva già all’entrata, l’inquilino non ne risponde: scelga «usura normale» e lo indichi nella descrizione. | «Normal wear and tear»: marks of ordinary living, for example yellowed walls or worn floors after years. «Tenant liable»: damage beyond that, for example holes, burns or missing parts. If the defect already existed at move-in, the tenant is not liable: choose «normal wear and tear» and say so in the description. |
| handover_liability_required | Wählen Sie «Mieter haftet» oder «normale Abnützung». | Choisissez « à la charge du locataire » ou « usure normale ». | Scelga «a carico dell’inquilino» o «usura normale». | Choose «tenant liable» or «normal wear and tear». |
| handover_meters | Zählerstände | Relevés de compteur | Letture dei contatori | Meter readings |
| handover_meters_help | Lesen Sie die Zähler der Wohnung ab. Lassen Sie ein Feld leer, wenn es diesen Zähler nicht gibt. | Relevez les compteurs de l’appartement. Laissez un champ vide si ce compteur n’existe pas. | Legga i contatori dell’appartamento. Lasci vuoto un campo se questo contatore non esiste. | Read the apartment’s meters. Leave a field empty if there is no such meter. |
| handover_meter_electricity | Strom | Électricité | Elettricità | Electricity |
| handover_meter_water | Wasser | Eau | Acqua | Water |
| handover_meter_heating | Heizung | Chauffage | Riscaldamento | Heating |
| handover_keys | Übergebene Schlüssel | Clés remises | Chiavi consegnate | Keys handed over |
| handover_keys_help | Anzahl aller Schlüssel zusammen. Welche es sind, etwa Wohnung, Briefkasten und Keller, schreiben Sie unter «Weitere Bemerkungen». | Nombre de toutes les clés ensemble. Indiquez lesquelles, par exemple appartement, boîte aux lettres et cave, sous « Autres remarques ». | Numero di tutte le chiavi insieme. Quali sono, per esempio appartamento, buca delle lettere e cantina, lo indichi sotto «Altre osservazioni». | Number of all keys together. Note which they are, for example apartment, letterbox and cellar, under «Further remarks». |
| handover_remarks | Weitere Bemerkungen | Autres remarques | Altre osservazioni | Further remarks |
| handover_remarks_help | Was sonst wichtig ist, zum Beispiel bis wann ein Mangel behoben wird. | Ce qui est encore important, par exemple jusqu’à quand un défaut sera réparé. | Ciò che è ancora importante, per esempio entro quando un difetto sarà eliminato. | Anything else that matters, for example by when a defect will be repaired. |
| handover_create | Protokoll erstellen | Créer le procès-verbal | Creare il verbale | Create report |
| handover_create_help | Dwello erstellt das PDF und legt es beim Mieter ab. Drucken Sie es zweimal aus und unterschreiben Sie beide Exemplare mit dem Mieter. | Dwello crée le PDF et le classe chez le locataire. Imprimez-le en deux exemplaires et signez-les tous les deux avec le locataire. | Dwello crea il PDF e lo archivia presso l’inquilino. Lo stampi in due esemplari e li firmi entrambi con l’inquilino. | Dwello creates the PDF and files it with the tenant. Print it twice and sign both copies with the tenant. |
| handover_create_failed | Das Übergabeprotokoll wurde nicht erstellt, weil Dwello nicht geantwortet hat. Wählen Sie noch einmal «Protokoll erstellen». | Le procès-verbal de remise n’a pas été créé, car Dwello n’a pas répondu. Choisissez à nouveau « Créer le procès-verbal ». | Il verbale di consegna non è stato creato perché Dwello non ha risposto. Scelga di nuovo «Creare il verbale». | The handover report was not created because Dwello did not respond. Choose «Create report» again. |
| handover_document_title_move_in | Übergabeprotokoll Einzug | Procès-verbal de remise – entrée | Verbale di consegna – entrata | Handover report – move-in |
| handover_document_title_move_out | Übergabeprotokoll Auszug | Procès-verbal de remise – sortie | Verbale di consegna – uscita | Handover report – move-out |
| documents_handover_created | Erstellt am {date} um {time} | Créé le {date} à {time} | Creato il {date} alle {time} | Created on {date} at {time} |
| documents_handover_created_to | Zu {name}, erstellt am {date} um {time} | Pour {name}, créé le {date} à {time} | Per {name}, creato il {date} alle {time} | For {name}, created on {date} at {time} |

## d) Glossarzeilen (UBIQUITOUS_LANGUAGE.md, entschieden in #1513 Punkt 7)

| Begriff | Definition | Code / Schema |
|---|---|---|
| **Übergabeprotokoll** | Protokoll über den Zustand der Wohnung beim Einzug oder Auszug, Raum für Raum, mit Zählerständen, übergebenen Schlüsseln und Bemerkungen. Vermieter und Mieter unterschreiben es auf Papier. Dwello erstellt es als PDF in der Sprache des Mieters und legt es beim Mieter ab wie ein hochgeladenes Dokument. Dort gelten Löschen, der Hinweis zur Aufbewahrung, der Export des Mieters und das Anonymisieren wie für hochgeladene Dokumente. Behalten, bis das Mietzinsdepot freigegeben ist. Das Protokoll beim Auszug heisst im Gesetz Rückgabeprotokoll (Art. 256a OR). Nicht zu verwechseln mit dem Protokoll unter «Einstellungen». | `documents.type = 'upload'` mit `documents.handover` und `documents.contract_id` (#1521) |
| **Einzug** | Übergabe der Wohnung an den Mieter zu Beginn eines Mietvertrags. | `documents.handover = 'move_in'` |
| **Auszug** | Rückgabe der Wohnung durch den Mieter am Ende des Mietverhältnisses. Bestätigt der Vermieter nach dem Vertragsende eines befristeten Mietvertrags, dass der Mieter ausgezogen ist, ist der Auszug bestätigt. | `documents.handover = 'move_out'` |
| **Übergabetag** | Tag des Einzugs oder Auszugs im Übergabeprotokoll. Vorgabe ist der Vertragsbeginn bzw. das Vertragsende, änderbar. | Feld des Formulars, nur im PDF |
| **Mangel** | Teil der Wohnung, der bei der Übergabe nicht in Ordnung ist, mit einer Beschreibung (Pflicht). Weitere Zustände eines Teils: «in Ordnung» (Vorgabe) und «nicht vorhanden». | `condition: 'ok' \| 'defect' \| 'absent'`, nur im PDF |
| **Mieter haftet / normale Abnützung** | Beurteilung eines Mangels beim Auszug durch den Vermieter, Pflicht ohne Vorauswahl. «Mieter haftet»: Schaden über den vertragsgemässen Gebrauch hinaus (Art. 267 Abs. 1 OR); der Vermieter muss ihn dem Mieter sofort melden, sonst verliert er den Anspruch (Art. 267a OR). Das Übergabeprotokoll dient als Meldung, wenn der Mieter es erhält. «Normale Abnützung»: Folge des vertragsgemässen Gebrauchs, für die der Mieter nicht haftet. | `liability: 'tenant' \| 'wear'`, nur im PDF |

Zeilen für `docs/design/i18n-begriffe.md`:

| German | Français | Italiano | English |
|---|---|---|---|
| Einzug / Auszug (Übergabeprotokoll) | entrée / sortie | entrata / uscita | move-in / move-out |
| Übergabetag | jour de la remise | giorno della consegna | handover day |
| Mangel / in Ordnung / nicht vorhanden | défaut / en ordre / inexistant | difetto / in ordine / non presente | defect / in order / not present |
| Mieter haftet / normale Abnützung | à la charge du locataire / usure normale | a carico dell’inquilino / usura normale | tenant liable / normal wear and tear |

Szenario-Strings: «Unterschrift Mieter», «Art. 267a OR», «normale Abnützung», «Mieter haftet», «Übergabeprotokoll Einzug/Auszug», «Zimmer 1», «Wände und Decke», «Küche», «Boden» und die Fehlermeldung passen zu den Texten oben und bleiben. Neu dazu kommen kann `Und steht im PDF "Bemerkungen des Mieters"` (M-2).

## Nicht bestätigt

- Wie viele Tage «sofort» in Art. 267a OR bedeutet (Lehre und Gerichte: wenige Werktage): Ich habe nur den Fedlex-Text geprüft und keine Urteile; deshalb nennen die Texte keine Zahl. **unsicher**.
- Vertragliche oder kantonale Fristen, um Mängel nach dem Einzug nachzumelden (in Formularen oft 10 bis 30 Tage, z. B. Règles et usages locatifs VD): nicht geprüft. Weil das OR keine solche Frist kennt, nennt der Satz zum Einzug keine. Die Rechte daraus bleiben nach Art. 258 Abs. 3 OR (Fedlex, Stand 1.10.2026) und Art. 256 Abs. 2 OR bestehen. Die Meldepflicht folgt aus Art. 257g Abs. 1 OR: «Der Mieter muss Mängel, die er nicht selber zu beseitigen hat, dem Vermieter melden.»
- Ob eine vorbehaltlose Unterschrift unter «Mieter haftet» als Schuldanerkennung gilt (M-2): Ich habe keine Rechtsprechung geprüft. Die Lösung bleibt neutral und hängt nicht davon ab.
- Regionale Wörter: fr «galetas» (Westschweiz für Estrich) und it «tapparelle» für Storen (im Tessin auch «gelosie») stammen aus meiner Kenntnis der Sprache, nicht aus einer Quelle.
- Zählweise des halben Zimmers (V-2): Schweizer Praxis, keine Rechtsquelle.

Geprüft: Art. 256a OR (Rückgabeprotokoll, Einsicht für den neuen Mieter, #1523) und Art. 267/267a OR in de/fr/it, Stand 1.10.2026. Die Fehlermeldung folgt dem Muster von `tenants_document_upload_failed`. «Abnützung» ist Schweizer Schreibweise. Die Fachwörter folgen `i18n-begriffe.md` (Übergabeprotokoll = procès-verbal de remise / verbale di consegna / handover report, Mieter = inquilino). Die Ablage als `type 'upload'` hält den Hinweis zur Aufbewahrung (#178/#459), den Export und das Anonymisieren ein. Der Auszug-Knopf erscheint nur mit Vertragsende, die Vorgabe für den Übergabetag ist Vertragsbeginn bzw. Vertragsende.
