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
import { trainingCorpora } from '../../compose/common/trainingCorpora.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { scoreCorporaQueries, textCorporaQueries } from './pollisAtrQueries.js';

// Training Corpora, from Explore > Automatic Text Transcription > Browse Training Corpora... and Explore > Automatic Score
// Transcription > Browse Training Corpora... (explore.contribution.ts). Two pages of the scaffold in the Catalogue style, as
// Text Recognition Models by Script Type (atrModelsPage.ts): a table of the corpora on which models of automatic
// transcription are trained and tested, of manuscripts and printed books with their transcriptions on the first, of scores
// with their encodings on the second, to search, filter and sort, each opening at its source and its details under
// Expand. Their rows are those of PollisATR.text_corpora and PollisATR.score_corpora, from the same list
// (trainingCorpora.ts). Both share the Learn More of the Transcribe a Document page (transcription.toml), whose Training
// Corpora wiki describes them.

/** The command that opens the page of the corpora of texts, from Explore > Automatic Text Transcription > Browse Training Corpora... */
export const TRAINING_CORPORA_PAGE_COMMAND_ID = 'pollis.transcription.trainingCorpora';
/** The command that opens the page of the corpora of scores, from Explore > Automatic Score Transcription > Browse Training Corpora... */
export const SCORE_CORPORA_PAGE_COMMAND_ID = 'pollis.scoreTranscription.trainingCorpora';

/** The corpora of a page: of texts or of scores. */
type CorporaKind = 'texts' | 'scores';

/** The corpora of `kind` as rows of the catalogue: their cells, the words Search finds them by, and their details. */
function corpusRows(kind: CorporaKind): ICatalogueRow[] {
	const transcription = localize('trainingCorpora.transcription', "Transcription");
	const encodings = localize('trainingCorpora.encodings', "Encodings");
	const various = localize('trainingCorpora.various', "Various");
	return trainingCorpora().filter(corpus => (kind === 'scores') === !!corpus.score).map(corpus => {
		const common = {
			name: { text: corpus.name, url: corpus.url },
			source: { tags: [{ value: corpus.where }] },
			holds: { text: corpus.holds },
			size: { text: corpus.size, ...(corpus.gigabytes === undefined ? {} : { sort: corpus.gigabytes }), ...(corpus.sizeHint ? { hint: corpus.sizeHint } : {}) },
			licence: { tags: [{ value: corpus.licence }] },
			describedIn: { text: corpus.describedIn, url: corpus.describedInUrl },
		};
		if (corpus.score) {
			return {
				id: corpus.id,
				search: [corpus.name, corpus.holds, corpus.scripts, ...corpus.score.written, corpus.score.staves, ...corpus.score.encodings, corpus.transcription].join(' '),
				cells: {
					...common,
					scoreType: { tags: [{ value: corpus.scripts }] },
					written: { tags: corpus.score.written.map(value => ({ value })) },
					staves: { tags: [{ value: corpus.score.staves }] },
					encodings: { tags: corpus.score.encodings.map(value => ({ value })), hint: corpus.transcription },
				},
				details: [{ heading: corpus.name, lines: [{ label: encodings, text: corpus.transcription }] }],
			};
		}
		const languages: ICatalogueCell = corpus.languages.length
			? { tags: corpus.languages.map(value => ({ value })), ...(corpus.languagesHint ? { hint: corpus.languagesHint } : {}) }
			: { text: various, muted: true, ...(corpus.languagesHint ? { hint: corpus.languagesHint } : {}) };
		return {
			id: corpus.id,
			search: [corpus.name, corpus.holds, ...corpus.languages, corpus.scripts, corpus.transcription].join(' '),
			cells: {
				...common,
				languages,
				scripts: { text: corpus.scripts, ...(corpus.scriptsHint ? { hint: corpus.scriptsHint } : {}) },
				transcription: { tags: [{ value: corpus.transcriptionKind }], hint: corpus.transcription },
			},
			details: [{
				heading: corpus.name,
				lines: [
					{ label: transcription, text: corpus.transcription },
					...(corpus.languagesHint ? [{ label: localize('trainingCorpora.languages', "Languages"), text: corpus.languagesHint }] : []),
					...(corpus.scriptsHint ? [{ label: localize('trainingCorpora.scripts', "Scripts"), text: corpus.scriptsHint }] : []),
				],
			}],
		};
	});
}

/** The open pages, by their kind, so a second request shows one again. */
const openPages = new Map<CorporaKind, WebviewInput>();

/** The title of the page of `kind`. */
function pageTitle(kind: CorporaKind): string {
	return kind === 'scores' ? localize('scoreCorpora.title', "Training Corpora of Scores") : localize('trainingCorpora.title', "Training Corpora");
}

/** Opens the Training Corpora of `kind`, or shows it again when it is open. */
async function openTrainingCorporaPage(accessor: ServicesAccessor, kind: CorporaKind): Promise<void> {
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

	const openPage = openPages.get(kind);
	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = pageTitle(kind);
	const rowsKey = kind === 'scores' ? 'scoreCorpora' : 'trainingCorpora';
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		kind === 'scores' ? 'pollis.scoreTranscription.trainingCorpora' : 'pollis.transcription.trainingCorpora',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPages.set(kind, webviewInput);
	webviewInput.webview.setHtml(pageHtml(kind, storedRows(storageService, rowsKey, 40)));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, TRANSCRIPTION_METADATA.transcription, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPages.delete(kind);
		disposables.dispose();
	}));

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return webviewInput.webview.postMessage(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, kind === 'scores' ? 'scoreTrainingCorpora' : 'trainingCorpora', title, TRANSCRIPTION_METADATA.transcription, () => pageOptions(kind, storedRows(storageService, rowsKey, 40)), () => shownState));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await send({ command: 'state', rows: corpusRows(kind) });
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, rowsKey, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page of `kind`, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(kind: CorporaKind, rows: number): ICataloguePage {
	const scores = kind === 'scores';
	const intro = scores
		? localize('scoreCorpora.intro', "Corpora of scores, each stave or system an image with its encoding, on which models of music recognition are trained and tested: scores engraved by computer, printed and handwritten, in modern stave notation and in mensural notation. A corpus's name opens its source, from which it is downloaded.")
		: localize('trainingCorpora.intro', "Corpora of manuscripts and printed books with their transcriptions made by hand, and texts rendered as lines, on which models of automatic transcription are trained and tested. A corpus's name opens its source, from which it is downloaded.");
	const hint = scores
		? localize('scoreCorpora.hint', "A model reads best the scores written as its training corpus was, and writes the encoding it was trained on. A model is tested on scores it was not trained on, such as those of a corpus's test set.")
		: localize('trainingCorpora.hint', "A model reads best the text transcribed as its training corpus was: graphematic, with abbreviations as written, or semi-diplomatic, with abbreviations expanded. A model is tested on pages it was not trained on, such as those of the competition's test set.");
	const name = { id: 'name', label: localize('trainingCorpora.corpus', "Corpus"), hint: localize('trainingCorpora.corpusHint', "The corpus's name, a link to its source"), kind: 'title' as const };
	const source = { id: 'source', label: localize('trainingCorpora.source', "Source"), hint: localize('trainingCorpora.sourceHint', "Where it is published and downloaded from"), filter: true };
	const holds = { id: 'holds', label: localize('trainingCorpora.holds', "What It Holds"), hint: localize('trainingCorpora.holdsHint', "Its documents, their period, and what it gives with them") };
	const last = [
		{ id: 'size', label: localize('trainingCorpora.size', "Size"), hint: localize('trainingCorpora.sizeHint', "The size of its download"), kind: 'number' as const },
		{ id: 'licence', label: localize('trainingCorpora.licence', "Licence"), hint: localize('trainingCorpora.licenceHint', "The licence it is published under"), filter: true },
		{ id: 'describedIn', label: localize('trainingCorpora.describedIn', "Described In"), hint: localize('trainingCorpora.describedInHint', "The work that describes it, a link to its PDF or to the page where it is published") },
	];
	const columns = scores ? [
		name, source, holds,
		{ id: 'scoreType', label: localize('scoreCorpora.scoreType', "Score Type"), hint: localize('scoreCorpora.scoreTypeHint', "The notation of its scores: modern stave notation, or the mensural notation of the 15th to 17th centuries"), filter: true },
		{ id: 'written', label: localize('scoreCorpora.written', "Written"), hint: localize('scoreCorpora.writtenHint', "How its scores were made: engraved by computer from an encoding, printed, or handwritten"), filter: true },
		{ id: 'staves', label: localize('scoreCorpora.staves', "Each Image"), hint: localize('scoreCorpora.stavesHint', "What one of its images holds: one stave, or a grand staff, the two staves of a keyboard joined by a brace"), filter: true },
		{ id: 'encodings', label: localize('scoreCorpora.encodings', "Encodings"), hint: localize('scoreCorpora.encodingsHint', "The encodings its scores are given in; Expand says them in full"), filter: true },
		...last,
	] : [
		name, source, holds,
		{ id: 'languages', label: localize('trainingCorpora.languages', "Languages"), hint: localize('trainingCorpora.languagesHint', "The languages of its documents; a language clicked filters by it"), filter: true },
		{ id: 'scripts', label: localize('trainingCorpora.scripts', "Scripts"), hint: localize('trainingCorpora.scriptsColumnHint', "The scripts of its lines; for HTR-United, a catalogue, the number of its datasets in each") },
		{ id: 'transcription', label: localize('trainingCorpora.transcription', "Transcription"), hint: localize('trainingCorpora.transcriptionHint', "How its lines are transcribed: graphematic, abbreviations as written; semi-diplomatic, abbreviations expanded; diplomatic, letter forms as printed; synthetic, a text rendered as lines, whose text is exact; or the layout alone, without text. Expand says it in full"), filter: true },
		...last,
	];
	return {
		title: pageTitle(kind),
		omitPoweredBy: true,
		introHtml: `${htmlEsc(intro)} ${htmlEsc(hint)}`,
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }`,
		rows,
		sortColumn: 'name',
		columns,
		queries: scores ? scoreCorporaQueries() : textCorporaQueries(),
		text: {
			count: localize('trainingCorpora.count', "{0} of {1} corpora"),
			searchHint: scores
				? localize('scoreCorpora.searchHint', "The corpora whose name, contents, notation or encodings hold these words")
				: localize('trainingCorpora.searchHint', "The corpora whose name, contents, languages or transcription hold these words"),
			noMatch: localize('trainingCorpora.noMatch', "No corpus matches the search and the filters."),
			loading: localize('trainingCorpora.loading', "Reading the corpora..."),
			unreadable: localize('trainingCorpora.unreadable', "The corpora could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(kind: CorporaKind, rows: number): string {
	return buildCatalogueHtml(pageOptions(kind, rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: TRAINING_CORPORA_PAGE_COMMAND_ID,
			title: localize2('trainingCorpora.action', "Browse Training Corpora"),
			category: localize2('trainingCorpora.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openTrainingCorporaPage(accessor, 'texts');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: SCORE_CORPORA_PAGE_COMMAND_ID,
			title: localize2('scoreCorpora.action', "Browse Training Corpora of Scores"),
			category: localize2('trainingCorpora.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openTrainingCorporaPage(accessor, 'scores');
	}
});
