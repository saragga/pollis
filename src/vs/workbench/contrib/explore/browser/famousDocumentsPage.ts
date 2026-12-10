/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { FAMOUS_DOCUMENTS_COMMAND_ID, IDocumentReading, IFamousDocument, IFamousDocumentTables } from '../../compose/common/famousDocuments.js';
import { TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICatalogueDetailLine, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Famous Documents, from Explore > Transcription > Browse Famous Documents... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as ATR Benchmarks (atrBenchmarksPage.ts): famous documents to transcribe, from the
// Guodian Laozi to Newton's Principia, with where they are, what they are written on, their scripts and languages, where
// their images and an authoritative transcription are, and what the models Seshat.jl ports read on them; Open in
// Transcription opens the Transcription page on a document ticked that has an example document of Seshat.jl, its Step 1
// filled in. Everything it
// shows comes from the tables famous_documents and document_readings of PollisATR (the command
// FAMOUS_DOCUMENTS_COMMAND_ID), which famousDocuments.ts writes. It shares the Learn More of the Transcription page
// (transcription.toml), whose Famous Documents wiki describes it.

/** The command that opens the page, from Explore > Transcription > Browse Famous Documents... */
export const FAMOUS_DOCUMENTS_PAGE_COMMAND_ID = 'pollis.transcription.famousDocuments';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'famousDocuments';

/** A value no source gives. */
const DASH = '\u2013';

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
		tried: localize('famousDocuments.tried', "Tried"),
		notTried: localize('famousDocuments.notTried', "Not Tried"),
		triedHint: localize('famousDocuments.triedHint', "Character error rates of {0}; Expand shows each reading"),
		notTriedHint: localize('famousDocuments.notTriedHint', "No model Seshat.jl ports has been tried on it"),
		example: localize('famousDocuments.example', "Example"),
		exampleHint: localize('famousDocuments.exampleHint', "Seshat.jl downloads its images as the example document {0}: tick it, then Open in Transcription"),
		reading: localize('famousDocuments.readingLine', "{0}, read by {1}: {2} lines found; at most {3} readings of 8 letters or more, with {4} letters; character error rate {5}"),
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
	const rates = readings.flatMap(reading => [reading.cer_min, reading.cer_max]).filter((rate): rate is number => rate !== null);
	const readingLines = readings.map((reading): ICatalogueDetailLine => ({
		label: text.readingLabel.replace('{0}', reading.image).replace('{1}', reading.segmentation),
		text: [
			text.reading.replace('{0}', reading.part).replace('{1}', reading.recognition).replace('{2}', count(reading.lines_found)).replace('{3}', count(reading.readings)).replace('{4}', count(reading.letters)).replace('{5}', rateRange(reading.cer_min, reading.cer_max)),
			reading.note,
		].filter(part => part).join('. '),
	}));
	return {
		id: document.id,
		search: [document.name, document.held_by ?? '', document.shelfmark ?? '', document.material ?? '', ...document.writing, ...document.scripts, ...document.languages, document.about].join(' '),
		cells: {
			name: { text: document.name, url: document.url },
			date: { ...textCell(document.date, note('date')), sort: document.year },
			heldBy: textCell(document.held_by, note('held_by')),
			material: document.material === null ? textCell(null, note('material')) : { tags: [{ value: document.material }], ...(note('material') ? { hint: note('material') } : {}) },
			writing: tagsCell(document.writing, note('writing')),
			scripts: tagsCell(document.scripts, note('scripts')),
			languages: tagsCell(document.languages, note('languages')),
			images: document.images_url ? { text: text.open, url: document.images_url, ...(note('images_url') ? { hint: note('images_url') } : {}) } : textCell(null, note('images_url')),
			seshat: {
				tags: [{ value: readings.length ? text.tried : text.notTried }, ...(document.example ? [{ value: text.example }] : [])],
				hint: [
					readings.length ? text.triedHint.replace('{0}', rateRange(Math.min(...rates), Math.max(...rates))) : text.notTriedHint,
					document.example ? text.exampleHint.replace('{0}', `:${document.example}`) : undefined,
				].filter(part => part).join('. '),
			},
		},
		details: [
			{
				heading: text.document,
				lines: [
					{ label: text.about, text: document.about },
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

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('famousDocuments.title', "Famous Documents");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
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
	/** The documents as last read, by their ids, for Open in Transcription. */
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
	/** The Transcription page opened on the first document of `ids` with an example document, its Step 1 filled in. */
	const openInTranscription = async (ids: readonly string[]) => {
		const picked = ids.map(id => documents.get(id)).filter((document): document is IFamousDocument => !!document);
		const document = picked.find(candidate => candidate.example_inputs);
		if (!document?.example_inputs) {
			const examples = [...documents.values()].filter(candidate => candidate.example_inputs).map(candidate => candidate.name);
			notificationService.info(localize('famousDocuments.noExample', "Tick a document that Seshat.jl has as an example document: {0}.", examples.join(', ')));
			return;
		}
		await commandService.executeCommand(TRANSCRIPTION_COMMAND_ID, document.example_inputs);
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
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageHtml(rows: number): string {
	const intro = localize('famousDocuments.intro', "Famous documents to transcribe, carved, handwritten or printed, from the Guodian Laozi to Newton's Principia, with where their images and an authoritative transcription are, and what the models Seshat.jl ports read on them. A name opens its page; Expand shows its details and readings; Open in Transcription opens a document ticked on the Transcription page.");
	return buildCatalogueHtml({
		title: localize('famousDocuments.title', "Famous Documents"),
		omitPoweredBy: true,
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
			{ id: 'name', label: localize('famousDocuments.name', "Document"), hint: localize('famousDocuments.nameHint', "The document's name, a link to its page at its holder, or to a page about it"), kind: 'title' },
			{ id: 'date', label: localize('famousDocuments.date', "Date"), hint: localize('famousDocuments.dateHint', "When it was written or printed; the pointer on it says how the date is known, where it is disputed") },
			{ id: 'heldBy', label: localize('famousDocuments.heldBy', "Held By"), hint: localize('famousDocuments.heldByHint', "The library, museum or archive that holds it; Expand gives its shelfmark") },
			{ id: 'material', label: localize('famousDocuments.material', "Material"), hint: localize('famousDocuments.materialHint', "What it is written on"), filter: true },
			{ id: 'writing', label: localize('famousDocuments.writing', "Writing"), hint: localize('famousDocuments.writingHint', "Carved, Handwritten or Printed"), filter: true },
			{ id: 'scripts', label: localize('famousDocuments.scripts', "Scripts"), hint: localize('famousDocuments.scriptsHint', "Its scripts, by the names of the Scripts overview of ATR Models where it has them"), filter: true },
			{ id: 'languages', label: localize('famousDocuments.languages', "Languages"), hint: localize('famousDocuments.languagesHint', "The languages of its text"), filter: true },
			{ id: 'images', label: localize('famousDocuments.images', "Images"), hint: localize('famousDocuments.imagesHint', "Where its images can be seen or downloaded; a dash where none are open to all, the pointer on it saying where they are") },
			{ id: 'seshat', label: localize('famousDocuments.seshat', "Seshat.jl"), hint: localize('famousDocuments.seshatHint', "Whether the models Seshat.jl ports have been tried on it, Expand giving what they read; Example when Seshat.jl downloads its images as an example document, which Open in Transcription opens"), filter: true },
		],
		actions: [
			{ id: 'transcribe', label: localize('famousDocuments.openInTranscription', "Open in Transcription"), hint: localize('famousDocuments.openInTranscriptionHint', "Open the Transcription page on the document ticked, its pages and what is known of them filled in Step 1: a document that Seshat.jl has as an example document, Example in the Seshat.jl column, whose images it downloads the first time") },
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
