import { afterEach, describe, expect, it } from 'vitest';
import { baseLocale, overwriteGetLocale } from '$lib/paraglide/runtime';
import { overviewTasks, type OverviewInput } from '$lib/overview';

// #1519: after the Vertragsende a Mietzinsdepot not released, with the day one year after the end (Art. 257e Abs. 3 OR);
// the texts word for word from Fachreview 1519-1 in four languages
const input = (openDeposits: OverviewInput['openDeposits']): OverviewInput => ({
	portfolio: { totalBuildings: 1, totalApartments: 1, occupiedApartments: 1, reletApartments: 0 },
	statementCounts: { draft: 0, toSend: 0, sent: 0, paid: 0, overdue: 0 },
	dueStatements: [],
	lettersToSend: 0,
	noticedContracts: [],
	expiredContracts: [],
	openDeposits
});
const open = {
	id: 'c1',
	tenantName: 'Anna Keller',
	endDate: '2026-11-09',
	releaseBy: '2027-11-09',
	passed: false,
	requestedOn: null
};
const passed = { ...open, endDate: '2025-06-30', releaseBy: '2026-06-30', passed: true };
const requested = { ...passed, requestedOn: '2025-07-10' };
const task = (deposit: typeof open | typeof requested) =>
	overviewTasks(input([deposit])).find((t) => t.id === 'deposit-c1');

afterEach(() => overwriteGetLocale(() => baseLocale));

describe('Aufgabe zur Freigabe des Mietzinsdepots', () => {
	it('nennt vor Ablauf der Frist den Tag, bis zu dem Forderungen rechtlich geltend zu machen sind, und führt zum Mietvertrag', () => {
		expect(task(open)).toEqual(
			expect.objectContaining({
				title: 'Mietzinsdepot von Anna Keller freigeben',
				text: 'Der Mietvertrag endete am 09.11.2026. Geben Sie das Mietzinsdepot frei, wenn Sie nichts mehr fordern. Haben Sie noch Forderungen, etwa eine Nachzahlung aus der Schlussabrechnung? Dann machen Sie diese bis zum 09.11.2027 rechtlich geltend, zum Beispiel mit einer Betreibung. Ein Brief an den Mieter genügt nicht. Nach diesem Tag kann der Mieter das Mietzinsdepot sonst ohne Ihre Zustimmung von der Bank zurückverlangen (Art. 257e Abs. 3 OR).',
				href: '/contracts/c1',
				action: 'Mietzinsdepot ansehen'
			})
		);
	});

	it('sagt nach Ablauf der Frist, was nun gilt', () => {
		expect(task(passed)?.text).toBe(
			'Der Mietvertrag endete am 30.06.2025. Die Frist von einem Jahr für Ihre Forderungen endete am 30.06.2026. Haben Sie bis dahin keine Forderung rechtlich geltend gemacht, kann der Mieter das Mietzinsdepot ohne Ihre Zustimmung von der Bank zurückverlangen (Art. 257e Abs. 3 OR). Geben Sie es frei, wenn Sie nichts mehr fordern. Halten Sie fest, sobald die Bank das Mietzinsdepot freigegeben hat.'
		);
	});

	// Fachreview 1519-1 V-1: wer der Freigabe zugestimmt hat, braucht die Frist nicht
	it('nennt bei beantragter Freigabe den Tag des Antrags statt der Frist', () => {
		expect(task(requested)?.text).toBe(
			'Der Mietvertrag endete am 30.06.2025. Die Freigabe wurde am 10.07.2025 bei der Bank beantragt. Halten Sie fest, sobald die Bank das Mietzinsdepot freigegeben hat.'
		);
	});

	it.each([
		[
			'fr',
			'Libérer la garantie de loyer de Anna Keller',
			'Le contrat de bail a pris fin le 09.11.2026. Libérez la garantie de loyer si vous ne réclamez plus rien. Avez-vous encore des prétentions, par exemple un montant à payer selon le décompte final ? Faites-les valoir en justice d’ici au 09.11.2027, par exemple par une poursuite. Une lettre au locataire ne suffit pas. Sinon, après ce jour, le locataire peut exiger de la banque la restitution de la garantie de loyer sans votre accord (art. 257e, al. 3, CO).',
			'Le contrat de bail a pris fin le 30.06.2025. Le délai d’un an pour vos prétentions a pris fin le 30.06.2026. Si vous n’avez fait valoir aucune prétention en justice ou par une poursuite jusqu’à cette date, le locataire peut exiger de la banque la restitution de la garantie de loyer sans votre accord (art. 257e, al. 3, CO). Libérez-la si vous ne réclamez plus rien. Enregistrez-le dès que la banque a libéré la garantie de loyer.',
			'Le contrat de bail a pris fin le 30.06.2025. La libération a été demandée à la banque le 10.07.2025. Enregistrez-le dès que la banque a libéré la garantie de loyer.',
			'Voir la garantie de loyer'
		],
		[
			'it',
			'Svincolare il deposito di garanzia di Anna Keller',
			'Il contratto di locazione è terminato il 09.11.2026. Svincoli il deposito di garanzia se non pretende più nulla. Ha ancora delle pretese, per esempio un importo dovuto secondo il conteggio finale? Le faccia valere giuridicamente entro il 09.11.2027, per esempio con un’esecuzione. Una lettera all’inquilino non basta. Altrimenti, dopo questo giorno l’inquilino può pretendere dalla banca la restituzione del deposito di garanzia senza il suo consenso (art. 257e cpv. 3 CO).',
			'Il contratto di locazione è terminato il 30.06.2025. Il termine di un anno per le sue pretese è scaduto il 30.06.2026. Se fino a quel giorno non ha fatto valere giuridicamente alcuna pretesa, l’inquilino può pretendere dalla banca la restituzione del deposito di garanzia senza il suo consenso (art. 257e cpv. 3 CO). Lo svincoli se non pretende più nulla. Lo registri non appena la banca ha svincolato il deposito di garanzia.',
			'Il contratto di locazione è terminato il 30.06.2025. Lo svincolo è stato richiesto alla banca il 10.07.2025. Lo registri non appena la banca ha svincolato il deposito di garanzia.',
			'Vedere il deposito di garanzia'
		],
		[
			'en',
			'Release the rent deposit of Anna Keller',
			'The rental contract ended on 09.11.2026. Release the rent deposit if you have no further claims. Do you still have claims, such as an amount due from the final statement? Then assert them legally by 09.11.2027, for example through debt collection proceedings. A letter to the tenant is not enough. Otherwise, after that day the tenant can ask the bank to pay out the rent deposit without your consent (Art. 257e para. 3 CO).',
			'The rental contract ended on 30.06.2025. The one-year period for your claims ended on 30.06.2026. If you had not asserted a claim legally by then, the tenant can ask the bank to pay out the rent deposit without your consent (Art. 257e para. 3 CO). Release it if you have no further claims. Record it as soon as the bank has released the rent deposit.',
			'The rental contract ended on 30.06.2025. The release was requested from the bank on 10.07.2025. Record it as soon as the bank has released the rent deposit.',
			'View rent deposit'
		]
	] as const)(
		'sagt es auf %s mit den Worten des Fachreviews',
		(locale, title, openText, passedText, requestedText, action) => {
			overwriteGetLocale(() => locale);
			expect(task(open)).toEqual(expect.objectContaining({ title, text: openText, action }));
			expect(task(passed)?.text).toBe(passedText);
			expect(task(requested)?.text).toBe(requestedText);
		}
	);
});
