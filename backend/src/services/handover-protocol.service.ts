/**
 * Übergabeprotokoll (#1521): the condition of the apartment at a contract's Einzug or Auszug, as a PDF to sign on
 * paper, stored with the tenant's documents like an upload
 */

import type { Handover } from '../db/schema';
import { CodedError } from './coded-error';
import { getContract } from './contract.service';
import { createDocument } from './document.service';
import { a4Pdf, FONT } from './pdf-layout';

export interface HandoverInput {
	kind: Handover;
	handoverDate: string;
}

const TITLE: Record<Handover, string> = { move_in: 'Übergabeprotokoll Einzug', move_out: 'Übergabeprotokoll Auszug' };

export async function createHandoverProtocol(contractId: string, input: HandoverInput) {
	const contract = await getContract(contractId);
	if (!contract) throw new CodedError('CONTRACT_NOT_FOUND', 'Contract not found');
	const title = TITLE[input.kind];
	const pdf = await a4Pdf({}, (doc) => {
		doc.font(FONT.bold).fontSize(14).text(title);
	});
	return createDocument({
		tenantId: contract.tenantId,
		type: 'upload',
		contractId,
		handover: input.kind,
		title,
		fileName: `${title}.pdf`,
		content: pdf.toString('base64')
	});
}
