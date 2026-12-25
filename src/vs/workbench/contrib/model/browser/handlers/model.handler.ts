/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IClipboardService } from '../../../../../platform/clipboard/common/clipboardService.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { localize } from '../../../../../nls.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IQuickInputService, IQuickPickSeparator } from '../../../../../platform/quickinput/common/quickInput.js';
import { IModelPackage, IModelPaper, IModelNotebook, IModelWiki, IModelVideo, IModelReference } from '../common/model.types.js';
import { URI } from '../../../../../base/common/uri.js';
import { Schemas } from '../../../../../base/common/network.js';
import { basename, joinPath } from '../../../../../base/common/resources.js';
import { isMacintosh, isWindows } from '../../../../../base/common/platform.js';
import { DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { DeferredPromise, disposableTimeout, IntervalTimer, timeout } from '../../../../../base/common/async.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { Event } from '../../../../../base/common/event.js';
import { CellEditType, CellKind, NotebookCellMetadata, NotebookDocumentMetadata } from '../../../notebook/common/notebookCommon.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { toErrorMessage } from '../../../../../base/common/errorMessage.js';
import { INotebookKernelService, INotebookTextModelLike } from '../../../notebook/common/notebookKernelService.js';
import { languageId } from '../common/codeLanguages.js';
import { INotebookEditorModelResolverService } from '../../../notebook/common/notebookEditorModelResolverService.js';
import { FileSystemProviderCapabilities, IFileService } from '../../../../../platform/files/common/files.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { customCopyOverlayUri, customCopyUri, CustomCopyKind } from '../common/customCopyFileSystem.js';
import { ISecretStorageService } from '../../../../../platform/secrets/common/secrets.js';
import { IWebviewService } from '../../../webview/browser/webview.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IReference, NoPollisCabinetError, ReferenceLibrary, referenceBibTeX, referenceOfBibTeX, referencePaper, referencesFolderOf } from '../common/referenceLibrary.js';
import { normaliseBibText, parseBibTeX } from '../common/referenceImport.js';
import { DUCKDB_TERMINALS_COMMAND_ID, RUN_IN_DUCKDB_TERMINAL_COMMAND_ID, runnableSql } from '../../../databases/common/duckdbSql.js';
import { INotebookCellLabel, INotebookCellText, notebookCellHash } from './timeArrowNotebook.js';

/** Opens `code` as the one code cell of a new Jupyter notebook, with the Julia kernel selected. */
export async function openInJuliaNotebook(code: string, notebookEditorModelResolverService: INotebookEditorModelResolverService, editorService: IEditorService, notebookKernelService: INotebookKernelService): Promise<void> {
	await openCellsInJuliaNotebook([{ kind: 'code', source: code }], notebookEditorModelResolverService, editorService, notebookKernelService);
}

/**
 * Opens `cells`, Markdown and Julia code, as a new Jupyter notebook, with the Julia kernel selected, and with `pollis` in
 * its metadata when given: what Open as Panel needs to make the panel again.
 */
export async function openCellsInJuliaNotebook(cells: readonly INotebookCellText[], notebookEditorModelResolverService: INotebookEditorModelResolverService, editorService: IEditorService, notebookKernelService: INotebookKernelService, pollis?: NotebookDocumentMetadata): Promise<void> {
	const notebook = await openCellsInNotebook(cells, 'julia', notebookEditorModelResolverService, editorService, pollis ? { pollis } : undefined);
	autoSelectJuliaKernel(notebook, notebookKernelService);
}

/** The kernel of Pollis's SQL notebooks, DuckDB SQL (Pollis), which runs SQL cells on DuckDB with the databases of Pollis. */
const DUCKDB_SQL_KERNEL = 'pollis.duckdbSql';

/** Opens `cells`, Markdown and SQL, as a new Jupyter notebook, with the kernel DuckDB SQL (Pollis) selected. */
export async function openCellsInSqlNotebook(cells: readonly INotebookCellText[], notebookEditorModelResolverService: INotebookEditorModelResolverService, editorService: IEditorService, notebookKernelService: INotebookKernelService): Promise<void> {
	const notebook = await openCellsInNotebook(cells, 'sql', notebookEditorModelResolverService, editorService);
	const kernel = notebookKernelService.getMatchingKernel(notebook).all.find(candidate => candidate.id === DUCKDB_SQL_KERNEL);
	if (kernel) {
		notebookKernelService.selectKernelForNotebook(kernel, notebook);
	}
}

/** The names Jupyter's kernels give their languages, where they are not the editor's ids. */
const JUPYTER_LANGUAGES: Readonly<Record<string, string>> = { r: 'R', cpp: 'c++' };

/** How many notebooks in another language than Julia are being made: a notebook added meanwhile is given no Julia kernel. */
let openingWithoutJulia = 0;

/** Whether `notebook` is left without the Julia kernel that Pollis gives the notebooks opened: its metadata names another language, or it is being made in one. */
export function isInAnotherLanguage(notebook: INotebookTextModelLike & { readonly metadata: NotebookDocumentMetadata }): boolean {
	const jupyter = notebook.metadata.metadata as { readonly language_info?: { readonly name?: unknown }; readonly kernelspec?: { readonly language?: unknown } } | undefined;
	const named = jupyter?.language_info?.name ?? jupyter?.kernelspec?.language;
	const language = typeof named === 'string' ? languageId(named) : undefined;
	return openingWithoutJulia > 0 || (!!language && language !== 'julia' && language !== 'sql');
}

/**
 * Opens `cells`, Markdown and code each in its language, as a new Jupyter notebook: with the Julia kernel, which runs SQL
 * too, when any of the code is Julia; with DuckDB SQL (Pollis) when it is all SQL; otherwise as a notebook in the
 * language of its code, whose kernel the user chooses.
 */
export async function openCellsInTheirNotebook(cells: readonly INotebookCellText[], notebookEditorModelResolverService: INotebookEditorModelResolverService, editorService: IEditorService, notebookKernelService: INotebookKernelService): Promise<void> {
	const code = cells.filter(cell => cell.kind === 'code');
	const language = code.find(cell => cell.language && cell.language !== 'sql')?.language;
	if (!code.length || code.some(cell => !cell.language)) {
		await openCellsInJuliaNotebook(cells, notebookEditorModelResolverService, editorService, notebookKernelService);
	} else if (!language) {
		await openCellsInSqlNotebook(cells, notebookEditorModelResolverService, editorService, notebookKernelService);
	} else {
		openingWithoutJulia++;
		try {
			await openCellsInNotebook(cells, language, notebookEditorModelResolverService, editorService, { language_info: { name: JUPYTER_LANGUAGES[language] ?? language } });
		} finally {
			openingWithoutJulia--;
		}
	}
}

/** The Jupyter metadata of a cell: how its slideshows show it, its label, the part of the panel it is, and its language, when it is one no kernel of Pollis runs. */
function cellMetadata(cell: INotebookCellText): NotebookCellMetadata {
	const metadata = {
		...(cell.slide ? { slideshow: { slide_type: cell.slide } } : {}),
		...(cell.language && cell.language !== 'sql' ? { pollis: { language: cell.language } } : {}),
		...(cell.part ? { pollis: { part: cell.part, hash: notebookCellHash(cell.source), ...(cell.tab ? { tab: cell.tab } : {}) } satisfies INotebookCellLabel } : {}),
	};
	return Object.keys(metadata).length ? { metadata } : {};
}

/**
 * Opens `cells`, Markdown and code, the code in its own language or else in `language`, as a new Jupyter notebook in the
 * editor, with `jupyter` in its Jupyter metadata when given.
 */
async function openCellsInNotebook(cells: readonly INotebookCellText[], language: string, notebookEditorModelResolverService: INotebookEditorModelResolverService, editorService: IEditorService, jupyter?: NotebookDocumentMetadata): Promise<INotebookTextModelLike> {
	const ref = await notebookEditorModelResolverService.resolve({ untitledResource: undefined }, 'jupyter-notebook');
	const notebook = ref.object.notebook;
	notebook.applyEdits([{
		editType: CellEditType.Replace,
		index: 0,
		count: notebook.cells.length,
		cells: cells.map(cell => ({
			cellKind: cell.kind === 'code' ? CellKind.Code : CellKind.Markup,
			source: cell.source,
			language: cell.kind === 'code' ? cell.language ?? language : 'markdown',
			mime: undefined,
			outputs: [],
			// Jupyter's cell metadata, as the notebook's file keeps it
			metadata: cellMetadata(cell),
		})),
	}, ...(jupyter ? [{
		// Jupyter's metadata of the notebook, as the notebook's file keeps it, under `metadata`
		editType: CellEditType.DocumentMetadata as const,
		metadata: { ...notebook.metadata, metadata: { ...(notebook.metadata.metadata ?? {}), ...jupyter } },
	}] : [])], true, undefined, () => undefined, undefined, false);
	Event.once(notebook.onWillDispose)(() => ref.dispose());
	await editorService.openEditor({ resource: notebook.uri, options: { override: 'jupyter-notebook' } });
	return notebook;
}

/**
 * Auto-selects the Julia kernel for a notebook so the user does not have to pick from the kernel
 * quickpick. The Julia extension registers its kernels asynchronously once it activates (triggered
 * by opening the notebook), so we try immediately and otherwise wait for a kernel to appear.
 */
export function autoSelectJuliaKernel(notebook: INotebookTextModelLike, notebookKernelService: INotebookKernelService): void {
	const selectJuliaKernel = (): boolean => {
		const match = notebookKernelService.getMatchingKernel(notebook);
		if (match.selected) { return true; }
		const julia =
			match.all.find(k => k.supportedLanguages.includes('julia') && /release channel/i.test(k.label))
			?? match.all.find(k => k.supportedLanguages.includes('julia'))
			?? match.all.find(k => /julia/i.test(k.label));
		if (julia) { notebookKernelService.selectKernelForNotebook(julia, notebook); return true; }
		return false;
	};
	if (!selectJuliaKernel()) {
		const kernelStore = new DisposableStore();
		kernelStore.add(notebookKernelService.onDidAddKernel(() => { if (selectJuliaKernel()) { kernelStore.dispose(); } }));
		kernelStore.add(disposableTimeout(() => kernelStore.dispose(), 10000));
	}
}

function bibKey(paper: IModelPaper): string {
	const lastName = (paper.authors ?? '').split(/[,;]/)[0].trim().split(' ').pop() || 'Author';
	return `${lastName}${paper.year}`;
}

/** The BibTeX field of the venue, by entry type. */
function venueField(type: string): string {
	switch (type) {
		case 'article': return 'journal';
		case 'inproceedings': case 'incollection': return 'booktitle';
		case 'techreport': return 'institution';
		case 'misc': return 'howpublished';
		default: return 'publisher';
	}
}

function generateBibTeX(paper: IModelPaper): string {
	const type = paper.type ?? 'article';
	const lines = [`@${type}{${paper.key ?? bibKey(paper)},`];
	lines.push(`  author  = {${(paper.authors ?? '').replace(/;\s*/g, ' and ')}},`);
	lines.push(`  title   = {${paper.title}},`);
	lines.push(`  year    = {${paper.year}},`);
	if (paper.journal) { lines.push(`  ${venueField(type).padEnd(7)} = {${paper.journal}},`); }
	if (paper.doi)     { lines.push(`  doi     = {${paper.doi}},`); }
	if (paper.url)     { lines.push(`  url     = {${paper.url}},`); }
	lines.push(`}`);
	return lines.join('\n');
}

function paperUrl(paper: IModelPaper): string | undefined {
	return paper.doi ? `https://doi.org/${paper.doi}` : paper.url;
}

export async function openInBrowser(url: string, commandService: ICommandService): Promise<void> {
	await commandService.executeCommand('workbench.action.browser.open', url);
}

/** Installed-status of one declared package, keyed by its display name (e.g. "YFinance.jl"). */
export interface IJuliaPackageStatus {
	readonly name: string;
	readonly installed: boolean;
	/** For a package not in the environment: whether a version of it is already on this computer (`~/.julia/packages`), so that adding it need not download it. */
	readonly downloaded?: boolean;
}

/** The levels of the Julia environments a panel can run its code in besides the shared one: its own, its submenu's and its toolbox's. */
export type JuliaEnvironmentLevel = 'panel' | 'submenu' | 'toolbox';

/**
 * What a panel asks the Julia extension for before it sends its code to the Julia REPL (pollisEnvironments.ts): its
 * title, and its environment's level, the key of its folder, and the name and hover text the status bar gives it, all
 * absent for the shared environment.
 */
export interface IJuliaEnvironmentRequest {
	readonly panel: string;
	readonly level?: JuliaEnvironmentLevel;
	readonly key?: string;
	/** The short name the status bar gives the environment, as `Transcribe a Document`. */
	readonly label?: string;
	/** What the status bar shows on hover: the environment's path in the menus, and what it is. */
	readonly tooltip?: string;
	/** The path in the menus of what the environment belongs to, as `Automatic Text Transcription > Transcribe a Document`: the panel, the submenu or the toolbox. */
	readonly path?: string;
	/** Of a submenu or a toolbox: the ids of its panels opened on this computer, whose environments it takes the packages of. */
	readonly members?: readonly string[];
}

/** The folder of the Julia environment of `request` and its name; undefined for the shared environment, or when the Julia extension cannot say. */
async function environmentFolder(request: IJuliaEnvironmentRequest | undefined, commandService: ICommandService): Promise<{ folder: URI; label: string } | undefined> {
	if (!request?.level) {
		return undefined;
	}
	try {
		const path = await commandService.executeCommand<string>('language-julia.pollisEnvironmentPath', request);
		return path ? { folder: URI.file(path), label: environmentDescription(request.level, request.path ?? request.label ?? request.key ?? '') } : undefined;
	} catch {
		return undefined;
	}
}

/** The Julia environment of a panel, a submenu or a toolbox, by its path in the menus, as the package indicator names it. */
function environmentDescription(level: JuliaEnvironmentLevel, path: string): string {
	switch (level) {
		case 'panel': return localize('model.packages.panelEnvironment', "the Julia environment of {0}", path);
		case 'submenu': return localize('model.packages.submenuEnvironment', "the Julia environment of the panels of {0}", path);
		case 'toolbox': return localize('model.packages.toolboxEnvironment', "the Julia environment of the {0} toolbox", path);
	}
}

/** Result of an environment package check: per-package status plus a label of the inspected environment. */
export interface IJuliaEnvStatus {
	readonly statuses: IJuliaPackageStatus[];
	/** Human label of the environment whose Project.toml was inspected (for the indicator tooltip). */
	readonly env: string;
}

/** Julia standard libraries: always loadable (through `@stdlib` on the load path), so never missing. */
const JULIA_STDLIBS = new Set(['Base64', 'Dates', 'DelimitedFiles', 'Distributed', 'Downloads', 'InteractiveUtils', 'LinearAlgebra', 'Logging', 'Markdown', 'Mmap', 'Pkg', 'Printf', 'Random', 'Serialization', 'SHA', 'Sockets', 'SparseArrays', 'Statistics', 'TOML', 'Test', 'Unicode', 'UUIDs']);

/** Strip a trailing ".jl" to recover the importable Julia package name. */
function juliaPackageName(displayName: string): string {
	return displayName.replace(/\.jl$/i, '');
}

/** Parse the `[deps]` table of a Project.toml and return the set of dependency names. */
function parseProjectDeps(content: string): Set<string> {
	const names = new Set<string>();
	let inDeps = false;
	for (const raw of content.split(/\r?\n/)) {
		const line = raw.trim();
		if (line.startsWith('[')) { inDeps = /^\[deps\]\s*$/.test(line); continue; }
		if (!inDeps || !line || line.startsWith('#')) { continue; }
		const eq = line.indexOf('=');
		if (eq > 0) { names.add(line.slice(0, eq).trim()); }
	}
	return names;
}

/** Parse the `name = "..."` field of a Project.toml, if present. */
function parseProjectName(content: string): string | undefined {
	const match = /^\s*name\s*=\s*"([^"]+)"/m.exec(content);
	return match?.[1];
}

/** Sort `vX.Y` environment folder names so the newest comes first. */
function compareJuliaEnvDesc(a: string, b: string): number {
	const pa = a.slice(1).split('.').map(Number);
	const pb = b.slice(1).split('.').map(Number);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const d = (pb[i] ?? 0) - (pa[i] ?? 0);
		if (d) { return d; }
	}
	return 0;
}

/**
 * Best-effort, silent check of which of the given packages are declared in the Julia environment
 * the user is most likely running. Prefers an activated project — a `Project.toml` at a workspace
 * folder root — and otherwise falls back to the shared default environment
 * (`~/.julia/environments/<newest>/Project.toml`). The packages built into Pollis count as installed
 * in either case: every Pollis REPL and notebook loads them from Pollis's own environment
 * (`ENVIRONMENT` in Pollis.jl), so `Pollis.packages` would install none of them. Returns a label of
 * what was inspected so the indicator tooltip can say so. Never runs Julia (the browser layer cannot, and so
 * cannot know which environment the REPL has activated); on any failure a package is reported as not
 * installed.
 */
export async function checkJuliaPackagesInstalled(
	packageNames: string[],
	fileService: IFileService,
	pathService: IPathService,
	workspaceContextService: IWorkspaceContextService,
	environment?: { readonly folder: URI; readonly label: string },
): Promise<IJuliaEnvStatus> {
	const deps = new Set<string>();
	let env = '';
	try {
		const home = pathService.userHome({ preferLocal: true });
		const sharedRoot = URI.joinPath(home, '.julia', 'environments');
		const builtInRoot = URI.joinPath(home, '.pollis', 'julia', 'environments');
		// The environment of a panel, a submenu or a toolbox is one for each Julia version, as Pollis's own
		const newest = environment ? basename(environment.folder) : await newestJuliaEnvironment(sharedRoot, fileService);
		const project = environment ? { deps: await readEnvironmentDeps(environment.folder, fileService), label: environment.label } : await readWorkspaceProject(workspaceContextService, fileService);
		if (project) {
			for (const n of project.deps) { deps.add(n); }
			env = project.label;
		} else if (newest) {
			for (const n of await readEnvironmentDeps(URI.joinPath(sharedRoot, newest), fileService)) { deps.add(n); }
			env = `@${newest} (shared environment)`;
		}
		// Pollis's environment is one per Julia version: that of the same Julia as the shared one
		const version = newest ?? await newestJuliaEnvironment(builtInRoot, fileService);
		if (version) {
			const builtIn = await readEnvironmentDeps(URI.joinPath(builtInRoot, version), fileService);
			if (env && packageNames.some(name => !deps.has(juliaPackageName(name)) && builtIn.has(juliaPackageName(name)))) {
				env = localize('model.packages.withBuiltIn', "{0} or built into Pollis", env);
			}
			for (const n of builtIn) { deps.add(n); }
		}
	} catch { /* unreadable — treat what was not found as not installed */ }

	// A package not in the environment may be on this computer already, in another environment's version: adding it then downloads nothing
	const packagesRoot = URI.joinPath(pathService.userHome({ preferLocal: true }), '.julia', 'packages');
	const statuses = await Promise.all(packageNames.map(async displayName => {
		const installed = JULIA_STDLIBS.has(juliaPackageName(displayName)) || deps.has(juliaPackageName(displayName));
		return installed ? { name: displayName, installed } : { name: displayName, installed, downloaded: await isDownloaded(URI.joinPath(packagesRoot, juliaPackageName(displayName)), fileService) };
	}));
	return { statuses, env };
}

/** Whether the folder of a package in `~/.julia/packages` holds at least one of its versions. */
async function isDownloaded(folder: URI, fileService: IFileService): Promise<boolean> {
	try {
		return !!(await fileService.resolve(folder)).children?.some(child => child.isDirectory);
	} catch {
		return false;
	}
}

/** The name (`vX.Y`) of the newest Julia environment in `root`, or `undefined` when there is none. */
async function newestJuliaEnvironment(root: URI, fileService: IFileService): Promise<string | undefined> {
	if (!await fileService.exists(root)) { return undefined; }
	const stat = await fileService.resolve(root);
	return (stat.children ?? [])
		.filter(c => c.isDirectory && /^v\d+\.\d+$/.test(c.name))
		.map(c => c.name)
		.sort(compareJuliaEnvDesc)[0];
}

/** The dependencies declared by the `Project.toml` of the environment in `folder`, none when it has no such file. */
async function readEnvironmentDeps(folder: URI, fileService: IFileService): Promise<Set<string>> {
	const projectUri = URI.joinPath(folder, 'Project.toml');
	if (!await fileService.exists(projectUri)) { return new Set<string>(); }
	return parseProjectDeps((await fileService.readFile(projectUri)).value.toString());
}

/**
 * Read a `Project.toml` at a workspace folder root, which indicates an activated Julia project (the
 * Julia extension defaults to this project when one is present). Returns its declared deps and a
 * display label, or `undefined` when no workspace folder has one.
 */
async function readWorkspaceProject(
	workspaceContextService: IWorkspaceContextService,
	fileService: IFileService,
): Promise<{ deps: Set<string>; label: string } | undefined> {
	for (const folder of workspaceContextService.getWorkspace().folders) {
		const projectUri = URI.joinPath(folder.uri, 'Project.toml');
		try {
			if (await fileService.exists(projectUri)) {
				const content = (await fileService.readFile(projectUri)).value.toString();
				const name = parseProjectName(content) ?? folder.name;
				return { deps: parseProjectDeps(content), label: `${name} (project environment)` };
			}
		} catch { /* unreadable — try the next folder */ }
	}
	return undefined;
}

/**
 * Start the Julia REPL and send `code` to it. When Julia is not installed, the Julia extension offers to
 * install it instead, and nothing is sent, so the code never runs in another terminal. While Julia runs
 * other code, the code waits here until Julia has finished, after the code that waits already: a terminal
 * keeps only the first 1024 bytes or so of what is sent to a busy program. A REPL stopped or restarted
 * meanwhile does not get it. Resolves, once it is sent, whether the code was sent.
 */
export async function sendToJuliaRepl(code: string, commandService: ICommandService, environment?: IJuliaEnvironmentRequest): Promise<boolean> {
	// A panel's code runs in the Julia environment chosen on the panel: a REPL running in another restarts, when the user agrees
	if (environment && !await commandService.executeCommand<boolean>('language-julia.pollisUseEnvironment', environment)) { return false; }
	const started = await commandService.executeCommand<boolean>('language-julia.startREPL');
	if (!started) { return false; }
	// Followed in the terminal it goes to, the active one: as the code of the boxes it runs, or, of no box, so that what
	// it runs is not taken for the code of a box sent after it
	const terminal = await commandService.executeCommand<IReplTerminal>(REPL_TERMINAL_COMMAND_ID);
	const sent = plainText(code);
	const batch = pendingBatches.find(b => b.repl === 'julia' && b.text === undefined && !b.queued && sent.includes(b.expected)) ?? newBatch('julia', [], sent);
	batch.queued = true;
	batch.terminal = terminal?.id;
	const session = await commandService.executeCommand<number>('language-julia.replSession');
	const before = lastSent;
	const sending = new DeferredPromise<void>();
	lastSent = sending.p;
	try {
		await before;
		if (!await whenJuliaIsFree(batch, session, commandService)) {
			await followReplSession(commandService);
			return false;
		}
		await sendBatch(batch, code, terminal, commandService);
		return true;
	} finally {
		if (terminal?.reports) {
			sending.complete();
		} else {
			// Nothing says when this code ends but Julia itself, once it has started it
			disposableTimeout(() => sending.complete(), 500);
		}
	}
}

/** The end of the sending of the code sent last to the Julia REPL, so that code is sent in the order asked for. */
let lastSent: Promise<void> = Promise.resolve();

/** How long Julia may be at rest while the code before is not known to have ended, or its prompt to be shown, before code is sent all the same. */
const JULIA_AT_REST = 5000;

/**
 * Resolves when the Julia REPL can take the code of `batch`: it evaluates nothing, its prompt is shown, and the code sent
 * to it before is over. The boxes whose code waits say so. When the end of the code before was missed, as after the
 * terminal was cleared, Julia at rest for a few seconds is enough. False when the REPL's `session` ended meanwhile.
 */
async function whenJuliaIsFree(batch: IReplBatch, session: number | undefined, commandService: ICommandService): Promise<boolean> {
	let waited = false;
	let free = false;
	let rest: number | undefined;
	while (true) {
		if (session && await commandService.executeCommand<number>('language-julia.replSession') !== session) {
			return false;
		}
		const terminal = await commandService.executeCommand<IReplTerminal>(REPL_TERMINAL_COMMAND_ID, batch.terminal);
		const wasFree = free;
		// The terminal's word counts as much as Julia's, which may come late while Julia compiles
		const busy = !!terminal?.evaluating || !!terminal?.running;
		free = !busy && terminal?.atPrompt !== false && !pendingBatches.some(b => b.repl === 'julia' && b.text !== undefined && b.terminal !== LIVE_RUN);
		// After a wait, twice in a row: between two lines of the same code Julia is free for a moment
		if (free && (!waited || wasFree)) {
			return true;
		}
		rest = busy ? undefined : rest ?? Date.now();
		if (rest !== undefined && Date.now() - rest >= JULIA_AT_REST) {
			return true;
		}
		if (!waited) {
			waited = true;
			markBatch(batch, 'waiting');
		}
		await timeout(100);
	}
}

/** Marks the code of `batch`, in the boxes of the pages, as waiting to be sent, or, code sent alone, as running now. */
function markBatch(batch: IReplBatch, state: 'waiting' | 'running'): void {
	const time = Date.now();
	for (const code of batch.codes) {
		const key = trimmedCode(code);
		const run = replExamples.ran.get(key);
		if (run?.batch === batch.id && run.state !== state) {
			replExamples.ran.set(key, { ...run, time, state, started: state === 'running' ? time : undefined });
		}
	}
	runsChanged();
}

/** Sends `code`, that of `batch`, to the terminal of the Julia REPL, which is free. */
async function sendBatch(batch: IReplBatch, code: string, terminal: IReplTerminal | undefined, commandService: ICommandService): Promise<void> {
	batch.text = plainText(code);
	batch.time = Date.now();
	if (batch.codes.length === 1) {
		markBatch(batch, 'running');
	}
	if (!terminal?.reports) {
		finishBatch(batch, 'untracked');
	}
	// As a paste, so the REPL reads all of it before running any: typed, what comes while a slow line runs can be lost.
	// Before it, the keys by which PollisDB (PollisDB.jl, TO_JULIA) takes the REPL from another mode, pkg> say, to
	// julia>, where the paste runs; a Julia without PollisDB ignores them.
	const toJulia = '\u001b[69~';
	const text = isWindows ? toJulia + code + '\n' : `${toJulia}\u001b[200~${code}\n\u001b[201~`;
	// To the terminal the code was meant for: after a wait, another may be the active one
	await commandService.executeCommand(SEND_TO_TERMINAL_COMMAND_ID, batch.terminal, text);
}

/** The command that sends a text, as it is, to the terminal of an id (replRuns.contribution.ts). */
export const SEND_TO_TERMINAL_COMMAND_ID = '_pollis.model.sendToTerminal';

/**
 * The command that gives a terminal, by its id, or else the active one, to which code sent to the Julia REPL goes, and
 * whether it says how its commands end (replRuns.contribution.ts).
 */
export const REPL_TERMINAL_COMMAND_ID = '_pollis.model.replTerminal';

/** A terminal code is sent to, whether it says how its commands end, whether Julia says it runs code, whether the terminal shows a command still running, and, for one that says it, whether its prompt is shown. */
export interface IReplTerminal {
	readonly id: number | undefined;
	readonly reports: boolean;
	readonly evaluating?: boolean;
	readonly running?: boolean;
	readonly atPrompt?: boolean;
}

/**
 * What became of the code of a box sent to a REPL: running; waiting for the code before it in the same run, as
 * `Pollis.run_first` says (`noteRunPart`); run without an error; stopped with an error; not run, since the code before
 * it in the same run stopped with an error; not finished, since the REPL was stopped or restarted while it ran; ended in
 * a way that was not followed (`unknown`); or sent to a terminal that does not say how its commands end (`untracked`).
 */
type ReplRunState = 'running' | 'waiting' | 'ran' | 'failed' | 'skipped' | 'stopped' | 'unknown' | 'untracked';

/**
 * The code of a box sent to a REPL: when it was sent, or ended, what became of it, its run, the terminal it went to,
 * and when it started, when that is known: code sent alone, or a part of `Pollis.run_first` that said so.
 */
interface IReplRun {
	readonly time: number;
	readonly state: ReplRunState;
	readonly batch: number;
	terminal?: number;
	readonly started?: number;
	/** Which run of the code it is in the Julia REPL's session, 1 for the first, whose time holds the compilation. */
	readonly round?: number;
}

/**
 * Code sent to a REPL in one go, followed through the commands its terminal says it has finished (shell integration,
 * OSC 633): the code of the boxes it runs, in order, the text sent, and how far the commands finished have come in it.
 */
interface IReplBatch {
	readonly id: number;
	readonly repl: 'julia' | 'duckdb';
	readonly codes: readonly string[];
	/** A part of the text, by which the batch is known before it is sent. */
	readonly expected: string;
	/** The text sent, once sent. */
	text: string | undefined;
	/** Whether it is on its way to the Julia REPL, where it may wait for the code before it. */
	queued?: boolean;
	/** The terminal it went to; undefined, any. */
	terminal: number | undefined;
	time: number;
	cursor: number;
	/** The code that stopped with an error, 0 for the first, from the exit code of `Pollis.run_first` (Pollis.jl). */
	failedPart: number | undefined;
	/** Whether another of its commands stopped with an error. */
	failed: boolean;
}

/**
 * The Code Examples the Julia REPL has run, in its current session (`language-julia.replSession`, new at each restart),
 * the code of the steps each Time Arrow panel has run, and the code of every box sent to it (`ran`), which the code
 * boxes mark; `version` counts its changes.
 */
let replExamples = { session: 0, codes: new Set<string>(), steps: new Map<string, readonly (string | undefined)[]>(), ran: new Map<string, IReplRun>(), version: 0 };

/** The queries sent to the DuckDB REPL, kept while the duckdb> terminal they went to is open; a restart of the Julia REPL leaves them. */
const duckdbRuns = new Map<string, IReplRun>();

/** The code sent to the REPLs whose end is not known yet, in the order sent. */
let pendingBatches: IReplBatch[] = [];
let batchCount = 0;

/** What posts the marks to each open page. */
const replRunsPages = new Set<() => void>();

/** The place of the live runs of the panels, which go to no terminal, among the terminals of the batches. */
const LIVE_RUN = -1;

const trimmedCode = (code: string) => code.replace(/\s+$/, '');
const plainText = (text: string) => text.replace(/\r\n?/g, '\n');
/** Code as a REPL's command line may give it back: the Julia REPL turns the tabs of what is pasted into spaces and unindents it, so every run of white space counts as one space. */
const commandText = (text: string) => text.replace(/\s+/g, ' ').trim();

function runsChanged(): void {
	replExamples.version++;
	for (const post of replRunsPages) {
		post();
	}
}

function newBatch(repl: 'julia' | 'duckdb', codes: readonly string[], expected: string): IReplBatch {
	const batch: IReplBatch = { id: ++batchCount, repl, codes, expected: plainText(expected), text: undefined, terminal: undefined, time: Date.now(), cursor: 0, failedPart: undefined, failed: false };
	pendingBatches.push(batch);
	return batch;
}

/**
 * Record `codes` as sent now to a REPL, in one go whose text holds `expected`, and tell the pages, whose code boxes show
 * them running; the codes of a batch of several Julia codes wait until `Pollis.run_first` says which part runs
 * (`noteRunPart`), so that only that one shows running.
 */
function recordReplRuns(repl: 'julia' | 'duckdb', codes: readonly string[], expected: string): IReplBatch {
	const batch = newBatch(repl, codes, expected);
	const runs = repl === 'julia' ? replExamples.ran : duckdbRuns;
	const state: ReplRunState = repl === 'julia' && codes.length > 1 ? 'waiting' : 'running';
	for (const code of codes) {
		const key = trimmedCode(code);
		runs.set(key, { time: batch.time, state, batch: batch.id, round: (runs.get(key)?.round ?? 0) + 1, ...(codes.length === 1 ? { started: batch.time } : {}) });
	}
	runsChanged();
	return batch;
}

/**
 * The end of a batch: each of its codes ran, or failed, or was not run, as its commands said (`followed`); or it ended
 * in a way that was not followed (`unknown`), or went to a terminal that does not say how its commands end
 * (`untracked`). The Julia REPL forgets a code that stopped with an error, or did not run, so that it runs again before
 * what needs it.
 */
function finishBatch(batch: IReplBatch, end: 'followed' | 'unknown' | 'untracked'): void {
	pendingBatches = pendingBatches.filter(b => b !== batch);
	const runs = batch.repl === 'julia' ? replExamples.ran : duckdbRuns;
	const now = Date.now();
	batch.codes.forEach((code, part) => {
		const key = trimmedCode(code);
		const run = runs.get(key);
		if (run?.batch !== batch.id) {
			return;
		}
		// A part `Pollis.run_first` has said ran keeps that, when the terminal lost the end of the batch, as when it was
		// cleared while it ran
		const state: ReplRunState = batch.failedPart !== undefined
			? (part < batch.failedPart ? 'ran' : part === batch.failedPart ? 'failed' : 'skipped')
			: batch.failed ? 'failed' : end === 'followed' || run.state === 'ran' ? 'ran' : end;
		// A part already marked as run when the next one started keeps that time, the end of its own run, not the batch's
		const ended = (state === 'ran' || state === 'failed') && run.state !== 'ran';
		// A part not run, as the one before it stopped, is not counted as a run
		runs.set(key, { ...run, time: ended ? now : run.time, state, ...(state === 'skipped' && run.round ? { round: run.round - 1 } : {}) });
		if (batch.repl === 'julia' && (state === 'failed' || state === 'skipped')) {
			replExamples.codes.delete(code);
			for (const [panel, steps] of replExamples.steps) {
				const index = steps.indexOf(code);
				if (index >= 0) {
					replExamples.steps.set(panel, steps.slice(0, index));
				}
			}
		}
	});
	runsChanged();
}

/**
 * A command the terminal `terminal` has finished, with its command line and exit code, and when it started
 * (replRuns.contribution.ts): a part of the code of a batch, which a terminal runs in the order sent, so that the batches
 * sent to it before are over, as are all of them at a command of none, typed, say. A command of `Pollis.run_first`
 * exits with the number of the code that stopped; another, with 1 for an error.
 */
export function noteTerminalCommand(terminal: number, commandLine: string, exitCode: number | undefined, started: number): void {
	const line = commandText(commandLine);
	if (!line) {
		return;
	}
	const batches = pendingBatches.filter(b => b.text !== undefined && (b.terminal === undefined || b.terminal === terminal));
	// Queries sent together, as the duckdb> terminal opens, are on the screen one under the other before the first runs:
	// its command line may be given with those of the others after it
	const rest = (b: IReplBatch) => commandText(b.text!).slice(b.cursor).trim();
	const withOthers = (b: IReplBatch) => b.repl === 'duckdb' && line.startsWith(`${rest(b)} `);
	const index = batches.findIndex(b => commandText(b.text!).indexOf(line, b.cursor) >= 0 || withOthers(b));
	if (index < 0) {
		for (const b of batches) {
			if (b.terminal === terminal && b.time < started) {
				finishBatch(b, 'unknown');
			}
		}
		return;
	}
	const batch = batches[index];
	for (const b of batches.slice(0, index)) {
		if (b.terminal === batch.terminal) {
			finishBatch(b, 'unknown');
		}
	}
	const text = commandText(batch.text!);
	batch.cursor = withOthers(batch) ? text.length : text.indexOf(line, batch.cursor) + line.length;
	if (exitCode) {
		if (batch.repl === 'julia' && line.startsWith('Pollis.run_first(') && exitCode <= batch.codes.length) {
			batch.failedPart = exitCode - 1;
		} else {
			batch.failed = true;
		}
	}
	if (!text.slice(batch.cursor).trim()) {
		finishBatch(batch, 'followed');
	}
}

/**
 * The command that `Pollis.run_first` (Pollis.jl) reaches through the notification `pollis/runPart` of the Julia
 * extension as part `part` of its `total` parts starts (from 1).
 */
export const REPL_RUN_PART_COMMAND_ID = '_pollis.model.replRunPart';

/**
 * Part `part` of the `total` parts of the Julia batch running starts, those before it having run without an error: they
 * are marked run, it running, and those after it waiting, so that a page shows which step is running. Part `total` + 1
 * is the end of the batch, all of its parts run without an error: the batch is over, whatever the terminal says of it
 * later. The batch is the first sent to the Julia REPL not yet over with that many parts, as the REPL runs them in the
 * order sent.
 */
export function noteRunPart(part: number, total: number): void {
	const batch = pendingBatches.find(b => b.repl === 'julia' && b.text !== undefined && b.terminal !== LIVE_RUN && b.codes.length === total);
	if (!batch || part < 1 || part > total + 1) {
		return;
	}
	if (part === total + 1) {
		finishBatch(batch, 'followed');
		return;
	}
	const now = Date.now();
	batch.codes.forEach((code, index) => {
		const key = trimmedCode(code);
		const run = replExamples.ran.get(key);
		if (run?.batch !== batch.id) {
			return;
		}
		const state: ReplRunState = index + 1 < part ? 'ran' : index + 1 === part ? 'running' : 'waiting';
		if (state === 'running' && run.started === undefined) {
			replExamples.ran.set(key, { ...run, time: now, state, started: now });
		} else if (run.state !== state) {
			replExamples.ran.set(key, { ...run, time: state === 'ran' ? now : run.time, state });
		}
	});
	runsChanged();
}

/**
 * Batches never sent within a few seconds, as when the Julia REPL did not start: forgotten. A batch waits, and runs, for
 * as long as it takes.
 */
function settleBatches(): void {
	const now = Date.now();
	for (const batch of [...pendingBatches]) {
		if (batch.text === undefined && !batch.queued && now - batch.time >= 5000) {
			pendingBatches = pendingBatches.filter(b => b !== batch);
			const runs = batch.repl === 'julia' ? replExamples.ran : duckdbRuns;
			for (const code of batch.codes) {
				if (runs.get(trimmedCode(code))?.batch === batch.id) {
					runs.delete(trimmedCode(code));
				}
			}
			runsChanged();
		}
	}
}

/**
 * Forget the queries of the duckdb> terminals closed since they were sent, but for those still running, which did
 * not finish.
 */
async function followDuckDBTerminals(commandService: ICommandService): Promise<void> {
	const open = new Set(await commandService.executeCommand<number[]>(DUCKDB_TERMINALS_COMMAND_ID) ?? []);
	let changed = false;
	pendingBatches = pendingBatches.filter(batch => batch.repl !== 'duckdb' || batch.terminal === undefined || open.has(batch.terminal));
	for (const [code, run] of duckdbRuns) {
		if (run.terminal !== undefined && !open.has(run.terminal)) {
			if (run.state === 'running') {
				duckdbRuns.set(code, { time: run.time, state: 'stopped', batch: run.batch });
			} else {
				duckdbRuns.delete(code);
			}
			changed = true;
		}
	}
	if (changed) {
		runsChanged();
	}
}

/**
 * The code of the boxes sent to the Julia REPL in its session, and the queries sent to the DuckDB REPL, with what became
 * of each and when, for the marks of a page's code boxes.
 */
function replRunsMessage(): { command: 'replRuns'; ran: { code: string; time: number; state: ReplRunState; repl: 'julia' | 'duckdb'; started?: number; round?: number }[] } {
	return {
		command: 'replRuns',
		ran: [
			...[...replExamples.ran].map(([code, run]) => ({ code, time: run.time, state: run.state, repl: 'julia' as const, started: run.started, round: run.round })),
			...[...duckdbRuns].map(([code, run]) => ({ code, time: run.time, state: run.state, repl: 'duckdb' as const, started: run.started })),
		],
	};
}

/**
 * Keep the marks of a page's code boxes as the REPLs are: what the Julia REPL and the DuckDB REPL have been sent and
 * what became of it, sent when the page asks (`replRunsWanted`) and at each change, and again when the Julia REPL
 * restarts or a duckdb> terminal closes, which takes their marks away. The REPLs are looked at every few seconds once
 * something has run.
 */
export function createReplRunsWiring(webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: unknown }> }, disposables: DisposableStore, commandService: ICommandService): void {
	const post = () => webview.postMessage(replRunsMessage());
	replRunsPages.add(post);
	disposables.add(toDisposable(() => replRunsPages.delete(post)));
	disposables.add(webview.onMessage(event => {
		const message = event.message;
		if (typeof message === 'object' && message !== null && (message as { command?: unknown }).command === 'replRunsWanted') {
			post();
		}
	}));
	disposables.add(new IntervalTimer()).cancelAndSet(async () => {
		if (replExamples.ran.size) {
			await followReplSession(commandService);
		}
		if (duckdbRuns.size) {
			await followDuckDBTerminals(commandService);
		}
		if (pendingBatches.length) {
			settleBatches();
		}
	}, 3000, mainWindow);
}

/**
 * The code to send for a `runCode` message. A Next Step sends the Code Example of its tab as `setup`,
 * since it uses its results: a new file, notebook or Pluto notebook, which starts empty, gets the
 * example and then the step; the Julia REPL gets a `Pollis.run_first` call (Pollis.jl), which runs the
 * example, then the step, and stops if the example fails, unless this REPL session has run the example
 * as it is now. The webview is told when the example goes first, to say so. A message without `setup`
 * is a Code Example itself, recorded when it goes to the REPL.
 */
export async function withExampleFirst(msg: { code: string; setup?: string; target: string }, webview: { postMessage(message: unknown): void }, commandService: ICommandService): Promise<string> {
	if (msg.target !== 'juliaRepl') {
		if (!msg.setup) { return msg.code; }
		webview.postMessage({ command: 'exampleFirst', target: msg.target });
		return `${msg.setup}\n\n${msg.code}`;
	}
	// Started now, so that the session is the one the code goes to (a restart is a new session).
	if (!await commandService.executeCommand<boolean>('language-julia.startREPL')) { return msg.code; }
	await followReplSession(commandService);
	if (!msg.setup) {
		replExamples.codes.add(msg.code);
		recordReplRuns('julia', [msg.code], msg.code);
		return msg.code;
	}
	if (replExamples.codes.has(msg.setup)) {
		recordReplRuns('julia', [msg.code], msg.code);
		return msg.code;
	}
	replExamples.codes.add(msg.setup);
	webview.postMessage({ command: 'exampleFirst', target: msg.target });
	const code = `Pollis.run_first(${juliaRawString(msg.setup)}, ${juliaRawString(msg.code)})`;
	recordReplRuns('julia', [msg.setup, msg.code], code);
	return code;
}

/** Forget what the Julia REPL has run when it is another session, but for the code still running, which did not finish. */
async function followReplSession(commandService: ICommandService): Promise<void> {
	const session = await commandService.executeCommand<number>('language-julia.replSession') ?? 0;
	if (replExamples.session !== session) {
		const stopped = [...replExamples.ran].filter(([, run]) => run.state === 'running' || run.state === 'waiting').map(([code, run]): [string, IReplRun] => [code, { time: run.time, state: 'stopped', batch: run.batch }]);
		replExamples = { session, codes: new Set(), steps: new Map(), ran: new Map(stopped), version: replExamples.version };
		pendingBatches = pendingBatches.filter(batch => batch.repl !== 'julia');
		runsChanged();
	}
}

/** A `runCode` message of a Time Arrow panel with code in its steps. */
export interface IStepsRunMessage {
	readonly code: string;
	readonly target: string;
	/** The code of each step before this one, and of an action's own step, with the number of the step (3, or 2.1 of a sub-step), or the title of a Wild panel's section or card. */
	readonly before: readonly { readonly step: number | string; readonly code: string }[];
	/** Whether `code` is a step's own code, which the later steps need, rather than an action or a Next Step. */
	readonly stepCode?: boolean;
	/** What Julia calls `code`: `Step 6`, an action's label, `this Next Step`. */
	readonly name: string;
	/** The box it was sent from, to say under it which steps go first. */
	readonly box: string;
	/** Whether the panel's code runs in another order than that of the page, so that the steps before this one are counted, not named from one to another. */
	readonly scattered?: boolean;
}

/** The steps before a step from the first that the Julia REPL has not run as it is now, recorded as run by it, with the step itself, in the session it is in. */
function stepsNotRun(msg: Pick<IStepsRunMessage, 'code' | 'before' | 'stepCode'>, panelId: string): IStepsRunMessage['before'] {
	const ran = replExamples.steps.get(panelId) ?? [];
	const changed = msg.before.findIndex((before, index) => ran[index] !== before.code);
	const first = changed < 0 ? msg.before.length : changed;
	if (first < msg.before.length || msg.stepCode) {
		replExamples.steps.set(panelId, [...msg.before.map(before => before.code), ...(msg.stepCode ? [msg.code] : [])]);
	}
	return msg.before.slice(first);
}

/** A step beside a live box: `follows`, the places of the pieces before it whose change changes its result, counted from 0 through the steps before the box, the box when its code is a step's own, and the steps after it. */
interface ILiveStep {
	readonly step: number | string;
	readonly code: string;
	readonly follows: readonly number[];
}

/** What a live box runs, with the steps before it and after it. */
export interface ILiveStepsMessage {
	readonly code: string;
	readonly box: string;
	readonly stepCode: boolean;
	readonly before: readonly ILiveStep[];
	readonly after: readonly ILiveStep[];
}

/**
 * The steps before a live box to run first: those that the Julia REPL has not run as they are now, and those that follow
 * one that runs again. The others stay as they ran, a slow one that has no use for the input that changed too; and the
 * steps after them that follow what runs are to run again when they are next needed.
 */
function liveStepsNotRun(msg: ILiveStepsMessage, panelId: string): readonly ILiveStep[] {
	const ran = replExamples.steps.get(panelId) ?? [];
	// The places of what runs now, or is made old by it
	const changed = new Set<number>();
	const before = msg.before.filter((step, place) => {
		const runs = ran[place] !== step.code || step.follows.some(other => changed.has(other));
		if (runs) {
			changed.add(place);
		}
		return runs;
	});
	const steps: (string | undefined)[] = msg.before.map(step => step.code);
	if (msg.stepCode) {
		changed.add(steps.length);
		steps.push(msg.code);
	}
	for (const step of msg.after) {
		const place = steps.length;
		if (step.follows.some(other => changed.has(other))) {
			changed.add(place);
		}
		steps.push(changed.has(place) ? undefined : ran[place]);
	}
	replExamples.steps.set(panelId, steps);
	return before;
}

/** A live run of a code box of a panel, which goes to no terminal: the code to run first, the REPL's session, and `end`, called with the piece that stopped with an error, 1 for the first, 0 for none, or nothing when the REPL stopped. */
export interface ILiveRun {
	readonly before: IStepsRunMessage['before'];
	readonly session: number;
	end(failed?: number): void;
}

/** The code the last live run of each box ran, by the panel and the box, whose marks go with the next one: the values a slider passes through leave none. */
const liveCodes = new Map<string, readonly string[]>();

/**
 * Starts a live run of the code of a box, as `withStepsFirst` starts one in the terminal: the Julia REPL is started
 * without taking the focus, and the steps before the box that have to run again go first. Undefined when no REPL runs.
 */
export async function startLiveRun(msg: ILiveStepsMessage, panelId: string, commandService: ICommandService): Promise<ILiveRun | undefined> {
	if (!await commandService.executeCommand<boolean>('language-julia.pollisStartQuietly')) {
		return undefined;
	}
	await followReplSession(commandService);
	const before = liveStepsNotRun(msg, panelId);
	const codes = [...before.map(step => step.code), msg.code];
	const box = `${panelId}\n${msg.box}`;
	const passed = liveCodes.get(box) ?? [];
	liveCodes.set(box, [...msg.before.map(step => step.code), msg.code]);
	const kept = new Set([...liveCodes.values()].flat().map(trimmedCode));
	for (const code of passed) {
		if (!kept.has(trimmedCode(code))) {
			replExamples.ran.delete(trimmedCode(code));
		}
	}
	const batch = recordReplRuns('julia', codes, msg.code);
	batch.text = plainText(msg.code);
	batch.terminal = LIVE_RUN;
	return {
		before,
		session: replExamples.session,
		end: failed => {
			batch.failedPart = failed ? failed - 1 : undefined;
			finishBatch(batch, failed === undefined ? 'unknown' : 'followed');
		},
	};
}

/** Where the Julia REPL finds the code of a run of several steps, written to a file: in `~/.pollis/repl`. */
export interface IRunFileTarget {
	readonly fileService: IFileService;
	readonly pathService: IPathService;
}

/**
 * The code to send for a step of a Time Arrow panel, which uses the results of the steps before it: a new file,
 * notebook or Pluto notebook gets all of them, then the code. The Julia REPL gets only those from the first step it
 * has not run as it is now, so that a later input, as a threshold, does not run a slow earlier step again. A step run
 * by itself leaves the steps after it to be run again. With `runFile`, the `Pollis.run_first` call of several steps
 * goes to a file the REPL reads, so that the REPL shows one short line in place of all their code.
 */
export async function withStepsFirst(msg: IStepsRunMessage, panelId: string, webview: { postMessage(message: unknown): void }, commandService: ICommandService, runFile?: IRunFileTarget): Promise<string> {
	const repl = msg.target === 'juliaRepl';
	let steps = msg.before;
	if (repl) {
		if (!await commandService.executeCommand<boolean>('language-julia.startREPL')) { return msg.code; }
		await followReplSession(commandService);
		steps = stepsNotRun(msg, panelId);
	}
	if (!steps.length) {
		if (repl) {
			recordReplRuns('julia', [msg.code], msg.code);
		}
		return msg.code;
	}
	const from = steps[0].step;
	const to = steps[steps.length - 1].step;
	webview.postMessage({ command: 'stepsFirst', target: msg.target, box: msg.box, from, to, count: steps.length });
	const setup = steps.map(before => before.code).join('\n\n');
	if (!repl) { return withoutRepeatedImports(`${setup}\n\n${msg.code}`); }
	// A step is named by its number (3, 2.1), or, on a Wild panel, by the title of its section or card
	const numbered = /^\d/.test(String(from));
	// The section of this code too, when the code before it is there: then the pieces are counted
	const own = !numbered && from === to && from === msg.name;
	const name = (msg.scattered || own) && steps.length > 1 ? `${steps.length} other pieces of code` : own ? 'another piece of code' : numbered ? (from === to ? `Step ${from}` : `Steps ${from} to ${to}`) : (from === to ? String(from) : `${from} to ${to}`);
	// Each step a piece of its own, so that the REPL says which one stopped with an error (Pollis.RunError)
	const call = `Pollis.run_first([${steps.map(before => juliaRawString(before.code)).join(', ')}], ${juliaRawString(msg.code)}; first = ${juliaRawString(name)}, then = ${juliaRawString(msg.name)})`;
	const code = runFile ? await runFirstFromFile(call, runFile) ?? call : call;
	recordReplRuns('julia', [...steps.map(before => before.code), msg.code], code);
	return code;
}

/**
 * `Pollis.run_first(file)`, which reads the call `call` from `file`, written now in `~/.pollis/repl` under a name of its
 * own, and removes it; or nothing when it cannot be written, for the call to be sent as it is.
 */
async function runFirstFromFile(call: string, target: IRunFileTarget): Promise<string | undefined> {
	try {
		const file = joinPath(await target.pathService.userHome(), '.pollis', 'repl', `run-first-${Date.now()}-${++runFileCount}.jl`);
		await target.fileService.writeFile(file, VSBuffer.fromString(call));
		return `Pollis.run_first(${juliaRawString(file.fsPath)})`;
	} catch {
		return undefined;
	}
}
let runFileCount = 0;

/** Code joined from several steps, each `using` or `import` line at the start of a line kept only where it first comes. */
function withoutRepeatedImports(code: string): string {
	const seen = new Set<string>();
	return code.split('\n').filter(line => {
		if (!/^(?:using|import)\s/.test(line)) {
			return true;
		}
		const statement = line.replace(/\s*#.*$/, '').trim();
		if (seen.has(statement)) {
			return false;
		}
		seen.add(statement);
		return true;
	}).join('\n');
}

/** `text` as a Julia `raw"..."` literal: each quote escaped, and the backslashes before it or at the end doubled. */
function juliaRawString(text: string): string {
	return 'raw"' + text.replace(/(?<slashes>\\*)"/g, '$<slashes>$<slashes>\\"').replace(/(?<slashes>\\+)$/, '$<slashes>$<slashes>') + '"';
}

/**
 * The `Pollis.packages(...)` call (Pollis.jl, defined in every Pollis REPL and notebook kernel) that
 * installs whichever of the packages the running Julia cannot load, and does nothing when all are
 * there. Julia itself decides what is missing, so it is exact for whatever environment is active. A
 * package with a Powered-by link is passed with it, for when no registry has it; forks always come
 * from their link. A package with a `minimum` version is upgraded when an older one is installed.
 */
function juliaPackageCheck(packages: ReadonlyArray<{ readonly name: string; readonly github?: string; readonly fork?: boolean; readonly minimum?: string }>): string {
	const names = packages.map(p => p.github ? `"${juliaPackageName(p.name)}" => "${p.github}"` : `"${juliaPackageName(p.name)}"`);
	const forks = packages.filter(p => p.fork).map(p => `"${juliaPackageName(p.name)}"`);
	// Only a version Julia reads, so that the line cannot carry anything else
	const minimum = packages.filter(p => p.minimum && /^\d+\.\d+\.\d+$/.test(p.minimum)).map(p => `"${juliaPackageName(p.name)}" => "${p.minimum}"`);
	const keywords = [
		...(forks.length ? [`forks = [${forks.join(', ')}]`] : []),
		...(minimum.length ? [`minimum = [${minimum.join(', ')}]`] : []),
	];
	return `Pollis.packages(${names.join(', ')}${keywords.length ? `; ${keywords.join(', ')}` : ''})`;
}

/**
 * Install the given packages (display names accepted) in the Julia REPL with `Pollis.packages`: a
 * registered package by name, an unregistered one or a fork from its Powered-by link.
 */
export async function installJuliaPackages(packages: ReadonlyArray<{ readonly name: string; readonly github?: string; readonly fork?: boolean; readonly minimum?: string }>, commandService: ICommandService, environment?: IJuliaEnvironmentRequest): Promise<void> {
	if (!packages.length) { return; }
	await sendToJuliaRepl(juliaPackageCheck(packages), commandService, environment);
}

/** Reusable wiring for the Powered-by package install-status indicator. */
export interface IPackageStatusWiring {
	/** Post current install status to the webview; resolves true if every package is installed. */
	postStatus(): Promise<boolean>;
	/** Re-post status every 5s (up to ~6 min) until all installed — Pkg.add rewrites Project.toml on completion. */
	scheduleRecheck(attempt?: number): void;
	/** Handle the webview's `installPackages` message: install the missing packages, then poll to flip the icon green. */
	handleInstall(): Promise<void>;
	/**
	 * The code to send to a runCode target: for an executing one (juliaRepl / notebook), code with a `using` or
	 * an `import` gets a first line that installs the missing packages (see `juliaPackageCheck`); otherwise
	 * the code is unchanged. `runs` is the code that runs, when `code` only reads it from a file (`Pollis.run_first`).
	 */
	withPackageCheck(code: string, target: string | undefined, runs?: string): string;
}

/**
 * Build the package install-status wiring shared by every TOML/scaffold webview. Each handler calls
 * `postStatus()` once in its open `setTimeout`, routes the `installPackages` message to `handleInstall()`,
 * and sends `withPackageCheck(code, target)` from its `runCode` case. Detection is silent (reads
 * Project.toml — see `checkJuliaPackagesInstalled`); no Julia is run until the user opts in.
 */
export function createPackageStatusWiring(
	webview: { postMessage(message: unknown): void },
	disposables: DisposableStore,
	packages: readonly IModelPackage[],
	requires: readonly string[],
	fileService: IFileService,
	pathService: IPathService,
	commandService: ICommandService,
	workspaceContextService: IWorkspaceContextService,
	environment?: () => IJuliaEnvironmentRequest,
): IPackageStatusWiring {
	const packageDisplayNames = [...new Set([...packages.map(p => p.name), ...requires])];
	// The packages of the Julia environment chosen on the panel, when it chose one; otherwise those of the shared environment
	const check = async () => checkJuliaPackagesInstalled(packageDisplayNames, fileService, pathService, workspaceContextService, await environmentFolder(environment?.(), commandService));
	const postStatus = async (): Promise<boolean> => {
		const { statuses, env } = await check();
		webview.postMessage({ command: 'packageStatus', statuses, env });
		return statuses.every(s => s.installed);
	};
	let rechecking = false;
	const scheduleRecheck = (attempt: number = 0): void => {
		// One poll at a time: each run of the code would otherwise start another.
		if (attempt === 0 && rechecking) { return; }
		if (attempt > 72) { rechecking = false; return; } // ~6 minutes at 5s intervals
		rechecking = true;
		disposables.add(disposableTimeout(async () => {
			const allInstalled = await postStatus();
			if (allInstalled) { rechecking = false; } else { scheduleRecheck(attempt + 1); }
		}, 5000));
	};
	const missingPackages = async (): Promise<Array<{ name: string; github?: string; fork?: boolean; minimum?: string }>> => {
		const { statuses } = await check();
		// A fork may already be present from the registry, so it is always (re)added from its link when anything is installed
		const anyMissing = statuses.some(s => !s.installed);
		return statuses.filter(s => !s.installed || (anyMissing && packages.some(p => p.name === s.name && p.fork))).map(s => {
			const pkg = packages.find(p => p.name === s.name);
			return { name: s.name, github: pkg?.github, fork: pkg?.fork, minimum: pkg?.minimum };
		});
	};
	const handleInstall = async (): Promise<void> => {
		await installJuliaPackages(await missingPackages(), commandService, environment?.());
		scheduleRecheck(0);
	};
	const withPackageCheck = (code: string, target: string | undefined, runs = code): string => {
		// Only the targets that actually execute code need the packages present, and only for code that loads
		// packages: before every step of a panel, the line would look like installing them again.
		if ((target !== 'juliaRepl' && target !== 'notebook') || !packageDisplayNames.length || !/\b(?:using|import)\b/.test(runs)) { return code; }
		// Pkg.add rewrites Project.toml when it finishes, so poll to flip the indicator green.
		scheduleRecheck(0);
		return juliaPackageCheck(packageDisplayNames.map(name => {
			const pkg = packages.find(p => p.name === name);
			return { name, github: pkg?.github, fork: pkg?.fork, minimum: pkg?.minimum };
		})) + '\n' + code;
	};
	return { postStatus, scheduleRecheck, handleInstall, withPackageCheck };
}

/** One credential field of a provider (a provider may need several, e.g. Kaggle username + key). */
export interface IApiKeyField {
	/** Secret Storage key, e.g. `pollis.apiKey.alphavantage`. */
	readonly secretKey: string;
	/** Julia environment variable the package reads, e.g. `ALPHA_VANTAGE_API_KEY`. */
	readonly envVar: string;
	/** Input prompt for this field, e.g. `Alpha Vantage API key` or `Kaggle username`. */
	readonly prompt: string;
	/** The field's own name on the Credentials line, e.g. `Google Maps key`: when every field of a provider has one, each is a service of its own. */
	readonly label?: string;
	/** Mask the input (default true); set false for non-secret fields like a username. */
	readonly password?: boolean;
}

/** A provider that requires a free API key / token / credentials. */
export interface IApiKeyProvider {
	/** Human label, e.g. `Alpha Vantage`, `Hugging Face`, `Kaggle`. */
	readonly label: string;
	/** Noun shown in the indicator: `API key` (default), `token`, `credentials`. */
	readonly noun?: string;
	/** One or more credential fields; all must be present for the provider to count as configured. */
	readonly fields: IApiKeyField[];
}

/** Reusable wiring for the Credentials line below Powered by: stores credentials in VS Code Secret Storage. */
export interface IApiKeyWiring {
	/** Post whether each field is saved to the webview; resolves true if all are. */
	postStatus(): Promise<boolean>;
	/** Prompt for each field (masked), or for the field at index `field` only, and store it securely, then re-post status. */
	handleSet(field?: number): Promise<void>;
	/** Delete every stored field, or the field at index `field` only, then re-post status. */
	handleClear(field?: number): Promise<void>;
	/** For an executing `juliaRepl` run, the `ENV[...] = "...";` lines to inject (empty if none/target). */
	replPrefix(target: string | undefined): Promise<string>;
}

/** One name on the Credentials line of a page: a service, set, changed and cleared as a whole. */
interface ICredentialEntry {
	/** The service's name, e.g. `FRED`, `Kaggle`, `Google Maps key`. */
	readonly name: string;
	/** The provider's field this entry stands for, or undefined when it stands for all of them. */
	readonly field: number | undefined;
	/** Whether every field of the entry is stored. */
	readonly hasKey: boolean;
	/** What the entry needs, whether it is set, where it is saved and how it is protected. */
	readonly tooltip: string;
}

/** Where Secret Storage keeps a credential on this system, and how it is protected. */
function credentialStorageText(storageType: ISecretStorageService['type']): string {
	if (storageType === 'in-memory') {
		return localize('pollis.credentials.inMemory', "Kept in memory only, since this system offers no encrypted storage: it is lost when Pollis closes.");
	}
	if (isMacintosh) {
		return localize('pollis.credentials.mac', "Saved in Pollis's secret storage, in the state database of its user data folder, encrypted with a key kept in the macOS Keychain.");
	}
	if (isWindows) {
		return localize('pollis.credentials.windows', "Saved in Pollis's secret storage, in the state database of its user data folder, encrypted with Windows Data Protection for your Windows account.");
	}
	return localize('pollis.credentials.linux', "Saved in Pollis's secret storage, in the state database of its user data folder, encrypted with a key kept in the system keyring (GNOME Keyring or KWallet).");
}

/**
 * The names of a provider on the Credentials line: one for each field when every field has its own
 * `label` (separate services, e.g. a Google Maps key and an ArcGIS key), otherwise one for the
 * provider (one service needing several fields, e.g. a Kaggle username and key).
 */
function credentialEntries(provider: IApiKeyProvider, stored: readonly boolean[], storageType: ISecretStorageService['type']): ICredentialEntry[] {
	const storage = credentialStorageText(storageType);
	const tooltip = (name: string, indexes: readonly number[]): string => {
		const hasKey = indexes.every(index => stored[index]);
		const lines = [hasKey
			? localize('pollis.credentials.set', "{0}: set. Change replaces it; clear deletes it.", name)
			: localize('pollis.credentials.notSet', "{0}: not set. Click to enter it.", name)];
		for (const index of indexes) {
			const field = provider.fields[index];
			lines.push(stored[index]
				? localize('pollis.credentials.fieldSet', "Needs {0}: set, read by Julia as ENV[\"{1}\"].", field.prompt, field.envVar)
				: localize('pollis.credentials.fieldNotSet', "Needs {0}: not set, read by Julia as ENV[\"{1}\"].", field.prompt, field.envVar));
		}
		lines.push(storage, localize('pollis.credentials.repl', "Pollis sets it in the Julia REPL when the page's code runs there; the code itself never contains it."));
		return lines.join('\n');
	};
	const all = provider.fields.map((_, index) => index);
	if (provider.fields.length > 1 && provider.fields.every(f => f.label)) {
		return provider.fields.map((f, index) => {
			const name = f.label ?? provider.label;
			return { name, field: index, hasKey: stored[index], tooltip: tooltip(name, [index]) };
		});
	}
	return [{ name: provider.label, field: undefined, hasKey: all.every(index => stored[index]), tooltip: tooltip(provider.label, all) }];
}

/**
 * Build the API-key wiring shared by webviews that need provider credentials (Alpha Vantage, FRED,
 * Hugging Face, Kaggle, …). Credentials live in VS Code Secret Storage — never in settings, generated
 * code, or saved files. Generated code reads `ENV[field.envVar]`; on a Julia REPL run the handler
 * prepends them as session env vars via `replPrefix`, so the literal values never land in a file.
 */
export function createApiKeyWiring(
	webview: { postMessage(message: unknown): void; readonly isFocused: boolean },
	provider: IApiKeyProvider,
	secretStorageService: ISecretStorageService,
	quickInputService: IQuickInputService,
	webviewService: IWebviewService,
): IApiKeyWiring {
	const noun = provider.noun ?? 'API key';
	const postStatus = async (): Promise<boolean> => {
		const values = await Promise.all(provider.fields.map(f => secretStorageService.get(f.secretKey)));
		const hasKey = values.every(v => !!v);
		const fields = provider.fields.map((f, index) => ({ label: f.label ?? f.prompt, hasKey: !!values[index] }));
		const entries = credentialEntries(provider, values.map(v => !!v), secretStorageService.type);
		webview.postMessage({
			command: 'apiKeyStatus', hasKey, label: provider.label, noun, fields, entries,
			change: localize('pollis.credentials.change', "change"),
			clear: localize('pollis.credentials.clear', "clear"),
		});
		return hasKey;
	};
	const chosen = (field: number | undefined): IApiKeyField[] => field === undefined ? provider.fields : provider.fields.slice(field, field + 1);
	const handleSet = async (fieldIndex?: number): Promise<void> => {
		// `ignoreFocusLost` keeps the prompt open while the user fetches their key from a browser or
		// another editor, but it must not linger when the user switches to another webview. Dismiss it
		// when a different webview gains focus (our own webview reporting `isFocused` is the prompt
		// returning focus to us, not a switch away).
		const activeWebviewListener = webviewService.onDidChangeActiveWebview(active => {
			if (active && !webview.isFocused) { quickInputService.cancel(); }
		});
		try {
			for (const field of chosen(fieldIndex)) {
				const masked = field.password !== false;
				// Non-secret fields (e.g. a username or contact string) pre-fill the current value so the
				// user can edit it in place. Masked secrets are never echoed back.
				const current = masked ? undefined : (await secretStorageService.get(field.secretKey)) ?? undefined;
				const prompt = masked
					? localize('pollis.apiKey.prompt', "Enter your {0} — stored securely in VS Code Secret Storage", field.prompt)
					: localize('pollis.apiKey.promptPlain', "Enter your {0} — saved in VS Code", field.prompt);
				const value = await quickInputService.input({
					password: masked,
					value: current,
					ignoreFocusLost: true,
					prompt,
					placeHolder: field.envVar,
				});
				if (value === undefined) { break; } // cancelled — keep whatever is already stored
				if (value.trim()) { await secretStorageService.set(field.secretKey, value.trim()); }
			}
		} finally {
			activeWebviewListener.dispose();
		}
		await postStatus();
	};
	const handleClear = async (field?: number): Promise<void> => {
		for (const f of chosen(field)) { await secretStorageService.delete(f.secretKey); }
		await postStatus();
	};
	const replPrefix = async (target: string | undefined): Promise<string> => {
		if (target !== 'juliaRepl') { return ''; }
		const lines: string[] = [];
		for (const field of provider.fields) {
			const value = await secretStorageService.get(field.secretKey);
			if (value) { lines.push(`ENV["${field.envVar}"] = "${value}";`); }
		}
		return lines.length ? lines.join('\n') + '\n' : '';
	};
	return { postStatus, handleSet, handleClear, replPrefix };
}

/**
 * A message from a scaffold Example Code box: `model` names a main-box tab, `step` a Next Steps
 * example (`saveExample` carries `code`, `restoreExample` does not).
 */
interface IExampleCodeMessage {
	readonly command: string;
	readonly model?: string;
	readonly step?: string;
	readonly code?: string;
	/** The name of a tab the user added (`saveAddedTab` / `removeAddedTab`). */
	readonly name?: string;
}

/**
 * Wire the Edit / Save / Restore Default buttons of a scaffold webview's code boxes.
 * Customised examples are plain Julia files in `~/.pollis/examples/<panelId>/<model>.jl` (main box
 * tabs) and `~/.pollis/examples/<panelId>/next-steps/<id>.jl` (Next Steps examples), outside the
 * application, so they survive updates, work in compiled builds and can be copied between
 * machines (e.g. a teacher handing out a set of examples). An example without a file shows the
 * generated default. Tabs the user adds to the main box are `~/.pollis/examples/<panelId>/added/<name>.jl`,
 * shown in the order they were created; removing one moves its file to the Trash.
 */
export function createExampleCodeWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: IExampleCodeMessage }> },
	disposables: DisposableStore,
	panelId: string,
	fileService: IFileService,
	pathService: IPathService,
	notificationService: INotificationService,
): void {
	const folder = URI.joinPath(pathService.userHome({ preferLocal: true }), '.pollis', 'examples', panelId);
	const stepsFolder = URI.joinPath(folder, 'next-steps');
	const addedFolder = URI.joinPath(folder, 'added');
	const isExampleId = (id: string) => /^[\w-]+$/.test(id);
	// The same rule as the webview's name box: also a safe file name on every platform
	const isAddedName = (name: string) => /^[A-Za-z0-9][\w .()-]{0,39}$/.test(name) && !/[ .]$/.test(name);
	const readAddedTabs = async (): Promise<{ name: string; code: string }[]> => {
		if (!await fileService.exists(addedFolder)) {
			return [];
		}
		const stat = await fileService.resolve(addedFolder, { resolveMetadata: true });
		const files = (stat.children ?? []).filter(c => !c.isDirectory && c.name.endsWith('.jl') && isAddedName(c.name.replace(/\.jl$/, '')));
		files.sort((a, b) => a.ctime - b.ctime);
		const tabs: { name: string; code: string }[] = [];
		for (const file of files) {
			tabs.push({ name: file.name.replace(/\.jl$/, ''), code: (await fileService.readFile(file.resource)).value.toString().replace(/\s+$/, '') });
		}
		return tabs;
	};
	const readExamples = async (dir: URI): Promise<{ [id: string]: string }> => {
		const examples: { [id: string]: string } = {};
		if (await fileService.exists(dir)) {
			const stat = await fileService.resolve(dir);
			for (const child of stat.children ?? []) {
				const id = child.name.replace(/\.jl$/, '');
				if (!child.isDirectory && child.name.endsWith('.jl') && isExampleId(id)) {
					examples[id] = (await fileService.readFile(child.resource)).value.toString().replace(/\s+$/, '');
				}
			}
		}
		return examples;
	};
	const postExamples = async (): Promise<void> => {
		webview.postMessage({ command: 'customExamples', examples: await readExamples(folder), steps: await readExamples(stepsFolder), added: await readAddedTabs() });
	};
	disposables.add(webview.onMessage(async e => {
		const msg = e.message;
		if (msg.command === 'saveAddedTab' || msg.command === 'removeAddedTab') {
			if (typeof msg.name !== 'string' || !isAddedName(msg.name)) {
				return;
			}
			const file = URI.joinPath(addedFolder, `${msg.name}.jl`);
			try {
				if (msg.command === 'saveAddedTab' && typeof msg.code === 'string') {
					await fileService.writeFile(file, VSBuffer.fromString(msg.code ? msg.code + '\n' : ''));
				} else if (msg.command === 'removeAddedTab' && await fileService.exists(file)) {
					await fileService.del(file, { useTrash: fileService.hasCapability(file, FileSystemProviderCapabilities.Trash) });
				}
			} catch (error) {
				notificationService.error(localize('pollis.exampleCode.addedTabFailed', "Could not update the tab in {0}: {1}", file.fsPath, String(error)));
			}
			await postExamples();
			return;
		}
		if (msg.command !== 'saveExample' && msg.command !== 'restoreExample') {
			return;
		}
		const id = typeof msg.step === 'string' ? msg.step : msg.model;
		if (typeof id !== 'string' || !isExampleId(id)) {
			return;
		}
		const file = URI.joinPath(typeof msg.step === 'string' ? stepsFolder : folder, `${id}.jl`);
		try {
			if (msg.command === 'saveExample' && typeof msg.code === 'string') {
				await fileService.writeFile(file, VSBuffer.fromString(msg.code + '\n'));
			} else if (msg.command === 'restoreExample' && await fileService.exists(file)) {
				await fileService.del(file, { useTrash: fileService.hasCapability(file, FileSystemProviderCapabilities.Trash) });
			}
		} catch (error) {
			notificationService.error(localize('pollis.exampleCode.saveFailed', "Could not update the example in {0}: {1}", file.fsPath, String(error)));
		}
		await postExamples();
	}));
	void postExamples();
}

/** A message from the Edit / Restore Default links on the Local Wikis and Notebook Tutorials cards. */
interface ICustomCopyMessage {
	readonly command: string;
	readonly kind?: string;
	readonly target?: string;
}

/**
 * Wire the Edit / Restore Default links on the Local Wikis and Notebook Tutorials cards of a scaffold
 * webview. Both open through the `pollis-wiki:` / `pollis-notebook:` overlays, so the first save
 * creates the customised copy in `~/.pollis/wikis/` or `~/.pollis/notebooks/` and the originals are
 * never written to. Edit (wikis only; a notebook is edited where it opens) shows the wiki's source
 * beside its preview; Restore Default deletes the copy. The webview is told which wikis and notebooks
 * are customised (`customCopies`) now and whenever one changes.
 */
export function createCustomCopyWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: ICustomCopyMessage }> },
	disposables: DisposableStore,
	wikis: IModelWiki[],
	notebooks: IModelNotebook[],
	fileService: IFileService,
	pathService: IPathService,
	editorService: IEditorService,
	commandService: ICommandService,
	notificationService: INotificationService,
): void {
	const files: { readonly [kind in CustomCopyKind]: string[] } = {
		wiki: wikis.filter(isWikiEntry).flatMap(w => w.bundled ? [w.file] : []),
		notebook: notebooks.flatMap(n => n.bundled ? [n.file] : []),
	};
	const customised = async (kind: CustomCopyKind): Promise<string[]> => {
		const result: string[] = [];
		for (const file of files[kind]) {
			if (await fileService.exists(await customCopyUri(pathService, kind, file))) {
				result.push(file);
			}
		}
		return result;
	};
	const postCustomCopies = async (): Promise<void> => {
		webview.postMessage({ command: 'customCopies', wikis: await customised('wiki'), notebooks: await customised('notebook') });
	};
	disposables.add(fileService.onDidFilesChange(e => {
		if ((['wiki', 'notebook'] as const).some(kind => files[kind].some(file => e.contains(customCopyOverlayUri(kind, file))))) {
			void postCustomCopies();
		}
	}));
	disposables.add(webview.onMessage(async e => {
		const msg = e.message;
		const kind = msg.kind === 'wiki' || msg.kind === 'notebook' ? msg.kind : undefined;
		if ((msg.command !== 'editCopy' && msg.command !== 'restoreCopy') || !kind || typeof msg.target !== 'string' || !files[kind].includes(msg.target)) {
			return;
		}
		const uri = customCopyOverlayUri(kind, msg.target);
		if (msg.command === 'editCopy') {
			if (kind === 'wiki') {
				await editorService.openEditor({ resource: uri });
				await commandService.executeCommand('markdown.showPreviewToSide', uri);
			}
			return;
		}
		try {
			await fileService.del(uri);
		} catch (error) {
			notificationService.error(localize('pollis.customCopy.restoreFailed', "Could not restore {0}: {1}", msg.target, String(error)));
		}
		await postCustomCopies();
	}));
	void postCustomCopies();
}

/**
 * Field of an entry of a former `<panel>.bib` file that replaced a bundled reference (the user's corrected version of
 * it), holding that reference's title.
 */
const REPLACES_FIELD = 'pollis-replaces';

/** A reference as shown in the Explore References panel. */
interface IReferenceItem {
	/** `ref:<key>`, the work's key in References. */
	readonly id: string;
	readonly title: string;
	readonly authors: string;
	readonly year: string;
	readonly journal?: string;
	readonly openAccess: boolean;
	/** `bundled`: one of the panel's; `customised`: one of the panel's the user corrected; `added`: one the user added to the panel. */
	readonly kind: 'bundled' | 'customised' | 'added';
	/** One of the panel's the user hid (until restored). */
	readonly removed: boolean;
	readonly url?: string;
	readonly bibtex: string;
}

/** A message from the Explore References panel. */
interface IReferenceMessage {
	readonly command: string;
	readonly id?: string;
	readonly bibtex?: string;
	readonly title?: string;
	readonly authors?: string;
	readonly year?: string;
	readonly link?: string;
}

/** The fields of a work no BibTeX entry has, kept when the user corrects it. */
const NON_BIBTEX_FIELDS = ['abstract', 'abstract_source', 'keywords', 'keywords_source', 'openalex', 'oa_url', 'open_access', 'released', 'checked', 'legacy_key', 'pollis_key'] as const;

/** The migrations of the panels' former `<panel>.bib` files, by panel, so that two windows do not migrate one twice. */
const bibMigrations = new Map<string, Promise<void>>();

/**
 * Wire the Explore References panel of a scaffold webview. Its references are the panel's own and those the user added
 * to it, read from References (see referenceLibrary.ts): a work Pollis has, as the user may have corrected it, or one
 * of the user's. Edit corrects a work everywhere it is cited, keeping its key; Restore Default drops the correction.
 * Add finds the work in References and only adds it to the panel, or else makes it one of the user's, with a key in
 * Pollis' convention. Remove hides one of the panel's own (Restore brings it back) or takes an added one off the
 * panel; the work stays in References. What the panel shows is kept in panels.jsonl of the user's references. A panel's
 * former `<panel>.bib` file, in ~/.pollis/references, is read into References once, then renamed `<panel>.bib.migrated`.
 */
export function createReferenceWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: IReferenceMessage }> },
	disposables: DisposableStore,
	panelId: string,
	references: IModelReference[],
	fileService: IFileService,
	pathService: IPathService,
	commandService: ICommandService,
	notificationService: INotificationService,
): void {
	const userHome = pathService.userHome({ preferLocal: true });
	const library = new ReferenceLibrary(fileService, userHome);
	const folder = referencesFolderOf(userHome);
	const papers = references.filter(isReferencePaper);
	const panelKeys = new Set(papers.flatMap(paper => paper.key ? [paper.key] : []));

	const workItem = (work: IReference, kind: IReferenceItem['kind'], removed: boolean): IReferenceItem => {
		const paper = referencePaper(work);
		return { id: `ref:${work.key}`, title: paper.title, authors: paper.authors, year: paper.year ? String(paper.year) : '', journal: paper.journal, openAccess: paper.openAccess, kind, removed, url: paperUrl(paper), bibtex: referenceBibTeX(work) };
	};
	/** The references of the panel; one that cannot be read is left out, and named, with its error, in `failed`. */
	const listItems = async (failed: string[] = []): Promise<IReferenceItem[]> => {
		const [all, choices, aliases] = await Promise.all([library.allReferences(), library.panelChoices(panelId), library.aliases()]);
		const byKey = new Map(all.map(work => [work.key, work]));
		const attempt = (name: string, make: () => IReferenceItem): IReferenceItem[] => {
			try {
				return [make()];
			} catch (error) {
				failed.push(`${name} (${toErrorMessage(error)})`);
				return [];
			}
		};
		// A key merged into another work is that work, listed once
		const listed = new Set<string>();
		const items = papers.flatMap((paper): IReferenceItem[] => {
			const key = paper.key && (aliases.get(paper.key) ?? paper.key);
			if (key) {
				if (listed.has(key)) {
					return [];
				}
				listed.add(key);
			}
			const work = key ? byKey.get(key) : undefined;
			const removed = !!key && choices.get(key)?.shown === false;
			return attempt(key || paper.title || '?', () => work
				? workItem(work, work.origin === 'corrected' ? 'customised' : 'bundled', removed)
				: paper.title
					? { id: `ref:${paper.key ?? paper.title}`, title: paper.title, authors: paper.authors ?? '', year: String(paper.year), journal: paper.journal, openAccess: paper.openAccess, kind: 'bundled', removed, url: paperUrl(paper), bibtex: generateBibTeX(paper) }
					// A toolbox panel's key that References does not have: listed by its key
					: { id: `ref:${paper.key}`, title: paper.key ?? '', authors: '', year: '', openAccess: false, kind: 'bundled', removed, bibtex: '' });
		});
		for (const choice of choices.values()) {
			const work = byKey.get(choice.key);
			if (choice.shown && work && !listed.has(choice.key)) {
				items.push(...attempt(choice.key, () => workItem(work, 'added', false)));
			}
		}
		return items;
	};
	const postReferences = async (): Promise<void> => {
		let items: IReferenceItem[] = [];
		try {
			// Read in once a Pollis Cabinet is open, where the user's references are written
			await migrateBib().catch(error => {
				bibMigrations.delete(panelId);
				if (!(error instanceof NoPollisCabinetError)) {
					throw error;
				}
			});
			const failed: string[] = [];
			items = await listItems(failed);
			if (failed.length) {
				notificationService.error(localize('pollis.references.itemsFailed', "Could not read these references, left out of the list: {0}", failed.join('; ')));
			}
		} catch (error) {
			notificationService.error(localize('pollis.references.readFailed', "Could not read your references in {0}: {1}", (await library.folder()).fsPath, toErrorMessage(error)));
		}
		webview.postMessage({ command: 'references', references: items });
	};
	const keyOf = (id: string | undefined): string | undefined => id?.startsWith('ref:') ? id.slice('ref:'.length) : undefined;

	/** The work a pasted BibTeX entry, or a reference entered by hand, is; or an error message. */
	const worksOf = (msg: IReferenceMessage): { works?: Omit<IReference, 'key'>[]; error?: string } => {
		const bibtex = msg.bibtex ?? '';
		if (bibtex.trim()) {
			const pasted = parseBibTeX(bibtex).entries;
			if (!pasted.length || pasted.some(entry => !entry.fields.title)) {
				return { error: localize('pollis.references.badBibtex', "Could not read the BibTeX: every entry needs to look like @article{key, title = {...}, ...}.") };
			}
			return { works: pasted.map(entry => referenceOfBibTeX('', entry.type, entry.fields, entry.key)) };
		}
		const clean = (s: string | undefined) => normaliseBibText(s ?? '');
		const title = clean(msg.title);
		const authors = clean(msg.authors);
		const year = clean(msg.year);
		const link = clean(msg.link);
		if (!title) {
			return { error: localize('pollis.references.noTitle', "Enter a title, or paste a BibTeX entry.") };
		}
		if (year && !/^\d{4}$/.test(year)) {
			return { error: localize('pollis.references.badYear', "The year must have four digits.") };
		}
		const doi = /^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)?(?<doi>10\.\d{4,9}\/\S+)$/i.exec(link)?.groups?.doi;
		if (link && !doi && !/^https?:\/\/\S+$/i.test(link)) {
			return { error: localize('pollis.references.badLink', "The link must be a web address (https://...) or a DOI (10....).") };
		}
		const fields: Record<string, string> = { title, author: authors.split(/\s*;\s*/).filter(name => name).join(' and '), year };
		if (doi) {
			fields.doi = doi;
		} else if (link) {
			fields.url = link;
		}
		return { works: [referenceOfBibTeX('', 'misc', fields)] };
	};
	/** Add `work` to the panel: the work References has, or else a new work of the user's; returns its key. */
	const addWork = async (work: Omit<IReference, 'key'>): Promise<string> => {
		const found = await library.find({ title: work.title, authors: work.authors ?? [], doi: work.doi, arxiv: work.arxiv });
		let key = found?.key;
		if (!key) {
			key = await library.newKey(work);
			await library.saveReference({ ...work, key });
		}
		if (!panelKeys.has(key) || (await library.panelChoices(panelId)).get(key)?.shown === false) {
			await library.choose(panelId, key, true);
		}
		return key;
	};
	/** Correct the work `base` with `work`, keeping its key and what no BibTeX entry has. */
	const correct = async (base: IReference, work: Omit<IReference, 'key'>): Promise<void> => {
		const kept = Object.fromEntries(NON_BIBTEX_FIELDS.map(field => [field, base[field]]));
		// An organisation's name, its braces gone, reads as a person's
		const organisation = base.author_kind === 'organisation' && work.authors?.length === 1 && normaliseBibText(work.authors[0].split(', ').reverse().join(' ')) === normaliseBibText(base.authors?.[0] ?? '');
		await library.saveReference({ ...kept, ...work, key: base.key, ...organisation ? { authors: base.authors, author_kind: 'organisation' } : {}, source: 'manual' });
	};
	/** Add references (no `id`) or correct the one `id` refers to; returns the id to select, or an error message. */
	const saveReference = async (msg: IReferenceMessage): Promise<{ id?: string; error?: string }> => {
		const result = worksOf(msg);
		if (!result.works) {
			return { error: result.error };
		}
		const key = keyOf(msg.id);
		if (key === undefined) {
			let added: string | undefined;
			for (const work of result.works) {
				added = await addWork(work);
			}
			return { id: `ref:${added}` };
		}
		if (result.works.length !== 1) {
			return { error: localize('pollis.references.editOne', "A reference is replaced by exactly one BibTeX entry.") };
		}
		const base = (await library.allReferences()).find(work => work.key === key);
		if (base) {
			await correct(base, result.works[0]);
		}
		return { id: msg.id };
	};
	/** Restore a hidden reference of the panel's; or, Restore Default, drop the user's correction of one. */
	const restoreReference = async (id: string | undefined): Promise<void> => {
		const key = keyOf(id);
		if (key === undefined) {
			return;
		}
		if ((await library.panelChoices(panelId)).get(key)?.shown === false) {
			await library.choose(panelId, key, true);
		} else if ((await library.pollis()).references.some(work => work.key === key)) {
			await library.removeReference(key);
		}
	};
	/** Remove a reference from the panel: hide one of its own, or take off one the user added. */
	const removeReference = async (id: string | undefined): Promise<void> => {
		const key = keyOf(id);
		if (key !== undefined) {
			await library.choose(panelId, key, false);
		}
	};

	/** Read the panel's former `<panel>.bib`, if any, into References, and rename it `<panel>.bib.migrated`. */
	const migrateBib = (): Promise<void> => {
		let migration = bibMigrations.get(panelId);
		if (!migration) {
			migration = (async () => {
				const file = URI.joinPath(folder, `${panelId}.bib`);
				if (!await fileService.exists(file)) {
					return;
				}
				const { entries, hidden } = parseBibTeX((await fileService.readFile(file)).value.toString());
				const all = await library.allReferences();
				const paperOf = (title: string) => papers.find(paper => paper.key && normaliseBibText(paper.title) === title);
				for (const entry of entries) {
					const work = referenceOfBibTeX('', entry.type, entry.fields, entry.key);
					const replaced = entry.fields[REPLACES_FIELD] !== undefined ? paperOf(entry.fields[REPLACES_FIELD]) : undefined;
					const base = replaced && all.find(reference => reference.key === replaced.key);
					if (base) {
						await correct(base, work);
					} else {
						await addWork(work);
					}
				}
				for (const hide of hidden) {
					const paper = paperOf(hide.title);
					if (paper?.key) {
						await library.choose(panelId, paper.key, false);
					}
				}
				await fileService.move(file, URI.joinPath(folder, `${panelId}.bib.migrated`), true);
			})();
			bibMigrations.set(panelId, migration);
		}
		return migration;
	};

	disposables.add(webview.onMessage(async e => {
		const msg = e.message;
		try {
			switch (msg.command) {
				case 'listReferences':
					await postReferences();
					break;
				case 'openReference': {
					const item = (await listItems()).find(r => r.id === msg.id);
					if (item?.url) {
						await openInBrowser(item.url, commandService);
					}
					break;
				}
				case 'saveReference': {
					const result = await saveReference(msg);
					if (result.error) {
						webview.postMessage({ command: 'referenceSaveFailed', message: result.error });
					} else if (result.id !== undefined) {
						await postReferences();
						webview.postMessage({ command: 'referenceSaved', id: result.id });
					}
					break;
				}
				case 'removeReference':
				case 'restoreReference':
					await (msg.command === 'removeReference' ? removeReference(msg.id) : restoreReference(msg.id));
					await postReferences();
					break;
			}
		} catch (error) {
			const where = (await library.folder()).fsPath;
			if (error instanceof NoPollisCabinetError) {
				// The notification asking for a Pollis Cabinet says why
				if (msg.command === 'saveReference') {
					webview.postMessage({ command: 'referenceSaveFailed', message: localize('pollis.references.noCabinet', "Open a Pollis Cabinet to save your references.") });
				}
			} else if (msg.command === 'saveReference') {
				webview.postMessage({ command: 'referenceSaveFailed', message: localize('pollis.references.writeFailed', "Could not save the reference in {0}: {1}", where, String(error)) });
			} else {
				notificationService.error(localize('pollis.references.updateFailed', "Could not update your references in {0}: {1}", where, String(error)));
			}
		}
	}));
	void postReferences();
}

export function buildPaperLinks(packages: IModelPackage[]): IModelPaper[] {
	return packages.flatMap(pkg => pkg.papers);
}

export async function openWikiList(
	wikis: IModelWiki[],
	quickInputService: IQuickInputService,
	openerService: IOpenerService,
	editorService: IEditorService,
	commandService?: ICommandService,
): Promise<void> {
	const pickable = wikis.filter(isWikiEntry);
	if (pickable.length === 0) { return; }
	type WikiPickItem = { label: string; wiki: IModelWikiEntry };
	const items: (WikiPickItem | IQuickPickSeparator)[] = wikis.map(w => {
		if (!isWikiEntry(w)) {
			return { type: 'separator' as const, label: w.label };
		}
		return { label: w.name, wiki: w };
	});
	const picked = await quickInputService.pick(items, { placeHolder: 'Select a wiki to open' });
	if (!picked) { return; }
	await openWikiItem((picked as WikiPickItem).wiki, openerService, editorService, commandService);
}

type IModelWikiEntry = Extract<IModelWiki, { bundled: boolean }>;

function isWikiEntry(w: IModelWiki): w is IModelWikiEntry {
	return !('separator' in w);
}

async function openWikiItem(
	item: IModelWikiEntry,
	openerService: IOpenerService,
	editorService: IEditorService,
	commandService?: ICommandService,
): Promise<void> {
	if (!item.bundled) {
		const url = URI.parse(item.url);
		// A wiki beside a panel saved as a folder (Save Panel As): its Markdown shown as the bundled wikis are
		if (commandService && url.scheme === Schemas.file && /\.md$/i.test(url.path)) {
			await commandService.executeCommand('markdown.showPreview', url);
			return;
		}
		await openerService.open(url);
		return;
	}
	// Through the overlay, so a customised copy (and the wikis it links to) are shown when they exist.
	const uri = customCopyOverlayUri('wiki', item.file);
	if (commandService) {
		// Bundled wikis are markdown — open the rendered preview rather than the raw source.
		await commandService.executeCommand('markdown.showPreview', uri);
		return;
	}
	await editorService.openEditor({ resource: uri });
}

export async function openNotebookList(
	notebooks: IModelNotebook[],
	quickInputService: IQuickInputService,
	openerService: IOpenerService,
	editorService: IEditorService,
): Promise<void> {
	if (notebooks.length === 0) { return; }
	let item: IModelNotebook | undefined;
	if (notebooks.length === 1) {
		item = notebooks[0];
	} else {
		const picked = await quickInputService.pick(
			notebooks.map(nb => ({ label: nb.name, description: nb.description, notebook: nb })),
			{ placeHolder: 'Select a notebook to open' }
		);
		item = picked?.notebook;
	}
	if (!item) { return; }
	await openNotebookItem(item, openerService, editorService);
}

export async function openNotebookItem(
	item: IModelNotebook,
	openerService: IOpenerService,
	editorService: IEditorService,
	notebookKernelService?: INotebookKernelService,
	notebookEditorModelResolverService?: INotebookEditorModelResolverService,
): Promise<void> {
	if (!item.bundled) {
		await openerService.open(URI.parse(item.url));
		return;
	}
	// Through the overlay: the first save creates the user's copy in ~/.pollis/notebooks/, never touching the original.
	const uri = customCopyOverlayUri('notebook', item.file);

	// Open the notebook with the default editor for `.ipynb` (the notebook editor). The editor owns
	// the model's lifecycle — do NOT hold a long-lived model reference here, or the model gets
	// disposed out from under the editor when the user navigates away and the notebook renders blank.
	await editorService.openEditor({ resource: uri });

	// When the kernel services are available, auto-select the Julia kernel so the user is not prompted.
	// Resolve a *transient* reference only to obtain the model, then release it immediately: the editor
	// keeps its own reference, so the model (and the pending kernel selection) stay valid.
	if (notebookKernelService && notebookEditorModelResolverService) {
		const ref = await notebookEditorModelResolverService.resolve(uri, 'jupyter-notebook');
		try {
			autoSelectJuliaKernel(ref.object.notebook, notebookKernelService);
		} finally {
			ref.dispose();
		}
	}
}

export async function openWikiByFile(
	file: string,
	wikis: IModelWiki[],
	openerService: IOpenerService,
	editorService: IEditorService,
	commandService?: ICommandService,
): Promise<void> {
	const item = wikis.filter(isWikiEntry).find(w => w.bundled ? w.file === file : w.url === file);
	if (item) { await openWikiItem(item, openerService, editorService, commandService); }
}

export async function openNotebookByFile(
	file: string,
	notebooks: IModelNotebook[],
	openerService: IOpenerService,
	editorService: IEditorService,
	notebookKernelService?: INotebookKernelService,
	notebookEditorModelResolverService?: INotebookEditorModelResolverService,
): Promise<void> {
	const item = notebooks.find(nb => nb.bundled ? nb.file === file : nb.url === file);
	if (item) { await openNotebookItem(item, openerService, editorService, notebookKernelService, notebookEditorModelResolverService); }
}

/** A Multimedia Tutorials video as the webview lists it; see {@link createVideoWiring}. */
interface IVideoItem {
	/** `bundled:<index in the panel's videos>` or `added:<index in the user's file>`. */
	readonly id: string;
	readonly title: string;
	readonly url: string;
	readonly description: string;
	readonly kind: 'bundled' | 'customised' | 'added';
	readonly removed: boolean;
}

/** One video in the user's videos file. `replaces` holds the link of the bundled video it corrects. */
interface IStoredVideo {
	title: string;
	url: string;
	description?: string;
	replaces?: string;
}

/** The user's videos file for one panel: added and corrected videos, and the links of removed bundled ones. */
interface IVideoFile {
	videos: IStoredVideo[];
	hidden: string[];
}

interface IVideoMessage {
	readonly command: string;
	readonly id?: string;
	readonly title?: string;
	readonly url?: string;
	readonly description?: string;
}

/**
 * Wires the Multimedia Tutorials panel of the shared scaffold: the panel's bundled videos (from its
 * packages) plus the user's own, kept in `~/.pollis/videos/<panelId>.json`. The user can add a video
 * (title, link, optional description), correct any video, and remove any video; a bundled video is
 * hidden rather than deleted, so it can be restored.
 */
export function createVideoWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: IVideoMessage }> },
	disposables: DisposableStore,
	panelId: string,
	packages: IModelPackage[],
	fileService: IFileService,
	pathService: IPathService,
	commandService: ICommandService,
	notificationService: INotificationService,
): void {
	const file = URI.joinPath(pathService.userHome({ preferLocal: true }), '.pollis', 'videos', `${panelId}.json`);
	const bundled = buildVideoLinks(packages);
	const readFile = async (): Promise<IVideoFile> => {
		if (!await fileService.exists(file)) {
			return { videos: [], hidden: [] };
		}
		const data = JSON.parse((await fileService.readFile(file)).value.toString()) as Partial<IVideoFile>;
		const isVideo = (v: IStoredVideo) => typeof v?.title === 'string' && typeof v?.url === 'string';
		return {
			videos: Array.isArray(data.videos) ? data.videos.filter(isVideo) : [],
			hidden: Array.isArray(data.hidden) ? data.hidden.filter(url => typeof url === 'string') : [],
		};
	};
	const writeFile = async (data: IVideoFile): Promise<void> => {
		if (data.videos.length || data.hidden.length) {
			await fileService.writeFile(file, VSBuffer.fromString(JSON.stringify(data, null, '\t') + '\n'));
		} else if (await fileService.exists(file)) {
			await fileService.del(file);
		}
	};
	const listItems = (data: IVideoFile): IVideoItem[] => {
		const items = bundled.map((video, i): IVideoItem => {
			const replacement = data.videos.find(v => v.replaces === video.url);
			const shown = replacement ?? video;
			return { id: `bundled:${i}`, title: shown.title, url: shown.url, description: shown.description ?? '', kind: replacement ? 'customised' : 'bundled', removed: data.hidden.includes(video.url) };
		});
		data.videos.forEach((video, i) => {
			if (!video.replaces) {
				items.push({ id: `added:${i}`, title: video.title, url: video.url, description: video.description ?? '', kind: 'added', removed: false });
			}
		});
		return items;
	};
	const postVideos = async (): Promise<void> => {
		let items = listItems({ videos: [], hidden: [] });
		try {
			items = listItems(await readFile());
		} catch (error) {
			notificationService.error(localize('pollis.videos.readFailed', "Could not read your videos in {0}: {1}", file.fsPath, String(error)));
		}
		webview.postMessage({ command: 'videos', videos: items });
	};
	/** The link of the bundled video, or the index of the user's video, that a message's `id` refers to. */
	const target = (id: string | undefined, data: IVideoFile): { bundled?: string; added?: number } | undefined => {
		const match = /^(?<kind>bundled|added):(?<index>\d+)$/.exec(id ?? '')?.groups;
		const index = Number(match?.index);
		if (match?.kind === 'bundled') {
			return bundled[index] ? { bundled: bundled[index].url } : undefined;
		}
		return match && data.videos[index] && !data.videos[index].replaces ? { added: index } : undefined;
	};
	/** Drop the user's correction of a bundled video and show it again. */
	const restore = (data: IVideoFile, url: string): IVideoFile => ({
		videos: data.videos.filter(v => v.replaces !== url),
		hidden: data.hidden.filter(hidden => hidden !== url),
	});
	/** Add a video (no `id`) or replace the one `id` refers to; returns the new file and the id to select, or an error message. */
	const saveVideo = (data: IVideoFile, msg: IVideoMessage): { data?: IVideoFile; id?: string; error?: string } => {
		const edited = msg.id !== undefined ? target(msg.id, data) : undefined;
		if (msg.id !== undefined && !edited) {
			return {};
		}
		const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
		const title = clean(msg.title);
		const description = clean(msg.description);
		let url = clean(msg.url);
		if (!title) {
			return { error: localize('pollis.videos.noTitle', "Enter a title for the video.") };
		}
		if (!/^https?:\/\//i.test(url) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) {
			url = 'https://' + url;   // e.g. youtu.be/abc
		}
		if (!/^https?:\/\/\S+$/i.test(url)) {
			return { error: localize('pollis.videos.badLink', "The link must be a web address (https://...).") };
		}
		const video: IStoredVideo = description ? { title, url, description } : { title, url };
		if (edited?.bundled !== undefined) {
			const next = restore(data, edited.bundled);
			next.videos.push({ ...video, replaces: edited.bundled });
			return { data: next, id: msg.id };
		}
		if (edited?.added !== undefined) {
			const videos = [...data.videos];
			videos[edited.added] = video;
			return { data: { ...data, videos }, id: msg.id };
		}
		return { data: { ...data, videos: [...data.videos, video] }, id: `added:${data.videos.length}` };
	};
	/** Remove a video: delete the user's own, or hide a bundled one (dropping any correction of it). */
	const removeVideo = (data: IVideoFile, id: string | undefined): IVideoFile | undefined => {
		const edited = target(id, data);
		if (edited?.added !== undefined) {
			return { ...data, videos: data.videos.filter((_, i) => i !== edited.added) };
		}
		if (edited?.bundled === undefined) {
			return undefined;
		}
		const next = restore(data, edited.bundled);
		next.hidden.push(edited.bundled);
		return next;
	};
	disposables.add(webview.onMessage(async e => {
		const msg = e.message;
		try {
			switch (msg.command) {
				case 'listVideos':
					await postVideos();
					break;
				case 'openVideo': {
					const item = listItems(await readFile()).find(v => v.id === msg.id);
					if (item) {
						await openInBrowser(item.url, commandService);
					}
					break;
				}
				case 'saveVideo': {
					const result = saveVideo(await readFile(), msg);
					if (result.error) {
						webview.postMessage({ command: 'videoSaveFailed', message: result.error });
					} else if (result.data) {
						await writeFile(result.data);
						await postVideos();
						webview.postMessage({ command: 'videoSaved', id: result.id });
					}
					break;
				}
				case 'removeVideo':
				case 'restoreVideo': {
					const data = await readFile();
					const url = target(msg.id, data)?.bundled;
					const next = msg.command === 'removeVideo' ? removeVideo(data, msg.id) : url !== undefined ? restore(data, url) : undefined;
					if (next) {
						await writeFile(next);
					}
					await postVideos();
					break;
				}
			}
		} catch (error) {
			if (msg.command === 'saveVideo') {
				webview.postMessage({ command: 'videoSaveFailed', message: localize('pollis.videos.writeFailed', "Could not save the video in {0}: {1}", file.fsPath, String(error)) });
			} else {
				notificationService.error(localize('pollis.videos.updateFailed', "Could not update your videos in {0}: {1}", file.fsPath, String(error)));
			}
		}
	}));
	void postVideos();
}

export function buildVideoLinks(packages: IModelPackage[]): IModelVideo[] {
	return packages.flatMap(pkg => pkg.videos ?? []);
}

export async function openVideoList(
	packages: IModelPackage[],
	quickInputService: IQuickInputService,
	commandService: ICommandService,
): Promise<void> {
	const allVideos = buildVideoLinks(packages);
	if (allVideos.length === 0) { return; }
	const picked = await quickInputService.pick(
		allVideos.map(v => ({ label: v.title, description: v.description, url: v.url })),
		{ placeHolder: 'Select a video to open' }
	);
	if (picked?.url) { await openInBrowser(picked.url, commandService); }
}

export async function openPackageItem(
	target: 'paper' | 'repository',
	packages: IModelPackage[],
	commandService: ICommandService,
	quickInputService: IQuickInputService,
	clipboardService: IClipboardService,
	notificationService: INotificationService,
): Promise<void> {
	if (target === 'repository') {
		const items = packages.map(pkg => ({ label: pkg.name, description: pkg.github, url: pkg.github }));
		if (items.length === 0) { return; }
		const url = items.length === 1
			? items[0].url
			: (await quickInputService.pick(items, { placeHolder: 'Select a package to open' }))?.url;
		if (url) { await openInBrowser(url, commandService); }
		return;
	}

	const allPapers = packages.flatMap(pkg => pkg.papers);
	if (allPapers.length === 0) { return; }

	// Step 1: pick a paper
	const paperPick = await quickInputService.pick(
		allPapers.map(paper => ({
			label: paper.title,
			description: `${paper.authors} · ${paper.year}${paper.openAccess ? ' · Open Access' : ''}${paper.googleScholarCited !== undefined ? ` · ${paper.googleScholarCited.toLocaleString()} citations` : ''}`,
			detail: paper.doi ? `doi: ${paper.doi}` : paper.url,
			paper,
		})),
		{ placeHolder: 'Select a paper' }
	);
	if (!paperPick) { return; }
	const paper = paperPick.paper;

	// Step 2: pick an action — labels use $(icon) syntax so they are always visible
	const actions: { label: string; action: () => Promise<void> }[] = [];
	const url = paperUrl(paper);
	if (url) {
		actions.push({ label: '$(link-external) Open in Browser', action: () => openInBrowser(url, commandService) });
	}
	actions.push({
		label: '$(copy) Copy BibTeX to Clipboard',
		action: async () => {
			await clipboardService.writeText(generateBibTeX(paper));
			notificationService.status('BibTeX copied to clipboard', { hideAfter: 3000 });
		},
	});
	if (paper.googleScholar) {
		const scholarUrl = paper.googleScholar;
		actions.push({ label: '$(search) Show on Google Scholar', action: () => openInBrowser(scholarUrl, commandService) });
	}

	const actionPick = await quickInputService.pick(actions, { placeHolder: paper.title });
	await actionPick?.action();
}

function isReferencePaper(r: IModelReference): r is IModelPaper {
	return !('separator' in r);
}

export async function openReferenceList(
	references: IModelReference[],
	quickInputService: IQuickInputService,
	commandService: ICommandService,
	clipboardService: IClipboardService,
	notificationService: INotificationService,
): Promise<void> {
	const allPapers = references.filter(isReferencePaper);
	if (allPapers.length === 0) { return; }

	type RefPickItem = { label: string; description: string; detail?: string; paper: IModelPaper };
	const items: (RefPickItem | IQuickPickSeparator)[] = references.map(r => {
		if (!isReferencePaper(r)) {
			return { type: 'separator' as const, label: r.label };
		}
		return {
			label: r.title,
			description: `${r.authors} · ${r.year}${r.openAccess ? ' · Open Access' : ''}${r.googleScholarCited !== undefined ? ` · ${r.googleScholarCited.toLocaleString()} citations` : ''}`,
			detail: r.doi ? `doi: ${r.doi}` : r.url,
			paper: r,
		};
	});

	const paperPick = await quickInputService.pick(items, { placeHolder: 'Select a reference' });
	if (!paperPick) { return; }
	const paper = (paperPick as RefPickItem).paper;

	const actions: { label: string; action: () => Promise<void> }[] = [];
	const url = paper.doi ? `https://doi.org/${paper.doi}` : paper.url;
	if (url) {
		actions.push({ label: '$(link-external) Open in Browser', action: () => openInBrowser(url, commandService) });
	}
	actions.push({
		label: '$(copy) Copy BibTeX to Clipboard',
		action: async () => {
			await clipboardService.writeText(generateBibTeX(paper));
			notificationService.status('BibTeX copied to clipboard', { hideAfter: 3000 });
		},
	});
	if (paper.googleScholar) {
		const scholarUrl = paper.googleScholar;
		actions.push({ label: '$(search) Show on Google Scholar', action: () => openInBrowser(scholarUrl, commandService) });
	}

	const actionPick = await quickInputService.pick(actions, { placeHolder: paper.title });
	await actionPick?.action();
}

/**
 * A message of a query of the Next Steps (the action group `sql`, or `sqlSteps` of a page), or of a panel's own code:
 * colour it, or run it, after the queries `before` it, sent from the box `box`.
 */
type SqlStepMessage =
	| { readonly command: 'colorize'; readonly language: 'sql'; readonly code: string; readonly target?: string }
	| { readonly command: 'runCode'; readonly language: 'sql'; readonly target: 'duckdbRepl' | 'newFile' | 'notebook'; readonly code: string; readonly before?: IStepsRunMessage['before']; readonly box?: string };

/** Runs a query in the duckdb> terminal, following what becomes of it for the marks of the pages' code boxes. */
async function runQuery(code: string, commandService: ICommandService): Promise<void> {
	// Followed in any terminal until the one it goes to is known, since a short query can end before
	const sql = runnableSql(code);
	const batch = sql ? recordReplRuns('duckdb', [code], sql) : undefined;
	if (batch) {
		batch.text = batch.expected;
	}
	const terminal = await commandService.executeCommand<number>(RUN_IN_DUCKDB_TERMINAL_COMMAND_ID, code);
	if (batch && typeof terminal === 'number') {
		batch.terminal = terminal;
		const run = duckdbRuns.get(trimmedCode(code));
		if (run?.batch === batch.id) {
			run.terminal = terminal;
		}
		if (pendingBatches.includes(batch) && !(await commandService.executeCommand<IReplTerminal>(REPL_TERMINAL_COMMAND_ID, terminal))?.reports) {
			finishBatch(batch, 'untracked');
		}
	} else if (batch) {
		finishBatch(batch, 'unknown');
	}
}

/** Those of the queries `before` that the duckdb> terminal used last has not run as they are now, or that stopped with an error there. */
async function queriesNotRun(before: IStepsRunMessage['before'], commandService: ICommandService): Promise<IStepsRunMessage['before']> {
	await followDuckDBTerminals(commandService);
	const terminal = (await commandService.executeCommand<number[]>(DUCKDB_TERMINALS_COMMAND_ID))?.at(-1);
	return before.filter(({ code }) => {
		const run = duckdbRuns.get(trimmedCode(code));
		return !!runnableSql(code) && !(run && run.terminal === terminal && run.state !== 'failed' && run.state !== 'stopped');
	});
}

/**
 * The queries of a page's Next Steps, in every style of the scaffold: colours a query as SQL, by the editor's
 * tokenizer in the theme's colours, runs it in the duckdb> terminal, where Pollis's databases are attached by their
 * names, after the panel's queries before it that have not run there, or opens it in an untitled SQL file. Messages without `language: 'sql'` are left to the page's handler.
 */
export function createSqlStepsWiring(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: SqlStepMessage }> },
	disposables: DisposableStore,
	commandService: ICommandService,
	editorService: IEditorService,
): void {
	disposables.add(webview.onMessage(async e => {
		const msg = e.message;
		if (msg?.language !== 'sql' || typeof msg.code !== 'string') {
			return;
		}
		if (msg.command === 'colorize') {
			const colorized = await commandService.executeCommand<{ readonly html: string; readonly css: string }>('_pollis.webview.colorizeCode', msg.code, 'sql');
			if (colorized) {
				webview.postMessage({ command: 'colorizedCode', html: colorized.html, css: colorized.css, target: msg.target ?? '' });
			}
		} else if (msg.command === 'runCode' && msg.target === 'duckdbRepl') {
			const first = msg.before?.length ? await queriesNotRun(msg.before, commandService) : [];
			if (first.length) {
				webview.postMessage({ command: 'stepsFirst', target: msg.target, box: msg.box, from: first[0].step, to: first[first.length - 1].step });
			}
			for (const query of [...first, msg]) {
				await runQuery(query.code, commandService);
			}
		} else if (msg.command === 'runCode' && msg.target === 'newFile') {
			// Each query ended, so that the file runs as the queries do one by one
			const contents = msg.before?.length ? [...msg.before, msg].map(query => runnableSql(query.code) ?? query.code).join('\n\n') : msg.code;
			await editorService.openEditor({ resource: undefined, contents, languageId: 'sql' });
		}
	}));
}
