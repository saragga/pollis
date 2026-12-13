/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The benchmarks of automatic text recognition, their leaderboards and the metrics these rank by: the rows of the tables
// benchmarks, leaderboards and metrics of PollisATR.duckdb, which Pollis writes again each time it opens the database
// (askPollisMain.ts) and the ATR Benchmarks page (atrBenchmarksPage.ts) reads. Every value comes from the work or the
// page its comment names, read on 10 December 2026; a value no source gives is null, shown as a dash.

/** The command that gives the tables of benchmarks, leaderboards and metrics of PollisATR (`IAskPollisService.atrBenchmarks`). */
export const ATR_BENCHMARKS_COMMAND_ID = '_pollis.atr.benchmarks';

/** The tasks of the benchmarks and leaderboards, in the order the page groups them. */
export const ATR_TASKS = ['Line Detection', 'Recognition', 'Document Parsing', 'Map Text'] as const;

/** A row of PollisATR.benchmarks: a benchmark, what it holds and how a model is scored on it. */
export interface IAtrBenchmark {
	readonly id: string;
	readonly name: string;
	/** Its site, or the page of its data. */
	readonly url: string;
	/** What it scores, among `ATR_TASKS`. */
	readonly tasks: readonly string[];
	/** Handwritten, Printed, Born-Digital or Maps. */
	readonly material: readonly string[];
	readonly languages: readonly string[] | null;
	/** Its scripts, by the names of the Scripts overview of ATR Models. */
	readonly scripts: readonly string[] | null;
	readonly period: string | null;
	/** Its pages, or for maps its map sheets, of all its sets. */
	readonly pages: number | null;
	/** Those of its test set. */
	readonly test_pages: number | null;
	readonly lines: number | null;
	readonly images: number | null;
	readonly document_types: number | null;
	/** What is marked on its pages, which a model's output is scored against. */
	readonly annotations: readonly string[];
	/** The size of its data, in gigabytes. */
	readonly size_gb: number | null;
	readonly licence: string | null;
	/** The year of the work that describes it. */
	readonly year: number;
	/** The key in PollisReferences of the work that describes it. */
	readonly reference: string;
	readonly data_url: string | null;
	/** Whether the authoritative transcriptions or marks of its test pages are published. */
	readonly test_labels_public: boolean | null;
	/** Local, scored on one's own computer with its evaluation code; or By Submission, on its leaderboard's site. */
	readonly scoring: string | null;
	readonly holds: string;
	/** A word on a value, by the name of its column. */
	readonly notes: Readonly<Record<string, string>>;
}

/** A row of PollisATR.leaderboards: a ranking of models on a benchmark, or on one of its tasks. */
export interface IAtrLeaderboard {
	readonly id: string;
	/** The id of its benchmark. */
	readonly benchmark: string;
	/** Among `ATR_TASKS`. */
	readonly task: string;
	readonly track: string;
	readonly url: string;
	/** Where it is: an article, a competition's site, the Robust Reading Competition site, GitHub, a project's site. */
	readonly host: string;
	/** The ids of the metrics of PollisATR.metrics it gives. */
	readonly metrics: readonly string[];
	/** The id of the metric it ranks by. */
	readonly ranked_by: string;
	/** Live, kept up to date or open to new entries; Closed, the final results of a competition; Published Table, a table of an article. */
	readonly status: string;
	/** The key in PollisReferences of the work that describes it. */
	readonly reference: string | null;
	readonly note: string | null;
}

/** A row of PollisATR.metrics: a measure leaderboards give, and whether a lower or a higher value is better. */
export interface IAtrMetric {
	readonly id: string;
	readonly name: string;
	readonly abbreviation: string;
	readonly description: string;
	/** Lower or Higher. */
	readonly better: string;
	/** Whether it is known well enough to be shown by its abbreviation, as CER; otherwise it is shown by its name. */
	readonly well_known: boolean;
	/** The key in PollisReferences of the work that defines it, or of the benchmark that uses it. */
	readonly reference: string | null;
}

/** The three tables, as the ATR Benchmarks page reads them. */
export interface IAtrBenchmarkTables {
	readonly benchmarks: readonly IAtrBenchmark[];
	readonly leaderboards: readonly IAtrLeaderboard[];
	readonly metrics: readonly IAtrMetric[];
}

/** The columns of each table, in their order, with their SQL types. */
export const ATR_BENCHMARK_COLUMNS = {
	benchmarks: {
		id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', url: 'VARCHAR', tasks: 'VARCHAR[]', material: 'VARCHAR[]', languages: 'VARCHAR[]', scripts: 'VARCHAR[]', period: 'VARCHAR',
		pages: 'INTEGER', test_pages: 'INTEGER', lines: 'INTEGER', images: 'INTEGER', document_types: 'INTEGER', annotations: 'VARCHAR[]', size_gb: 'DOUBLE', licence: 'VARCHAR',
		year: 'INTEGER', reference: 'VARCHAR', data_url: 'VARCHAR', test_labels_public: 'BOOLEAN', scoring: 'VARCHAR', holds: 'VARCHAR', notes: 'JSON',
	},
	leaderboards: {
		id: 'VARCHAR PRIMARY KEY', benchmark: 'VARCHAR', task: 'VARCHAR', track: 'VARCHAR', url: 'VARCHAR', host: 'VARCHAR', metrics: 'VARCHAR[]', ranked_by: 'VARCHAR', status: 'VARCHAR',
		reference: 'VARCHAR', note: 'VARCHAR',
	},
	metrics: {
		id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', abbreviation: 'VARCHAR', description: 'VARCHAR', better: 'VARCHAR', well_known: 'BOOLEAN', reference: 'VARCHAR',
	},
} as const;

/** What each table holds, as its comment in the database says. */
export const ATR_BENCHMARK_COMMENTS = {
	benchmarks: 'The benchmarks of automatic text recognition on which models are scored, one row each, written by Pollis from its sources each time it opens PollisATR: its name and site, its tasks (Line Detection, Recognition, Document Parsing, Map Text), material, languages, scripts and period, its pages, test pages, lines, images and document types, what is annotated on its pages, the size of its data in gigabytes, its licence, the year and the key in PollisReferences of the work that describes it, where its data is, whether the annotations of its test pages are published, whether a model is scored locally or by submission, what it holds, and notes on these values (JSON, by column).',
	leaderboards: 'The leaderboards of the benchmarks, one row each: its benchmark (benchmarks.id), task, track, link and host, the metrics it gives and the one it ranks by (metrics.id), its status (Live, Closed or Published Table), the key in PollisReferences of the work that describes it, and a note.',
	metrics: 'The metrics the leaderboards give, one row each: its name, abbreviation and description, whether a Lower or a Higher value is better, whether it is known well enough to be shown by its abbreviation, and the key in PollisReferences of the work that defines it or of the benchmark that uses it.',
} as const;

/** The benchmarks, by name. */
export const ATR_BENCHMARKS: readonly IAtrBenchmark[] = [
	{
		// allow-any-unicode-next-line
		// Stökl Ben Ezra et al. (2021), its Tables 1 to 4 and 6; the Zenodo record 5167263; its catalogue and ALTO files, counted on 13 December 2026
		id: 'biblia', name: 'BiblIA', url: 'https://zenodo.org/records/5167263', tasks: ['Recognition'], material: ['Handwritten'],
		languages: ['Hebrew', 'Aramaic'], scripts: ['Hebrew'], period: '11th\u201316th century', pages: 202, test_pages: 19, lines: 12461, images: 202, document_types: null,
		annotations: ['Toplines', 'Line Outlines', 'Text Regions', 'Line Transcriptions'], size_gb: 0.55, licence: 'CC BY-NC-SA 4.0', year: 2021, reference: 'SBJLK...2021a', data_url: 'https://zenodo.org/records/5167263',
		test_labels_public: true, scoring: 'Local',
		holds: '202 pages of 94 medieval Hebrew manuscripts in square script, from the Biblioth\u00e8que nationale de France and the Vatican Library, 178 of them of the Hebrew Bible and 24 of rabbinic texts, in Ashkenazi and Sephardi hands and hands written in Italy: 183 pages for training and 19 for testing, 12,461 lines, each with its topline, its outline and the transcription of its consonants, in ALTO files, the main text\'s regions marked',
		notes: {
			languages: 'Biblical and Rabbinic Hebrew, and Aramaic: of the 5,852 words of its test pages, 278 are in Aramaic, as the article counts them',
			scripts: 'Square Hebrew script; its catalogue sorts the pages by their hand',
			period: 'The dates of its manuscripts, mainly of the 11th to the 15th century, as its catalogue gives them',
			test_pages: 'As its catalogue marks them; the article splits its pages 90% for training and 10% for testing',
			lines: '1,176 of them on the test pages',
			images: 'The images of the 132 pages of the Biblioth\u00e8que nationale de France are in its download; for the 70 of the Vatican Library its catalogue gives links to the library\'s IIIF server',
			annotations: 'Toplines in place of baselines, as Hebrew letters hang from a ruled line; the consonants and abbreviations of the main text, without vowel points, marginal or interlinear corrections',
			size_gb: 'One zip file on Zenodo, without the images of the Vatican Library',
		},
	},
	{
		// Diem et al. (2019); the Zenodo record 3568023, the version with the test pages' baselines; Rabaev and Litvak (2025)
		id: 'cbad2019', name: 'cBAD 2019', url: 'https://zenodo.org/records/3568023', tasks: ['Line Detection'], material: ['Handwritten', 'Printed'],
		languages: null, scripts: null, period: null, pages: 3021, test_pages: 1511, lines: null, images: 3021, document_types: null,
		annotations: ['Baselines', 'Text Regions'], size_gb: 4.67, licence: 'CC BY 4.0', year: 2019, reference: 'DKSG2019a', data_url: 'https://zenodo.org/records/3568023',
		test_labels_public: true, scoring: 'Local',
		holds: '3,021 page images from seven European archives, among them drawings, medieval handwriting, engravings and historical prints, the baseline of each line marked by hand: 755 pages for training, 755 for evaluation and 1,511 for testing, each with a PAGE file; those of the training and evaluation pages also mark the text regions',
		notes: {
			material: 'Drawings, medieval handwriting, engravings and historical prints, as Rabaev and Litvak (2025) describe its pages',
			languages: 'Its sources do not name the languages of its pages',
			size_gb: 'One zip file of its training, evaluation and test pages, on Zenodo',
			data_url: 'The version of the record with the baselines of the test pages; the first version, record 2567398, has the test pages without them',
			scoring: 'With the evaluation scheme of Gr\u00fcning et al. (2018), whose code Transkribus publishes as TranskribusBaseLineEvaluationScheme on GitHub (LGPL-3.0)',
		},
	},
	{
		// The competition's site, cmmhwr26.inria.fr; the Zenodo records 19134646 and 19884972; the test set's ALTO files, counted on 10 December 2026
		id: 'cmmhwr26', name: 'CMMHWR26', url: 'https://cmmhwr26.inria.fr/', tasks: ['Recognition'], material: ['Handwritten'],
		languages: ['French', 'Latin', 'Spanish', 'Occitan', 'Czech'], scripts: ['Latin'], period: null, pages: 92, test_pages: 92, lines: 7059, images: 92, document_types: null,
		annotations: ['Lines', 'Line Transcriptions'], size_gb: 0.24, licence: 'CC BY 4.0', year: 2026, reference: 'CK2026a', data_url: 'https://zenodo.org/records/19884972',
		test_labels_public: true, scoring: 'Local',
		holds: 'The test pages of the ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition, with their transcriptions in ALTO files, for three tasks: French, Latin and Spanish, languages of its training data (Task 1); Occitan, a Romance language absent from it (Task 2); and Czech, a language of another family (Task 3). Its training data is the CATMuS Medieval dataset',
		notes: {
			languages: 'Spanish as the competition names it; its sources do not say which languages of Spain it includes. Task 1 is scored on French, Latin and Spanish, of the eight languages of its training data, Latin and seven Romance languages',
			scripts: 'Latin script, as the CATMuS Medieval dataset it is trained on',
			pages: 'Only its test pages: 19 in French, 18 in Latin and 20 in Spanish for Task 1, 15 in Occitan for Task 2 and 20 in Czech for Task 3',
			lines: '2,231 in French, 1,674 in Latin, 957 in Spanish, 904 in Occitan and 1,293 in Czech',
			size_gb: 'Its test pages with their transcriptions, on Zenodo',
		},
	},
	{
		// Lin et al. (2025); the Zenodo community icdar-maptext; the Robust Reading Competition site, channel 32
		id: 'maptext2025', name: 'MapText 2025', url: 'https://rrc.cvc.uab.es/?ch=32', tasks: ['Map Text'], material: ['Maps'],
		languages: ['French', 'Chinese'], scripts: ['Traditional Chinese'], period: '1623\u20132012', pages: 1405, test_pages: 889, lines: null, images: 4101, document_types: null,
		annotations: ['Words', 'Phrases', 'Word Transcriptions'], size_gb: null, licence: 'CC BY 4.0', year: 2025, reference: 'LTLJC...2025a', data_url: 'https://zenodo.org/communities/icdar-maptext',
		test_labels_public: false, scoring: 'By Submission',
		holds: 'Tiles of 2,000 by 2,000 pixels cut from historical maps, each word marked by a polygon with its transcription and the words grouped into phrases: maps of the David Rumsey Historical Map Collection, from 1623 to 2012 (700 test tiles); French land registers of the 19th century, mostly handwritten (144 test tiles); and topographic maps of Taiwan of 1900 to 1960, in Traditional Chinese (1,120 test tiles). The test tiles are published without their annotations: a result is scored by sending it to the Robust Reading Competition site',
		notes: {
			languages: 'French on the land registers and Chinese on the maps of Taiwan; the report does not list the languages of the Rumsey maps',
			scripts: 'The script of the maps of Taiwan; the report does not name the scripts of the others',
			pages: 'Map sheets: 936 of the Rumsey collection, 167 French land registers and 302 maps of Taiwan',
			test_pages: 'Map sheets, cut into 1,964 test tiles',
			images: 'Tiles of its training, validation and test sets, synthetic tiles aside',
			size_gb: 'The test tiles of the French land registers are 125 MB and those of Taiwan 1.7 GB, on Zenodo',
			licence: 'Its test data; the training and validation data of the French land registers are under CC BY-SA 4.0',
		},
	},
	{
		// Boillet, Tarride and Kermorvant (2026), its Tables 1 and 3
		id: 'metatr', name: 'METATR', url: 'https://arxiv.org/abs/2605.26712', tasks: ['Recognition'], material: ['Handwritten', 'Printed'],
		languages: ['Arabic', 'Bengali', 'Bulgarian', 'Catalan', 'Chinese', 'Czech', 'Dutch', 'English', 'Finnish', 'French', 'German', 'Greek', 'Hebrew', 'Hindi', 'Italian', 'Japanese', 'Khmer', 'Latin', 'Norwegian', 'Persian', 'Polish', 'Portuguese', 'Romanian', 'Sanskrit', 'Slovenian', 'Spanish', 'Swedish', 'Turkish', 'Vietnamese'],
		scripts: null, period: null, pages: null, test_pages: null, lines: null, images: 453, document_types: null,
		annotations: ['Page Transcriptions'], size_gb: null, licence: null, year: 2026, reference: 'BTK2026a', data_url: null,
		test_labels_public: null, scoring: null,
		holds: '453 images of full pages, double pages and paragraphs, chosen from the test sets of 17 datasets, among them READ-2016, IAM, RIMES, RASM and Churro, in 29 languages, printed and handwritten, from the 9th century to today, each with its transcription. Version 1.0 of a benchmark its authors mean to extend with new datasets and models',
		notes: {
			languages: 'The 29 languages of its Table 3; Spanish as it names it, without saying which languages of Spain it includes',
			scripts: 'The article does not name the scripts of its languages',
			images: 'Full pages, double pages and paragraphs; all are test images',
			data_url: 'Not yet published: the article says its data and evaluation code will be made public',
		},
	},
	{
		// Ouyang et al. (2025); its README on GitHub; its data on Hugging Face
		id: 'omnidocbench', name: 'OmniDocBench', url: 'https://github.com/opendatalab/OmniDocBench', tasks: ['Document Parsing'], material: ['Printed', 'Handwritten'],
		languages: ['English', 'Simplified Chinese'], scripts: ['Latin', 'Simplified Chinese'], period: null, pages: 1651, test_pages: 1651, lines: null, images: 1651, document_types: 10,
		annotations: ['Layout', 'Text', 'Formulas', 'Tables', 'Reading Order', 'Attributes'], size_gb: 1.55, licence: 'Research Use Only', year: 2025, reference: 'OQZZZ...2025a', data_url: 'https://huggingface.co/datasets/opendatalab/OmniDocBench',
		test_labels_public: true, scoring: 'Local',
		holds: '1,651 PDF pages of 10 document types, among them academic papers, slides, books and textbooks, exam papers, handwritten notes, magazines, research and financial reports, and newspapers, in single-column, double-column, three-column and mixed layouts, with 28 block-level and 4 span-level elements located on the page, their text, formulas in LaTeX, tables in LaTeX and HTML, the reading order, and 5 page, 3 text and 6 table attributes',
		notes: {
			material: 'Among its document types, handwritten notes',
			languages: 'And pages mixing English and Chinese',
			document_types: '10 document types, in 5 layout types',
			licence: 'The data are for research only and not for commercial use; the evaluation code is under Apache 2.0',
		},
	},
	{
		// Li et al. (2026); its leaderboard and data
		id: 'puredocbench', name: 'PureDocBench', url: 'https://github.com/zhihengli-casia/puredocbench', tasks: ['Document Parsing'], material: ['Born-Digital'],
		languages: ['Chinese', 'English'], scripts: null, period: null, pages: 1475, test_pages: 1475, lines: null, images: 4425, document_types: 10,
		annotations: ['Text', 'Formulas', 'Tables', 'Reading Order'], size_gb: 37.6, licence: 'CC BY 4.0', year: 2026, reference: 'LMCZS...2026a', data_url: 'https://huggingface.co/datasets/zhihengli-casia/puredocbench',
		test_labels_public: true, scoring: 'Local',
		holds: '1,475 pages in 10 domains and 66 subcategories (academic, education, legal and government, business, finance, medical, publishing, technical, logistics and certificates), each made from an HTML and CSS source and given in three matched images: Clean, the page as rendered; Digital, the page degraded by computer; Real, the page printed and captured, or shared, in real conditions. Text, formulas, tables and reading order are taken from each page\'s source, the same for its three images',
		notes: {
			material: 'Each page rendered from an HTML and CSS source, then degraded by computer, and printed and captured',
			languages: 'Mostly Chinese and English',
			scripts: 'The article does not say whether its Chinese is in Simplified or Traditional characters',
			images: 'Each page in three matched images: Clean, Digital and Real',
			document_types: '10 domains in 66 subcategories',
			size_gb: 'In 10 parts on Hugging Face',
		},
	},
	{
		// allow-any-unicode-next-line
		// Sánchez et al. (2016); the Zenodo record 1164045, its test set counted on 10 December 2026
		id: 'read2016', name: 'READ 2016', url: 'https://zenodo.org/records/1164045', tasks: ['Recognition'], material: ['Handwritten'],
		languages: ['German'], scripts: null, period: '1470\u20131805', pages: 450, test_pages: 50, lines: 10550, images: 450, document_types: null,
		annotations: ['Baselines', 'Line Outlines', 'Line Transcriptions'], size_gb: 0.55, licence: 'CC BY 4.0', year: 2016, reference: 'SRTV2016a', data_url: 'https://zenodo.org/records/1164045',
		test_labels_public: true, scoring: 'Local',
		holds: '450 pages of the Ratsprotokolle, the minutes of the council meetings held from 1470 to 1805, in Early Modern German, by several hands: 350 for training, 50 for validation and 50 for testing, 10,550 lines, each with its baseline, its outline and a diplomatic transcription, in PAGE files',
		notes: {
			languages: 'Early Modern German',
			scripts: 'The competition report does not name the script',
			test_pages: 'As the competition report counts them; the test set on Zenodo has 51 pages, each with its transcriptions',
			lines: '1,140 of them on the test pages',
			size_gb: 'Training and validation 493 MB, test 59 MB, on Zenodo',
		},
	},
];

/** The leaderboards, by benchmark and task. */
export const ATR_LEADERBOARDS: readonly IAtrLeaderboard[] = [
	{
		id: 'biblia-article', benchmark: 'biblia', task: 'Recognition', track: 'The models of the article, by script type', url: 'https://doi.org/10.1145/3476887.3476896', host: 'Article',
		metrics: ['accuracy', 'wer'], ranked_by: 'accuracy', status: 'Published Table', reference: 'SBJLK...2021a',
		note: 'Table 4 of St\u00f6kl Ben Ezra et al. (2021): the accuracy of the general model BiblIA and of a model for each script type on the test pages of each script type and on all; Table 6: the word error rate of BiblIA on all, by length of word',
	},
	{
		id: 'cbad2019-competition', benchmark: 'cbad2019', task: 'Line Detection', track: 'The competition, 2019', url: 'https://doi.org/10.1109/ICDAR.2019.00240', host: 'Article',
		metrics: ['baseline_p', 'baseline_r', 'baseline_f'], ranked_by: 'baseline_f', status: 'Published Table', reference: 'DKSG2019a',
		note: 'The entries of the competition; ScriptNet, the competition\'s site, no longer answers',
	},
	{
		id: 'cbad2019-review', benchmark: 'cbad2019', task: 'Line Detection', track: 'The competition and later studies', url: 'https://doi.org/10.1007/s10032-025-00526-w', host: 'Article',
		metrics: ['baseline_p', 'baseline_r', 'baseline_f'], ranked_by: 'baseline_f', status: 'Published Table', reference: 'RL2025a',
		note: 'Table 11 of Rabaev and Litvak (2025): the entries of the competition, and later studies scored in the same way',
	},
	{
		id: 'cmmhwr26-task1', benchmark: 'cmmhwr26', task: 'Recognition', track: 'Task 1: Multilingual Recognition', url: 'https://cmmhwr26.inria.fr/results/', host: 'Competition Site',
		metrics: ['cer', 'wer'], ranked_by: 'cer', status: 'Closed', reference: 'CK2026a',
		note: 'Each team\'s best entry, its CER and WER averaged over French, Latin and Spanish; the organisers\' baseline is CATMuS Medieval 1.6 run by Kraken',
	},
	{
		id: 'cmmhwr26-task2', benchmark: 'cmmhwr26', task: 'Recognition', track: 'Task 2: Intra-Language Family Generalization (Occitan)', url: 'https://cmmhwr26.inria.fr/results/', host: 'Competition Site',
		metrics: ['cer', 'wer'], ranked_by: 'cer', status: 'Closed', reference: 'CK2026a', note: 'Each team\'s best entry',
	},
	{
		id: 'cmmhwr26-task3', benchmark: 'cmmhwr26', task: 'Recognition', track: 'Task 3: Cross-Language Family Generalization (Czech)', url: 'https://cmmhwr26.inria.fr/results/', host: 'Competition Site',
		metrics: ['cer', 'wer'], ranked_by: 'cer', status: 'Closed', reference: 'CK2026a', note: 'Each team\'s best entry',
	},
	{
		id: 'maptext2025-task1', benchmark: 'maptext2025', task: 'Map Text', track: 'Task 1: Word Detection', url: 'https://rrc.cvc.uab.es/?ch=32&com=evaluation&task=1', host: 'Robust Reading Competition',
		metrics: ['harmonic_mean', 'word_p', 'word_r', 'tightness'], ranked_by: 'harmonic_mean', status: 'Live', reference: 'LTLJC...2025a',
		note: 'On each of its three datasets: the Rumsey maps, the French land registers and the maps of Taiwan; open to entries after the competition. Tightness is left out on the French land registers',
	},
	{
		id: 'maptext2025-task2', benchmark: 'maptext2025', task: 'Map Text', track: 'Task 2: Phrase Detection (Word Grouping)', url: 'https://rrc.cvc.uab.es/?ch=32&com=evaluation&task=2', host: 'Robust Reading Competition',
		metrics: ['harmonic_mean', 'word_p', 'word_r', 'tightness', 'link_p', 'link_r'], ranked_by: 'harmonic_mean', status: 'Live', reference: 'LTLJC...2025a',
		note: 'On each of its three datasets; open to entries after the competition',
	},
	{
		id: 'maptext2025-task3', benchmark: 'maptext2025', task: 'Map Text', track: 'Task 3: Word Detection and Recognition', url: 'https://rrc.cvc.uab.es/?ch=32&com=evaluation&task=3', host: 'Robust Reading Competition',
		metrics: ['harmonic_mean', 'word_p', 'word_r', 'tightness', 'character_accuracy'], ranked_by: 'harmonic_mean', status: 'Live', reference: 'LTLJC...2025a',
		note: 'On each of its three datasets; open to entries after the competition',
	},
	{
		id: 'maptext2025-task4', benchmark: 'maptext2025', task: 'Map Text', track: 'Task 4: Phrase Detection and Recognition', url: 'https://rrc.cvc.uab.es/?ch=32&com=evaluation&task=4', host: 'Robust Reading Competition',
		metrics: ['harmonic_mean', 'word_p', 'word_r', 'tightness', 'character_accuracy', 'link_p', 'link_r'], ranked_by: 'harmonic_mean', status: 'Live', reference: 'LTLJC...2025a',
		note: 'On each of its three datasets; open to entries after the competition',
	},
	{
		id: 'metatr-v1', benchmark: 'metatr', task: 'Recognition', track: 'Version 1.0, by dataset and by language', url: 'https://doi.org/10.1007/978-3-032-36039-7_2', host: 'Article',
		metrics: ['cer'], ranked_by: 'cer', status: 'Published Table', reference: 'BTK2026a',
		note: 'Tables 2 and 3: the CER of each system on each dataset and each language, the texts lowercased and their line breaks made spaces, and the rank of each system',
	},
	{
		id: 'omnidocbench-end-to-end', benchmark: 'omnidocbench', task: 'Document Parsing', track: 'End to End', url: 'https://github.com/opendatalab/OmniDocBench#end-to-end-evaluation', host: 'GitHub',
		metrics: ['overall', 'text_edit', 'formula_cdm', 'table_teds', 'reading_order_edit'], ranked_by: 'overall', status: 'Live', reference: 'OQZZZ...2025a',
		note: 'Its README adds the results of new models',
	},
	{
		id: 'omnidocbench-text', benchmark: 'omnidocbench', task: 'Document Parsing', track: 'Text Recognition', url: 'https://github.com/opendatalab/OmniDocBench#text-ocr-evaluation', host: 'GitHub',
		metrics: ['text_edit'], ranked_by: 'text_edit', status: 'Live', reference: 'OQZZZ...2025a', note: 'By language, text background and rotation',
	},
	{
		id: 'omnidocbench-tables', benchmark: 'omnidocbench', task: 'Document Parsing', track: 'Table Recognition', url: 'https://github.com/opendatalab/OmniDocBench#table-recognition-evaluation', host: 'GitHub',
		metrics: ['table_teds'], ranked_by: 'table_teds', status: 'Live', reference: 'OQZZZ...2025a', note: 'By language, kind of table frame and special case',
	},
	{
		id: 'omnidocbench-formulas', benchmark: 'omnidocbench', task: 'Document Parsing', track: 'Formula Recognition', url: 'https://github.com/opendatalab/OmniDocBench#formula-recognition-evaluation', host: 'GitHub',
		metrics: ['formula_cdm'], ranked_by: 'formula_cdm', status: 'Live', reference: 'OQZZZ...2025a', note: null,
	},
	{
		id: 'omnidocbench-layout', benchmark: 'omnidocbench', task: 'Document Parsing', track: 'Layout Detection', url: 'https://github.com/opendatalab/OmniDocBench#layout-detection', host: 'GitHub',
		metrics: ['map'], ranked_by: 'map', status: 'Live', reference: 'OQZZZ...2025a', note: 'By document type, and their average',
	},
	{
		id: 'puredocbench', benchmark: 'puredocbench', task: 'Document Parsing', track: 'Clean, Digital and Real', url: 'https://zhihengli-casia.github.io/PureDocBench/leaderboard.html', host: 'Project Site',
		metrics: ['avg3', 'overall', 'text_edit', 'formula_cdm', 'table_teds', 'reading_order_edit'], ranked_by: 'avg3', status: 'Live', reference: 'LMCZS...2026a',
		note: 'The Overall score on each kind of image, and its parts; 58 models with complete results, and results sent by others, on 10 December 2026',
	},
	{
		id: 'read2016-competition', benchmark: 'read2016', task: 'Recognition', track: 'The competition, 2016', url: 'https://doi.org/10.1109/ICFHR.2016.0120', host: 'Article',
		metrics: ['wer_cer', 'wer', 'cer'], ranked_by: 'wer_cer', status: 'Published Table', reference: 'SRTV2016a',
		note: 'Two tracks: one with the competition\'s training data only, which every team entered, and one with any training data',
	},
];

/** The metrics, by task. */
export const ATR_METRICS: readonly IAtrMetric[] = [
	{ id: 'baseline_p', name: 'Baseline Precision', abbreviation: 'P', description: 'The share of the baselines found that lie on baselines of the authoritative transcription, within a tolerance that depends on the spacing of its lines; like the precision of a search', better: 'Higher', well_known: false, reference: 'GLDKF2018a' },
	{ id: 'baseline_r', name: 'Baseline Recall', abbreviation: 'R', description: 'The share of the baselines of the authoritative transcription that baselines found cover, within the same tolerance; like the recall of a search', better: 'Higher', well_known: false, reference: 'GLDKF2018a' },
	{ id: 'baseline_f', name: 'Baseline F-Value', abbreviation: 'F', description: 'The harmonic mean of the baseline precision and recall', better: 'Higher', well_known: false, reference: 'GLDKF2018a' },
	{ id: 'cer', name: 'Character Error Rate', abbreviation: 'CER', description: 'The characters to insert, delete or replace to turn the text read into the authoritative transcription, divided by the number of its characters', better: 'Lower', well_known: true, reference: null },
	{ id: 'wer', name: 'Word Error Rate', abbreviation: 'WER', description: 'The character error rate counted in words', better: 'Lower', well_known: true, reference: null },
	{ id: 'accuracy', name: 'Accuracy', abbreviation: 'Accuracy', description: 'One minus the character error rate, in percent, as Kraken gives it on the test lines', better: 'Higher', well_known: false, reference: 'SBJLK...2021a' },
	{ id: 'wer_cer', name: 'Mean of WER and CER', abbreviation: 'WER+CER', description: 'The word and character error rates weighed equally, half each', better: 'Lower', well_known: false, reference: 'SRTV2016a' },
	{ id: 'word_p', name: 'Word Detection Precision', abbreviation: 'P', description: 'The share of the words found that match a word of the authoritative transcription, their polygons overlapping by more than half of their union', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'word_r', name: 'Word Detection Recall', abbreviation: 'R', description: 'The share of the words of the authoritative transcription matched by a word found', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'tightness', name: 'Tightness', abbreviation: 'T', description: 'The mean overlap (intersection over union) of the polygons of the words matched', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'character_accuracy', name: 'Character Accuracy', abbreviation: 'C', description: 'The mean of one minus the normalised edit distance between the text of each word matched and that of the authoritative transcription', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'link_p', name: 'Link Precision', abbreviation: 'PL', description: 'The share of the links between words found, words next to each other in a phrase, that the authoritative transcription has too', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'link_r', name: 'Link Recall', abbreviation: 'RL', description: 'The share of the links between words of the authoritative transcription that are found', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'harmonic_mean', name: 'Harmonic Mean', abbreviation: 'H', description: 'The harmonic mean of the measures of a task of MapText: precision, recall and tightness, with character accuracy for recognition and link precision and recall for phrases', better: 'Higher', well_known: false, reference: 'LTLJC...2025a' },
	{ id: 'overall', name: 'Overall', abbreviation: 'Overall', description: 'The mean of the text score (100 times one minus the normalised edit distance of the text), the formula score (CDM) and the table score (TEDS)', better: 'Higher', well_known: false, reference: 'OQZZZ...2025a' },
	{ id: 'avg3', name: 'Mean Overall', abbreviation: 'Avg3', description: 'The mean of the Overall scores on the Clean, Digital and Real images of PureDocBench', better: 'Higher', well_known: false, reference: 'LMCZS...2026a' },
	{ id: 'text_edit', name: 'Text Edit Distance', abbreviation: 'Text Edit', description: 'The normalised edit distance between the text read and that of the authoritative transcription, from 0 (the same) to 1', better: 'Lower', well_known: false, reference: 'OQZZZ...2025a' },
	{ id: 'formula_cdm', name: 'Character Detection Matching', abbreviation: 'CDM', description: 'The score of formulas: the formula read and the authoritative one each rendered as an image, and their characters matched on the images', better: 'Higher', well_known: false, reference: 'OQZZZ...2025a' },
	{ id: 'table_teds', name: 'Tree-Edit-Distance-Based Similarity', abbreviation: 'TEDS', description: 'The score of tables: the similarity of the table read and the authoritative one, both as trees of HTML, by the edits that turn one into the other', better: 'Higher', well_known: false, reference: 'OQZZZ...2025a' },
	{ id: 'reading_order_edit', name: 'Reading Order Edit Distance', abbreviation: 'Read Order Edit', description: 'The normalised edit distance between the order of the blocks read and that of the authoritative transcription', better: 'Lower', well_known: false, reference: 'OQZZZ...2025a' },
	{ id: 'map', name: 'Mean Average Precision', abbreviation: 'mAP', description: 'The precision of the boxes found, averaged over recall levels and kinds of block, as COCO computes it', better: 'Higher', well_known: true, reference: 'OQZZZ...2025a' },
];
