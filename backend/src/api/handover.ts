/**
 * The answer of `GET /contracts/:id/handover/:kind`: what the form of an Übergabeprotokoll starts with (#1521); the
 * service checks its answer against it, the BFF reads it; handover-rooms.ts holds no Bun-only code
 */

import type { Handover, Language } from '../db/schema';
import type { HandoverRoom } from '../services/handover-rooms';

export type { HandoverItem, HandoverRoom } from '../services/handover-rooms';

export interface HandoverStart {
	kind: Handover;
	tenantId: string;
	tenant: string;
	language: Language; // the PDF's: the tenant's Sprache
	landlord: string; // the Firmenadresse's name, '' without one
	handoverDate: string; // proposed: Vertragsbeginn or Vertragsende
	present: string;
	rooms: HandoverRoom[];
	// Einzug only: the Vormieter's Übergabeprotokoll Auszug to show the new tenant (#1523), null without one
	previous?: { documentId: string; tenant: string; createdAt: string } | null;
}
