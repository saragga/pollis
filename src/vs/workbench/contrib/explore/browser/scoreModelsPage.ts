/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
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
import { scoreModels } from '../../compose/common/scoreModels.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueDetailLine, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { scoreModelQueries } from './pollisAtrQueries.js';

// Music Recognition Models by Score Type, from Explore > Automatic Score Transcription > Browse Music Recognition Models
// by Score Type... (explore.contribution.ts). A page of the scaffold in the Catalogue style, as Training Corpora of Scores
// (trainingCorporaPage.ts): a table of the published models of music recognition whose weights can be downloaded, one
// family of models a row, to search, filter and sort, each opening where its weights are published, with whether Hathor.jl
// reads it and its details under Expand. Its rows are those of PollisATR.score_models, from the same list (scoreModels.ts).
// It shares the Learn More of the Transcribe a Document page (transcription.toml).

/** The command that opens the page, from Explore > Automatic Score Transcription > Browse Music Recognition Models by Score Type... */
export const SCORE_MODELS_PAGE_COMMAND_ID = 'pollis.scoreTranscription.scoreModels';

/** The key its number of rows shown at a time is kept under. */
const ROWS_PAGE = 'scoreModels';

/** The models as rows of the catalogue: their cells, the words Search finds them by, and their details. */
function modelRows(): ICatalogueRow[] {
	const text = {
		yes: localize('scoreModels.hathorYes', "Yes"),
		part: localize('scoreModels.hathorPart', "In Part"),
		no: localize('scoreModels.hathorNo', "No"),
		gated: localize('scoreModels.gated', "Gated"),
		open: localize('scoreModels.open', "Open"),
		gatedHint: localize('scoreModels.gatedHint', "Downloaded only by a Hugging Face account that accepts its authors' terms"),
		openHint: localize('scoreModels.openHint', "Downloaded freely"),
		models: localize('scoreModels.modelsLine', "Models"),
		reads: localize('scoreModels.readsLine', "Reads"),
		architecture: localize('scoreModels.architectureLine', "Architecture"),
		results: localize('scoreModels.resultsLine', "Published Results"),
		hathor: localize('scoreModels.hathorLine', "In Hathor.jl"),
	};
	return scoreModels().map(model => {
		const details: ICatalogueDetailLine[] = [
			{ label: text.models, text: model.models },
			{ label: text.reads, text: model.reads },
			...(model.architecture ? [{ label: text.architecture, text: model.architecture }] : []),
			...(model.results ? [{ label: text.results, text: model.results }] : []),
			...(model.hathorHint ? [{ label: text.hathor, text: model.hathorHint }] : []),
		];
		return {
			id: model.id,
			search: [model.name, model.models, model.reads, model.scoreType, ...model.written, ...model.music, model.eachImage, ...model.writes, model.architecture ?? ''].join(' '),
			cells: {
				name: { text: model.name, url: model.url, hint: model.models },
				scoreType: { tags: [{ value: model.scoreType }] },
				written: { tags: model.written.map(value => ({ value })) },
				music: model.music.length ? { tags: model.music.map(value => ({ value })) } : { text: '\u2013', muted: true },
				eachImage: { tags: [{ value: model.eachImage }], hint: model.reads },
				writes: { tags: model.writes.map(value => ({ value })) },
				hathor: { tags: [{ value: text[model.hathor] }], ...(model.hathorHint ? { hint: model.hathorHint } : {}) },
				source: { tags: [{ value: model.where }] },
				access: { tags: [{ value: model.gated ? text.gated : text.open }], hint: model.gated ? text.gatedHint : text.openHint },
				licence: { tags: model.licences.map(value => ({ value })) },
				year: model.year === undefined ? { text: '\u2013', muted: true } : { text: String(model.year), sort: model.year },
				describedIn: model.describedIn ? { text: model.describedIn, url: model.describedInUrl } : { text: '\u2013', muted: true },
			},
			details: [{ heading: model.name, lines: details }],
		};
	});
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Music Recognition Models by Score Type, or shows it again when it is open. */
async function openScoreModelsPage(accessor: ServicesAccessor): Promise<void> {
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
	const title = localize('scoreModels.title', "Music Recognition Models by Score Type");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		SCORE_MODELS_PAGE_COMMAND_ID,
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml(title, storedRows(storageService, ROWS_PAGE, 40)));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, TRANSCRIPTION_METADATA.transcription, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return webviewInput.webview.postMessage(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'scoreModels', title, TRANSCRIPTION_METADATA.transcription, () => pageOptions(title, storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await send({ command: 'state', rows: modelRows() });
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(title: string, rows: number): ICataloguePage {
	const intro = localize('scoreModels.intro', "The published models of music recognition whose weights can be downloaded, each reading the image of a score and writing its notes in an encoding: of printed scores, engraved by computer or scanned, and of handwritten ones. A model's name opens the page its weights are downloaded from.");
	const hint = localize('scoreModels.hint', "A model reads best the scores of the music, notation and hand it was trained on, and each writes its own encoding. Hathor Reads says which of them Hathor.jl reads in Julia.");
	return {
		title,
		omitPoweredBy: true,
		introHtml: `${htmlEsc(intro)} ${htmlEsc(hint)}`,
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }`,
		rows,
		sortColumn: 'name',
		queries: scoreModelQueries(),
		columns: [
			{ id: 'name', label: localize('scoreModels.model', "Model"), hint: localize('scoreModels.modelHint', "The family of models, a link to the page its weights are downloaded from; its models, by the names they are published under, under Expand"), kind: 'title' },
			{ id: 'scoreType', label: localize('scoreModels.scoreType', "Score Type"), hint: localize('scoreModels.scoreTypeHint', "The notation of the scores it reads"), filter: true },
			{ id: 'written', label: localize('scoreModels.written', "Written"), hint: localize('scoreModels.writtenHint', "How the scores it was trained and tested on were made: engraved by computer from an encoding, printed, or handwritten"), filter: true },
			{ id: 'music', label: localize('scoreModels.music', "Music"), hint: localize('scoreModels.musicHint', "The music it was trained on; a dash when its sources do not say"), filter: true },
			{ id: 'eachImage', label: localize('scoreModels.eachImage', "Each Image"), hint: localize('scoreModels.eachImageHint', "What one image it reads holds: one stave, a grand staff, the two staves of a keyboard joined by a brace, a system, a whole page, or a fragment of one"), filter: true },
			{ id: 'writes', label: localize('scoreModels.writes', "Writes"), hint: localize('scoreModels.writesHint', "The encodings it writes: **kern, the encoding of Humdrum, and ekern and bekern, **kern split into the tokens the Sheet Music Transformer reads; MusicXML and Linearized MusicXML, a sequence of tokens kept close to MusicXML; ABC; or classes of symbols"), filter: true },
			{ id: 'hathor', label: localize('scoreModels.hathor', "Hathor Reads"), hint: localize('scoreModels.hathorHint', "Whether Hathor.jl reads the model in Julia, its results checked against those of the authors' Python: all of it, a part of it, or not"), filter: true },
			{ id: 'source', label: localize('scoreModels.source', "Source"), hint: localize('scoreModels.sourceHint', "Where its weights are published and downloaded from"), filter: true },
			{ id: 'access', label: localize('scoreModels.access', "Access"), hint: localize('scoreModels.accessHint', "Open, downloaded freely; or gated, downloaded only by an account that accepts its authors' terms"), filter: true },
			{ id: 'licence', label: localize('scoreModels.licence', "Licence"), hint: localize('scoreModels.licenceHint', "The licences its weights are published under"), filter: true },
			{ id: 'year', label: localize('scoreModels.year', "Year"), hint: localize('scoreModels.yearHint', "The year its weights were first published"), kind: 'number' },
			{ id: 'describedIn', label: localize('scoreModels.describedIn', "Described In"), hint: localize('scoreModels.describedInHint', "The work that describes it, a link to its PDF or to the page where it is published; a dash when there is none") },
		],
		text: {
			count: localize('scoreModels.count', "{0} of {1} models"),
			searchHint: localize('scoreModels.searchHint', "The models whose name, what they read, their music or their encodings hold these words"),
			noMatch: localize('scoreModels.noMatch', "No model matches the search and the filters."),
			loading: localize('scoreModels.loading', "Reading the models..."),
			unreadable: localize('scoreModels.unreadable', "The models could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(title: string, rows: number): string {
	return buildCatalogueHtml(pageOptions(title, rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: SCORE_MODELS_PAGE_COMMAND_ID,
			title: localize2('scoreModels.action', "Browse Music Recognition Models by Score Type"),
			category: localize2('scoreModels.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openScoreModelsPage(accessor);
	}
});
