// The narrator of the journey video: every scene's German line spoken by MiniMax (`mmx speech synthesize`), cached
// by voice and text in build/journey-video/voice/, and the soundtrack that puts each line at its scene's start.
// fallow-ignore-file unused-file
/* global URL, console -- Node globals */
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';

const VOICE = JSON.parse(readFileSync(new URL('./voice.json', import.meta.url), 'utf8'));
// the line starts this long after its scene
export const LEAD = 0.3;

// what the narrator says for a German line: thousands without separators, and the spellings of voice.json
const spoken = (de) => VOICE.say.reduce((text, [from, to]) => text.split(from).join(to), de.replace(/(\d)’(\d)/g, '$1$2'));

const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());

function synthesize(text, file) {
	const args = ['speech', 'synthesize', '--quiet', '--non-interactive', '--voice', VOICE.voice, '--language', VOICE.language, '--speed', String(VOICE.speed), '--text', text, '--out', file];
	for (let attempt = 1; !existsSync(file); attempt++) {
		try {
			execFileSync('mmx', args, { stdio: ['ignore', 'ignore', 'pipe'] });
		} catch (e) {
			if (attempt === 3) throw e;
		}
	}
}

// the audio file of each scene (null for a title card), synthesized once per voice and text
export function speak(scenes, build) {
	const dir = `${build}voice/`;
	mkdirSync(dir, { recursive: true });
	return scenes.map((s, i) => {
		const text = s.de && spoken(s.de);
		const file = text && `${dir}${createHash('sha1').update(`${VOICE.voice} ${VOICE.speed} ${text}`).digest('hex').slice(0, 16)}.mp3`;
		[file]
			.filter((f) => f && !existsSync(f))
			.forEach((f) => {
				synthesize(text, f);
				console.log(`voice ${i + 1}/${scenes.length}`);
			});
		return file ? { file, length: seconds(file) } : null;
	});
}

// one track: each scene's line at its start plus LEAD, silence in between, as long as the video
export function soundtrack(timeline, total, out) {
	const lines = timeline.filter((s) => s.voice);
	const inputs = lines.flatMap((s) => ['-i', s.voice.file]);
	const delays = lines.map((s, k) => `[${k}]adelay=${Math.round((s.start + LEAD) * 1000)}[a${k}]`).join(';');
	const mix = `${lines.map((s, k) => `[a${k}]`).join('')}amix=inputs=${lines.length}:normalize=0,apad=whole_dur=${total.toFixed(2)}[out]`;
	execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${delays};${mix}`, '-map', '[out]', '-t', total.toFixed(2), '-c:a', 'pcm_s16le', out]);
}
