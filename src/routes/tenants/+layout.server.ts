import { requireChanging } from '$lib/backend-error';
import type { LayoutServerLoad } from './$types';

// #1528: a Betrachter gets the refusal page instead of a page to add or change a record
export const load: LayoutServerLoad = ({ locals, url }) => requireChanging(locals, url);
