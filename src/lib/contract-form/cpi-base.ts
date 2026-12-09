/** «Basis des Landesindex» of a «Mietzinsgrundlage» (#1532) */

// the LIK bases of the BFS, newest first, each published from the month after it (Fachreview 1524-1 V-1)
export const CPI_BASES = [
	'2025-12',
	'2020-12',
	'2015-12',
	'2010-12',
	'2005-12',
	'2000-05',
	'1993-05',
	'1982-12'
].map((month) => `${month}-01`);

/** The base in force in a month (YYYY-MM-01): the newest one before it; '' before the oldest (#1532) */
export const baseOf = (month: string) => CPI_BASES.find((base) => base < month) ?? '';

/** The base after the month changed: a base the landlord chose stays (Fachreview 1524-2 V-8) */
export const preselectedBase = (previousMonth: string, base: string, month: string) =>
	(!base || base === baseOf(previousMonth)) && isMonth(month) ? baseOf(month) || base : base;

/** The month a later change compares with: the last valid one (Copilot review of #1538) */
export const keptMonth = (previous: string, month: string) => (isMonth(month) ? month : previous);

// only a month the backend takes preselects; «Februar 2022» or «2.22» keeps the base (Persona Helga 1524 P-1)
const isMonth = (month: string) =>
	month.length === 10 && month.endsWith('-01') && !isNaN(Date.parse(month));
