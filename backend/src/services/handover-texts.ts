/**
 * Wording of the Übergabeprotokoll PDF in the tenant's Sprache (#1521), word for word from Fachreview 1521-1 b) and a)
 */

import type { Language } from '../db/schema';
import type { HandoverItem, HandoverRoomKind } from './handover-rooms';

type Wording = {
	title: { move_in: string; move_out: string };
	landlord: string;
	tenant: string;
	apartment: string; // {number}, {address}
	contractStart: string;
	contractEnd: string;
	handoverDay: string; // TODO(fachlich prüfen, #1535): «Übergabetag» has no glossary row yet
	present: string;
	sectionCondition: string;
	colItem: string;
	colState: string;
	colNote: string;
	colLiability: string;
	state: { ok: string; defect: string; absent: string };
	liability: { tenant: string; wear: string };
	sectionMeters: string;
	meter: { electricity: string; water: string; heating: string };
	notRecorded: string;
	sectionKeys: string;
	keysHandedOver: string; // {count}
	keysBlank: string; // no count: a line to fill in by hand (Fachreview 1521-2 V-8)
	sectionRemarks: string;
	sectionTenantRemarks: string;
	noteMoveIn: string;
	noteMoveOut: string;
	signatureConfirm: string;
	signatureAssessment: string;
	placeDate: string;
	signLandlord: string;
	signTenant: string;
	room: Record<HandoverRoomKind, string>; // room: Zimmer {n}
	item: Record<HandoverItem, string>;
};

export const HANDOVER_WORDING: Record<Language, Wording> = {
	de: {
		title: { move_in: 'Übergabeprotokoll Einzug', move_out: 'Übergabeprotokoll Auszug' },
		landlord: 'Vermieter',
		tenant: 'Mieter',
		apartment: 'Wohnung {number}, {address}',
		contractStart: 'Vertragsbeginn',
		contractEnd: 'Vertragsende',
		handoverDay: 'Übergabetag',
		present: 'Anwesend',
		sectionCondition: 'Zustand der Wohnung',
		colItem: 'Teil',
		colState: 'Zustand',
		colNote: 'Bemerkung',
		colLiability: 'Haftung',
		state: { ok: 'in Ordnung', defect: 'Mangel', absent: 'nicht vorhanden' },
		liability: { tenant: 'Mieter haftet', wear: 'normale Abnützung' },
		sectionMeters: 'Zählerstände',
		meter: { electricity: 'Strom', water: 'Wasser', heating: 'Heizung' },
		notRecorded: 'nicht abgelesen',
		sectionKeys: 'Schlüssel',
		keysHandedOver: 'Übergebene Schlüssel: {count}',
		keysBlank: 'Übergebene Schlüssel: ________',
		sectionRemarks: 'Weitere Bemerkungen',
		sectionTenantRemarks: 'Bemerkungen des Mieters',
		noteMoveIn:
			'Mängel, die bei der Übergabe nicht festgestellt wurden, meldet der Mieter dem Vermieter, sobald er sie bemerkt. Seine Rechte daraus bleiben bestehen (Art. 257g und 258 OR).',
		noteMoveOut:
			'Mit diesem Protokoll meldet der Vermieter dem Mieter die Mängel mit «Mieter haftet» (Art. 267a OR). Mängel, die bei der üblichen Prüfung nicht erkennbar waren, meldet er sofort, wenn er sie später entdeckt.',
		signatureConfirm:
			'Vermieter und Mieter bestätigen mit ihrer Unterschrift den festgehaltenen Zustand und dass sie je ein Exemplar erhalten haben. Ist der Mieter mit einem Eintrag nicht einverstanden, schreibt er dies unter «Bemerkungen des Mieters».',
		signatureAssessment: '«Mieter haftet» und «normale Abnützung» geben die Beurteilung des Vermieters wieder.',
		placeDate: 'Ort, Datum',
		signLandlord: 'Unterschrift Vermieter',
		signTenant: 'Unterschrift Mieter',
		room: {
			entrance: 'Eingang und Korridor',
			kitchen: 'Küche',
			bathroom: 'Bad und WC',
			room: 'Zimmer {n}',
			balcony: 'Balkon oder Sitzplatz',
			cellar: 'Keller oder Estrich',
			general: 'Ganze Wohnung'
		},
		item: {
			walls: 'Wände und Decke',
			floor: 'Boden',
			windows: 'Fenster und Storen',
			doors: 'Türen',
			electrics: 'Steckdosen, Schalter und Lampen',
			stove: 'Herd und Backofen',
			fridge: 'Kühlschrank',
			dishwasher: 'Geschirrspüler',
			hood: 'Dampfabzug',
			sink: 'Spülbecken und Armaturen',
			worktop: 'Abdeckung',
			cupboards: 'Schränke',
			washbasin: 'Lavabo',
			toilet: 'WC',
			shower: 'Dusche oder Badewanne',
			taps: 'Armaturen',
			mirror_cabinet: 'Spiegelschrank',
			railing: 'Geländer',
			cleaning: 'Reinigung',
			letterbox: 'Briefkasten'
		}
	},
	fr: {
		title: { move_in: 'Procès-verbal de remise – entrée', move_out: 'Procès-verbal de remise – sortie' },
		landlord: 'Bailleur',
		tenant: 'Locataire',
		apartment: 'Appartement {number}, {address}',
		contractStart: 'Début du contrat',
		contractEnd: 'Fin du contrat',
		handoverDay: 'Jour de la remise',
		present: 'Personnes présentes',
		sectionCondition: 'État de l’appartement',
		colItem: 'Élément',
		colState: 'État',
		colNote: 'Remarque',
		colLiability: 'Responsabilité',
		state: { ok: 'en ordre', defect: 'défaut', absent: 'inexistant' },
		liability: { tenant: 'à la charge du locataire', wear: 'usure normale' },
		sectionMeters: 'Relevés de compteur',
		meter: { electricity: 'Électricité', water: 'Eau', heating: 'Chauffage' },
		notRecorded: 'pas relevé',
		sectionKeys: 'Clés',
		keysHandedOver: 'Clés remises : {count}',
		keysBlank: 'Clés remises : ________',
		sectionRemarks: 'Autres remarques',
		sectionTenantRemarks: 'Remarques du locataire',
		noteMoveIn:
			'Le locataire signale au bailleur les défauts qui n’ont pas été constatés lors de la remise dès qu’il les remarque. Ses droits à cet égard demeurent (art. 257g et 258 CO).',
		noteMoveOut:
			'Par le présent procès-verbal, le bailleur avise le locataire des défauts marqués « à la charge du locataire » (art. 267a CO). S’il découvre plus tard des défauts qui ne pouvaient pas être découverts à l’aide des vérifications usuelles, il les signale immédiatement.',
		signatureConfirm:
			'Par leur signature, le bailleur et le locataire confirment l’état constaté et la réception d’un exemplaire chacun. Si le locataire n’est pas d’accord avec une mention, il l’indique sous « Remarques du locataire ».',
		signatureAssessment: '« À la charge du locataire » et « usure normale » reflètent l’appréciation du bailleur.',
		placeDate: 'Lieu, date',
		signLandlord: 'Signature du bailleur',
		signTenant: 'Signature du locataire',
		room: {
			entrance: 'Entrée et couloir',
			kitchen: 'Cuisine',
			bathroom: 'Salle de bains et WC',
			room: 'Pièce {n}',
			balcony: 'Balcon ou terrasse',
			cellar: 'Cave ou galetas',
			general: 'Tout l’appartement'
		},
		item: {
			walls: 'Murs et plafond',
			floor: 'Sol',
			windows: 'Fenêtres et stores',
			doors: 'Portes',
			electrics: 'Prises, interrupteurs et lampes',
			stove: 'Cuisinière et four',
			fridge: 'Réfrigérateur',
			dishwasher: 'Lave-vaisselle',
			hood: 'Hotte de ventilation',
			sink: 'Évier et robinetterie',
			worktop: 'Plan de travail',
			cupboards: 'Armoires',
			washbasin: 'Lavabo',
			toilet: 'WC',
			shower: 'Douche ou baignoire',
			taps: 'Robinetterie',
			mirror_cabinet: 'Armoire de toilette',
			railing: 'Garde-corps',
			cleaning: 'Nettoyage',
			letterbox: 'Boîte aux lettres'
		}
	},
	it: {
		title: { move_in: 'Verbale di consegna – entrata', move_out: 'Verbale di consegna – uscita' },
		landlord: 'Locatore',
		tenant: 'Inquilino',
		apartment: 'Appartamento {number}, {address}',
		contractStart: 'Inizio del contratto',
		contractEnd: 'Fine del contratto',
		handoverDay: 'Giorno della consegna',
		present: 'Presenti',
		sectionCondition: 'Stato dell’appartamento',
		colItem: 'Elemento',
		colState: 'Stato',
		colNote: 'Osservazione',
		colLiability: 'Responsabilità',
		state: { ok: 'in ordine', defect: 'difetto', absent: 'non presente' },
		liability: { tenant: 'a carico dell’inquilino', wear: 'usura normale' },
		sectionMeters: 'Letture dei contatori',
		meter: { electricity: 'Elettricità', water: 'Acqua', heating: 'Riscaldamento' },
		notRecorded: 'non letto',
		sectionKeys: 'Chiavi',
		keysHandedOver: 'Chiavi consegnate: {count}',
		keysBlank: 'Chiavi consegnate: ________',
		sectionRemarks: 'Altre osservazioni',
		sectionTenantRemarks: 'Osservazioni dell’inquilino',
		noteMoveIn:
			'L’inquilino segnala al locatore i difetti non constatati alla consegna non appena li nota. I suoi diritti al riguardo restano salvi (art. 257g e 258 CO).',
		noteMoveOut:
			'Con il presente verbale il locatore dà notizia all’inquilino dei difetti indicati «a carico dell’inquilino» (art. 267a CO). Se scopre più tardi difetti irriconoscibili mediante l’ordinaria verifica, ne dà subito notizia.',
		signatureConfirm:
			'Con la loro firma locatore e inquilino confermano lo stato constatato e di aver ricevuto un esemplare ciascuno. Se l’inquilino non è d’accordo con un’indicazione, lo annota sotto «Osservazioni dell’inquilino».',
		signatureAssessment: '«A carico dell’inquilino» e «usura normale» riflettono la valutazione del locatore.',
		placeDate: 'Luogo, data',
		signLandlord: 'Firma del locatore',
		signTenant: 'Firma dell’inquilino',
		room: {
			entrance: 'Ingresso e corridoio',
			kitchen: 'Cucina',
			bathroom: 'Bagno e WC',
			room: 'Locale {n}',
			balcony: 'Balcone o terrazza',
			cellar: 'Cantina o solaio',
			general: 'Tutto l’appartamento'
		},
		item: {
			walls: 'Pareti e soffitto',
			floor: 'Pavimento',
			windows: 'Finestre e tapparelle',
			doors: 'Porte',
			electrics: 'Prese, interruttori e lampade',
			stove: 'Piano di cottura e forno',
			fridge: 'Frigorifero',
			dishwasher: 'Lavastoviglie',
			hood: 'Cappa aspirante',
			sink: 'Lavello e rubinetteria',
			worktop: 'Piano di lavoro',
			cupboards: 'Armadi',
			washbasin: 'Lavabo',
			toilet: 'WC',
			shower: 'Doccia o vasca da bagno',
			taps: 'Rubinetteria',
			mirror_cabinet: 'Armadietto a specchio',
			railing: 'Ringhiera',
			cleaning: 'Pulizia',
			letterbox: 'Buca delle lettere'
		}
	},
	en: {
		title: { move_in: 'Handover report – move-in', move_out: 'Handover report – move-out' },
		landlord: 'Landlord',
		tenant: 'Tenant',
		apartment: 'Apartment {number}, {address}',
		contractStart: 'Contract start',
		contractEnd: 'Contract end',
		handoverDay: 'Handover day',
		present: 'Present',
		sectionCondition: 'Condition of the apartment',
		colItem: 'Item',
		colState: 'Condition',
		colNote: 'Note',
		colLiability: 'Liability',
		state: { ok: 'in order', defect: 'defect', absent: 'not present' },
		liability: { tenant: 'tenant liable', wear: 'normal wear and tear' },
		sectionMeters: 'Meter readings',
		meter: { electricity: 'Electricity', water: 'Water', heating: 'Heating' },
		notRecorded: 'not read',
		sectionKeys: 'Keys',
		keysHandedOver: 'Keys handed over: {count}',
		keysBlank: 'Keys handed over: ________',
		sectionRemarks: 'Further remarks',
		sectionTenantRemarks: 'Tenant’s remarks',
		noteMoveIn:
			'The tenant reports to the landlord any defects not found at the handover as soon as he or she notices them. The tenant’s rights in respect of them remain (Art. 257g and 258 CO).',
		noteMoveOut:
			'With this report the landlord notifies the tenant of the defects marked «tenant liable» (Art. 267a CO). If the landlord later discovers defects that could not be found by the usual inspection, he or she notifies them immediately.',
		signatureConfirm:
			'By signing, the landlord and the tenant confirm the condition recorded and that each has received a copy. If the tenant disagrees with an entry, he or she notes this under «Tenant’s remarks».',
		signatureAssessment: '«Tenant liable» and «normal wear and tear» are the landlord’s assessment.',
		placeDate: 'Place, date',
		signLandlord: 'Landlord’s signature',
		signTenant: 'Tenant’s signature',
		room: {
			entrance: 'Entrance and hallway',
			kitchen: 'Kitchen',
			bathroom: 'Bathroom and toilet',
			room: 'Room {n}',
			balcony: 'Balcony or patio',
			cellar: 'Cellar or attic',
			general: 'Whole apartment'
		},
		item: {
			walls: 'Walls and ceiling',
			floor: 'Floor',
			windows: 'Windows and blinds',
			doors: 'Doors',
			electrics: 'Sockets, switches and lights',
			stove: 'Hob and oven',
			fridge: 'Fridge',
			dishwasher: 'Dishwasher',
			hood: 'Extractor hood',
			sink: 'Sink and taps',
			worktop: 'Worktop',
			cupboards: 'Cupboards',
			washbasin: 'Washbasin',
			toilet: 'Toilet',
			shower: 'Shower or bath',
			taps: 'Taps',
			mirror_cabinet: 'Mirror cabinet',
			railing: 'Railing',
			cleaning: 'Cleaning',
			letterbox: 'Letterbox'
		}
	}
};
