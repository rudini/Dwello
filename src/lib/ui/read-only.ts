import { getContext, setContext } from 'svelte';

// #1528: a Betrachter reads every page, but no page shows him a control that changes data (the backend refuses the
// change itself). The root layout tells the components; without it (a component mounted alone) nothing is read-only
export const READ_ONLY = Symbol('read-only');

export const provideReadOnly = (readOnly: () => boolean) => setContext(READ_ONLY, readOnly);

/** Whether the signed-in person only reads; call it in the component's script, read the answer in the markup */
export const readOnly = (): (() => boolean) => getContext<(() => boolean) | undefined>(READ_ONLY) ?? (() => false);
