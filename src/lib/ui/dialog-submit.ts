import type { SubmitFunction } from '$app/forms';
import { goto } from '$app/navigation';

/**
 * A form that stays on its page after a result that is not a redirect, as before SvelteKit 3: from 3 on, an enhanced
 * form navigates to its action's address, and `?/name` drops the page's query (#1493). Every `update` takes the same
 */
export const stayOnPage: SubmitFunction = () => ({ update }) => update({ navigate: false });

type Result = Parameters<Exclude<Awaited<ReturnType<SubmitFunction>>, void>>[0]['result'];

/**
 * Submit of a confirmation dialog's form, which lies outside the dialog: adds the values of the dialog's fields,
 * keeps the dialog busy until the page has answered, then hands over the result
 */
export function dialogSubmit(
	fields: () => Record<string, string>,
	busy: (busy: boolean) => void,
	answered: (result: Result) => unknown,
	redirected?: () => void, // the action led to another page, which then shows
	deletes = false // the action deletes the record the page shows: the next page takes its place in the history
): SubmitFunction {
	return ({ formData }) => {
		for (const [name, value] of Object.entries(fields())) formData.set(name, value);
		busy(true);
		return async ({ result, update }) => {
			if (result.type === 'redirect') redirected?.();
			// browser back then leads to the page before the deleted record's, not to a page that no longer exists (#1047)
			if (result.type === 'redirect' && deletes)
				await goto(result.location, { replaceState: true, invalidateAll: true });
			else await update({ navigate: false });
			busy(false);
			await answered(result);
		};
	};
}
