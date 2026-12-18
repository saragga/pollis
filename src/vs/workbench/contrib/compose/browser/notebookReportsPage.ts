/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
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
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { buildWebviewHtml } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, NEW_POLLIS_CABINET_COMMAND_ID } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { asWebviewUri } from '../../webview/common/webview.js';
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
			contentOptions: { allowScripts: true, localResourceRoots: [FileAccess.asFileUri(STYLE_PICTURES)] },
			extension: undefined,
		},
		`pollis.${id}`,
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml(report, title, metadata.packages.length === 0, stylePictures(report)));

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
		// A Pollis Cabinet created, or a notebook chosen, after the click that asked for it
		if ((status === 'needCabinet' && workspace) || (status === 'needNotebook' && notebook)) {
			status = 'idle';
		}
		const state: IReportsState = {
			notebook: notebook ? labelService.getUriLabel(notebook) : '',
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

/** A card's picture and the larger one its magnifying glass shows, as webview URIs. */
interface IStylePicture {
	readonly card: string;
	readonly large: string;
}

/** The pictures of the cards, by the id of their style or citation style. */
interface IStylePictures {
	readonly styles: Readonly<Record<string, IStylePicture>>;
	readonly citations: Readonly<Record<string, IStylePicture>>;
}

/** The magnifying glass on a card's picture. */
const MAGNIFYING_GLASS = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.75" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 10l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

/** The folder of the cards' pictures, which media/reports/styles/thumbnails.jl writes. */
const STYLE_PICTURES = 'vs/workbench/contrib/compose/browser/media/reports/styles';

/**
 * The pictures of the cards of the page of `report`: for each style, the top of the first page of PollisTeX's example
 * document or the second frame of its example slides; for each citation style, a citation and two references typeset in it.
 */
function stylePictures(report: IReportKind): IStylePictures {
	const file = (name: string) => asWebviewUri(FileAccess.asFileUri(`${STYLE_PICTURES}/${name}.png`)).toString(true);
	const uri = (name: string): IStylePicture => ({ card: file(name), large: file(`${name}-large`) });
	const prefix = report === SLIDES ? 'slides' : 'report';
	return {
		styles: Object.fromEntries(STYLES.map(choice => [choice.id, uri(`${prefix}-${choice.id}`)])),
		citations: Object.fromEntries(CITATION_STYLES.map(choice => [choice.id, uri(`citations-${choice.id}`)])),
	};
}

/** The page: its texts and pictures from here, its state from the `state` message. */
function pageHtml(report: IReportKind, title: string, omitPoweredBy: boolean, pictures: IStylePictures): string {
	const slides = report === SLIDES;
	const tex = `${report.file}.tex`;
	const pdf = `${report.file}.pdf`;
	const text = {
		noNotebook: localize('notebookReports.noNotebook', "None chosen: open a Jupyter notebook in the editor, or choose one."),
		// Shown once Export or Make Slides is clicked, in the yellow of paths, with the folder in place of {0}
		where: slides
			? localize('notebookSlides.where', "The slides are written to {0}, a folder named after the notebook in the reports folder of the Pollis Cabinet.")
			: localize('notebookReport.where', "The report is written to {0}, a folder named after the notebook in the reports folder of the Pollis Cabinet."),
		templateNote: localize('notebookReports.templateNote', "The notebook's workflow has its own LaTeX template, which sets the style and the citation style: the choices below are kept for other notebooks."),
		writtenNote: localize('notebookReports.writtenNote', "{0} is written already: writing it again refreshes its numbers and keeps its style and your edits, so the choices below are kept for other notebooks. Delete it to write it in another style.", tex),
		running: localize('notebookReports.running', "Running the notebook in the Julia REPL: what it prints, and the error if a cell fails, show there."),
		done: localize('notebookReports.done', "Written and compiled."),
		timeout: localize('notebookReports.timeout', "No PDF after 30 minutes: the Julia REPL says why."),
		noRepl: localize('notebookReports.noRepl', "The Julia REPL could not be started."),
		needNotebook: localize('notebookReports.needNotebook', "Choose a notebook first."),
		needCabinet: localize('notebookReports.needCabinet', "No Pollis Cabinet is open: reports and slides are written in the reports folder of one. Open one, or create one."),
	};
	const styles = STYLES.map(choice => ({ id: choice.id, label: choice.label, description: choice.description ?? '', picture: pictures.styles[choice.id] }));
	const citations = CITATION_STYLES.map(choice => ({ id: choice.id, label: choice.label, description: '', picture: pictures.citations[choice.id] }));
	const intro = slides
		? localize('notebookSlides.intro', "Runs a Jupyter notebook in the Julia REPL and makes Beamer slides of it, in a style of PollisTeX: a frame for the text under each heading, and one for each printed output and each figure, then compiles them. Making them again refreshes the numbers and keeps your edits.")
		: localize('notebookReport.intro', "Runs a Jupyter notebook in the Julia REPL and writes a LaTeX report of its text, printed outputs and figures, in a style of PollisTeX, then compiles it. Exporting again refreshes the numbers and keeps your edits.");
	const styleHint = slides
		? localize('notebookSlides.styleHint', "A frame of PollisTeX's example slides in each style.")
		: localize('notebookReport.styleHint', "The top of the first page of PollisTeX's example document in each style.");
	const citationsHint = localize('notebookReports.citationsHint', "The same citation and references in each style.");
	// A group of cards, one to choose, each a picture with its name and description under it, and on the picture a
	// magnifying glass that shows it larger
	const magnify = localize('notebookReports.magnify', "Magnify");
	const cardsHtml = (id: string, label: string, choices: readonly { id: string; label: string; description: string; picture: IStylePicture }[]) =>
		`<div class="cards" id="${id}" role="radiogroup" aria-label="${htmlEsc(label)}">${choices.map(choice =>
			`<div class="card-wrap"><button class="card" role="radio" aria-checked="false" data-id="${htmlEsc(choice.id)}"><span class="picture"><img src="${htmlEsc(choice.picture.card)}" alt=""></span><span class="card-name">${htmlEsc(choice.label)}</span>${choice.description ? `<span class="small">${htmlEsc(choice.description)}</span>` : ''}</button>`
			+ `<button class="magnify" title="${htmlEsc(magnify)}" aria-label="${htmlEsc(`${magnify}: ${choice.label}`)}" data-large="${htmlEsc(choice.picture.large)}" data-name="${htmlEsc(choice.label)}">${MAGNIFYING_GLASS}</button></div>`).join('')}</div>`;
	const line = (label: string, valueHtml: string, extraClass = '') => `<div class="line${extraClass}"><span class="label">${htmlEsc(label)}</span><div class="value">${valueHtml}</div></div>`;

	return buildWebviewHtml({
		title,
		omitPoweredBy,
		introHtml: intro,
		extraCss: `${compareCss}
		.container { max-width: 1100px; }
		.notebookReports .line { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 12px; align-items: baseline; margin-top: 18px; }
		.notebookReports .line.cards-line { align-items: start; margin-top: 24px; }
		.notebookReports .line.cards-line .label { padding-top: 2px; }
		.notebookReports .label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); }
		.notebookReports .value { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: baseline; min-width: 0; }
		.notebookReports .line.cards-line .value { display: block; }
		.notebookReports .value .hint { margin: 0 0 10px 0; flex-basis: 100%; }
		/* The notebook, in the yellow of paths */
		.notebookReports .path { font-family: var(--vscode-editor-font-family); font-size: 12px; color: #e8a33d; overflow-wrap: anywhere; }
		body.vscode-light .notebookReports .path { color: #a8650d; }
		.notebookReports button.path { background: none; border: none; padding: 0; cursor: pointer; text-align: left; }
		.notebookReports button.path:hover { text-decoration: underline; }
		/* The note that the choices do not apply to this notebook, and the cards dimmed under it */
		.notebookReports .note { margin: 14px 0 0 142px; padding: 6px 10px; border-left: 3px solid var(--vscode-editorWarning-foreground, var(--vscode-charts-orange)); background: var(--vscode-textBlockQuote-background); max-width: 760px; }
		.notebookReports.set-elsewhere .cards { opacity: 0.55; }
		/* The cards: a picture of the page as PollisTeX typesets it, on white as on paper, its name and description under it */
		.notebookReports .cards { display: grid; grid-template-columns: repeat(4, minmax(0, 210px)); gap: 14px; }
		.notebookReports .card { display: flex; flex-direction: column; gap: 4px; align-items: stretch; text-align: left; padding: 6px; font: inherit; color: inherit; background: none; border: 1px solid transparent; border-radius: 6px; cursor: pointer; }
		.notebookReports .card:hover { border-color: var(--vscode-widget-border, var(--vscode-panel-border)); }
		.notebookReports .card:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
		.notebookReports .card[aria-checked="true"] { border: 1px solid var(--vscode-focusBorder); background: var(--vscode-list-inactiveSelectionBackground); }
		.notebookReports .card .picture { display: block; background: #fff; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 2px; overflow: hidden; }
		/* The citations, of different lengths, each at the top of a frame of the same size, so that their names line up */
		.notebookReports #citations .picture { aspect-ratio: 3 / 2; }
		.notebookReports .card img { display: block; width: 100%; height: auto; }
		.notebookReports .card-name { font-weight: 600; margin-top: 4px; }
		/* The magnifying glass, at the top right of the picture */
		.notebookReports .card-wrap { position: relative; min-width: 0; }
		.notebookReports .card-wrap .card { width: 100%; }
		.notebookReports .magnify { position: absolute; top: 12px; right: 12px; display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; color: #333; background: rgba(255, 255, 255, 0.9); border: 1px solid rgba(0, 0, 0, 0.2); border-radius: 50%; cursor: zoom-in; opacity: 0.75; }
		.notebookReports .card-wrap:hover .magnify, .notebookReports .magnify:focus-visible { opacity: 1; }
		.notebookReports .magnify:hover { background: #fff; border-color: rgba(0, 0, 0, 0.45); }
		.notebookReports .magnify:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
		/* The larger picture, over the page */
		.magnified { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px; overflow: auto; background: rgba(0, 0, 0, 0.72); cursor: zoom-out; }
		.magnified[hidden] { display: none; }
		.magnified .magnified-bar { display: flex; align-items: center; gap: 12px; width: 100%; max-width: 630px; color: #fff; }
		.magnified .magnified-name { flex: 1; font-weight: 600; }
		.magnified .magnified-close { padding: 2px 8px; font: inherit; font-size: 16px; line-height: 1; color: #fff; background: none; border: 1px solid rgba(255, 255, 255, 0.5); border-radius: 3px; cursor: pointer; }
		.magnified .magnified-close:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }
		.magnified img { display: block; width: 630px; max-width: 100%; height: auto; background: #fff; box-shadow: 0 4px 24px rgba(0, 0, 0, 0.5); cursor: default; }
		/* Choose..., in the blue of the panels' buttons */
		.notebookReports button.action.choose { color: var(--vscode-button-foreground); background: var(--vscode-button-background); opacity: 1; }
		.notebookReports button.action.choose:hover { background: var(--vscode-button-hoverBackground); }
		.notebookReports .bar { margin-top: 24px; }
		.notebookReports .where { margin: 10px 0 0 0; font-size: 12px; line-height: 1.4; color: #e8a33d; overflow-wrap: anywhere; }
		body.vscode-light .notebookReports .where { color: #a8650d; }
		.notebookReports #cabinetRow, .notebookReports #files { margin-top: 8px; gap: 16px; }
		/* Next Steps below, as far as Learn More is below Next Steps */
		.notebookReports { padding-bottom: 20px; }`,
		bodyHtml: `<div class="notebookReports" id="page">
	${line(localize('notebookReports.notebook', "Notebook"), `<button class="path" id="notebook" hidden></button><span class="small" id="noNotebook">${text.noNotebook}</span><button class="action choose" id="choose">${localize('notebookReports.choose', "Choose...")}</button>`)}
	<p class="small note" id="note" hidden></p>
	${line(localize('notebookReports.style', "Style"), `<p class="hint small">${styleHint}</p>${cardsHtml('styles', localize('notebookReports.style', "Style"), styles)}`, ' cards-line')}
	${line(localize('notebookReports.citations', "Citation Style"), `<p class="hint small">${citationsHint}</p>${cardsHtml('citations', localize('notebookReports.citations', "Citation Style"), citations)}`, ' cards-line')}
	<div class="bar"><button class="action current" id="run">${slides ? localize('notebookSlides.run', "Make Slides") : localize('notebookReport.run', "Export")}</button><span class="small" id="status"></span></div>
	<p class="where" id="where" hidden></p>
	<div class="row" id="cabinetRow" hidden><button class="action" id="newCabinet">${localize('notebookReports.newCabinet', "Create a Pollis Cabinet...")}</button></div>
	<div class="row" id="files" hidden><button class="link" id="openTex">${tex}</button><button class="link" id="openPdf">${pdf}</button></div>
</div>
<div class="magnified" id="magnified" role="dialog" aria-modal="true" aria-labelledby="magnifiedName" hidden>
	<div class="magnified-bar"><span class="magnified-name" id="magnifiedName"></span><button class="magnified-close" id="magnifiedClose" title="${htmlEsc(localize('notebookReports.close', "Close"))}" aria-label="${htmlEsc(localize('notebookReports.close', "Close"))}">&times;</button></div>
	<img id="magnifiedPicture" alt="">
</div>`,
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	const byId = id => document.getElementById(id);
	// A click on a card chooses it: the page shows it chosen at once, and Pollis remembers it
	const choose = (group, command, id) => {
		for (const card of byId(group).querySelectorAll('.card')) {
			card.setAttribute('aria-checked', String(card.dataset.id === id));
		}
		if (command) {
			vscode.postMessage({ command, value: id });
		}
	};
	// The magnifying glass shows the card's picture larger, over the page, until a click or Escape closes it
	let magnifiedFrom;
	const magnify = button => {
		magnifiedFrom = button;
		byId('magnifiedName').textContent = button.dataset.name;
		byId('magnifiedPicture').src = button.dataset.large;
		byId('magnified').hidden = false;
		byId('magnifiedClose').focus();
	};
	const closeMagnified = () => {
		if (!byId('magnified').hidden) {
			byId('magnified').hidden = true;
			magnifiedFrom?.focus();
		}
	};
	byId('magnified').addEventListener('click', event => {
		if (event.target !== byId('magnifiedPicture')) {
			closeMagnified();
		}
	});
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			closeMagnified();
		}
	});
	for (const [group, command] of [['styles', 'style'], ['citations', 'citations']]) {
		byId(group).addEventListener('click', event => {
			const glass = event.target.closest('.magnify');
			if (glass) {
				magnify(glass);
				return;
			}
			const card = event.target.closest('.card');
			if (card) {
				choose(group, command, card.dataset.id);
			}
		});
	}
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
		choose('styles', undefined, state.style);
		choose('citations', undefined, state.citations);
		const note = state.template ? TEXT.templateNote : state.written ? TEXT.writtenNote : '';
		byId('note').textContent = note;
		byId('note').hidden = !note;
		byId('page').classList.toggle('set-elsewhere', !!note);
		byId('status').textContent = state.status === 'idle' ? '' : TEXT[state.status];
		// Where the document goes, once Export or Make Slides is clicked
		const where = state.status !== 'idle' && state.folder ? TEXT.where.replace('{0}', state.folder) : '';
		byId('where').textContent = where;
		byId('where').hidden = !where;
		byId('cabinetRow').hidden = state.status !== 'needCabinet';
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
