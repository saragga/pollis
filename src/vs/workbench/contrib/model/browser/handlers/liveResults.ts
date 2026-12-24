/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Live, on the code boxes of Wild and Time Arrow panels (webviews/liveResults.ts): runs the code of a box in the session
// of the Julia REPL, by the Julia extension (language-julia.pollisRunLive), and gives the page what it draws: its text in
// Markdown made into HTML, and cleaned, its formulas typeset, and the scripts its charts need. Which boxes the user
// turned Live on or off is kept for each panel, and Save Panel As writes it in the panel's TOML.

import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../../base/common/network.js';
import { dirname, joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { PANEL_FONTS } from '../webviews/panelSkins.js';
import { WildTexts } from '../webviews/wildLatex.js';
import { wildMarkdownHtml } from '../webviews/wildMarkdown.js';
import { IJuliaEnvironmentRequest, ILiveStepsMessage, startLiveRun } from './model.handler.js';

/** A message of a page's live boxes: a run, its number given by the page; the stop of the one under way; Live turned on or off for a box. */
export type LiveMessage =
	| ({ command: 'runLive'; run: number; name: string } & ILiveStepsMessage)
	| { command: 'stopLive' }
	| { command: 'live'; box: string; on: boolean };

/** What the page draws under a box: `scripts`, those a chart needs. */
interface ILiveOutput {
	readonly kind: string;
	readonly data: unknown;
	readonly scripts?: readonly string[];
}

/** What a run gave, as live.jl writes it. */
interface ILiveAnswer {
	readonly outputs: readonly ILiveOutput[];
	/** The piece that stopped with an error, 1 for the first, 0 for none. */
	readonly failed: number;
	readonly milliseconds: number;
}

function isLiveAnswer(value: unknown): value is ILiveAnswer {
	const answer = value as Partial<ILiveAnswer> | null | undefined;
	return typeof answer === 'object' && answer !== null && Array.isArray(answer.outputs) && answer.outputs.every(output => typeof output?.kind === 'string')
		&& typeof answer.failed === 'number' && typeof answer.milliseconds === 'number';
}

/** The folder of the Julia extension's own copies of ECharts, ECharts GL and echarts-wordcloud, which draw the charts of PollisECharts. */
function chartsFolder(): URI {
	return joinPath(dirname(FileAccess.asFileUri('')), 'extensions', 'language-julia', 'libs');
}

/** The scripts a chart of PollisECharts needs, by what its JSON says of it. */
function chartScripts(json: string): string[] {
	const spec: { readonly gl?: unknown; readonly wordcloud?: unknown } = JSON.parse(json);
	return ['echarts', ...(spec.gl ? ['echarts-gl'] : []), ...(spec.wordcloud ? ['echarts-wordcloud'] : [])]
		.map(name => asWebviewUri(joinPath(chartsFolder(), name, `${name}.min.js`)).toString(true));
}

/** The folders of Pollis that the page of a panel may load files from: the fonts of its skin, and, where its code can be live, the scripts of its charts. */
export function pollisResourceRoots(data: IScaffoldPanelData): URI[] {
	return [
		...(data.layout?.skin || data.layout?.ownSkin ? [FileAccess.asFileUri(PANEL_FONTS)] : []),
		...(data.style === 'wild' || data.style === 'timeArrow' ? [chartsFolder()] : []),
	];
}

function liveBoxesKey(panelId: string): string {
	return `pollis.panels.live.${panelId}`;
}

/** The boxes of the panel `panelId` the user turned Live on or off, by their keys. */
export function liveBoxes(storageService: IStorageService, panelId: string): Record<string, boolean> {
	try {
		const parsed: unknown = JSON.parse(storageService.get(liveBoxesKey(panelId), StorageScope.PROFILE, '{}'));
		return typeof parsed === 'object' && parsed !== null ? Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')) : {};
	} catch {
		return {};
	}
}

/** What the live runs of a panel need of its page's handler. */
export interface ILiveResultsOptions {
	readonly panelId: string;
	/** The Julia environment the panel's code runs in. */
	readonly environment: () => IJuliaEnvironmentRequest;
	/** The code that sets the credentials of the panel's API, empty for none. */
	readonly credentials: () => Promise<string>;
	/** The code that installs what the code `runs` needs and is missing, empty for none. */
	readonly packages: (runs: string) => string;
}

/** Answers the messages of a page's live boxes. */
export interface ILiveResultsWiring {
	/** Sends the page the boxes the user turned Live on or off. */
	postBoxes(): void;
	handle(msg: LiveMessage): Promise<void>;
}

/** The wiring of the live boxes of the page `webview`. */
export function createLiveResultsWiring(webview: { postMessage(message: unknown): void }, disposables: DisposableStore, options: ILiveResultsOptions, storageService: IStorageService, commandService: ICommandService): ILiveResultsWiring {
	// The REPL's session in which the packages of the panel have been checked
	let checked = 0;
	let latest = 0;
	const formulas = async (msg: { readonly run: number; readonly box: string }, texts: WildTexts): Promise<void> => {
		const wanted = texts.formulas.map(({ tex, display, marks }) => ({ tex, display, marks: marks === true }));
		const post = (svgs: unknown) => {
			const results = (Array.isArray(svgs) ? svgs : []).flatMap((svg, id) => typeof svg === 'string' ? [{ id, svg }] : []);
			if (results.length) {
				webview.postMessage({ command: 'liveFormulas', run: msg.run, box: msg.box, results });
			}
			return results.length;
		};
		try {
			// Those typeset before at once; the others only for a result that stays, not for each value a slider passes through
			if (post(await commandService.executeCommand('language-julia.pollisTypesetMath', wanted, true)) < wanted.length) {
				await new Promise(resolve => setTimeout(resolve, 300));
				if (latest === msg.run && !disposables.isDisposed) {
					post(await commandService.executeCommand('language-julia.pollisTypesetMath', wanted, false));
				}
			}
		} catch {
			// The Julia extension is not running: the formulas stay as their source
		}
	};
	const run = async (msg: Extract<LiveMessage, { command: 'runLive' }>): Promise<void> => {
		latest = msg.run;
		const answer = (reason: 'refused' | 'stopped') => webview.postMessage({ command: 'liveResult', run: msg.run, reason });
		// As the code sent to the terminal: in the panel's environment, after the user agrees to restart a REPL that holds work
		if (!await commandService.executeCommand<boolean>('language-julia.pollisUseEnvironment', options.environment())) {
			answer('refused');
			return;
		}
		const live = await startLiveRun(msg, options.panelId, commandService);
		if (!live) {
			answer('stopped');
			return;
		}
		// Before the code, with nothing shown but an error: the credentials, and, once in a session, the packages
		const credentials = await options.credentials();
		const packages = checked === live.session ? '' : options.packages([...msg.before.map(step => step.code), msg.code].join('\n'));
		if (packages) {
			checked = live.session;
		}
		const quiet = [credentials, packages].filter(code => code.trim());
		const result: unknown = await commandService.executeCommand('language-julia.pollisRunLive', {
			before: [...quiet, ...live.before.map(step => step.code)],
			code: msg.code,
			names: [...quiet.map(() => 'the setting up of the panel'), ...live.before.map(step => /^\d/.test(String(step.step)) ? `Step ${step.step}` : String(step.step)), msg.name],
		});
		if (!isLiveAnswer(result)) {
			live.end();
			answer('stopped');
			return;
		}
		live.end(result.failed ? Math.max(1, result.failed - quiet.length) : 0);
		if (result.failed && result.failed <= quiet.length) {
			checked = 0;
		}
		const texts = new WildTexts();
		const outputs = result.outputs.flatMap((output): ILiveOutput[] => {
			switch (output.kind) {
				case 'markdown':
					return typeof output.data === 'string' ? [{ kind: 'markdown', data: texts.withReferences(wildMarkdownHtml(output.data, texts)).replace(/ data-formula="/g, ' data-live-formula="') }] : [];
				case 'echarts':
					return typeof output.data === 'string' ? [{ kind: 'echarts', data: output.data, scripts: chartScripts(output.data) }] : [];
				// Only an image the page holds itself, whatever Julia sends
				case 'image':
					return typeof output.data === 'string' && output.data.startsWith('data:image/') ? [output] : [];
				default:
					return [output];
			}
		});
		webview.postMessage({ command: 'liveResult', run: msg.run, outputs, failed: result.failed, milliseconds: result.milliseconds });
		if (texts.formulas.length) {
			void formulas(msg, texts);
		}
	};
	return {
		postBoxes: () => webview.postMessage({ command: 'liveBoxes', boxes: liveBoxes(storageService, options.panelId) }),
		handle: async msg => {
			switch (msg.command) {
				case 'runLive':
					if (typeof msg.code === 'string' && typeof msg.box === 'string' && typeof msg.run === 'number' && Array.isArray(msg.before) && Array.isArray(msg.after)) {
						await run(msg);
					}
					break;
				case 'stopLive':
					await commandService.executeCommand('language-julia.interrupt');
					break;
				case 'live':
					if (typeof msg.box === 'string' && typeof msg.on === 'boolean') {
						storageService.store(liveBoxesKey(options.panelId), JSON.stringify({ ...liveBoxes(storageService, options.panelId), [msg.box]: msg.on }), StorageScope.PROFILE, StorageTarget.USER);
					}
					break;
			}
		},
	};
}
