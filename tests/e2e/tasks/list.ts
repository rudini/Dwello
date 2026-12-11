import type { Activity } from '../screenplay/actor';
import { Click, Enter, Navigate, Select, Wait } from '../screenplay/interactions';
import { Attribute, Value, Visibility } from '../screenplay/questions';
import { listFilter, listFilterToggle, listSearchField } from '../targets/list';

// #662: typed, not searched yet
export const typeIntoListSearch = (term: string) => Enter.theValue(term).into(listSearchField);

// #662: a filter applies on change, without «Suchen», and keeps the focus (#677), also when the choice did not focus
// it first (persona Helga H-2: the page jumped to the result); done once the address carries the choice
export const chooseInListFilter = (label: string, option: string): Activity => async (actor) => {
	const filter = listFilter(label);
	await actor.attemptsTo(Select.option({ label: option }).from(filter));
	const [name, value] = [await actor.answer(Attribute.named('name').of(filter)), await actor.answer(Value.of(filter))];
	await actor.attemptsTo(Wait.forUrl((url) => url.searchParams.get(name ?? '') === value));
};

// #1622: on the phone, the filters beside the search
export const openListFilters = Click.on(listFilterToggle);
// where the filters are folded (phone), the user opens them before choosing one
export const openFoldedListFilters: Activity = async (actor) => {
	if (await actor.answer(Visibility.of(listFilterToggle))) await actor.attemptsTo(openListFilters);
};
export const reloadList = Navigate.reload;
