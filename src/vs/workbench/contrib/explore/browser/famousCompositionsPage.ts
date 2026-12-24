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
import { famousCompositions } from '../../compose/common/famousCompositions.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { famousCompositionQueries } from './pollisAtrQueries.js';

// Famous Compositions, from Explore > Automatic Score Transcription > Browse Famous Compositions... (explore.contribution.ts).
// A page of the scaffold in the Catalogue style, as Music Recognition Models by Score Type (scoreModelsPage.ts): a table of
// famous compositions in their manuscript scores, from the neumes of Hildegard of Bingen to Brahms's autograph, to search,
// filter and sort, each opening at its holder, with a link to its images and to its editions at IMSLP, and what it is under
// Expand. Its rows are those of PollisATR.famous_compositions, from the same list (famousCompositions.ts). It shares the
// Learn More of the Transcribe a Document page (transcription.toml).

/** The command that opens the page, from Explore > Automatic Score Transcription > Browse Famous Compositions... */
export const FAMOUS_COMPOSITIONS_PAGE_COMMAND_ID = 'pollis.scoreTranscription.famousCompositions';

/** The key its number of rows shown at a time is kept under. */
const ROWS_PAGE = 'famousCompositions';

/** The compositions as rows of the catalogue: their cells, the words Search finds them by, and their details. */
function compositionRows(): ICatalogueRow[] {
	const text = {
		view: localize('famousCompositions.view', "View"),
		whole: localize('famousCompositions.wholeHint', "Its images, the whole manuscript"),
		editions: localize('famousCompositions.editions', "IMSLP"),
		editionsHint: localize('famousCompositions.editionsHint', "Its editions and scans at IMSLP"),
		encoding: localize('famousCompositions.encodingLink', "Mozart Edition"),
		encodingLine: localize('famousCompositions.encodingLine', "Encoding"),
		about: localize('famousCompositions.aboutLine', "About"),
		images: localize('famousCompositions.imagesLine', "Images"),
	};
	const dash = { text: '\u2013', muted: true };
	return famousCompositions().map(composition => ({
		id: composition.id,
		search: [composition.name, composition.composer, composition.heldBy, composition.shelfmark ?? '', composition.scoreType, composition.written, composition.about].join(' '),
		cells: {
			name: { text: composition.name, url: composition.url },
			composer: { text: composition.composer },
			date: { text: composition.date, sort: composition.year },
			heldBy: { tags: [{ value: composition.heldBy }] },
			shelfmark: composition.shelfmark ? { text: composition.shelfmark } : dash,
			scoreType: { tags: [{ value: composition.scoreType }] },
			written: { tags: [{ value: composition.written }] },
			images: { text: text.view, url: composition.imagesUrl, hint: composition.imagesHint ?? text.whole },
			editions: composition.editionsUrl ? { text: text.editions, url: composition.editionsUrl, hint: text.editionsHint } : dash,
			encoding: composition.encodingUrl ? { text: text.encoding, url: composition.encodingUrl, hint: composition.encodingHint } : dash,
		},
		details: [{
			heading: composition.name,
			lines: [
				{ label: text.about, text: composition.about },
				...(composition.imagesHint ? [{ label: text.images, text: composition.imagesHint }] : []),
				...(composition.encodingHint ? [{ label: text.encodingLine, text: composition.encodingHint }] : []),
			],
		}],
	}));
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Famous Compositions, or shows it again when it is open. */
async function openFamousCompositionsPage(accessor: ServicesAccessor): Promise<void> {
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
	const title = localize('famousCompositions.title', "Famous Compositions");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		FAMOUS_COMPOSITIONS_PAGE_COMMAND_ID,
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
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'famousCompositions', title, TRANSCRIPTION_METADATA.transcription, () => pageOptions(title, storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await send({ command: 'state', rows: compositionRows() });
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
	const intro = localize('famousCompositions.intro', "Famous compositions in their manuscript scores, from the neumes of the 12th century and the mensural notation of the Middle Ages to the autographs of Bach, Handel, Mozart, Beethoven, Schubert and Brahms. A composition's name opens its manuscript's page at its holder, View its images, IMSLP its editions and scans, and Encoding, where there is one, an encoding of it in the format of the Music Encoding Initiative.");
	const hint = localize('famousCompositions.hint', "A manuscript is read by the models of its notation and its hand: an autograph by those trained on handwritten scores, a medieval codex by those adapted to mensural notation or neumes.");
	return {
		title,
		omitPoweredBy: true,
		introHtml: `${htmlEsc(intro)} ${htmlEsc(hint)}`,
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }`,
		rows,
		sortColumn: 'date',
		queries: famousCompositionQueries(),
		columns: [
			{ id: 'name', label: localize('famousCompositions.composition', "Composition"), hint: localize('famousCompositions.compositionHint', "The composition and its manuscript, a link to the manuscript's page at its holder"), kind: 'title' },
			{ id: 'composer', label: localize('famousCompositions.composer', "Composer"), hint: localize('famousCompositions.composerHint', "Its composer, or the composers of a collection") },
			{ id: 'date', label: localize('famousCompositions.date', "Date"), hint: localize('famousCompositions.dateHint', "When the manuscript was written"), kind: 'number' },
			{ id: 'heldBy', label: localize('famousCompositions.heldBy', "Held By"), hint: localize('famousCompositions.heldByHint', "The library that holds the manuscript"), filter: true },
			{ id: 'shelfmark', label: localize('famousCompositions.shelfmark', "Shelfmark"), hint: localize('famousCompositions.shelfmarkHint', "The manuscript's shelfmark at its holder") },
			{ id: 'scoreType', label: localize('famousCompositions.scoreType', "Score Type"), hint: localize('famousCompositions.scoreTypeHint', "The notation of the manuscript: neumes on staves, black or white mensural notation, or modern stave notation"), filter: true },
			{ id: 'written', label: localize('famousCompositions.written', "Written"), hint: localize('famousCompositions.writtenHint', "Whose hand wrote it: the composer's (an autograph), the composer's and another's, or scribes'"), filter: true },
			{ id: 'images', label: localize('famousCompositions.images', "Images"), hint: localize('famousCompositions.imagesHint', "Where the manuscript's images can be seen, the whole manuscript unless its hint says otherwise") },
			{ id: 'editions', label: localize('famousCompositions.editionsColumn', "Editions"), hint: localize('famousCompositions.editionsColumnHint', "Its editions and scans at IMSLP, the Petrucci Music Library; a dash when it has no page there") },
			{ id: 'encoding', label: localize('famousCompositions.encoding', "Encoding"), hint: localize('famousCompositions.encodingHint', "Where an encoding of it, in the format of the Music Encoding Initiative, can be had, to read or to check a transcription against; a dash when there is none") },
		],
		text: {
			count: localize('famousCompositions.count', "{0} of {1} compositions"),
			searchHint: localize('famousCompositions.searchHint', "The compositions whose name, composer, holder, notation or description hold these words"),
			noMatch: localize('famousCompositions.noMatch', "No composition matches the search and the filters."),
			loading: localize('famousCompositions.loading', "Reading the compositions..."),
			unreadable: localize('famousCompositions.unreadable', "The compositions could not be read: {0}"),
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
			id: FAMOUS_COMPOSITIONS_PAGE_COMMAND_ID,
			title: localize2('famousCompositions.action', "Browse Famous Compositions"),
			category: localize2('famousCompositions.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openFamousCompositionsPage(accessor);
	}
});
