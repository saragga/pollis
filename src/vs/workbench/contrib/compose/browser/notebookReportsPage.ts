/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { ILabelService } from '../../../../platform/label/common/label.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { NOTEBOOKREPORT_METADATA } from '../../model/browser/webviews/notebookReport.data.js';
import { NOTEBOOKSLIDES_METADATA } from '../../model/browser/webviews/notebookSlides.data.js';
import { buildWebviewHtml } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, NEW_POLLIS_CABINET_COMMAND_ID } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss } from './compareShared.js';
import { chooseNotebook, CITATION_STYLES, CITATIONS_KEY, editorFile, EXPORT_NOTEBOOK_LATEX_COMMAND_ID, IReportKind, IReportPlan, MAKE_NOTEBOOK_SLIDES_COMMAND_ID, notebookFile, REPORT, reportPlan, showPdf, SLIDES, STYLE_KEY, STYLES, writeReport } from './reports.js';

// Compose > Reports > Export Notebook as LaTeX and Make Slides from a Notebook, two pages in the Minimal style of the
// scaffold, from this one file: the notebook (the one in the editor when the page opens, or one chosen), where the
// document goes (reports/NAME of the Pollis Cabinet), the style of PollisTeX and the citation style, and the button
// that writes it in the Julia REPL with writeReport (reports.ts). The notebook's toolbar (Export > LaTeX Report and
// Beamer Slides) and Report Workflows open them too, by the same commands. Jupyter notebooks (.ipynb) only.

/** The two pages: a report, or slides. */
type NotebookReportsKind = 'report' | 'slides';

/** Where a page is in its work, as its status line says. */
type ReportStatus = 'idle' | 'running' | 'done' | 'timeout' | 'noRepl' | 'needNotebook' | 'needCabinet';

/** What the page shows, sent in the `state` message. */
interface IReportsState {
	/** The notebook, as a path; empty when none is chosen. */
	readonly notebook: string;
	readonly cabinet: boolean;
	/** reports/NAME, as a path; empty without a notebook or a Pollis Cabinet. */
	readonly folder: string;
	readonly template: boolean;
	readonly written: boolean;
	readonly style: string;
	readonly citations: string;
	readonly status: ReportStatus;
	readonly tex: boolean;
	readonly pdf: boolean;
}

type ReportsMessage =
	| { readonly command: 'ready' | 'choose' | 'run' | 'newCabinet' }
	| { readonly command: 'style' | 'citations'; readonly value: string }
	| { readonly command: 'open'; readonly file: 'notebook' | 'tex' | 'pdf' };

/** An open page, and how to give it the notebook of the editor when it is asked for again. */
interface IOpenReportsPage {
	readonly input: WebviewInput;
	useNotebook(notebook: URI): Promise<void>;
}

const openPages = new Map<NotebookReportsKind, IOpenReportsPage>();

/** The kind of document of each page, its id and its metadata. */
function pageKind(kind: NotebookReportsKind) {
	return kind === 'report'
		? { report: REPORT, id: 'notebookReport', metadata: NOTEBOOKREPORT_METADATA.notebookReport }
		: { report: SLIDES, id: 'notebookSlides', metadata: NOTEBOOKSLIDES_METADATA.notebookSlides };
}

/** The style or citation style remembered, else the first. */
function storedChoice(storageService: IStorageService, key: string, choices: readonly { readonly id: string }[]): string {
	const stored = storageService.get(key, StorageScope.PROFILE);
	return choices.some(choice => choice.id === stored) ? stored! : choices[0].id;
}

/** Opens the page of `kind`, or shows it again, with the notebook of the editor if there is one. */
async function openNotebookReportsPage(accessor: ServicesAccessor, kind: NotebookReportsKind): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const editorService = accessor.get(IEditorService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const fileDialogService = accessor.get(IFileDialogService);
	const contextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);
	const commandService = accessor.get(ICommandService);
	const storageService = accessor.get(IStorageService);
	const labelService = accessor.get(ILabelService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);

	// The notebook in the editor: the page is not open yet, or not active, so the notebook still is
	const inEditor = editorFile(editorService, '.ipynb');
	const open = openPages.get(kind);
	if (open && !open.input.isDisposed()) {
		webviewWorkbenchService.revealWebview(open.input, open.input.group ?? -1, false);
		if (inEditor) {
			await open.useNotebook(inEditor);
		}
		return;
	}

	const { report, id, metadata } = pageKind(kind);
	const title = report === REPORT ? localize('notebookReport.title', "Export Notebook as LaTeX") : localize('notebookSlides.title', "Make Slides from a Notebook");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		`pollis.${id}`,
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml(report, title, metadata.packages.length === 0));

	const disposables = new DisposableStore();
	let disposed = false;
	disposables.add(webviewInput.webview.onDidDispose(() => {
		disposed = true;
		openPages.delete(kind);
		disposables.dispose();
	}));
	// Ask Pollis, Powered by and Learn More, as on every page of the scaffold
	disposables.add(registerScaffoldPageHandlers(webviewInput, id, title, metadata, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));

	let notebook = inEditor ? await notebookFile(fileService, pathService, inEditor) : undefined;
	let workspace: URI | undefined;
	let plan: IReportPlan | undefined;
	let status: ReportStatus = 'idle';

	// The Pollis Cabinet, the plan and the files written are read again each time: the page may stay open a long time
	const send = async () => {
		workspace = await findPollisCabinet(contextService, fileService, configurationService);
		plan = workspace && notebook ? await reportPlan(fileService, pathService, workspace, notebook, report) : undefined;
		const state: IReportsState = {
			notebook: notebook ? labelService.getUriLabel(notebook) : '',
			cabinet: !!workspace,
			folder: plan ? labelService.getUriLabel(plan.folder) : '',
			template: !!plan?.template,
			written: !!plan?.written,
			style: storedChoice(storageService, STYLE_KEY, STYLES),
			citations: storedChoice(storageService, CITATIONS_KEY, CITATION_STYLES),
			status,
			tex: !!plan?.written,
			pdf: plan ? await fileService.exists(plan.pdf) : false,
		};
		if (!disposed) {
			webviewInput.webview.postMessage({ command: 'state', state });
		}
	};
	const refresh = disposables.add(new RunOnceScheduler(() => send(), 300));
	disposables.add(webviewInput.webview.onDidFocus(() => refresh.schedule()));

	const useNotebook = async (picked: URI) => {
		const file = await notebookFile(fileService, pathService, picked);
		if (file) {
			notebook = file;
			status = 'idle';
			await send();
		}
	};
	openPages.set(kind, { input: webviewInput, useNotebook });

	const run = async () => {
		await send();
		if (!notebook) {
			status = 'needNotebook';
		} else if (!workspace || !plan) {
			status = 'needCabinet';
		} else {
			status = 'running';
			const styles = { style: storedChoice(storageService, STYLE_KEY, STYLES), citations: storedChoice(storageService, CITATIONS_KEY, CITATION_STYLES) };
			const sent = await writeReport(editorService, fileService, commandService, workspace, notebook, report, plan, styles, written => {
				status = written ? 'done' : 'timeout';
				send();
			});
			if (!sent) {
				status = 'noRepl';
			}
		}
		await send();
	};

	disposables.add(webviewInput.webview.onMessage(async (e: { message: ReportsMessage }) => {
		const message = e.message;
		switch (message.command) {
			case 'ready':
				await send();
				break;
			case 'choose': {
				const picked = await chooseNotebook(fileDialogService, fileService, pathService);
				if (picked) {
					await useNotebook(picked);
				}
				break;
			}
			case 'style':
			case 'citations': {
				const choices = message.command === 'style' ? STYLES : CITATION_STYLES;
				if (hasKey(message, { value: true }) && choices.some(choice => choice.id === message.value)) {
					storageService.store(message.command === 'style' ? STYLE_KEY : CITATIONS_KEY, message.value, StorageScope.PROFILE, StorageTarget.USER);
				}
				break;
			}
			case 'run':
				await run();
				break;
			case 'newCabinet':
				await commandService.executeCommand(NEW_POLLIS_CABINET_COMMAND_ID);
				await send();
				break;
			case 'open':
				if (message.file === 'notebook' && notebook) {
					await editorService.openEditor({ resource: notebook, options: { pinned: true } });
				} else if (message.file === 'tex' && plan) {
					await editorService.openEditor({ resource: plan.tex, options: { pinned: true } });
				} else if (message.file === 'pdf' && plan) {
					await showPdf(editorService, plan.pdf);
				}
				break;
		}
	}));
}

/** The page: its texts from here, its state from the `state` message. */
function pageHtml(report: IReportKind, title: string, omitPoweredBy: boolean): string {
	const slides = report === SLIDES;
	const tex = `${report.file}.tex`;
	const pdf = `${report.file}.pdf`;
	const text = {
		notebook: localize('notebookReports.notebook', "Notebook"),
		noNotebook: localize('notebookReports.noNotebook', "None chosen: open a Jupyter notebook in the editor, or choose one."),
		choose: localize('notebookReports.choose', "Choose..."),
		writtenTo: localize('notebookReports.writtenTo', "Written To"),
		noFolder: localize('notebookReports.noFolder', "The reports folder of the Pollis Cabinet, in a folder named after the notebook."),
		noCabinet: localize('notebookReports.noCabinet', "No Pollis Cabinet is open: reports and slides are written in the reports folder of one."),
		newCabinet: localize('notebookReports.newCabinet', "Create a Pollis Cabinet..."),
		style: localize('notebookReports.style', "Style"),
		citations: localize('notebookReports.citations', "Citation Style"),
		templateNote: localize('notebookReports.templateNote', "The notebook's workflow has its own LaTeX template, which sets the style and the citation style."),
		writtenNote: localize('notebookReports.writtenNote', "{0} is written already: writing it again refreshes its numbers and keeps its style and your edits. Delete it to choose another style.", tex),
		run: slides ? localize('notebookSlides.run', "Make Slides") : localize('notebookReport.run', "Export"),
		running: localize('notebookReports.running', "Running the notebook in the Julia REPL: what it prints, and the error if a cell fails, show there."),
		done: localize('notebookReports.done', "Written and compiled."),
		timeout: localize('notebookReports.timeout', "No PDF after 30 minutes: the Julia REPL says why."),
		noRepl: localize('notebookReports.noRepl', "The Julia REPL could not be started."),
		needNotebook: localize('notebookReports.needNotebook', "Choose a notebook first."),
		needCabinet: localize('notebookReports.needCabinet', "Open a Pollis Cabinet first, or create one."),
		tex,
		pdf,
		styles: STYLES.map(choice => ({ id: choice.id, label: choice.label, description: choice.description ?? '' })),
		citationStyles: CITATION_STYLES.map(choice => ({ id: choice.id, label: choice.label })),
	};
	const intro = slides
		? localize('notebookSlides.intro', "Runs a Jupyter notebook in the Julia REPL and makes Beamer slides of it, in a style of PollisTeX: a frame for the text under each heading, and one for each printed output and each figure, then compiles them. Making them again refreshes the numbers and keeps your edits.")
		: localize('notebookReport.intro', "Runs a Jupyter notebook in the Julia REPL and writes a LaTeX report of its text, printed outputs and figures, in a style of PollisTeX, then compiles it. Exporting again refreshes the numbers and keeps your edits.");

	return buildWebviewHtml({
		title,
		omitPoweredBy,
		introHtml: intro,
		extraCss: `${compareCss}
		.container { max-width: 1100px; }
		.notebookReports .line { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 8px; align-items: baseline; margin-top: 12px; }
		.notebookReports .label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); }
		.notebookReports .value { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; min-width: 0; }
		/* The notebook and the folder, in the yellow of paths */
		.notebookReports .path { font-family: var(--vscode-editor-font-family); font-size: 12px; color: #e8a33d; overflow-wrap: anywhere; }
		body.vscode-light .notebookReports .path { color: #a8650d; }
		.notebookReports .settings { margin-top: 16px; }
		.notebookReports .note { margin: 12px 0 0 0; }
		.notebookReports .bar { margin-top: 20px; }
		.notebookReports #files { margin-top: 8px; gap: 16px; }`,
		bodyHtml: `<div class="notebookReports">
	<div class="line"><span class="label">${text.notebook}</span><span class="value"><button class="link path" id="notebook" hidden></button><span class="small" id="noNotebook">${text.noNotebook}</span><button class="link" id="choose">${text.choose}</button></span></div>
	<div class="line"><span class="label">${text.writtenTo}</span><span class="value"><span class="path" id="folder"></span><span class="small" id="noFolder">${text.noFolder}</span><span class="small" id="noCabinet" hidden>${text.noCabinet}</span><button class="link" id="newCabinet" hidden>${text.newCabinet}</button></span></div>
	<div class="settings">
		<label class="field"><span class="small">${text.style}</span><select id="style"></select></label>
		<label class="field"><span class="small">${text.citations}</span><select id="citations"></select></label>
	</div>
	<p class="small" id="styleDescription"></p>
	<p class="hint note" id="note" hidden></p>
	<div class="bar"><button class="action current" id="run">${text.run}</button><span class="small" id="status"></span></div>
	<div class="row" id="files" hidden><button class="link" id="openTex">${tex}</button><button class="link" id="openPdf">${pdf}</button></div>
</div>`,
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	const byId = id => document.getElementById(id);
	const styleSelect = byId('style');
	const citationsSelect = byId('citations');
	for (const choice of TEXT.styles) { styleSelect.appendChild(new Option(choice.label, choice.id)); }
	for (const choice of TEXT.citationStyles) { citationsSelect.appendChild(new Option(choice.label, choice.id)); }
	const describeStyle = () => { byId('styleDescription').textContent = (TEXT.styles.find(choice => choice.id === styleSelect.value) || {}).description || ''; };
	styleSelect.addEventListener('change', () => { describeStyle(); vscode.postMessage({ command: 'style', value: styleSelect.value }); });
	citationsSelect.addEventListener('change', () => vscode.postMessage({ command: 'citations', value: citationsSelect.value }));
	byId('choose').addEventListener('click', () => vscode.postMessage({ command: 'choose' }));
	byId('notebook').addEventListener('click', () => vscode.postMessage({ command: 'open', file: 'notebook' }));
	byId('newCabinet').addEventListener('click', () => vscode.postMessage({ command: 'newCabinet' }));
	byId('run').addEventListener('click', () => vscode.postMessage({ command: 'run' }));
	byId('openTex').addEventListener('click', () => vscode.postMessage({ command: 'open', file: 'tex' }));
	byId('openPdf').addEventListener('click', () => vscode.postMessage({ command: 'open', file: 'pdf' }));

	function render(state) {
		byId('notebook').hidden = !state.notebook;
		byId('notebook').textContent = state.notebook;
		byId('noNotebook').hidden = !!state.notebook;
		byId('folder').textContent = state.folder;
		byId('noFolder').hidden = !!state.folder || !state.cabinet;
		byId('noCabinet').hidden = state.cabinet;
		byId('newCabinet').hidden = state.cabinet;
		styleSelect.value = state.style;
		citationsSelect.value = state.citations;
		describeStyle();
		const note = state.template ? TEXT.templateNote : state.written ? TEXT.writtenNote : '';
		byId('note').textContent = note;
		byId('note').hidden = !note;
		byId('status').textContent = state.status === 'idle' ? '' : TEXT[state.status];
		byId('openTex').hidden = !state.tex;
		byId('openPdf').hidden = !state.pdf;
		byId('files').hidden = !state.tex && !state.pdf;
	}

	window.addEventListener('message', event => {
		if (event.data && event.data.command === 'state') {
			render(event.data.state);
		}
	});
	vscode.postMessage({ command: 'ready' });`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: EXPORT_NOTEBOOK_LATEX_COMMAND_ID,
			title: localize2('reports.notebookLatex', "Export Notebook as LaTeX"),
			category: localize2('reports.category', "Reports"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openNotebookReportsPage(accessor, 'report');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: MAKE_NOTEBOOK_SLIDES_COMMAND_ID,
			title: localize2('reports.notebookSlides', "Make Slides from a Notebook"),
			category: localize2('reports.category', "Reports"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openNotebookReportsPage(accessor, 'slides');
	}
});
