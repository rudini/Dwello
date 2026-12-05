import type { Activity } from '../screenplay/actor';
import { Click, Enter, EnterDate, Press, Select } from '../screenplay/interactions';
import { contractSubmitButton } from '../targets/contract-form';
import { cpiBaseSelect, cpiInput, cpiMonthInput, referenceRateInput, rentFixedOnInput } from '../targets/rent-basis';

// a month of the scenario (JJJJ-MM) as the landlord types it (MM.JJJJ); leaving the field preselects the base (#1532)
const typedMonth = (month: string) => (month ? month.split('-').reverse().join('.') : '');
export const enterCpiMonth = (month: string): Activity => Enter.keyByKey(typedMonth(month)).intoAndLeave(cpiMonthInput);

/** Enters the rows of the scenario's table: an empty value empties the field, a base «keine» takes none */
export const recordRentBasis =
	(rows: Record<string, string>): Activity =>
	async (actor) => {
		const { Referenzzinssatz: rate, 'Landesindex der Konsumentenpreise': cpi, 'Letzte Mietzinsfestsetzung': fixedOn } = rows;
		const { 'Monat des Landesindex': month, 'Basis des Landesindex': base } = rows;
		if (rate !== undefined) await actor.attemptsTo(Enter.theValue(rate).into(referenceRateInput));
		if (cpi !== undefined) await actor.attemptsTo(Enter.theValue(cpi).into(cpiInput));
		if (month !== undefined) await actor.attemptsTo(enterCpiMonth(month));
		if (base) await actor.attemptsTo(Select.option(base === 'keine' ? '' : `${base}-01`).from(cpiBaseSelect));
		if (fixedOn !== undefined) await actor.attemptsTo(EnterDate.of(fixedOn).into(rentFixedOnInput));
		await actor.attemptsTo(Click.on(contractSubmitButton));
	};

/** Enters value and day, then the month last and saves with Enter there, without leaving the field (Copilot review of #1538) */
export const recordRentBasisWithEnterInMonth =
	(rows: Record<string, string>): Activity =>
	(actor) => {
		const { 'Landesindex der Konsumentenpreise': cpi, 'Letzte Mietzinsfestsetzung': fixedOn, 'Monat des Landesindex': month } = rows;
		return actor.attemptsTo(
			Enter.theValue(cpi).into(cpiInput),
			EnterDate.of(fixedOn).into(rentFixedOnInput),
			Enter.keyByKey(typedMonth(month)).into(cpiMonthInput),
			Press.theKey('Enter').on(cpiMonthInput)
		);
	};
