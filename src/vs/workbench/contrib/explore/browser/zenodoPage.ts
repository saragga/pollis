/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken, CancellationTokenSource } from '../../../../base/common/cancellation.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { isCancellationError } from '../../../../base/common/errors.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IDialogService, IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IChecksumService } from '../../../../platform/checksum/common/checksumService.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { asJson, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { allowCatalogueCommand, catalogueActionArguments, registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueDetailSection, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { ZENODO_METADATA } from '../../model/browser/webviews/zenodo.data.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { defaultCopyFolder } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { IZenodoSearch, ZENODO_REPOSITORY_COMMAND_ID } from '../common/zenodo.js';
import { atrModelsFolder, IModelOrigin, keepModelFile, modelFolderName } from './atrModelsPage.js';

// Zenodo Repository, from Explore > Access Data Sources > Zenodo Repository (explore.contribution.ts), in the Catalogue
// style of the scaffold (scaffoldCatalogue.ts), with a search form above it: the records of Zenodo that a search finds,
// by words, resource type and community, read from Zenodo's REST API 100 at a time (four requests of 25, the most it
// answers without a key), with More Results for the next 100. Download Files saves the files of the records picked: those
// of a record of text recognition models in models/atr of the Pollis Cabinet, each model kept in PollisATR as it is saved, which
// Browse Text Recognition Models by Script Type lists, the others in the data folder of the Pollis Cabinet.

/** The name of the page for the rows the user chose (webviewPager.ts). */
const ROWS_PAGE = 'zenodo';

const ZENODO_API = 'https://zenodo.org/api/records';

/** The records of one request, the most Zenodo gives without a key. */
const PAGE_SIZE = 25;

/** The requests of one search, or of More Results. */
const PAGES_AT_ONCE = 4;

/** The deepest record Zenodo pages to. */
const DEEPEST = 10000;

/** A record of Zenodo, in the fields of its REST API the page reads. */
interface IZenodoRecord {
	readonly id: number;
	readonly doi?: string;
	readonly doi_url?: string;
	readonly links?: { readonly self_html?: string };
	readonly stats?: { readonly downloads?: number; readonly views?: number };
	readonly files?: readonly { readonly key: string; readonly size: number; readonly links?: { readonly self?: string } }[];
	readonly metadata: {
		readonly title?: string;
		readonly description?: string;
		readonly publication_date?: string;
		readonly version?: string;
		readonly keywords?: readonly string[];
		readonly access_right?: string;
		readonly license?: { readonly id?: string };
		readonly resource_type?: { readonly type?: string; readonly title?: string };
		readonly creators?: readonly { readonly name?: string }[];
	};
}

interface IZenodoAnswer {
	readonly hits?: { readonly total?: number; readonly hits?: readonly IZenodoRecord[] };
	readonly message?: string;
}

/** What the page sends its handler beside the catalogue's messages: a search, or the next records of the last one. */
type ZenodoMessage =
	| CatalogueMessage
	| { readonly command: 'search'; readonly query: string; readonly type: string; readonly community: string }
	| { readonly command: 'more' };

/** The address of a page of the records a search finds, the most recent first when it has no words. */
function searchUrl(search: IZenodoSearch, page: number): string {
	const query = search.query?.trim() ?? '';
	const parameters = new URLSearchParams({ size: String(PAGE_SIZE), page: String(page), sort: query ? 'bestmatch' : 'mostrecent' });
	if (query) {
		parameters.set('q', query);
	}
	if (search.type) {
		parameters.set('type', search.type);
	}
	if (search.community?.trim()) {
		parameters.set('communities', search.community.trim());
	}
	return `${ZENODO_API}?${parameters.toString()}`;
}

/** The records of the pages `first` to `first + PAGES_AT_ONCE - 1` of a search, and how many it finds in all. */
async function searchZenodo(requestService: IRequestService, search: IZenodoSearch, first: number): Promise<{ total: number; records: IZenodoRecord[] }> {
	const records: IZenodoRecord[] = [];
	let total = 0;
	for (let page = first; page < first + PAGES_AT_ONCE && (page - 1) * PAGE_SIZE < DEEPEST; page++) {
		const context = await requestService.request({ type: 'GET', url: searchUrl(search, page), headers: { Accept: 'application/json' }, callSite: 'zenodo.search' }, CancellationToken.None);
		const answer = await asJson<IZenodoAnswer>(context).catch(() => undefined);
		if (!isSuccess(context)) {
			throw new Error(answer?.message ?? localize('zenodo.status', "Zenodo answered with the status {0}.", context.res.statusCode ?? 0));
		}
		const hits = answer?.hits?.hits ?? [];
		total = answer?.hits?.total ?? 0;
		records.push(...hits);
		if (hits.length < PAGE_SIZE) {
			break;
		}
	}
	return { total, records };
}

/** A licence of Zenodo by its usual name: `cc-by-4.0` as CC BY 4.0. */
function licenceName(id: string | undefined): string | undefined {
	if (!id) {
		return undefined;
	}
	const creativeCommons = /^cc(?<zero>0)?-(?:(?<terms>[a-z-]+)-)?(?<version>\d\.\d)$/i.exec(id);
	if (creativeCommons?.groups) {
		const { zero, terms, version } = creativeCommons.groups;
		return zero ? `CC0 ${version}` : `CC ${(terms ?? '').toUpperCase()} ${version}`;
	}
	return id;
}

/** The authors as the references of Pollis name them: surnames, up to three, and "et al." after the first from four. */
function creatorsText(creators: readonly { readonly name?: string }[]): string {
	const surnames = creators.map(creator => (creator.name ?? '').split(',')[0].trim()).filter(name => name);
	if (surnames.length > 3) {
		return localize('zenodo.etAl', "{0} et al.", surnames[0]);
	}
	return surnames.length > 1 ? localize('zenodo.and', "{0} and {1}", surnames.slice(0, -1).join(', '), surnames[surnames.length - 1]) : surnames[0] ?? '';
}

/** The text of a description written in HTML, its paragraphs and lines kept apart, cut at about `most` characters. */
function plainText(html: string, most: number): string {
	const text = html
		.replace(/<\s*(?:br|\/p|\/li|\/h\d)\s*\/?>/gi, '\n')
		.replace(/<[^>]*>/g, '')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, '\'')
		.replace(/[ \t]+/g, ' ')
		.replace(/\n\s*\n+/g, '\n')
		.trim();
	return text.length > most ? `${text.slice(0, most).replace(/\s+\S*$/, '')}...` : text;
}

function megabytes(bytes: number): string {
	return bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} kB` : bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(2)} GB`;
}

/** The texts of the rows and their details, made here as the handler makes the rows. */
function rowTexts() {
	return {
		open: localize('zenodo.accessOpen', "Open"),
		restricted: localize('zenodo.accessRestricted', "Restricted"),
		embargoed: localize('zenodo.accessEmbargoed', "Embargoed"),
		closed: localize('zenodo.accessClosed', "Closed"),
		description: localize('zenodo.description', "Description"),
		files: (count: number) => localize('zenodo.filesHeading', "Files ({0})", count),
		record: localize('zenodo.record', "Record"),
		doi: localize('zenodo.doi', "DOI"),
		page: localize('zenodo.page', "Page"),
		version: localize('zenodo.version', "Version"),
		keywords: localize('zenodo.keywords', "Key words"),
		views: localize('zenodo.views', "Views"),
		authors: localize('zenodo.authors', "Authors"),
	};
}

/**
 * A record as a row of the catalogue: its title, type, authors, date, licence, access, files, size and downloads; its
 * description, files and links in its details; and, in a cell no column shows, its `rank` in Zenodo's answer, which the
 * rows are sorted by at first.
 */
function zenodoRow(record: IZenodoRecord, rank: number, text: ReturnType<typeof rowTexts>): ICatalogueRow {
	const metadata = record.metadata;
	const files = record.files ?? [];
	const bytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
	const access = metadata.access_right === 'open' ? text.open : metadata.access_right === 'restricted' ? text.restricted : metadata.access_right === 'embargoed' ? text.embargoed : metadata.access_right === 'closed' ? text.closed : undefined;
	const licence = licenceName(metadata.license?.id);
	const creators = metadata.creators ?? [];
	const details: ICatalogueDetailSection[] = [];
	const recordLines = [
		...(creators.length > 1 ? [{ label: text.authors, text: creators.map(creator => creator.name ?? '').filter(name => name).join('; ') }] : []),
		...(record.doi ? [{ label: text.doi, text: '', url: record.doi_url ?? `https://doi.org/${record.doi}`, urlText: record.doi }] : []),
		...(record.links?.self_html ? [{ label: text.page, text: '', url: record.links.self_html, urlText: record.links.self_html }] : []),
		...(metadata.version ? [{ label: text.version, text: metadata.version }] : []),
		...(metadata.keywords?.length ? [{ label: text.keywords, text: metadata.keywords.join(', ') }] : []),
		...(typeof record.stats?.views === 'number' ? [{ label: text.views, text: record.stats.views.toLocaleString() }] : []),
	];
	details.push({ heading: text.record, lines: recordLines });
	if (metadata.description) {
		details.push({ heading: text.description, lines: plainText(metadata.description, 1500).split('\n').map(line => ({ text: line })) });
	}
	if (files.length) {
		details.push({ heading: text.files(files.length), lines: files.map(file => ({ text: `${file.key} (${megabytes(file.size ?? 0)})` })) });
	}
	return {
		id: String(record.id),
		cells: {
			title: { text: metadata.title ?? String(record.id) },
			type: metadata.resource_type?.title ? { text: metadata.resource_type.title } : {},
			creators: { text: creatorsText(creators), hint: creators.map(creator => creator.name ?? '').filter(name => name).join('; ') },
			published: metadata.publication_date ? { text: metadata.publication_date } : {},
			licence: licence ? { text: licence } : {},
			access: access ? { text: access, muted: metadata.access_right !== 'open' } : {},
			files: { number: files.length },
			size: files.length ? { text: megabytes(bytes), sort: bytes } : {},
			downloads: typeof record.stats?.downloads === 'number' ? { number: record.stats.downloads } : {},
			rank: { number: rank },
		},
		details,
	};
}

/** Whether a record's files are those of a text recognition model: one `.mlmodel` or `.safetensors` file at least, as PP-OCRv6's `medium.safetensors`, beside only its metadata. */
function isKrakenModel(record: IZenodoRecord): boolean {
	const files = record.files ?? [];
	return files.some(file => /\.(?:mlmodel|safetensors)$/i.test(file.key)) && files.every(file => /\.(?:mlmodel|safetensors|json|md|txt)$/i.test(file.key));
}

/** The services Download Files of the records of Zenodo uses. */
interface IZenodoServices {
	readonly fileService: IFileService;
	readonly checksumService: IChecksumService;
	readonly commandService: ICommandService;
	readonly notificationService: INotificationService;
	readonly requestService: IRequestService;
	readonly progressService: IProgressService;
	readonly dialogService: IDialogService;
	readonly fileDialogService: IFileDialogService;
	readonly contextService: IWorkspaceContextService;
	readonly configurationService: IConfigurationService;
}

/** The services of `accessor` that Download Files uses, taken while the command that needs them runs. */
function zenodoServices(accessor: ServicesAccessor): IZenodoServices {
	return {
		fileService: accessor.get(IFileService),
		checksumService: accessor.get(IChecksumService),
		commandService: accessor.get(ICommandService),
		notificationService: accessor.get(INotificationService),
		requestService: accessor.get(IRequestService),
		progressService: accessor.get(IProgressService),
		dialogService: accessor.get(IDialogService),
		fileDialogService: accessor.get(IFileDialogService),
		contextService: accessor.get(IWorkspaceContextService),
		configurationService: accessor.get(IConfigurationService),
	};
}

/** Downloads the files of the records picked, once their number, size and folders are agreed. */
async function downloadRecords(services: IZenodoServices, picked: readonly IZenodoRecord[]): Promise<void> {
	const { fileService, checksumService, commandService, notificationService, requestService, progressService, dialogService, fileDialogService, contextService, configurationService } = services;
	const open = picked.filter(record => record.metadata.access_right === 'open' && record.files?.length);
	if (!open.length) {
		notificationService.info(localize('zenodo.nothingToDownload', "None of the records picked has open files to download."));
		return;
	}
	// text recognition models go in models/atr of the Pollis Cabinet, the other records in zenodo/ of its data folder; a
	// folder is asked for only when one of them is needed and there is no Pollis Cabinet
	const needsModels = open.some(isKrakenModel);
	const needsData = open.some(record => !isKrakenModel(record));
	let modelsFolder = needsModels ? await atrModelsFolder(contextService, fileService, configurationService, false) : undefined;
	let dataFolder = needsData ? await defaultCopyFolder(contextService, fileService, configurationService) : undefined;
	if ((needsModels && !modelsFolder) || (needsData && !dataFolder)) {
		const chosen = await fileDialogService.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, title: localize('zenodo.chooseFolder', "Choose the Folder for the Files of Zenodo"), openLabel: localize('zenodo.chooseFolderLabel', "Choose") });
		if (!chosen?.[0]) {
			return;
		}
		modelsFolder ??= chosen[0];
		dataFolder ??= chosen[0];
	}
	const zenodoFolder = dataFolder && joinPath(dataFolder, 'zenodo');
	// A model in a folder named after it, its record's title, and with its number too when another record picked has
	// that title; the files of another record in a folder named by its number
	const modelNames = new Map<number, string>();
	for (const record of open.filter(isKrakenModel)) {
		const name = modelFolderName(record.metadata.title ?? '') || String(record.id);
		modelNames.set(record.id, [...modelNames.values()].includes(name) ? `${name}-${record.id}` : name);
	}
	const folderOf = (record: IZenodoRecord) => isKrakenModel(record) ? joinPath(modelsFolder!, modelNames.get(record.id) ?? String(record.id)) : joinPath(zenodoFolder!, String(record.id));
	const files = open.flatMap(record => (record.files ?? []).flatMap(file => file.links?.self ? [{ record, key: file.key, size: file.size ?? 0, url: file.links.self }] : []));
	const bytes = files.reduce((sum, file) => sum + file.size, 0);
	const folders = [...new Set(open.map(record => joinPath(folderOf(record), '..').fsPath))];
	const { confirmed } = await dialogService.confirm({
		message: localize('zenodo.confirm', "Download {0} files, {1} in all, of {2} records?", files.length, megabytes(bytes), open.length),
		detail: localize('zenodo.confirmDetail', "Each record's files go in a folder of its own, named after the model for a model and by its number for any other record, in:\n{0}", folders.join('\n')),
		primaryButton: localize({ key: 'zenodo.download', comment: ['&& denotes a mnemonic'] }, "&&Download"),
	});
	if (!confirmed) {
		return;
	}
	// models/atr made, with the README of models, now that it is needed
	if (needsModels) {
		await atrModelsFolder(contextService, fileService, configurationService, true);
	}
	const cancellation = new CancellationTokenSource();
	let kept = 0;
	const saved = await progressService.withProgress({ location: ProgressLocation.Notification, title: localize('zenodo.downloading', "Downloading from Zenodo"), cancellable: true }, async progress => {
		let done = 0;
		for (const file of files) {
			if (cancellation.token.isCancellationRequested) {
				break;
			}
			const target = joinPath(folderOf(file.record), ...file.key.split('/').filter(part => part && part !== '..'));
			progress.report({ message: localize('zenodo.downloadingFile', "{0} ({1} of {2})", file.key, done + 1, files.length), increment: 100 / files.length });
			// A file already saved whole is not downloaded again
			const existing = await fileService.stat(target).catch(() => undefined);
			if (existing?.size !== file.size) {
				const context = await requestService.request({ type: 'GET', url: file.url, callSite: 'zenodo.download' }, cancellation.token);
				if (!isSuccess(context)) {
					throw new Error(localize('zenodo.downloadFailed', "{0} could not be downloaded: Zenodo answered with the status {1}.", file.key, context.res.statusCode ?? 0));
				}
				await fileService.writeFile(target, context.stream);
			}
			done++;
		}
		// Each text recognition model whose files are all saved kept in PollisATR, with its record's authors, licence and page,
		// once its metadata.json, which says more of it, is saved beside it
		for (const record of open.filter(isKrakenModel)) {
			const recordFiles = files.filter(file => file.record === record);
			if (cancellation.token.isCancellationRequested || !(await Promise.all(recordFiles.map(file => fileService.exists(joinPath(folderOf(record), file.key))))).every(saved => saved)) {
				continue;
			}
			const origin: IModelOrigin = {
				authors: (record.metadata.creators ?? []).map(creator => creator.name ?? '').filter(name => name).join('; ') || undefined,
				licence: licenceName(record.metadata.license?.id),
				source: record.links?.self_html ?? `https://zenodo.org/records/${record.id}`,
				title: record.metadata.title,
			};
			for (const file of recordFiles.filter(candidate => /\.(?:mlmodel|safetensors)$/i.test(candidate.key))) {
				if (await keepModelFile(fileService, commandService, checksumService, joinPath(folderOf(record), file.key), Date.now(), origin)) {
					kept++;
				}
			}
		}
		return done;
	}, () => cancellation.cancel()).catch(error => {
		// Cancel keeps the files saved so far
		if (isCancellationError(error)) {
			return undefined;
		}
		throw error;
	}).finally(() => cancellation.dispose());
	if (saved === undefined) {
		return;
	}
	const folder = folderOf(open[0]);
	const message = kept
		? localize('zenodo.downloadedModels', "{0} files downloaded from Zenodo, and {1} models kept in PollisATR, which Browse Text Recognition Models by Script Type lists.", saved, kept)
		: localize('zenodo.downloaded', "{0} files downloaded from Zenodo.", saved);
	notificationService.prompt(Severity.Info, message, [{
		label: localize('zenodo.openFolder', "Open Folder"),
		run: () => commandService.executeCommand('revealFileInOS', folder),
	}]);
}

/** Opens the page of each record picked on Zenodo, in Pollis's browser. */
async function openRecords(commandService: ICommandService, picked: readonly IZenodoRecord[]): Promise<void> {
	for (const record of picked) {
		await openInBrowser(record.links?.self_html ?? `https://zenodo.org/records/${record.id}`, commandService);
	}
}

/** The records of Zenodo of the ids `ids`, read again: those Zenodo does not give are left out. */
async function readRecords(requestService: IRequestService, ids: readonly string[]): Promise<IZenodoRecord[]> {
	const records: IZenodoRecord[] = [];
	for (const id of ids.filter(candidate => /^\d+$/.test(candidate))) {
		const context = await requestService.request({ type: 'GET', url: `${ZENODO_API}/${id}`, headers: { Accept: 'application/json' }, callSite: 'zenodo.record' }, CancellationToken.None);
		const record = isSuccess(context) ? await asJson<IZenodoRecord>(context).catch(() => undefined) : undefined;
		if (record) {
			records.push(record);
		}
	}
	return records;
}

/** The command a saved Zenodo Repository runs for Download Files, with the ids of the records picked. */
const DOWNLOAD_COMMAND_ID = 'pollis.zenodo.downloadFiles';
/** The command a saved Zenodo Repository runs for Open on Zenodo, with the ids of the records picked. */
const OPEN_COMMAND_ID = 'pollis.zenodo.openRecords';

CommandsRegistry.registerCommand(DOWNLOAD_COMMAND_ID, async (accessor, args: unknown) => {
	const services = zenodoServices(accessor);
	await downloadRecords(services, await readRecords(services.requestService, catalogueActionArguments(args).ids));
});
CommandsRegistry.registerCommand(OPEN_COMMAND_ID, async (accessor, args: unknown) => {
	const commandService = accessor.get(ICommandService);
	const ids = catalogueActionArguments(args).ids;
	// The page of a record is known by its number: nothing to read again
	for (const id of ids.filter(candidate => /^\d+$/.test(candidate))) {
		await openInBrowser(`https://zenodo.org/records/${id}`, commandService);
	}
});
allowCatalogueCommand(DOWNLOAD_COMMAND_ID);
allowCatalogueCommand(OPEN_COMMAND_ID);

/** The open page, so a second request shows it again. */
let openPage: { readonly input: WebviewInput; readonly search: (search: IZenodoSearch) => void } | undefined;

/** Opens Zenodo Repository on `search`, or shows it again when it is open, searching anew when `search` is given. */
async function openZenodoPage(accessor: ServicesAccessor, search: IZenodoSearch | undefined): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const editorService = accessor.get(IEditorService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);
	const requestService = accessor.get(IRequestService);
	const services = zenodoServices(accessor);

	if (openPage && !openPage.input.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage.input, openPage.input.group ?? -1, false);
		if (search) {
			openPage.search(search);
		}
		return;
	}
	const title = localize('zenodo.title', "Zenodo Repository");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.zenodo',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	const post = (message: object) => webviewInput.webview.postMessage(message);
	openPage = { input: webviewInput, search: shown => post({ command: 'zenodoSearch', search: shown }) };
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, 40), search ?? {}));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'zenodo', title, ZENODO_METADATA.zenodo, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	const text = rowTexts();

	// The search shown, the records it found so far, how many it finds in all, and the page of the next request
	let current: IZenodoSearch = search ?? {};
	let records: IZenodoRecord[] = [];
	let total = 0;
	let nextPage = 1;
	/** Counts the searches, so that the answer of one overtaken by another is dropped. */
	let searches = 0;

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return post(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'zenodo', title, ZENODO_METADATA.zenodo, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40), search ?? {}), () => shownState));
	const sendRecords = () => {
		send({
			command: 'state',
			rows: records.map((record, rank) => zenodoRow(record, rank, text)),
			summary: localize('zenodo.found', "{0} found on Zenodo", total.toLocaleString()),
			countHint: searchUrl(current, 1),
		});
		post({ command: 'zenodoMore', more: records.length < Math.min(total, DEEPEST) });
	};
	const runSearch = async (more: boolean) => {
		const run = ++searches;
		const found = await searchZenodo(requestService, current, more ? nextPage : 1);
		if (run !== searches) {
			return;
		}
		records = more ? [...records, ...found.records.filter(record => !records.some(other => other.id === record.id))] : found.records;
		total = found.total;
		nextPage = (more ? nextPage : 1) + PAGES_AT_ONCE;
		sendRecords();
	};
	const searchOrSay = (more: boolean) => runSearch(more).catch(error => send({ command: 'state', error: toErrorMessage(error) }));


	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: ZenodoMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await searchOrSay(false);
			} else if (message.command === 'search' && hasKey(message, { query: true, type: true, community: true })) {
				current = { query: String(message.query), type: String(message.type), community: String(message.community) };
				await searchOrSay(false);
			} else if (message.command === 'more') {
				await searchOrSay(true);
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true })) {
				const picked = records.filter(record => message.ids.includes(String(record.id)));
				if (message.action === 'download') {
					await downloadRecords(services, picked);
				} else if (message.action === 'open') {
					await openRecords(commandService, picked);
				}
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The search form above the catalogue: words, resource type and community, and More Results under the table. */
function searchHtml(search: IZenodoSearch): string {
	const types: [string, string][] = [
		['', localize('zenodo.allTypes', "All Types")],
		['dataset', localize('zenodo.dataset', "Dataset")],
		['model', localize('zenodo.model', "Model")],
		['software', localize('zenodo.software', "Software")],
		['publication', localize('zenodo.publication', "Publication")],
	];
	return `
		<div class="controls zenodoSearch">
			<label>${htmlEsc(localize('zenodo.searchLabel', "Search Zenodo:"))} <input type="search" id="zenodoQuery" value="${htmlEsc(search.query ?? '')}" title="${htmlEsc(localize('zenodo.queryHint', "Words of the records' titles, descriptions, authors or key words; Zenodo's query syntax works too, as \"exact words\", AND, OR, or title:words. With no words, the most recent records first."))}"></label>
			<label>${htmlEsc(localize('zenodo.typeLabel', "Type:"))} <select id="zenodoType" title="${htmlEsc(localize('zenodo.typeHint', "The resource type of the records: Model for trained models, Dataset for data"))}">${types.map(([value, label]) => `<option value="${value}"${value === (search.type ?? '') ? ' selected' : ''}>${htmlEsc(label)}</option>`).join('')}</select></label>
			<label>${htmlEsc(localize('zenodo.communityLabel', "Community:"))} <input type="text" id="zenodoCommunity" value="${htmlEsc(search.community ?? '')}" placeholder="${htmlEsc(localize('zenodo.communityPlaceholder', "Any"))}" title="${htmlEsc(localize('zenodo.communityHint', "The id of a community of Zenodo, as in its address zenodo.org/communities/id: ocr_models holds models that Kraken runs"))}"></label>
			<button class="action" id="zenodoSearchButton">${htmlEsc(localize('zenodo.searchButton', "Search"))}</button>
		</div>`;
}

/** The script of the search form: it sends a search, says that it is searching, and fills the form when the handler opens another search. */
const SEARCH_JS = `
	const zenodoQuery = document.getElementById('zenodoQuery');
	const zenodoType = document.getElementById('zenodoType');
	const zenodoCommunity = document.getElementById('zenodoCommunity');
	const zenodoMore = document.createElement('button');
	zenodoMore.className = 'link zenodoMore';
	zenodoMore.textContent = TEXT.zenodoMore;
	zenodoMore.hidden = true;
	document.getElementById('pager').after(zenodoMore);
	function searching() {
		document.getElementById('count').textContent = TEXT.zenodoSearching;
	}
	function searchZenodo() {
		filters = {};
		page = 0;
		opened = '';
		searching();
		vscode.postMessage({ command: 'search', query: zenodoQuery.value, type: zenodoType.value, community: zenodoCommunity.value });
	}
	document.getElementById('zenodoSearchButton').addEventListener('click', searchZenodo);
	[zenodoQuery, zenodoCommunity].forEach(field => field.addEventListener('keydown', event => {
		if (event.key === 'Enter') { searchZenodo(); }
	}));
	zenodoType.addEventListener('change', searchZenodo);
	zenodoMore.addEventListener('click', () => {
		zenodoMore.hidden = true;
		searching();
		vscode.postMessage({ command: 'more' });
	});
	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command === 'zenodoMore') {
			zenodoMore.hidden = !message.more;
		} else if (message.command === 'zenodoSearch') {
			zenodoQuery.value = message.search.query || '';
			zenodoType.value = message.search.type || '';
			zenodoCommunity.value = message.search.community || '';
			searchZenodo();
		}
	});
`;

/** The page, showing `rows` rows at a time at first, with the search form filled with `search`: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(rows: number, search: IZenodoSearch): ICataloguePage {
	return {
		title: localize('zenodo.title', "Zenodo Repository"),
		omitPoweredBy: !ZENODO_METADATA.zenodo.packages.length,
		introHtml: htmlEsc(localize('zenodo.intro', "Zenodo Repository searches Zenodo, the open repository of CERN, for datasets, trained models, software and publications, by their words, resource type and community. Download Files saves the open files of the records picked in the Pollis Cabinet: a text recognition model in models/atr, where Browse Text Recognition Models by Script Type lists it, the others in the data folder.")),
		extraCss: `${compareCss}
		.container { max-width: 1300px; }
		.catalogue .zenodoSearch { margin-bottom: 8px; }
		.catalogue input#zenodoQuery { width: 280px; }
		.catalogue input#zenodoCommunity { width: 120px; }
		.catalogue button.zenodoMore { display: block; margin: 0 auto 12px auto; }`,
		rows,
		omitSearch: true,
		headHtml: searchHtml(search),
		extraJs: `
	TEXT.zenodoMore = ${JSON.stringify(localize('zenodo.more', "More Results"))};
	TEXT.zenodoSearching = ${JSON.stringify(localize('zenodo.searching', "Searching Zenodo..."))};
	${SEARCH_JS}`,
		sortColumn: 'rank',
		columns: [
			{ id: 'title', label: localize('zenodo.titleColumn', "Title"), hint: localize('zenodo.titleHint', "The record's title"), kind: 'title' },
			{ id: 'type', label: localize('zenodo.type', "Type"), hint: localize('zenodo.typeColumnHint', "The record's resource type"), filter: true },
			{ id: 'creators', label: localize('zenodo.creators', "Authors"), hint: localize('zenodo.creatorsHint', "The record's authors: up to three surnames, else the first followed by et al.") },
			{ id: 'published', label: localize('zenodo.published', "Published"), hint: localize('zenodo.publishedHint', "The day the record, in this version, was published") },
			{ id: 'licence', label: localize('zenodo.licence', "Licence"), hint: localize('zenodo.licenceHint', "The licence of the record's files"), filter: true },
			{ id: 'access', label: localize('zenodo.access', "Access"), hint: localize('zenodo.accessHint', "Open: anyone can download the files; Restricted: on request to the authors; Embargoed: open from a later day; Closed: not shared"), filter: true },
			{ id: 'files', label: localize('zenodo.files', "Files"), hint: localize('zenodo.filesHint', "The number of the record's files"), kind: 'number' },
			{ id: 'size', label: localize('zenodo.size', "Size"), hint: localize('zenodo.sizeHint', "The size of the record's files, all together"), kind: 'number' },
			{ id: 'downloads', label: localize('zenodo.downloads', "Downloads"), hint: localize('zenodo.downloadsHint', "How many times the record's files were downloaded"), kind: 'number' },
		],
		actions: [
			{ id: 'download', label: localize('zenodo.downloadFiles', "Download Files"), hint: localize('zenodo.downloadFilesHint', "Save the open files of the records picked, each record in a folder of its own: a text recognition model in models/atr of the Pollis Cabinet, kept in PollisATR for Browse Text Recognition Models by Script Type, the others in the data folder") },
			{ id: 'open', label: localize('zenodo.openOnZenodo', "Open on Zenodo"), hint: localize('zenodo.openOnZenodoHint', "Open the page of each record picked on Zenodo") },
		],
		// What a copy saved by Save Panel As runs for the buttons
		commands: { download: DOWNLOAD_COMMAND_ID, open: OPEN_COMMAND_ID },
		text: {
			count: localize('zenodo.count', "{0} of {1} records"),
			searchHint: '',
			noMatch: localize('zenodo.noMatch', "No record matches the search and the filters."),
			loading: localize('zenodo.loading', "Searching Zenodo..."),
			unreadable: localize('zenodo.unreadable', "Zenodo could not be searched: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(rows: number, search: IZenodoSearch): string {
	return buildCatalogueHtml(pageOptions(rows, search));
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: ZENODO_REPOSITORY_COMMAND_ID, title: localize2('zenodo.action', "Zenodo Repository"), category: localize2('zenodo.category', "Explore"), f1: true });
	}
	run(accessor: ServicesAccessor, search?: IZenodoSearch): Promise<void> {
		return openZenodoPage(accessor, search);
	}
});
