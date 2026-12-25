/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { IDatabaseConnectionsService } from '../../../databases/common/databaseConnections.js';
import { createConnectionInputsWiring } from './scaffoldConnections.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { INotificationService, Severity } from '../../../../../platform/notification/common/notification.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IWebviewWorkbenchService } from '../../../webviewPanel/browser/webviewWorkbenchService.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { hasJuliaCode, panelCitedKeys, panelSteps } from '../common/tomlPanelData.js';
import { IQuickInputService, IQuickPickItem } from '../../../../../platform/quickinput/common/quickInput.js';
import { ISecretStorageService } from '../../../../../platform/secrets/common/secrets.js';
import { IWebviewService } from '../../../webview/browser/webview.js';
import { INotebookEditorModelResolverService } from '../../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../../notebook/common/notebookKernelService.js';
import { ILanguageService } from '../../../../../editor/common/languages/language.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { tokenizeToString } from '../../../../../editor/common/languages/textToHtmlTokenizer.js';
import { TokenizationRegistry } from '../../../../../editor/common/languages.js';
import { generateTokensCSSForColorMap } from '../../../../../editor/common/languages/supports/tokenization.js';
import { IUntitledTextResourceEditorInput } from '../../../../common/editor.js';
import { openWikiByFile, openNotebookByFile, openInBrowser, createPackageStatusWiring, createExampleCodeWiring, createReplRunsWiring, createCustomCopyWiring, createSqlStepsWiring, createReferenceWiring, createVideoWiring, createApiKeyWiring, IApiKeyProvider, sendToJuliaRepl, withExampleFirst, withStepsFirst, IStepsRunMessage, openInJuliaNotebook, openCellsInJuliaNotebook, openCellsInTheirNotebook } from './model.handler.js';
import { createCodeHoverWiring } from './codeHover.js';
import { createJuliaEnvironmentWiring, IPanelEnvironments } from './juliaEnvironments.js';
import { chosenInputsOf, IChosenInputsMessage, keepChosenInputs } from './chosenInputs.js';
import { createLiveResultsWiring, LiveMessage } from './liveResults.js';
import { createFloatBarWiring } from './floatBar.js';
import { hasKey } from '../../../../../base/common/types.js';
import { ADD_ALERT_COMMAND_ID } from '../../../monitor/browser/alertsPage.js';
import { FORECASTING_CATALOGUE_COMMAND_ID } from '../../../compose/browser/forecastingActive.js';
import { localize } from '../../../../../nls.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { handlePanelAskMessage, PanelAskMessage } from '../../../compose/browser/askPollisAttach.js';
import { getVoiceLanguage, getVoiceWriteIn, setVoiceLanguage, setVoiceWriteIn } from '../../../compose/browser/composerVoice.js';
import { IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { untildify } from '../../../../../base/common/labels.js';
import { findPollisCabinet, NEW_POLLIS_CABINET_COMMAND_ID, PollisCabinetFolder, pollisCabinetFolder, pollisCabinetFolderPath } from '../../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { juliaString } from '../../../databases/common/databaseDrivers.js';
import { IRequestService } from '../../../../../platform/request/common/request.js';
import { createStepFilesWiring, StepFilesMessage } from './scaffoldViews.js';
import { ITimeArrowShownStep, paneSteps, timeArrowNotebookCells } from './timeArrowNotebook.js';
import { ITimeArrowShownAction, MAKE_PANEL_SLIDES_COMMAND_ID, timeArrowSlidesDeck } from './timeArrowSlides.js';
import { CLASSICAL_NOTEBOOK_FORMAT, classicalNotebookCells, classicalPanelNotebookCells, IClassicalNotebookMetadata, IClassicalShownAction, IClassicalShownTab, readNotebookTutorials } from './classicalNotebook.js';
import { IMinimalShownRow, minimalNotebookCells } from './minimalNotebook.js';

/** The folder a path written in a folder input names: `~` is the home folder, as Julia's expanduser reads it. */
export function folderUri(path: string, home: URI): URI {
	const value = path.trim();
	return !value || value === '~' ? home : value.startsWith('~/') ? joinPath(home, value.slice(2)) : URI.file(value);
}

/** Whether the panels wrap the long lines of their code, the same for every panel. */
const CODE_WRAP_KEY = 'pollis.panels.codeWrap';

/** What was typed in the fields of a panel that Pollis remembers (`remember` in its TOML), by input, for each panel. */
function rememberedInputsKey(panelId: string): string {
	return `pollis.panels.remembered.${panelId}`;
}

/** The fields of a panel that Pollis remembers, with their texts. */
function rememberedInputs(storageService: IStorageService, panelId: string): Record<string, string> {
	try {
		const parsed: unknown = JSON.parse(storageService.get(rememberedInputsKey(panelId), StorageScope.PROFILE, '{}'));
		const inputs: Record<string, string> = {};
		if (parsed && typeof parsed === 'object') {
			for (const [input, value] of Object.entries(parsed)) {
				if (typeof value === 'string') {
					inputs[input] = value;
				}
			}
		}
		return inputs;
	} catch {
		return {};
	}
}

/** The command Save Panel As..., which the icon of the bar on the right edge of a panel runs: savePanel.ts. */
export const SAVE_PANEL_AS_COMMAND_ID = 'pollis.panel.saveAs';

/** The command Open Panel from File..., of the file it is given or of one the user chooses: compose/browser/notebookPanels.ts. */
export const OPEN_PANEL_FILE_COMMAND_ID = 'pollis.panels.openFile';

/** Messages a scaffold panel sends that are not handled by the shared wirings of model.handler.ts. */
type ScaffoldWebviewMessage =
	| { command: 'savePanelAs' }
	| { command: 'openNotebook'; target: string }
	| { command: 'openWiki'; target: string }
	| { command: 'openUrl'; url: string }
	| { command: 'openSeeAlso'; target: string }
	| { command: 'openActionCommand'; target: string; value?: string }
	| { command: 'openDataset'; id: string }
	| { command: 'runCode'; target: 'newFile' | 'juliaRepl' | 'notebook' | 'pluto' | 'duckdbRepl'; code: string; setup?: string; language?: string; before?: IStepsRunMessage['before']; stepCode?: boolean; name?: string; box?: string; scattered?: boolean }
	| { command: 'colorize'; code: string; target?: string; language?: string }
	| { command: 'typesetMath'; formulas?: { tex?: unknown; display?: unknown; marks?: unknown }[] }
	| { command: 'installPackages' }
	| { command: 'addAlert'; symbol: string; kind: 'quote' | 'filings' | 'fred' | 'ecb' | 'imf' | 'worldBank' }
	| { command: 'chooseModelFile'; input: string; kind: 'chat' | 'embedding'; value: string }
	| { command: 'chooseFolder'; input: string; value: string }
	| { command: 'setApiKey'; field?: number }
	| { command: 'clearApiKey'; field?: number }
	| PanelAskMessage
	| { command: 'voiceLanguage'; value: string }
	| { command: 'voiceWriteIn'; value: string }
	| { command: 'codeWrap'; value: boolean }
	| { command: 'rememberInput'; input: string; value: string }
	| IChosenInputsMessage
	| { command: 'connectionInputs'; values?: unknown }
	| { command: 'clearTimings'; time: number }
	| { command: 'saveTimings'; times: unknown; run: string }
	| { command: 'chooseJuliaEnvironment'; value: string }
	| { command: 'restartJuliaEnvironment' }
	| { command: 'openAsNotebook'; steps: ITimeArrowShownStep[]; values?: Record<string, string> }
	| { command: 'openAsSlides'; steps: ITimeArrowShownStep[]; actions?: ITimeArrowShownAction[] }
	| { command: 'openClassicalAsNotebook'; model: string; code: string; actions?: IClassicalShownAction[]; values?: Record<string, string>; tabs?: { model?: string; code?: string; values?: Record<string, string>; actions?: IClassicalShownAction[] }[]; decisionHeaders?: string[]; decisionIntro?: string; decisionFootnote?: string; meta?: { defaultModel?: string; decisionFirstColumn?: string } }
	| { command: 'openMinimalAsNotebook'; rows?: IMinimalShownRow[]; actions?: IClassicalShownAction[]; values?: Record<string, string> }
	| LiveMessage
	| StepFilesMessage;

/** The Next Steps a page sends for its notebook, those well formed. */
function shownActions(actions: IClassicalShownAction[] | undefined): IClassicalShownAction[] {
	return (Array.isArray(actions) ? actions : []).filter(action => typeof action?.group === 'string' && typeof action.id === 'string' && typeof action.code === 'string');
}

/** The code of Next Steps in Julia, whose packages the notebook installs: the queries of Query in SQL left out. */
function juliaActionCode(actions: readonly IClassicalShownAction[]): string[] {
	return actions.filter(action => action.group !== 'sql').map(action => action.code);
}

/** The inputs' values a page sends, as the page has them: those that are strings. */
function inputValues(values: Record<string, string> | undefined): Map<string, string> {
	return new Map(Object.entries(typeof values === 'object' && values !== null ? values : {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

/** Every tab a Classical page sends for Whole Panel, as the page would show it when chosen: those whose id and code are strings. */
function shownTabs(tabs: { model?: string; code?: string; values?: Record<string, string>; actions?: IClassicalShownAction[] }[] | undefined): IClassicalShownTab[] {
	return (Array.isArray(tabs) ? tabs : []).flatMap(tab => typeof tab?.model === 'string' && typeof tab.code === 'string'
		? [{ model: tab.model, code: tab.code, values: inputValues(tab.values), actions: shownActions(tab.actions) }]
		: []);
}

/** When Clear Timings was last clicked on each panel, by its id, while Pollis runs: its flowchart shows only later times. */
const timingsCleared = new Map<string, number>();

/**
 * The Julia code that adds a row to the panel's table of timings, `path`: the columns of `about` (the `[timings]` code
 * of its TOML), then the seconds of each sub-step that came from the page, those not timed empty; none when the page
 * sent no sub-step.
 */
function saveTimingsCode(path: string, about: string, times: unknown, run: string): string | undefined {
	const steps: { step: string; seconds: number | null }[] = (Array.isArray(times) ? times : []).filter(time =>
		typeof time?.step === 'string' && (time.seconds === null || (typeof time.seconds === 'number' && isFinite(time.seconds))));
	if (!steps.length) {
		return undefined;
	}
	const pairs = steps.map(time => `\t${juliaString(time.step)} => ${time.seconds === null ? 'nothing' : time.seconds.toFixed(3)},`).join('\n');
	return `Pollis.save_timings(${juliaString(path)}, (${about.trim()}), [\n${pairs}\n]; run = ${juliaString(run)})`;
}

/**
 * Handle the messages of a panel built on the shared scaffold (see scaffoldParts.ts): Learn More,
 * running code, theme colourising, package status, editable examples, wikis, notebooks, references
 * and videos, and Ask Pollis beside the title. `panelId` names the panel's folder under ~/.pollis (saved examples,
 * references, videos); a question asked there is answered from the wikis titled `panelTitle` first. `apiKey`, when given, fills the Credentials line below Powered by and sets the credentials in the Julia REPL.
 */
/** The scaffold panels open, the one opened last at the end: the inputs of their steps, and their webviews. */
const openPanels: { readonly inputs: ReadonlySet<string>; readonly webview: { postMessage(message: unknown): void } }[] = [];

/**
 * Fills the field `input` of a step with `value` and runs the step in the Julia REPL, as its button runs it, in the open
 * scaffold panel opened last whose steps, or those of its rows, have that field: what a link of a table that
 * Pollis.step_links made asks for. Returns whether a panel has the field.
 */
export function runScaffoldStepWith(input: string, value: string): boolean {
	const panel = openPanels.findLast(open => open.inputs.has(input));
	if (!panel) {
		return false;
	}
	panel.webview.postMessage({ command: 'runStepWith', input, value });
	return true;
}

/** Sends what Powered by and Learn More show: the links of the packages, and the references, notebooks, wikis and FAQ there are. */
export function postLearnMoreData(webview: { postMessage(message: unknown): void }, data: IScaffoldPanelData): void {
	const packages = data.packages.map(pkg => ({ name: pkg.name, url: pkg.github }));
	const hasReferences = data.references.some(r => !hasKey(r, { separator: true }));
	const notebookSections = data.notebookSections.map(s => ({
		label: s.label,
		notebooks: s.notebooks.map(n => ({ name: n.name, file: n.bundled ? n.file : '', description: n.description })),
	}));
	const wikiSections: Array<{ label: string; wikis: Array<{ name: string; file: string; description?: string }> }> = [];
	let currentWikiSection: { label: string; wikis: Array<{ name: string; file: string; description?: string }> } = { label: '', wikis: [] };
	for (const w of data.wikis) {
		if (hasKey(w, { separator: true })) {
			wikiSections.push(currentWikiSection);
			currentWikiSection = { label: w.label ?? '', wikis: [] };
		} else {
			currentWikiSection.wikis.push({ name: w.name, file: w.bundled ? w.file : '', description: w.description });
		}
	}
	if (currentWikiSection.wikis.length > 0) { wikiSections.push(currentWikiSection); }
	webview.postMessage({ command: 'packageLinks', packages });
	webview.postMessage({ command: 'paperLinks', papers: [], hasPapers: hasReferences });
	webview.postMessage({ command: 'notebookSections', sections: notebookSections });
	webview.postMessage({ command: 'wikiSections', sections: wikiSections });
	webview.postMessage({ command: 'faq', faq: (data.faq ?? []).map(entry => ({ question: entry.question, answer: entry.answer, wiki: entry.wiki })) });
}

export function registerScaffoldWebviewHandlers(
	webviewInput: ReturnType<IWebviewWorkbenchService['openWebview']>,
	panelId: string,
	panelTitle: string,
	data: IScaffoldPanelData,
	initialModel: string | undefined,
	openerService: IOpenerService,
	editorService: IEditorService,
	commandService: ICommandService,
	notificationService: INotificationService,
	notebookEditorModelResolverService: INotebookEditorModelResolverService,
	notebookKernelService: INotebookKernelService,
	languageService: ILanguageService,
	themeService: IThemeService,
	fileService: IFileService,
	pathService: IPathService,
	workspaceContextService: IWorkspaceContextService,
	configurationService: IConfigurationService,
	quickInputService: IQuickInputService,
	secretStorageService: ISecretStorageService,
	webviewService: IWebviewService,
	storageService: IStorageService,
	fileDialogService: IFileDialogService,
	requestService: IRequestService,
	databaseConnectionsService: IDatabaseConnectionsService,
	apiKeyProvider: IApiKeyProvider | undefined,
	initialInputs: Readonly<Record<string, string>> | undefined,
	environments: IPanelEnvironments,
): DisposableStore {
	const disposables = new DisposableStore();
	const lastCode: { [target: string]: { readonly code: string; readonly language: string } } = {};
	const postColorized = async (code: string, target: string, language = 'julia'): Promise<void> => {
		lastCode[target] = { code, language };
		const html = await tokenizeToString(languageService, code, language);
		const colorMap = TokenizationRegistry.getColorMap();
		const css = colorMap ? generateTokensCSSForColorMap(colorMap) : '';
		webviewInput.webview.postMessage({ command: 'colorizedCode', html, css, target });
	};
	disposables.add(themeService.onDidColorThemeChange(() => {
		for (const t of Object.keys(lastCode)) { void postColorized(lastCode[t].code, t, lastCode[t].language); }
	}));
	// The Julia environment the panel's code runs in, chosen on the Julia Environment line, whose packages Powered by checks
	const juliaEnvironment = createJuliaEnvironmentWiring(webviewInput.webview, disposables, panelId, panelTitle, environments, storageService, commandService, () => void pkgStatus.postStatus());
	createFloatBarWiring(webviewInput.webview, disposables, storageService, commandService, juliaEnvironment.request);
	const pkgStatus = createPackageStatusWiring(webviewInput.webview, disposables, data.packages.filter(pkg => !pkg.program), data.requires ?? [], fileService, pathService, commandService, workspaceContextService, juliaEnvironment.request);
	createExampleCodeWiring(webviewInput.webview, disposables, panelId, fileService, pathService, notificationService);
	createReplRunsWiring(webviewInput.webview, disposables, commandService);
	createCustomCopyWiring(webviewInput.webview, disposables, data.wikis, data.notebooks, fileService, pathService, editorService, commandService, notificationService);
	createSqlStepsWiring(webviewInput.webview, disposables, commandService, editorService);
	createReferenceWiring(webviewInput.webview, disposables, panelId, data.references, fileService, pathService, commandService, notificationService);
	createVideoWiring(webviewInput.webview, disposables, panelId, data.packages, fileService, pathService, commandService, notificationService);
	createCodeHoverWiring(webviewInput.webview, disposables, commandService);
	// The folder inputs' defaults in the open Pollis Cabinet, as programs/executables; without one, the TOML's default
	const postFolderDefaults = async (): Promise<void> => {
		const folderInputs = [...data.inputs ?? [], ...panelSteps(data).flatMap(step => step.inputs)].filter(input => input.folder);
		const workspace = folderInputs.length ? await findPollisCabinet(workspaceContextService, fileService, configurationService) : undefined;
		if (!workspace) {
			return;
		}
		for (const input of folderInputs) {
			const [kind, ...rest] = input.folder!.split('/');
			const folder = joinPath(await pollisCabinetFolderPath(fileService, workspace, kind as PollisCabinetFolder), ...rest);
			webviewInput.webview.postMessage({ command: 'setInputDefault', input: input.id, value: folder.fsPath });
		}
	};
	// The folder of the Pollis Cabinet, from which the code names the files and folders in it, as the Julia REPL's
	// ENV["POLLIS_CABINET"]; without one, the code keeps their full paths
	const postPollisCabinet = async (): Promise<void> => {
		const workspace = await findPollisCabinet(workspaceContextService, fileService, configurationService);
		if (workspace?.scheme === Schemas.file) {
			webviewInput.webview.postMessage({ command: 'pollisCabinet', path: workspace.fsPath });
		}
	};
	const apiKey = apiKeyProvider ? createApiKeyWiring(webviewInput.webview, apiKeyProvider, secretStorageService, quickInputService, webviewService) : undefined;
	// The file inputs and the views of the steps of a Time Arrow panel
	// The inputs filled from a connection of the SQL pane
	const connectionInputs = createConnectionInputsWiring(webviewInput.webview, disposables, data, databaseConnectionsService, commandService);
	const stepFiles = createStepFilesWiring(webviewInput.webview, disposables, data, fileService, pathService, workspaceContextService, configurationService, fileDialogService, requestService, commandService);

	// Live, on the code boxes of a Wild or Time Arrow panel: their code run in the REPL's session, its results on the page
	const liveResults = createLiveResultsWiring(webviewInput.webview, disposables, {
		panelId,
		environment: () => juliaEnvironment.request(),
		credentials: async () => apiKey ? apiKey.replPrefix('juliaRepl') : '',
		packages: runs => pkgStatus.withPackageCheck('', 'juliaRepl', runs),
	}, storageService, commandService);

	setTimeout(() => {
		postLearnMoreData(webviewInput.webview, data);
		if (initialModel) {
			webviewInput.webview.postMessage({ command: 'setModel', model: initialModel });
		}
		// The fields Pollis remembers, as Kraken Program of Transcription, written in again; then the inputs another
		// page opened the panel with
		for (const [input, value] of Object.entries(rememberedInputs(storageService, panelId))) {
			if (initialInputs?.[input] === undefined) {
				webviewInput.webview.postMessage({ command: 'setInputValue', input, value });
			}
		}
		for (const [input, value] of Object.entries(initialInputs ?? {})) {
			webviewInput.webview.postMessage({ command: 'setInputValue', input, value });
		}
		// The languages spoken and written of Ask Pollis beside the title, which the HTML is made without
		webviewInput.webview.postMessage({ command: 'voiceLanguage', value: getVoiceLanguage(storageService) });
		webviewInput.webview.postMessage({ command: 'voiceWriteIn', value: getVoiceWriteIn(storageService) });
		webviewInput.webview.postMessage({ command: 'codeWrap', value: storageService.getBoolean(CODE_WRAP_KEY, StorageScope.PROFILE, false) });
		// Every panel of the scaffold can be saved, as a folder: the icon of Save Panel As... on the bar on the right edge
		webviewInput.webview.postMessage({ command: 'floatBarSavable' });
		liveResults.postBoxes();
		if (hasJuliaCode(data)) {
			juliaEnvironment.post();
		}
		void pkgStatus.postStatus();
		void apiKey?.postStatus();
		void postPollisCabinet();
		void postFolderDefaults();
		const cleared = timingsCleared.get(panelId);
		if (cleared !== undefined) {
			webviewInput.webview.postMessage({ command: 'timingsFrom', time: cleared });
		}
		void stepFiles.postDefaults();
		connectionInputs.post();
	}, 0);

	const open = {
		inputs: new Set(panelSteps(data).flatMap(step => step.inputs.map(input => input.id))),
		webview: webviewInput.webview,
	};
	openPanels.push(open);
	disposables.add({
		dispose: () => {
			const at = openPanels.indexOf(open);
			if (at >= 0) {
				openPanels.splice(at, 1);
			}
		}
	});
	disposables.add(webviewInput.webview.onDidDispose(() => disposables.dispose()));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: ScaffoldWebviewMessage }) => {
		const msg = e.message;
		switch (msg.command) {
			case 'openDataset':
				// A step's dataset, in Manage Challenge Datasets; the id comes from a page, so only a string is passed on
				if (typeof msg.id === 'string') {
					void commandService.executeCommand(FORECASTING_CATALOGUE_COMMAND_ID, msg.id);
				}
				break;
			case 'openNotebook':
				await openNotebookByFile(msg.target, data.notebooks, openerService, editorService, notebookKernelService, notebookEditorModelResolverService);
				break;
			case 'savePanelAs':
				await commandService.executeCommand(SAVE_PANEL_AS_COMMAND_ID);
				break;
			case 'openWiki':
				await openWikiByFile(msg.target, data.wikis, openerService, editorService, commandService);
				break;
			case 'runCode': {
				// Code in another language than Julia: a query runs in the DuckDB REPL (createSqlStepsWiring); any other opens, after
				// the code before it, in a file or a notebook of its language
				if (msg.language) {
					const { language } = msg;
					const codes = [...msg.before ?? [], msg].map(piece => piece.code);
					if (msg.target === 'notebook') {
						await openCellsInTheirNotebook(codes.map(source => ({ kind: 'code' as const, source, language })), notebookEditorModelResolverService, editorService, notebookKernelService);
					} else if (msg.target === 'newFile' && language !== 'sql') {
						const file: IUntitledTextResourceEditorInput = { resource: undefined, contents: codes.join('\n\n'), languageId: language };
						await editorService.openEditor(file);
					}
					break;
				}
				// A step of a Time Arrow panel goes after the steps before it; a Next Step of a Classical one after its Code Example
				const ordered = msg.before
					? await withStepsFirst({ code: msg.code, target: msg.target, before: msg.before, stepCode: msg.stepCode, name: msg.name ?? '', box: msg.box ?? '', scattered: msg.scattered === true }, panelId, webviewInput.webview, commandService, { fileService, pathService })
					: await withExampleFirst(msg, webviewInput.webview, commandService);
				// Steps sent together are read by the REPL from a file (Pollis.run_first): whether they load packages is in their code
				const runs = msg.before && ordered.startsWith('Pollis.run_first(') ? [...msg.before.map(before => before.code), msg.code].join('\n') : ordered;
				const code = pkgStatus.withPackageCheck(ordered, msg.target, runs);
				if (msg.target === 'newFile') {
					const input: IUntitledTextResourceEditorInput = {
						resource: undefined,
						contents: code,
						languageId: 'julia',
					};
					await editorService.openEditor(input);
				} else if (msg.target === 'juliaRepl') {
					// Inject the credentials as session env vars so they never land in a saved file.
					const prefix = apiKey ? await apiKey.replPrefix(msg.target) : '';
					if (!await sendToJuliaRepl(prefix + code, commandService, juliaEnvironment.request())) { break; }
				} else if (msg.target === 'notebook') {
					await openInJuliaNotebook(code, notebookEditorModelResolverService, editorService, notebookKernelService);
				} else if (msg.target === 'pluto') {
					await commandService.executeCommand('pollis.action.sendToPluto', code);
				}
				break;
			}
			case 'openAsNotebook': {
				// Open as Notebook of a Time Arrow panel: the steps the page shows, each with its code as its box shows it
				const shown = (Array.isArray(msg.steps) ? msg.steps : []).filter(step => typeof step?.pane === 'string' && (step.code === null || typeof step.code === 'string'));
				const panes = paneSteps(data.steps ?? []);
				const allCode = shown.map(step => panes.get(step.pane)?.step.language ? '' : step.code ?? '').join('\n');
				const packageCheck = pkgStatus.withPackageCheck('', 'notebook', allCode);
				// The inputs' values, as the page has them
				const values = new Map(Object.entries(typeof msg.values === 'object' && msg.values !== null ? msg.values : {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
				await openCellsInTheirNotebook(timeArrowNotebookCells(panelTitle, data, shown, packageCheck, values), notebookEditorModelResolverService, editorService, notebookKernelService);
				break;
			}
			case 'openAsSlides': {
				// Open as Slides of a Time Arrow panel: the steps the page shows, each with its code as its box shows it, and the Next Steps it offers
				const shown = (Array.isArray(msg.steps) ? msg.steps : []).filter(step => typeof step?.pane === 'string' && (step.code === null || typeof step.code === 'string'));
				const actions = (Array.isArray(msg.actions) ? msg.actions : []).filter(action => typeof action?.group === 'string' && typeof action.id === 'string');
				await commandService.executeCommand(MAKE_PANEL_SLIDES_COMMAND_ID, timeArrowSlidesDeck(panelTitle, data, shown, actions));
				break;
			}
			case 'openClassicalAsNotebook': {
				// Open as Notebook of a Classical panel: the tab chosen, its Example Code and the Next Steps it offers, each with its code as its box shows it, or every tab so (Whole Panel)
				if (typeof msg.model !== 'string' || typeof msg.code !== 'string') {
					break;
				}
				const actions = shownActions(msg.actions);
				// This Tab, or Whole Panel: every tab, each with the Next Steps it offers, asked when the panel has more than one
				const tabs = shownTabs(msg.tabs);
				let whole = false;
				if (tabs.length > 1) {
					const tabItem: IQuickPickItem = { label: localize('scaffold.notebookThisTab', "This Tab"), description: localize('scaffold.notebookThisTabDesc', "Its Example Code with the inputs chosen, and the Next Steps it offers") };
					const wholeItem: IQuickPickItem = { label: localize('scaffold.notebookWholePanel', "Whole Panel"), description: localize('scaffold.notebookWholePanelDesc', "Every tab, {0} in all, each with its Example Code and the Next Steps it offers", tabs.length) };
					const picked = await quickInputService.pick([tabItem, wholeItem], { placeHolder: localize('scaffold.notebookWhich', "Open as Notebook: this tab or every tab of the panel?") });
					if (!picked) {
						break;
					}
					whole = picked === wholeItem;
				}
				const allCode = whole ? tabs.flatMap(tab => [tab.code, ...juliaActionCode(tab.actions)]) : [msg.code, ...juliaActionCode(actions)];
				const packageCheck = pkgStatus.withPackageCheck('', 'notebook', allCode.join('\n'));
				const decision = {
					headers: (Array.isArray(msg.decisionHeaders) ? msg.decisionHeaders : []).filter((header): header is string => typeof header === 'string'),
					intro: typeof msg.decisionIntro === 'string' ? msg.decisionIntro : '',
					footnote: typeof msg.decisionFootnote === 'string' ? msg.decisionFootnote : '',
				};
				// The Notebook tutorials of Learn More, the user's own versions where there are
				const tutorials = await readNotebookTutorials(data, fileService, pathService);
				// What Open as Panel needs to make the same panel again: its id, title, data and [meta]
				const meta = typeof msg.meta === 'object' && msg.meta !== null ? msg.meta : {};
				const cells = whole
					? classicalPanelNotebookCells(panelTitle, data, tabs, packageCheck, { decision, tutorials })
					: classicalNotebookCells(panelTitle, data, msg.model, msg.code, actions, packageCheck, inputValues(msg.values), { decision, tutorials });
				const pollis: IClassicalNotebookMetadata = {
					format: CLASSICAL_NOTEBOOK_FORMAT,
					style: 'classical',
					panel: panelId,
					title: panelTitle,
					...(typeof meta.defaultModel === 'string' && meta.defaultModel ? { defaultModel: meta.defaultModel } : {}),
					...(typeof meta.decisionFirstColumn === 'string' && meta.decisionFirstColumn ? { decisionFirstColumn: meta.decisionFirstColumn } : {}),
					tab: msg.model,
					exported: [...new Set(cells.flatMap(cell => cell.part ? [cell.part] : []))],
					values: Object.fromEntries(chosenInputsOf(webviewInput)?.values ?? []),
					data,
				};
				await openCellsInJuliaNotebook(cells, notebookEditorModelResolverService, editorService, notebookKernelService, { ...pollis });
				break;
			}
			case 'openMinimalAsNotebook': {
				// Open as Notebook of a Minimal panel: the rows the search leaves, each with its code or its steps' code as their boxes show it
				const rows = (Array.isArray(msg.rows) ? msg.rows : []).filter(row => typeof row?.row === 'string' && Array.isArray(row.code)).map(row => ({
					row: row.row,
					code: row.code.filter(box => typeof box?.key === 'string' && typeof box.code === 'string'),
				}));
				const actions = shownActions(msg.actions);
				const packageCheck = pkgStatus.withPackageCheck('', 'notebook', [...rows.flatMap(row => row.code.map(box => box.code)), ...juliaActionCode(actions)].join('\n'));
				await openCellsInJuliaNotebook(minimalNotebookCells(panelTitle, data, rows, actions, packageCheck, inputValues(msg.values)), notebookEditorModelResolverService, editorService, notebookKernelService);
				break;
			}
			case 'runLive':
			case 'stopLive':
			case 'live':
				await liveResults.handle(msg);
				break;
			case 'typesetMath': {
				// The formulas of a Wild panel's text, typeset by Tectonic in the Julia extension (math/): at once those typeset
				// before, then the others once typeset; one that cannot be stays as its source
				const formulas = (Array.isArray(msg.formulas) ? msg.formulas : []).map(formula => ({ tex: typeof formula?.tex === 'string' ? formula.tex : '', display: formula?.display === true, marks: formula?.marks === true }));
				const post = (svgs: unknown) => {
					const results = (Array.isArray(svgs) ? svgs : []).flatMap((svg, id) => typeof svg === 'string' ? [{ id, svg }] : []);
					if (results.length) {
						webviewInput.webview.postMessage({ command: 'typesetMath', results });
					}
					return Array.isArray(svgs) ? svgs : [];
				};
				try {
					const cached = post(await commandService.executeCommand('language-julia.pollisTypesetMath', formulas, true));
					if (formulas.some((_, index) => typeof cached[index] !== 'string')) {
						post(await commandService.executeCommand('language-julia.pollisTypesetMath', formulas, false));
					}
				} catch {
					// The Julia extension is not running: the formulas stay as their source
				}
				break;
			}
			case 'colorize':
				if (msg.language === 'sql') {
					// A query, which createSqlStepsWiring colours: a change of theme must not colour the box again as Julia
					delete lastCode[msg.target || ''];
				} else if (msg.code) {
					await postColorized(msg.code, msg.target || '', msg.language);
				}
				break;
			case 'openUrl':
				if (msg.url) { await openInBrowser(msg.url, commandService); }
				break;
			case 'openSeeAlso': {
				// A sister panel of a Minimal panel: only a command its See Also lists is run
				const sister = data.seeAlso?.find(item => item.command === msg.target);
				if (sister) {
					await commandService.executeCommand(sister.command);
				}
				break;
			}
			case 'openActionCommand': {
				// A card of Next Steps that opens another panel: only a command an action of the panel names is run
				const action = data.actionGroups?.flatMap(group => group.actions).find(action => action.command === msg.target);
				if (action?.command) {
					// The path of a file from the home folder (~) in full, as the panel's code expands it
					const value = action.commandInput && typeof msg.value === 'string' ? untildify(msg.value, (await pathService.userHome({ preferLocal: true })).fsPath) : undefined;
					await commandService.executeCommand(action.command, ...(value ? [value] : []));
				}
				break;
			}
			case 'installPackages':
				await pkgStatus.handleInstall();
				break;
			case 'addAlert':
				await commandService.executeCommand(ADD_ALERT_COMMAND_ID, msg.symbol, msg.kind === 'quote' ? undefined : msg.kind);
				break;
			case 'chooseModelFile': {
				// The picker of the Julia extension (pollisModels.ts): a path, an hf: file, or nothing when dismissed
				let value: string | undefined;
				try {
					value = await commandService.executeCommand<string>('language-julia.pollisChooseModel', { kind: msg.kind, value: msg.value });
				} catch {
					notificationService.error(localize('scaffold.chooseModelFailed', "The models cannot be listed: the Julia extension of Pollis is not running."));
				}
				if (value) {
					webviewInput.webview.postMessage({ command: 'setInputValue', input: msg.input, value });
				}
				break;
			}
			case 'chooseFolder': {
				// Opened at the folder of the input when it exists, otherwise at the home folder
				const home = await pathService.userHome({ preferLocal: true });
				const current = folderUri(msg.value, home);
				const picked = await fileDialogService.showOpenDialog({
					title: localize('scaffold.chooseFolder', "Choose the Folder"),
					canSelectFiles: false,
					canSelectFolders: true,
					canSelectMany: false,
					defaultUri: await fileService.exists(current) ? current : home,
				});
				if (picked?.[0]) {
					webviewInput.webview.postMessage({ command: 'setInputValue', input: msg.input, value: picked[0].fsPath });
				}
				break;
			}
			case 'setApiKey':
				await apiKey?.handleSet(typeof msg.field === 'number' ? msg.field : undefined);
				break;
			case 'clearApiKey':
				await apiKey?.handleClear(typeof msg.field === 'number' ? msg.field : undefined);
				break;
			case 'askPollis':
			case 'askPollisModel':
			case 'attachFile':
			case 'pickDataset':
			case 'pickDatabase':
			case 'openPdf':
				// Answered in Ask Pollis beside the panel, from its wikis and its packages' vignettes first
				await handlePanelAskMessage(msg, webviewInput.webview, commandService, { title: panelTitle, packages: data.packages.map(pkg => pkg.name), references: panelCitedKeys(data) });
				break;
			case 'voiceLanguage':
				setVoiceLanguage(storageService, msg.value);
				break;
			case 'voiceWriteIn':
				setVoiceWriteIn(storageService, msg.value);
				break;
			case 'codeWrap':
				storageService.store(CODE_WRAP_KEY, msg.value === true, StorageScope.PROFILE, StorageTarget.USER);
				break;
			case 'chosenInputs':
				keepChosenInputs(webviewInput, msg);
				break;
			case 'rememberInput':
				if (typeof msg.input === 'string' && typeof msg.value === 'string') {
					const remembered = rememberedInputs(storageService, panelId);
					if (msg.value.trim()) {
						remembered[msg.input] = msg.value;
					} else {
						delete remembered[msg.input];
					}
					storageService.store(rememberedInputsKey(panelId), JSON.stringify(remembered), StorageScope.PROFILE, StorageTarget.USER);
				}
				break;
			case 'takeFile':
			case 'chooseFile':
			case 'runCommand':
			case 'stepViews':
				await stepFiles.handle(msg);
				break;
			case 'connectionInputs':
				connectionInputs.handle(msg);
				break;
			case 'chooseJuliaEnvironment':
				await juliaEnvironment.choose(msg.value);
				break;
			case 'restartJuliaEnvironment':
				await juliaEnvironment.restart();
				break;
			case 'clearTimings':
				if (typeof msg.time === 'number') {
					timingsCleared.set(panelId, msg.time);
				}
				break;
			case 'saveTimings': {
				// One row of the table of timings in the reports folder of the Pollis Cabinet, written by the Julia REPL that
				// ran the steps, so that it holds the versions it loaded
				if (!data.timings) {
					break;
				}
				const workspace = await findPollisCabinet(workspaceContextService, fileService, configurationService);
				if (workspace?.scheme !== Schemas.file) {
					notificationService.prompt(Severity.Info, localize('scaffold.timingsNoCabinet', "Timings are saved in the reports folder of a Pollis Cabinet: open one or make a new one first."), [
						{ label: localize('scaffold.timingsNewCabinet', "Create a Pollis Cabinet..."), run: () => commandService.executeCommand(NEW_POLLIS_CABINET_COMMAND_ID) },
					]);
					break;
				}
				const table = joinPath(await pollisCabinetFolder(fileService, workspace, 'reports'), data.timings.file);
				const code = saveTimingsCode(table.fsPath, data.timings.code, msg.times, typeof msg.run === 'string' ? msg.run : '');
				if (code) {
					await sendToJuliaRepl(code, commandService, juliaEnvironment.request());
				}
				break;
			}
		}
	}));

	return disposables;
}
