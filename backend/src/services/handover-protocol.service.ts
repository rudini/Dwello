/**
 * Übergabeprotokoll (#1521): the condition of the apartment at a contract's Einzug or Auszug, as a PDF to sign on
 * paper, stored with the tenant's documents like an upload
 */

import { and, desc, eq, lt } from 'drizzle-orm';
import { db } from '../db/connection';
import { apartments, documents, rentalContracts, tenants, type Handover } from '../db/schema';
import { getTypedConfig } from './config.service';
import { getContract } from './contract.service';
import { createDocument } from './document.service';
import { renderHandoverPdf, type HandoverEntry, type HandoverMeters } from './handover-pdf';
import { handoverRooms } from './handover-rooms';
import { HANDOVER_WORDING } from './handover-texts';

export interface HandoverInput {
	kind: Handover;
	handoverDate: string;
	present: string;
	entries: (HandoverEntry & { room: string; item: string })[]; // the items not «in Ordnung»
	meters: HandoverMeters;
	keys: number | null; // null: not counted
	remarks: string;
}

/**
 * The Vormieter's newest Übergabeprotokoll Auszug (Art. 256a Abs. 1 OR, #1523): of the contract of the same apartment
 * just before, only if another tenant had it (Fachreview 1523-1 V-4); older contracts do not count. TODO(fachlich
 * prüfen, #1577): the term «Vormieter»
 */
async function previousMoveOut(contract: { id: string; apartmentId: string; tenantId: string; startDate: string }) {
	const [before] = await db
		.select({ id: rentalContracts.id, tenantId: rentalContracts.tenantId })
		.from(rentalContracts)
		.where(and(eq(rentalContracts.apartmentId, contract.apartmentId), lt(rentalContracts.startDate, contract.startDate)))
		.orderBy(desc(rentalContracts.startDate))
		.limit(1);
	if (!before || before.tenantId === contract.tenantId) return null;
	const [protocol] = await db
		.select({ documentId: documents.id, firstName: tenants.firstName, lastName: tenants.lastName, createdAt: documents.createdAt })
		.from(documents)
		.innerJoin(tenants, eq(tenants.id, documents.tenantId))
		.where(and(eq(documents.contractId, before.id), eq(documents.handover, 'move_out')))
		.orderBy(desc(documents.createdAt))
		.limit(1);
	return protocol
		? { documentId: protocol.documentId, tenant: `${protocol.firstName} ${protocol.lastName}`, createdAt: protocol.createdAt.toISOString() }
		: null;
}

/**
 * The contract's protocol as the form starts it: the Übergabetag proposed (Vertragsbeginn, Vertragsende), who is
 * present, and the rooms by the Zimmeranzahl of that day (Fachreview 1521-1 V-3, V-5); null without the contract or,
 * for an Auszug, without a Vertragsende
 */
export async function handoverStart(contractId: string, kind: Handover) {
	const contract = await getContract(contractId);
	const day = contract && { move_in: contract.startDate, move_out: contract.endDate }[kind];
	if (!day) return null;
	const [apartment] = await db
		.select({ rooms: apartments.rooms, earlierSizes: apartments.earlierSizes })
		.from(apartments)
		.where(eq(apartments.id, contract.apartmentId));
	const rooms = Number(apartment.earlierSizes.find((earlier) => earlier.until >= day)?.rooms ?? apartment.rooms);
	const tenant = `${contract.tenant.firstName} ${contract.tenant.lastName}`;
	const landlord = await getTypedConfig('company_name');
	return {
		contract,
		kind,
		tenantId: contract.tenantId,
		tenant,
		language: contract.tenant.language,
		landlord,
		handoverDate: day,
		present: [tenant, landlord].filter(Boolean).join(', '),
		rooms: handoverRooms(rooms),
		...(kind === 'move_in' && { previous: await previousMoveOut(contract) })
	};
}

/** Why the entries are no notice (Fachreview 1521-1 M-1): a defect needs its description, at Auszug its liability */
const incomplete = (input: HandoverInput) =>
	input.entries.some(
		(entry) => entry.condition === 'defect' && (!entry.note?.trim() || (input.kind === 'move_out' && !entry.liability))
	);

/** The PDF stored with the tenant's documents; null without the contract (or its Vertragsende), 'incomplete' refused */
export async function createHandoverProtocol(contractId: string, input: HandoverInput) {
	const start = await handoverStart(contractId, input.kind);
	if (!start) return null;
	if (incomplete(input)) return 'incomplete' as const;
	const { contract, tenant, landlord, rooms } = start;
	const language = contract.tenant.language;
	const pdf = await renderHandoverPdf(
		{
			kind: input.kind,
			handoverDate: input.handoverDate,
			present: input.present,
			landlord,
			tenant,
			apartment: {
				number: contract.apartment.number,
				address: `${contract.building.address}, ${contract.building.postalCode} ${contract.building.city}`
			},
			contractStart: contract.startDate,
			contractEnd: contract.endDate,
			rooms,
			entries: Object.fromEntries(input.entries.map(({ room, item, ...entry }) => [`${room}/${item}`, entry])),
			meters: input.meters,
			keys: input.keys,
			remarks: input.remarks
		},
		language
	);
	const title = HANDOVER_WORDING[language].title[input.kind];
	return createDocument({
		tenantId: contract.tenantId,
		type: 'upload',
		contractId,
		handover: input.kind,
		title,
		fileName: `${title} ${input.handoverDate}.pdf`,
		content: pdf.toString('base64')
	});
}
