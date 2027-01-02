/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { CancellationTokenSource } from '../../../../base/common/cancellation.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { basename, basenameOrAuthority, dirname, extname, isEqual, joinPath } from '../../../../base/common/resources.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { URI } from '../../../../base/common/uri.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, MenuRegistry, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ConfigurationScope, Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { FileChangeType, IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { IQuickInputService, IQuickPickItem, IQuickPickSeparator } from '../../../../platform/quickinput/common/quickInput.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { registerIcon } from '../../../../platform/theme/common/iconRegistry.js';
import { registerThemingParticipant } from '../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { ResourceContextKey } from '../../../common/contextkeys.js';
import { IEditorService, SIDE_GROUP } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { ITextFileService } from '../../../services/textfile/common/textfiles.js';
import { debugIconStartForeground } from '../../debug/browser/debugColors.js';
import { CUSTOM_COPY_KINDS, resolveCustomCopy } from '../../model/browser/common/customCopyFileSystem.js';
import { sendToJuliaRepl } from '../../model/browser/handlers/model.handler.js';
import { ITimeArrowDeck, MAKE_PANEL_SLIDES_COMMAND_ID } from '../../model/browser/handlers/timeArrowSlides.js';
import { findPollisCabinet, NEW_POLLIS_CABINET_COMMAND_ID, pollisCabinetFolder, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { IAskPollisService } from '../common/askPollis.js';
import { askModels } from './askPollisPage.js';
import { EXPORT_COLAB_NOTEBOOK_COMMAND_ID } from './notebookPanels.js';
import { skillFile, startAgent } from './pollisAgents.js';
import { shortenDeck } from './slidesShorten.js';

// Compose > Reports: a notebook (a workflow, a notebook tutorial or the user's own) as a LaTeX report or
// as slides, in reports/NAME of the open Pollis Cabinet, written by Pollis in its Julia REPL with
// no coding agent (media/reports/reports.jl). The pages Export Notebook as LaTeX and Make Slides from a Notebook
// (notebookReportsPage.ts) choose the notebook and the styles, and call writeReport. It runs the notebook, saves each cell's printed output and
// figure, and writes a draft .tex of the markdown cells with them, in the style and citation style of
// PollisTeX the user chooses (\documentclass{pollis}, or {pollisslides} for slides); when the workflow has a LaTeX template
// (a latex/ folder beside the notebook, or beside the shipped workflow), it copies the template instead
// and runs its make.jl for the figures and tables. A .tex already in the folder is kept, so exporting
// again refreshes the numbers and keeps the user's edits. PollisTeX.jl (Tectonic) compiles it; the .tex
// opens in a tab and the PDF beside it in the integrated browser. Each .tex tab has a Compile LaTeX
// button, which saves and compiles it again in the Julia REPL. Polish with Agent... hands the .tex to a
// coding agent (its tier in Model Tasks and Routing, Light by default) that follows the polish-report
// skill of the Pollis Agents plugin with notebook.md, the notebook as short Markdown, so it neither reads
// the notebook's JSON nor runs it.
//
// Open as Slides, on a Time Arrow panel, gives its deck (the steps shown, with their code, the Next Steps, Learn More
// and the references) to MAKE_PANEL_SLIDES_COMMAND_ID: the user chooses a style of PollisTeX and a citation style, the
// deck is written to reports/PANEL/deck.json, and PollisReports.panel_slides writes slides.tex from it, again each
// time, and compiles it. The text of the frames is as the panel has it, or shortened by the chat model the user
// chooses, frame by frame, each answer checked before it is used (slidesShorten.ts).

export const EXPORT_NOTEBOOK_LATEX_COMMAND_ID = 'pollis.reports.notebookLatex';
export const MAKE_NOTEBOOK_SLIDES_COMMAND_ID = 'pollis.reports.notebookSlides';
export const COMPILE_LATEX_COMMAND_ID = 'pollis.reports.compileLatex';
export const POLISH_REPORT_COMMAND_ID = 'pollis.reports.polish';
export const REPORTS_AGENT_COMMAND_SETTING = 'pollis.reports.agentCommand';

const SCRIPT = 'vs/workbench/contrib/compose/browser/media/reports/reports.jl';
// The oldest PollisTeX with every style and citation style that the pages offer (STYLES, CITATION_STYLES), its
// documents' and its slides', and with the chapters of LaTeX Tools' templates (kind=report, book and thesis): an older
// one in the environment is upgraded before a report or slides are written, or a .tex file compiled
const POLLISTEX_MINIMUM = '"PollisTeX" => "0.4.11"';
// The folder of pollis.bib, every reference in Pollis, which Tectonic searches for \bibliography{pollis}
const LIBRARY = 'vs/workbench/contrib/model/browser/media/references';
const WORKFLOWS = 'vs/workbench/contrib/compose/browser/media/workflows';
/** How long an export waits for the PDF before it stops watching (a first run may install packages). */
const EXPORT_TIMEOUT = 30 * 60 * 1000;
/** How long Compile LaTeX waits for the PDF to change before it stops watching. */
const COMPILE_TIMEOUT = 15 * 60 * 1000;
/** The Compile LaTeX button: a play triangle, green like Run and Debug's start. */
const compileLatexIcon = registerIcon('reports-compile-latex', Codicon.play, localize('reports.compileLatexIcon', "Icon for the Compile LaTeX action."));

registerThemingParticipant((theme, collector) => {
	const color = theme.getColor(debugIconStartForeground);
	if (color) {
		collector.addRule(`.monaco-workbench ${ThemeIcon.asCSSSelector(compileLatexIcon)} { color: ${color}; }`);
	}
});

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pollisReports',
	title: localize('reports.configurationTitle', "Pollis Reports"),
	type: 'object',
	properties: {
		[REPORTS_AGENT_COMMAND_SETTING]: {
			type: 'string',
			default: '',
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('reports.agentCommand', "The command that started the coding agent of **Compose > Reports > Polish with Agent...**. Pollis moves it to the Light tier of `#pollis.agents.tierCells#`."),
			markdownDeprecationMessage: localize('reports.agentCommandDeprecated', "Polish with Agent now runs on a tier of **Compose > Orchestration > Model Tasks and Routing**, Light by default."),
		},
	},
});

/** A path as a Julia raw string, which keeps Windows backslashes; only a double quote needs escaping. */
function juliaPath(resource: URI): string {
	return `raw"${resource.fsPath.replace(/"/g, '\\"')}"`;
}

/** The two kinds of document: a report (\documentclass{pollis}) or slides ({pollisslides}). */
export interface IReportKind {
	/** The document's file name, without `.tex`. */
	readonly file: string;
	readonly title: string;
	readonly kind: string;
}

export const REPORT: IReportKind = { file: 'report', title: localize('reports.reportTitle', "Report"), kind: localize('reports.reportKind', "a report") };
export const SLIDES: IReportKind = { file: 'slides', title: localize('reports.slidesTitle', "Slides"), kind: localize('reports.slidesKind', "slides") };

/** The first file of an editor with this extension: the active one, else a visible one (a page of Pollis may be active). */
export function editorFile(editorService: IEditorService, extension: string): URI | undefined {
	const active = editorService.activeEditor?.resource;
	if (active && extname(active) === extension) {
		return active;
	}
	return editorService.visibleEditors.map(editor => editor.resource).find(resource => resource && extname(resource) === extension);
}

/** A notebook the user picks, starting in ~/.pollis/workflows. */
export async function chooseNotebook(fileDialogService: IFileDialogService, fileService: IFileService, pathService: IPathService): Promise<URI | undefined> {
	const workflows = joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', 'workflows');
	const picked = await fileDialogService.showOpenDialog({
		title: localize('reports.pickNotebook', "Choose a Notebook"),
		canSelectFiles: true,
		canSelectFolders: false,
		canSelectMany: false,
		filters: [{ name: localize('reports.notebooks', "Notebooks"), extensions: ['ipynb'] }],
		defaultUri: await fileService.exists(workflows) ? workflows : undefined,
	});
	return picked?.[0];
}

/** Opens the PDF in the PDF Viewer beside the editor, or shows it there: the viewer reloads it when it changes. */
export function showPdf(editorService: IEditorService, pdf: URI): Promise<unknown> {
	return editorService.openEditor({ resource: pdf, options: { pinned: true, preserveFocus: true, revealIfOpened: true } }, SIDE_GROUP);
}

/** Calls `show` each time the PDF is written, until the returned store is disposed. */
function watchPdf(fileService: IFileService, pdf: URI, show: () => Promise<unknown>): DisposableStore {
	const disposables = new DisposableStore();
	const reload = disposables.add(new RunOnceScheduler(show, 500));
	const watcher = disposables.add(fileService.createWatcher(dirname(pdf), { recursive: false, excludes: [] }));
	disposables.add(watcher.onDidChange(e => {
		if (e.contains(pdf, FileChangeType.ADDED, FileChangeType.UPDATED)) {
			reload.schedule();
		}
	}));
	return disposables;
}

/**
 * The LaTeX template of a notebook's document: a latex/ folder beside the notebook holding the document's
 * .tex, else, for the user's copy of a shipped workflow (~/.pollis/workflows/NAME), the shipped one's.
 */
async function findTemplate(fileService: IFileService, pathService: IPathService, notebook: URI, kind: IReportKind): Promise<URI | undefined> {
	const own = joinPath(dirname(notebook), 'latex');
	if (await fileService.exists(joinPath(own, `${kind.file}.tex`))) {
		return own;
	}
	const workflows = joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', 'workflows');
	if (isEqual(dirname(dirname(notebook)), workflows)) {
		const shipped = joinPath(FileAccess.asFileUri(WORKFLOWS), basename(dirname(notebook)), 'latex');
		if (await fileService.exists(joinPath(shipped, `${kind.file}.tex`))) {
			return shipped;
		}
	}
	return undefined;
}

/** The notebook behind a Notebook Tutorial, which opens under its own scheme: the user's copy or the original. */
export async function notebookFile(fileService: IFileService, pathService: IPathService, notebook: URI): Promise<URI | undefined> {
	return notebook.scheme === CUSTOM_COPY_KINDS.notebook.scheme ? resolveCustomCopy(fileService, pathService, 'notebook', notebook) : notebook;
}

/** Where a notebook's report or slides go, reports/NAME of the Pollis Cabinet, and what decides their style. */
export interface IReportPlan {
	/** reports/NAME, which may not be made yet. */
	readonly folder: URI;
	readonly tex: URI;
	readonly pdf: URI;
	/** The notebook's LaTeX template, whose own style the document has. */
	readonly template: URI | undefined;
	/** Whether the .tex is written already: writing it again refreshes its numbers and keeps its style and the user's edits. */
	readonly written: boolean;
}

/** The plan of a notebook's report or slides in the Pollis Cabinet `workspace`, without making any folder. */
export async function reportPlan(fileService: IFileService, pathService: IPathService, workspace: URI, notebook: URI, kind: IReportKind): Promise<IReportPlan> {
	const name = basenameOrAuthority(notebook).replace(/\.ipynb$/, '');
	const folder = joinPath(await pollisCabinetFolderPath(fileService, workspace, 'reports'), name);
	const tex = joinPath(folder, `${kind.file}.tex`);
	return {
		folder,
		tex,
		pdf: joinPath(folder, `${kind.file}.pdf`),
		template: await findTemplate(fileService, pathService, notebook, kind),
		written: await fileService.exists(tex),
	};
}

/** A style of PollisTeX and a citation style, by their ids. */
export interface IReportStyles {
	readonly style: string;
	readonly citations: string;
}

/**
 * Writes a notebook's report or slides in the Julia REPL, as `plan` says, in `styles` when it is a draft (a template
 * has its own style, and a .tex already written keeps the one it names), then opens the .tex and the PDF beside it.
 * `done` is called with true when the PDF is written, with false when none came in time; a failed run shows its
 * errors in the REPL. False when the REPL could not take the code.
 */
export async function writeReport(editorService: IEditorService, fileService: IFileService, commandService: ICommandService, workspace: URI, notebook: URI, kind: IReportKind, plan: IReportPlan, styles: IReportStyles, done: (written: boolean) => void): Promise<boolean> {
	await pollisCabinetFolder(fileService, workspace, 'reports');
	await fileService.createFolder(plan.folder);
	const draft = !plan.template && !await fileService.exists(plan.tex);

	// The first PDF opens the .tex beside the notebook and the PDF beside it
	const disposables = watchPdf(fileService, plan.pdf, async () => {
		disposables.dispose();
		done(true);
		await editorService.openEditor({ resource: plan.tex, options: { pinned: true, preserveFocus: true } });
		await showPdf(editorService, plan.pdf);
	});
	disposables.add(new RunOnceScheduler(() => {
		disposables.dispose();
		done(false);
	}, EXPORT_TIMEOUT)).schedule();

	const make = `PollisReports.make(${juliaPath(notebook)}, ${juliaPath(plan.folder)}, :${kind.file}${plan.template ? `; template = ${juliaPath(plan.template)}` : ''}, library = ${juliaPath(FileAccess.asFileUri(LIBRARY))}${draft ? `, style = "${styles.style}", citations = "${styles.citations}"` : ''})`;
	// A PollisReports included before the styles (with no front_matter) is included again
	const code = `Pollis.packages("PollisTeX", "JSON"; minimum = (${POLLISTEX_MINIMUM},)); isdefined(Main, :PollisReports) && isdefined(PollisReports, :front_matter) || include(${juliaPath(FileAccess.asFileUri(SCRIPT))}); display(${make})`;
	if (!await sendToJuliaRepl(code, commandService)) {
		disposables.dispose();
		return false;
	}
	return true;
}

/** A style of PollisTeX, or a citation style, as PollisTeX.styles() and PollisTeX.citations() list them. */
export interface IStyleChoice extends IQuickPickItem {
	readonly id: string;
}

/**
 * The styles of PollisTeX, of its documents (\documentclass{pollis}) and of its slides ({pollisslides}) alike, so
 * that a deck can match its report, in the order of their names.
 */
export const STYLES: readonly IStyleChoice[] = [
	{ id: 'classic', label: localize('reports.styleClassic', "Classical"), description: localize('reports.styleClassicDescription', "Latin Modern, as the classic LaTeX textbook, titles in bold") },
	{ id: 'pollis', label: localize('reports.stylePollis', "Pollis"), description: localize('reports.stylePollisDescription', "Source Sans Pro, titles in navy, amber accents") },
	{ id: 'simple', label: localize('reports.styleSimple', "Simple"), description: localize('reports.styleSimpleDescription', "Libertinus, titles in Source Sans Pro, no rules, one muted blue") },
	{ id: 'tufte', label: localize('reports.styleTufte', "Tufte"), description: localize('reports.styleTufteDescription', "TeX Gyre Pagella, titles in italics, a wide margin on the right, one dark red") },
];

/** The citation styles of PollisTeX, in the order of their names. */
export const CITATION_STYLES: readonly IStyleChoice[] = [
	{ id: 'aer', label: localize('reports.citationsAer', "American Economic Review") },
	{ id: 'apa', label: localize('reports.citationsApa', "APA, 7th edition") },
	{ id: 'chicago', label: localize('reports.citationsChicago', "Chicago, author-date") },
	{ id: 'econometrica', label: localize('reports.citationsEconometrica', "Econometrica") },
	{ id: 'ieee', label: localize('reports.citationsIeee', "IEEE, numbered") },
	{ id: 'jf', label: localize('reports.citationsJf', "The Journal of Finance") },
	{ id: 'jfe', label: localize('reports.citationsJfe', "Journal of Financial Economics") },
	{ id: 'nature', label: localize('reports.citationsNature', "Nature") },
	{ id: 'pollis', label: localize('reports.citationsPollis', "Pollis") },
];

export const STYLE_KEY = 'pollis.reports.style';
export const CITATIONS_KEY = 'pollis.reports.citations';
const SLIDES_TEXT_KEY = 'pollis.reports.slidesText';

/** The deck written before in `json`, if there is one: what the model shortened then is not sent to it again. */
async function previousDeck(fileService: IFileService, json: URI): Promise<ITimeArrowDeck | undefined> {
	try {
		const deck = JSON.parse((await fileService.readFile(json)).value.toString());
		return typeof deck === 'object' && deck !== null && Array.isArray(deck.steps) ? deck : undefined;
	} catch {
		return undefined;
	}
}

/** A choice of the text of the frames: the panel's, or a model's shorter one, the model's menu value in `id`. */
interface ISlidesTextChoice extends IStyleChoice {
	/** The model's name, when it is a model's choice. */
	readonly model?: string;
}

/**
 * The text of the frames, chosen: the panel's whole text, or one shortened by a chat model, of this computer, of a
 * cloud provider or of an endpoint, the models of Set Active Models; the choice is remembered for the next time.
 */
async function pickSlidesText(quickInputService: IQuickInputService, storageService: IStorageService, commandService: ICommandService, configurationService: IConfigurationService): Promise<ISlidesTextChoice | undefined> {
	const models = await askModels(commandService, configurationService);
	const shortened = (choice: { readonly value: string; readonly label: string; readonly detail?: string }): ISlidesTextChoice => ({ id: choice.value, label: choice.label, description: choice.detail, model: choice.label });
	const items: (ISlidesTextChoice | IQuickPickSeparator)[] = [
		{ id: 'full', label: localize('reports.textFull', "As the panel has it"), detail: localize('reports.textFullDetail', "Each step's whole text, over as many frames as it needs") },
		{ type: 'separator', label: localize('reports.textShortened', "Shortened by a model, frame by frame, each text checked: one that fails a check stays whole") },
		...models.local.map(shortened),
		...(models.cloud.length ? [{ type: 'separator', label: localize('reports.textCloud', "Cloud models") } satisfies IQuickPickSeparator, ...models.cloud.map(shortened)] : []),
		...(models.endpoints.length ? [{ type: 'separator', label: localize('reports.textEndpoints', "Endpoints") } satisfies IQuickPickSeparator, ...models.endpoints.map(shortened)] : []),
	];
	const last = storageService.get(SLIDES_TEXT_KEY, StorageScope.PROFILE);
	const choices = items.filter((item): item is ISlidesTextChoice => item.type !== 'separator');
	const picked = await quickInputService.pick(items, { placeHolder: localize('reports.pickText', "The text of the frames"), matchOnDescription: true, activeItem: choices.find(choice => choice.id === last) });
	if (picked) {
		storageService.store(SLIDES_TEXT_KEY, picked.id, StorageScope.PROFILE, StorageTarget.USER);
	}
	return picked;
}

/** The style or citation style kept under `key`, by its id: Pollis until another is chosen. */
export function storedChoice(storageService: IStorageService, key: string, choices: readonly IStyleChoice[]): string {
	const stored = storageService.get(key, StorageScope.PROFILE);
	// The name that Simple had
	const id = stored === 'discreet' ? 'simple' : stored;
	return choices.find(choice => choice.id === id)?.id ?? 'pollis';
}

/** A choice of `choices`, the one made last time at the top of the list; it is remembered for the next time. */
async function pickChoice(quickInputService: IQuickInputService, storageService: IStorageService, key: string, choices: readonly IStyleChoice[], placeHolder: string): Promise<string | undefined> {
	const last = storedChoice(storageService, key, choices);
	const picked = await quickInputService.pick([...choices], { placeHolder, activeItem: choices.find(choice => choice.id === last) });
	if (picked) {
		storageService.store(key, picked.id, StorageScope.PROFILE, StorageTarget.USER);
	}
	return picked?.id;
}

/**
 * The style of PollisTeX and the citation style of a document or of slides, `what` saying which in the placeholder;
 * the same two for reports and slides, remembered, so that a deck matches its report. Nothing when either is not chosen.
 */
async function pickStyles(quickInputService: IQuickInputService, storageService: IStorageService, what: string): Promise<{ readonly style: string; readonly citations: string } | undefined> {
	const style = await pickChoice(quickInputService, storageService, STYLE_KEY, STYLES, what);
	if (!style) {
		return undefined;
	}
	const citations = await pickChoice(quickInputService, storageService, CITATIONS_KEY, CITATION_STYLES, localize('reports.pickCitations', "The style of the citations and references"));
	return citations ? { style, citations } : undefined;
}

/**
 * Makes the slides of a Time Arrow panel from its deck, in the style and citation style the user chooses, with the
 * panel's text or one shortened by the chat model the user chooses: deck.json in reports/PANEL of the Pollis Cabinet, then slides.tex written from it in the Julia REPL and compiled; the .tex
 * opens in a tab and the PDF beside it.
 */
async function makePanelSlides(accessor: ServicesAccessor, deck: ITimeArrowDeck): Promise<void> {
	const editorService = accessor.get(IEditorService);
	const fileService = accessor.get(IFileService);
	const contextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);
	const notificationService = accessor.get(INotificationService);
	const commandService = accessor.get(ICommandService);
	const quickInputService = accessor.get(IQuickInputService);
	const storageService = accessor.get(IStorageService);
	const progressService = accessor.get(IProgressService);
	const askPollisService = accessor.get(IAskPollisService);

	const workspace = await findPollisCabinet(contextService, fileService, configurationService);
	if (!workspace) {
		notificationService.prompt(Severity.Info, localize('reports.slidesNoCabinet', "Slides are written in the reports folder of a Pollis Cabinet: open one or make a new one first."), [
			{ label: localize('reports.newCabinet', "Create a Pollis Cabinet..."), run: () => commandService.executeCommand(NEW_POLLIS_CABINET_COMMAND_ID) },
		]);
		return;
	}
	const styles = await pickStyles(quickInputService, storageService, localize('reports.pickSlidesStyle', "The style of the slides"));
	if (!styles) {
		return;
	}
	const { style, citations } = styles;
	const text = await pickSlidesText(quickInputService, storageService, commandService, configurationService);
	if (!text) {
		return;
	}
	// The panel's title as the folder's name, without the characters a file name cannot have
	const name = deck.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'slides';
	const folder = joinPath(await pollisCabinetFolder(fileService, workspace, 'reports'), name);
	await fileService.createFolder(folder);
	const json = joinPath(folder, 'deck.json');
	let made = deck;
	if (text.model !== undefined) {
		const model = text.id;
		const modelName = text.model;
		const previous = await previousDeck(fileService, json);
		const source = new CancellationTokenSource();
		try {
			const result = await progressService.withProgress({
				location: ProgressLocation.Notification,
				title: localize('reports.shortening', "Shortening the text of the slides with {0}", modelName),
				cancellable: true,
			}, progress => shortenDeck(askPollisService, model, deck, previous, (done, total) => progress.report({ message: localize('reports.shorteningProgress', "{0} of {1} texts", done, total) }), source.token), () => source.cancel());
			if (!result) {
				return;
			}
			if (hasKey(result, { error: true })) {
				notificationService.error(localize('reports.shortenFailed', "{0} could not shorten the text of the slides: {1}", modelName, result.error));
				return;
			}
			made = { ...result, shortenedWith: modelName };
		} finally {
			source.dispose();
		}
		const kept = made.steps.filter(step => step.kept !== undefined);
		if (kept.length) {
			const sent = made.steps.filter(step => step.full !== undefined).length;
			notificationService.info(localize('reports.shortenKept', "{0} of the {1} texts {2} shortened failed a check and stay whole: {3}. slides.tex says which check each failed.", kept.length, sent, modelName, kept.map(step => step.label).join(', ')));
		}
	}
	await fileService.writeFile(json, VSBuffer.fromString(JSON.stringify({ ...made, style, citations }, undefined, '\t')));
	const tex = joinPath(folder, 'slides.tex');
	const pdf = joinPath(folder, 'slides.pdf');

	// The PDF opens the .tex and the PDF beside it, each time it is made again; a failed run shows its errors in the REPL
	const disposables = watchPdf(fileService, pdf, async () => {
		disposables.dispose();
		await editorService.openEditor({ resource: tex, options: { pinned: true, preserveFocus: true, revealIfOpened: true } });
		await showPdf(editorService, pdf);
	});
	disposables.add(new RunOnceScheduler(() => disposables.dispose(), EXPORT_TIMEOUT)).schedule();

	// A PollisReports included before panel_slides was written is included again
	const make = `PollisReports.panel_slides(${juliaPath(json)}, ${juliaPath(folder)}; library = ${juliaPath(FileAccess.asFileUri(LIBRARY))})`;
	const code = `Pollis.packages("PollisTeX", "JSON"; minimum = (${POLLISTEX_MINIMUM},)); isdefined(Main, :PollisReports) && isdefined(PollisReports, :front_matter) || include(${juliaPath(FileAccess.asFileUri(SCRIPT))}); display(${make})`;
	if (!await sendToJuliaRepl(code, commandService)) {
		disposables.dispose();
	}
}

/** Starts the coding agent on the .tex in the active editor, and reloads the PDF each time it compiles it. */
async function polishReport(accessor: ServicesAccessor, resource?: URI): Promise<void> {
	const editorService = accessor.get(IEditorService);
	const textFileService = accessor.get(ITextFileService);
	const fileService = accessor.get(IFileService);
	const notificationService = accessor.get(INotificationService);
	const instantiationService = accessor.get(IInstantiationService);

	const tex = resource ?? editorFile(editorService, '.tex');
	if (!tex || extname(tex) !== '.tex') {
		notificationService.info(localize('reports.openTex', "Open the .tex file of a report or of slides (Export Notebook as LaTeX or Make Slides from a Notebook, in Compose > Reports, write one), then choose Polish with Agent... again."));
		return;
	}
	await textFileService.save(tex);
	const folder = dirname(tex);
	const skill = await instantiationService.invokeFunction(skillFile, 'polish-report');
	if (!skill) {
		return;
	}
	const prompt = localize('reports.polishPrompt', "Read the skill {0} and follow its instructions to polish {1}, in this folder. The folder of pollis.bib, the Pollis library of references, is {2}.", skill.fsPath, basename(tex), FileAccess.asFileUri(LIBRARY).fsPath);
	const title = localize('reports.polishTitle', "Polish {0}", basename(tex));
	const terminal = await instantiationService.invokeFunction(startAgent, title, prompt, folder, 'polish');
	if (!terminal) {
		return;
	}
	const pdf = joinPath(folder, basenameOrAuthority(tex).replace(/\.tex$/, '.pdf'));
	const disposables = watchPdf(fileService, pdf, () => showPdf(editorService, pdf));
	disposables.add(terminal.onDisposed(() => disposables.dispose()));
}

/** Saves a .tex file, compiles it with PollisTeX in the Julia REPL and shows the PDF when it changes. */
async function compileLatex(accessor: ServicesAccessor, resource?: URI): Promise<void> {
	const editorService = accessor.get(IEditorService);
	const textFileService = accessor.get(ITextFileService);
	const fileService = accessor.get(IFileService);
	const commandService = accessor.get(ICommandService);

	const tex = resource ?? editorService.activeEditor?.resource;
	if (!tex || extname(tex) !== '.tex') {
		return;
	}
	await textFileService.save(tex);
	const pdf = joinPath(dirname(tex), basenameOrAuthority(tex).replace(/\.tex$/, '.pdf'));

	// Watches until the PDF changes or the time runs out (a failed compile leaves it as it was)
	const disposables = watchPdf(fileService, pdf, () => {
		disposables.dispose();
		return showPdf(editorService, pdf);
	});
	disposables.add(new RunOnceScheduler(() => disposables.dispose(), COMPILE_TIMEOUT)).schedule();

	// A PollisTeX older than its searchpath keyword compiles without pollis.bib, and one older than its synctex keyword
	// without the SyncTeX file that LaTeX Tools' SyncTeX from Cursor reads
	const library = `hasmethod(PollisTeX.compile, Tuple{String}, (:searchpath,)) ? (; searchpath = [${juliaPath(FileAccess.asFileUri(LIBRARY))}]) : (;)`;
	const synctex = `hasmethod(PollisTeX.compile, Tuple{String}, (:synctex,)) ? (; synctex = true) : (;)`;
	if (!await sendToJuliaRepl(`Pollis.packages("PollisTeX"; minimum = (${POLLISTEX_MINIMUM},)); import PollisTeX; display(PollisTeX.compile(${juliaPath(tex)}; (${library})..., (${synctex})...))`, commandService)) {
		disposables.dispose();
	}
}

// The notebook's own toolbar: an Export button with its exports (a LaTeX report, Beamer slides, a notebook for Colab), where a notebook's user looks for them;
// the first two open their pages (notebookReportsPage.ts) with the notebook chosen
const NotebookExportMenu = new MenuId('pollisNotebookExport');
MenuRegistry.appendMenuItem(MenuId.NotebookToolbar, {
	submenu: NotebookExportMenu,
	title: localize('reports.export', "Export"),
	icon: Codicon.export,
	group: 'navigation/export',
	order: 0,
	when: ContextKeyExpr.equals('notebookType', 'jupyter-notebook'),
});
MenuRegistry.appendMenuItem(NotebookExportMenu, { command: { id: EXPORT_NOTEBOOK_LATEX_COMMAND_ID, title: localize('reports.exportReport', "LaTeX Report") }, order: 1 });
MenuRegistry.appendMenuItem(NotebookExportMenu, { command: { id: MAKE_NOTEBOOK_SLIDES_COMMAND_ID, title: localize('reports.exportSlides', "Beamer Slides") }, order: 2 });
MenuRegistry.appendMenuItem(NotebookExportMenu, { command: { id: EXPORT_COLAB_NOTEBOOK_COMMAND_ID, title: localize('reports.exportColab', "Colab Notebook...") }, order: 3 });

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: POLISH_REPORT_COMMAND_ID,
			title: localize2('reports.polish', "Polish with Agent..."),
			category: localize2('reports.category', "Reports"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor, resource?: URI): Promise<void> {
		return polishReport(accessor, URI.isUri(resource) ? resource : undefined);
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: MAKE_PANEL_SLIDES_COMMAND_ID,
			title: localize2('reports.panelSlides', "Make Slides from a Panel"),
			category: localize2('reports.category', "Reports"),
		});
	}
	run(accessor: ServicesAccessor, deck?: ITimeArrowDeck): Promise<void> {
		// Open as Slides of a Time Arrow panel gives the deck
		if (typeof deck !== 'object' || deck === null || typeof deck.title !== 'string' || !Array.isArray(deck.steps)) {
			return Promise.resolve();
		}
		return makePanelSlides(accessor, deck);
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: COMPILE_LATEX_COMMAND_ID,
			title: localize2('reports.compileLatex', "Compile LaTeX"),
			category: localize2('reports.category', "Reports"),
			icon: compileLatexIcon,
			f1: true,
			precondition: ContextKeyExpr.equals(ResourceContextKey.Extension.key, '.tex'),
			menu: {
				id: MenuId.EditorTitle,
				group: 'navigation',
				when: ContextKeyExpr.equals(ResourceContextKey.Extension.key, '.tex'),
			},
		});
	}
	run(accessor: ServicesAccessor, resource?: URI): Promise<void> {
		return compileLatex(accessor, URI.isUri(resource) ? resource : undefined);
	}
});
