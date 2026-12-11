import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/test';
import { runningContractEditHintText } from '../questions/contract-form';
import {
	helpShownAtOnce,
	legendExplanation,
	legendOpen,
	legendSays,
	legendTitle,
	moreLabel,
	textBehindMore
} from '../questions/more-help';
import { openStatusLegend } from '../tasks/more-help';

const { When, Then } = createBdd(test);

// #1627: a long help text shows its start; the rest stands behind «Mehr dazu»
Then('zeigt die Hilfe zu {string} ohne Aufklappen {string}', async ({ verwalter }, place: string, text: string) => {
	await verwalter.sees(helpShownAtOnce(place)).toContain(text);
});

Then('heisst «Mehr dazu» in der Hilfe zu {string} {string}', async ({ verwalter }, place: string, label: string) => {
	await verwalter.sees(moreLabel(place)).toBe(label);
});

Then('steht in der Hilfe zu {string} hinter «Mehr dazu» {string}', async ({ verwalter }, place: string, text: string) => {
	await verwalter.sees(textBehindMore(place)).toContain(text);
});

Then('zeigt die Seite die Legende {string} zugeklappt', async ({ verwalter }, title: string) => {
	await verwalter.sees(legendTitle).toBe(title);
	await verwalter.sees(legendOpen).toBe(false);
});

When('der Liegenschaftsverwalter die Legende zum Mietstatus öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openStatusLegend);
});

Then('erklärt die Legende den Mietstatus {string} mit {string}', async ({ verwalter }, status: string, text: string) => {
	await verwalter.sees(legendExplanation(status)).toBe(text);
});

Then('erklärt die Legende {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(legendSays(text)).toBe(true);
});

Then('bleibt der Hinweis {string} sichtbar', async ({ verwalter }, title: string) => {
	await verwalter.sees(runningContractEditHintText).toContain(title);
});
