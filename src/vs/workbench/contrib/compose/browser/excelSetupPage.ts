/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IntervalTimer } from '../../../../base/common/async.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { TokenizationRegistry } from '../../../../editor/common/languages.js';
import { ILanguageService } from '../../../../editor/common/languages/language.js';
import { generateTokensCSSForColorMap } from '../../../../editor/common/languages/supports/tokenization.js';
import { tokenizeToString } from '../../../../editor/common/languages/textToHtmlTokenizer.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { asJson, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { juliaString } from '../../databases/common/databaseDrivers.js';
import { sendToJuliaRepl } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { EXCELSETUP_METADATA } from '../../model/browser/webviews/excelSetup.data.js';
import { buildWebviewHtml, colorizeBracketsJs, lineNumbersJs } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss } from './compareShared.js';

// Set Up Excel, from Compose > Pollis in Excel Lab (compose.contribution.ts). A page of the scaffold in the Time Arrow
// style, in five steps that bring Julia functions into the worksheet formulas of Excel for Mac with PollisExcel.jl:
// 1, install PollisExcel; 2, start its server in the Julia REPL, with the startup file in the Pollis Cabinet; 3, put
// the add-in Pollis in Excel into Excel; 4, open it in Excel; 5, try formulas, with the separator of arguments that
// Excel's settings use. The page reads the server's status and whether the add-in is installed every few seconds.

export const EXCEL_SETUP_COMMAND_ID = 'pollis.excel.setUp';

/** The port PollisExcel's server answers on by default. */
const PORT = 2700;
/** How often the page reads the server's status and the add-in's file, in milliseconds. */
const POLL_INTERVAL = 3000;
const STATUS_TIMEOUT = 1500;
/** Where PollisExcel's install_addin puts the add-in, in the home folder: the folder Excel for Mac loads add-ins in development from. */
const ADDIN_FILE = ['Library', 'Containers', 'com.microsoft.Excel', 'Data', 'Documents', 'wef', 'pollis-in-excel.xml'];
const EXCEL_APP = '/Applications/Microsoft Excel.app';
const PACKAGE_LINK = 'https://github.com/Trumpingtons/PollisExcel.jl';

/** The code boxes of the page, by the id of their element. */
type CodeBox = 'installCode' | 'serveCode' | 'addinCode' | 'registerCode';
const CODE_BOXES: readonly CodeBox[] = ['installCode', 'serveCode', 'addinCode', 'registerCode'];

/** Code the page sends to the Julia REPL that no box shows: stopping the server and taking the add-in out. */
type Action = 'stop' | 'uninstall';

/** What the page knows of the setup. */
interface IExcelSetupState {
	readonly startupFile: string;
	readonly startupExists: boolean;
	readonly inCabinet: boolean;
	/** The server's Julia version and registered functions, when it answers. */
	readonly server: { readonly julia: string; readonly functions: readonly string[] } | undefined;
	readonly addinInstalled: boolean;
	readonly excelInstalled: boolean;
	readonly mac: boolean;
}

type ExcelSetupMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'run'; readonly box: CodeBox }
	| { readonly command: 'action'; readonly action: Action }
	| { readonly command: 'openStartup' }
	| { readonly command: 'copy'; readonly text: string };

/** The server's answer at /status. */
interface IServerStatus {
	readonly julia?: string;
	readonly functions?: readonly string[];
}

/** The code of each box, for the startup file at `startupFile`. */
function boxCode(box: CodeBox, startupFile: URI): string {
	switch (box) {
		case 'installCode':
			return `Pollis.packages("PollisExcel" => ${juliaString(PACKAGE_LINK)})  # installs PollisExcel if this Julia does not have it`;
		case 'serveCode':
			return [
				'using PollisExcel',
				`serve(startup = ${juliaString(startupFile.fsPath)})  # runs the startup file, then answers Excel at http://localhost:${PORT}, in the background`,
			].join('\n');
		case 'addinCode':
			return [
				'using PollisExcel',
				'install_addin()  # puts the add-in Pollis in Excel into Excel for Mac, and returns its file',
			].join('\n');
		case 'registerCode':
			return [
				'using PollisExcel',
				'@excel "Three times x." triple(x) = 3x  # the worksheet function JL.TRIPLE, once Excel is quit and reopened',
			].join('\n');
	}
}

const ACTION_CODE: Readonly<Record<Action, string>> = {
	stop: 'using PollisExcel\nstop()  # Excel\'s formulas of Julia give #VALUE! until the server is started again',
	uninstall: 'using PollisExcel\nuninstall_addin()  # Excel drops Pollis in Excel once it is quit and reopened',
};

/**
 * Where the startup file goes: excel/startup.jl of the Pollis Cabinet, otherwise ~/.pollis/excel/startup.jl.
 * PollisExcel writes a template there the first time the server starts.
 */
async function startupLocation(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService, pathService: IPathService): Promise<{ readonly file: URI; readonly inCabinet: boolean }> {
	const workspace = await findPollisCabinet(contextService, fileService, configurationService);
	return workspace
		? { file: joinPath(await pollisCabinetFolderPath(fileService, workspace, 'excel'), 'startup.jl'), inCabinet: true }
		: { file: joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', 'excel', 'startup.jl'), inCabinet: false };
}

/** The page, when it is open. */
let openPage: WebviewInput | undefined;

async function openExcelSetupPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const editorService = accessor.get(IEditorService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);
	const languageService = accessor.get(ILanguageService);
	const themeService = accessor.get(IThemeService);
	const contextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);
	const requestService = accessor.get(IRequestService);
	const clipboardService = accessor.get(IClipboardService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('excelSetup.title', "Set Up Excel");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.excelSetup',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml());
	const post = (message: object) => webviewInput.webview.postMessage(message);
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'excelSetup', title, EXCELSETUP_METADATA.excelSetup, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));

	const home = await pathService.userHome({ preferLocal: true });
	const addinFile = joinPath(home, ...ADDIN_FILE);
	let startup = await startupLocation(contextService, fileService, configurationService, pathService);

	/** Shows the code of a box, coloured as Example Code colours it: the theme's tokens, then its brackets by depth. */
	const postCode = async (box: CodeBox): Promise<void> => {
		const html = await tokenizeToString(languageService, boxCode(box, startup.file), 'julia');
		const colorMap = TokenizationRegistry.getColorMap();
		post({ command: 'colorizedCode', box, html, css: colorMap ? generateTokensCSSForColorMap(colorMap) : '' });
	};
	const postCodes = () => Promise.all(CODE_BOXES.map(postCode));
	disposables.add(themeService.onDidColorThemeChange(() => postCodes()));

	const serverStatus = async (): Promise<IExcelSetupState['server']> => {
		const context = await requestService.request({ type: 'GET', url: `http://localhost:${PORT}/status`, timeout: STATUS_TIMEOUT, callSite: 'excelSetup.status' }, CancellationToken.None).catch(() => undefined);
		const status = context && isSuccess(context) ? await asJson<IServerStatus>(context).catch(() => null) : null;
		return status ? { julia: status.julia ?? '', functions: status.functions ?? [] } : undefined;
	};
	/** The state as it is now, sent to the page when it changed since the last time. */
	let lastState = '';
	const postState = async (): Promise<void> => {
		const [server, startupExists, addinInstalled, excelInstalled] = await Promise.all([
			serverStatus(),
			fileService.exists(startup.file),
			fileService.exists(addinFile),
			fileService.exists(URI.file(EXCEL_APP)),
		]);
		const state: IExcelSetupState = { startupFile: startup.file.fsPath, startupExists, inCabinet: startup.inCabinet, server, addinInstalled, excelInstalled, mac: isMacintosh };
		const json = JSON.stringify(state);
		if (json !== lastState && !webviewInput.isDisposed()) {
			lastState = json;
			post({ command: 'state', state });
		}
	};
	disposables.add(new IntervalTimer()).cancelAndSet(() => postState(), POLL_INTERVAL);

	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: ExcelSetupMessage }) => {
		const message = e.message;
		if (message.command === 'ready') {
			startup = await startupLocation(contextService, fileService, configurationService, pathService);
			lastState = '';
			await Promise.all([postCodes(), postState()]);
		} else if (message.command === 'run' && hasKey(message, { box: true }) && CODE_BOXES.includes(message.box)) {
			await sendToJuliaRepl(boxCode(message.box, startup.file), commandService);
			post({ command: 'sent', box: message.box });
		} else if (message.command === 'action' && hasKey(message, { action: true }) && (message.action === 'stop' || message.action === 'uninstall')) {
			await sendToJuliaRepl(ACTION_CODE[message.action], commandService);
			post({ command: 'sent', box: message.action === 'stop' ? 'serveCode' : 'addinCode' });
		} else if (message.command === 'openStartup') {
			if (await fileService.exists(startup.file)) {
				await editorService.openEditor({ resource: startup.file });
			}
		} else if (message.command === 'copy' && hasKey(message, { text: true }) && typeof message.text === 'string') {
			await clipboardService.writeText(message.text);
		}
	}));
}

/** The example formulas of step 5, with `{sep}` where the separator of arguments goes. */
const FORMULAS: readonly { readonly formula: string; readonly gives: string }[] = [
	{ formula: '=JL.EVAL("sqrt(2)")', gives: localize('excelSetup.formula.eval', "The square root of 2: any Julia expression, as text, gives its value.") },
	{ formula: '=JL.ADD(A1:A2{sep} B1:B2)', gives: localize('excelSetup.formula.add', "The two ranges added element by element, by the function add of the startup file, spilled over two cells.") },
	{ formula: '=JL.CALL("eigvals"{sep} A1:B2)', gives: localize('excelSetup.formula.call', "The eigenvalues of the 2 by 2 matrix in A1:B2, by eigvals of LinearAlgebra, which the startup file loads.") },
	{ formula: '=JL.CALL("Statistics.mean"{sep} A1:A4)', gives: localize('excelSetup.formula.module', "The mean of A1:A4: a name with its module loads the module the first time, when it is installed in Julia.") },
	{ formula: '=JL.EVAL("(city = [""Oxford"", ""Bruges""], population = [162100, 118000])")', gives: localize('excelSetup.formula.table', "A table, spilled with its column names as a header row: in a formula's text, Excel writes a quote as two quotes.") },
	{ formula: '=JL.TRIPLE(7)', gives: localize('excelSetup.formula.triple', "21, once triple is registered with the code below and Excel is quit and reopened.") },
];

function pageHtml(): string {
	const text = {
		intro: localize('excelSetup.intro', "Set Up Excel brings Julia into the formulas of Excel for Mac, in five steps: PollisExcel.jl runs a small server in the Julia REPL, and the add-in Pollis in Excel sends it the formulas whose functions begin with {0}. Steps 1 to 3 are done once; after that, each session needs only step 2, the server.", '<code>JL.</code>'),
		install: localize('excelSetup.install', "Install PollisExcel"),
		installHint: localize('excelSetup.installHint', "Installs PollisExcel.jl and the packages it needs, HTTP.jl, JSON3.jl and Tables.jl, in the active Julia environment, if this Julia does not have them."),
		serve: localize('excelSetup.serve', "Start the Server"),
		serveHint: localize('excelSetup.serveHint', "The server runs in the background of the Julia REPL, which stays free: code a cell evaluates runs in the REPL's Main module, so variables and functions defined in the REPL are what the formulas find, and the formulas' are what the REPL finds. The startup file runs first, with the packages your worksheets load and the functions you make worksheet functions; the first time, PollisExcel writes a template there, which loads LinearAlgebra and registers add."),
		startupFile: localize('excelSetup.startupFile', "Startup file"),
		startupCabinet: localize('excelSetup.startupCabinet', "In the folder excel of the Pollis Cabinet."),
		startupHome: localize('excelSetup.startupHome', "No Pollis Cabinet is open or remembered, so the startup file is in ~/.pollis."),
		startupMissing: localize('excelSetup.startupMissing', "Not written yet: the server writes it when it starts."),
		openStartup: localize('excelSetup.openStartup', "Open Startup File"),
		stop: localize('excelSetup.stop', "Stop"),
		running: localize('excelSetup.running', "Running, Julia {0}"),
		notRunning: localize('excelSetup.notRunning', "Not running"),
		functions: localize('excelSetup.functions', "Worksheet functions registered: {0}."),
		noFunctions: localize('excelSetup.noFunctions', "No worksheet functions registered besides JL.EVAL and JL.CALL."),
		otherServer: localize('excelSetup.otherServer', "The status comes from whatever answers at http://localhost:{0}: another program on that port shows here as a server that is not running.", String(PORT)),
		addin: localize('excelSetup.addin', "Install the Add-in"),
		addinHint: localize('excelSetup.addinHint', "Puts the add-in Pollis in Excel, an XML file, in the folder Excel for Mac loads add-ins in development from. The add-in asks the server for the worksheet functions and its pane, so it works only while the server runs."),
		installed: localize('excelSetup.installed', "Installed"),
		notInstalled: localize('excelSetup.notInstalled', "Not installed"),
		uninstall: localize('excelSetup.uninstall', "Uninstall"),
		noExcel: localize('excelSetup.noExcel', "Microsoft Excel is not in the folder Applications: install Excel for Mac first."),
		notMac: localize('excelSetup.notMac', "Excel for Windows loads add-ins in development from a shared folder instead, and install_addin works on macOS only: Set Up Excel is for Excel for Mac."),
		open: localize('excelSetup.open', "Open It in Excel"),
		openSteps: [
			localize('excelSetup.open.quit', "Quit Excel, if it is open, and open it again: Excel reads its add-ins when it starts."),
			localize('excelSetup.open.workbook', "Open a workbook, a new blank one or your own."),
			localize('excelSetup.open.addins', "On the Home tab, choose Add-ins, then Pollis in Excel."),
			localize('excelSetup.open.pane', "The pane Pollis in Excel opens beside the sheet, and a Julia tab is added to the ribbon. The pane says whether the server answers, lists the worksheet functions, and shows the errors of the last formulas, which Excel for Mac does not show."),
		],
		openRestart: localize('excelSetup.openRestart', "Excel learns the worksheet functions when it starts: quit and reopen it after registering a new function, or after updating PollisExcel."),
		tryIt: localize('excelSetup.tryIt', "Try It"),
		separator: localize('excelSetup.separator', "Separator of arguments"),
		separatorHint: localize('excelSetup.separatorHint', "Excel separates the arguments of a function with a semicolon where the decimal separator is a comma, as in Portuguese, French or German, and with a comma otherwise: choose the one your Excel uses. A formula with the other one is taken as text."),
		formula: localize('excelSetup.formula', "Formula"),
		gives: localize('excelSetup.gives', "What It Gives"),
		copy: localize('excelSetup.copy', "Copy"),
		copied: localize('excelSetup.copied', "Copied"),
		cellsHint: localize('excelSetup.cellsHint', "Type numbers in A1:B2 and A3:A4 first: the formulas read them."),
		register: localize('excelSetup.register', "Register a Function of Your Own"),
		registerHint: localize('excelSetup.registerHint', "{0} makes a Julia function a worksheet function, named in capitals after it, with its description and argument names shown as help in the formula bar. Put such definitions in the startup file to have them in every session.", '<code>@excel</code>'),
		code: localize('excelSetup.code', "Julia Code"),
		run: localize('excelSetup.run', "Run"),
		sent: localize('excelSetup.sent', "Sent to the Julia REPL: the results show there."),
	};
	const codeBlock = (box: CodeBox, buttons: string) => `
		<h3 class="part">${text.code}</h3>
		<pre class="excel-code" id="${box}"></pre>
		<div class="settings"><span class="bar">${buttons}</span></div>
		<div class="small status" id="${box}Status"></div>`;
	const runButton = (box: CodeBox, current: boolean) => `<button class="action${current ? ' current' : ''}" id="${box}Run">${text.run}</button>`;
	const formulaRows = FORMULAS.map((f, i) => `<tr><td><code class="formula" data-formula="${f.formula.replace(/"/g, '&quot;')}" id="formula${i}"></code></td><td>${f.gives}</td><td><button class="action copy" data-index="${i}">${text.copy}</button></td></tr>`).join('');
	return buildWebviewHtml({
		title: localize('excelSetup.title', "Set Up Excel"),
		introHtml: text.intro,
		omitPoweredBy: !EXCELSETUP_METADATA.excelSetup.packages.length,
		extraCss: `
		${compareCss}
		.missing { color: var(--vscode-errorForeground); }
		.excel-code { margin: 6px 0 0; padding: 10px 12px; background: var(--vscode-textCodeBlock-background); border-radius: 3px; font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size); white-space: pre; overflow-x: auto; tab-size: 4; max-width: 900px; }
		.choices label { margin-right: 16px; }
		.open-steps { margin: 4px 0 8px; padding-left: 20px; max-width: 900px; }
		.open-steps li { margin: 3px 0; }
		.formulas { border-collapse: collapse; margin: 8px 0; max-width: 900px; }
		.formulas th, .formulas td { text-align: left; padding: 4px 10px 4px 0; vertical-align: top; border-bottom: 1px solid var(--vscode-panel-border); }
		.formulas code.formula { font-family: var(--vscode-editor-font-family); white-space: pre-wrap; word-break: break-all; }
		.step-state { margin-left: 8px; }
		.step-state.ok { color: var(--vscode-testing-iconPassed, #388a34); }
`,
		steps: [
			{
				id: 'step-install',
				title: text.install,
				bodyHtml: `
		<p class="hint">${text.installHint}</p>
		${codeBlock('installCode', runButton('installCode', true))}
`,
			},
			{
				id: 'step-serve',
				title: text.serve,
				headHtml: '<span class="small step-state" id="serverState"></span>',
				bodyHtml: `
		<p class="hint">${text.serveHint}</p>
		<div class="row"><span class="small">${text.startupFile}</span> <span class="yellow" id="startupFile"></span></div>
		<p class="hint" id="startupHint"></p>
		<div class="settings"><span class="bar"><button class="action" id="openStartup">${text.openStartup}</button></span></div>
		${codeBlock('serveCode', `${runButton('serveCode', true)}<button class="action" id="stop">${text.stop}</button>`)}
		<p class="hint" id="functionsHint"></p>
		<p class="hint">${text.otherServer}</p>
`,
			},
			{
				id: 'step-addin',
				title: text.addin,
				headHtml: '<span class="small step-state" id="addinState"></span>',
				bodyHtml: `
		<p class="hint">${text.addinHint}</p>
		<p class="hint missing" id="addinWarning" hidden></p>
		${codeBlock('addinCode', `${runButton('addinCode', true)}<button class="action" id="uninstall">${text.uninstall}</button>`)}
`,
			},
			{
				id: 'step-open',
				title: text.open,
				bodyHtml: `
		<ol class="open-steps hint">${text.openSteps.map(step => `<li>${step}</li>`).join('')}</ol>
		<p class="hint">${text.openRestart}</p>
`,
			},
			{
				id: 'step-try',
				title: text.tryIt,
				bodyHtml: `
		<p class="hint">${text.separatorHint}</p>
		<div class="row choices"><span class="small">${text.separator}</span>
			<label><input type="radio" name="separator" value=";"> ;</label>
			<label><input type="radio" name="separator" value=","> ,</label>
		</div>
		<p class="hint">${text.cellsHint}</p>
		<table class="formulas"><thead><tr><th>${text.formula}</th><th>${text.gives}</th><th></th></tr></thead><tbody>${formulaRows}</tbody></table>
		<h3 class="part">${text.register}</h3>
		<p class="hint">${text.registerHint}</p>
		${codeBlock('registerCode', runButton('registerCode', false))}
`,
			},
		],
		pageScriptJs: `
	${colorizeBracketsJs}
	${lineNumbersJs}
	const TEXT = ${JSON.stringify(text)};
	const BOXES = ${JSON.stringify(CODE_BOXES)};
	const format = (template, ...values) => template.replace(/\\{(\\d+)\\}/g, (match, i) => values[Number(i)]);

	// The separator Excel most likely uses: a semicolon where numbers are written with a decimal comma
	const decimalComma = new Intl.NumberFormat().format(1.5).includes(',');
	for (const radio of document.querySelectorAll('input[name=separator]')) {
		radio.checked = radio.value === (decimalComma ? ';' : ',');
		radio.addEventListener('change', showFormulas);
	}
	function separator() {
		const checked = document.querySelector('input[name=separator]:checked');
		return checked ? checked.value : ';';
	}
	function formulaText(cell) {
		return cell.dataset.formula.split('{sep}').join(separator());
	}
	function showFormulas() {
		for (const cell of document.querySelectorAll('code.formula')) {
			cell.textContent = formulaText(cell);
		}
	}
	showFormulas();
	for (const button of document.querySelectorAll('button.copy')) {
		button.addEventListener('click', () => {
			vscode.postMessage({ command: 'copy', text: formulaText(document.getElementById('formula' + button.dataset.index)) });
			button.textContent = TEXT.copied;
			setTimeout(() => { button.textContent = TEXT.copy; }, 1500);
		});
	}

	for (const box of BOXES) {
		document.getElementById(box + 'Run').addEventListener('click', () => vscode.postMessage({ command: 'run', box }));
	}
	document.getElementById('stop').addEventListener('click', () => vscode.postMessage({ command: 'action', action: 'stop' }));
	document.getElementById('uninstall').addEventListener('click', () => vscode.postMessage({ command: 'action', action: 'uninstall' }));
	document.getElementById('openStartup').addEventListener('click', () => vscode.postMessage({ command: 'openStartup' }));

	function showState(state) {
		const serverState = document.getElementById('serverState');
		serverState.textContent = state.server ? format(TEXT.running, state.server.julia) : TEXT.notRunning;
		serverState.classList.toggle('ok', !!state.server);
		document.getElementById('stop').disabled = !state.server;
		document.getElementById('functionsHint').textContent = !state.server ? ''
			: state.server.functions.length ? format(TEXT.functions, state.server.functions.map(name => 'JL.' + name).join(', ')) : TEXT.noFunctions;
		document.getElementById('startupFile').textContent = state.startupFile;
		document.getElementById('startupHint').textContent = (state.inCabinet ? TEXT.startupCabinet : TEXT.startupHome) + (state.startupExists ? '' : ' ' + TEXT.startupMissing);
		document.getElementById('openStartup').disabled = !state.startupExists;
		const addinState = document.getElementById('addinState');
		addinState.textContent = state.addinInstalled ? TEXT.installed : TEXT.notInstalled;
		addinState.classList.toggle('ok', state.addinInstalled);
		document.getElementById('uninstall').disabled = !state.addinInstalled;
		const warning = document.getElementById('addinWarning');
		warning.textContent = !state.mac ? TEXT.notMac : !state.excelInstalled ? TEXT.noExcel : '';
		warning.hidden = !warning.textContent;
		document.getElementById('addinCodeRun').disabled = !state.mac;
	}

	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command === 'state') {
			showState(message.state);
		} else if (message.command === 'colorizedCode') {
			document.getElementById('mtk-theme').textContent = message.css;
			const box = document.getElementById(message.box);
			box.innerHTML = message.html;
			colorizeBrackets(box, '#');
			numberCodeLines(box);
		} else if (message.command === 'sent') {
			document.getElementById(message.box + 'Status').textContent = TEXT.sent;
		}
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: EXCEL_SETUP_COMMAND_ID, title: localize2('excelSetup.action', "Set Up Excel..."), category: localize2('excelLab.category', "Pollis in Excel Lab"), f1: true });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openExcelSetupPage(accessor);
	}
});
