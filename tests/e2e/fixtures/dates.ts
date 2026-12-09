/** A day relative to today as YYYY-MM-DD, the Swiss day as the app counts it; calendar days, so a DST switch in between does not shift it */
export const inDays = (days: number) => {
	const day = new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' }));
	day.setUTCDate(day.getUTCDate() + days);
	return day.toISOString().slice(0, 10);
};

/** A YYYY-MM-DD date as the app shows it: DD.MM.YYYY */
export const swissDate = (iso: string) => iso.split('-').reverse().join('.');

/** The year of the invoices and statements «des laufenden Jahres» (dated today) */
export const thisYear = () => Number(inDays(0).slice(0, 4));

/** #1489: a day named relative to today, so a scenario does not turn red when a fixed date passes:
 * «1. des übernächsten Monats», «letzter Tag des viertnächsten Monats» (über-, dritt-, viert-, fünftnächsten) */
const relativeDay = /(1\.|letzte[nr]? Tag) des (über|dritt|viert|fünft)nächsten Monats/g;
const ahead: Record<string, number> = { über: 2, dritt: 3, viert: 4, fünft: 5 };
// read once, so a date entered and the text checked later agree across midnight (Copilot review of #1491)
const [year, month] = inDays(0).split('-').map(Number);
const dayNamed = (which: string, next: string) => {
	const last = which !== '1.';
	return new Date(Date.UTC(year, month - 1 + ahead[next] + Number(last), Number(!last))).toISOString().slice(0, 10);
};

/** A date as the scenario gives it, YYYY-MM-DD; a relative name becomes its day */
export const day = (date: string) => date.replace(relativeDay, (_, which: string, next: string) => dayNamed(which, next));

/** A text the app shows, its relative days as DD.MM.YYYY */
export const withDays = (text: string) =>
	text.replace(relativeDay, (_, which: string, next: string) => swissDate(dayNamed(which, next)));

/** A YYYY-MM-DD date as the app writes it out: «Freitag, 1. Januar 2027» */
export const longDay = (date: string) =>
	new Date(date).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
