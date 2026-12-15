/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { TokenizationRegistry } from '../../../../editor/common/languages.js';
import { ILanguageService } from '../../../../editor/common/languages/language.js';
import { generateTokensCSSForColorMap } from '../../../../editor/common/languages/supports/tokenization.js';
import { tokenizeToString } from '../../../../editor/common/languages/textToHtmlTokenizer.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { sendToJuliaRepl } from '../../model/browser/handlers/model.handler.js';
import { createOwnJuliaEnvironment } from '../../model/browser/handlers/juliaEnvironments.js';
import { folderUri } from '../../model/browser/handlers/scaffold.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { PIVOTTABLES_METADATA } from '../../model/browser/webviews/pivotTables.data.js';
import { buildWebviewHtml, colorizeBracketsJs, lineNumbersJs } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss } from '../../compose/browser/compareShared.js';

// Explore > Descriptive and Online Statistics > Interactive Pivot Tables, in the Minimal style of the scaffold: a short
// form, Dataset (four tables of PollisDatasets), Rows, Columns, Value, Aggregator, Renderer and Folder, which sets
// where a pivot table starts, and the Julia code it makes: PiTables.jl writes the pivot table as a standalone HTML
// page, which PivotTable.js makes interactive and ECharts draws charts in, and Pollis.browse opens it in Pollis'
// browser. Choosing a dataset sets the inputs to its example.

export const PIVOT_TABLES_COMMAND_ID = 'pollis.explore.pivotTables';

type Dataset = 'titanic' | 'penguins' | 'grunfeld' | 'produc';
const DATASETS: readonly Dataset[] = ['titanic', 'penguins', 'grunfeld', 'produc'];

/** A dataset of PollisDatasets, its columns in file order, those the page leaves out of its lists, and its example. */
interface IPivotExample {
	readonly columns: readonly string[];
	readonly hidden: readonly string[];
	/** What a row of the table is, for the comment of the code. */
	readonly row: string;
	/** The line under the title of the page: where the data come from. */
	readonly source: string;
	readonly rows: string;
	readonly cols: string;
	readonly value: string;
	readonly aggregator: string;
	readonly renderer: string;
}

const EXAMPLES: Record<Dataset, IPivotExample> = {
	titanic: {
		columns: ['pclass', 'survived', 'name', 'sex', 'age', 'sibsp', 'parch', 'ticket', 'fare', 'cabin', 'embarked', 'boat', 'body', 'home_dest'],
		hidden: ['name', 'ticket', 'cabin', 'boat', 'body', 'home_dest'],
		row: 'one row per passenger',
		source: 'Data obtained from http://hbiostat.org/data courtesy of the Vanderbilt University Department of Biostatistics',
		rows: 'pclass', cols: 'sex', value: 'survived', aggregator: 'Average', renderer: 'Heatmap',
	},
	penguins: {
		columns: ['species', 'island', 'bill_length_mm', 'bill_depth_mm', 'flipper_length_mm', 'body_mass_g', 'sex', 'year'],
		hidden: [],
		row: 'one row per penguin',
		source: 'Gorman, Williams and Fraser (2014); palmerpenguins, CC0 1.0',
		rows: 'species', cols: 'island', value: 'body_mass_g', aggregator: 'Average', renderer: 'Bar Chart',
	},
	grunfeld: {
		columns: ['firm', 'year', 'invest', 'value', 'capital'],
		hidden: [],
		row: 'one row per firm and year',
		source: 'Grunfeld (1958)',
		rows: 'firm', cols: 'year', value: 'invest', aggregator: 'Sum', renderer: 'Line Chart',
	},
	produc: {
		columns: ['state', 'year', 'region', 'pcap', 'hwy', 'water', 'util', 'pc', 'gsp', 'emp', 'unemp'],
		hidden: [],
		row: 'one row per state and year',
		source: 'Munnell (1990); Baltagi and Pinnoi (1995)',
		rows: 'region', cols: 'year', value: 'gsp', aggregator: 'Sum', renderer: 'Stacked Bar Chart',
	},
};

/** The aggregators of PivotTable.js, with the number of columns each takes: none, one, or two. */
const AGGREGATORS: readonly (readonly [string, number])[] = [
	['Count', 0], ['Count Unique Values', 1], ['List Unique Values', 1], ['Sum', 1], ['Integer Sum', 1], ['Average', 1],
	['Median', 1], ['Sample Variance', 1], ['Sample Standard Deviation', 1], ['Minimum', 1], ['Maximum', 1], ['First', 1],
	['Last', 1], ['Sum over Sum', 2], ['80% Upper Bound', 2], ['80% Lower Bound', 2], ['Sum as Fraction of Total', 1],
	['Sum as Fraction of Rows', 1], ['Sum as Fraction of Columns', 1], ['Count as Fraction of Total', 0],
	['Count as Fraction of Rows', 0], ['Count as Fraction of Columns', 0],
];

/** The renderers: the tables of PivotTable.js and the charts PiTables draws with ECharts. */
const RENDERERS: readonly string[] = [
	'Table', 'Table Barchart', 'Heatmap', 'Row Heatmap', 'Col Heatmap', 'Bar Chart', 'Stacked Bar Chart',
	'Horizontal Bar Chart', 'Horizontal Stacked Bar Chart', 'Line Chart', 'Area Chart', 'Scatter Chart', 'Multiple Pie Chart',
];

/** The inputs, as the page's script sends them. */
interface IPivotInputs {
	readonly dataset: string;
	readonly rows: string;
	readonly cols: string;
	readonly value: string;
	readonly value2: string;
	readonly aggregator: string;
	readonly renderer: string;
	readonly folder: string;
}

type PivotMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'draft'; readonly inputs: IPivotInputs }
	| { readonly command: 'run'; readonly inputs: IPivotInputs }
	| { readonly command: 'chooseFolder'; readonly value: string };

/** The inputs checked: each name a column of the dataset or none, as many values as the aggregator takes, the folder on one line. */
function checked(inputs: IPivotInputs) {
	const dataset: Dataset = (DATASETS as readonly string[]).includes(inputs.dataset) ? inputs.dataset as Dataset : 'titanic';
	const example = EXAMPLES[dataset];
	const column = (name: string) => example.columns.includes(name) ? name : '';
	const aggregator = AGGREGATORS.find(([name]) => name === inputs.aggregator) ?? AGGREGATORS[0];
	const renderer = RENDERERS.includes(inputs.renderer) ? inputs.renderer : 'Table';
	const rows = column(inputs.rows);
	const cols = column(inputs.cols);
	const vals = [column(inputs.value), column(inputs.value2)].slice(0, aggregator[1]);
	const folder = (inputs.folder ?? '').trim();
	const valid = vals.every(Boolean) && !(rows && rows === cols);
	return { dataset, example, rows, cols, vals, aggregator: aggregator[0], renderer, folder, valid, folderValid: !!folder && !/["\r\n]/.test(folder) };
}

/** The Julia code that writes the page of the pivot table and opens it. */
function pivotCode(inputs: IPivotInputs): string {
	const { dataset, example, rows, cols, vals, aggregator, renderer, folder } = checked(inputs);
	const list = (names: readonly string[]) => `[${names.filter(Boolean).map(name => `"${name}"`).join(', ')}]`;
	const hidden = example.hidden.length ? `\n\thidden = ${list(example.hidden)},  # columns left out of the page's lists, kept in its data` : '';
	return `using PiTables, PollisDatasets  # pivot tables in a page of their own; curated example datasets

table = dataset("${dataset}")  # ${example.row}; datasetinfo("${dataset}") describes the columns. Replace it with your own table

# Where the pivot table starts: in the page, the columns are then dragged between the rows, the columns and the list
page = pivot_table(table;
	rows = ${list([rows])}, cols = ${list([cols])}, vals = ${list(vals)},
	aggregator = "${aggregator}", renderer = "${renderer}",${hidden}
	title = "${datasetTitle(dataset)}",
	source = "${example.source}")

# The page holds the data and its scripts: it works offline, in any browser
path = save_html(page, joinpath(raw"${folder}", "${dataset}.html"))
Pollis.browse(path)  # opened in Pollis' browser; run again, the page reloads`;
}

function datasetTitle(dataset: Dataset): string {
	switch (dataset) {
		case 'titanic': return 'Titanic Passengers';
		case 'penguins': return 'Palmer Penguins';
		case 'grunfeld': return 'Grunfeld Investment';
		case 'produc': return 'US States Public Capital';
	}
}

/** The folder of the pages by default: reports/pivot-tables of the open Pollis Cabinet, otherwise ~/.pollis/reports/pivot-tables. */
async function defaultFolder(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService, pathService: IPathService): Promise<URI> {
	const workspace = await findPollisCabinet(contextService, fileService, configurationService);
	return workspace
		? joinPath(await pollisCabinetFolderPath(fileService, workspace, 'reports'), 'pivot-tables')
		: joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', 'reports', 'pivot-tables');
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

async function openPivotTablesPage(accessor: ServicesAccessor): Promise<void> {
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
	const fileDialogService = accessor.get(IFileDialogService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('pivotTables.title', "Interactive Pivot Tables");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.pivotTables',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml());
	const post = (message: object) => webviewInput.webview.postMessage(message);
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'pivotTables', title, PIVOTTABLES_METADATA.pivotTables, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	// The Julia environment its code runs in, chosen on its Julia Environment line
	const juliaEnvironment = createOwnJuliaEnvironment(webviewInput.webview, disposables, 'pivotTables', title, storageService, commandService);

	/** The code shown, coloured as Example Code colours Julia; a newer code drops an older one still being coloured. */
	let shownCode = '';
	let codeVersion = 0;
	const postCode = async (code: string): Promise<void> => {
		shownCode = code;
		const version = ++codeVersion;
		const html = await tokenizeToString(languageService, code, 'julia');
		if (version !== codeVersion) {
			return;
		}
		const colorMap = TokenizationRegistry.getColorMap();
		post({ command: 'colorizedCode', html, css: colorMap ? generateTokensCSSForColorMap(colorMap) : '' });
	};
	disposables.add(themeService.onDidColorThemeChange(() => postCode(shownCode)));

	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: PivotMessage }) => {
		const message = e.message;
		if (message.command === 'ready') {
			const folder = (await defaultFolder(contextService, fileService, configurationService, pathService)).fsPath;
			post({ command: 'state', folder });
		} else if (message.command === 'draft' && hasKey(message, { inputs: true })) {
			const code = pivotCode(message.inputs);
			if (code !== shownCode) {
				postCode(code);
			}
		} else if (message.command === 'run' && hasKey(message, { inputs: true })) {
			const inputs = checked(message.inputs);
			if (!inputs.valid || !inputs.folderValid) {
				return;
			}
			await sendToJuliaRepl(pivotCode(message.inputs), commandService, juliaEnvironment.request());
			post({ command: 'sent' });
		} else if (message.command === 'chooseFolder' && hasKey(message, { value: true })) {
			// Opened at the folder of the field when it exists, otherwise at the home folder
			const home = await pathService.userHome({ preferLocal: true });
			const current = folderUri(message.value, home);
			const picked = await fileDialogService.showOpenDialog({
				title: localize('pivotTables.chooseFolder', "Choose the Folder"),
				canSelectFiles: false,
				canSelectFolders: true,
				canSelectMany: false,
				defaultUri: await fileService.exists(current) ? current : home,
			});
			if (picked?.[0]) {
				post({ command: 'folder', value: picked[0].fsPath });
			}
		}
	}));
}

function pageHtml(): string {
	const text = {
		title: localize('pivotTables.title', "Interactive Pivot Tables"),
		intro: localize('pivotTables.intro', "Interactive Pivot Tables makes a page of a table where its columns are dragged into the rows and the columns of a pivot table, the values of each column filtered from its menu, and the aggregator and the view chosen from menus: tables, heatmaps and charts. The page holds the data and its scripts, so it works offline, in any browser. The inputs below set where it starts."),
		dataset: localize('pivotTables.dataset', "Dataset"),
		datasets: {
			titanic: localize('pivotTables.titanic', "Titanic Passengers"),
			penguins: localize('pivotTables.penguins', "Palmer Penguins"),
			grunfeld: localize('pivotTables.grunfeld', "Grunfeld Investment"),
			produc: localize('pivotTables.produc', "US States Public Capital"),
		},
		rows: localize('pivotTables.rows', "Rows"),
		cols: localize('pivotTables.cols', "Columns"),
		value: localize('pivotTables.value', "Value"),
		value2: localize('pivotTables.value2', "Second Value"),
		aggregator: localize('pivotTables.aggregator', "Aggregator"),
		renderer: localize('pivotTables.renderer', "Renderer"),
		none: localize('pivotTables.none', "(None)"),
		folder: localize('pivotTables.folder', "Folder"),
		folderTooltip: localize('pivotTables.folderTooltip', "reports/pivot-tables of the open Pollis Cabinet, otherwise in Pollis's own folder"),
		choose: localize('pivotTables.choose', "Choose..."),
		hint: localize('pivotTables.hint', "{0} writes the page with PivotTable.js, which aggregates in the browser, and ECharts, which draws the charts; {1} opens it in Pollis' browser.", '<span class="yellow">PiTables.jl</span>', '<code>Pollis.browse</code>'),
		code: localize('pivotTables.code', "Julia Code"),
		run: localize('pivotTables.run', "Run"),
		sent: localize('pivotTables.sent', "Sent to the Julia REPL: the page opens in Pollis' browser."),
		needValue: localize('pivotTables.needValue', "The aggregator {0} takes {1} column(s): choose them in Value and Second Value."),
		sameColumn: localize('pivotTables.sameColumn', "Rows and Columns must be different columns."),
		needFolder: localize('pivotTables.needFolder', "The folder must be a path on one line, with no quotation mark."),
	};
	const examples = Object.fromEntries(DATASETS.map(dataset => [dataset, { columns: EXAMPLES[dataset].columns.filter(column => !EXAMPLES[dataset].hidden.includes(column)), rows: EXAMPLES[dataset].rows, cols: EXAMPLES[dataset].cols, value: EXAMPLES[dataset].value, aggregator: EXAMPLES[dataset].aggregator, renderer: EXAMPLES[dataset].renderer }]));
	const field = (id: string, label: string) => `<span class="field" id="${id}Field"><span class="small">${label}</span> <select id="${id}"></select></span>`;
	return buildWebviewHtml({
		title: text.title,
		introHtml: text.intro,
		omitPoweredBy: !PIVOTTABLES_METADATA.pivotTables.packages.length,
		extraCss: `
		${compareCss}
		.pivotTablesPage .missing { color: var(--vscode-errorForeground); }
		.pivotTablesPage .yellow, .pivotTablesPage code { color: #e8a33d; }
		body.vscode-light .pivotTablesPage .yellow, body.vscode-light .pivotTablesPage code { color: #a8650d; }
		.pivotTablesPage .field { display: inline-flex; align-items: center; gap: 6px; margin: 0 18px 8px 0; }
		.pivotTablesPage select, .pivotTablesPage input[type=text] { font: inherit; font-size: 12px; padding: 3px 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); border-radius: 2px; }
		.pivotTablesPage select { color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); }
		.pivotTablesPage #folder { width: 32em; }
		.pivotTablesPage .pivot-code { margin: 6px 0 0; padding: 10px 12px; background: var(--vscode-textCodeBlock-background); border-radius: 3px; font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size); white-space: pre; overflow-x: auto; tab-size: 4; max-width: 980px; }
`,
		bodyHtml: `
		<div class="pivotTablesPage">
		<div class="row">${field('dataset', text.dataset)}</div>
		<div class="row">${field('rows', text.rows)}${field('cols', text.cols)}</div>
		<div class="row">${field('aggregator', text.aggregator)}${field('value', text.value)}${field('value2', text.value2)}</div>
		<div class="row">${field('renderer', text.renderer)}</div>
		<div class="row"><span class="small" title="${text.folderTooltip}">${text.folder}</span> <input type="text" id="folder" spellcheck="false"> <button class="action" id="chooseFolder">${text.choose}</button></div>
		<p class="hint">${text.hint}</p>
		<h3 class="part">${text.code}</h3>
		<pre class="pivot-code" id="pivotCode"></pre>
		<div class="settings"><span class="bar"><button class="action current" id="run">${text.run}</button></span></div>
		<div class="small status" id="status"></div>
		</div>
`,
		pageScriptJs: `
	${colorizeBracketsJs}
	${lineNumbersJs}
	const TEXT = ${JSON.stringify(text)};
	const EXAMPLES = ${JSON.stringify(examples)};
	const AGGREGATORS = ${JSON.stringify(AGGREGATORS)};
	const RENDERERS = ${JSON.stringify(RENDERERS)};
	const select = id => document.getElementById(id);
	const folderInput = document.getElementById('folder');
	const status = document.getElementById('status');

	function fill(element, values, labels, withNone) {
		element.textContent = '';
		if (withNone) {
			const option = document.createElement('option');
			option.value = '';
			option.textContent = TEXT.none;
			element.appendChild(option);
		}
		for (const value of values) {
			const option = document.createElement('option');
			option.value = value;
			option.textContent = labels ? labels[value] : value;
			element.appendChild(option);
		}
	}
	function inputs() {
		return { dataset: select('dataset').value, rows: select('rows').value, cols: select('cols').value, value: select('value').value, value2: select('value2').value, aggregator: select('aggregator').value, renderer: select('renderer').value, folder: folderInput.value.trim() || folderInput.placeholder };
	}
	// The columns of the dataset in Rows, Columns and the values, set to its example
	function setDataset(dataset) {
		const example = EXAMPLES[dataset];
		for (const id of ['rows', 'cols', 'value', 'value2']) {
			fill(select(id), example.columns, null, true);
		}
		select('rows').value = example.rows;
		select('cols').value = example.cols;
		select('value').value = example.value;
		select('value2').value = '';
		select('aggregator').value = example.aggregator;
		select('renderer').value = example.renderer;
	}
	function render() {
		const v = inputs();
		const takes = (AGGREGATORS.find(([name]) => name === v.aggregator) || ['', 0])[1];
		select('valueField').hidden = takes < 1;
		select('value2Field').hidden = takes < 2;
		const values = [v.value, v.value2].slice(0, takes);
		let problem = '';
		if (!values.every(Boolean)) {
			problem = TEXT.needValue.replace('{0}', v.aggregator).replace('{1}', String(takes));
		} else if (v.rows && v.rows === v.cols) {
			problem = TEXT.sameColumn;
		} else if (!v.folder || /["\\r\\n]/.test(v.folder)) {
			problem = TEXT.needFolder;
		}
		status.textContent = problem;
		status.classList.toggle('missing', !!problem);
		return !problem;
	}
	function sendDraft() {
		render();
		vscode.postMessage({ command: 'draft', inputs: inputs() });
	}

	fill(select('dataset'), Object.keys(EXAMPLES), TEXT.datasets, false);
	fill(select('aggregator'), AGGREGATORS.map(([name]) => name), null, false);
	fill(select('renderer'), RENDERERS, null, false);
	setDataset('titanic');
	select('dataset').addEventListener('change', () => {
		setDataset(select('dataset').value);
		sendDraft();
	});
	for (const id of ['rows', 'cols', 'value', 'value2', 'aggregator', 'renderer']) {
		select(id).addEventListener('change', sendDraft);
	}
	folderInput.addEventListener('input', sendDraft);
	document.getElementById('chooseFolder').addEventListener('click', () => vscode.postMessage({ command: 'chooseFolder', value: inputs().folder }));
	// A click that cannot run says why, in the line under the button
	document.getElementById('run').addEventListener('click', () => {
		if (render()) {
			vscode.postMessage({ command: 'run', inputs: inputs() });
		}
	});

	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command === 'state') {
			folderInput.value = '';
			folderInput.placeholder = message.folder;
			sendDraft();
		} else if (message.command === 'colorizedCode') {
			document.getElementById('mtk-theme').textContent = message.css;
			const box = document.getElementById('pivotCode');
			box.innerHTML = message.html;
			colorizeBrackets(box, '#');
			numberCodeLines(box);
		} else if (message.command === 'folder') {
			folderInput.value = message.value;
			sendDraft();
		} else if (message.command === 'sent') {
			status.textContent = TEXT.sent;
			status.classList.remove('missing');
		}
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: PIVOT_TABLES_COMMAND_ID, title: localize2('pivotTables.action', "Interactive Pivot Tables"), category: localize2('pivotTables.category', "Explore"), f1: true });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openPivotTablesPage(accessor);
	}
});
