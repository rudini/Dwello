// Renders a cut of the journey video: every scene of scenes-<cut>.mjs drawn into one page, seeked frame by frame in
// Chromium and piped into ffmpeg, with the English subtitles burned in.
//   node docs/journey-video/render.mjs long             build/journey-video/long-animatic.mp4, without sound
//   node docs/journey-video/render.mjs long --voice     with the narrator of voice.json: build/journey-video/long-video.mp4
//   node docs/journey-video/render.mjs long --stills    one still per scene, as contact sheets (to check drawings)
//   node docs/journey-video/render.mjs long --only 5-9  only these scenes (indices as --stills prints them)
//   node docs/journey-video/render.mjs long --text      writes sprechtext-<cut>.md next to this file
// fallow-ignore-file unused-file
/* global URL, process, console -- Node globals; window -- in page.evaluate */
/* global window */
import { mkdirSync, writeFileSync } from 'fs';
import { spawn, execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = require('playwright');
const HERE = new URL('.', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url).pathname;
const BUILD = process.env.JV_BUILD || ROOT + 'build/journey-video/';
const MODULES = process.env.JV_MODULES || BUILD + 'node_modules/';
const FPS = 12;

const [cut = 'long', ...flags] = process.argv.slice(2);
const flag = (name) => flags.includes(name);
const only = flag('--only') ? flags[flags.indexOf('--only') + 1] : undefined;
const { SCENES } = await import(`./scenes-${cut}.mjs`);
mkdirSync(BUILD, { recursive: true });

// a scene lasts as long as its sentence takes to say (or the narrator says it), a title card 3.4 s
const narrator = flag('--voice') ? await import('./voice.mjs') : null;
const voices = narrator ? narrator.speak(SCENES, BUILD) : SCENES.map(() => null);
const said = (s, i) => (voices[i] ? narrator.LEAD + voices[i].length + 0.8 : s.de.length / 13.5 + 1.6);
let lengths = SCENES.map((s, i) => (s.card ? 3.4 : said(s, i) + (s.extra || 0)));
const timeline = () => {
	let t = 0;
	return SCENES.map((s, i) => {
		const scene = { ...s, i, voice: voices[i], start: t, end: t + lengths[i], length: lengths[i] };
		t += lengths[i];
		return scene;
	});
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const html = (TL, offset) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Hand;font-weight:700;src:url(file://${MODULES}@fontsource/kalam/files/kalam-latin-700-normal.woff2)}
*{box-sizing:border-box;margin:0;animation-play-state:paused!important}
body{width:1920px;height:1080px;overflow:hidden;background:#fdfcf9;font-family:Hand;font-weight:700}
.scene{position:absolute;inset:0;visibility:hidden}.scene svg{position:absolute;inset:0}
.t{position:absolute;white-space:nowrap;line-height:1.1;animation:write linear both}
@keyframes write{from{clip-path:inset(-30% 100% -30% -5%)}to{clip-path:inset(-30% -5% -30% -5%)}}
.photo{position:absolute;border:14px solid #fff;box-shadow:0 3px 14px rgba(0,0,0,.28)}
.tape{position:absolute;width:110px;height:34px;background:rgba(232,220,170,.8)}
path{stroke-linecap:round;stroke-linejoin:round}
path.s{stroke-dasharray:1;animation:draw ease-in-out both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
</style><body><script src="file://${MODULES}roughjs/bundled/rough.js"></script><script src="file://${HERE}figures.js"></script><script>
const ROOT=${JSON.stringify('file://' + ROOT)};
const TL=${JSON.stringify(TL.map((s) => [s.start - offset, s.end - offset]))};
const DRAW=[${TL.map((s) => s.draw.toString()).join(',\n')}];
const ARGS=${JSON.stringify(TL.map((s) => s.args || {}))};
const sc=DRAW.map((fn,i)=>window.makeScene(i,(d,T)=>fn(d,T,ARGS[i],ROOT),TL[i][1]-TL[i][0]));
window.seek=(t)=>{sc.forEach((s,i)=>{const on=t>=TL[i][0]&&t<TL[i][1];s.style.visibility=on?'visible':'hidden';
 if(on)s.style.opacity=Math.min(1,(TL[i][1]-t)/0.3)});
 for(const a of document.getAnimations()){const i=sc.indexOf(a.effect.target.closest('.scene'));a.currentTime=Math.max(0,(t-TL[i][0])*1000)}};
// when the last stroke or text of each scene is done, in seconds after its start
window.drawEnds=()=>sc.map((s)=>Math.max(0,...s.getAnimations({subtree:true}).map((a)=>{const c=a.effect.getComputedTiming();return (c.delay+c.activeDuration)/1000})));
</script>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
tab.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const load = async (TL) => {
	writeFileSync(`${BUILD}${cut}.html`, html(TL, TL[0].start));
	await tab.goto(`file://${BUILD}${cut}.html`);
	await tab.evaluate(() => window.document.fonts.load('700 40px Hand').then(() => window.document.fonts.ready));
};

// with the narrator a scene can get shorter than its drawing: lengthen it until the drawing is done before its end
for (let round = 0; narrator && round < 8; round++) {
	await load(timeline());
	const ends = await tab.evaluate(() => window.drawEnds());
	const next = lengths.map((length, i) => Math.max(length, Math.round((ends[i] + 0.5) * 100) / 100));
	if (next.every((length, i) => length === lengths[i])) break;
	lengths = next;
}

const all = timeline();
if (flag('--text')) {
	const md = [`# Sprechtext (${cut})`, '', `Generiert aus \`scenes-${cut}.mjs\` (\`node docs/journey-video/render.mjs ${cut} --text\`). Länge ${clock(all.at(-1).end)}.`, ''];
	for (const s of all) {
		if (s.card) md.push(`## ${s.args.n ? s.args.n + '. ' : ''}${s.args.title} (${clock(s.start)})`, '');
		else md.push(`> ${s.de}`, '>', `> *${s.en}*`, '');
	}
	writeFileSync(`${HERE}sprechtext-${cut}.md`, md.join('\n'));
	console.log(`sprechtext-${cut}.md, ${clock(all.at(-1).end)}`);
	await browser.close();
	process.exit(0);
}

const [from, to] = only ? only.split('-').map(Number) : [0, all.length - 1];
const TL = all.slice(from, (to ?? from) + 1);
const offset = TL[0].start;
const TOTAL = TL.at(-1).end - offset;
await load(TL);

const ts = (s) => new Date(s * 1000).toISOString().slice(11, 23).replace('.', ',');
const spoken = TL.filter((s) => !s.card);
const until = (s) => (s.voice ? s.start + narrator.LEAD + s.voice.length + 0.2 : s.end - 0.25) - offset;
for (const k of ['de', 'en']) writeFileSync(`${BUILD}${cut}.${k}.srt`, spoken.map((s, i) => `${i + 1}\n${ts(s.start - offset + 0.3)} --> ${ts(until(s))}\n${s[k]}\n`).join('\n'));

if (flag('--stills')) {
	const dir = `${BUILD}stills-${cut}/`;
	mkdirSync(dir, { recursive: true });
	for (const s of TL) {
		await tab.evaluate((x) => window.seek(x), s.start - offset + s.length * 0.97 - 0.31);
		await tab.screenshot({ path: `${dir}${String(s.i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 });
	}
	await browser.close();
	// contact sheets of nine scenes, numbered
	const files = TL.map((s) => String(s.i).padStart(3, '0'));
	for (let n = 0; n < files.length; n += 9) {
		const part = files.slice(n, n + 9);
		while (part.length < 9) part.push(part.at(-1));
		const inputs = part.flatMap((f) => ['-i', `${dir}${f}.jpg`]);
		const label = part.map((f, k) => `[${k}]scale=640:-1,drawtext=text='${f}':x=10:y=10:fontsize=34:fontcolor=red[v${k}]`).join(';');
		execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${label};[v0][v1][v2]hstack=3[a];[v3][v4][v5]hstack=3[b];[v6][v7][v8]hstack=3[c];[a][b][c]vstack=3`, `${dir}sheet-${files[n]}.jpg`]);
	}
	console.log(`${TL.length} stills in ${dir}`);
	process.exit(0);
}

const suffix = only ? '-' + only : '';
const out = `${BUILD}${cut}-animatic${suffix}.mp4`;
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf',
	`subtitles=${BUILD}${cut}.en.srt:force_style='FontName=DejaVu Sans,FontSize=14,Outline=0,Shadow=0,BorderStyle=4,BackColour=&H301D1816,PrimaryColour=&H00FFFFFF,MarginV=18',fps=24`,
	'-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', out], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < TOTAL * FPS; f++) {
	await tab.evaluate((x) => window.seek(x), f / FPS);
	if (!ff.stdin.write(await tab.screenshot({ type: 'jpeg', quality: 90 }))) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end();
await browser.close();
await new Promise((r) => ff.on('close', r));
console.log(`${out}, ${clock(TOTAL)}`);

// with the narrator: the soundtrack, and the video with it
if (narrator) {
	const track = `${BUILD}${cut}-voice${suffix}.wav`;
	narrator.soundtrack(TL.map((s) => ({ ...s, start: s.start - offset })), TOTAL, track);
	const video = `${BUILD}${cut}-video${suffix}.mp4`;
	execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-i', track, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', video]);
	console.log(`${video}, ${clock(TOTAL)}`);
}
