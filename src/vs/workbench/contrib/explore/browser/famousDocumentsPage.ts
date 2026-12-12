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
import { basename, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { gunzip, untar } from '../../compose/browser/latexSource.js';
import { FAMOUS_DOCUMENT_PAGES, FAMOUS_DOCUMENTS_COMMAND_ID, IDocumentReading, IFamousDocument, IFamousDocumentTables } from '../../compose/common/famousDocuments.js';
import { TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { panelSteps } from '../../model/browser/common/tomlPanelData.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { pollisNamedFolder } from '../../model/browser/handlers/scaffoldViews.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICatalogueDetailLine, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { asWebviewUri } from '../../webview/common/webview.js';
import { openPageViewer } from './famousDocumentViewer.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Famous Documents, from Explore > Transcription > Browse Famous Documents... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as ATR Benchmarks (atrBenchmarksPage.ts): famous documents to transcribe, from the
// Guodian Laozi to Newton's Principia, with where they are, what they are written on, their scripts and languages, where
// their images and an authoritative transcription are, and what the models Seshat.jl ports read on them; Transcribe a
// Document copies the pages of a document ticked that has them (example_pages) into the folder of its Step 1, in
// data/examples of the Pollis Cabinet, from the artifact of the famous documents' pages (FAMOUS_DOCUMENT_PAGES), installed
// in the Julia depot the first time (the small image of each of those documents is shipped with Pollis, in
// media/famousDocuments), each checked by its SHA-1 checksum, and opens the Transcribe a Document page on them, its
// Step 1 filled in: which documents open, and from which images, is Pollis's, not Seshat.jl's. A click on a document's
// name or small image copies its pages there too and shows them in the page viewer (famousDocumentViewer.ts). Everything it shows comes from the tables famous_documents and document_readings of PollisATR (the command
// FAMOUS_DOCUMENTS_COMMAND_ID), which famousDocuments.ts writes. It shares the Learn More of the Transcribe a Document page
// (transcription.toml), whose Famous Documents wiki describes it.

/** The command that opens the page, from Explore > Transcription > Browse Famous Documents... */
export const FAMOUS_DOCUMENTS_PAGE_COMMAND_ID = 'pollis.transcription.famousDocuments';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'famousDocuments';

/** A value no source gives. */
const DASH = '\u2013';

/**
 * The folder of the small images shipped with Pollis: for each document whose pages are in the artifact
 * (FAMOUS_DOCUMENT_PAGES), its page of `shown_page` made 200 pixels high or wide, as `<id>.jpg`.
 */
const SMALL_IMAGES = 'vs/workbench/contrib/explore/browser/media/famousDocuments';

/** The small image of a document: Pollis's own, made from its page of `shown_page`, when its pages are in the artifact; else its thumbnail. */
function smallImage(document: IFamousDocument): string | null {
	return FAMOUS_DOCUMENT_PAGES.documents.includes(document.id)
		? asWebviewUri(FileAccess.asFileUri(`${SMALL_IMAGES}/${document.id}.jpg`)).toString(true)
		: document.thumbnail;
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
		rateHint: localize('famousDocuments.rateHint', "Character error rates of {0} across the models and the lines found; Expand shows each reading"),
		noRate: localize('famousDocuments.noRate', "No character error rate: no open transcription to measure the readings against, or no model Seshat.jl ports reads its script; Expand shows each reading"),
		modelUnknown: localize('famousDocuments.modelUnknown', "Which model read with this rate was not recorded"),
		page: localize('famousDocuments.pageImage', "A page Seshat.jl read; click to open its pages at full size"),
		noComplete: localize('famousDocuments.noComplete', "No copy of the whole document was found online"),
		pageElsewhere: localize('famousDocuments.pageImageElsewhere', "A page Seshat.jl read; click to open where its images are"),
		exampleHint: localize('famousDocuments.exampleHint', "Transcribe a Document downloads its pages into {0}, in data/examples of the Pollis Cabinet, and opens them on the Transcribe a Document page"),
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

/** A document as a row of the catalogue: its cells, the words Search finds it by, and its details. */
function documentRow(document: IFamousDocument, readings: readonly IDocumentReading[], text: RowTexts): ICatalogueRow {
	const note = (column: string) => document.notes[column];
	const image = smallImage(document);
	const rates = readings.flatMap(reading => [reading.cer_min, reading.cer_max]).filter((rate): rate is number => rate !== null);
	const lowest = rates.length ? Math.min(...rates) : null;
	// The readings of the lowest rate, and their models: more than one when the lines of BLLA and of PP-OCRv6 give the same rate
	const best = readings.filter(reading => lowest !== null && reading.cer_min === lowest);
	const models = [...new Set(best.flatMap(reading => reading.best ? reading.best.split('; ') : []))];
	const opens = !!document.example_pages?.length && !!document.example_inputs?.page;
	const readingLines = readings.map((reading): ICatalogueDetailLine => ({
		label: text.readingLabel.replace('{0}', reading.image).replace('{1}', reading.segmentation),
		text: [
			reading.recognition === null ? text.linesOnly.replace('{0}', reading.part).replace('{1}', count(reading.lines_found)) : text.reading.replace('{0}', reading.part).replace('{1}', reading.recognition).replace('{2}', count(reading.lines_found)).replace('{3}', count(reading.readings)).replace('{4}', count(reading.letters)).replace('{5}', rateRange(reading.cer_min, reading.cer_max)),
			reading.note,
		].filter(part => part).join('. '),
	}));
	return {
		id: document.id,
		search: [document.name, document.held_by ?? '', document.shelfmark ?? '', document.material ?? '', ...document.writing, ...document.scripts, ...document.languages, document.about].join(' '),
		cells: {
			// The page at full size, from the document's pages; without pages of its own, where its images are
			page: !image ? { text: DASH }
				: document.example_pages?.length ? { image, text: document.name, hint: text.page, action: 'showPage' }
					: { image, text: document.name, hint: text.pageElsewhere, ...(document.images_url ? { url: document.images_url } : {}) },
			// Its page at full size, as Page; without pages of its own, its page at its holder or about it
			name: document.example_pages?.length
				? { text: document.name, action: 'showPage', hint: opens ? `${text.page}. ${text.exampleHint.replace('{0}', document.example_inputs?.page ?? '')}` : text.page }
				: { text: document.name, url: document.url },
			date: { ...textCell(document.date, note('date')), sort: document.year },
			heldBy: textCell(document.held_by, note('held_by')),
			material: document.material === null ? textCell(null, note('material')) : { tags: [{ value: document.material }], ...(note('material') ? { hint: note('material') } : {}) },
			writing: tagsCell(document.writing, note('writing')),
			scripts: tagsCell(document.scripts, note('scripts')),
			languages: tagsCell(document.languages, note('languages')),
			images: document.images_url ? { text: text.open, url: document.images_url, ...(note('images_url') ? { hint: note('images_url') } : {}) } : textCell(null, note('images_url')),
			complete: document.complete_url ? { text: text.open, url: document.complete_url } : { text: DASH, muted: true, hint: text.noComplete },
			lowestRate: lowest === null
				? { text: DASH, muted: true, hint: text.noRate }
				: { text: `${lowest}%`, sort: lowest, hint: text.rateHint.replace('{0}', rateRange(lowest, Math.max(...rates))) },
			// The model, or models, of the lowest rate; the pointer says on which lines and image
			model: lowest === null ? { text: DASH, muted: true, hint: text.noRate }
				: models.length ? { tags: models.map(value => ({ value })), hint: best.map(reading => text.readingLabel.replace('{0}', reading.image).replace('{1}', reading.segmentation)).join('; ') }
					: { text: DASH, hint: text.modelUnknown },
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

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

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
	const requestService = accessor.get(IRequestService);
	const progressService = accessor.get(IProgressService);
	const workspaceContextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);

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
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, TRANSCRIPTION_METADATA.transcription, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	const userHome = pathService.userHome({ preferLocal: true });

	const send = (state: ICatalogueState) => webviewInput.webview.postMessage(state);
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
	/** The folder in which the Transcribe a Document page's Page Image finds a name alone: data/examples of the Pollis Cabinet. */
	const pageFolder = panelSteps(TRANSCRIPTION_METADATA.transcription).flatMap(step => step.inputs).find(input => input.id === 'page')?.defaultFolder ?? 'data/examples';
	/** The artifacts folder of the Julia depot, where Seshat.jl's models are installed too. */
	const depotArtifacts = joinPath(userHome, '.julia', 'artifacts');
	/** The folder of the artifact of the famous documents' pages: downloaded, checked by its SHA-256 checksum and unpacked the first time. */
	const pagesArtifact = async (): Promise<URI> => {
		const folder = joinPath(depotArtifacts, FAMOUS_DOCUMENT_PAGES.treeSha1);
		if (await fileService.exists(folder)) {
			return folder;
		}
		const context = await requestService.request({ type: 'GET', url: FAMOUS_DOCUMENT_PAGES.url, callSite: 'famousDocuments.artifact' }, CancellationToken.None);
		if (!isSuccess(context)) {
			throw new Error(localize('famousDocuments.artifactStatus', "The pages of the famous documents could not be downloaded from {0}: the server returned {1}.", FAMOUS_DOCUMENT_PAGES.url, context.res.statusCode ?? '?'));
		}
		const archive = (await streamToBuffer(context.stream)).buffer;
		const checksum = encodeHex(VSBuffer.wrap(new Uint8Array(await crypto.subtle.digest('SHA-256', archive as Uint8Array<ArrayBuffer>))));
		if (checksum !== FAMOUS_DOCUMENT_PAGES.sha256) {
			throw new Error(localize('famousDocuments.artifactChecksum', "The archive of the famous documents' pages is not the one Pollis expects (SHA-256 {0}, not {1}): it has changed at {2}.", checksum, FAMOUS_DOCUMENT_PAGES.sha256, FAMOUS_DOCUMENT_PAGES.url));
		}
		// Unpacked beside its folder, then moved there, so that an unpacking stopped halfway leaves no folder that seems installed
		const partial = joinPath(depotArtifacts, `${FAMOUS_DOCUMENT_PAGES.treeSha1}.partial`);
		if (await fileService.exists(partial)) {
			await fileService.del(partial, { recursive: true });
		}
		for (const [path, data] of untar(await gunzip(archive))) {
			await fileService.writeFile(joinPath(partial, path), VSBuffer.wrap(data));
		}
		await fileService.move(partial, folder, true);
		return folder;
	};
	/**
	 * The pages of `document` missing from `folder`, checked by their SHA-1 checksums before they are saved: copied from the
	 * artifact of the famous documents' pages, or, for a document it does not hold, downloaded from where each was published.
	 */
	const downloadPages = async (document: IFamousDocument, folder: URI) => {
		const inArtifact = FAMOUS_DOCUMENT_PAGES.documents.includes(document.id);
		for (const page of document.example_pages ?? []) {
			const file = joinPath(folder, page.file);
			if (await fileService.exists(file)) {
				continue;
			}
			let content: VSBuffer;
			if (inArtifact) {
				content = (await fileService.readFile(joinPath(await pagesArtifact(), basename(folder), page.file))).value;
			} else {
				const context = await requestService.request({ type: 'GET', url: page.url, callSite: 'famousDocuments.pages' }, CancellationToken.None);
				if (!isSuccess(context)) {
					throw new Error(localize('famousDocuments.downloadStatus', "{0} could not be downloaded: the server returned {1}.", page.file, context.res.statusCode ?? '?'));
				}
				content = await streamToBuffer(context.stream);
			}
			const checksum = await hashAsync(content);
			if (checksum !== page.sha1) {
				throw new Error(localize('famousDocuments.checksum', "{0} is not the image Pollis expects (SHA-1 {1}, not {2}): it has changed at {3}.", page.file, checksum, page.sha1, page.url));
			}
			await fileService.writeFile(file, content);
		}
	};
	/** The folder `name` of data/examples in the Pollis Cabinet, with the pages of `document`, copied there the first time. */
	const documentPages = async (document: IFamousDocument, name: string): Promise<URI> => {
		const folder = joinPath(await pollisNamedFolder(pageFolder, fileService, pathService, workspaceContextService, configurationService), name);
		await progressService.withProgress(
			{ location: ProgressLocation.Notification, title: localize('famousDocuments.downloading', "Getting the pages of {0}...", document.name) },
			() => downloadPages(document, folder));
		return folder;
	};
	/** The pages of `id` at full size in the page viewer, on the one its small image shows. */
	const showPage = async (id: string | undefined) => {
		const document = id ? documents.get(id) : undefined;
		if (!document?.example_pages?.length) {
			return;
		}
		// The folder Transcribe a Document opens, or, for a document that does not open there, one named by its id
		const folder = await documentPages(document, document.example_inputs?.page ?? document.id);
		openPageViewer(webviewWorkbenchService, document.name, folder, document.example_pages.map(page => page.file), document.shown_page ?? 0);
	};
	/** The Transcribe a Document page opened on the first document of `ids` with pages to open, downloaded the first time, its Step 1 filled in. */
	const openInTranscription = async (ids: readonly string[]) => {
		const opens = (candidate: IFamousDocument) => !!candidate.example_pages?.length && !!candidate.example_inputs?.page;
		const document = ids.map(id => documents.get(id)).find((candidate): candidate is IFamousDocument => !!candidate && opens(candidate));
		if (!document?.example_inputs) {
			const examples = [...documents.values()].filter(opens).map(candidate => candidate.name);
			notificationService.info(localize('famousDocuments.noExample', "Tick a document that opens in Transcribe a Document: {0}.", examples.join(', ')));
			return;
		}
		const folder = await documentPages(document, document.example_inputs.page);
		// The folder by its full path, as OK writes it in Page Image, so that Step 1's code reads it wherever Julia runs
		await commandService.executeCommand(TRANSCRIPTION_COMMAND_ID, { ...document.example_inputs, page: folder.fsPath });
	};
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
				await showPage(message.ids[0]);
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageHtml(rows: number): string {
	const intro = localize('famousDocuments.intro', "Famous documents to transcribe, carved, handwritten or printed, from the Guodian Laozi to Newton's Principia, with where their images and an authoritative transcription are, and what the models Seshat.jl ports read on them. A name opens its page; Expand shows its details and readings; Transcribe a Document opens a document ticked on the Transcribe a Document page.");
	return buildCatalogueHtml({
		title: localize('famousDocuments.title', "Famous Documents"),
		omitPoweredBy: true,
		// The small images of the pages read, from Wikimedia Commons and the libraries' image servers
		imgSrc: 'https:',
		introHtml: htmlEsc(intro),
		extraCss: `${compareCss}
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }
		/* The documents centred in their columns, as the benchmarks of ATR Benchmarks; headings and tags on one line */
		.catalogue thead th, .catalogue thead th.number, .catalogue tr.catalogueRow td, .catalogue tr.catalogueRow td.number { text-align: center; }
		.catalogue th, .catalogue button.tag { white-space: nowrap; }`,
		rows,
		sortColumn: 'date',
		columns: [
			{ id: 'page', label: localize('famousDocuments.page', "Page"), hint: localize('famousDocuments.pageHint', "A page Seshat.jl read, small; a click opens it at full size") },
			{ id: 'name', label: localize('famousDocuments.name', "Document"), hint: localize('famousDocuments.nameHint', "The document's name; a click opens the page Seshat.jl read at full size, as Page does"), kind: 'title' },
			{ id: 'date', label: localize('famousDocuments.date', "Date"), hint: localize('famousDocuments.dateHint', "When it was written or printed; the pointer on it says how the date is known, where it is disputed") },
			{ id: 'heldBy', label: localize('famousDocuments.heldBy', "Held By"), hint: localize('famousDocuments.heldByHint', "The library, museum or archive that holds it; Expand gives its shelfmark") },
			{ id: 'material', label: localize('famousDocuments.material', "Material"), hint: localize('famousDocuments.materialHint', "What it is written on"), filter: true },
			{ id: 'writing', label: localize('famousDocuments.writing', "Writing"), hint: localize('famousDocuments.writingHint', "Carved, Handwritten or Printed"), filter: true },
			{ id: 'scripts', label: localize('famousDocuments.scripts', "Scripts"), hint: localize('famousDocuments.scriptsHint', "Its scripts, by the names of the Scripts overview of ATR Models where it has them"), filter: true },
			{ id: 'languages', label: localize('famousDocuments.languages', "Languages"), hint: localize('famousDocuments.languagesHint', "The languages of its text"), filter: true },
			{ id: 'images', label: localize('famousDocuments.images', "Images"), hint: localize('famousDocuments.imagesHint', "Where its images can be seen or downloaded; a dash where none are open to all, the pointer on it saying where they are") },
			{ id: 'complete', label: localize('famousDocuments.complete', "Complete Document"), hint: localize('famousDocuments.completeHint', "Where the whole document can be perused, page after page, at its holder or in a complete facsimile; a dash where none was found") },
			{ id: 'lowestRate', label: localize('famousDocuments.lowestRate', "Lowest Error Rate"), hint: localize('famousDocuments.lowestRateHint', "The lowest character error rate of the models Seshat.jl ports on the page read, measured against its authoritative transcription; a dash where there is none to measure against or no model reads its script"), kind: 'number' },
			{ id: 'model', label: localize('famousDocuments.model', "Model"), hint: localize('famousDocuments.modelHint', "The recognition model of the lowest error rate; the pointer on it says which model found the lines, and Expand shows every reading"), filter: true },
		],
		actions: [
			{ id: 'transcribe', label: localize('famousDocuments.openInTranscription', "Transcribe a Document"), hint: localize('famousDocuments.openInTranscriptionHint', "Open the Transcribe a Document page on the document ticked, its pages and what is known of them filled in Step 1, downloaded into data/examples of the Pollis Cabinet the first time: the pointer on a document's name says whether it opens there") },
		],
		text: {
			count: localize('famousDocuments.count', "{0} of {1} documents"),
			searchHint: localize('famousDocuments.searchHint', "The documents whose name, holder, shelfmark, material, scripts, languages or description hold these words"),
			noMatch: localize('famousDocuments.noMatch', "No document matches the search and the filters."),
			loading: localize('famousDocuments.loading', "Reading the documents..."),
			unreadable: localize('famousDocuments.unreadable', "The documents could not be read: {0}"),
		},
	});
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
