/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { encodeHex, streamToBuffer, VSBuffer } from '../../../../base/common/buffer.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { hashAsync } from '../../../../base/common/hash.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileLinksService } from '../../../../platform/fileLinks/common/fileLinks.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { gunzip, untar } from '../../compose/browser/latexSource.js';
import { IArticleDownloadService } from '../../compose/common/articleDownload.js';
import { FAMOUS_DOCUMENT_PAGES, SMALL_IMAGE_ELSEWHERE, FAMOUS_DOCUMENTS_COMMAND_ID, IDocumentReading, IExamplePage, IFamousDocument, IFamousDocumentTables, IReadingModel } from '../../compose/common/famousDocuments.js';
import { TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { IScaffoldPanelData } from '../../model/browser/common/model.types.js';
import { panelSteps } from '../../model/browser/common/tomlPanelData.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { allowCatalogueCommand, catalogueActionArguments, registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { pollisNamedFolder } from '../../model/browser/handlers/scaffoldViews.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICatalogueDetailLine, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { asWebviewUri } from '../../webview/common/webview.js';
import { openPageViewer } from './famousDocumentViewer.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Famous Documents, from Explore > Automatic Text Transcription > Browse Famous Documents... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as Text Recognition Benchmarks (atrBenchmarksPage.ts): famous documents to transcribe, from the
// Guodian Laozi to Newton's Principia, with where they are, what they are written on, their scripts and languages, where
// their images and an authoritative transcription are, and what the models Seshat.jl ports read on them; Transcribe a
// Document links the pages of a document ticked that has them (example_pages) into the folder of its Step 1, in
// data/examples of the Pollis Cabinet, where its results are written; the pages themselves, each checked by its SHA-1
// checksum, are kept once, in ~/.pollis/famousDocuments, from the archive of the famous documents' pages
// (FAMOUS_DOCUMENT_PAGES), downloaded the first time (the small image of each of those documents is shipped with Pollis, in
// media/famousDocuments). It then opens the Transcribe a Document page on them, its Step 1 filled in: which documents open, and from which images, is Pollis's, not Seshat.jl's. A click on a document's
// name or small image shows its pages in the page viewer (famousDocumentViewer.ts), from
// where they are kept, adding nothing to the Pollis Cabinet. Everything it shows comes from the tables famous_documents and document_readings of PollisATR (the command
// FAMOUS_DOCUMENTS_COMMAND_ID), which famousDocuments.ts writes. It shares the Learn More of the Transcribe a Document page
// (transcription.toml), whose Famous Documents wiki describes it.

/** The command that opens the page, from Explore > Automatic Text Transcription > Browse Famous Documents... */
export const FAMOUS_DOCUMENTS_PAGE_COMMAND_ID = 'pollis.transcription.famousDocuments';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'famousDocuments';

/** A value no source gives. */
const DASH = '\u2013';

/** The fewest letters a model must have read on a document for its character error rate to count in Lowest and Highest. */
const MINIMUM_LETTERS = 50;

/** The least share of the letters of the model that read most on a document that another must have read for its rate to count. */
const MINIMUM_SHARE = 0.5;

/**
 * The folder of the small images shipped with Pollis: for each document with pages, but those of
 * SMALL_IMAGE_ELSEWHERE, its page of `shown_page` made 200 pixels high or wide, as `<id>.jpg`, and, of a document
 * of several pages, each other page as `<id>-<n>.jpg`, `n` its number from 1.
 */
const SMALL_IMAGES = 'vs/workbench/contrib/explore/browser/media/famousDocuments';

/** The small image of a document: Pollis's own, made from its page of `shown_page`, or, for those of SMALL_IMAGE_ELSEWHERE, its thumbnail. */
function smallImage(document: IFamousDocument): string | null {
	return document.example_pages?.length && !SMALL_IMAGE_ELSEWHERE.includes(document.id)
		? asWebviewUri(FileAccess.asFileUri(`${SMALL_IMAGES}/${document.id}.jpg`)).toString(true)
		: document.thumbnail;
}

/** The small images of each page of a document of several pages, in their order; else none, and none for those of SMALL_IMAGE_ELSEWHERE. */
function smallImages(document: IFamousDocument): string[] | undefined {
	const pages = document.example_pages ?? [];
	if (pages.length < 2 || SMALL_IMAGE_ELSEWHERE.includes(document.id)) {
		return undefined;
	}
	const shown = document.shown_page ?? 0;
	return pages.map((_, index) => asWebviewUri(FileAccess.asFileUri(`${SMALL_IMAGES}/${index === shown ? document.id : `${document.id}-${index + 1}`}.jpg`)).toString(true));
}

/** The texts of the cells and details, made with `localize` once for all the rows. */
function rowTexts() {
	return {
		document: localize('famousDocuments.documentDetails', "Document"),
		readings: localize('famousDocuments.readingsDetails', "What Seshat.jl Read"),
		about: localize('famousDocuments.about', "What It Is"),
		shelfmark: localize('famousDocuments.shelfmark', "Shelfmark"),
		images: localize('famousDocuments.imagesDetails', "Images"),
		transcription: localize('famousDocuments.transcriptionDetails', "Authoritative Transcription"),
		open: localize('famousDocuments.open', "Open"),
		noRate: localize('famousDocuments.noRate', "No character error rate: no open transcription to measure the readings against, or no model Seshat.jl ports reads its script; Expand shows each reading"),
		tooFewLetters: localize('famousDocuments.tooFewLetters', "No model read 50 letters or more of the page; Expand shows each reading"),
		noTime: localize('famousDocuments.noTime', "No model Seshat.jl ports reads its script: lines were found, not read"),
		seconds: localize('famousDocuments.seconds', "{0} s"),
		modelReading: localize('famousDocuments.modelReading', "{0}: {1} readings, {2} letters, character error rate {3}, read in {4} s"),
		modelReadingNoRate: localize('famousDocuments.modelReadingNoRate', "{0}: {1} readings, {2} letters, read in {3} s"),
		detection: localize('famousDocuments.detection', "lines found in {0} s"),
		page: localize('famousDocuments.pageImage', "A page Seshat.jl read; click to open its pages in the page viewer, with a magnifying glass"),
		noWorkDate: localize('famousDocuments.noWorkDate', "The work is of the date of the document, or its date is not known"),
		noComplete: localize('famousDocuments.noComplete', "No copy of the whole document was found online"),
		pageElsewhere: localize('famousDocuments.pageImageElsewhere', "A page Seshat.jl read; click to open where its images are"),
		exampleHint: localize('famousDocuments.exampleHint', "Transcribe a Document opens its pages on the Transcribe a Document page, and keeps the results in {0}, in data/examples of the Pollis Cabinet"),
		reading: localize('famousDocuments.readingLine', "{0}, read by {1}: {2} lines found; at most {3} readings of 8 letters or more, with {4} letters; character error rate {5}"),
		linesOnly: localize('famousDocuments.linesOnly', "{0}: {1} lines found, which no model Seshat.jl ports can read"),
		readingLabel: localize('famousDocuments.readingLabel', "{0}, lines found by {1}"),
	};
}
type RowTexts = ReturnType<typeof rowTexts>;

/** A cell for a value that may be missing: a dash when it is, with the note on it as its hint. */
function textCell(value: string | null, note: string | undefined, url?: string): ICatalogueCell {
	return value === null ? { text: DASH, ...(note ? { hint: note } : {}) } : { text: value, ...(note ? { hint: note } : {}), ...(url ? { url } : {}) };
}

/** A cell of tags, each filtering by itself. */
function tagsCell(values: readonly string[], note: string | undefined): ICatalogueCell {
	return values.length ? { tags: values.map(value => ({ value })), ...(note ? { hint: note } : {}) } : textCell(null, note);
}

/** A range of character error rates, from the lowest to the highest, or one rate when they are the same. */
function rateRange(low: number | null, high: number | null): string {
	if (low === null || high === null) {
		return DASH;
	}
	return low === high ? `${low}%` : `${low}\u2013${high}%`;
}

/** A number of a reading, or a dash. */
function count(value: number | null): string {
	return value === null ? DASH : value.toLocaleString('en-US');
}

/** A recognition model's reading of the lines of one of a document's readings. */
interface IModelEntry {
	readonly reading: IDocumentReading;
	readonly model: IReadingModel;
}

/**
 * The cells `valueId` and `modelId` of the extreme, by `pick` (Math.min or Math.max), of `measure` over `entries`: its value,
 * and the model, or models when several give it, as tags, the pointer on them saying on which image and lines; dashes, with
 * `none` as their hint, when there are no entries.
 */
function extremeCells(valueId: string, modelId: string, entries: readonly IModelEntry[], measure: (entry: IModelEntry) => number, pick: (...values: number[]) => number,
	show: (value: number) => string, none: string, text: RowTexts): Record<string, ICatalogueCell> {
	if (!entries.length) {
		return { [valueId]: { text: DASH, muted: true, hint: none }, [modelId]: { text: DASH, muted: true, hint: none } };
	}
	const value = pick(...entries.map(measure));
	const at = entries.filter(entry => measure(entry) === value);
	const where = [...new Set(at.map(entry => text.readingLabel.replace('{0}', entry.reading.image).replace('{1}', entry.reading.segmentation)))].join('; ');
	return {
		[valueId]: { text: show(value), sort: value, hint: where },
		[modelId]: { tags: [...new Set(at.map(entry => entry.model.model))].map(model => ({ value: model })), hint: where },
	};
}

/** A document as a row of the catalogue: its cells, the words Search finds it by, and its details. */
function documentRow(document: IFamousDocument, readings: readonly IDocumentReading[], text: RowTexts): ICatalogueRow {
	const note = (column: string) => document.notes[column];
	const image = smallImage(document);
	// Each model's reading of the lines of each reading, with the reading it belongs to
	const read = readings.flatMap(reading => (reading.models ?? []).map(model => ({ reading, model })));
	// The rates that say something of the page: of models that read at least 50 letters, and half the letters of the model that read most
	const measured = read.filter(entry => entry.model.cer !== null);
	const mostLetters = Math.max(0, ...measured.map(entry => entry.model.letters));
	const rated = measured.filter(entry => entry.model.letters >= MINIMUM_LETTERS && entry.model.letters >= MINIMUM_SHARE * mostLetters);
	const noRate = measured.length ? text.tooFewLetters : text.noRate;
	const opens = !!document.example_pages?.length && !!document.example_inputs?.page;
	const readingLines = readings.map((reading): ICatalogueDetailLine => ({
		label: text.readingLabel.replace('{0}', reading.image).replace('{1}', reading.segmentation),
		text: [
			reading.recognition === null ? text.linesOnly.replace('{0}', reading.part).replace('{1}', count(reading.lines_found)) : text.reading.replace('{0}', reading.part).replace('{1}', reading.recognition).replace('{2}', count(reading.lines_found)).replace('{3}', count(reading.readings)).replace('{4}', count(reading.letters)).replace('{5}', rateRange(reading.cer_min, reading.cer_max)),
			typeof reading.detection_seconds === 'number' ? text.detection.replace('{0}', String(reading.detection_seconds)) : undefined,
			(reading.models ?? []).map(model => model.cer === null
				? text.modelReadingNoRate.replace('{0}', model.model).replace('{1}', count(model.readings)).replace('{2}', count(model.letters)).replace('{3}', String(model.seconds))
				: text.modelReading.replace('{0}', model.model).replace('{1}', count(model.readings)).replace('{2}', count(model.letters)).replace('{3}', `${model.cer}%`).replace('{4}', String(model.seconds))).join('; '),
			reading.note,
		].filter(part => part).join('. '),
	}));
	return {
		id: document.id,
		search: [document.name, document.held_by ?? '', document.shelfmark ?? '', document.material ?? '', ...document.writing, ...document.scripts, ...document.languages, document.about].join(' '),
		cells: {
			// The page at full size, from the document's pages; without pages of its own, where its images are
			page: !image ? { text: DASH }
				: document.example_pages?.length ? { image, images: smallImages(document), text: document.name, hint: text.page, action: 'showPage' }
					: { image, text: document.name, hint: text.pageElsewhere, ...(document.images_url ? { url: document.images_url } : {}) },
			// Its page at full size, as Page; without pages of its own, its page at its holder or about it
			name: document.example_pages?.length
				? { text: document.name, action: 'showPage', hint: opens ? `${text.page}. ${text.exampleHint.replace('{0}', document.example_inputs?.page ?? '')}` : text.page }
				: { text: document.name, url: document.url },
			date: { ...textCell(document.date, note('date')), sort: document.year },
			workDate: document.work_date === null
				? { text: DASH, muted: true, hint: note('work_date') ?? text.noWorkDate }
				: { ...textCell(document.work_date, note('work_date')), ...(document.work_year === null ? {} : { sort: document.work_year }) },
			heldBy: textCell(document.held_by, note('held_by')),
			material: document.material === null ? textCell(null, note('material')) : { tags: [{ value: document.material }], ...(note('material') ? { hint: note('material') } : {}) },
			writing: tagsCell(document.writing, note('writing')),
			scripts: tagsCell(document.scripts, note('scripts')),
			languages: tagsCell(document.languages, note('languages')),
			images: document.images_url ? { text: text.open, url: document.images_url, ...(note('images_url') ? { hint: note('images_url') } : {}) } : textCell(null, note('images_url')),
			complete: document.complete_url ? { text: text.open, url: document.complete_url } : { text: DASH, muted: true, hint: text.noComplete },
			...extremeCells('lowestRate', 'lowestModel', rated, entry => entry.model.cer ?? 0, Math.min, value => `${value}%`, noRate, text),
			...extremeCells('highestRate', 'highestModel', rated, entry => entry.model.cer ?? 0, Math.max, value => `${value}%`, noRate, text),
			...extremeCells('fastest', 'fastestModel', read, entry => entry.model.seconds, Math.min, value => text.seconds.replace('{0}', String(value)), text.noTime, text),
			...extremeCells('slowest', 'slowestModel', read, entry => entry.model.seconds, Math.max, value => text.seconds.replace('{0}', String(value)), text.noTime, text),
		},
		details: [
			{
				heading: text.document,
				lines: [
					{ label: text.about, text: document.about, url: document.url, urlText: document.url.replace(/^https?:\/\//, '') },
					...(document.shelfmark ? [{ label: text.shelfmark, text: [document.shelfmark, note('shelfmark')].filter(part => part).join('. ') }] : []),
					...(document.images_url
						? [{ label: text.images, text: [note('images_url'), document.images_licence].filter(part => part).join('. '), url: document.images_url, urlText: document.images_url.replace(/^https?:\/\//, '') }]
						: note('images_url') ? [{ label: text.images, text: note('images_url') }] : []),
					...(document.transcription ? [{ label: text.transcription, text: document.transcription, ...(document.transcription_url ? { url: document.transcription_url, urlText: document.transcription_url.replace(/^https?:\/\//, '').replace(/\/wiki\/.*$/, '') } : {}) }] : []),
				],
			},
			...(readingLines.length ? [{ heading: text.readings, lines: readingLines }] : []),
		],
	};
}

/** The services Transcribe a Document and the page viewer of the documents use. */
interface IDocumentServices {
	readonly webviewWorkbenchService: IWebviewWorkbenchService;
	readonly commandService: ICommandService;
	readonly notificationService: INotificationService;
	readonly fileService: IFileService;
	readonly fileLinksService: IFileLinksService;
	readonly pathService: IPathService;
	/** Outside the window: GitHub, where the pages are, lets no page of another origin read its files. */
	readonly downloadService: IArticleDownloadService;
	readonly progressService: IProgressService;
	readonly workspaceContextService: IWorkspaceContextService;
	readonly configurationService: IConfigurationService;
}

/** The services of `accessor` that the actions on the documents use, taken while the command that needs them runs. */
function documentServices(accessor: ServicesAccessor): IDocumentServices {
	return {
		webviewWorkbenchService: accessor.get(IWebviewWorkbenchService),
		commandService: accessor.get(ICommandService),
		notificationService: accessor.get(INotificationService),
		fileService: accessor.get(IFileService),
		fileLinksService: accessor.get(IFileLinksService),
		pathService: accessor.get(IPathService),
		downloadService: accessor.get(IArticleDownloadService),
		progressService: accessor.get(IProgressService),
		workspaceContextService: accessor.get(IWorkspaceContextService),
		configurationService: accessor.get(IConfigurationService),
	};
}

/**
 * The actions on the documents `documents` gives, by their ids: a document's pages at full size in the page viewer
 * (`showPage`), and Transcribe a Document opened on a document ticked (`openInTranscription`), their pages downloaded
 * the first time.
 */
function documentActions(services: IDocumentServices, documents: () => ReadonlyMap<string, IFamousDocument>) {
	const { webviewWorkbenchService, commandService, notificationService, fileService, fileLinksService, pathService, downloadService, progressService, workspaceContextService, configurationService } = services;
	const userHome = pathService.userHome({ preferLocal: true });
	/** The folder in which the Transcribe a Document page's Page Image finds a name alone: data/examples of the Pollis Cabinet. */
	const pageFolder = panelSteps(TRANSCRIPTION_METADATA.transcription).flatMap(step => step.inputs).find(input => input.id === 'page')?.defaultFolder ?? 'data/examples';
	/** Where the pages are kept, once for all: a folder of Pollis's, as Pkg deletes from the Julia depot any artifact no package names. */
	const pagesHome = joinPath(userHome, '.pollis', 'famousDocuments');
	/** The folder of the archive of the famous documents' pages: downloaded, checked by its SHA-256 checksum and unpacked the first time. */
	const pagesArchive = async (): Promise<URI> => {
		const folder = joinPath(pagesHome, FAMOUS_DOCUMENT_PAGES.treeSha1);
		if (await fileService.exists(folder)) {
			return folder;
		}
		const context = await downloadService.request({ type: 'GET', url: FAMOUS_DOCUMENT_PAGES.url, callSite: 'famousDocuments.artifact' }, CancellationToken.None);
		if (!isSuccess(context)) {
			throw new Error(localize('famousDocuments.artifactStatus', "The pages of the famous documents could not be downloaded from {0}: the server returned {1}.", FAMOUS_DOCUMENT_PAGES.url, context.res.statusCode ?? '?'));
		}
		const archive = (await streamToBuffer(context.stream)).buffer;
		const checksum = encodeHex(VSBuffer.wrap(new Uint8Array(await crypto.subtle.digest('SHA-256', archive as Uint8Array<ArrayBuffer>))));
		if (checksum !== FAMOUS_DOCUMENT_PAGES.sha256) {
			throw new Error(localize('famousDocuments.artifactChecksum', "The archive of the famous documents' pages is not the one Pollis expects (SHA-256 {0}, not {1}): it has changed at {2}.", checksum, FAMOUS_DOCUMENT_PAGES.sha256, FAMOUS_DOCUMENT_PAGES.url));
		}
		// Unpacked beside its folder, then moved there, so that an unpacking stopped halfway leaves no folder that seems installed
		const partial = joinPath(pagesHome, `${FAMOUS_DOCUMENT_PAGES.treeSha1}.partial`);
		if (await fileService.exists(partial)) {
			await fileService.del(partial, { recursive: true });
		}
		for (const [path, data] of untar(await gunzip(archive))) {
			await fileService.writeFile(joinPath(partial, path), VSBuffer.wrap(data));
		}
		await fileService.move(partial, folder, true);
		return folder;
	};
	/** The folder of `document` among those of the pages: the one Transcribe a Document opens, or, for a document that does not open there, one named by its id. */
	const folderName = (document: IFamousDocument) => document.example_inputs?.page ?? document.id;
	/** The bytes of `page`, once they are checked against its SHA-1 checksum. */
	const checkedPage = async (page: IExamplePage, content: VSBuffer): Promise<VSBuffer> => {
		const checksum = await hashAsync(content);
		if (checksum !== page.sha1) {
			throw new Error(localize('famousDocuments.checksum', "{0} is not the image Pollis expects (SHA-1 {1}, not {2}): it has changed at {3}.", page.file, checksum, page.sha1, page.url));
		}
		return content;
	};
	/**
	 * The folder that holds the pages of `document` as they were published: in the archive of the famous documents' pages, or,
	 * for a document it does not hold, in a folder beside it, downloaded the first time from where each was published.
	 */
	const publishedPages = async (document: IFamousDocument): Promise<URI> => {
		if (FAMOUS_DOCUMENT_PAGES.documents.includes(document.id)) {
			return joinPath(await pagesArchive(), folderName(document));
		}
		const folder = joinPath(pagesHome, folderName(document));
		for (const page of document.example_pages ?? []) {
			const file = joinPath(folder, page.file);
			if (await fileService.exists(file)) {
				continue;
			}
			const context = await downloadService.request({ type: 'GET', url: page.url, callSite: 'famousDocuments.pages' }, CancellationToken.None);
			if (!isSuccess(context)) {
				throw new Error(localize('famousDocuments.downloadStatus', "{0} could not be downloaded: the server returned {1}.", page.file, context.res.statusCode ?? '?'));
			}
			await fileService.writeFile(file, await checkedPage(page, await streamToBuffer(context.stream)));
		}
		return folder;
	};
	/** What `task` gives, with a notification that says the pages of `document` are being fetched. */
	const gettingPages = (document: IFamousDocument, task: () => Promise<URI>): Promise<URI> => progressService.withProgress(
		{ location: ProgressLocation.Notification, title: localize('famousDocuments.downloading', "Getting the pages of {0}...", document.name) }, task);
	/**
	 * The folder of `document` in data/examples of the Pollis Cabinet, where Transcribe a Document writes its lines, its
	 * description and its transcription, with links to its pages, which stay where publishedPages keeps them; copies of them
	 * only where links are not allowed. A page that is there as a file is kept.
	 */
	const transcriptionFolder = async (document: IFamousDocument): Promise<URI> => {
		const folder = joinPath(await pollisNamedFolder(pageFolder, fileService, pathService, workspaceContextService, configurationService), folderName(document));
		let published: URI | undefined;
		for (const page of document.example_pages ?? []) {
			const file = joinPath(folder, page.file);
			const there = await fileService.stat(file).catch(() => undefined);
			if (there && !there.isSymbolicLink) {
				continue;
			}
			published ??= await publishedPages(document);
			const original = joinPath(published, page.file);
			const content = await checkedPage(page, (await fileService.readFile(original)).value);
			try {
				await fileLinksService.linkFile(original, file);
			} catch {
				await fileService.writeFile(file, content);
			}
		}
		return folder;
	};
	/** The pages of `id` at full size in the page viewer, as they were published, on the page `index`, or the one its small image shows first. */
	const showPage = async (id: string | undefined, index?: number) => {
		const document = id ? documents().get(id) : undefined;
		if (!document?.example_pages?.length) {
			return;
		}
		const folder = await gettingPages(document, () => publishedPages(document));
		openPageViewer(webviewWorkbenchService, document.name, folder, document.example_pages.map(page => page.file), index ?? document.shown_page ?? 0, document.caption);
	};
	/** The Transcribe a Document page opened on the first document of `ids` with pages to open, downloaded the first time, its Step 1 filled in. */
	const openInTranscription = async (ids: readonly string[]) => {
		const opens = (candidate: IFamousDocument) => !!candidate.example_pages?.length && !!candidate.example_inputs?.page;
		const document = ids.map(id => documents().get(id)).find((candidate): candidate is IFamousDocument => !!candidate && opens(candidate));
		if (!document?.example_inputs) {
			const examples = [...documents().values()].filter(opens).map(candidate => candidate.name);
			notificationService.info(localize('famousDocuments.noExample', "Tick a document that opens in Transcribe a Document: {0}.", examples.join(', ')));
			return;
		}
		const folder = await gettingPages(document, () => transcriptionFolder(document));
		// The folder by its full path, as OK writes it in Page Image, so that Step 1's code reads it wherever Julia runs
		await commandService.executeCommand(TRANSCRIPTION_COMMAND_ID, { ...document.example_inputs, page: folder.fsPath });
	};
	return { showPage, openInTranscription };
}

/** The documents of PollisATR, by their ids. */
async function readDocuments(commandService: ICommandService): Promise<Map<string, IFamousDocument>> {
	const tables = await commandService.executeCommand<IFamousDocumentTables>(FAMOUS_DOCUMENTS_COMMAND_ID);
	if (!tables) {
		throw new Error(localize('famousDocuments.noTables', "PollisATR gave no documents"));
	}
	return new Map(tables.documents.map(document => [document.id, document] as const));
}

/** The command a saved Famous Documents runs for Transcribe a Document, with the ids of the documents ticked. */
const TRANSCRIBE_COMMAND_ID = 'pollis.famousDocuments.transcribe';
/** The command a saved Famous Documents runs when a small image is clicked, with the document's id and the place of the image. */
const SHOW_PAGE_COMMAND_ID = 'pollis.famousDocuments.showPage';

CommandsRegistry.registerCommand(TRANSCRIBE_COMMAND_ID, async (accessor, args: unknown) => {
	const services = documentServices(accessor);
	const documents = await readDocuments(services.commandService);
	await documentActions(services, () => documents).openInTranscription(catalogueActionArguments(args).ids);
});
CommandsRegistry.registerCommand(SHOW_PAGE_COMMAND_ID, async (accessor, args: unknown) => {
	const services = documentServices(accessor);
	const documents = await readDocuments(services.commandService);
	const { ids, index } = catalogueActionArguments(args);
	await documentActions(services, () => documents).showPage(ids[0], index);
});
allowCatalogueCommand(TRANSCRIBE_COMMAND_ID);
allowCatalogueCommand(SHOW_PAGE_COMMAND_ID);

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/**
 * The page's Powered by and Learn More: DuckDB, which keeps its tables and answers its queries, and the wikis and references of
 * Transcribe a Document; Seshat.jl, whose readings it shows, stays among the packages Ask Pollis looks up first.
 */
const PAGE_DATA: IScaffoldPanelData = {
	...TRANSCRIPTION_METADATA.transcription,
	packages: [{ name: 'DuckDB', github: 'https://github.com/duckdb/duckdb', papers: [] }],
	requires: TRANSCRIPTION_METADATA.transcription.packages.map(pkg => pkg.name),
};

/** Opens Famous Documents, or shows it again when it is open. */
async function openFamousDocumentsPage(accessor: ServicesAccessor): Promise<void> {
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
	const services = documentServices(accessor);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('famousDocuments.title', "Famous Documents");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [FileAccess.asFileUri(SMALL_IMAGES)] },
			extension: undefined,
		},
		'pollis.transcription.famousDocuments',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, 40)));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, PAGE_DATA, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	const userHome = pathService.userHome({ preferLocal: true });

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return webviewInput.webview.postMessage(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'famousDocuments', title, PAGE_DATA, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	/** The documents as last read, by their ids, for Transcribe a Document. */
	let documents = new Map<string, IFamousDocument>();
	const sendState = async () => {
		const tables = await commandService.executeCommand<IFamousDocumentTables>(FAMOUS_DOCUMENTS_COMMAND_ID);
		if (!tables) {
			throw new Error(localize('famousDocuments.noTables', "PollisATR gave no documents"));
		}
		documents = new Map(tables.documents.map(document => [document.id, document] as const));
		const text = rowTexts();
		await send({
			command: 'state',
			rows: tables.documents.map(document => documentRow(document, tables.readings.filter(reading => reading.document === document.id), text)),
			summary: localize('famousDocuments.summary', "{0} tried with Seshat.jl", new Set(tables.readings.map(reading => reading.document)).size),
			countHint: joinPath(userHome, '.pollis', 'atr', 'PollisATR.duckdb').fsPath,
		});
	};
	const { showPage, openInTranscription } = documentActions(services, () => documents);
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await sendState().catch(error => send({ command: 'state', error: toErrorMessage(error) }));
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true }) && message.action === 'transcribe') {
				await openInTranscription(message.ids);
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true }) && message.action === 'showPage') {
				await showPage(message.ids[0], typeof message.index === 'number' ? message.index : undefined);
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(rows: number): ICataloguePage {
	const intro = localize('famousDocuments.intro', "Famous documents to transcribe, carved, handwritten or printed, from the Guodian Laozi to Newton's Principia, with where their images and an authoritative transcription are, and what the models Seshat.jl ports read on them. A name opens its page; Expand shows its details and readings; Transcribe a Document opens a document ticked on the Transcribe a Document page.");
	return {
		title: localize('famousDocuments.title', "Famous Documents"),
		// The small images of the pages read, from Wikimedia Commons and the libraries' image servers
		imgSrc: 'https:',
		introHtml: htmlEsc(intro),
		extraCss: `${compareCss}
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }
		/* The documents centred in their columns, as the benchmarks of Text Recognition Benchmarks; headings and tags on one line */
		.catalogue thead th, .catalogue thead th.number, .catalogue tr.catalogueRow td, .catalogue tr.catalogueRow td.number { text-align: center; }
		.catalogue th, .catalogue button.tag { white-space: nowrap; }`,
		rows,
		sortColumn: 'date',
		columns: [
			{ id: 'page', label: localize('famousDocuments.page', "Page"), hint: localize('famousDocuments.pageHint', "A page Seshat.jl read, small; a click opens it in the page viewer, with a magnifying glass") },
			{ id: 'name', label: localize('famousDocuments.name', "Document"), hint: localize('famousDocuments.nameHint', "The document's name; a click opens the page Seshat.jl read in the page viewer, as Page does"), kind: 'title' },
			{ id: 'date', label: localize('famousDocuments.date', "Document Date"), hint: localize('famousDocuments.dateHint', "When the document itself was written or printed; the pointer on it says how the date is known, where it is disputed") },
			{ id: 'workDate', label: localize('famousDocuments.workDate', "Work Date"), hint: localize('famousDocuments.workDateHint', "When the work the document holds was written, where the work is older than the document, a copy, translation or printing of it; for a document of several works, the work of the page shown; a dash where the work is of the document's date or its date is not known") },
			{ id: 'heldBy', label: localize('famousDocuments.heldBy', "Held By"), hint: localize('famousDocuments.heldByHint', "The library, museum or archive that holds it; Expand gives its shelfmark") },
			{ id: 'material', label: localize('famousDocuments.material', "Material"), hint: localize('famousDocuments.materialHint', "What it is written on"), filter: true },
			{ id: 'writing', label: localize('famousDocuments.writing', "Writing"), hint: localize('famousDocuments.writingHint', "Carved, Handwritten or Printed"), filter: true },
			{ id: 'scripts', label: localize('famousDocuments.scripts', "Scripts"), hint: localize('famousDocuments.scriptsHint', "Its scripts, by the names of the List of Scripts of Text Recognition Models by Script Type where it has them"), filter: true },
			{ id: 'languages', label: localize('famousDocuments.languages', "Languages"), hint: localize('famousDocuments.languagesHint', "The languages of its text"), filter: true },
			{ id: 'images', label: localize('famousDocuments.images', "Images"), hint: localize('famousDocuments.imagesHint', "Where its images can be seen or downloaded; a dash where none are open to all, the pointer on it saying where they are") },
			{ id: 'complete', label: localize('famousDocuments.complete', "Complete Document"), hint: localize('famousDocuments.completeHint', "Where the whole document can be perused, page after page, at its holder or in a complete facsimile; a dash where none was found") },
			{ id: 'lowestRate', label: localize('famousDocuments.lowestRate', "Lowest"), hint: localize('famousDocuments.lowestRateHint', "The lowest character error rate of the models Seshat.jl ports on the page read, measured against its authoritative transcription, counting only the models that read 50 letters or more of it and at least half the letters of the model that read most; the pointer says on which image and lines; a dash where there is none to measure against or no model reads its script"), kind: 'number', group: 'rate' },
			{ id: 'lowestModel', label: localize('famousDocuments.lowestModel', "Model"), hint: localize('famousDocuments.lowestModelHint', "The recognition model of the lowest character error rate"), filter: true, group: 'rate' },
			{ id: 'highestRate', label: localize('famousDocuments.highestRate', "Highest"), hint: localize('famousDocuments.highestRateHint', "The highest character error rate of the models Seshat.jl ports on the page read, counting only the models that read 50 letters or more of it and at least half the letters of the model that read most; the pointer says on which image and lines"), kind: 'number', group: 'rate' },
			{ id: 'highestModel', label: localize('famousDocuments.highestModel', "Model"), hint: localize('famousDocuments.highestModelHint', "The recognition model of the highest character error rate"), group: 'rate' },
			{ id: 'fastest', label: localize('famousDocuments.fastest', "Fastest"), hint: localize('famousDocuments.fastestHint', "The fewest seconds a recognition model took to read the lines found on the page read, all of them on one Mac, after a first reading that the models' compiling is not counted in; finding the lines not counted; the pointer says on which image and lines"), kind: 'number', group: 'time' },
			{ id: 'fastestModel', label: localize('famousDocuments.fastestModel', "Model"), hint: localize('famousDocuments.fastestModelHint', "The recognition model that read the lines fastest"), group: 'time' },
			{ id: 'slowest', label: localize('famousDocuments.slowest', "Slowest"), hint: localize('famousDocuments.slowestHint', "The most seconds a recognition model took to read the lines found on the page read; the pointer says on which image and lines"), kind: 'number', group: 'time' },
			{ id: 'slowestModel', label: localize('famousDocuments.slowestModel', "Model"), hint: localize('famousDocuments.slowestModelHint', "The recognition model that read the lines slowest"), group: 'time' },
		],
		groups: [
			{ id: 'rate', label: localize('famousDocuments.errorRate', "Character Error Rate"), hint: localize('famousDocuments.errorRateHint', "The lowest and highest character error rates of the models Seshat.jl ports on the page read, and their models; Expand shows each model's rate") },
			{ id: 'time', label: localize('famousDocuments.readingTime', "Reading Time"), hint: localize('famousDocuments.readingTimeHint', "The fewest and most seconds a recognition model took to read the lines found on the page read, and their models; Expand shows each model's time") },
		],
		actions: [
			{ id: 'transcribe', label: localize('famousDocuments.openInTranscription', "Transcribe a Document"), hint: localize('famousDocuments.openInTranscriptionHint', "Open the Transcribe a Document page on the document ticked, its pages, downloaded the first time, and what is known of them filled in Step 1, its results kept in data/examples of the Pollis Cabinet: the pointer on a document's name says whether it opens there") },
		],
		// What a copy saved by Save Panel As runs for the button and for a small image clicked
		commands: { transcribe: TRANSCRIBE_COMMAND_ID, showPage: SHOW_PAGE_COMMAND_ID },
		text: {
			count: localize('famousDocuments.count', "{0} of {1} documents"),
			searchHint: localize('famousDocuments.searchHint', "The documents whose name, holder, shelfmark, material, scripts, languages or description hold these words"),
			noMatch: localize('famousDocuments.noMatch', "No document matches the search and the filters."),
			loading: localize('famousDocuments.loading', "Reading the documents..."),
			unreadable: localize('famousDocuments.unreadable', "The documents could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(rows: number): string {
	return buildCatalogueHtml(pageOptions(rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: FAMOUS_DOCUMENTS_PAGE_COMMAND_ID,
			title: localize2('famousDocuments.action', "Browse Famous Documents"),
			category: localize2('famousDocuments.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openFamousDocumentsPage(accessor);
	}
});
