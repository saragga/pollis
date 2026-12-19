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

// Training Corpora, from Explore > Automatic Text Transcription > Browse Training Corpora... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as Text Recognition Models by Script Type (atrModelsPage.ts): a table of the corpora of manuscripts and printed
// books with their transcriptions on which models of automatic transcription are trained and tested, to search, filter
// and sort, each opening at its source and its details under Expand. It shares the Learn More of the Transcribe a Document page
// (transcription.toml), whose Training Corpora wiki describes them.

/** The command that opens the page, from Explore > Automatic Text Transcription > Browse Training Corpora... */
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
	/** A corpus of music notation, whose lines are staves: it has no language, and its Languages cell is a dash. */
	readonly notation?: boolean;
	/** The scripts of its lines, by their common names, as Text Recognition Models by Script Type names them; for a catalogue, with the number of its datasets in each. */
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
		arabic: localize('trainingCorpora.arabic', "Arabic"),
		aramaic: localize('trainingCorpora.aramaic', "Aramaic"),
		azerbaijani: localize('trainingCorpora.azerbaijani', "Azerbaijani"),
		bengali: localize('trainingCorpora.bengali', "Bengali"),
		castilian: localize('trainingCorpora.castilian', "Castilian"),
		catalan: localize('trainingCorpora.catalan', "Catalan"),
		chinese: localize('trainingCorpora.chinese', "Chinese"),
		czech: localize('trainingCorpora.czech', "Czech"),
		dutch: localize('trainingCorpora.dutch', "Dutch"),
		english: localize('trainingCorpora.english', "English"),
		french: localize('trainingCorpora.french', "French"),
		galician: localize('trainingCorpora.galician', "Galician"),
		german: localize('trainingCorpora.german', "German"),
		gujarati: localize('trainingCorpora.gujarati', "Gujarati"),
		hebrew: localize('trainingCorpora.hebrew', "Hebrew"),
		hindi: localize('trainingCorpora.hindi', "Hindi"),
		italian: localize('trainingCorpora.italian', "Italian"),
		japanese: localize('trainingCorpora.japanese', "Japanese"),
		latin: localize('trainingCorpora.latin', "Latin"),
		middleDutch: localize('trainingCorpora.middleDutch', "Middle Dutch"),
		middleFrench: localize('trainingCorpora.middleFrench', "Middle French"),
		navarrese: localize('trainingCorpora.navarrese', "Navarrese"),
		norwegianBokmal: localize('trainingCorpora.norwegianBokmal', "Norwegian Bokmål"),
		occitan: localize('trainingCorpora.occitan', "Occitan"),
		oldEnglish: localize('trainingCorpora.oldEnglish', "Old English"),
		oldFrench: localize('trainingCorpora.oldFrench', "Old French"),
		ottomanTurkish: localize('trainingCorpora.ottomanTurkish', "Ottoman Turkish"),
		persian: localize('trainingCorpora.persian', "Persian"),
		russian: localize('trainingCorpora.russian', "Russian"),
		sanskrit: localize('trainingCorpora.sanskrit', "Sanskrit"),
		spanish: localize('trainingCorpora.spanish', "Spanish"),
		tamil: localize('trainingCorpora.tamil', "Tamil"),
		telugu: localize('trainingCorpora.telugu', "Telugu"),
		urdu: localize('trainingCorpora.urdu', "Urdu"),
		venetian: localize('trainingCorpora.venetian', "Venetian"),
	};
	const kind = {
		graphematic: localize('trainingCorpora.graphematic', "Graphematic"),
		semiDiplomatic: localize('trainingCorpora.semiDiplomatic', "Semi-Diplomatic"),
		diplomatic: localize('trainingCorpora.diplomatic', "Diplomatic"),
		layoutOnly: localize('trainingCorpora.layoutOnly', "Layout Only"),
		various: localize('trainingCorpora.variousKinds', "Various"),
		synthetic: localize('trainingCorpora.synthetic', "Synthetic"),
		musicEncoding: localize('trainingCorpora.musicEncoding', "Music Encoding"),
	};
	const latin = localize('trainingCorpora.latinScript', "Latin");
	const japanese = localize('trainingCorpora.japaneseScripts', "Kanji, Hiragana, Katakana");
	const fraktur = localize('trainingCorpora.frakturScript', "Fraktur");
	const simplifiedChinese = localize('trainingCorpora.simplifiedChineseScript', "Simplified Chinese");
	const arabic = localize('trainingCorpora.arabicScript', "Arabic");
	const modernStaff = localize('trainingCorpora.modernStaffNotation', "Modern Stave Notation");
	const noLanguage = localize('trainingCorpora.noLanguage', "Music notation, without text");
	// PrIMuS and Camera-PrIMuS, from the page of the University of Alicante's GRFIA; the numbers of tokens of their two
	// encodings are those of the vocabularies its authors published with their model (calvozaragoza/tf-deep-omr)
	const primusTranscription = localize('trainingCorpora.primusTranscription', "Each stave as tokens separated by tabs, in two encodings: semantic, what each symbol means, as note-Bb4_eighth (1,781 tokens), and agnostic, each symbol's shape and its place on the stave, as note.eighth-L4 (758 tokens); and in MEI and Plaine & Easie code");
	// GUATEMALA and SEILS share one repository on GitHub, of 449,405 KB
	const mensuralRepository = 'https://github.com/martha-thomae/mensural-omr-dataset';
	const mensuralTranscription = localize('trainingCorpora.mensuralTranscription', "Each stave in Humdrum **mens, one token to a line; for training, each **mens token is split into smaller ones, a ligature's start, the note's shape, its colour, its pitch and its accidental each a token of its own");
	const mensuralSizeHint = localize('trainingCorpora.mensuralSizeHint', "The size of the repository on GitHub, which holds GUATEMALA and SEILS together, with a model trained on them");
	// A Wikisource's validated pages, proofread by one contributor and validated by another, counted in its category of
	// validated pages on 14 December 2026: the category it names for the fourth level of quality of ProofreadPage
	const wikisource = (id: string, name: string, url: string, languageName: string, script: string, pages: number): ICorpus => ({
		id,
		name,
		url,
		where: 'Wikisource',
		holds: localize('trainingCorpora.wikisourceHolds', "{0} validated pages of scanned books in {1}, each the text of the page, proofread by one contributor and validated by a second, beside its scan; the text is of the page, not of each line", pages.toLocaleString(), languageName),
		languages: [languageName],
		scripts: script,
		transcriptionKind: kind.diplomatic,
		transcription: localize('trainingCorpora.wikisourceTranscription', "As printed. Running heads and page numbers are kept apart from the text of the page; line breaks, and words broken at the end of a line, are kept on some pages and joined on others. The lines of a page are found and matched to its text before a model is trained or measured on them"),
		size: localize('trainingCorpora.wikisourceSize', "{0} pages", pages.toLocaleString()),
		sizeHint: localize('trainingCorpora.wikisourceSizeHint', "Its validated pages on 14 December 2026. Each page's text is read from the wiki, and its scan from the book's file, on Wikimedia Commons or the wiki"),
		licence: 'CC BY-SA 4.0',
		describedIn: localize('trainingCorpora.wikisourceCite', "Wikisource, Help:Page Status"),
		describedInUrl: 'https://en.wikisource.org/wiki/Help:Page_status',
	});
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
			// Its record on Zenodo, HIMANIS Guérin, the corpus Teklia's Himanis model was trained on (with HOME-Alcar), its size that of its two files
			id: 'himanis',
			name: 'Himanis',
			url: 'https://doi.org/10.5281/zenodo.5535306',
			where: 'Zenodo',
			holds: localize('trainingCorpora.himanisHolds', "HIMANIS Guérin: 30,015 lines of 1,217 images of the registers of the French royal chancery, aligned with the text of Paul Guérin's edition of their acts about Poitou (1881–1919); Teklia publishes 23,112 of its lines, scaled to 128 rows, as Teklia/Himanis-line on Hugging Face"),
			languages: [language.french, language.latin],
			scripts: latin,
			transcriptionKind: kind.semiDiplomatic,
			transcription: localize('trainingCorpora.himanisTranscription', "Semi-diplomatic, as the edition prints it: abbreviations expanded, accents and punctuation of a modern edition, the words the editor adds in square brackets"),
			size: '4.87 GB',
			gigabytes: 4.87,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.himanisCite', "Stutzmann, Moufflet and Hamel (2017)"),
			describedInUrl: 'https://doi.org/10.4000/medievales.8198',
		},
		{
			// Its record on Zenodo, the corpus Teklia's HOME-Alcar model was trained on (with Himanis), its size that of its seven files
			id: 'homeAlcar',
			name: 'HOME-Alcar',
			url: 'https://doi.org/10.5281/zenodo.5600884',
			where: 'Zenodo',
			holds: localize('trainingCorpora.homeAlcarHolds', "Aligned and Annotated Cartularies: the images of 17 cartularies of the 12th to the 14th century, books copying charters and legal acts, their scholarly editions aligned line by line, and their names of persons and places; Teklia publishes 74,806 of its lines, scaled to 128 rows, as Teklia/HOME-Alcar-line on Hugging Face"),
			languages: [language.latin],
			scripts: latin,
			transcriptionKind: kind.semiDiplomatic,
			transcription: localize('trainingCorpora.homeAlcarTranscription', "Semi-diplomatic, as its editions give it: abbreviations expanded, modern punctuation, a word cut at the end of a line marked with ¬, a missing initial supplied in square brackets"),
			size: '12.1 GB',
			gigabytes: 12.08,
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.homeAlcarCite', "Stutzmann, Torres Aguilar and Chaffenet (2021)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.5600884',
		},
		{
			// allow-any-unicode-next-line
			// Stökl Ben Ezra et al. (2021), its Tables 1 to 4; the Zenodo record 5167263, its catalogue and ALTO files, counted on 13 December 2026
			id: 'biblia',
			name: 'BiblIA',
			url: 'https://zenodo.org/records/5167263',
			where: 'Zenodo',
			holds: localize('trainingCorpora.bibliaHolds', "202 pages of 94 medieval Hebrew manuscripts in square script, mainly of the 11th to the 15th century, from the Bibliothèque nationale de France and the Vatican Library, 178 of them of the Hebrew Bible and 24 of rabbinic texts: 183 pages for training and 19 for testing, 12,461 lines, each with its topline and its outline, in ALTO files; the images of the Vatican Library's 70 pages are not in the download, but its catalogue links each to the library's IIIF server"),
			languages: [language.hebrew, language.aramaic],
			languagesHint: localize('trainingCorpora.bibliaLanguages', "Biblical and Rabbinic Hebrew, and Aramaic: of the 5,852 words of its test pages, 278 are in Aramaic, as the article counts them"),
			scripts: localize('trainingCorpora.hebrewScript', "Hebrew"),
			scriptsHint: localize('trainingCorpora.bibliaScripts', "Square Hebrew script, in Ashkenazi and Sephardi hands and hands written in Italy; its catalogue sorts the pages by their hand"),
			transcriptionKind: kind.graphematic,
			transcription: localize('trainingCorpora.bibliaTranscription', "Graphematic: the consonants and abbreviations of the main text as written, without vowel points, marginal or interlinear corrections; most lines aligned with existing digital texts, then corrected by hand"),
			size: '0.55 GB',
			gigabytes: 0.55,
			sizeHint: localize('trainingCorpora.bibliaSize', "One zip file on Zenodo, without the images of the Vatican Library"),
			licence: 'CC BY-NC-SA 4.0',
			describedIn: localize('trainingCorpora.bibliaCite', "Stökl Ben Ezra et al. (2021)"),
			describedInUrl: 'https://doi.org/10.1145/3476887.3476896',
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
			// Its README and its files on GitHub on 13 December 2026: 3,829 pages in its 26 folders of typefaces and 864 in its 29
			// of page layouts, each an image with an ALTO file; its size that of its repository, 15,065,460 KB; no licence stated
			id: 'arabicPrintData',
			name: 'arabic_print_data',
			url: 'https://github.com/OpenITI/arabic_print_data',
			where: 'GitHub',
			holds: localize('trainingCorpora.arabicPrintHolds', "The Open Islamicate Texts Initiative's pages of printed books in Arabic script, for training models of transcription and of layout: 3,829 pages in 26 folders of typefaces, among them Bulaq, Ottoman Naskh, Lotus Linotype, Nastaliq and synthetic lines in Tahoma, and 864 pages of 29 books for layout analysis, each page with its lines and regions in an ALTO file; lists name the files to train on"),
			languages: [language.arabic, language.persian, language.ottomanTurkish, language.urdu],
			languagesHint: localize('trainingCorpora.arabicPrintLanguages', "As its folders of typefaces name them: Arabic, Persian, Ottoman Turkish and Urdu"),
			scripts: arabic,
			scriptsHint: localize('trainingCorpora.arabicPrintScripts', "Arabic script in Naskh, Nastaliq and Maghribi typefaces"),
			transcriptionKind: kind.various,
			transcription: localize('trainingCorpora.arabicPrintTranscription', "Each line's text, baseline and outline in ALTO files, from transcriptions made in eScriptorium; some pages have their lines marked but not transcribed, for layout analysis"),
			size: '15.1 GB',
			gigabytes: 15.07,
			sizeHint: localize('trainingCorpora.arabicPrintSize', "The size of its repository on GitHub"),
			licence: '\u2013',
			describedIn: localize('trainingCorpora.arabicPrintCite', "Open Islamicate Texts Initiative (2022)"),
			describedInUrl: 'https://github.com/OpenITI/arabic_print_data',
		},
		{
			// Its README and its files on GitHub on 13 December 2026; the lines of the seven Arabic books counted in their
			// folders 7_final; its size that of its repository, 8,397,764 KB
			id: 'ocrGsData',
			name: 'OCR_GS_Data',
			url: 'https://github.com/OpenITI/OCR_GS_Data',
			where: 'GitHub',
			holds: localize('trainingCorpora.ocrGsHolds', "The Open Islamicate Texts Initiative's line images of printed books in Arabic script, each with its transcription, checked twice by hand: seven books of classical Arabic, 7,140 lines, on which its 2017 study trained and tested a model for each book, and the journal al-Abhath; three Persian books; and an Azeri Turkish book of 29,551 lines. Its test folders hold line images without transcriptions"),
			languages: [language.arabic, language.persian, language.ottomanTurkish, language.azerbaijani],
			languagesHint: localize('trainingCorpora.ocrGsLanguages', "Persian, Arabic, Ottoman Turkish and Azeri Turkish, as its README names them"),
			scripts: arabic,
			transcriptionKind: kind.graphematic,
			transcription: localize('trainingCorpora.ocrGsTranscription', "Graphematic: the letters as printed, without vowel signs, of which the seven Arabic books hold 8 in 434,392 characters; a line image and a text file for each line"),
			size: '8.4 GB',
			gigabytes: 8.4,
			sizeHint: localize('trainingCorpora.ocrGsSize', "The size of its repository on GitHub"),
			licence: 'CC BY-NC-SA 4.0',
			describedIn: localize('trainingCorpora.ocrGsCite', "Romanov et al. (2017)"),
			describedInUrl: 'https://arxiv.org/pdf/1703.09550',
		},
		{
			// Heakl et al. (2025); its README and its OCR evaluation on GitHub (ocr-eval/eval.py, MIT); the 13 datasets it reads on
			// Hugging Face, their images and sizes as their cards give them on 13 December 2026
			id: 'kitabBench',
			name: 'KITAB-Bench',
			url: 'https://github.com/mbzuai-oryx/KITAB-Bench',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.kitabHolds', "8,809 samples of Arabic documents for nine tasks: 3,760 images with their transcriptions for text recognition, from 13 datasets, among them PATS, KHATT, Muharaf, Hindawi and EvArEST, some of them single lines and others whole pages; 378 lines for line recognition; and samples for layout detection, tables, charts, diagrams, conversion of PDF pages to Markdown and questions on documents"),
			languages: [language.arabic],
			scripts: arabic,
			transcriptionKind: kind.various,
			transcription: localize('trainingCorpora.kitabTranscription', "Those of its datasets: printed, handwritten, scene and synthetic text, each image with its text; its evaluation leaves out vowel signs and tatweel, and brings the forms of alef, teh marbuta and alef maksura together, before it counts the character and word error rates"),
			size: '0.3 GB',
			gigabytes: 0.3,
			sizeHint: localize('trainingCorpora.kitabSize', "Its 13 datasets of text recognition on Hugging Face; the data of its other tasks apart"),
			licence: 'MIT',
			describedIn: localize('trainingCorpora.kitabCite', "Heakl et al. (2025)"),
			describedInUrl: 'https://aclanthology.org/2025.findings-acl.1135.pdf',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'belfort',
			name: 'Belfort-line',
			url: 'https://huggingface.co/datasets/Teklia/Belfort-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.belfortHolds', "Lines of the minutes of the municipal council of Belfort, transcribed by volunteers: 25,800 for training, 3,102 for validation and 3,819 for testing, each scaled to 128 rows; from The Belfort dataset on Zenodo"),
			languages: [language.french],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.belfortTranscription', "As written, by the volunteers of a crowdsourcing campaign; its lines found by a model, some of them cut wrongly"),
			size: '1.81 GB',
			gigabytes: 1.81,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.belfortCite', "Tarride et al. (2023)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.8041668',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'casiaHwdb2',
			name: 'CASIA-HWDB2-line',
			url: 'https://huggingface.co/datasets/Teklia/CASIA-HWDB2-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.casiaHolds', "Lines of modern Chinese written by 1,020 writers with a digital pen: 33,401 for training, 8,318 for validation and 10,441 for testing, each scaled to 128 rows; from CASIA-HWDB2, of the Institute of Automation of the Chinese Academy of Sciences"),
			languages: [language.chinese],
			scripts: simplifiedChinese,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.casiaTranscription', "As written, in Simplified characters"),
			size: '1.36 GB',
			gigabytes: 1.36,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.casiaCite', "Liu et al. (2013)"),
			describedInUrl: 'https://doi.org/10.1016/j.patcog.2012.06.021',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'esposalles',
			name: 'Esposalles-line',
			url: 'https://huggingface.co/datasets/Teklia/Esposalles-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.esposallesHolds', "Lines of the books of marriage licences of the Cathedral of Barcelona: 2,328 for training, 742 for validation and 757 for testing, each scaled to 128 rows; from the Esposalles database"),
			languages: [language.catalan],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.esposallesTranscription', "As written, each line's text stored as its characters separated by spaces, <space> between words, as PyLaia reads it"),
			size: '120 MB',
			gigabytes: 0.12,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.esposallesCite', "Romero et al. (2013)"),
			describedInUrl: 'https://doi.org/10.1016/j.patcog.2012.11.024',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'iam',
			name: 'IAM-line',
			url: 'https://huggingface.co/datasets/Teklia/IAM-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.iamHolds', "Lines of modern English written on forms: 6,482 for training, 976 for validation and 2,915 for testing (the RWTH split), each scaled to 128 rows; from the IAM Handwriting Database"),
			languages: [language.english],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.iamTranscription', "As written, with a space before each mark of punctuation"),
			size: '270 MB',
			gigabytes: 0.27,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.iamCite', "Marti and Bunke (2002)"),
			describedInUrl: 'https://doi.org/10.1007/s100320200071',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'newseyeAustrian',
			name: 'NewsEye-Austrian-line',
			url: 'https://huggingface.co/datasets/Teklia/NewsEye-Austrian-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.newseyeHolds', "Lines of Austrian newspapers of the 19th and early 20th century, printed in Fraktur, their images from the Austrian National Library: 51,588 for training and 4,379 for validation, no test set, each scaled to 128 rows; from the NewsEye / READ OCR training dataset on Zenodo"),
			languages: [language.german],
			scripts: fraktur,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.newseyeTranscription', "As printed, a word cut at the end of a line marked with ¬"),
			size: '2.03 GB',
			gigabytes: 2.03,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.newseyeCite', "Muehlberger and Hackl (2019)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.3387369',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'norhandV1',
			name: 'NorHand-v1-line',
			url: 'https://huggingface.co/datasets/Teklia/NorHand-v1-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.norhandV1Holds', "Lines of Norwegian letters and diaries of the 19th and early 20th century: 19,653 for training, 2,286 for validation and 1,793 for testing, each scaled to 128 rows; from NorHand on Zenodo, of the HUGIN-MUNIN project"),
			languages: [language.norwegianBokmal],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.norhandTranscription', "As written"),
			size: '620 MB',
			gigabytes: 0.62,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.norhandV1Cite', "Beyer and Kåsen (2022)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.6542056',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'norhandV2',
			name: 'NorHand-v2-line',
			url: 'https://huggingface.co/datasets/Teklia/NorHand-v2-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.norhandV2Holds', "Lines of Norwegian letters and diaries of the 19th and early 20th century: 145,009 for training, 14,966 for validation and 1,562 for testing, each scaled to 128 rows; from NorHand v2 on Zenodo"),
			languages: [language.norwegianBokmal],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.norhandTranscription', "As written"),
			size: '3.97 GB',
			gigabytes: 3.97,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.norhandV2Cite', "Beyer and Solberg (2024)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.10555698',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'norhandV3',
			name: 'NorHand-v3-line',
			url: 'https://huggingface.co/datasets/Teklia/NorHand-v3-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.norhandV3Holds', "Lines of Norwegian letters and diaries of the 19th and early 20th century: 222,381 for training, 22,679 for validation and 1,562 for testing, each scaled to 128 rows; from NorHand v3 on Zenodo"),
			languages: [language.norwegianBokmal],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.norhandTranscription', "As written"),
			size: '5.73 GB',
			gigabytes: 5.73,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.norhandV3Cite', "Beyer and Solberg (2023)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.10255840',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'pellet',
			name: 'PELLET-Casimir-Marius-line',
			url: 'https://huggingface.co/datasets/Teklia/PELLET-Casimir-Marius-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.pelletHolds', "Lines of 100 French letters written between 1914 and 1918: 842 for training, 125 for validation and 122 for testing, each scaled to 128 rows; from Europeana's Transcribathon"),
			languages: [language.french],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.pelletTranscription', "As written"),
			size: '40 MB',
			gigabytes: 0.04,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.pelletCite', "Europeana Transcribathon"),
			describedInUrl: 'https://europeana.transcribathon.eu/documents/story/?story=121795/',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'popp',
			name: 'POPP-line',
			url: 'https://huggingface.co/datasets/Teklia/POPP-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.poppHolds', "Lines of the tables of the census of Paris of the early 20th century: 3,835 for training, 480 for validation and 479 for testing, each scaled to 128 rows; from the POPP datasets on GitHub"),
			languages: [language.french],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.poppTranscription', "As written, the abbreviations of the census kept (d° for ditto)"),
			size: '300 MB',
			gigabytes: 0.3,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.poppCite', "Constum et al. (2022)"),
			describedInUrl: 'https://doi.org/10.1007/978-3-031-06555-2_10',
		},
		{
			// Teklia's copy on Hugging Face, the lines its PyLaia model was trained on, each scaled to 128 rows; its licence
			// and its lines in each split as its card gives them, its size that of its files on 12 December 2026
			id: 'rimes',
			name: 'RIMES-2011-line',
			url: 'https://huggingface.co/datasets/Teklia/RIMES-2011-line',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.rimesHolds', "Lines of letters written by volunteers, each on a scenario given to them, such as a change of address or a request for information: 10,188 for training, 1,138 for validation and 778 for testing, each scaled to 128 rows; from RIMES on Zenodo"),
			languages: [language.french],
			scripts: latin,
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.rimesTranscription', "As written"),
			size: '250 MB',
			gigabytes: 0.25,
			licence: 'MIT',
			describedIn: localize('trainingCorpora.rimesCite', "Grosicki et al. (2024)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.10812725',
		},
		wikisource('wikisourceBengali', 'Bengali Wikisource', 'https://bn.wikisource.org/wiki/Category:বৈধকরণ', language.bengali, localize('trainingCorpora.bengaliScript', "Bengali"), 14200),
		wikisource('wikisourceGujarati', 'Gujarati Wikisource', 'https://gu.wikisource.org/wiki/Category:પ્રમાણિત', language.gujarati, localize('trainingCorpora.gujaratiScript', "Gujarati"), 27789),
		wikisource('wikisourceHindi', 'Hindi Wikisource', 'https://hi.wikisource.org/wiki/Category:प्रमाणित', language.hindi, localize('trainingCorpora.devanagariScript', "Devanagari"), 13202),
		wikisource('wikisourceSanskrit', 'Sanskrit Wikisource', 'https://sa.wikisource.org/wiki/Category:पुष्टितम्', language.sanskrit, localize('trainingCorpora.devanagariScript', "Devanagari"), 13795),
		wikisource('wikisourceTamil', 'Tamil Wikisource', 'https://ta.wikisource.org/wiki/Category:சரிபார்க்கப்பட்டவை', language.tamil, localize('trainingCorpora.tamilScript', "Tamil"), 80918),
		wikisource('wikisourceTelugu', 'Telugu Wikisource', 'https://te.wikisource.org/wiki/Category:ఆమోదించబడ్డవి', language.telugu, localize('trainingCorpora.teluguScript', "Telugu"), 54809),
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
			scriptsHint: localize('trainingCorpora.htrUnitedScriptsHint', "HTR-United is a shared catalogue of authoritative transcriptions for text recognition: line images paired with the text of each line, the data used to train and test text recognition models. It is a list of descriptions only. The datasets themselves stay where their projects published them, mostly on GitHub or Zenodo. In brackets, the number of its datasets in each script, on 10 December 2026"),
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
		{
			// Metrika Labs' benchmark of Russian, at commit 35c69fc of its repository on Hugging Face; its size that of its
			// files, 245,752 KB
			id: 'ruOcrBenchmarkHard',
			name: 'ru-ocr-benchmark-hard',
			url: 'https://huggingface.co/datasets/metrika-labs/ru-ocr-benchmark-hard',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.ruOcrBenchmarkHolds', "A benchmark, for measuring a model rather than training it: 3,182 lines cut from their pages, each with its text, and 145 pages, 29 documents in five forms (originals, scans, low quality, print defects and distortions), each with its text and the box of every character; with the error rates of the models Metrika Labs measured on it"),
			languages: [language.russian],
			scripts: localize('trainingCorpora.cyrillicScript', "Cyrillic"),
			transcriptionKind: kind.diplomatic,
			transcription: localize('trainingCorpora.ruOcrBenchmarkTranscription', "As printed, each page's text in one string, each of its characters with its box on the page"),
			size: '252 MB',
			gigabytes: 0.252,
			licence: 'Apache 2.0',
			describedIn: localize('trainingCorpora.ruOcrBenchmarkCite', "Metrika Labs, ru-ocr-benchmark-hard"),
			describedInUrl: 'https://huggingface.co/datasets/metrika-labs/ru-ocr-benchmark-hard',
		},
		{
			// 273,645,577 bytes
			id: 'primus',
			name: 'PrIMuS',
			url: 'https://grfia.dlsi.ua.es/primus/',
			where: localize('trainingCorpora.alicante', "University of Alicante"),
			holds: localize('trainingCorpora.primusHolds', "87,678 incipits of real music from RISM, the first notes of a work on one stave, each engraved by Verovio in one of three fonts, as an image with its encodings"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: modernStaff,
			transcriptionKind: kind.musicEncoding,
			transcription: primusTranscription,
			size: '274 MB',
			gigabytes: 0.274,
			licence: '\u2013',
			describedIn: localize('trainingCorpora.primusCite', "Calvo-Zaragoza and Rizo (2018a)"),
			describedInUrl: 'https://www.mdpi.com/2076-3417/8/4/606/pdf',
		},
		{
			// 2,436,130,024 bytes
			id: 'cameraPrimus',
			name: 'Camera-PrIMuS',
			url: 'https://grfia.dlsi.ua.es/primus/',
			where: localize('trainingCorpora.alicante', "University of Alicante"),
			holds: localize('trainingCorpora.cameraPrimusHolds', "The incipits of PrIMuS with their images distorted to resemble photographs of sheet music, with irregular lighting, rotations and blurring, and their encodings"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: modernStaff,
			transcriptionKind: kind.musicEncoding,
			transcription: primusTranscription,
			size: '2.4 GB',
			gigabytes: 2.44,
			licence: '\u2013',
			describedIn: localize('trainingCorpora.cameraPrimusCite', "Calvo-Zaragoza and Rizo (2018b)"),
			describedInUrl: 'https://zenodo.org/records/1492395/files/33_Paper.pdf',
		},
		{
			// 951,566,707 bytes
			id: 'grandStaff',
			name: 'GrandStaff',
			url: 'https://grfia.dlsi.ua.es/sheet-music-transformer/',
			where: localize('trainingCorpora.alicante', "University of Alicante"),
			holds: localize('trainingCorpora.grandStaffHolds', "53,882 printed piano scores of one system each, original works of six composers from the Humdrum repository and augmentations of them; the 7,000 original scores are its test set. With Camera GrandStaff, the same images distorted to resemble photocopies of low quality"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: modernStaff,
			transcriptionKind: kind.musicEncoding,
			transcription: localize('trainingCorpora.grandStaffTranscription', "Each system in Humdrum **kern, and in a form of it adapted for transcription"),
			size: '952 MB',
			gigabytes: 0.952,
			licence: '\u2013',
			describedIn: localize('trainingCorpora.grandStaffCite', "Ríos-Vila et al. (2023)"),
			describedInUrl: 'https://link.springer.com/content/pdf/10.1007/s10032-023-00432-z.pdf',
		},
		{
			id: 'olimpic',
			name: 'OLiMPiC',
			url: 'https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-5419',
			where: 'LINDAT/CLARIAH-CZ',
			holds: localize('trainingCorpora.olimpicHolds', "OpenScore Lieder Linearized MusicXML Piano Corpus: systems of the piano songs of OpenScore Lieder, one part rendered from their scores and one scanned, whose development and test sets hold 1,438 and 1,493 systems, each with an image from IMSLP"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: modernStaff,
			transcriptionKind: kind.musicEncoding,
			transcription: localize('trainingCorpora.olimpicTranscription', "Each system in MusicXML and in Linearized MusicXML, a sequence of tokens kept close to MusicXML"),
			size: '1.08 GB',
			gigabytes: 1.08,
			licence: 'CC BY-SA 4.0',
			describedIn: localize('trainingCorpora.olimpicCite', "Mayer et al. (2024)"),
			describedInUrl: 'https://arxiv.org/pdf/2403.13763',
		},
		{
			id: 'seils',
			name: localize('trainingCorpora.seilsName', "SEILS (Il Lauro Secco)"),
			url: mensuralRepository,
			where: 'GitHub',
			holds: localize('trainingCorpora.seilsHolds', "1,136 staves of Il Lauro Secco, an anthology of Italian madrigals of the 16th century for five voices, printed in white mensural notation, each stave's image with its encoding"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: localize('trainingCorpora.whiteMensuralNotation', "White Mensural Notation"),
			transcriptionKind: kind.musicEncoding,
			transcription: mensuralTranscription,
			size: '439 MB',
			gigabytes: 0.439,
			sizeHint: mensuralSizeHint,
			licence: '\u2013',
			describedIn: localize('trainingCorpora.seilsCite', "Parada-Cabaleiro, Batliner and Schuller (2019)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.3527867',
		},
		{
			id: 'guatemala',
			name: localize('trainingCorpora.guatemalaName', "GUATEMALA (GCA-Gaha 1)"),
			url: mensuralRepository,
			where: 'GitHub',
			holds: localize('trainingCorpora.guatemalaHolds', "3,260 staves of the Guatemalan choirbook GCA-Gaha 1, a manuscript of 27 pieces in mensural notation, 12 masses and 15 short polyphonic pieces, each stave's image with its encoding"),
			languages: [],
			notation: true,
			languagesHint: noLanguage,
			scripts: localize('trainingCorpora.mensuralNotation', "Mensural Notation"),
			transcriptionKind: kind.musicEncoding,
			transcription: mensuralTranscription,
			size: '439 MB',
			gigabytes: 0.439,
			sizeHint: mensuralSizeHint,
			licence: '\u2013',
			describedIn: localize('trainingCorpora.guatemalaCite', "Thomae (2026)"),
			describedInUrl: 'https://doi.org/10.5334/tismir.292',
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
			: { text: corpus.notation ? '\u2013' : various, muted: true, ...(corpus.languagesHint ? { hint: corpus.languagesHint } : {}) };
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
			{ id: 'transcription', label: localize('trainingCorpora.transcription', "Transcription"), hint: localize('trainingCorpora.transcriptionHint', "How its lines are transcribed: graphematic, abbreviations as written; semi-diplomatic, abbreviations expanded; diplomatic, letter forms as printed; synthetic, a text rendered as lines, whose text is exact; music encoding, the symbols of a stave as tokens; or the layout alone, without text. Expand says it in full"), filter: true },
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
