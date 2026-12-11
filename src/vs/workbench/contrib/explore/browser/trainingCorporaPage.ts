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
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Training Corpora, from Explore > Transcription > Browse Training Corpora... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as ATR Models (atrModelsPage.ts): a table of the corpora of manuscripts and printed
// books with their transcriptions on which models of automatic transcription are trained and tested, to search, filter
// and sort, each opening at its source and its details under Expand. It shares the Learn More of the Transcribe a Document page
// (transcription.toml), whose Training Corpora wiki describes them.

/** The command that opens the page, from Explore > Transcription > Browse Training Corpora... */
export const TRAINING_CORPORA_PAGE_COMMAND_ID = 'pollis.transcription.trainingCorpora';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'trainingCorpora';

/** A corpus of the table. */
interface ICorpus {
	readonly id: string;
	readonly name: string;
	/** Where it is published, opened in Pollis's browser. */
	readonly url: string;
	readonly where: string;
	readonly holds: string;
	/** Its languages, each a value of Filter by. */
	readonly languages: readonly string[];
	/** Said of its languages, when the list alone does not say it all. */
	readonly languagesHint?: string;
	/** The scripts of its lines, by their common names, as ATR Models names them; for a catalogue, with the number of its datasets in each. */
	readonly scripts: string;
	/** Said of its scripts, when the list alone does not say it all. */
	readonly scriptsHint?: string;
	/** How it is transcribed, in a word, a value of Filter by. */
	readonly transcriptionKind: string;
	/** How it is transcribed, in full. */
	readonly transcription: string;
	readonly size: string;
	/** Its size in gigabytes, which it sorts by; none for a catalogue, which holds no data of its own. */
	readonly gigabytes?: number;
	/** Said of its size, when it has none. */
	readonly sizeHint?: string;
	readonly licence: string;
	/** The work that describes it, as cited in the Transcribe a Document page's references. */
	readonly describedIn: string;
	/** That work's open-access PDF, or, when there is none, the page where it is published. */
	readonly describedInUrl: string;
}

function corpora(): ICorpus[] {
	const language = {
		castilian: localize('trainingCorpora.castilian', "Castilian"),
		catalan: localize('trainingCorpora.catalan', "Catalan"),
		czech: localize('trainingCorpora.czech', "Czech"),
		dutch: localize('trainingCorpora.dutch', "Dutch"),
		english: localize('trainingCorpora.english', "English"),
		french: localize('trainingCorpora.french', "French"),
		galician: localize('trainingCorpora.galician', "Galician"),
		german: localize('trainingCorpora.german', "German"),
		italian: localize('trainingCorpora.italian', "Italian"),
		japanese: localize('trainingCorpora.japanese', "Japanese"),
		latin: localize('trainingCorpora.latin', "Latin"),
		middleDutch: localize('trainingCorpora.middleDutch', "Middle Dutch"),
		middleFrench: localize('trainingCorpora.middleFrench', "Middle French"),
		navarrese: localize('trainingCorpora.navarrese', "Navarrese"),
		occitan: localize('trainingCorpora.occitan', "Occitan"),
		oldEnglish: localize('trainingCorpora.oldEnglish', "Old English"),
		oldFrench: localize('trainingCorpora.oldFrench', "Old French"),
		spanish: localize('trainingCorpora.spanish', "Spanish"),
		venetian: localize('trainingCorpora.venetian', "Venetian"),
	};
	const kind = {
		graphematic: localize('trainingCorpora.graphematic', "Graphematic"),
		semiDiplomatic: localize('trainingCorpora.semiDiplomatic', "Semi-Diplomatic"),
		diplomatic: localize('trainingCorpora.diplomatic', "Diplomatic"),
		layoutOnly: localize('trainingCorpora.layoutOnly', "Layout Only"),
		various: localize('trainingCorpora.variousKinds', "Various"),
		synthetic: localize('trainingCorpora.synthetic', "Synthetic"),
	};
	const latin = localize('trainingCorpora.latinScript', "Latin");
	const japanese = localize('trainingCorpora.japaneseScripts', "Kanji, Hiragana, Katakana");
	return [
		{
			id: 'catmus',
			name: 'CATMuS Medieval',
			url: 'https://huggingface.co/datasets/CATMuS/medieval',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.catmusHolds', "Lines of more than 200 manuscripts and incunabula from the 8th to the 16th century, with their page images and layout"),
			languages: [language.oldFrench, language.middleFrench, language.middleDutch, language.catalan, language.spanish, language.navarrese, language.italian, language.venetian, language.oldEnglish, language.latin],
			scripts: latin,
			transcriptionKind: kind.graphematic,
			transcription: localize('trainingCorpora.catmusTranscription', "Graphematic, under the CATMuS guidelines"),
			size: '26.5 GB',
			gigabytes: 26.5,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.catmusCite', "Clérice et al. (2024)"),
			describedInUrl: 'https://inria.hal.science/hal-04453952v1/document',
		},
		{
			id: 'mccatmus',
			name: 'McCATMuS',
			url: 'https://zenodo.org/records/18926781',
			where: 'Zenodo',
			holds: localize('trainingCorpora.mccatmusHolds', "CATMuS Modern and Contemporary: more than 118,000 lines of handwritten, printed and typewritten documents from the 16th to the 21st century, gathered from earlier corpora, with their page images"),
			languages: [language.french, language.middleFrench, language.spanish, language.german, language.english, language.italian, language.latin, language.occitan],
			scripts: latin,
			transcriptionKind: kind.graphematic,
			transcription: localize('trainingCorpora.mccatmusTranscription', "Graphematic, brought to the CATMuS guidelines after the fact"),
			size: '16.4 GB',
			gigabytes: 16.4,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.mccatmusCite', "Chagué (2026)"),
			describedInUrl: 'https://zenodo.org/records/18926781',
		},
		{
			id: 'icdar',
			name: localize('trainingCorpora.icdarName', "ICDAR 2026 Competition Test Set"),
			url: 'https://zenodo.org/records/19884972',
			where: 'Zenodo',
			holds: localize('trainingCorpora.icdarHolds', "The test pages of the three tasks of the Competition on Multilingual Medieval Handwriting Recognition, with their transcriptions"),
			languages: [language.castilian, language.catalan, language.french, language.galician, language.italian, language.latin, language.navarrese, language.venetian, language.occitan, language.czech],
			languagesHint: localize('trainingCorpora.icdarLanguages', "Castilian, Catalan, French, Galician, Italian, Latin, Navarrese and Venetian (Task 1), Occitan (Task 2) and Czech (Task 3)"),
			scripts: latin,
			transcriptionKind: kind.graphematic,
			transcription: localize('trainingCorpora.icdarTranscription', "Graphematic, under the CATMuS guidelines"),
			size: '236 MB',
			gigabytes: 0.236,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.icdarCite', "Clérice and Kiessling (2026)"),
			describedInUrl: 'https://zenodo.org/records/19884972',
		},
		{
			id: 'tridis',
			name: 'TRIDIS',
			url: 'https://huggingface.co/datasets/magistermilitum/Tridis',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.tridisHolds', "About 4,000 pages of documentary manuscripts, such as registers, charters, proceedings and accounts, from the 12th to the 17th century"),
			languages: [language.latin, language.french, language.spanish, language.german, language.dutch],
			scripts: latin,
			transcriptionKind: kind.semiDiplomatic,
			transcription: localize('trainingCorpora.tridisTranscription', "Semi-diplomatic: abbreviations expanded, punctuation and letter forms normalised"),
			size: '33.3 GB',
			gigabytes: 33.3,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.tridisCite', "Torres Aguilar (2025)"),
			describedInUrl: 'https://arxiv.org/pdf/2503.22714',
		},
		{
			id: 'pero',
			name: localize('trainingCorpora.peroName', "PERO Layout Dataset"),
			url: 'https://zenodo.org/records/19184850',
			where: 'Zenodo',
			holds: localize('trainingCorpora.peroHolds', "Pages of historical documents with their layout, for training and testing layout analysis"),
			languages: [],
			languagesHint: localize('trainingCorpora.peroLanguages', "Various, among them Arabic and Russian; the dataset does not list them"),
			scripts: '\u2013',
			scriptsHint: localize('trainingCorpora.peroScripts', "The dataset does not list them"),
			transcriptionKind: kind.layoutOnly,
			transcription: localize('trainingCorpora.peroTranscription', "No transcription: the lines and regions of the pages"),
			size: '1.6 GB',
			gigabytes: 1.6,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.peroCite', "Kodym and Hradiš (2021)"),
			describedInUrl: 'https://arxiv.org/pdf/2102.11838',
		},
		{
			// pdmocrdataset-part1; its JSON version, with the images at full size, of the two it is published in
			id: 'ndl',
			name: localize('trainingCorpora.ndlName', "NDL Public Domain OCR Dataset"),
			url: 'https://github.com/ndl-lab/pdmocrdataset-part1',
			where: 'GitHub',
			holds: localize('trainingCorpora.ndlHolds', "2,713 page images of Japanese books of the 1870s to the 1940s whose copyright has expired, each line with its text, its direction, across or down the page, and the four corners of its region"),
			languages: [language.japanese],
			scripts: japanese,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.ndlTranscription', "Diplomatic: old character forms (kyūjitai) and variants typed as printed"),
			size: localize('trainingCorpora.ndlSize', "4.8 GB (JSON)"),
			gigabytes: 4.8,
			licence: localize('trainingCorpora.ndlLicence', "Public Domain Mark"),
			describedIn: localize('trainingCorpora.ndlCite', "National Diet Library (2022)"),
			describedInUrl: 'https://github.com/ndl-lab/pdmocrdataset-part1',
		},
		{
			// Its catalogue, htr-united.yml, at commit 682d3eb of 8 November 2026, read on 10 December 2026: 138 datasets,
			// counted by the ISO 15924 codes of their scripts, Latf as Fraktur, Syrj and Syre as Syriac, Hant as Traditional Chinese
			id: 'htrUnited',
			name: 'HTR-United',
			url: 'https://htr-united.github.io',
			where: 'GitHub',
			holds: localize('trainingCorpora.htrUnitedHolds', "A catalogue of 138 datasets of authoritative transcriptions, each with its languages, scripts, dates, size, format and licence, and a link to where it is published"),
			languages: [],
			languagesHint: localize('trainingCorpora.htrUnitedLanguages', "Those of its datasets, which the catalogue gives for each"),
			scripts: localize('trainingCorpora.htrUnitedScripts', "Latin (119), Greek (12), Arabic (5), Fraktur (4), Devanagari (2), Syriac (2), Malayalam (1), Traditional Chinese (1), Hebrew (1)"),
			scriptsHint: localize('trainingCorpora.htrUnitedScriptsHint', "HTR-United is a shared catalogue of authoritative transcriptions for text recognition: line images paired with the text of each line, the data used to train and test ATR models. It is a list of descriptions only. The datasets themselves stay where their projects published them, mostly on GitHub or Zenodo. In brackets, the number of its datasets in each script, on 10 December 2026"),
			transcriptionKind: kind.various,
			transcription: localize('trainingCorpora.htrUnitedTranscription', "Those of its datasets, each under the guidelines the catalogue names"),
			size: '\u2013',
			sizeHint: localize('trainingCorpora.htrUnitedSize', "A list of descriptions only: each dataset is downloaded from where it is published"),
			licence: 'CC0 1.0',
			describedIn: localize('trainingCorpora.htrUnitedCite', "Chagué, Clérice and Romary (2021)"),
			describedInUrl: 'https://hal.science/hal-03398740v1/document',
		},
		{
			// Its folders on 10 December 2026: one for each of the 123 language models of tessdata_best, the vertical ones
			// included, four of languages it has no model of (akk, bih, kur, tgl), and script, one for each of its 37 script
			// models; its size that of its repository on GitHub, 1,250,370 KB
			id: 'langdataLstm',
			name: 'langdata_lstm',
			url: 'https://github.com/tesseract-ocr/langdata_lstm',
			where: 'GitHub',
			holds: localize('trainingCorpora.langdataHolds', "The texts Tesseract's models of tessdata_best were trained on in 2017, a folder for each language: its training text, rendered as lines in many fonts, the word list of its lexicon, its characters and the fonts used; no page images"),
			languages: [],
			languagesHint: localize('trainingCorpora.langdataLanguages', "Those of the 123 language models of tessdata_best, their vertical ones included, and Akkadian, Bihari, Kurdish and Tagalog, of which tessdata_best has no model"),
			scripts: localize('trainingCorpora.langdataScripts', "37 scripts, and Cuneiform"),
			scriptsHint: localize('trainingCorpora.langdataScriptsHint', "Those of the 37 script models of tessdata_best, a folder for each, which names the languages of its script; and the Cuneiform of its Akkadian text, of which tessdata_best has no model"),
			transcriptionKind: kind.synthetic,
			transcription: localize('trainingCorpora.langdataTranscription', "Synthetic: its texts rendered as line images in many fonts by Tesseract's text2image, so each line's text is exact; the images were not published, and some of the fonts are commercial"),
			size: '1.3 GB',
			gigabytes: 1.28,
			sizeHint: localize('trainingCorpora.langdataSize', "The size of its repository on GitHub"),
			licence: 'Apache 2.0',
			describedIn: localize('trainingCorpora.langdataCite', "Tesseract Documentation, Training Tesseract 4.00"),
			describedInUrl: 'https://tesseract-ocr.github.io/tessdoc/tess4/TrainingTesseract-4.00.html',
		},
	];
}

/** The corpora as rows of the catalogue: their cells, the words Search finds them by, and their details. */
function corpusRows(): ICatalogueRow[] {
	const transcription = localize('trainingCorpora.transcription', "Transcription");
	const various = localize('trainingCorpora.various', "Various");
	return corpora().map(corpus => {
		const languages: ICatalogueCell = corpus.languages.length
			? { tags: corpus.languages.map(value => ({ value })), ...(corpus.languagesHint ? { hint: corpus.languagesHint } : {}) }
			: { text: various, muted: true, ...(corpus.languagesHint ? { hint: corpus.languagesHint } : {}) };
		return {
			id: corpus.id,
			search: [corpus.name, corpus.holds, ...corpus.languages, corpus.scripts, corpus.transcription].join(' '),
			cells: {
				name: { text: corpus.name, url: corpus.url },
				source: { tags: [{ value: corpus.where }] },
				holds: { text: corpus.holds },
				languages,
				scripts: { text: corpus.scripts, ...(corpus.scriptsHint ? { hint: corpus.scriptsHint } : {}) },
				transcription: { tags: [{ value: corpus.transcriptionKind }], hint: corpus.transcription },
				size: { text: corpus.size, ...(corpus.gigabytes === undefined ? {} : { sort: corpus.gigabytes }), ...(corpus.sizeHint ? { hint: corpus.sizeHint } : {}) },
				licence: { tags: [{ value: corpus.licence }] },
				describedIn: { text: corpus.describedIn, url: corpus.describedInUrl },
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

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Training Corpora, or shows it again when it is open. */
async function openTrainingCorporaPage(accessor: ServicesAccessor): Promise<void> {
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
	const title = localize('trainingCorpora.title', "Training Corpora");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.transcription.trainingCorpora',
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

	const send = (state: ICatalogueState) => webviewInput.webview.postMessage(state);
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await send({ command: 'state', rows: corpusRows() });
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
function pageHtml(rows: number): string {
	const intro = localize('trainingCorpora.intro', "Corpora of manuscripts and printed books with their transcriptions made by hand, and texts rendered as lines, on which models of automatic transcription are trained and tested. A corpus's name opens its source, from which it is downloaded.");
	const hint = localize('trainingCorpora.hint', "A model reads best the text transcribed as its training corpus was: graphematic, with abbreviations as written, or semi-diplomatic, with abbreviations expanded. A model is tested on pages it was not trained on, such as those of the competition's test set.");
	return buildCatalogueHtml({
		title: localize('trainingCorpora.title', "Training Corpora"),
		omitPoweredBy: true,
		introHtml: `${htmlEsc(intro)} ${htmlEsc(hint)}`,
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }`,
		rows,
		sortColumn: 'name',
		columns: [
			{ id: 'name', label: localize('trainingCorpora.corpus', "Corpus"), hint: localize('trainingCorpora.corpusHint', "The corpus's name, a link to its source"), kind: 'title' },
			{ id: 'source', label: localize('trainingCorpora.source', "Source"), hint: localize('trainingCorpora.sourceHint', "Where it is published and downloaded from"), filter: true },
			{ id: 'holds', label: localize('trainingCorpora.holds', "What It Holds"), hint: localize('trainingCorpora.holdsHint', "Its documents, their period, and what it gives with them") },
			{ id: 'languages', label: localize('trainingCorpora.languages', "Languages"), hint: localize('trainingCorpora.languagesHint', "The languages of its documents; a language clicked filters by it"), filter: true },
			{ id: 'scripts', label: localize('trainingCorpora.scripts', "Scripts"), hint: localize('trainingCorpora.scriptsColumnHint', "The scripts of its lines; for HTR-United, a catalogue, the number of its datasets in each") },
			{ id: 'transcription', label: localize('trainingCorpora.transcription', "Transcription"), hint: localize('trainingCorpora.transcriptionHint', "How its lines are transcribed: graphematic, abbreviations as written; semi-diplomatic, abbreviations expanded; diplomatic, letter forms as printed; synthetic, a text rendered as lines, whose text is exact; or the layout alone, without text. Expand says it in full"), filter: true },
			{ id: 'size', label: localize('trainingCorpora.size', "Size"), hint: localize('trainingCorpora.sizeHint', "The size of its download"), kind: 'number' },
			{ id: 'licence', label: localize('trainingCorpora.licence', "Licence"), hint: localize('trainingCorpora.licenceHint', "The licence it is published under"), filter: true },
			{ id: 'describedIn', label: localize('trainingCorpora.describedIn', "Described In"), hint: localize('trainingCorpora.describedInHint', "The work that describes it, a link to its PDF or to the page where it is published") },
		],
		text: {
			count: localize('trainingCorpora.count', "{0} of {1} corpora"),
			searchHint: localize('trainingCorpora.searchHint', "The corpora whose name, contents, languages or transcription hold these words"),
			noMatch: localize('trainingCorpora.noMatch', "No corpus matches the search and the filters."),
			loading: localize('trainingCorpora.loading', "Reading the corpora..."),
			unreadable: localize('trainingCorpora.unreadable', "The corpora could not be read: {0}"),
		},
	});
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
		return openTrainingCorporaPage(accessor);
	}
});
