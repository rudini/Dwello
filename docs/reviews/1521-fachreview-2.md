# Fachreview #1521 Übergabeprotokoll, Runde 2 (Feature-Review)

Gegenstand: `git diff dfdf5a518..453df5770`, Worktree `review-1521-fach2`. Vorbericht: `docs/reviews/1521-fachreview-1.md`.
Rechtsquelle: OR, Fedlex-Fassung Stand 1. Oktober 2026 (`eli/cc/27/317_321_377/20261001`). Diese Fassung gilt heute noch, die Zitate aus Runde 1 gelten weiter.

Geschlossen: V-1, V-2, M-1, M-2, V-3, V-4, V-5, V-6, V-7 (aus Runde 1)

| ID | Rolle | Schwere | Befund |
|---|---|---|---|
| V-8 | Verwalter | Minor | Ohne Schlüsselzahl druckt das PDF «Übergebene Schlüssel: nicht abgelesen» (`backend/src/services/handover-pdf.ts:115`). Schlüssel liest man nicht ab, und beide unterschreiben ein Protokoll ohne Schlüsselzahl. Gerade beim Auszug braucht der Vermieter diese Zahl, wenn er fehlende Schlüssel oder einen neuen Zylinder in Rechnung stellt. Fix: Bei leerem Feld eine Leerzeile zum Ausfüllen von Hand drucken (`handoverPdf.keysBlank` unten), dazu ein Unit-Test. |
| V-9 | Verwalter | Minor | Die Zählerzeile setzt in allen Sprachen `": "` ein (`handover-pdf.ts:113`). Im Französischen fehlt so das geschützte Leerzeichen vor dem Doppelpunkt («Électricité: 1234»), anders als bei `keysHandedOver` und `pdf-texts/fr.ts:13` (`colon: ' : '`). Fix: ein `colon` je Sprache in `HANDOVER_WORDING` (fr `' : '`, sonst `': '`). |
| V-10 | Verwalter | Minor | Der Toast `handover_created_toast` «liegt jetzt beim Mieter» lässt sich so lesen, als habe der Mieter das Protokoll schon erhalten. Beim Auszug ist aber erst gemeldet, was der Mieter wirklich bekommt (Art. 267a OR, Runde 1 M-1). Fix: Wortlaut unten, nach dem Muster «unter «Dokumente» auf dieser Seite» (`tenants_delete_has_contracts_documents`). |

## Wortlaut

| key | de | fr | it | en |
|---|---|---|---|---|
| handoverPdf.keysBlank | Übergebene Schlüssel: ________ | Clés remises : ________ | Chiavi consegnate: ________ | Keys handed over: ________ |
| handover_created_toast | Das Übergabeprotokoll ist erstellt und liegt unter «Dokumente» auf dieser Seite. Drucken Sie es zweimal aus und unterschreiben Sie beide Exemplare mit dem Mieter. | Le procès-verbal de remise est créé et se trouve sous « Documents » sur cette page. Imprimez-le en deux exemplaires et signez-les tous les deux avec le locataire. | Il verbale di consegna è stato creato e si trova in «Documenti» su questa pagina. Lo stampi in due esemplari e li firmi entrambi con l’inquilino. | The handover report has been created and is under «Documents» on this page. Print it twice and sign both copies with the tenant. |

(fr `keysBlank`: geschütztes Leerzeichen U+00A0 vor dem Doppelpunkt, wie bei `keysHandedOver`.)

## Nicht bestätigt

- Wie viele Tage «sofort» in Art. 267a OR bedeutet: unverändert seit Runde 1 offen, nur der Fedlex-Text ist geprüft, keine Urteile. **unsicher**. Die Texte nennen keine Zahl.
- Regionale Wörter fr «galetas» und it «tapparelle»: wie in Runde 1 nur aus meiner Sprachkenntnis, ohne Quelle.

Geprüft: `handover-texts.ts` entspricht in allen vier Sprachen Wort für Wort den Tabellen a) und b) aus Runde 1. Im Französischen stehen geschützte Leerzeichen (U+00A0) in den Guillemets und vor «:», das gilt auch für `messages/fr.json`. In `handover-pdf.ts` erscheinen Haftungsspalte, `noteMoveOut` und `signatureAssessment` nur beim Auszug und `noteMoveIn` nur beim Einzug. Die Tabelle zeigt alle Teile. Das Vertragsende steht auch beim Einzug im PDF, wenn der Mietvertrag eines hat; das ist bei befristeten Verträgen sachlich richtig. Leere Zähler zeigen «nicht abgelesen», das passt. `handover-rooms.ts` folgt der Liste aus V-2 (abgerundet, mindestens Zimmer 1). Die Zimmeranzahl kommt mit derselben Regel aus `earlier_sizes` wie `sizeOn` in `prorating.service.ts:321`, für den vorgeschlagenen Übergabetag. Verschiebt der Vermieter den Tag um wenige Tage, ist das vertretbar. «Anwesend» lautet «Mieter, Firmenname». Die Validierung in `src/lib/server/handover.ts` und im Backend verlangt die Beschreibung bei jedem Mangel und beim Auszug eine Haftung ohne Vorauswahl. «nicht vorhanden» hat keine Bemerkung. Alle `handover_*`- und `documents_handover_*`-Keys stimmen mit Tabelle c) überein. `handover_day_invalid` folgt dem bestehenden Muster («als TT.MM.JJJJ», fr «JJ.MM.AAAA», it «GG.MM.AAAA») und ist korrekt. Die fünf Zeilen in `UBIQUITOUS_LANGUAGE.md` und die vier in `i18n-begriffe.md` stimmen mit Teil d) überein und widersprechen «Auszug bestätigt» (Zeile 45) nicht. «Übergabetag» fehlt mit `TODO(fachlich prüfen, #1535)` und ist korrekt zurückgestellt. Der Auszug-Hinweis steht als Absatz über dem Übergabetag (`HandoverFields.svelte:24-26`). Die Szenario-Strings passen zu den Texten. Ein Produktentscheid ist nicht nötig.
