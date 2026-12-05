# Fachreview #1518 Mietzinsdepot, Runde 1 (Commit bc0dc3d)

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| R-1 | Rechtstexte | Major | «Mieter anonymisieren» entfernt Bank und Konto- oder Depotnummer des Mietzinsdepots nicht |
| V-1 | Verwalter | Minor | Glossar: «Nettomiete … Auch: Mietzins» (UBIQUITOUS_LANGUAGE.md:56). Darum liest ein Laie «drei Monatszinse» als 3 × Nettomiete. Die Warnung muss die Grundlage nennen («dreimal das heutige Monatlich total»), Text unten |
| V-2 | Verwalter | Minor | Hilfetext «Freigabe beantragt: Sie haben die Bank um die Herausgabe gebeten» ist falsch: Die Bank gibt nur mit Zustimmung beider Parteien heraus (Art. 257e Abs. 3 OR), oft reicht der Mieter das Formular ein. Text unten |
| V-3 | Verwalter | Minor | Die Szenarien legen die Grundlage brutto oder netto nicht fest: «Anna Keller» hat kein Akonto (contract-detail.feature:12). Fehlt ein Fall mit Akonto, z. B. «Sarah Meier», 1200 + 100 Akonto: Depot 3800 warnt nicht, auf Basis Nettomiete (3600) würde es warnen |
| V-4 | Verwalter | Minor | Datumsregel fehlt. «Beantragt am» oder «Freigegeben am» vor «Einbezahlt am» ablehnen. «Einbezahlt am» vor Vertragsbeginn erlauben: Das ist üblich, und Szenario 1 tut es selbst (15.03.2024 vor 01.04.2024). Fehlertext unten |
| V-5 | Verwalter | Minor | Ein versehentlich erfasstes Mietzinsdepot lässt sich nicht entfernen, weil der Betrag Pflicht ist. Das betrifft z. B. eine Mietkautionsversicherung, die als Depot eingetragen wurde. Abhilfe: «Mietzinsdepot entfernen» im Dialog mit Bestätigung, Texte unten |

## R-1 (Major)

**Beleg.** `backend/src/services/tenant-anonymise.service.ts:36-44` leert beim Mieter Kontaktdaten und beim Mietvertrag nur `contractPdf` und `notes`. Die neuen Felder `depositBank` und `depositAccount` blieben stehen. Dazu sagen:
- das Glossar (UBIQUITOUS_LANGUAGE.md:28): «Entfernt … Name, Kontaktdaten, Korrespondenzadresse und Dokumente»;
- die Datenschutzerklärung (privacy_retention_1): «Dwello entfernt dann Name, Kontaktdaten und Dokumente».

**Warum falsch.** Das Konto lautet nach Art. 257e Abs. 1 OR auf den Namen des Mieters: «… bei einer Bank auf einem Sparkonto oder einem Depot, das auf den Namen des Mieters lautet, hinterlegen» (OR, Fedlex, Stand 1. Oktober 2026). Bank und Kontonummer führen also über die Bank direkt zur Person zurück. Der anonymisierte Mieter wäre damit nicht anonym. Art. 6 Abs. 4 DSG (Stand 7. Juli 2025): «Sie werden vernichtet oder anonymisiert, sobald sie zum Zweck der Bearbeitung nicht mehr erforderlich sind.»

**Fix.** `anonymiseTenant` setzt auch `depositBank` und `depositAccount` auf null. Betrag, Daten und Stand bleiben, wie die Beträge der Abrechnungen. Dazu ein Test in `tenant-anonymise`. Die Texte bleiben wahr, weil Dwello mehr entfernt, als sie nennen. Eine Textänderung ist nicht nötig.

## 1. Grundlage «drei Monatszinse»: Monatlich total

Entscheid: Grundlage ist das **Monatlich total** (Nettomiete + Zusatzmiete + Akonto + Nebenkostenpauschale), mit dem Akonto, das heute gilt, wie `monthlyTotal` in `src/lib/server/contract-history.ts:10` es rechnet. Gewarnt wird, wenn Betrag > 3 × Monatlich total. Bei Monatlich total 0 erscheint keine Warnung.

- Gesetz: Art. 257e Abs. 2 OR (Stand 1. Oktober 2026): «Bei der Miete von Wohnräumen darf der Vermieter höchstens drei Monatszinse als Sicherheit verlangen.» FR: «trois mois de loyer», IT: «tre pigioni mensili». Den Begriff «Monatszins» bestimmt das Gesetz nicht. Art. 257 OR sagt: «Der Mietzins ist das Entgelt, das der Mieter dem Vermieter für die Überlassung der Sache schuldet». Die Nebenkosten regelt Art. 257a separat. Der Wortlaut allein entscheidet die Frage also nicht.
- Praxis: Der Hauseigentümerverband HEV Winterthur (Vermieterseite) schreibt «höchstens drei Monatszinse (Nettomietzins und Nebenkosten zusammen)». Die Mobiliar schreibt «trois mois de loyer, y compris les frais accessoires». Ein Seminar der Kanzlei Stouder spricht von «3 mois de loyer brut». Es gibt auch Stimmen für «netto» (RealAdvisor, Logis.Actuel). **Unsicher**: Ich habe nur die Suchausschnitte gesehen, kein Fedlex-Wortlaut und keine Kommentarstelle (siehe «Nicht bestätigt»).
- Begründung: Das Monatlich total ist der Betrag, den der Mieter laut Vertrag monatlich zahlt (Glossar :61). Mit der Grundlage netto würde Dwello zulässige Depots als unzulässig melden. Die Warnung lehnt nichts ab, ein Fehlalarm würde den Laien aber unnötig verunsichern.
- Zeitpunkt: Massgebend ist der Monatszins bei der Vereinbarung. Dwello führt die Nettomiete ohne Verlauf (data-model.md:137), deshalb gilt das heutige Monatlich total. Die Warnung sagt das («heutige»), damit ein Vermieter nach einer Mietzinssenkung den Hinweis einordnen kann.
- Nachgerechnet:
  - 950 netto, kein Akonto: Grenze 2850. Ein Depot von 2850 warnt nicht (Szenario 1), 3000 warnt mit «CHF 2'850.00» (Szenario 2).
  - 1200 + 100 Akonto: Grenze 3900. 3800 warnt nicht (V-3); netto wären es 3600.
  - Randfall Akonto ab 1.1. neu 120: Grenze 3960.
  - Randfall Monatlich total 0: keine Warnung.

## 2. Texte

| key | de | fr | it | en |
|---|---|---|---|---|
| contracts_deposit_title | Mietzinsdepot | Garantie de loyer | Deposito di garanzia | Rent deposit |
| contracts_deposit_empty | Für diesen Mietvertrag ist kein Mietzinsdepot erfasst. Erfassen Sie es, wenn der Mieter Geld als Sicherheit bei einer Bank hinterlegt hat. | Aucune garantie de loyer n’est saisie pour ce contrat de bail. Saisissez-la si le locataire a déposé de l’argent en garantie auprès d’une banque. | Per questo contratto di locazione non è registrato alcun deposito di garanzia. Lo registri se l’inquilino ha depositato denaro come garanzia presso una banca. | No rent deposit is recorded for this rental contract. Add it if the tenant has lodged money as security with a bank. |
| contracts_deposit_add | Mietzinsdepot erfassen | Saisir la garantie de loyer | Registrare il deposito di garanzia | Add rent deposit |
| contracts_deposit_edit | Mietzinsdepot bearbeiten | Modifier la garantie de loyer | Modificare il deposito di garanzia | Edit rent deposit |
| contracts_deposit_save | Mietzinsdepot speichern | Enregistrer la garantie de loyer | Salvare il deposito di garanzia | Save rent deposit |
| contracts_deposit_amount | Betrag | Montant | Importo | Amount |
| contracts_deposit_amount_help | Der Betrag, den der Mieter als Sicherheit bei der Bank hinterlegt hat. | Le montant que le locataire a déposé en garantie auprès de la banque. | L’importo che l’inquilino ha depositato come garanzia presso la banca. | The amount the tenant has lodged with the bank as security. |
| contracts_deposit_bank | Bank | Banque | Banca | Bank |
| contracts_deposit_bank_help | Die Bank, bei der das Mietzinsdepot auf den Namen des Mieters liegt. | La banque auprès de laquelle la garantie de loyer est déposée au nom du locataire. | La banca presso cui il deposito di garanzia è intestato all’inquilino. | The bank that holds the rent deposit in the tenant’s name. |
| contracts_deposit_account | Konto- oder Depotnummer | Numéro de compte ou de dépôt | Numero di conto o di deposito | Account or deposit number |
| contracts_deposit_account_help | Steht auf der Bestätigung der Bank, oft als IBAN. | Figure sur la confirmation de la banque, souvent sous forme d’IBAN. | Figura sulla conferma della banca, spesso come IBAN. | Shown on the bank’s confirmation, often as an IBAN. |
| contracts_deposit_paid_on | Einbezahlt am | Versée le | Versato il | Paid in on |
| contracts_deposit_paid_on_help | Der Tag, an dem das Geld bei der Bank einging. Steht auf der Bestätigung der Bank. | Le jour où l’argent est arrivé à la banque. Il figure sur la confirmation de la banque. | Il giorno in cui il denaro è giunto alla banca. Figura sulla conferma della banca. | The day the money reached the bank. Shown on the bank’s confirmation. |
| contracts_deposit_status | Stand | État | Stato | Status |
| contracts_deposit_held | Hinterlegt | Déposée | Depositato | Deposited |
| contracts_deposit_held_help | Das Geld liegt bei der Bank auf den Namen des Mieters. | L’argent est déposé à la banque au nom du locataire. | Il denaro è depositato in banca a nome dell’inquilino. | The money is held by the bank in the tenant’s name. |
| contracts_deposit_release_requested | Freigabe beantragt | Libération demandée | Svincolo richiesto | Release requested |
| contracts_deposit_release_requested_help | Die Freigabe ist bei der Bank eingereicht. Die Bank hat das Geld noch nicht herausgegeben. | La demande de libération a été remise à la banque. La banque n’a pas encore restitué l’argent. | La richiesta di svincolo è stata inoltrata alla banca. La banca non ha ancora restituito il denaro. | The release has been submitted to the bank. The bank has not paid out the money yet. |
| contracts_deposit_released | Freigegeben | Libérée | Svincolato | Released |
| contracts_deposit_released_help | Die Bank hat das Mietzinsdepot herausgegeben. | La banque a restitué la garantie de loyer. | La banca ha restituito il deposito di garanzia. | The bank has paid out the rent deposit. |
| contracts_deposit_requested_on | Beantragt am | Demandée le | Richiesto il | Requested on |
| contracts_deposit_released_on | Freigegeben am | Libérée le | Svincolato il | Released on |
| contracts_deposit_shown_held | Hinterlegt | Déposée | Depositato | Deposited |
| contracts_deposit_shown_held_since | Hinterlegt seit {date} | Déposée depuis le {date} | Depositato dal {date} | Deposited since {date} |
| contracts_deposit_shown_requested | Freigabe beantragt am {date} | Libération demandée le {date} | Svincolo richiesto il {date} | Release requested on {date} |
| contracts_deposit_shown_released | Freigegeben am {date} | Libérée le {date} | Svincolato il {date} | Released on {date} |
| contracts_deposit_warning | Bei Wohnräumen dürfen Sie höchstens drei Monatszinse als Sicherheit verlangen (Art. 257e Abs. 2 OR). Das sind hier CHF {limit}, dreimal das heutige Monatlich total. Prüfen Sie den Betrag. | Pour un logement, vous pouvez exiger au plus trois mois de loyer comme garantie (art. 257e, al. 2, CO). Ici, cela fait CHF {limit}, soit trois fois le total mensuel actuel. Vérifiez le montant. | Per i locali d’abitazione può pretendere come garanzia al massimo tre pigioni mensili (art. 257e cpv. 2 CO). Qui sono CHF {limit}, tre volte il totale mensile attuale. Verifichi l’importo. | For residential premises you may require at most three months’ rent as security (Art. 257e para. 2 CO). Here that is CHF {limit}, three times the current monthly total. Check the amount. |
| contracts_deposit_warning_save | Sie können das Mietzinsdepot trotzdem speichern. | Vous pouvez tout de même enregistrer la garantie de loyer. | Può comunque salvare il deposito di garanzia. | You can still save the rent deposit. |
| contracts_deposit_error_amount | Geben Sie den Betrag des Mietzinsdepots ein, zum Beispiel 2850. | Saisissez le montant de la garantie de loyer, par exemple 2850. | Inserisca l’importo del deposito di garanzia, per esempio 2850. | Enter the amount of the rent deposit, for example 2850. |
| contracts_deposit_error_requested_on | Geben Sie das Datum ein, an dem die Freigabe beantragt wurde. | Saisissez la date à laquelle la libération a été demandée. | Inserisca la data in cui è stato richiesto lo svincolo. | Enter the date the release was requested. |
| contracts_deposit_error_released_on | Geben Sie das Datum ein, an dem die Bank das Mietzinsdepot herausgegeben hat. | Saisissez la date à laquelle la banque a restitué la garantie de loyer. | Inserisca la data in cui la banca ha restituito il deposito di garanzia. | Enter the date the bank paid out the rent deposit. |
| backend_deposit_date_before_paid_in | Dieses Datum liegt vor dem Tag der Einzahlung. Prüfen Sie beide Daten. | Cette date est antérieure au jour du versement. Vérifiez les deux dates. | Questa data precede il giorno del versamento. Verifichi entrambe le date. | This date is before the day the money was paid in. Check both dates. |
| contracts_deposit_saved | Das Mietzinsdepot von {name} ist gespeichert. | La garantie de loyer de {name} est enregistrée. | Il deposito di garanzia di {name} è salvato. | The rent deposit of {name} has been saved. |
| contracts_deposit_remove | Mietzinsdepot entfernen | Retirer la garantie de loyer | Rimuovere il deposito di garanzia | Remove rent deposit |
| contracts_deposit_remove_confirm | Dwello entfernt das Mietzinsdepot von {name} mit allen Angaben. Bei der Bank ändert sich nichts. | Dwello retire la garantie de loyer de {name} avec toutes ses données. Rien ne change à la banque. | Dwello rimuove il deposito di garanzia di {name} con tutti i dati. Presso la banca non cambia nulla. | Dwello removes the rent deposit of {name} with all its details. Nothing changes at the bank. |
| contracts_deposit_removed | Das Mietzinsdepot von {name} ist entfernt. | La garantie de loyer de {name} est retirée. | Il deposito di garanzia di {name} è rimosso. | The rent deposit of {name} has been removed. |
| export column depositAmount | Mietzinsdepot | Garantie de loyer | Deposito di garanzia | Rent deposit |
| export column depositBank | Bank des Mietzinsdepots | Banque de la garantie de loyer | Banca del deposito di garanzia | Bank of the rent deposit |
| export column depositAccount | Konto- oder Depotnummer | Numéro de compte ou de dépôt | Numero di conto o di deposito | Account or deposit number |
| export column depositPaidOn | Mietzinsdepot einbezahlt am | Garantie de loyer versée le | Deposito di garanzia versato il | Rent deposit paid in on |
| export column depositStatus | Stand des Mietzinsdepots | État de la garantie de loyer | Stato del deposito di garanzia | Status of the rent deposit |
| export column depositStatusOn | Freigabe beantragt oder freigegeben am | Libération demandée ou libérée le | Svincolo richiesto o svincolato il | Release requested or released on |
| export word depositHeld | Hinterlegt | Déposée | Depositato | Deposited |
| export word depositReleaseRequested | Freigabe beantragt | Libération demandée | Svincolo richiesto | Release requested |
| export word depositReleased | Freigegeben | Libérée | Svincolato | Released |

## 3. Glossarzeilen (UBIQUITOUS_LANGUAGE.md)

| Begriff | Definition | Code |
|---|---|---|
| **Mietzinsdepot** | Sicherheit in Geld, die der Mieter leistet und die der Vermieter bei einer Bank auf einem Sparkonto oder Depot auf den Namen des Mieters hinterlegt; bei Wohnräumen darf der Vermieter höchstens drei Monatszinse verlangen (Art. 257e Abs. 1 und 2 OR). Dwello erfasst es beim Mietvertrag mit Betrag, Bank, Konto- oder Depotnummer, «Einbezahlt am» und Stand des Mietzinsdepots. Übersteigt der Betrag dreimal das heutige Monatlich total, warnt Dwello und speichert trotzdem. | `rental_contracts.deposit_*` Felder (#1518) |
| **Stand des Mietzinsdepots** | «Hinterlegt» (das Geld liegt bei der Bank; mit «Einbezahlt am» als «Hinterlegt seit»), «Freigabe beantragt» (die Freigabe ist bei der Bank eingereicht, die Bank hat das Geld noch nicht herausgegeben) oder «Freigegeben» (die Bank hat das Mietzinsdepot herausgegeben); die beiden letzten mit Datum. Der Vermieter hält ihn selbst fest; Dwello fragt die Bank nicht ab. | `deposit_status`, `deposit_status_on` (#1518) |

## 4. Datenschutzerklärung

Nein, keine Änderung nötig. Gründe:
- Es gibt keinen neuen Empfänger und kein neues Land. Die Daten bleiben auf dem Server.
- Die Kategorie «Mietverträge» nennen schon privacy_stored_1 und privacy_ai_keys_1. Art. 19 Abs. 3 DSG verlangt Kategorien, keine Einzelfelder: «Werden die Daten nicht bei der betroffenen Person beschafft, so teilt er ihr zudem die Kategorien der bearbeiteten Personendaten mit» (DSG, Stand 7. Juli 2025).
- Bank- und Kontodaten sind keine besonders schützenswerten Personendaten nach Art. 5 Bst. c DSG.
- Der Datenexport geht an den Vermieter selbst, der Mieterexport an den Mieter selbst.

Bedingung: R-1 ist behoben, sonst stimmt privacy_retention_1 nicht mehr.

## 5. Szenarien

Die Schritte sind fachlich richtig:
- Die Grenze 2850 = 3 × 950 wird in Szenario 1 genau erreicht, ohne Warnung («höchstens»).
- 3000 warnt.
- «Einbezahlt am» vor Vertragsbeginn ist richtig, das ist Praxis.
- Das Fragment «höchstens drei Monatszinse» steht wörtlich in contracts_deposit_warning.

Es fehlt der Fall mit Akonto (V-3), als Beispielzeile oder als eigenes Szenario:
```
Angenommen im Gebäude "Ahornhof" gibt es die leere Wohnung "2.02"
Und der Mieter "Sarah Meier" existiert
Und "Sarah Meier" mietet die Wohnung "2.02" seit "2024-04-01" für "1200" Franken mit "100" Franken Akonto
Und der Liegenschaftsverwalter ist auf der Detailseite des Mietvertrags von "Sarah Meier"
Wenn der Liegenschaftsverwalter ein Mietzinsdepot von "3800" Franken … erfasst, einbezahlt am "2024-03-15"
Dann warnt das Mietzinsdepot nicht vor dem Höchstbetrag
```
(Den Schritt «mietet … seit … mit … Akonto» gibt es nur in der befristeten Form, contract-detail.feature:609. Bitte den passenden vorhandenen Schritt verwenden.)

## Fehlende Begriffe

Keine. Die Texte umgehen «Mietkautionsversicherung» bewusst («Geld … bei einer Bank»). Soll Dwello sie später erfassen, braucht sie einen eigenen Begriff (Issue `domain`, `needs-decision`). Vorschlag: «**Mietkautionsversicherung**: Statt eines Mietzinsdepots bürgt eine Versicherung gegenüber dem Vermieter; der Mieter zahlt ihr eine jährliche Prämie. Kein Mietzinsdepot nach Art. 257e OR; Dwello erfasst sie nicht.»

## Nicht bestätigt

- Netto oder brutto als Grundlage der drei Monatszinse: Fedlex regelt es nicht (Art. 257, 257a, 257e OR gelesen). Die Seiten von HEV Winterthur und Mobiliar konnte ich nicht abrufen (Host gesperrt), das Stouder-PDF ebenfalls nicht (Proxy 403). Belegt sind nur die Suchausschnitte von `mmx search`. Für einen Beleg braucht es einen Kommentar zu Art. 257e OR (z. B. SVIT-Kommentar, BSK OR I) oder die Freigabe von hev-winterthur.ch bzw. mobiliere.ch.
- Massgebender Zeitpunkt (Monatszins bei Vereinbarung): nur Praxis, kein Gesetzeswortlaut. Das Wort «verlangen» in Abs. 2 spricht für den Zeitpunkt der Vereinbarung.
- Ob `baseRent` 0 sein darf (`backend/src/routes/contracts.ts:63` validiert nur `t.String()`): nicht geprüft. Die Regel «bei Monatlich total 0 keine Warnung» deckt den Fall ab.

Geprüft:
- Art. 257e Abs. 1–3 OR (Stand 1. Oktober 2026, de/fr/it) zur Hinterlegung, zur Grenze und zur Freigabe;
- Glossar und i18n-begriffe.md:160 («garantie de loyer», «deposito di garanzia», «rent deposit», «libération», «svincolo»);
- die Spalten im Datenexport (COLUMNS/WORDS) und im Mieterexport (tenant-export.service.ts:59 ff., JSON-Schlüssel ohne Beschriftung);
- der Screenreader-Schritt der Seitenaktionen (common.steps.ts:103): Er liest nur die Kopfzeile. Der neue Button gehört deshalb in das Panel, nicht in die Kopfzeile, sonst ändert sich ein Szenario ohne @wip.
