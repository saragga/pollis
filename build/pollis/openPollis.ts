/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open a finished build of Pollis as a new user would find it, open some of its pages, and save a screenshot of each.
//
//   node build/pollis/openPollis.ts <the program> <folder for the screenshots>
//
// Exits 1 when Pollis does not start in its sandbox, or when a page does not show its title and its text. It runs in the workflow
// pollis-linux.yml, on a virtual screen (xvfb-run). Home, settings and extensions are in a new temporary folder, so
// nothing of the computer it runs on is read or changed. No code of the pages is run.

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { _electron, type ElectronApplication, type Page } from 'playwright-core';

/** A page of Pollis to open. */
interface PollisPage {
	/** The name of its screenshot. */
	readonly file: string;
	/** The title it shows: the heading of a webview. */
	readonly title: string;
	readonly command: string;
	/** Its element in the window, for a page that is not a webview. */
	readonly selector?: string;
}

const PAGES: readonly PollisPage[] = [
	{ file: '1-welcome', title: 'Welcome', command: 'workbench.action.openWalkthrough', selector: '.gettingStartedContainer' },
	{ file: '2-media-coverage', title: 'Media Coverage', command: 'pollis.mediaCoverage.show' },
	{ file: '3-generalized-linear-models', title: 'Generalized Linear Models', command: 'chiara.statistics.glm' },
	{ file: '4-random-numbers-generation', title: 'Random Numbers Generation', command: 'chiara.statistics.rng' },
	{ file: '5-optimisation-on-riemannian-manifolds', title: 'Optimisation on Riemannian Manifolds', command: 'chiara.optimise.mopt' },
	{ file: '6-coding-agents', title: 'Coding Agents', command: 'pollis.agents.chooseAgent' },
];

const START_TIMEOUT = 90_000;
const PAGE_TIMEOUT = 45_000;
/** A page with fewer characters than this is taken as empty. */
const LEAST_TEXT = 200;
/** How long a page that shows its text has to finish drawing. */
const SETTLE = 3_000;
const WINDOW = { x: 0, y: 0, width: 1600, height: 1000 };

const [program, outFolder] = process.argv.slice(2);
if (!program || !outFolder) {
	console.error('Usage: node build/pollis/openPollis.ts <the program> <folder for the screenshots>');
	process.exit(1);
}
fs.mkdirSync(outFolder, { recursive: true });
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pollis-'));

function sleep(milliseconds: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, milliseconds));
}

/** The keys that run a page's command: each page has its own, in the keybindings written for this run. */
function keysOf(index: number): string {
	return `Control+Alt+Shift+F${index + 1}`;
}
const CLOSE_ALL_KEYS = keysOf(PAGES.length);

/** The home, settings and keybindings of a new user, with keys for the commands, which the menus alone would not give. */
function writeProfile(): void {
	const user = path.join(work, 'data', 'User');
	fs.mkdirSync(user, { recursive: true });
	fs.mkdirSync(path.join(work, 'home'));
	const commands = [...PAGES.map(page => page.command), 'workbench.action.closeAllEditors'];
	const keybindings = commands.map((command, i) => ({ key: keysOf(i).replace('Control', 'ctrl').toLowerCase(), command }));
	fs.writeFileSync(path.join(user, 'keybindings.json'), JSON.stringify(keybindings));
	fs.writeFileSync(path.join(user, 'settings.json'), JSON.stringify({ 'keyboard.dispatch': 'keyCode' }));
}

/** The environment Pollis starts in: that of this script, with a home of its own. */
function environment(): Record<string, string> {
	const env: Record<string, string> = {};
	for (const [name, value] of Object.entries(process.env)) {
		// a token of the workflow is not for the app
		if (value !== undefined && name !== 'ELECTRON_RUN_AS_NODE' && !/TOKEN|SECRET/.test(name)) {
			env[name] = value;
		}
	}
	env.HOME = path.join(work, 'home');
	return env;
}

const ARGS: readonly string[] = [
	`--user-data-dir=${path.join(work, 'data')}`,
	`--extensions-dir=${path.join(work, 'extensions')}`,
	`--logsPath=${path.resolve(outFolder, 'logs')}`,
	'--skip-welcome',
	'--skip-release-notes',
	'--disable-updates',
	'--disable-telemetry',
	'--use-inmemory-secretstorage',
];

function start(sandbox: boolean): Promise<ElectronApplication> {
	return _electron.launch({ executablePath: path.resolve(program), args: [...ARGS], chromiumSandbox: sandbox, env: environment(), timeout: START_TIMEOUT });
}

/** What Pollis itself says when it does not start, which Playwright leaves out: it is started once more, alone, for a few seconds. */
function ownWords(): Promise<string> {
	return new Promise(resolve => {
		let said = '';
		const child = spawn(path.resolve(program), ARGS, { env: environment(), stdio: ['ignore', 'pipe', 'pipe'] });
		const timer = setTimeout(() => child.kill('SIGKILL'), 10_000);
		child.stdout.on('data', data => said += data);
		child.stderr.on('data', data => said += data);
		child.on('error', error => said += error.message);
		child.on('close', (code, signal) => {
			clearTimeout(timer);
			resolve(`${said.trim()}\n(ended with ${signal ?? code})`);
		});
	});
}

/** Whether the page shows its title, in its own element or in the heading of a webview, and its text. */
async function isShown(window: Page, page: PollisPage): Promise<boolean> {
	if (page.selector) {
		const element = window.locator(page.selector).first();
		return await element.isVisible() && (await element.innerText()).length >= LEAST_TEXT;
	}
	for (const frame of window.frames()) {
		try {
			const heading = frame.locator('h1').filter({ hasText: page.title }).first();
			if (await heading.isVisible() && (await frame.locator('body').innerText({ timeout: 2_000 })).length >= LEAST_TEXT) {
				return true;
			}
		} catch {
			// the frame closed or loaded again meanwhile: the next look finds it
		}
	}
	return false;
}

/** Opens a page alone in the window, and gives the seconds it took, or undefined when it never showed. */
async function open(window: Page, page: PollisPage, index: number): Promise<number | undefined> {
	await window.keyboard.press(CLOSE_ALL_KEYS);
	await sleep(500);
	const began = Date.now();
	let pressed = 0;
	while (Date.now() - began < PAGE_TIMEOUT) {
		// pressed again when nothing comes: the first keys can be too early, while Pollis still starts
		if (Date.now() - pressed > 15_000) {
			await window.keyboard.press(keysOf(index));
			pressed = Date.now();
		}
		if (await isShown(window, page)) {
			return (Date.now() - began) / 1000;
		}
		await sleep(250);
	}
	return undefined;
}

/** A line of the run's summary at GitHub, and of the log. */
function report(line: string): void {
	console.log(line);
	if (process.env.GITHUB_STEP_SUMMARY) {
		fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
	}
}

async function main(): Promise<boolean> {
	writeProfile();
	let app: ElectronApplication;
	let sandboxed = true;
	try {
		app = await start(true);
	} catch (error) {
		// Users would meet the same, so the run fails; the pages are still opened, to see them.
		console.log(`Pollis did not start in its sandbox: ${error}\nPollis says:\n${await ownWords()}`);
		app = await start(false);
		sandboxed = false;
		console.log('::error title=Pollis did not start in its sandbox::It started only with --no-sandbox. What it said is in the log of this step.');
	}

	const window = await app.firstWindow({ timeout: START_TIMEOUT });
	window.on('pageerror', error => console.log(`Error in a page: ${error.message}`));
	await window.locator('.monaco-workbench .part.editor').first().waitFor({ timeout: START_TIMEOUT });
	await app.evaluate(({ BrowserWindow }, bounds) => BrowserWindow.getAllWindows()[0].setBounds(bounds), WINDOW);
	await sleep(SETTLE);

	report('| Page | Opened | Seconds |');
	report('|---|---|---|');
	let allOpened = true;
	for (const [index, page] of PAGES.entries()) {
		const seconds = await open(window, page, index);
		if (seconds !== undefined) {
			await sleep(SETTLE);
		}
		// taken when the page failed too: it shows what was there instead
		await window.screenshot({ path: path.join(outFolder, `${page.file}.png`) });
		report(`| ${page.title} | ${seconds === undefined ? '**No**' : 'Yes'} | ${seconds?.toFixed(1) ?? ''} |`);
		allOpened &&= seconds !== undefined;
	}

	await Promise.race([app.close(), sleep(10_000)]);
	return allOpened && sandboxed;
}

// Playwright reports a program that ends at once twice, the second time where no caller can catch it
process.on('unhandledRejection', error => console.log(`Reported again by Playwright: ${String(error).split('\n')[0]}`));

let passed = false;
try {
	passed = await main();
} catch (error) {
	console.error(error);
}
if (!passed) {
	console.log('::error title=Pollis::Pollis did not start as it should, or one of its pages did not open. See the table and the screenshots of this run.');
}
process.exit(passed ? 0 : 1);
