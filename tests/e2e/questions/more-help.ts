import { type Question, question } from '../screenplay/actor';
import { Attribute, Text, Visibility } from '../screenplay/questions';
import {
	firstLegendExplanation,
	helpStart,
	legendExplanations,
	legendSentence,
	legendTerms,
	moreHelp,
	moreHelpLabel,
	STATUS_LEGEND
} from '../targets/more-help';
import { settingHelpAtOnce } from './settings';

// #1627: where a long help text shows its start, and where its rest stands behind «Mehr dazu»
type Help = { start: Question<string | null>; more?: string };
/** Two paragraphs that show one after the other */
const both = (first: Question<string | null>, second: Question<string | null>) =>
	question(`${first} and ${second}`, async (actor) => `${await first.answeredBy(actor)} ${await second.answeredBy(actor)}`);
const setting = (name: string, folded = true): Help => ({
	start: settingHelpAtOnce(name),
	more: folded ? `${name}-help-more` : undefined
});
const HELPS: Record<string, Help> = {
	Tankbestand: { start: Text.of(helpStart('fuel-stocks-intro-first')), more: 'fuel-stocks-intro-more' },
	Dokumente: { start: Text.of(helpStart('page-purpose')), more: 'page-purpose-more' },
	'Mieter und Wohnung': {
		start: both(Text.of(helpStart('contract-parties-first')), Text.of(helpStart('contract-parties-mistake'))),
		more: 'contract-parties-more'
	},
	'Verwaltungspauschale in %': setting('managementFeePercent', false),
	'Zahlungsfrist (Tage)': setting('paymentDeadlineDays', false),
	'Mahnfrist (Tage)': setting('reminderAfterDays'),
	IBAN: setting('iban', false),
	'Kontoinhaber ist der Absender': setting('accountHolderIsSender', false)
};
const more = (place: string) => {
	const testid = HELPS[place].more;
	if (!testid) throw new Error(`Die Hilfe zu «${place}» hat kein «Mehr dazu»`);
	return testid;
};

/** What the help shows without opening anything */
export const helpShownAtOnce = (place: string) => HELPS[place].start;
export const moreLabel = (place: string) => Text.of(moreHelpLabel(more(place)));
const closed = (testid: string) => Attribute.named('open').of(moreHelp(testid));
/** The text behind «Mehr dazu» while it is closed; null once it is open or missing */
export const textBehindMore = (place: string) =>
	question(`the text behind «Mehr dazu» at ${place}`, async (actor) =>
		(await closed(more(place)).answeredBy(actor)) === null ? Text.of(moreHelp(more(place))).answeredBy(actor) : null
	);

export const legendTitle = Text.of(moreHelpLabel(STATUS_LEGEND));
export const legendOpen = Visibility.of(firstLegendExplanation);
/** What the open legend says about one Mietstatus; null while it is closed */
export const legendExplanation = (status: string) =>
	question(`the legend's explanation of ${status}`, async (actor) => {
		const terms = await Text.ofAll(legendTerms).answeredBy(actor);
		const explanations = await Text.ofAll(legendExplanations).answeredBy(actor);
		const shown = await Visibility.of(legendSentence(explanations[terms.indexOf(status)] ?? '', true)).answeredBy(actor);
		return shown ? explanations[terms.indexOf(status)] : null;
	});
export const legendSays = (text: string) => Visibility.of(legendSentence(text));
