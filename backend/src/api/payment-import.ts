/** What «Bankauszug hochladen» answers (#1516): the payments it proposes, those taken over before, and how many credits it
 * could not assign; with `confirm` also how many it recorded */

interface CreditOfStatement {
	statementId: string;
	statementNumber: string;
	tenant: string;
	apartment: string | null;
	periodStart: string;
	periodEnd: string;
	statementDate: string | null;
	amount: string;
	bookingDate: string;
}

export interface PaymentImportReview {
	proposals: (CreditOfStatement & { bankRef: string | null; rest: string; early: boolean })[];
	imported: CreditOfStatement[];
	unassigned: number;
	batch: boolean;
	recorded?: number;
}
