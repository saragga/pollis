/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { asJson, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { ISecretStorageService } from '../../../../platform/secrets/common/secrets.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { POLLIS_DOCUMENTS } from '../../../browser/actions/helpActions.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { customCopyOverlayUri, resolveCustomCopy } from '../../model/browser/common/customCopyFileSystem.js';
import { IReference, ReferenceLibrary, referenceVenue } from '../../model/browser/common/referenceLibrary.js';
import { panelKeyPoints, parseToml, tomlToPanelData } from '../../model/browser/common/tomlPanelData.js';
import { API_PROVIDERS, ProviderRequests } from '../../model/browser/common/apiProviders.js';
import { IPollisMenuNode, IPollisViewsService } from '../../pollisViews/common/pollisViews.js';
import { ASK_ARTICLES } from '../common/askPollis.js';
import { IToolboxPanelsService } from '../common/toolboxPanels.js';
import { bracedFrom } from './latexSource.js';
import { invertedText, IOpenAlexWork } from './literatureRadarPage.js';
import { PANEL_WIKIS } from './panelWikis.data.js';
import { toolboxDocumentPdf } from './toolboxDocumentsPage.js';
import { installedVignettes, isVignetteCompiled, IVignette, registryVignettes, vignettePdf, vignetteSources } from './vignettesPage.js';

// Ask Pollis: what it reads. The Julia extension asks for this list when the REPL starts, after the documents are
// compiled, and ask_index.jl cuts each file into the passages of PollisDocuments.duckdb. The package vignettes are
// those of Help > Documentation > Domain Package Vignettes and Method Package Vignettes, of the packages on this computer and of the others in the
// registry: a vignette not compiled yet, or changed since in a package developed, comes with what to compile it from,
// and the Julia extension compiles it before the index is made. So does a Toolbox Vignette not compiled yet. When the
// registry cannot be read, its vignettes are those it listed last. The Key Points of each panel, built in or of a
// toolbox, are written to a file of their own in ~/.pollis/documents/key-points/, read as one of the panel's wikis.
// The works of PollisReferences, the library the panels and the drill-downs cite from, that have an abstract are written
// each to a file of its own in ~/.pollis/documents/articles/, named after its key, its reference and its abstract: the
// collection Articles. So are the works the Companions and the vignettes cite, which keep their own References
// (\nmref): read from the copy of the sources beside each compiled PDF, NAME.source/, by DOI, with the abstracts OpenAlex
// has of them, asked once and kept in ~/.pollis/documents/cited-abstracts.json; a work of PollisReferences is written once.

export const ASK_POLLIS_SOURCES_COMMAND_ID = 'pollis.askPollis.sources';

/** A file Ask Pollis reads, as ask_index.jl takes it. */
interface IAskPollisSource {
	readonly kind: 'document' | 'wiki' | 'vignette' | 'article';
	/** The document's title; for a wiki or a panel's Key Points, its panel's, the wiki's own heading added by ask_index.jl; for a vignette, its package's, NAME.jl. */
	readonly title: string;
	/** The file's path; a PDF not compiled yet, or a wiki still "Not written yet.", is left out by ask_index.jl. */
	readonly file: string;
	// allow-any-unicode-next-line
	/** Where the menu bar opens a wiki's panel: `Model › Regression › Linear Models`, else empty. */
	readonly menu: string;
	/** The toolbox the file comes with, else empty. */
	readonly toolbox: string;
	/** For a package or toolbox vignette not compiled, or a package's older than its sources: what the Julia extension compiles `file` from. */
	readonly compile?: { readonly source: string; readonly name: string };
	/** The collection it is part of, when not Pollis. */
	readonly collection?: string;
}

/** The vignettes the registry listed when it was last read, for when it cannot be. */
const REGISTRY_VIGNETTES_KEY = 'pollis.askPollis.registryVignettes';

/** The place in the menu bar of each menu item, by its command: its menu and the submenus that lead to it. */
function menuPaths(tree: readonly IPollisMenuNode[]): Map<string, string> {
	const paths = new Map<string, string>();
	const walk = (nodes: readonly IPollisMenuNode[], path: readonly string[]) => {
		for (const node of nodes) {
			if (node.children) {
				walk(node.children, [...path, node.title]);
			} else if (!paths.has(node.id)) {
				// allow-any-unicode-next-line
				paths.set(node.id, path.join(' › '));
			}
		}
	};
	walk(tree, []);
	return paths;
}

/** The documents of Help > Documentation, the panel wikis (the user's copy when there is one), those of the toolboxes and the package vignettes. */
async function askPollisSources(accessor: ServicesAccessor): Promise<IAskPollisSource[]> {
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const extensionService = accessor.get(IExtensionService);
	const pollisViewsService = accessor.get(IPollisViewsService);
	const toolboxPanelsService = accessor.get(IToolboxPanelsService);
	const requestService = accessor.get(IRequestService);
	const configurationService = accessor.get(IConfigurationService);
	const storageService = accessor.get(IStorageService);
	const secretStorageService = accessor.get(ISecretStorageService);

	const userHome = pathService.userHome({ preferLocal: true });
	const paths = menuPaths(pollisViewsService.getMenuTree());
	const sources: IAskPollisSource[] = Object.entries(POLLIS_DOCUMENTS).map(([file, title]) => ({
		kind: 'document',
		title,
		file: joinPath(userHome, '.pollis', 'documents', file).fsPath,
		menu: '',
		toolbox: '',
	}));

	// The wiki a panel opens, the user's copy when there is one
	const wiki = async (file: string, title: string, menu: string, toolbox: string) => {
		const resolved = await resolveCustomCopy(fileService, pathService, 'wiki', customCopyOverlayUri('wiki', file));
		if (resolved) {
			sources.push({ kind: 'wiki', title, file: resolved.fsPath, menu, toolbox });
		}
	};

	// The Key Points of a panel, written again only when they change, so the index reads them again only then
	const keyPointsFolder = joinPath(userHome, '.pollis', 'documents', 'key-points');
	const keyPoints = async (file: URI, title: string, menu: string, toolbox: string, points: readonly string[]) => {
		if (!points.length) {
			return;
		}
		const text = ['# Key Points', '', ...points.flatMap(point => [`- ${point}`, ''])].join('\n');
		try {
			if (await readText(fileService, file) !== text) {
				await fileService.writeFile(file, VSBuffer.fromString(text));
			}
			sources.push({ kind: 'wiki', title, file: file.fsPath, menu, toolbox });
		} catch {
			// Not written: the panel's wikis are indexed without them
		}
	};

	for (const panel of PANEL_WIKIS) {
		const command = panel.commands.find(command => paths.has(command));
		const menu = command !== undefined ? paths.get(command)! : '';
		const toml = await readText(fileService, FileAccess.asFileUri(`vs/workbench/contrib/model/browser/webviews/${panel.id}.toml`));
		if (toml !== undefined) {
			await keyPoints(joinPath(keyPointsFolder, `${panel.id}.md`), panel.title, menu, '', panelKeyPoints(tomlToPanelData(parseToml(toml))));
		}
		for (const entry of panel.wikis) {
			if (hasKey(entry, { bundled: true }) && entry.bundled) {
				await wiki(entry.file, panel.title, menu, '');
			}
		}
	}

	for (const toolbox of toolboxPanelsService.getToolboxes()) {
		for (const document of toolbox.documents) {
			const pdf = toolboxDocumentPdf(userHome, toolbox, document);
			const compiled = await fileService.exists(pdf);
			sources.push({ kind: 'document', title: document.title, file: pdf.fsPath, menu: '', toolbox: toolbox.title, ...(compiled ? {} : { compile: { source: document.folder.fsPath, name: document.name } }) });
		}
		for (const panel of toolbox.panels) {
			await keyPoints(joinPath(keyPointsFolder, toolbox.id, `${panel.id}.md`), panel.panelTitle, paths.get(panel.command) ?? '', toolbox.title, panel.keyPoints);
		}
		// The wikis are in the extension's wiki/<folder>/, the folder named after its panel (or another name)
		const extension = await extensionService.getExtension(toolbox.extensionId);
		if (!extension) {
			continue;
		}
		const folders = await resolveChildren(fileService, joinPath(extension.extensionLocation, 'wiki'));
		for (const folder of folders.filter(folder => folder.isDirectory)) {
			const panel = toolbox.panels.find(panel => panel.id === folder.name);
			const menu = panel ? paths.get(panel.command) ?? '' : '';
			for (const file of (await resolveChildren(fileService, folder.resource)).filter(file => !file.isDirectory && file.name.endsWith('.md'))) {
				await wiki(`${folder.name}/${file.name}`, panel?.panelTitle ?? toolbox.title, menu, toolbox.title);
			}
		}
	}

	// The works cited, with their abstracts, each written again only when it changes; those no longer cited removed
	const articlesFolder = joinPath(userHome, '.pollis', 'documents', 'articles');
	const { references } = await new ReferenceLibrary(fileService, userHome).pollis();
	const articles = new Set<string>();
	for (const reference of references) {
		const text = articleText(reference);
		if (!text) {
			continue;
		}
		const file = joinPath(articlesFolder, `${reference.key}.md`);
		try {
			if (await readText(fileService, file) !== text) {
				await fileService.writeFile(file, VSBuffer.fromString(text));
			}
			articles.add(file.path);
			sources.push({ kind: 'article', title: reference.title, file: file.fsPath, menu: '', toolbox: '', collection: ASK_ARTICLES });
		} catch {
			// Not written: the other works are indexed without it
		}
	}

	// The vignettes of the packages on this computer, then those of the registry for the other packages
	const installed = await installedVignettes(fileService, pathService);
	const read = await registryVignettes(requestService, configurationService);
	let registry = read.vignettes;
	if (read.error) {
		try {
			registry = JSON.parse(storageService.get(REGISTRY_VIGNETTES_KEY, StorageScope.APPLICATION, '[]'));
		} catch {
			registry = [];
		}
	} else {
		storageService.store(REGISTRY_VIGNETTES_KEY, JSON.stringify(registry), StorageScope.APPLICATION, StorageTarget.MACHINE);
	}
	const vignettes: IVignette[] = [...installed, ...registry.filter(entry => !installed.some(other => other.package === entry.package))];
	for (const entry of vignettes) {
		const title = `${entry.package}.jl`;
		if (entry.source) {
			const pdf = vignettePdf(userHome, entry);
			const compiled = await isVignetteCompiled(fileService, entry, pdf);
			sources.push({ kind: 'vignette', title, file: pdf.fsPath, menu: '', toolbox: '', ...(compiled ? {} : { compile: vignetteSources(entry) }) });
		} else if (entry.pdf.startsWith('file:')) {
			// Published with a PDF on this computer, and no sources; one only on GitHub is left out
			sources.push({ kind: 'vignette', title, file: URI.parse(entry.pdf).fsPath, menu: '', toolbox: '' });
		}
	}

	// The works the Companions and the vignettes cite, from the sources of those compiled, but those in Articles already
	const known = new Set(references.filter(reference => reference.doi && articleText(reference)).map(reference => reference.doi!.toLowerCase()));
	const cited = new Map<string, ICitedWork>();
	for (const source of sources) {
		if ((source.kind === 'document' || source.kind === 'vignette') && source.file.endsWith('.pdf')) {
			for (const work of await citedWorks(fileService, URI.file(`${source.file.slice(0, -'.pdf'.length)}.source`))) {
				if (!known.has(work.doi) && !cited.has(work.doi)) {
					cited.set(work.doi, work);
				}
			}
		}
	}
	const providers = new ProviderRequests(requestService, secretStorageService, CITED_CALL_SITE);
	const abstracts = await citedAbstracts(fileService, providers, joinPath(userHome, '.pollis', 'documents', 'cited-abstracts.json'), [...cited.keys()]);
	for (const work of cited.values()) {
		const abstract = abstracts.get(work.doi);
		if (!abstract) {
			continue;
		}
		const file = joinPath(articlesFolder, `cited-${work.doi.replace(/[^a-z0-9.-]+/g, '_')}.md`);
		const text = `${work.reference}\n\n${abstract}\n`;
		try {
			if (await readText(fileService, file) !== text) {
				await fileService.writeFile(file, VSBuffer.fromString(text));
			}
			articles.add(file.path);
			sources.push({ kind: 'article', title: work.title, file: file.fsPath, menu: '', toolbox: '', collection: ASK_ARTICLES });
		} catch {
			// Not written: the other works are indexed without it
		}
	}

	// The works no longer cited, or whose abstract is gone
	for (const file of await resolveChildren(fileService, articlesFolder)) {
		if (!file.isDirectory && !articles.has(file.resource.path)) {
			await fileService.del(file.resource).catch(() => undefined);
		}
	}
	return sources;
}

/** A work a Companion or a vignette lists in its References, `\nmref{key}{...}`, with a DOI. */
interface ICitedWork {
	readonly doi: string;
	/** Its reference as written, as text, its DOI as an address. */
	readonly reference: string;
	/** Its title, as the reference gives it after the year; the reference itself when it cannot be found. */
	readonly title: string;
}

/** Who asks OpenAlex for the abstracts of the works cited. */
const CITED_CALL_SITE = 'pollis.askPollis.citedWorks';

/** How many works one request to OpenAlex asks for. */
const OPENALEX_BATCH = 50;

/** The combining mark of each accent LaTeX writes as a command, as `\'e` and `\c{c}`. */
const LATEX_ACCENTS: Readonly<Record<string, string>> = {
	'\'': '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', '=': '\u0304', '.': '\u0307',
	'c': '\u0327', 'v': '\u030C', 'u': '\u0306', 'H': '\u030B',
};

/** A reference written in LaTeX as text: its accents as letters, a DOI as its address, its other commands and braces dropped. */
function referenceText(latex: string): string {
	return latex
		.replace(/\\nmdoi\s*\{([^{}]*)\}/g, 'https://doi.org/$1')
		.replace(/\\(?:url|nolinkurl)\s*\{([^{}]*)\}/g, '$1')
		.replace(/\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, '$1')
		.replace(/\\(['`^"~=.])\s*\{?([A-Za-z])\}?/g, (_, accent: string, letter: string) => `${letter}${LATEX_ACCENTS[accent]}`.normalize('NFC'))
		.replace(/\\([cvuH])\s*\{([A-Za-z])\}/g, (_, accent: string, letter: string) => `${letter}${LATEX_ACCENTS[accent]}`.normalize('NFC'))
		.replace(/\\([%&#_$])/g, '$1')
		.replace(/---/g, '\u2014')
		.replace(/--/g, '\u2013')
		.replace(/~|\\[,;: ]/g, ' ')
		.replace(/\\[a-zA-Z]+\*?/g, '')
		.replace(/[{}]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** The works with a DOI that the LaTeX sources in `folder`, and in the folders inside it, list in their References. */
async function citedWorks(fileService: IFileService, folder: URI): Promise<ICitedWork[]> {
	const works: ICitedWork[] = [];
	for (const child of await resolveChildren(fileService, folder)) {
		if (child.isDirectory) {
			works.push(...await citedWorks(fileService, child.resource));
			continue;
		}
		if (!child.name.endsWith('.tex')) {
			continue;
		}
		const text = (await readText(fileService, child.resource))?.replace(/(?<!\\)%.*$/gm, '') ?? '';
		for (const entry of text.matchAll(/\\nmref\s*\{[^{}]*\}\s*(?=\{)/g)) {
			const latex = bracedFrom(text, entry.index + entry[0].length);
			const groups = latex ? /\\nmdoi\s*\{(?<doi>[^{}]+)\}|doi\.org\/(?<address>[^\s{}]+)/.exec(latex)?.groups : undefined;
			const found = (groups?.doi ?? groups?.address)?.trim().replace(/\\(?=[%&#_$])/g, '').replace(/[.,]+$/, '').toLowerCase();
			// A DOI with | or , cannot be asked for among others
			if (!latex || !found || /[|,]/.test(found)) {
				continue;
			}
			const reference = referenceText(latex);
			const title = /\(\d{4}[a-z]?\)\.\s+(?<title>.+?)\.(?:\s|$)/.exec(reference)?.groups?.title ?? reference;
			works.push({ doi: found, reference, title });
		}
	}
	return works;
}

/**
 * The abstracts OpenAlex has of the works of `dois`, by DOI: asked only for those not asked before, and kept in `file`,
 * `null` for a work it has no abstract of; one it could not be asked for is asked for the next time.
 */
async function citedAbstracts(fileService: IFileService, providers: ProviderRequests, file: URI, dois: readonly string[]): Promise<Map<string, string>> {
	let kept: Record<string, string | null> = {};
	try {
		const parsed: unknown = JSON.parse(await readText(fileService, file) ?? '{}');
		if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
			kept = parsed as Record<string, string | null>;
		}
	} catch {
		// Not read: every work is asked for again
	}
	const missing = dois.filter(doi => kept[doi] === undefined);
	let changed = false;
	for (let start = 0; start < missing.length; start += OPENALEX_BATCH) {
		const batch = missing.slice(start, start + OPENALEX_BATCH);
		const filter = encodeURIComponent(`doi:${batch.join('|')}`);
		const context = await providers.ask(API_PROVIDERS.openAlex, { url: `https://api.openalex.org/works?filter=${filter}&per_page=${OPENALEX_BATCH}&select=doi,abstract_inverted_index` });
		const answer = context && isSuccess(context) ? await asJson<{ results?: Pick<IOpenAlexWork, 'doi' | 'abstract_inverted_index'>[] }>(context).catch(() => undefined) : undefined;
		if (!answer?.results) {
			// Not reached, or its budget used up: the rest is asked for the next time
			break;
		}
		const found = new Map(answer.results.map(work => [(work.doi ?? '').replace(/^https?:\/\/doi\.org\//i, '').toLowerCase(), work.abstract_inverted_index]));
		for (const doi of batch) {
			const index = found.get(doi);
			kept[doi] = index ? invertedText(index) : null;
		}
		changed = true;
	}
	if (changed) {
		await fileService.writeFile(file, VSBuffer.fromString(JSON.stringify(kept))).catch(() => undefined);
	}
	return new Map(dois.flatMap(doi => {
		const abstract = kept[doi];
		return abstract ? [[doi, abstract] as const] : [];
	}));
}

/** The authors as a reference names them: A; A and B; A, B and C. */
function authorsText(authors: readonly string[]): string {
	return authors.length <= 2 ? authors.join(' and ') : `${authors.slice(0, -1).join(', ')} and ${authors.at(-1)}`;
}

/**
 * What Articles reads of a work: its reference, with where to find it, then its abstract; nothing for a work without
 * an abstract.
 */
function articleText(reference: IReference): string | undefined {
	const abstract = reference.abstract?.trim();
	if (!abstract) {
		return undefined;
	}
	const venue = referenceVenue(reference);
	const issue = reference.volume ? `${reference.volume}${reference.number ? `(${reference.number})` : ''}` : '';
	const place = [venue, issue].filter(part => part).join(' ') + (reference.pages ? `, ${reference.pages}` : '');
	const address = reference.doi ? `https://doi.org/${reference.doi}` : reference.arxiv ? `https://arxiv.org/abs/${reference.arxiv}` : reference.url ?? reference.oa_url;
	const cited = [
		`${authorsText(reference.authors ?? [])}${reference.year ? ` (${reference.year})` : ''}.`,
		`${reference.title.replace(/[.\s]+$/, '')}.`,
		place ? `${place}.` : '',
		address ?? '',
	].filter(part => part).join(' ');
	return `${cited}\n\n${abstract}\n`;
}

/** The text of `file`, `undefined` when it cannot be read. */
async function readText(fileService: IFileService, file: URI): Promise<string | undefined> {
	try {
		return (await fileService.readFile(file)).value.toString();
	} catch {
		return undefined;
	}
}

/** The files and folders in `folder`, none when it does not exist. */
async function resolveChildren(fileService: IFileService, folder: URI): Promise<readonly { readonly name: string; readonly resource: URI; readonly isDirectory: boolean }[]> {
	try {
		return (await fileService.resolve(folder)).children ?? [];
	} catch {
		return [];
	}
}

CommandsRegistry.registerCommand(ASK_POLLIS_SOURCES_COMMAND_ID, accessor => askPollisSources(accessor));

/** Has the Julia extension index the documents again when a toolbox is installed, updated or removed, its wikis and documents with it. */
class AskPollisToolboxReindex extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.askPollisToolboxReindex';

	constructor(
		@IToolboxPanelsService toolboxPanelsService: IToolboxPanelsService,
		@ICommandService commandService: ICommandService,
	) {
		super();
		// A few seconds after the last change, since installing several toolboxes changes them several times
		const reindex = this._register(new RunOnceScheduler(() => commandService.executeCommand('language-julia.pollisIndexDocuments').catch(() => {
			// The Julia extension is disabled, or not activated yet: the REPL's start indexes them
		}), 3000));
		this._register(toolboxPanelsService.onDidChange(() => reindex.schedule()));
	}
}

registerWorkbenchContribution2(AskPollisToolboxReindex.ID, AskPollisToolboxReindex, WorkbenchPhase.Eventually);
