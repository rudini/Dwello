import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { actions } from '../routes/statements/payment-import/+page.server';
import review from '../../tests/contracts/payment-import.json';
import refused from '../../tests/contracts/payment-import-refused.json';
import de from '../../messages/de.json';

const API = 'http://localhost:3001/api/v1/statements/payment-import';
const xml = '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"/>';

// #1516: the action of «Bankauszug hochladen» with the file as the browser sends it, against a backend that answers
function run(
	action: unknown,
	file: File | null,
	status = 200,
	answer: unknown = review,
	fields: Record<string, string> = {}
) {
	const form = new FormData();
	if (file) form.append('file', file);
	for (const [name, value] of Object.entries(fields)) form.append(name, value);
	const calls: { url: string; body: unknown }[] = [];
	const fetch = async (url: string, init?: RequestInit) => {
		calls.push({ url, body: JSON.parse(String(init?.body)) });
		return Response.json(answer, { status });
	};
	const request = new Request('http://localhost:3000', { method: 'POST', body: form });
	return {
		calls,
		result: (action as (event: never) => Promise<unknown>)({ fetch, request } as never)
	};
}

describe('Bankauszug hochladen', () => {
	it('schickt den Inhalt der XML-Datei zum Lesen und zeigt die vorgeschlagenen Zahlungen', async () => {
		const { calls, result } = run(
			actions.read,
			new File([xml], 'camt054.xml', { type: 'application/xml' })
		);
		expect(await result).toEqual({ review });
		expect(calls).toEqual([{ url: API, body: { files: [xml], confirm: false, choices: {} } }]);
	});

	it('schickt aus einer ZIP-Datei jede XML-Datei darin, andere Dateien nicht', async () => {
		const zip = zipSync({
			'a.xml': new TextEncoder().encode(xml),
			'b.XML': new TextEncoder().encode('<b/>'),
			'readme.txt': new TextEncoder().encode('x')
		});
		const { calls, result } = run(
			actions.read,
			new File([zip], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([
			{ url: API, body: { files: [xml, '<b/>'], confirm: false, choices: {} } }
		]);
	});

	it('schickt aus einer ZIP-Datei, die sich nicht öffnen lässt, keine Datei, damit das Backend sie ablehnt', async () => {
		const { calls, result } = run(
			actions.read,
			new File(['PK\x03\x04kaputt'], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([{ url: API, body: { files: [], confirm: false, choices: {} } }]);
	});

	// Copilot review of #1536: a small ZIP must not expand without limit in the server's memory
	it('schickt aus einer ZIP-Datei keine XML-Datei, die ausgepackt grösser als 10 MB ist', async () => {
		const zip = zipSync({ 'gross.xml': new Uint8Array(10 * 1024 * 1024 + 1) });
		const { calls, result } = run(
			actions.read,
			new File([zip], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([{ url: API, body: { files: [], confirm: false, choices: {} } }]);
	});

	// security audit: the limit counts what is really unpacked, not what the ZIP declares, and at most 100 entries
	it('schickt aus einer ZIP-Datei keine Datei, die mehr hineinlegt, als sie angibt', async () => {
		const zip = zipSync({ 'a.xml': new Uint8Array(10 * 1024 * 1024 + 1) }, { level: 0 });
		const view = new DataView(zip.buffer);
		const central = zip.length - 22 - (30 + 'a.xml'.length + 16); // the one entry of the central directory
		expect(view.getUint32(central, true)).toBe(0x02014b50);
		view.setUint32(central + 24, 0, true); // declares it as empty
		view.setUint32(22, 0, true);
		const { calls, result } = run(
			actions.read,
			new File([zip], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([{ url: API, body: { files: [], confirm: false, choices: {} } }]);
	});

	it('schickt aus einer ZIP-Datei mit mehr als 100 Dateien keine', async () => {
		const files = Object.fromEntries(
			Array.from({ length: 101 }, (_, i) => [`${i}.xml`, new TextEncoder().encode(xml)])
		);
		const { calls, result } = run(
			actions.read,
			new File([zipSync(files)], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([{ url: API, body: { files: [], confirm: false, choices: {} } }]);
	});

	// a ZIP64 directory holds the real count; its end record may name just one entry
	it('schickt aus einer ZIP64-Datei keine, weil ihr End-Record die Dateien nicht zählt', async () => {
		const files = Object.fromEntries(
			Array.from({ length: 101 }, (_, i) => [`${i}.xml`, new TextEncoder().encode(xml)])
		);
		const plain = zipSync(files);
		const end = new DataView(plain.buffer, plain.length - 22);
		const [count, size, offset] = [
			end.getUint16(10, true),
			end.getUint32(12, true),
			end.getUint32(16, true)
		];
		const zip = new Uint8Array(plain.length + 76);
		zip.set(plain.subarray(0, plain.length - 22));
		const view = new DataView(zip.buffer);
		const at = plain.length - 22; // ZIP64 end record, its locator, then the end record
		[
			[0, 0x06064b50],
			[4, 44],
			[12, 0x2d002d]
		].forEach(([o, v]) => view.setUint32(at + o, v, true));
		[24, 32].forEach((o) => view.setBigUint64(at + o, BigInt(count), true));
		view.setBigUint64(at + 40, BigInt(size), true);
		view.setBigUint64(at + 48, BigInt(offset), true);
		view.setUint32(at + 56, 0x07064b50, true);
		view.setBigUint64(at + 64, BigInt(at), true);
		view.setUint32(at + 72, 1, true);
		zip.set(plain.subarray(plain.length - 22), at + 76);
		const record = new DataView(zip.buffer, at + 76);
		record.setUint16(8, 1, true);
		record.setUint16(10, 1, true);
		record.setUint32(16, 0xffffffff, true);
		const { calls, result } = run(
			actions.read,
			new File([zip], 'auszug.zip', { type: 'application/zip' })
		);
		await result;
		expect(calls).toEqual([{ url: API, body: { files: [], confirm: false, choices: {} } }]);
	});

	// Copilot review of #1536: two credits that together pay the statement leave nothing open
	it('sagt nach der Übernahme nur von einer Teilzahlung, wenn danach ein Rest offen bleibt', async () => {
		const first = review.proposals[0];
		const paid = { ...review, proposals: [first, { ...first, amount: '342.90', rest: '0.00' }], partNow: false };
		const { result } = run(actions.confirm, new File([xml], 'camt054.xml'), 200, paid);
		expect(await result).toEqual({ recorded: 1, ignored: 0, part: false });
	});

	// code review 1517-1 C-2: a credit assigned by hand below the open amount is a part payment too
	it('sagt nach der Übernahme von einer Teilzahlung, auch wenn sie von Hand zugeordnet ist', async () => {
		const byHand = { ...review, proposals: [], recorded: 1, partNow: true };
		const { result } = run(actions.confirm, new File([xml], 'camt054.xml'), 200, byHand);
		expect(await result).toEqual({ recorded: 1, ignored: 0, part: true });
	});

	it('hält die Zahlungen mit der Bestätigung fest und sagt, wie viele', async () => {
		const { calls, result } = run(actions.confirm, new File([xml], 'camt054.xml'));
		expect(await result).toEqual({ recorded: 1, ignored: 0, part: true });
		expect(calls[0].body).toEqual({ files: [xml], confirm: true, choices: {} });
	});

	it('zeigt die Ablehnung des Backends in der Sprache der Oberfläche', async () => {
		const { result } = run(actions.read, new File(['%PDF-1.7'], 'auszug.pdf'), 400, refused);
		expect(await result).toMatchObject({
			status: 400,
			data: { error: de.backend_bank_statement_not_camt }
		});
	});

	// fach-review 1516-2 V-14 (code review 1516-3 C-8: also an answer without a code): some payments may already be recorded
	it.each([
		['ohne Code', { error: 'boom' }],
		[
			'mit dem Code des Rückfalls',
			{ error: 'Bank statement import failed', code: 'BANK_STATEMENT_IMPORT_FAILED' }
		]
	])(
		'sagt bei einer gescheiterten Übernahme %s, wie man sieht, was schon übernommen ist',
		async (_, failed) => {
			const { result } = run(actions.confirm, new File([xml], 'camt054.xml'), 500, failed);
			expect(await result).toMatchObject({
				status: 500,
				data: { error: de.statements_import_confirm_failed }
			});
		}
	);

	it('verlangt eine Datei, bevor es etwas schickt', async () => {
		const { calls, result } = run(actions.read, null);
		expect(await result).toMatchObject({
			status: 400,
			data: { error: de.statements_import_file_missing }
		});
		expect(calls).toEqual([]);
	});

	// #1517: what becomes of each credit not assigned; «Später entscheiden» sends nothing
	it('schickt die Zuordnungen der nicht zugeordneten Gutschriften und sagt, wie viele ignoriert sind', async () => {
		const answer = { ...review, recorded: 1, ignoredNow: 2 };
		const fields = { 'choice:B-1': 'stmt-1', 'choice:B-2': 'ignore', 'choice:B-3': '' };
		const { calls, result } = run(
			actions.confirm,
			new File([xml], 'camt054.xml'),
			200,
			answer,
			fields
		);
		expect(await result).toMatchObject({ recorded: 1, ignored: 2 });
		expect(calls[0].body).toMatchObject({ choices: { 'B-1': 'stmt-1', 'B-2': 'ignore' } });
	});

	it('weist eine Übernahme ab, bei der nichts übernommen und nichts ignoriert ist', async () => {
		const { result } = run(actions.confirm, new File([xml], 'camt054.xml'), 200, {
			...review,
			proposals: [],
			recorded: 0,
			ignoredNow: 0
		});
		expect(await result).toMatchObject({
			status: 400,
			data: { error: de.statements_import_nothing_chosen }
		});
	});

	// #1590, fach-review V-1: with proposals on the page, the refusal names the choice «Übernehmen» too
	it('weist eine Übernahme ab, bei der alle Vorschläge für später offen sind, und nennt die Wahl «Übernehmen»', async () => {
		const { result } = run(actions.confirm, new File([xml], 'camt054.xml'), 200, {
			...review,
			recorded: 0,
			ignoredNow: 0
		});
		expect(await result).toMatchObject({
			status: 400,
			data: { error: expect.stringContaining('Sie haben nichts zum Übernehmen gewählt.') }
		});
	});

	it('schickt «Später entscheiden» eines Vorschlags mit', async () => {
		const { calls, result } = run(actions.confirm, new File([xml], 'camt054.xml'), 200, review, {
			'choice:B-1': 'later'
		});
		await result;
		expect(calls[0].body).toMatchObject({ choices: { 'B-1': 'later' } });
	});
});
