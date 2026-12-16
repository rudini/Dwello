import { localName } from '$lib/names';
import { USER_TEXTS, userLine } from './audit-log-users';
import { m } from '$lib/paraglide/messages';
import { formatCurrency, formatDate, formatDateTime, normalizeDecimal } from '$lib/utils/format';

/** An entry of GET /api/v1/audit-log: what happened, with a snapshot of what it names (#357) */
type BackendEntry = {
	id: string;
	occurredAt: string;
	action: string;
	user: string | null; // #1529: who signed in or made the change
	details: Record<string, unknown>;
};
type Details = Record<string, string | number | boolean | null | undefined>;

type AuditEntry = { id: string; when: string; text: string; user: string };

// Microsoft: sign-ins recorded before #1686
const PROVIDERS: Record<string, string> = { google: 'Google', microsoft: 'Microsoft' };

// #817: the kind of data an AI program queried, named by the MCP tool (Fachprüfung 817-1 V-4)
const KINDS: Record<string, () => string> = {
	overview: m.audit_ai_key_kind_overview,
	buildings: m.audit_ai_key_kind_buildings,
	apartments: m.audit_ai_key_kind_apartments,
	tenants: m.audit_ai_key_kind_tenants,
	contracts: m.audit_ai_key_kind_contracts,
	invoices: m.audit_ai_key_kind_invoices,
	statements: m.audit_ai_key_kind_statements
};

// The entry in the UI language, built when it is shown (fach review V-9)
const TEXTS: Record<string, (d: Details) => string> = {
	login: (d) => (d.provider === 'local' ? m.audit_login_password() : m.audit_login({ provider: PROVIDERS[String(d.provider)] })),
	management_fee_changed: (d) =>
		m.audit_fee({ from: normalizeDecimal(String(d.from)), to: normalizeDecimal(String(d.to)) }),
	category_allocability_changed: (d) => {
		const name = localName(d as { name: string });
		if (d.allocable) return m.audit_category_included({ name });
		if (!d.invoices) return m.audit_category_excluded({ name });
		return d.invoices === 1
			? m.audit_category_excluded_invoice({ name })
			: m.audit_category_excluded_invoices({ name, count: Number(d.invoices) });
	},
	invoice_allocability_changed: (d) => {
		const values = {
			description: String(d.description),
			supplier: String(d.supplier),
			date: formatDate(String(d.invoiceDate)),
			amount: formatCurrency(Number(d.amount)),
			building: String(d.building)
		};
		return d.allocable ? m.audit_invoice_included(values) : m.audit_invoice_excluded(values);
	},
	// with its amount since #999 (Fachreview 999-1 V-5), a refund without its sign
	payment_reset: (d) =>
		!d.paidDate
			? m.audit_payment_reset_undated({ number: String(d.number) })
			: d.paidAmount
				? m.audit_payment_reset_amount({
						number: String(d.number),
						date: formatDate(String(d.paidDate)),
						amount: formatCurrency(Math.abs(Number(d.paidAmount)))
					})
				: m.audit_payment_reset({ number: String(d.number), date: formatDate(String(d.paidDate)) }),
	statement_corrected: (d) => m.audit_statement_corrected({ number: String(d.number) }),
	// #496: the export of all data, only its date and time (Fachreview 496-1 F-4)
	data_exported: () => m.audit_data_exported(),
	// #580: the KI chosen in the settings, with whom invoices went to
	ki_setting_changed: (d) =>
		d.mode === 'provider'
			? m.audit_ki_provider({ provider: String(d.provider), country: String(d.country) })
			: d.mode === 'none'
				? m.audit_ki_none()
				: m.audit_ki_local(),
	// #817: Zugangsschlüssel für KI-Programme, each call of the MCP server without contents
	access_key_created: (d) => m.audit_ai_key_created({ name: String(d.name) }),
	access_key_revoked: (d) => m.audit_ai_key_revoked({ name: String(d.name) }),
	access_key_expired: (d) => m.audit_ai_key_expired({ name: String(d.name) }),
	mcp_call: (d) => m.audit_ai_key_query({ name: String(d.name), kind: KINDS[String(d.tool)]() }),
	...USER_TEXTS
};

export const toAuditEntries = (entries: BackendEntry[]): AuditEntry[] =>
	entries.map(({ id, occurredAt, action, user, details }) => ({
		id,
		when: formatDateTime(occurredAt),
		text: TEXTS[action](details as Details),
		user: userLine(action, user)
	}));
