/** What «Bankauszug hochladen» answers (#1516, #1517): the payments it proposes, those taken over before, the credits it
 * could not assign with their reason and the statements they can be recorded on, and how many were ignored before; with
 * `confirm` also how many it recorded and ignored */

/** Why Dwello did not assign a credit (#1517, fach-review 1517-1 V-3) */
export type ReasonCode =
	| 'above_rest'
	| 'paid_in_file'
	| 'paid_in_file_by_name'
	| 'paid'
	| 'replaced'
	| 'not_open'
	| 'before_period_end'
	| 'future'
	| 'recorded'
	| 'twice_in_file'
	| 'other_amount'
	| 'several'
	| 'none'
	| 'unknown_reference'
	| 'batch';

interface Named {
	statementId: string;
	statementNumber: string;
	tenant: string;
	apartment: string | null;
	periodStart: string;
	periodEnd: string;
	statementDate: string | null;
}

type CreditOfStatement = Named & { amount: string; bookingDate: string };

export interface PaymentImportReview {
	proposals: (CreditOfStatement & { bankRef: string | null; rest: string; early: boolean; byName: boolean; payer: string | null; text: string | null })[];
	imported: CreditOfStatement[];
	unassigned: {
		key: string; // what a choice names the credit by: its bank reference or HMAC key
		amount: string;
		bookingDate: string;
		payer: string | null;
		text: string | null;
		reason: { code: ReasonCode; statementNumber?: string; tenant?: string; rest?: string; excess?: string; periodEnd?: string };
		// `value` of a choice: the statement's id, or `rest:<id>` to record the open amount of an overpayment (1517-1 V-1)
		options: { value: string; kind: 'statement' | 'rest'; statementNumber: string; tenant: string; rest: string }[];
	}[];
	ignored: number;
	batch: boolean;
	recorded?: number;
	ignoredNow?: number;
	// after taking over: a statement a payment was recorded on still owes something (code review 1517-1 C-2)
	partNow?: boolean;
}
