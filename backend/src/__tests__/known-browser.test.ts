import { afterEach, describe, expect, it, setSystemTime } from 'bun:test';
import { checkCounted, LOCK_MS, MAX_FAILED_ATTEMPTS } from '../services/known-browser.service';

const refused = (until?: Date) => new Error(until ? 'locked' : 'invalid');
const wrong = (key: string) => checkCounted(key, async () => false as const, refused).catch((e: Error) => e.message);
const right = (key: string) => checkCounted(key, async () => 'signed in', refused).catch((e: Error) => e.message);

async function lock(key: string) {
	for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) await wrong(key);
}

afterEach(() => setSystemTime());

describe('Zählung eines bekannten Browsers (#1701)', () => {
	it('beginnt nach Ablauf der Sperre von vorn', async () => {
		const key = `browser:${crypto.randomUUID()}`;
		await lock(key);
		expect(await right(key)).toBe('locked');
		setSystemTime(new Date(Date.now() + LOCK_MS + 1000));
		expect(await wrong(key)).toBe('invalid');
		expect(await right(key)).toBe('signed in');
	});

	it('behält eine Sperre, auch wenn viele andere Versuche den Speicher füllen', async () => {
		const key = `browser:${crypto.randomUUID()}`;
		await lock(key);
		for (let i = 0; i < 10_001; i++) await wrong(`address:${crypto.randomUUID()}`);
		expect(await right(key)).toBe('locked');
	});
});
