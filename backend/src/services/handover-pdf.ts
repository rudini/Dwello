/**
 * The Übergabeprotokoll as an A4 PDF in the tenant's Sprache (#1521): every item of every room with its state, the
 * meter readings, keys and remarks, room for the tenant's remarks and both signatures on paper (Fachreview 1521-1)
 */

import type { Handover, Language } from '../db/schema';
import { formatSwissDate } from './pdf-format';
import { a4Pdf, COLORS, FONT, heading, PAGE, room, rule, type Doc } from './pdf-layout';
import type { HandoverRoom } from './handover-rooms';
import { HANDOVER_WORDING } from './handover-texts';

export type HandoverCondition = 'ok' | 'defect' | 'absent';
export type HandoverLiability = 'tenant' | 'wear';
export interface HandoverEntry {
	condition: HandoverCondition;
	note?: string;
	liability?: HandoverLiability; // a defect at Auszug only
}
export type HandoverMeters = { electricity: string; water: string; heating: string };

export interface HandoverProtocol {
	kind: Handover;
	handoverDate: string;
	present: string;
	landlord: string;
	tenant: string;
	apartment: { number: string; address: string };
	contractStart: string;
	contractEnd: string | null;
	rooms: HandoverRoom[];
	entries: Partial<Record<string, HandoverEntry>>; // by `<room id>/<item>`; an item without one is «in Ordnung»
	meters: HandoverMeters;
	keys: number | null;
	remarks: string;
}

const fill = (text: string, values: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));

// Item | state | note (| liability at Auszug)
const columns = (moveOut: boolean) => {
	const noteWidth = moveOut ? 172 : 262;
	return [
		{ x: PAGE.left, width: 140 },
		{ x: PAGE.left + 146, width: 72 },
		{ x: PAGE.left + 224, width: noteWidth },
		...(moveOut ? [{ x: PAGE.left + 402, width: 79.9 }] : [])
	];
};

function tableRow(doc: Doc, cells: string[], y: number, moveOut: boolean, bold = false) {
	const cols = columns(moveOut);
	doc.font(bold ? FONT.bold : FONT.regular).fontSize(8.5).fillColor(COLORS.ink);
	const height = Math.max(...cells.map((cell, i) => doc.heightOfString(cell, { width: cols[i].width })));
	const top = room(doc, y, height + 6);
	cells.forEach((cell, i) => doc.text(cell, cols[i].x, top, { width: cols[i].width }));
	return top + height + 6;
}

function paragraph(doc: Doc, text: string, y: number, size = 9) {
	doc.font(FONT.regular).fontSize(size).fillColor(COLORS.ink);
	const top = room(doc, y, doc.heightOfString(text, { width: PAGE.right - PAGE.left }) + 4);
	doc.text(text, PAGE.left, top, { width: PAGE.right - PAGE.left });
	return doc.y + 4;
}

type Wording = (typeof HANDOVER_WORDING)[Language];
type Section = (doc: Doc, w: Wording, protocol: HandoverProtocol, y: number) => number;

const moveOutOf = (protocol: HandoverProtocol) => protocol.kind === 'move_out';

// Parties, apartment, contract days, Übergabetag and who is present
const facts: Section = (doc, w, protocol, y) => {
	const end: [string, string][] = protocol.contractEnd ? [[w.contractEnd, formatSwissDate(protocol.contractEnd)]] : [];
	const rows: [string, string][] = [
		[w.landlord, protocol.landlord],
		[w.tenant, protocol.tenant],
		['', fill(w.apartment, protocol.apartment)],
		[w.contractStart, formatSwissDate(protocol.contractStart)],
		...end,
		[w.handoverDay, formatSwissDate(protocol.handoverDate)],
		[w.present, protocol.present]
	];
	for (const [label, value] of rows) {
		doc.font(FONT.bold).fontSize(9).text(label, PAGE.left, y, { width: 120 });
		doc.font(FONT.regular).text(value, PAGE.left + 126, y, { width: PAGE.right - PAGE.left - 126 });
		y = doc.y + 3;
	}
	return y;
};

// Every item of every room, «in Ordnung» unless entered otherwise; at Auszug with the liability of a defect
const condition: Section = (doc, w, protocol, y) => {
	const moveOut = moveOutOf(protocol);
	// the liability column only at Auszug
	const liability = (entry: HandoverEntry) => (moveOut ? [entry.liability ? w.liability[entry.liability] : ''] : []);
	const header = [w.colItem, w.colState, w.colNote, w.colLiability].slice(0, moveOut ? 4 : 3);
	y = heading(doc, w.sectionCondition, y + 10);
	for (const handoverRoom of protocol.rooms) {
		y = heading(doc, fill(w.room[handoverRoom.kind], { n: handoverRoom.number }), y + 4, 60);
		y = tableRow(doc, header, y, moveOut, true);
		for (const item of handoverRoom.items) {
			const entry: HandoverEntry = { condition: 'ok', note: '', ...protocol.entries[`${handoverRoom.id}/${item}`] };
			y = tableRow(doc, [w.item[item], w.state[entry.condition], entry.note!, ...liability(entry)], y, moveOut);
		}
	}
	return y;
};

// Meter readings, keys, the landlord's remarks and the note of Einzug or Auszug (Art. 267a OR)
const readings: Section = (doc, w, protocol, y) => {
	y = heading(doc, w.sectionMeters, y + 10);
	for (const meter of ['electricity', 'water', 'heating'] as const)
		y = paragraph(doc, `${w.meter[meter]}: ${protocol.meters[meter].trim() || w.notRecorded}`, y);
	y = heading(doc, w.sectionKeys, y + 10);
	y = paragraph(doc, protocol.keys === null ? w.keysBlank : fill(w.keysHandedOver, { count: protocol.keys }), y);
	const remarks = protocol.remarks.trim();
	if (remarks) y = paragraph(doc, remarks, heading(doc, w.sectionRemarks, y + 10));
	return paragraph(doc, moveOutOf(protocol) ? w.noteMoveOut : w.noteMoveIn, y + 10);
};

// The tenant's objections, written by hand (Fachreview 1521-1 M-2), then both signatures on paper
const signatures: Section = (doc, w, protocol, y) => {
	y = heading(doc, w.sectionTenantRemarks, room(doc, y + 10, 220));
	for (let line = 0; line < 4; line++) rule(doc, (y += 22));
	y = paragraph(doc, w.signatureConfirm, y + 12);
	if (moveOutOf(protocol)) y = paragraph(doc, w.signatureAssessment, y);
	y += 40;
	const half = (PAGE.right - PAGE.left) / 2;
	for (const [i, label] of [w.signLandlord, w.signTenant].entries()) {
		const x = PAGE.left + i * half;
		doc.lineWidth(0.5).strokeColor(COLORS.line).moveTo(x, y).lineTo(x + half - 20, y).stroke();
		doc.font(FONT.regular).fontSize(8.5).fillColor(COLORS.muted).text(`${w.placeDate} / ${label}`, x, y + 4, { width: half - 20 });
	}
	return y;
};

export async function renderHandoverPdf(protocol: HandoverProtocol, language: Language) {
	const w = HANDOVER_WORDING[language];
	return a4Pdf({ margins: { top: 50, bottom: 50, left: PAGE.left, right: PAGE.width - PAGE.right } }, (doc) => {
		doc.font(FONT.bold).fontSize(16).fillColor(COLORS.ink).text(w.title[protocol.kind], PAGE.left, 50);
		[facts, condition, readings, signatures].reduce((y, section) => section(doc, w, protocol, y), doc.y + 10);
	});
}
