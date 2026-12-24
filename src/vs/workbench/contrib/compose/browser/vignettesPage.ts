/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { basename, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { Categories } from '../../../../platform/action/common/actionCommonCategories.js';
import { BrowserViewCommandId } from '../../../../platform/browserView/common/browserView.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { asText, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { parseToml, TomlValue } from '../../model/browser/common/tomlPanelData.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareVersions, packagesInUse, projectName, projectVersion, subfolders } from './juliaPackages.js';
import { LIBRARY_PAGE_HELPERS, LIBRARY_PAGE_MINIMAL_STYLE } from './libraryPage.js';
import { REGISTRY_SETTING, vignettesIndex } from './newMethods.js';
import { OPEN_LINK_COMMAND_ID } from '../../monitor/browser/openLink.js';
import { buildWebviewHtml, settingsBoxHtml } from '../../model/browser/webviews/webviewScaffold.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { DOMAINVIGNETTES_METADATA } from '../../model/browser/webviews/domainVignettes.data.js';
import { METHODVIGNETTES_METADATA } from '../../model/browser/webviews/methodVignettes.data.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { FEWEST_ROWS, rowsChoiceCss, rowsChoiceScript, sortHeadingsCss, sortHeadingsScript, sortHint, stickyHeadCss, stickyHeadScript, storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { openPdfInViewer } from '../../../common/pdfViewer.js';

// Help > Documentation > Domain Package Vignettes and Method Package Vignettes, two pages of one list: a vignette belongs
// to its package, as in R. A method package is the method of an article, written in Julia to replicate it, and its
// vignette cites the article; a domain package covers a field with many methods, and its vignette cites none. The list
// holds the vignettes of the Pollis registry, in Vignettes.toml at its root, which Package and Publish adds to on
// registration, and those of the Julia packages on this computer, read without an Internet
// connection: installed (~/.julia/packages/NAME/SLUG/vignette/Vignette.toml, which Package and Publish
// (media/methods/package.jl) writes into every package with a vignette) or developed (~/.julia/dev/NAME/vignette).
// A package on this computer shows its own vignette, in place of the registry's. A package may have further documents,
// a companion beside its vignette, say, in `documents` of its table, each a row of the list and a PDF of its own.
// A package carries its vignette's LaTeX sources, not a PDF: Pollis compiles the vignette with PollisTeX the first time it is opened
// (the Julia extension's command language-julia.pollisCompileVignette, scripts/terminalserver/compile_vignette.jl),
// from the installed package's vignette/ folder, or from the package's repository on GitHub for one in the registry,
// into ~/.pollis/documents/vignettes/FILE_VERSION.pdf, FILE.tex its main file, and opens it in the integrated browser; a package developed
// compiles again when its vignette has changed since. A vignette published before, with a PDF and no sources, opens
// its PDF. On Domain Package Vignettes the Location column says which is which; Method Package Vignettes has the
// Article column in its place. Ask Pollis reads them all, those of the registry and those on this computer, compiled
// in the background for it (askPollisSources.ts).

/** The pages of vignettes: of domain packages, whose vignettes cite no article, and of method packages, whose vignettes do. */
type VignettesKind = 'domain' | 'method';

const DOMAIN_VIGNETTES_COMMAND_ID = 'pollis.documentation.domainVignettes';
const METHOD_VIGNETTES_COMMAND_ID = 'pollis.documentation.methodVignettes';

/** Whether Domain Package Vignettes and Method Package Vignettes have a vignette to list, greyed out when not; until it is known, they have. */
const HAS_DOMAIN_VIGNETTES = new RawContextKey<boolean>('pollis.hasDomainVignettes', true);
const HAS_METHOD_VIGNETTES = new RawContextKey<boolean>('pollis.hasMethodVignettes', true);

const COMPILE_VIGNETTE_COMMAND_ID = 'language-julia.pollisCompileVignette';

/** A vignette: a table of Vignettes.toml in the registry, or the vignette/Vignette.toml of an installed package. */
export interface IVignette {
	readonly package: string;
	readonly title: string;
	readonly method: string;
	readonly version: string;
	readonly author: string;
	readonly description: string;
	readonly citation: string;
	/** The articles of `citation` as Authors (year), their surnames only; empty when it cannot be read so. */
	readonly authorYear: string;
	/** A link to read the article. */
	readonly article: string;
	readonly topic: string;
	readonly license: string;
	readonly repository: string;
	/** The main LaTeX file of the vignette, NAME.tex in the package's vignette/ folder. */
	readonly source: string;
	/** The vignette/ folder of an installed package, its URI; empty in the registry. */
	readonly folder: string;
	/** The PDF of a vignette published with one: a link on GitHub in the registry, the file's URI for an installed package. */
	readonly pdf: string;
}

type VignettesMessage =
	| { readonly command: 'ready' | 'refresh' }
	| { readonly command: 'open'; readonly package: string; readonly source: string; readonly installed: boolean }
	| { readonly command: 'link'; readonly url: string }
	| { readonly command: 'rows'; readonly rows: number };

/** One author of a citation as Package and Publish writes it: Surname, I. J. (a surname of several words, initials such as W.-C.). */
const CITED_AUTHOR = String.raw`(?<surname>\p{Lu}[\p{L}'\u2019-]*(?: \p{Lu}[\p{L}'\u2019-]*)*), \p{Lu}\.(?:-?\p{Lu}\.)*(?: \p{Lu}\.(?:-?\p{Lu}\.)*)*`;
const CITED_AUTHOR_UNNAMED = CITED_AUTHOR.replace('(?<surname>', '(?:');

/** A cited work: its authors, then its year, as in "Carrasco, M., Hu, L. and Ploberger, W. (2014)." */
const CITED_WORK = new RegExp(String.raw`(?<authors>${CITED_AUTHOR_UNNAMED}(?:, ${CITED_AUTHOR_UNNAMED})*(?: and ${CITED_AUTHOR_UNNAMED})?) \((?<year>\d{4})[a-z]?\)\.`, 'gu');

/** The works of a citation, which may hold several, as Authors (year) with every surname: "Carrasco, Hu and Ploberger (2014); Hamilton (1989)". */
function authorYear(citation: string): string {
	return [...citation.matchAll(CITED_WORK)].map(work => {
		const surnames = [...(work.groups?.authors ?? '').matchAll(new RegExp(CITED_AUTHOR, 'gu'))].map(author => author.groups?.surname ?? '');
		const names = surnames.length > 1 ? `${surnames.slice(0, -1).join(', ')} and ${surnames[surnames.length - 1]}` : surnames[0];
		return `${names} (${work.groups?.year})`;
	}).join('; ');
}

/**
 * The vignettes of a table of a Vignettes.toml or of a Vignette.toml: its own, then those of its `documents`, further
 * documents of the package (a companion beside its vignette, say), each with its own title, description and source,
 * and the table's other values. The PDFs as written in them.
 */
function vignettes(name: string, table: TomlValue): IVignette[] {
	const documents = Array.isArray(table['documents']) ? (table['documents'] as unknown[]).filter(isTable) : [];
	return [vignette(name, table), ...documents.map(document => vignette(name, { ...table, pdf: '', ...document }))];
}

/** A vignette from a table of a Vignettes.toml; the PDF as written in it. */
function vignette(name: string, table: TomlValue): IVignette {
	const text = (key: string) => typeof table[key] === 'string' ? table[key] as string : '';
	return {
		package: text('package') || name,
		title: text('title'),
		method: text('method'),
		version: text('version'),
		author: text('author'),
		description: text('description'),
		citation: text('citation'),
		authorYear: authorYear(text('citation')),
		article: text('article'),
		topic: text('topic'),
		license: text('license'),
		repository: text('repository'),
		source: /^[A-Za-z0-9_-]+\.tex$/.test(text('source')) ? text('source') : '',
		folder: '',
		pdf: text('pdf'),
	};
}

function isTable(value: unknown): value is TomlValue {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

function byTitle(a: IVignette, b: IVignette): number {
	return a.title.localeCompare(b.title);
}

/** The vignettes listed in the registry's Vignettes.toml, those with a package, a title, a repository on GitHub and their sources there, or a PDF. */
function parseRegistryVignettes(content: string): IVignette[] {
	return Object.entries(parseToml(content))
		.filter((entry): entry is [string, TomlValue] => isTable(entry[1]))
		.flatMap(([name, table]) => vignettes(name, table))
		.filter(entry => entry.title && entry.repository.startsWith('https://github.com/') && (entry.source || entry.pdf.startsWith('https://github.com/')))
		.sort(byTitle);
}

/**
 * The vignettes of the package in `root`, those of its vignette/Vignette.toml whose source is beside it, or a PDF. A
 * Vignette.toml whose `package` is not the name in the package's Project.toml, a file copied from another package, is
 * left out.
 */
async function packageVignettes(fileService: IFileService, root: URI): Promise<IVignette[]> {
	try {
		const table = parseToml((await fileService.readFile(joinPath(root, 'vignette', 'Vignette.toml'))).value.toString());
		const name = await projectName(fileService, root);
		const folder = joinPath(root, 'vignette');
		const found = await Promise.all(vignettes(name, table).map(async entry => {
			if (!entry.title || !name || entry.package !== name) {
				return undefined;
			}
			if (entry.source && await fileService.exists(joinPath(folder, entry.source))) {
				return { ...entry, folder: folder.toString(), pdf: '' };
			}
			const pdf = joinPath(folder, entry.pdf);
			return entry.pdf && !entry.pdf.includes('/') && await fileService.exists(pdf) ? { ...entry, pdf: pdf.toString() } : undefined;
		}));
		return found.filter((entry): entry is IVignette => !!entry);
	} catch {
		return [];
	}
}

/**
 * The vignettes of the packages on this computer: those developed, ~/.julia/dev/NAME, and those installed in the
 * Julia depot, ~/.julia/packages/NAME/SLUG, that an environment holds, of a package in several versions the newest. A package
 * developed shows its vignette as it is being written, in place of an installed version's.
 */
export async function installedVignettes(fileService: IFileService, pathService: IPathService): Promise<IVignette[]> {
	const julia = joinPath(pathService.userHome({ preferLocal: true }), '.julia');
	const developed = (await Promise.all((await subfolders(fileService, joinPath(julia, 'dev'))).map(root => packageVignettes(fileService, root)))).flat();
	const used = await packagesInUse(fileService, julia);
	const installed = await Promise.all((await subfolders(fileService, joinPath(julia, 'packages'))).map(async folder => {
		const versions = await subfolders(fileService, folder);
		const inUse = used ? (await Promise.all(versions.map(async version => used.has(`${basename(folder)}@${await projectVersion(fileService, version)}`) ? version : undefined)))
			.filter((version): version is URI => !!version) : versions;
		const entries = await Promise.all(inUse.map(version => packageVignettes(fileService, version)));
		return entries.filter(found => found.length).sort((a, b) => compareVersions(b[0].version, a[0].version))[0] ?? [];
	}));
	return [
		...developed,
		...installed.flat().filter(entry => !developed.some(other => other.package === entry.package)),
	].sort(byTitle);
}

/** The vignettes of the registry of the setting pollis.registry, from its Vignettes.toml on GitHub: none before one is published; `error` when it cannot be read. */
export async function registryVignettes(requestService: IRequestService, configurationService: IConfigurationService): Promise<{ readonly registry: string; readonly vignettes: IVignette[]; readonly error?: string }> {
	const { registry, url } = vignettesIndex(configurationService);
	if (!url) {
		return { registry, vignettes: [], error: localize('vignettes.notGitHub', "The registry {0} is not on GitHub.", registry) };
	}
	try {
		const context = await requestService.request({ type: 'GET', url, callSite: 'vignettes.index' }, CancellationToken.None);
		// No Vignettes.toml yet, or no registry yet: nothing published
		if (context.res.statusCode === 404) {
			return { registry, vignettes: [] };
		}
		if (!isSuccess(context)) {
			throw new Error(localize('vignettes.status', "The server returned {0}.", context.res.statusCode ?? '?'));
		}
		return { registry, vignettes: parseRegistryVignettes((await asText(context)) ?? '') };
	} catch (e) {
		return { registry, vignettes: [], error: toErrorMessage(e) };
	}
}

/** A vignette's name among the documents of its package: that of its main file, FILE for FILE.tex (NAME.tex, NAME_vign.tex, NAME_comp.tex), NAME_FILE for one not starting with the package's name, NAME, or NAME for one published as a PDF. */
export function vignetteName(entry: IVignette): string {
	const file = entry.source.replace(/\.tex$/, '');
	return !file ? entry.package : file.startsWith(entry.package) ? file : `${entry.package}_${file}`;
}

/** Where a vignette goes, compiled from its sources or downloaded: ~/.pollis/documents/vignettes/FILE_VERSION.pdf (vignetteName). */
export function vignettePdf(userHome: URI, entry: IVignette): URI {
	return joinPath(userHome, '.pollis', 'documents', 'vignettes', `${vignetteName(entry)}_${entry.version || 'latest'}.pdf`);
}

/** What the Julia extension compiles a vignette from: its vignette/ folder on this computer, else its repository on GitHub, and its main file. */
export function vignetteSources(entry: IVignette): { readonly source: string; readonly name: string } {
	return { source: entry.folder ? URI.parse(entry.folder).fsPath : entry.repository, name: entry.source.replace(/\.tex$/, '') };
}

/**
 * Whether the vignette's `pdf` is there and up to date: for a vignette on this computer, not older than any file of
 * its vignette/ folder, which in a package developed changes without a new version.
 */
export async function isVignetteCompiled(fileService: IFileService, entry: IVignette, pdf: URI): Promise<boolean> {
	try {
		const compiled = (await fileService.stat(pdf)).mtime;
		if (!entry.folder) {
			return true;
		}
		// The newest file of the folder and of the folders inside it (resources/)
		const newest = async (folder: URI): Promise<number> => {
			const children = (await fileService.resolve(folder, { resolveMetadata: true })).children ?? [];
			return Math.max(0, ...await Promise.all(children.map(child => child.isDirectory ? newest(child.resource) : child.mtime)));
		};
		return await newest(URI.parse(entry.folder)) <= compiled;
	} catch {
		return false;
	}
}

/** The open pages, so a second request shows one again. */
const openPages = new Map<VignettesKind, WebviewInput>();

/** Opens the page of the vignettes of domain or method packages, or shows it again when it is open. */
async function openVignettesPage(accessor: ServicesAccessor, kind: VignettesKind): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const requestService = accessor.get(IRequestService);
	const configurationService = accessor.get(IConfigurationService);
	const commandService = accessor.get(ICommandService);
	const progressService = accessor.get(IProgressService);
	const notificationService = accessor.get(INotificationService);
	const storageService = accessor.get(IStorageService);
	const openerService = accessor.get(IOpenerService);
	const editorService = accessor.get(IEditorService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);

	const openPage = openPages.get(kind);
	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const text = pageTexts(kind);
	const id = `${kind}Vignettes`;
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title: text.title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		`pollis.${id}`,
		text.title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml(kind, text, storedRows(storageService, id, 40)));
	openPages.set(kind, webviewInput);

	const disposables = new DisposableStore();
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPages.delete(kind);
		disposables.dispose();
	}));
	// Ask Pollis, Powered by and Learn More, as on every page of the scaffold
	const metadata = kind === 'domain' ? DOMAINVIGNETTES_METADATA.domainVignettes : METHODVIGNETTES_METADATA.methodVignettes;
	disposables.add(registerScaffoldPageHandlers(webviewInput, id, text.title, metadata, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));

	// The installed vignettes, read again when the page gets the focus back (a package installed since)
	let installed: IVignette[] = [];
	const sendInstalled = async () => {
		installed = await installedVignettes(fileService, pathService);
		webviewInput.webview.postMessage({ command: 'installed', vignettes: installed });
	};
	const refresh = disposables.add(new RunOnceScheduler(() => sendInstalled(), 300));
	disposables.add(webviewInput.webview.onDidFocus(() => refresh.schedule()));

	// The vignettes in the registry, read when the page opens and on Refresh
	let registry: IVignette[] = [];
	const sendRegistry = async () => {
		registry = [];
		const read = await registryVignettes(requestService, configurationService);
		registry = read.vignettes;
		webviewInput.webview.postMessage({ command: 'registry', vignettes: registry, registry: read.registry, error: read.error });
	};

	// A vignette's PDF: compiled from its sources the first time, then the copy compiled
	const openVignette = async (entry: IVignette) => {
		if (!entry.source) {
			// A PDF on the disk in the PDF Viewer; one on the web in the internal browser, which hands it to the viewer
			if (entry.pdf.startsWith('file:')) {
				openPdfInViewer(commandService, URI.parse(entry.pdf));
			} else {
				commandService.executeCommand(BrowserViewCommandId.Open, entry.pdf);
			}
			return;
		}
		const pdf = vignettePdf(pathService.userHome({ preferLocal: true }), entry);
		if (!await isVignetteCompiled(fileService, entry, pdf)) {
			let answer: { pdf?: string; error?: string } | undefined;
			await progressService.withProgress({ location: ProgressLocation.Window, title: localize('vignettes.compiling', "Compiling the vignette of {0}", `${entry.package}.jl`) }, async () => {
				try {
					answer = await commandService.executeCommand(COMPILE_VIGNETTE_COMMAND_ID, { ...vignetteSources(entry), pdf: pdf.fsPath });
				} catch {
					// The Julia extension is disabled, or not activated yet
				}
			});
			if (!answer?.pdf) {
				notificationService.error(answer?.error === 'noJulia'
					? localize('vignettes.needsJulia', "Julia is needed to compile the vignette of {0}, with PollisTeX.", `${entry.package}.jl`)
					: answer?.error && answer.error !== 'failed'
						? localize('vignettes.compileError', "Could not compile the vignette of {0}: {1}", `${entry.package}.jl`, answer.error)
						: localize('vignettes.compileFailed', "Could not compile the vignette of {0}: Julia stopped, or has not started yet.", `${entry.package}.jl`));
				return;
			}
		}
		openPdfInViewer(commandService, pdf);
	};

	disposables.add(webviewInput.webview.onMessage(async (e: { message: VignettesMessage }) => {
		const message = e.message;
		const known = [...installed, ...registry];
		if (message.command === 'ready' || message.command === 'refresh') {
			sendInstalled();
			sendRegistry();
		} else if (message.command === 'open') {
			const entry = (message.installed ? installed : registry).find(entry => entry.package === message.package && entry.source === message.source);
			if (entry) {
				openVignette(entry);
			}
		} else if (message.command === 'rows') {
			storeRows(storageService, id, message.rows);
		} else if (message.command === 'link' && known.some(entry => entry.repository === message.url || entry.article === message.url) && /^https?:\/\//.test(message.url)) {
			commandService.executeCommand(OPEN_LINK_COMMAND_ID, message.url);
		}
	}));
}

/** The texts of a page of vignettes, those of its kind and those both share. */
function pageTexts(kind: VignettesKind) {
	return {
		...(kind === 'domain' ? {
			title: localize('vignettes.domainTitle', "Domain Package Vignettes"),
			intro: localize('vignettes.domainIntro', "A domain package covers a field with many methods. Its vignette says what the package does for the field and how to call it in Julia. Click a title to read it."),
			listIntro: localize('vignettes.domainListIntro', "The vignettes of the packages on this computer, which open without an Internet connection, and those of the other packages in the Pollis registry on GitHub, whose sources are fetched from there: Location says which. Pollis compiles a vignette from its LaTeX sources, with PollisTeX, the first time it is opened. Ask Pollis reads them all."),
		} : {
			title: localize('vignettes.methodTitle', "Method Package Vignettes"),
			intro: localize('vignettes.methodIntro', "A method package is the method of an article, written in Julia to replicate it. Its vignette says what the method does, how to call it in Julia, and its results printed beside the published ones. Click a title to read it."),
			listIntro: localize('vignettes.methodListIntro', "The vignettes of the packages on this computer, which open without an Internet connection, and those of the other packages in the Pollis registry on GitHub, whose sources are fetched from there. Pollis compiles a vignette from its LaTeX sources, with PollisTeX, the first time it is opened. Ask Pollis reads them all."),
		}),
		search: localize('vignettes.search', "Search vignettes"),
		allTopics: localize('vignettes.allTopics', "All topics"),
		installedHere: localize('vignettes.installedHere', "Locally Installed"),
		inRegistry: localize('vignettes.inRegistry', "Pollis Registry on GitHub"),
		empty: localize('vignettes.empty', "No vignettes yet."),
		loading: localize('vignettes.loading', "Reading the list of vignettes in the registry..."),
		failed: localize('vignettes.failed', "Could not read the list of vignettes in the registry:"),
		noMatch: localize('vignettes.noMatch', "No vignette matches."),
		vignette: localize('vignettes.vignette', "Vignette"),
		article: localize('vignettes.article', "Article"),
		topic: localize('vignettes.topicHeader', "Topic"),
		package: localize('vignettes.package', "Package"),
		location: localize('vignettes.location', "Location"),
		repository: localize('vignettes.repository', "Repository"),
		refresh: localize('vignettes.refresh', "Refresh"),
		by: localize('vignettes.by', "by {0}"),
		license: localize('vignettes.license', "License: {0}"),
		count: localize('vignettes.count', "{0} of {1} vignettes"),
		previous: localize('vignettes.previous', "Previous"),
		next: localize('vignettes.next', "Next"),
		page: localize('vignettes.page', "Page {0} of {1}"),
		sortHint: sortHint(),
	};
}

/**
 * A page of vignettes: its texts come from `text`, the vignettes from the `installed` and `registry` messages, of which
 * it shows those of its kind, the vignettes that cite an article on the page of method packages and the others on
 * the page of domain packages. One table, sorted by its headings as the other lists of Pollis, `rows` at a time: on
 * the page of domain packages without the Article column, on the page of method packages without the Location column.
 */
function pageHtml(kind: VignettesKind, text: ReturnType<typeof pageTexts>, rows: number): string {
	const method = kind === 'method';
	const heading = (column: string, label: string, className?: string) => `<th class="${className ? className + ' ' : ''}sortable" data-sort="${column}" title="${text.sortHint}">${label}</th>`;
	const headings = [
		heading('title', text.vignette, 'name'),
		...(method ? [heading('citation', text.article, 'article')] : []),
		heading('topic', text.topic, 'topic'),
		heading('package', text.package, 'package'),
		...(method ? [] : [heading('location', text.location, 'location')]),
	].join('');
	return buildWebviewHtml({
		title: text.title,
		introHtml: text.intro,
		extraCss: `
${LIBRARY_PAGE_MINIMAL_STYLE}
${rowsChoiceCss}
${stickyHeadCss}
${sortHeadingsCss}
.libraryPage {
	[hidden] { display: none !important; }
	.pager { display: flex; justify-content: center; align-items: center; gap: 16px; padding: 12px 8px; font-size: 12px; color: var(--vscode-descriptionForeground); }
	.pager .link { font-size: 12px; }
	.pager .link:disabled { color: var(--vscode-disabledForeground); cursor: default; text-decoration: none; }
	.hint { color: var(--vscode-descriptionForeground); margin: 0 0 8px 0; line-height: 1.4; max-width: 900px; }
	.filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
	/* The search and the topic under the bar of their settings, closer to its edges than a panel's inputs */
	#filters .settings-box { margin: 0 0 8px 0; }
	#filters .settings-body { padding: 8px 12px; }
	.filters .count { font-size: 12px; color: var(--vscode-descriptionForeground); }
	.search, .topics { padding: 4px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
	.search { width: 100%; max-width: 420px; }
	.search:focus, .topics:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
	.topic { width: 12%; }
	/* The article is a link, which a button centres: its heading and the dash of no article too */
	th.article, td.article { text-align: center; }
	.location { width: 12%; }
	/* Domain Package Vignettes, without the Article column: the vignette wider, the package narrower */
	table.domain .name { width: 56%; }
	table.domain .package { width: 20%; }
	.error { color: var(--vscode-errorForeground); }
}`,
		bodyHtml: `<div class="libraryPage">
	<p class="hint">${text.listIntro} <button class="link" id="refresh">${text.refresh}</button></p>
	<div class="stickyBand" id="filters">${settingsBoxHtml(`<div class="filters">
		<input class="search" id="search" type="search" placeholder="${text.search}" aria-label="${text.search}">
		<select class="topics" id="topics" aria-label="${text.topic}"><option value="">${text.allTopics}</option></select>
		<span class="count" id="count" data-summary></span>
	</div>`)}</div>
	<p class="hint" id="registryNote">${text.loading}</p>
	<p class="hint" id="note" hidden></p>
	<div class="pager" id="pagerTop" hidden></div>
	<table id="table" class="stickyHead${method ? '' : ' domain'}" hidden>
		<thead><tr>${headings}</tr></thead>
		<tbody id="vignettes"></tbody>
	</table>
	<div class="pager" id="pager" hidden></div>
</div>`,
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	// The page of method packages, whose vignettes cite an article, or of domain packages
	const METHOD = ${method};
	${LIBRARY_PAGE_HELPERS}
	${rowsChoiceScript()}
	${stickyHeadScript()}
	${sortHeadingsScript()}
	stickBand(document.getElementById('filters'), document.getElementById('table'));

	let installed;
	let registry;
	let rows = ${rows};
	let page = 0;
	let sortColumn = 'title';
	let sortDescending = false;
	const search = document.getElementById('search');
	const topics = document.getElementById('topics');

	// A vignette of this page: one that cites an article on the page of method packages, one that cites none on the other
	function ofThisPage(vignette) {
		return METHOD === !!vignette.citation;
	}

	function matches(vignette) {
		const query = search.value.trim().toLowerCase();
		const fields = [vignette.title, vignette.method, vignette.description, vignette.topic, vignette.package, vignette.author, vignette.license, METHOD ? vignette.citation : locationOf(vignette)];
		return (!topics.value || vignette.topic === topics.value)
			&& (!query || fields.some(field => (field || '').toLowerCase().includes(query)));
	}

	// The topics of this page's vignettes in both lists, keeping the one chosen
	function fillTopics() {
		const chosen = topics.value;
		const all = [...new Set([...(installed || []), ...(registry && registry.vignettes || [])].filter(ofThisPage).map(vignette => vignette.topic).filter(topic => topic))].sort();
		while (topics.options.length > 1) {
			topics.remove(1);
		}
		for (const topic of all) {
			topics.appendChild(new Option(topic, topic));
		}
		topics.value = all.includes(chosen) ? chosen : '';
	}

	// Where the vignette comes from: this computer or the registry
	function locationOf(vignette) {
		return vignette.installed ? TEXT.installedHere : TEXT.inRegistry;
	}

	// (a) the vignette and its description, (b) the article, on the page of method packages, (c) the topic, (d) the
	// package, its author, repository and license, (e) its location, on the page of domain packages
	function row(vignette) {
		const row = element('tr');
		const name = cell(row, 'name');
		const title = element('div', 'title', vignette.title);
		title.addEventListener('click', () => vscode.postMessage({ command: 'open', package: vignette.package, source: vignette.source, installed: vignette.installed }));
		name.appendChild(title);
		if (vignette.method && vignette.method !== vignette.title) {
			name.appendChild(element('p', 'description', vignette.method));
		}
		if (vignette.description) {
			name.appendChild(element('p', 'description clamped', vignette.description));
		}
		// The article as Authors (year), its full citation on hover; a link when the vignette's entry gives one
		if (METHOD) {
			const article = cell(row, 'article');
			const shown = vignette.authorYear || vignette.citation;
			const citation = element('p', 'citation small', vignette.article ? '' : shown);
			if (vignette.article) {
				citation.appendChild(link(shown, () => vscode.postMessage({ command: 'link', url: vignette.article })));
			}
			citation.title = vignette.citation;
			article.appendChild(citation);
		}
		cell(row, 'topic').appendChild(element('div', 'small', vignette.topic));
		const packageCell = cell(row, 'package');
		packageCell.appendChild(element('div', 'file', vignette.package + '.jl' + (vignette.version ? ' ' + vignette.version : '')));
		if (vignette.author) {
			packageCell.appendChild(element('div', 'small', TEXT.by.replace('{0}', vignette.author)));
		}
		if (vignette.license) {
			packageCell.appendChild(element('div', 'small', TEXT.license.replace('{0}', vignette.license)));
		}
		if (vignette.repository) {
			const links = element('div', 'links');
			links.appendChild(link(TEXT.repository, () => vscode.postMessage({ command: 'link', url: vignette.repository })));
			packageCell.appendChild(links);
		}
		if (!METHOD) {
			cell(row, 'location').appendChild(element('div', 'small', locationOf(vignette)));
		}
		return row;
	}

	function format(template, ...values) {
		return template.replace(/\\{(\\d+)\\}/g, (match, index) => String(values[Number(index)]));
	}

	// By the column chosen, from A or reversed; empty cells last; then by title
	function compare(a, b) {
		const value = vignette => sortColumn === 'location' ? locationOf(vignette) : vignette[sortColumn] || '';
		const x = value(a), y = value(b);
		if (!x || !y) {
			return x === y ? a.title.localeCompare(b.title) : x ? -1 : 1;
		}
		const order = x.localeCompare(y);
		return (sortDescending ? -order : order) || a.title.localeCompare(b.title);
	}

	function setSort(column) {
		sortDescending = sortColumn === column ? !sortDescending : false;
		sortColumn = column;
		page = 0;
		showSort();
		render();
	}

	function showSort() {
		for (const header of document.querySelectorAll('th.sortable')) {
			header.dataset.label ??= header.textContent;
			setSortArrow(header, header.dataset.label, header.dataset.sort === sortColumn, sortDescending);
		}
	}

	// The same pager above the vignettes and under them, with the Rows choice while there are more than the fewest rows
	function fillPagers(shown, pages, size) {
		for (const pager of [document.getElementById('pagerTop'), document.getElementById('pager')]) {
			pager.textContent = '';
			pager.hidden = shown <= ${FEWEST_ROWS};
			if (pages > 1) {
				const turn = (label, to) => {
					const button = element('button', 'link', label);
					button.disabled = to < 0 || to >= pages;
					button.addEventListener('click', () => { page = to; render(); });
					return button;
				};
				pager.append(turn(TEXT.previous, page - 1), element('span', '', format(TEXT.page, page + 1, pages)), turn(TEXT.next, page + 1));
			}
			pager.append(rowsChoice(rows, chosen => {
				page = firstPageAfter(page, rows, chosen);
				rows = chosen;
				vscode.postMessage({ command: 'rows', rows });
				render();
			}));
		}
	}

	// One list: the vignettes on this computer and those of the registry for the other packages, of this page's kind
	function render() {
		const local = installed || [];
		const listed = registry && !registry.error ? registry.vignettes : [];
		const all = [
			...local.map(vignette => ({ ...vignette, installed: true })),
			...listed.filter(vignette => !local.some(other => other.package === vignette.package)).map(vignette => ({ ...vignette, installed: false })),
		].filter(ofThisPage);
		const shown = all.filter(matches).sort(compare);
		const size = rowsPerPage(rows, shown.length);
		const pages = Math.max(1, Math.ceil(shown.length / size));
		page = Math.min(page, pages - 1);
		const body = document.getElementById('vignettes');
		body.textContent = '';
		for (const vignette of shown.slice(page * size, (page + 1) * size)) {
			body.appendChild(row(vignette));
		}
		fillPagers(shown.length, pages, size);
		document.getElementById('count').textContent = all.length ? format(TEXT.count, shown.length, all.length) : '';
		document.getElementById('table').hidden = !shown.length;
		const note = document.getElementById('note');
		note.textContent = shown.length ? '' : all.length ? TEXT.noMatch : TEXT.empty;
		note.hidden = !!shown.length || !(installed && registry);
		if (registry) {
			const registryNote = document.getElementById('registryNote');
			registryNote.hidden = !registry.error;
			registryNote.className = 'hint error';
			registryNote.textContent = registry.error ? TEXT.failed + ' ' + registry.error : '';
		}
	}

	search.addEventListener('input', () => { page = 0; render(); });
	topics.addEventListener('change', () => { page = 0; render(); });
	for (const header of document.querySelectorAll('th.sortable')) {
		header.addEventListener('click', () => setSort(header.dataset.sort));
	}
	showSort();
	document.getElementById('refresh').addEventListener('click', () => {
		const note = document.getElementById('registryNote');
		note.hidden = false;
		note.className = 'hint';
		note.textContent = TEXT.loading;
		vscode.postMessage({ command: 'refresh' });
	});

	window.addEventListener('message', event => {
		if (event.data.command === 'installed') {
			installed = event.data.vignettes;
		} else if (event.data.command === 'registry') {
			registry = event.data;
		} else {
			return;
		}
		fillTopics();
		render();
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

// Help > Documentation > Domain Package Vignettes and Method Package Vignettes, the menu defined in
// workbench/browser/actions/helpActions.ts, below a separator after the Drill-down documents
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: DOMAIN_VIGNETTES_COMMAND_ID,
			title: {
				...localize2('vignettes.domainAction', "Domain Package Vignettes"),
				mnemonicTitle: localize({ key: 'miDomainVignettes', comment: ['&& denotes a mnemonic'] }, "&&Domain Package Vignettes"),
			},
			category: Categories.Help,
			f1: true,
			precondition: HAS_DOMAIN_VIGNETTES,
			menu: { id: MenuId.for('MenubarHelpDocumentationMenu'), group: '1_packages', order: 1 },
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openVignettesPage(accessor, 'domain');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: METHOD_VIGNETTES_COMMAND_ID,
			title: {
				...localize2('vignettes.methodAction', "Method Package Vignettes"),
				mnemonicTitle: localize({ key: 'miMethodVignettes', comment: ['&& denotes a mnemonic'] }, "&&Method Package Vignettes"),
			},
			category: Categories.Help,
			f1: true,
			precondition: HAS_METHOD_VIGNETTES,
			menu: { id: MenuId.for('MenubarHelpDocumentationMenu'), group: '1_packages', order: 1.5 },
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openVignettesPage(accessor, 'method');
	}
});

/**
 * Sets whether Domain Package Vignettes and Method Package Vignettes have a vignette to list, from the packages on this
 * computer and the registry's Vignettes.toml, as the pages list them: at the start, when a package is developed or
 * installed, and when the setting of the registry changes. When the registry cannot be read, and nothing on this
 * computer has a vignette, it is not known, and the two are left as they are.
 */
class VignettesAvailability extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pollisVignettesAvailability';

	private readonly domain: IContextKey<boolean>;
	private readonly method: IContextKey<boolean>;

	constructor(
		@IContextKeyService contextKeyService: IContextKeyService,
		@IFileService private readonly fileService: IFileService,
		@IPathService private readonly pathService: IPathService,
		@IRequestService private readonly requestService: IRequestService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
	) {
		super();
		this.domain = HAS_DOMAIN_VIGNETTES.bindTo(contextKeyService);
		this.method = HAS_METHOD_VIGNETTES.bindTo(contextKeyService);
		const update = this._register(new RunOnceScheduler(() => this.update(), 1000));
		this._register(configurationService.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration(REGISTRY_SETTING)) {
				update.schedule();
			}
		}));
		const julia = joinPath(pathService.userHome({ preferLocal: true }), '.julia');
		for (const folder of [joinPath(julia, 'dev'), joinPath(julia, 'packages')]) {
			const watcher = this._register(fileService.createWatcher(folder, { recursive: false, excludes: [] }));
			this._register(watcher.onDidChange(() => update.schedule()));
		}
		update.schedule(0);
	}

	private async update(): Promise<void> {
		const [installed, registry] = await Promise.all([installedVignettes(this.fileService, this.pathService), registryVignettes(this.requestService, this.configurationService)]);
		const vignettes = [...installed, ...registry.vignettes];
		if (registry.error && !vignettes.length) {
			return;
		}
		this.domain.set(vignettes.some(entry => !entry.citation));
		this.method.set(vignettes.some(entry => !!entry.citation));
	}
}

registerWorkbenchContribution2(VignettesAvailability.ID, VignettesAvailability, WorkbenchPhase.AfterRestored);
