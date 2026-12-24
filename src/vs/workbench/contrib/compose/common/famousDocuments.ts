/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Famous documents to transcribe, and what the models Seshat.jl ports read on them: the rows of the tables
// famous_documents and document_readings of PollisATR.duckdb, which Pollis writes again each time it opens the database
// (askPollisMain.ts) and the Famous Documents page (famousDocumentsPage.ts) reads. Every value comes from the holder's
// page, the work or the page its comment names, read on 10 and 11 December 2026; a value no source gives is null, shown as a dash.

/** The command that gives the tables of famous documents and their readings of PollisATR (`IAskPollisService.famousDocuments`). */
export const FAMOUS_DOCUMENTS_COMMAND_ID = '_pollis.atr.famousDocuments';

/**
 * The pages of the famous documents, archived as a Julia artifact on the release documents-5 of Seshat.jl's repository: a
 * folder for each document, by the name of its folder in data/examples (`example_inputs.page`), and NOTICE.md, where each
 * page was published and its licence. Pollis unpacks it once in ~/.pollis/famousDocuments, outside the Julia
 * depot, from which Pkg deletes any artifact no package names; the pages of a document it does not hold are downloaded
 * from where they were published.
 */
export const FAMOUS_DOCUMENT_PAGES: {
	/** Its git-tree-sha1: the name of its folder in ~/.pollis/famousDocuments. */
	readonly treeSha1: string;
	readonly url: string;
	/** The SHA-256 checksum of its archive. */
	readonly sha256: string;
	/** The documents whose pages it holds, by their ids. */
	readonly documents: readonly string[];
} = {
	treeSha1: '10fc7ec76f8f738061f63ee81fb8426ec44bb833',
	url: 'https://github.com/Trumpingtons/Seshat.jl/releases/download/documents-5/famous-documents.tar.gz',
	sha256: '7262411153e3d26bf79969b13053b067e50f666479cee7e01ccd55f5b432e939',
	documents: [
		'guodian', 'rosetta', 'isaiah', 'gandhara', 'bakhshali', 'sinaiticus', 'birmingham', 'sanaa', 'diamondSutra', 'domesday', 'genji', 'magnaCarta', 'dante', 'decameron', 'berry', 'gulistan', 'gutenberg', 'rubaiyat', 'arundel', 'khamriyya', 'palladio', 'handD', 'firstFolio',
	],
};

/** The documents whose small image is their library's own (`thumbnail`), as the licence of their images lets no one else publish them. */
export const SMALL_IMAGE_ELSEWHERE: readonly string[] = ['petrarch'];

/** A row of PollisATR.famous_documents: a famous document, where it is and how it is written. */
export interface IFamousDocument {
	readonly id: string;
	readonly name: string;
	/** Its page at its holder, or a page about it. */
	readonly url: string;
	/** When the document itself was written or printed. */
	readonly date: string;
	/** The year it is sorted by, negative before the common era: the year of its date, or about the middle of its period. */
	readonly year: number;
	/**
	 * When the work it holds was written, for a document later than its work, as a copy, a translation or a printing of it; for
	 * a document of several works, the work of the page shown. Null when it is the document's own date or is not known.
	 */
	readonly work_date: string | null;
	/** The year `work_date` is sorted by, as `year`. */
	readonly work_year: number | null;
	readonly held_by: string | null;
	readonly shelfmark: string | null;
	/** What it is written on: Stone, Parchment, Paper, Bamboo, Birch Bark. */
	readonly material: string | null;
	/** Carved, Handwritten or Printed. */
	readonly writing: readonly string[];
	/** Its scripts, by the names of the List of Scripts of Text Recognition Models by Script Type where it has them. */
	readonly scripts: readonly string[];
	readonly languages: readonly string[];
	/** Where its images can be seen or downloaded. */
	readonly images_url: string | null;
	readonly images_licence: string | null;
	/** Where the whole document can be perused, page after page, at its holder or in a complete facsimile; null when none was found. */
	readonly complete_url: string | null;
	/** Where an authoritative transcription of it is: an edition, or a site. */
	readonly transcription: string | null;
	readonly transcription_url: string | null;
	readonly about: string;
	/** What the page viewer says beside the page: which copy it is, where it is kept, what is shown of it, and in whose hand where that is known. */
	readonly caption: string;
	/**
	 * Its pages, in the order of the document, from FAMOUS_DOCUMENT_PAGES or, for a document it does not hold, from where each
	 * was published (url), each checked by its SHA-1 checksum. The page viewer shows them one after another, from the one of
	 * `shown_page`; Transcribe a Document links them into the folder of data/examples in the Pollis Cabinet its Step 1 names
	 * (`example_inputs.page`), where it writes its results.
	 * Null when it has none.
	 */
	readonly example_pages: readonly IExamplePage[] | null;
	/**
	 * The page of `example_pages` its small image shows and the page viewer opens on, counted from 0: the first, when absent, or
	 * a page better known than the one before it, as Palladio's woodcut of the Rotonda after the page that describes it.
	 */
	readonly shown_page?: number | null;
	/** The values the Transcribe a Document page opens with for it, by the ids of its inputs: its pages, source, licence, language... */
	readonly example_inputs: Readonly<Record<string, string>> | null;
	/**
	 * A small image of a page Seshat.jl read, at its source, by its address; null when none was read. The page shows Pollis's own,
	 * made from the document's page of `shown_page`, but for the documents of SMALL_IMAGE_ELSEWHERE, whose small image is this one.
	 */
	readonly thumbnail: string | null;
	/** A word on a value, by the name of its column. */
	readonly notes: Readonly<Record<string, string>>;
}

/** A row of PollisATR.document_readings: what a model Seshat.jl ports read on a part of a famous document, and how well. */
export interface IDocumentReading {
	readonly id: string;
	/** The id of its document. */
	readonly document: string;
	/** The part of the document read. */
	readonly part: string;
	/** The image read, and how it was prepared. */
	readonly image: string;
	/** The model that found the lines. */
	readonly segmentation: string;
	/** The models that read them, or null when no model Seshat.jl ports reads the script. */
	readonly recognition: string | null;
	readonly lines_found: number | null;
	/** The most readings of 8 letters or more that one of the recognition models gave. */
	readonly readings: number | null;
	/** The most letters those readings held. */
	readonly letters: number | null;
	/** The lowest and highest character error rates of the recognition models, in percent. */
	readonly cer_min: number | null;
	readonly cer_max: number | null;
	/** The seconds the model of `segmentation` took to find the lines, summed over the pages read. */
	readonly detection_seconds?: number | null;
	/** What each recognition model read on the lines found, in the order it read them; null when no model read them. */
	readonly models?: readonly IReadingModel[] | null;
	readonly note: string | null;
}

/** What one recognition model read on the lines of a reading, measured on one version of Seshat.jl. */
export interface IReadingModel {
	/** Its name, as `recognition` names it. */
	readonly model: string;
	/** Its readings of 8 letters or more (8 characters for Chinese and Japanese), and their letters. */
	readonly readings: number;
	readonly letters: number;
	/** Its character error rate, in percent; null without an authoritative transcription to measure it against. */
	readonly cer: number | null;
	/** The seconds it took to read the lines, after a first reading of a few lines that its compiling is not counted in. */
	readonly seconds: number;
}

/** The two tables, as the Famous Documents page reads them. */
export interface IFamousDocumentTables {
	readonly documents: readonly IFamousDocument[];
	readonly readings: readonly IDocumentReading[];
}

/** A page image of a famous document: the name it is saved under, where it is downloaded from, and its SHA-1 checksum. */
export interface IExamplePage {
	readonly file: string;
	readonly url: string;
	readonly sha1: string;
}

/** The columns of each table, in their order, with their SQL types. */
export const FAMOUS_DOCUMENT_COLUMNS = {
	famous_documents: {
		id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', url: 'VARCHAR', date: 'VARCHAR', year: 'INTEGER', work_date: 'VARCHAR', work_year: 'INTEGER', held_by: 'VARCHAR', shelfmark: 'VARCHAR', material: 'VARCHAR', writing: 'VARCHAR[]',
		scripts: 'VARCHAR[]', languages: 'VARCHAR[]', images_url: 'VARCHAR', images_licence: 'VARCHAR', complete_url: 'VARCHAR', transcription: 'VARCHAR', transcription_url: 'VARCHAR', about: 'VARCHAR',
		example_pages: 'JSON', shown_page: 'INTEGER', caption: 'VARCHAR', example_inputs: 'JSON', thumbnail: 'VARCHAR', notes: 'JSON',
	},
	document_readings: {
		id: 'VARCHAR PRIMARY KEY', document: 'VARCHAR', part: 'VARCHAR', image: 'VARCHAR', segmentation: 'VARCHAR', recognition: 'VARCHAR', lines_found: 'INTEGER',
		readings: 'INTEGER', letters: 'INTEGER', cer_min: 'DOUBLE', cer_max: 'DOUBLE', detection_seconds: 'DOUBLE', models: 'JSON', note: 'VARCHAR',
	},
} as const;

/** What each table holds, as its comment in the database says. */
export const FAMOUS_DOCUMENT_COMMENTS = {
	famous_documents: 'Famous documents to transcribe, one row each, written by Pollis from its sources each time it opens PollisATR: its name and page, the date of the document and a year to sort by (negative before the common era), the date of the work it holds, where the work is older, and a year to sort by, its holder and shelfmark, what it is written on, whether it is carved, handwritten or printed, its scripts and languages, where its images are and their licence, where an authoritative transcription of it is, what it is, the page images Transcribe a Document downloads, each with the name it is saved under, its address and its SHA-1 checksum (JSON), which of them its small image shows and the page viewer opens on (counted from 0; null for the first), what the page viewer says beside the page, the values the Transcribe a Document page opens with for it (JSON, by the ids of its inputs), the address of a small image of a page Seshat.jl read, and notes on these values (JSON, by column).',
	document_readings: 'What the models Seshat.jl ports read on the famous documents, one row for each image and model of line detection: its document (famous_documents.id), the part read, the image, the models that found and read the lines, the lines found, the most readings of 8 letters or more and the most letters in them that one recognition model gave, the lowest and highest character error rates of the recognition models (percent), the seconds the line detection took, what each recognition model read (JSON: its name, readings, letters, character error rate and the seconds it took to read the lines), and a note.',
} as const;

/** The documents, by their age. */
export const FAMOUS_DOCUMENTS: readonly IFamousDocument[] = [
	{
		// Wikipedia's page on the Guodian Chu Slips, which cites their edition by the Jingmen City Museum (1998); the photograph of
		// Wikimedia Commons the readings used; the text of the slips on Chinese Wikisource
		id: 'guodian', name: 'Guodian Laozi', url: 'https://en.wikipedia.org/wiki/Guodian_Chu_Slips', date: 'c. 300 BCE', year: -300, work_date: '5th\u20134th century BCE', work_year: -400, held_by: null, shelfmark: null,
		material: 'Bamboo', writing: ['Handwritten'], scripts: ['Chu Script'], languages: ['Chinese'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Guodian-laozi.kopi.png', images_licence: 'Public domain', complete_url: null,
		transcription: 'Jingmen City Museum (1998), with photographs of the slips; the text of the slips, in modern characters, on Chinese Wikisource',
		transcription_url: 'https://zh.wikisource.org/wiki/%E9%83%AD%E5%BA%97%E6%A5%9A%E5%A2%93%E7%AB%B9%E7%B0%A1',
		about: 'The oldest known text of the Laozi, in three bundles of bamboo slips from tomb 1 at Guodian, excavated in 1993; its order and wording differ from the received text',
		caption: 'The oldest known text of the Laozi. Bamboo slips from tomb 1 at Guodian, excavated in 1993. A few of the slips are shown, written by hand in the script of the state of Chu.',
		example_pages: [{ file: 'Guodian_Laozi.png', url: 'https://upload.wikimedia.org/wikipedia/commons/c/ca/Guodian-laozi.kopi.png', sha1: '2539a040dfb89dcaddc4c339e6e853cf1fae37f9' }],
		example_inputs: {
			page: 'guodian_laozi', imageSource: 'The Guodian Laozi: bamboo slips from tomb 1 at Guodian, photograph published by the Harvard Gazette (2001)',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Guodian-laozi.kopi.png', licence: 'pdm', language: 'und', script: 'other',
			direction: 'ttb', period: 'c. 300 BCE', material: 'other', benchmark: 'no',
			// The columns found by PP-OCRv6_medium_det and read by NDLkotenOCR-Lite, the readings of the lowest error rate as the slips stand
			segmenter: 'paddle', recogniser: 'ndlkoten',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/Guodian-laozi.kopi.png/250px-Guodian-laozi.kopi.png',
		notes: {
			date: 'The tomb was closed before 278 BCE, when Qin took the region from Chu',
			work_date: 'The sayings of the slips, of a kind probably put into writing from the second half of the 5th century BCE; the Laozi as a whole took shape later, about the middle of the 3rd',
			held_by: 'Wikipedia gives the Hubei Provincial Museum',
			scripts: 'The script of the state of Chu in the Warring States period, before the Chinese script was unified; not in the List of Scripts of Text Recognition Models by Script Type',
			images_url: 'A photograph of a few slips, 500 by 826 pixels, first published by the Harvard Gazette in 2001',
			transcription: 'The text of the slips of the three bundles, written in the characters of today; the Chinese Text Project (ctext.org) shows it beside the received text',
		},
	},
	{
		// The British Museum's page; the Greek text of Greek Wikisource; the photograph of Wikimedia Commons the readings used
		id: 'rosetta', name: 'Rosetta Stone', url: 'https://www.britishmuseum.org/collection/object/Y_EA24', date: '196 BCE', year: -196, work_date: null, work_year: null, held_by: 'British Museum, London', shelfmark: 'EA 24',
		material: 'Stone', writing: ['Carved'], scripts: ['Egyptian Hieroglyphs', 'Egyptian Demotic', 'Greek'], languages: ['Egyptian', 'Ancient Greek'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Greek_Script_from_Rosetta_Stone_(36536697465).jpg', images_licence: 'CC0', complete_url: 'https://www.britishmuseum.org/collection/object/Y_EA24',
		transcription: 'The Greek text, on Greek Wikisource', transcription_url: 'https://el.wikisource.org/wiki/%CE%A3%CF%84%CE%AE%CE%BB%CE%B7_%CF%84%CE%B7%CF%82_%CE%A1%CE%BF%CE%B6%CE%AD%CF%84%CF%84%CE%B1%CF%82',
		about: 'A decree of the priests of Egypt in honour of Ptolemy V, carved three times: in hieroglyphs (14 lines remain), in Demotic (32 lines) and in Greek (54 lines)',
		caption: 'The Rosetta Stone. British Museum, London, EA 24. The middle of the first lines of its Greek text is shown, the last of the three versions of the decree, after the hieroglyphs and the Demotic.',
		example_pages: [{ file: 'Rosetta_Stone_Greek_1.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Greek_Script_from_Rosetta_Stone_%2836536697465%29.jpg', sha1: '47758846b603be24a397bf4f5d257b708c02a669' }],
		example_inputs: {
			page: 'rosetta_stone', imageSource: 'London, British Museum, EA 24, the Rosetta Stone: the middle of the first lines of its Greek text, photographed by Gary Todd',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Greek_Script_from_Rosetta_Stone_(36536697465).jpg', licence: 'cc0', language: 'grc', script: 'greek',
			direction: 'ltr', period: '196 BCE', material: 'stone', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by Tesseract's model of Ancient Greek, the lowest error rate of the models that read more than one passage
			segmenter: 'paddle', recogniser: 'tesseract', tesseractLanguage: 'grc',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Greek_Script_from_Rosetta_Stone_%2836536697465%29.jpg/250px-Greek_Script_from_Rosetta_Stone_%2836536697465%29.jpg',
		notes: { images_url: 'A photograph of the first lines of the Greek, one of many of the stone on Wikimedia Commons' },
	},
	{
		// The Israel Museum's Digital Dead Sea Scrolls; the photograph of column 44 on Wikimedia Commons the readings used; the
		// transcription of the scrolls by Abegg, Bowley and Cook in the dss module of the ETCBC
		id: 'isaiah', name: 'Great Isaiah Scroll', url: 'http://dss.collections.imj.org.il/isaiah', date: '2nd century BCE', year: -150, work_date: 'From the 8th century BCE', work_year: -700, held_by: 'Israel Museum, Jerusalem', shelfmark: '1QIsa\u1d43',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hebrew'], languages: ['Hebrew'],
		images_url: 'http://dss.collections.imj.org.il/isaiah', images_licence: null, complete_url: 'http://dss.collections.imj.org.il/isaiah',
		transcription: 'Abegg, Bowley and Cook, the Dead Sea Scrolls in the dss module of the ETCBC, column by column (CC BY-NC 4.0)', transcription_url: 'https://github.com/ETCBC/dss',
		about: 'The book of Isaiah, whole, in 54 columns, the best preserved of the scrolls found at Qumran in 1947',
		caption: 'The book of Isaiah, whole, on one of the scrolls found at Qumran in 1947. Israel Museum, Jerusalem, 1QIsa\u1d43. Column 44 is shown, with Isaiah 53, in Hebrew.',
		example_pages: [{ file: 'Great_Isaiah_Scroll_column_44.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Great_Isaiah_Scroll_Ch53.jpg', sha1: '3d0a9819060e2dfc2831e6a3b3d1ec7cd467380a' }],
		example_inputs: {
			page: 'great_isaiah_scroll', imageSource: 'Jerusalem, Israel Museum, 1QIsa\u1d43, the Great Isaiah Scroll: column 44, with Isaiah 53, photographed by Ardon Bar-Hama',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Great_Isaiah_Scroll_Ch53.jpg', licence: 'pdm', language: 'he', script: 'hebrew',
			direction: 'rtl', period: '2nd century BCE', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by Tesseract's Hebrew model, the readings of the lowest error rate
			segmenter: 'default', recogniser: 'tesseract', tesseractLanguage: 'heb',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Great_Isaiah_Scroll_Ch53.jpg/250px-Great_Isaiah_Scroll_Ch53.jpg',
		notes: {
			work_date: 'The prophet Isaiah lived in the 8th century BCE; much of the book was composed during the Babylonian captivity and later',
			held_by: 'In the Shrine of the Book',
			images_url: 'The whole scroll, photographed by Ardon Bar-Hama; the column read, from these photographs, is on Wikimedia Commons, in the public domain',
		},
	},
	{
		// The British Library's Kharosthi fragments, as the University of Washington describes them; the British Library's
		// photograph of a fragment on Wikimedia Commons the readings used
		id: 'gandhara', name: 'Gandharan Buddhist Scrolls', url: 'https://asian.washington.edu/british-library-kharosthi-fragments', date: '1st century CE', year: 50, work_date: null, work_year: null, held_by: 'British Library, London', shelfmark: 'Or. 14915',
		material: 'Birch Bark', writing: ['Handwritten'], scripts: ['Kharosthi'], languages: ['Gandhari'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Fragmentary_Buddhist_text_-_Gandhara_birchbark_scrolls_(1st_C),_part_31_-_BL_Or._14915.jpg', images_licence: 'CC0', complete_url: null,
		transcription: 'Salomon (1999), and the series Gandharan Buddhist Texts', transcription_url: 'https://gandhari.org',
		about: 'Twenty-nine fragments of birch-bark scrolls, acquired by the British Library in 1994, probably the oldest Buddhist manuscripts known',
		caption: 'One of twenty-nine fragments of birch-bark scrolls, probably the oldest Buddhist manuscripts known. British Library, London, Or. 14915. It is written by hand in Kharosthi.',
		example_pages: [{ file: 'Gandhara_Or_14915_part_31.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/5/50/Fragmentary_Buddhist_text_-_Gandhara_birchbark_scrolls_%281st_C%29%2C_part_31_-_BL_Or._14915.jpg', sha1: '6703ce3bdb6fecc9a85724f84fefda8e61bc4f5a' }], example_inputs: null,
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Fragmentary_Buddhist_text_-_Gandhara_birchbark_scrolls_%281st_C%29%2C_part_31_-_BL_Or._14915.jpg/250px-Fragmentary_Buddhist_text_-_Gandhara_birchbark_scrolls_%281st_C%29%2C_part_31_-_BL_Or._14915.jpg',
		notes: {
			images_url: 'A fragment photographed by the British Library, on Wikimedia Commons; the Early Buddhist Manuscripts Project of the British Library and the University of Washington photographed them all, copyright reserved',
			scripts: 'Not in the List of Scripts of Text Recognition Models by Script Type',
			transcription_url: 'The dictionary and catalogue of Gandhari texts of Baums and Glass',
		},
	},
	{
		// The Bodleian's announcement of 2017; Plofker et al. (2017); the photograph of a leaf on Wikimedia Commons the readings used
		id: 'bakhshali', name: 'Bakhshali Manuscript', url: 'https://www.glam.ox.ac.uk/node/218481', date: '3rd\u201310th century', year: 300, work_date: null, work_year: null, held_by: 'Bodleian Library, Oxford', shelfmark: 'MS. Sansk. d. 14',
		material: 'Birch Bark', writing: ['Handwritten'], scripts: ['Sharada'], languages: ['Sanskrit'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Bakhshali_manuscript.jpg', images_licence: 'Public domain', complete_url: null,
		transcription: 'Kaye (1927\u20131933), with photographs of all its leaves; Hayashi (1995)', transcription_url: null,
		about: 'Seventy birch-bark leaves of a work of arithmetic, in which a dot stands for zero',
		caption: 'A leaf of a work of arithmetic on birch bark, in which a dot stands for zero. Bodleian Library, Oxford, MS. Sansk. d. 14. It is written by hand in Sharada.',
		example_pages: [{ file: 'Bakhshali_Manuscript.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/6/63/Bakhshali_manuscript.jpg', sha1: 'a51e3a3becf7373b62262adc88e37642a16283a4' }], example_inputs: null,
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Bakhshali_manuscript.jpg/250px-Bakhshali_manuscript.jpg',
		notes: {
			date: 'The radiocarbon dates of its leaves fall in at least three periods, from the 3rd to the 10th century; Plofker et al. (2017) take the latest to date the writing',
			scripts: 'Not in the List of Scripts of Text Recognition Models by Script Type',
			images_url: 'A photograph of a leaf, published by National Geographic, on Wikimedia Commons',
			transcription: 'Printed editions, with no text of them online',
		},
	},
	{
		// The British Library's page on the codex; the photograph of the end of John on Wikimedia Commons the readings used;
		// John 21 in Scrivener's Greek text (1894) on Greek Wikisource, which the readings were measured against
		id: 'sinaiticus', name: 'Codex Sinaiticus', url: 'https://www.bl.uk/collection-items/codex-sinaiticus', date: '4th century', year: 350, work_date: 'c. 90\u2013110 CE', work_year: 100, held_by: 'British Library; Leipzig University Library; St Catherine\'s Monastery; National Library of Russia', shelfmark: 'Add MS 43725',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Greek'], languages: ['Ancient Greek'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Ende_Johannesevangelium.jpg', images_licence: 'CC0', complete_url: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/man_10000055.0x000001',
		transcription: 'The Codex Sinaiticus Project (2009), line by line beside each page', transcription_url: null,
		about: 'One of the two oldest complete Bibles in Greek, written in majuscule in four columns to a page; its leaves, held in four places, were brought together online by the Codex Sinaiticus Project',
		caption: 'One of the two oldest complete Bibles in Greek. British Library, London, Add MS 43725; other leaves are in Leipzig, Saint Petersburg and St Catherine\'s Monastery, Sinai. The end of the Gospel of John is shown, in the hand of scribe A.',
		example_pages: [{ file: 'Codex_Sinaiticus_John_21.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Ende_Johannesevangelium.jpg', sha1: 'a0b16b8b768a9fe3904d559678234dd41e590f26' }],
		example_inputs: {
			page: 'codex_sinaiticus', imageSource: 'London, British Library, Add MS 43725, Codex Sinaiticus: the end of the Gospel of John, John 21, in the hand of scribe A',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Ende_Johannesevangelium.jpg', licence: 'cc0', language: 'grc', script: 'greek',
			direction: 'ltr', period: '4th century', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by PP-OCRv6 [Medium], the readings of the lowest error rate
			segmenter: 'default', recogniser: 'ppocr',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Ende_Johannesevangelium.jpg/250px-Ende_Johannesevangelium.jpg',
		notes: {
			work_date: 'The Gospel of John, whose last chapter is on the page shown; the Greek Old Testament was translated from the 3rd to the 1st century BCE',
			shelfmark: 'The British Library\'s part',
			images_url: 'A photograph of the page with the end of John, on Wikimedia Commons; the Codex Sinaiticus Project\'s site, codexsinaiticus.org, with every page, did not answer in December 2026',
			transcription: 'On the project\'s site, codexsinaiticus.org, which did not answer in December 2026',
		},
	},
	{
		// The University of Birmingham's pages on the manuscript; the Cadbury Research Library's photograph of folio 1 recto on
		// Wikimedia Commons the readings used; Fedeli (2015), whose thesis transcribes its leaves
		id: 'birmingham', name: 'Birmingham Qur\'an', url: 'https://www.birmingham.ac.uk/facilities/cadbury/birmingham-quran-mingana-collection/birmingham-quran/what-is', date: 'Mid-7th century CE', year: 650, work_date: '610\u2013632 CE', work_year: 621,
		held_by: 'Cadbury Research Library, University of Birmingham', shelfmark: 'Islamic Arabic 1572a',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hijazi'], languages: ['Arabic'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Birmingham_Quran_manuscript_folio_1_recto.jpg', images_licence: 'Public domain', complete_url: null,
		transcription: 'Fedeli (2015), a thesis of the University of Birmingham that transcribes its leaves', transcription_url: 'https://etheses.bham.ac.uk/id/eprint/5864/',
		about: 'Two leaves, four pages, with parts of Suras 18 to 20, among the oldest manuscripts of the Qur\'an',
		caption: 'Two leaves of one of the oldest manuscripts of the Qur\'an. Cadbury Research Library, University of Birmingham, Islamic Arabic 1572a. Folio 1 recto is shown, with part of Sura 18, in Hijazi script.',
		example_pages: [{ file: 'Birmingham_Quran_folio_1r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/d/d2/Birmingham_Quran_manuscript_folio_1_recto.jpg', sha1: 'cbac982e8d925478bc039dfea91bf2d9e65f0964' }],
		example_inputs: {
			page: 'birmingham_quran', imageSource: 'Birmingham, Cadbury Research Library, Islamic Arabic 1572a, the Birmingham Qur\'an: folio 1 recto, with part of Sura 18',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Birmingham_Quran_manuscript_folio_1_recto.jpg', licence: 'pdm', language: 'ar', script: 'arabic',
			direction: 'rtl', period: 'Mid-7th century CE', material: 'parchment', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by Tesseract's model of the Arabic script, the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'tesseract', tesseractLanguage: 'script/Arabic',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/Birmingham_Quran_manuscript_folio_1_recto.jpg/250px-Birmingham_Quran_manuscript_folio_1_recto.jpg',
		notes: {
			date: 'The date of the writing, from its script and the radiocarbon date together, as the University of Birmingham\'s catalogue gives it; the parchment alone is of 568\u2013645 CE, by radiocarbon at 95.4% probability (Oxford Radiocarbon Accelerator Unit, 2014)',
			work_date: 'The years of its revelation in Muslim tradition; the caliph Uthman had its text made standard about 650',
			images_url: 'Folio 1 recto, from the Cadbury Research Library\'s Flickr pages, on Wikimedia Commons; all four pages are there and in the Virtual Manuscript Room',
		},
	},
	{
		// Wikipedia's page on the Sanaa manuscript; Sadeghi and Goudarzi (2012), Der Islam 87; Hilali (2017); the photograph of
		// folio 2 recto on Wikimedia Commons the readings used
		id: 'sanaa', name: 'Sanaa Palimpsest', url: 'https://en.wikipedia.org/wiki/Sanaa_manuscript', date: '7th century', year: 650, work_date: '610\u2013632 CE', work_year: 621, held_by: 'House of Manuscripts, Sanaa', shelfmark: 'DAM 01-27.1',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hijazi'], languages: ['Arabic'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Codex_%E1%B9%A2an%CA%BF%C4%81%CA%BE_I,_Folio_2r.jpg', images_licence: 'Public domain', complete_url: null,
		transcription: 'Sadeghi and Goudarzi (2012); Hilali (2017)', transcription_url: null,
		about: 'A palimpsest: its lower text, washed off and written over, differs from the standard text in the order of the suras and in its wording; the upper text follows the standard text. The lower text shows under ultraviolet light',
		caption: 'A palimpsest of the Qur\'an, a text washed off and another written over it. House of Manuscripts, Sanaa, DAM 01-27.1. Folio 2 recto is shown under natural light, with its upper text; the lower one shows under ultraviolet light.',
		example_pages: [{ file: 'Sanaa_folio_2r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/1/14/Codex_%E1%B9%A2an%CA%BF%C4%81%CA%BE_I%2C_Folio_2r.jpg', sha1: 'ca8a1ccc6c5323421d07c5e89c1e5c6a3290123b' }],
		example_inputs: {
			page: 'sanaa_palimpsest', imageSource: 'Sanaa, House of Manuscripts, DAM 01-27.1, the Sanaa Palimpsest: folio 2 recto, its upper text, from the thesis of R. G. Hamdoun',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Codex_%E1%B9%A2an%CA%BF%C4%81%CA%BE_I,_Folio_2r.jpg', licence: 'pdm', language: 'ar', script: 'arabic',
			direction: 'rtl', period: '7th century', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by Tesseract's Arabic model: the most readings, at nearly the lowest error rate
			segmenter: 'default', recogniser: 'tesseract', tesseractLanguage: 'ara',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Codex_%E1%B9%A2an%CA%BF%C4%81%CA%BE_I%2C_Folio_2r.jpg/250px-Codex_%E1%B9%A2an%CA%BF%C4%81%CA%BE_I%2C_Folio_2r.jpg',
		notes: {
			date: 'The lower text; the upper text is of the late 7th or early 8th century',
			work_date: 'The years of its revelation in Muslim tradition; the caliph Uthman had its text made standard about 650',
			images_url: 'Folio 2 recto under natural light, 532 by 672 pixels, from the thesis of R. G. Hamdoun, on Wikimedia Commons; images under natural and ultraviolet light, made by an Italian and French team, underlie both editions',
		},
	},
	{
		// Wikipedia's page on the Diamond Sutra; the British Library's photograph of its frontispiece and first columns on
		// Wikimedia Commons the readings used; Kumarajiva's translation on Chinese Wikisource
		id: 'diamondSutra', name: 'Diamond Sutra', url: 'https://en.wikipedia.org/wiki/Diamond_Sutra', date: '868 CE', year: 868, work_date: 'c. 401 CE', work_year: 401, held_by: 'British Library, London', shelfmark: 'Or.8210/P.2',
		material: 'Paper', writing: ['Printed'], scripts: ['Traditional Chinese'], languages: ['Chinese'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Diamond_Sutra_of_868_AD_-_The_Diamond_Sutra_(868),_frontispiece_and_text_-_BL_Or._8210-P.2.jpg', images_licence: 'CC0', complete_url: null,
		transcription: 'Kumarajiva\'s translation, the text the scroll prints, on Chinese Wikisource',
		transcription_url: 'https://zh.wikisource.org/wiki/%E9%87%91%E5%89%9B%E8%88%AC%E8%8B%A5%E6%B3%A2%E7%BE%85%E8%9C%9C%E7%B6%93_(%E9%B3%A9%E6%91%A9%E7%BE%85%E4%BB%80)',
		about: 'A scroll printed from woodblocks, found in the Library Cave at Dunhuang: the earliest complete printed book that carries a date',
		caption: 'The earliest complete printed book that carries a date, 11 May 868. British Library, London, Or.8210/P.2. The frontispiece and the first columns of the scroll are shown, printed from woodblocks.',
		example_pages: [{ file: 'Diamond_Sutra_frontispiece_and_text.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/a/a2/Diamond_Sutra_of_868_AD_-_The_Diamond_Sutra_%28868%29%2C_frontispiece_and_text_-_BL_Or._8210-P.2.jpg', sha1: 'd86782d6efe464f49b0e2fe6307fd3d7a13c472a' }],
		example_inputs: {
			page: 'diamond_sutra', imageSource: 'London, British Library, Or.8210/P.2, the Diamond Sutra: its frontispiece and first columns, digitised by the British Library',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Diamond_Sutra_of_868_AD_-_The_Diamond_Sutra_(868),_frontispiece_and_text_-_BL_Or._8210-P.2.jpg', licence: 'cc0', language: 'und', script: 'other',
			direction: 'ttb', period: '868 CE', material: 'paper', benchmark: 'no',
			// The columns found by PP-OCRv6_medium_det and read by NDLkotenOCR-Lite, the readings of the lowest error rate as the scroll stands
			segmenter: 'paddle', recogniser: 'ndlkoten',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Diamond_Sutra_of_868_AD_-_The_Diamond_Sutra_%28868%29%2C_frontispiece_and_text_-_BL_Or._8210-P.2.jpg/250px-Diamond_Sutra_of_868_AD_-_The_Diamond_Sutra_%28868%29%2C_frontispiece_and_text_-_BL_Or._8210-P.2.jpg',
		notes: {
			date: '11 May 868, by its colophon',
			work_date: 'Kum\u0101raj\u012bva\'s translation into Chinese, the text printed here; the Sanskrit original is older',
			images_url: 'The frontispiece and the first columns, digitised by the British Library, on Wikimedia Commons; the whole scroll is in the International Dunhuang Programme',
			transcription: 'Without the invocations the scroll prints before the sutra',
		},
	},
	{
		// Wikipedia's page on Domesday Book; Open Domesday, whose image of the first page of Bedfordshire the readings used
		id: 'domesday', name: 'Domesday Book', url: 'https://en.wikipedia.org/wiki/Domesday_Book', date: '1086', year: 1086, work_date: null, work_year: null, held_by: 'The National Archives, Kew', shelfmark: 'E 31',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://opendomesday.org/book/bedfordshire/01/', images_licence: 'CC BY-SA', complete_url: 'https://opendomesday.org/book/bedfordshire/01/',
		transcription: 'Farley (1783), printed in a type made to keep its abbreviations', transcription_url: null,
		about: 'The survey of England ordered by William I, in two volumes, Great and Little Domesday, in abbreviated Latin',
		caption: 'The survey of England ordered by William I. The National Archives, Kew, E 31. The first page of Bedfordshire in Great Domesday is shown, in abbreviated Latin. Image: Professor John Palmer, George Slater and opendomesday.org.',
		example_pages: [{ file: 'Domesday_Bedfordshire_01.png', url: 'https://opendomesday.org/media/images/bdf/01.png', sha1: 'f93a90b4c6fb3007f117ed183c27fb46c723f38d' }],
		example_inputs: {
			page: 'domesday_book', imageSource: 'Kew, The National Archives, E 31, Great Domesday: the first page of Bedfordshire, by Professor John Palmer, George Slater and opendomesday.org',
			sourceLink: 'https://opendomesday.org/book/bedfordshire/01/', licence: 'ccbysa', language: 'la', script: 'carolingian',
			direction: 'ltr', period: '1086', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval, which writes the abbreviations as they stand
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://opendomesday.org/media/images/bdf/01_half.png',
		notes: {
			images_url: 'Great Domesday page by page on Open Domesday, to be credited to Professor John Palmer, George Slater and opendomesday.org',
			transcription: 'In print; no open text of the Latin is online',
		},
	},
	{
		// Wikipedia's page on the Genji Monogatari Emaki; the Tokugawa Art Museum's publication of 1937, whose plate of a text sheet
		// of the Hashihime chapter on Wikimedia Commons the readings used; the chapter on Japanese Wikisource, edited by Shibuya Eiichi
		id: 'genji', name: 'Genji Monogatari Emaki', url: 'https://en.wikipedia.org/wiki/Genji_Monogatari_Emaki', date: 'c. 1120\u20131140', year: 1130, work_date: 'Early 11th century', work_year: 1010,
		held_by: 'Tokugawa Art Museum, Nagoya; Gotoh Museum, Tokyo', shelfmark: null,
		material: 'Paper', writing: ['Handwritten'], scripts: ['Hiragana', 'Kanji'], languages: ['Classical Japanese'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Genji_emaki_HASHIHIME_Ms.JPG', images_licence: 'Public domain', complete_url: null,
		transcription: 'The Tale of Genji, edited by Shibuya Eiichi, chapter by chapter, on Japanese Wikisource', transcription_url: 'https://ja.wikisource.org/wiki/%E6%BA%90%E6%B0%8F%E7%89%A9%E8%AA%9E/%E6%A9%8B%E5%A7%AB',
		about: 'The Illustrated Handscrolls of the Tale of Genji, of the late Heian period: passages of Murasaki Shikibu\'s novel of the early 11th century, in flowing cursive kana with a few kanji, written in scattered columns on decorated paper, each followed by a painting of its scene',
		caption: 'The Illustrated Handscrolls of the Tale of Genji. Tokugawa Art Museum, Nagoya. A sheet of text of the Hashihime chapter is shown, in cursive kana on decorated paper.',
		example_pages: [{ file: 'Genji_Emaki_Hashihime_text.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Genji_emaki_HASHIHIME_Ms.JPG', sha1: 'f81730711329e72ba8c292b272d9e246e7067e0a' }],
		example_inputs: {
			page: 'genji_monogatari_emaki', imageSource: 'Nagoya, Tokugawa Art Museum, Genji Monogatari Emaki: a text sheet of the Hashihime chapter, from the museum\'s publication of 1937',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Genji_emaki_HASHIHIME_Ms.JPG', licence: 'pdm', language: 'und', script: 'other',
			direction: 'ttb', period: 'c. 1120\u20131140', material: 'paper', benchmark: 'no',
			// The columns found by NDLkotenOCR-Lite's layout model and read by NDLkotenOCR-Lite, the readings of the lowest error rate
			segmenter: 'ndlkoten', recogniser: 'ndlkoten',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Genji_emaki_HASHIHIME_Ms.JPG/250px-Genji_emaki_HASHIHIME_Ms.JPG',
		notes: {
			work_date: 'Murasaki Shikibu\'s novel',
			held_by: 'The fragments that survive: most in the Tokugawa Art Museum, the rest in the Gotoh Museum',
			scripts: 'Kana written in their cursive variants (hentaigana), joined from one to the next',
			images_url: 'A text sheet of the Hashihime chapter, from the Tokugawa Art Museum\'s publication of 1937, on Wikimedia Commons',
			transcription: 'The novel\'s text, not that of the scrolls, which write in kana much the edition writes in kanji. NINJAL transcribes the Library of Congress\'s manuscript copy of the novel, in 54 volumes (CC BY 4.0, mmsrv.ninjal.ac.jp/LCgenji); the Japan Foundation, Sydney, lists guides to kuzushiji among its Kobun Resources',
		},
	},
	{
		// Wikipedia's page on Magna Carta; the British Library's image of Cotton MS Augustus II 106 on Wikimedia Commons;
		// the Latin text edited by Petrushevsky (1936) on Latin Wikisource
		id: 'magnaCarta', name: 'Magna Carta', url: 'https://en.wikipedia.org/wiki/Magna_Carta', date: '1215', year: 1215, work_date: null, work_year: null, held_by: 'British Library; Lincoln Cathedral; Salisbury Cathedral', shelfmark: 'Cotton MS Augustus II 106',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Magna_Carta_(British_Library_Cotton_MS_Augustus_II.106).jpg', images_licence: 'Public domain', complete_url: 'https://commons.wikimedia.org/wiki/File:Magna_Carta_(British_Library_Cotton_MS_Augustus_II.106).jpg',
		transcription: 'The Latin text edited by Petrushevsky (1936), on Latin Wikisource', transcription_url: 'https://la.wikisource.org/wiki/Magna_Carta_(Petrushevskiy)',
		about: 'The charter King John sealed at Runnymede in 1215, of which four exemplars survive, each a single sheet of dense, abbreviated Latin',
		caption: 'One of the four exemplars of the charter of 1215 that survive. British Library, London, Cotton MS Augustus II 106. The whole sheet is shown, in abbreviated Latin.',
		example_pages: [{ file: 'Magna_Carta_Cotton_Augustus_II_106.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/e/ee/Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg', sha1: '84511e11f8be8bfb46e17370421e036d58fb026c' }],
		example_inputs: {
			page: 'magna_carta', imageSource: 'London, British Library, Cotton MS Augustus II 106: Magna Carta, 1215, digitised by the British Library',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Magna_Carta_(British_Library_Cotton_MS_Augustus_II.106).jpg', licence: 'pdm', language: 'la', script: 'other',
			direction: 'ltr', period: '1215', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval: on the lines of PP-OCRv6's line detection, which joins neighbouring
			// lines, CATMuS Medieval reads with an error rate lower by about one point
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg/250px-Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg',
		notes: {
			held_by: 'The four exemplars of 1215: two in the British Library, one in each cathedral', shelfmark: 'One of the British Library\'s two; the other is Cotton Charter XIII 31A',
			images_url: 'The whole sheet, 7,200 by 4,800 pixels, digitised by the British Library',
			transcription: 'The text of the charter, its abbreviations expanded, not line by line of this exemplar',
		},
	},
	{
		// Wikipedia's page on the Divine Comedy; the photograph of the Biblioteca Medicea Laurenziana's Plut. 90 sup. 125 on
		// Wikimedia Commons the readings used; the Commedia on Italian Wikisource
		id: 'dante', name: 'Dante Comed\u00eca', url: 'https://en.wikipedia.org/wiki/Divine_Comedy', date: '1347', year: 1347, work_date: 'c. 1308\u20131321', work_year: 1315, held_by: 'Biblioteca Medicea Laurenziana, Florence', shelfmark: 'Plut. 90 sup. 125',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Francesco_di_ser_nardo_da_barberino,_commedia_di_dante_e_consolazione_di_boezio,_1347-1348_(bml,_pl._90_sup._125).jpg', images_licence: 'CC BY-SA 4.0', complete_url: null,
		transcription: 'The Commedia on Italian Wikisource, canto by canto', transcription_url: 'https://it.wikisource.org/wiki/Divina_Commedia/Paradiso/Canto_XXXIII',
		about: 'Dante\'s poem of the journey through Hell, Purgatory and Paradise, finished about 1321, of which no manuscript in his hand survives. This copy was written in Florence by Francesco di ser Nardo da Barberino, who signed and dated it in 1347',
		caption: 'A copy of Dante\'s Comed\u00eca, of which no manuscript in Dante\'s own hand survives. Biblioteca Medicea Laurenziana, Florence, Plut. 90 sup. 125. The end of Paradiso is shown, with the colophon of the scribe, Francesco di ser Nardo da Barberino, who signed and dated it in 1347. Photograph: Francesco Bini.',
		example_pages: [{ file: 'Commedia_Plut_90_sup_125.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/3/39/Francesco_di_ser_nardo_da_barberino%2C_commedia_di_dante_e_consolazione_di_boezio%2C_1347-1348_%28bml%2C_pl._90_sup._125%29.jpg', sha1: 'fb83e04369cec75405fb67c4860e11bfb7f0f064' }],
		example_inputs: {
			page: 'dante_commedia', imageSource: 'Florence, Biblioteca Medicea Laurenziana, Plut. 90 sup. 125: the end of Paradiso XXXIII and the colophon of Francesco di ser Nardo, 1347, photographed by Francesco Bini',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Francesco_di_ser_nardo_da_barberino,_commedia_di_dante_e_consolazione_di_boezio,_1347-1348_(bml,_pl._90_sup._125).jpg', licence: 'ccbysa', language: 'it', script: 'textualis',
			direction: 'ltr', period: '1347', material: 'parchment', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by CATMuS Medieval, the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'catmus',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Francesco_di_ser_nardo_da_barberino%2C_commedia_di_dante_e_consolazione_di_boezio%2C_1347-1348_%28bml%2C_pl._90_sup._125%29.jpg/250px-Francesco_di_ser_nardo_da_barberino%2C_commedia_di_dante_e_consolazione_di_boezio%2C_1347-1348_%28bml%2C_pl._90_sup._125%29.jpg',
		notes: {
			date: 'The date of its colophon, Florence, 1347; the copy of the Consolation of Philosophy bound with it is of 1348',
			held_by: 'One of the oldest dated copies; the Biblioteca Trivulziana in Milan holds another by the same scribe, Trivulziano 1080, of 1337',
			images_url: 'A photograph of the open book in the library\'s exhibition, by Francesco Bini, on Wikimedia Commons',
			transcription: 'The canto read, Paradiso XXXIII, in a critical text, not line by line of this copy',
		},
	},
	{
		// The Staatsbibliothek zu Berlin, through the Deutsche Digitale Bibliothek; the Staatsbibliothek's image of folio 1 recto
		// on Wikimedia Commons the readings used; Singleton (1974); the Decameron on Italian Wikisource
		id: 'decameron', name: 'Decameron, Boccaccio\'s Autograph', url: 'https://www.deutsche-digitale-bibliothek.de/searchresults?query=Ham.+90+Decameron&rows=20&offset=0&viewType=list&lang=en', date: 'c. 1370', year: 1370, work_date: '1349\u20131353', work_year: 1351,
		held_by: 'Staatsbibliothek zu Berlin', shelfmark: 'Hamilton 90',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'http://resolver.staatsbibliothek-berlin.de/SBB0000A07E00000000', images_licence: 'Public Domain Mark 1.0', complete_url: 'http://resolver.staatsbibliothek-berlin.de/SBB0000A07E00000000',
		transcription: 'Singleton (1974), a diplomatic and interpretive edition of Hamilton 90; the Decameron on Italian Wikisource', transcription_url: 'https://it.wikisource.org/wiki/Decameron',
		about: 'The Decameron in Boccaccio\'s own hand, from his last years, in two columns',
		caption: 'The Decameron in Boccaccio\'s own hand, from his last years. Staatsbibliothek zu Berlin, Hamilton 90. Folio 1 recto is shown, the beginning of the Proem.',
		example_pages: [{ file: 'Decameron_Hamilton_90_f1r.png', url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Boccaccio%2C_Giovanni_Decameron_Ms._Ham._90_1370_1_r.png', sha1: '199e751a50e7bbf3af43b5796cd552cb073262fd' }],
		example_inputs: {
			page: 'decameron_hamilton_90', imageSource: 'Berlin, Staatsbibliothek, Hamilton 90, Boccaccio\'s autograph of the Decameron: folio 1 recto, the beginning of the Proem, digitised by the Staatsbibliothek',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Boccaccio,_Giovanni_Decameron_Ms._Ham._90_1370_1_r.png', licence: 'pdm', language: 'it', script: 'semitextualis',
			direction: 'ltr', period: 'c. 1370', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval, the readings of the lowest error rate, lower than TRIDIS v2's and far faster
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Boccaccio%2C_Giovanni_Decameron_Ms._Ham._90_1370_1_r.png/250px-Boccaccio%2C_Giovanni_Decameron_Ms._Ham._90_1370_1_r.png',
		notes: {
			work_date: 'Boccaccio revised it about 1370, when he wrote this copy',
			images_url: 'Digitised by the Staatsbibliothek zu Berlin; folio 1 recto is also on Wikimedia Commons',
			images_licence: 'As the Deutsche Digitale Bibliothek gives it for the Staatsbibliothek\'s images; other photographs of the manuscript are in copyright',
			transcription: 'Singleton\'s edition is in print; Italian Wikisource gives a critical text, not line by line of the manuscript',
		},
	},
	{
		// The Vatican Library's digitised manuscript, whose image of folio 1 recto the readings used; the Petrarchive of Storey,
		// Walsh and Magni, a diplomatic edition of Vat. lat. 3195
		id: 'petrarch', name: 'Petrarch Canzoniere', url: 'https://digi.vatlib.it/view/MSS_Vat.lat.3195', date: '1366\u20131374', year: 1370, work_date: 'c. 1327\u20131368', work_year: 1350, held_by: 'Biblioteca Apostolica Vaticana', shelfmark: 'Vat. lat. 3195',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'https://digi.vatlib.it/view/MSS_Vat.lat.3195', images_licence: 'Copyright Biblioteca Apostolica Vaticana', complete_url: 'https://digi.vatlib.it/view/MSS_Vat.lat.3195',
		transcription: 'The Petrarchive of Storey, Walsh and Magni, a diplomatic edition of Vat. lat. 3195, folio by folio', transcription_url: 'https://dcl.luddy.indiana.edu/petrarchive/',
		about: 'The Rerum vulgarium fragmenta, Petrarch\'s 366 poems in Italian, written partly by his copyist Giovanni Malpaghini and partly in his own hand, which corrected and added to it until his death in 1374',
		caption: 'Petrarch\'s own manuscript of his poems in Italian. Biblioteca Apostolica Vaticana, Vat. lat. 3195. It is partly in the hand of his copyist, Giovanni Malpaghini, and partly in Petrarch\'s own. Folio 1 recto is shown.',
		example_pages: [{ file: 'Vat_lat_3195_f1r.jpg', url: 'https://digi.vatlib.it/iiifimage/MSS_Vat.lat.3195/Vat.lat.3195_0014_fa_0001r.jp2/full/full/0/native.jpg', sha1: '5a4d4abc81d5a77ce24b6a73eeadeb996491639e' }],
		example_inputs: {
			page: 'petrarch_canzoniere', imageSource: 'Vatican City, Biblioteca Apostolica Vaticana, Vat. lat. 3195, Petrarch\'s Canzoniere: folio 1 recto, digitised by the Vatican Library',
			sourceLink: 'https://digi.vatlib.it/view/MSS_Vat.lat.3195', licence: 'copyright', language: 'it', script: 'semitextualis',
			direction: 'ltr', period: '1366\u20131374', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval, the readings of the lowest error rate
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://digi.vatlib.it/iiifimage/MSS_Vat.lat.3195/Vat.lat.3195_0014_fa_0001r.jp2/full/250,/0/default.jpg',
		notes: {
			date: 'The years in which Malpaghini and Petrarch wrote it, as the Vatican Library and the Petrarchive give them',
			work_date: 'The years of the poems; Petrarch went on ordering and correcting them until his death in 1374',
			images_licence: 'The Vatican Library\'s images carry its copyright; its terms of use say how they may be used',
			transcription: 'Its abbreviations kept as the manuscript writes them, and its lines as they stand on each folio',
		},
	},
	{
		// Wikipedia's page on the Tres Riches Heures; the photographs of the calendar and of folios 14 verso to 23 verso on Wikimedia
		// Commons, which the readings used
		id: 'berry', name: 'Tr\u00e8s Riches Heures du Duc de Berry', url: 'https://en.wikipedia.org/wiki/Tr%C3%A8s_Riches_Heures_du_Duc_de_Berry', date: 'c. 1411\u20131416', year: 1414, work_date: null, work_year: null,
		held_by: 'Mus\u00e9e Cond\u00e9, Chantilly', shelfmark: 'Ms. 65',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://commons.wikimedia.org/wiki/Category:Tr%C3%A8s_Riches_Heures_du_Duc_de_Berry_scan_2004', images_licence: 'Public domain', complete_url: 'https://commons.wikimedia.org/wiki/Category:Tr%C3%A8s_Riches_Heures_du_Duc_de_Berry_scan_2004',
		transcription: null, transcription_url: null,
		about: 'A book of hours made for John, Duke of Berry, illuminated by the Limbourg brothers, who left it unfinished at their deaths in 1416; it was finished later in the century',
		caption: 'A book of hours made for John, Duke of Berry. Mus\u00e9e Cond\u00e9, Chantilly, Ms. 65. The calendar and folios 14 verso to 23 verso are shown. The Limbourg brothers illuminated it and left it unfinished at their deaths in 1416; Barth\u00e9lemy d\'Eyck and Jean Colombe finished it later.',
		example_pages: [
			{ file: 'Tres_Riches_Heures_f001v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/8/8d/006_MS_65_F1_V.jpg', sha1: '275f8f1e1028bfc40bed952628551bc3497b3b59' },
			{ file: 'Tres_Riches_Heures_f002v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/0/01/008_MS_65_F2_V.jpg', sha1: '4122ba13b6e28304914e4112a60e4c15f43f9d5b' },
			{ file: 'Tres_Riches_Heures_f003v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/b/b6/010_MS_65_F3_V.jpg', sha1: '51ae1b955cf0a4df60a13c3c34b1150ac8e3a5bd' },
			{ file: 'Tres_Riches_Heures_f004v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/6/68/012_MS_65_F4_V.jpg', sha1: '93ef6f6cf83c3fc1d6342ec79cc5314e6b578fb1' },
			{ file: 'Tres_Riches_Heures_f005v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/e/e1/014_MS_65_F5_V.jpg', sha1: 'e7f2ec220ccf081fd87fcaa32c31ab507a5791d4' },
			{ file: 'Tres_Riches_Heures_f006v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/d/d0/016_MS_65_F6_V.jpg', sha1: '53f1c7dc1b4a316572ca6defe4e48c5bf2ef8d24' },
			{ file: 'Tres_Riches_Heures_f007v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/3/31/018_MS_65_F7_V.jpg', sha1: 'c5fb0b20867fb1aa9af9055d12775685fdcc0eeb' },
			{ file: 'Tres_Riches_Heures_f008v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/1/18/020_MS_65_F8_V.jpg', sha1: '4753b20474dfdc5b0bcfc0507523a1ffd796aabe' },
			{ file: 'Tres_Riches_Heures_f009v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/4/4d/022_MS_65_F9_V.jpg', sha1: '3aca9d04a738dea3c1a5c167bab6316f6b355a19' },
			{ file: 'Tres_Riches_Heures_f010v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/b/be/024_MS_65_F10_V.jpg', sha1: 'cc0aa5365d547c526983553233d0d8ded4319e82' },
			{ file: 'Tres_Riches_Heures_f011v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/026_MS_65_F11_V.jpg', sha1: 'b14db0b97bf317ab866aea315f6c3b33fc3cdf73' },
			{ file: 'Tres_Riches_Heures_f012v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/7/76/028_MS_65_F12_V.jpg', sha1: '186a5d76c7a384b9b32028b9eb1900b854da64d0' },
			{ file: 'Tres_Riches_Heures_f014v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/2/25/032_MS_65_F14_V.jpg', sha1: 'ac84c5088f58781ac228cf775e854cb39d5534f8' },
			{ file: 'Tres_Riches_Heures_f017r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/037_MS_65_F17.jpg', sha1: '034c36c045188807d273008b8ba98bf500eab86c' },
			{ file: 'Tres_Riches_Heures_f017v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/3/30/038_MS_65_F17_V.jpg', sha1: '5c4c714c2b3f3521fff03ef6a74afd5fdf5d47bb' },
			{ file: 'Tres_Riches_Heures_f018r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/039_MS_65_F18.jpg', sha1: '8f96419b590e260c8199c488c7477cee5a6f81ba' },
			{ file: 'Tres_Riches_Heures_f018v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/4/45/040_MS_65_F18_V.jpg', sha1: 'be1ba0ca5bafa972edfa87967fd429f2dcd1a085' },
			{ file: 'Tres_Riches_Heures_f019r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/041_MS_65_F19.jpg', sha1: '8cb6ed0bf4b47978f177d34f92cd900c09d0fa21' },
			{ file: 'Tres_Riches_Heures_f019v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/8/87/042_MS_65_F19_V.jpg', sha1: '37759c63546719ff61979e92f05166a95132b866' },
			{ file: 'Tres_Riches_Heures_f020r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/9/9f/043_MS_65_F20.jpg', sha1: '4a3a3a2decafc9688ecedd9b54089a034f4b4e06' },
			{ file: 'Tres_Riches_Heures_f020v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/c/cf/044_MS_65_F20_V.jpg', sha1: '48051b2d9570047d70601b7048076c43478f09b0' },
			{ file: 'Tres_Riches_Heures_f021r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/045_MS_65_F21.jpg', sha1: 'dedc3d18f8b7f8557965ca58840bcf4aeaece909' },
			{ file: 'Tres_Riches_Heures_f021v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/0/09/046_MS_65_F21_V.jpg', sha1: '88c6b6b61ad307011f40a2d88acdc99204524a0b' },
			{ file: 'Tres_Riches_Heures_f022r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/6/6f/047_MS_65_F22.jpg', sha1: 'b63d3b122e6a88410d22dc56ab390f089120a8a9' },
			{ file: 'Tres_Riches_Heures_f022v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/7/73/048_MS_65_F22_V.jpg', sha1: 'ac8921adfdd6ff22d9f982bb4f2f27ef3f029f19' },
			{ file: 'Tres_Riches_Heures_f023r.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/9/9d/049_MS_65_F23.jpg', sha1: '9acddbb5af29780affeed8ecdbb70bd676a070c1' },
			{ file: 'Tres_Riches_Heures_f023v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/7/77/050_MS_65_F23_V.jpg', sha1: 'c490a28d27469cc2cd2c02c69a4c5bdf5333214b' },
		],
		example_inputs: {
			page: 'tres_riches_heures', imageSource: 'Chantilly, Mus\u00e9e Cond\u00e9, Ms. 65, the Tr\u00e8s Riches Heures du Duc de Berry: the calendar, January to December, and folios 14 verso to 23 verso, photographed by R.-G. Oj\u00e9da (RMN)',
			sourceLink: 'https://commons.wikimedia.org/wiki/Category:Tr%C3%A8s_Riches_Heures_du_Duc_de_Berry_scan_2004', licence: 'pdm', language: 'la', script: 'textualis',
			direction: 'ltr', period: 'c. 1411\u20131416', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval, which writes the abbreviations as they stand
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/006_MS_65_F1_V.jpg/250px-006_MS_65_F1_V.jpg',
		notes: {
			date: 'The years the Limbourg brothers worked on it; Barth\u00e9lemy d\'Eyck and Jean Colombe finished it later',
			images_url: 'Its pages photographed in 2004 for the R\u00e9union des mus\u00e9es nationaux, on Wikimedia Commons; the readings used 27 of them: the calendar, January to December, and folios 14 verso to 23 verso',
			transcription: 'No open transcription of its text is online',
		},
	},
	{
		// Wikipedia's page on the Gulistan; Prince Baysunghur's Gulistan, the Chester Beatty Library's Per 119, whose first page on
		// Wikimedia Commons the readings used; the Gulistan's preface on Persian Wikisource
		id: 'gulistan', name: 'Saadi Gulistan', url: 'https://en.wikipedia.org/wiki/Gulistan_(book)', date: '1427', year: 1427, work_date: '1258', work_year: 1258, held_by: 'Chester Beatty Library, Dublin', shelfmark: 'Per 119',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Arabic'], languages: ['Persian'],
		images_url: 'https://commons.wikimedia.org/wiki/File:First_Page_of_the_Baysunghur%27s_Gulistan_(CBL_Per119.10f.1.v).jpg', images_licence: 'Public domain', complete_url: 'https://viewer.cbl.ie/viewer/image/Per_119/10/',
		transcription: 'The Gulistan in Saadi\'s Collected Works, on Persian Wikisource', transcription_url: 'https://fa.wikisource.org/wiki/%DA%A9%D9%84%DB%8C%D8%A7%D8%AA_%D8%B3%D8%B9%D8%AF%DB%8C/%DA%AF%D9%84%D8%B3%D8%AA%D8%A7%D9%86/%D8%AF%DB%8C%D8%A8%D8%A7%DA%86%D9%87',
		about: 'The Rose Garden of Saadi Shirazi (1210\u20131291/92), of 1258: stories and maxims in prose and verse. This copy was written in nasta\'liq by Ja\'far Tabrizi at Herat in 1427 for the Timurid prince Baysunghur, with paintings; its first page opens the preface under an illuminated headpiece',
		caption: 'A copy of Saadi\'s Gulistan made for the Timurid prince Baysunghur. Chester Beatty Library, Dublin, Per 119. Folio 1 verso is shown, the beginning of the preface, in the nasta\'liq of Ja\'far Tabrizi, who wrote it at Herat in 1427.',
		example_pages: [{ file: 'Gulistan_Baysunghur_f1v.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/7/71/First_Page_of_the_Baysunghur%27s_Gulistan_%28CBL_Per119.10f.1.v%29.jpg', sha1: '3422348e34b0be97647813ad4f5519cd282f3a40' }],
		example_inputs: {
			page: 'gulistan_baysunghur', imageSource: 'Dublin, Chester Beatty Library, Per 119, Prince Baysunghur\'s Gulistan: folio 1 verso, the beginning of the preface, digitised by the Chester Beatty Library', sourceLink: 'https://commons.wikimedia.org/wiki/File:First_Page_of_the_Baysunghur%27s_Gulistan_(CBL_Per119.10f.1.v).jpg', licence: 'pdm', language: 'und', script: 'arabic', direction: 'rtl', period: '1427', material: 'paper', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by PP-OCRv6 [Medium], the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'ppocr',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/71/First_Page_of_the_Baysunghur%27s_Gulistan_%28CBL_Per119.10f.1.v%29.jpg/250px-First_Page_of_the_Baysunghur%27s_Gulistan_%28CBL_Per119.10f.1.v%29.jpg',
		notes: {
			date: 'Herat, 830 AH, 1427 CE; Saadi wrote the Gulistan in 1258',
			images_url: 'The Chester Beatty Library\'s image of the first page, on Wikimedia Commons; the whole manuscript in the Chester Beatty Library\'s viewer',
			transcription: 'The preface of the Gulistan, not line by line of this copy',
		},
	},
	{
		// Wikipedia's page on the Gutenberg Bible; the Staatsbibliothek zu Berlin's image of the beginning of Genesis in its copy,
		// on Wikimedia Commons, which the readings used; the Clementine Vulgate on Latin Wikisource
		id: 'gutenberg', name: 'Gutenberg Bible', url: 'https://en.wikipedia.org/wiki/Gutenberg_Bible', date: 'c. 1454\u20131455', year: 1455, work_date: 'c. 382\u2013405', work_year: 394, held_by: 'Staatsbibliothek zu Berlin', shelfmark: null,
		material: 'Parchment', writing: ['Printed'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Gutenberg-Bibel_Bd1_005_r_Genesis.jpg', images_licence: 'Public domain', complete_url: null,
		transcription: 'The Vulgate, in the Clementine edition (1592), on Latin Wikisource', transcription_url: 'https://la.wikisource.org/wiki/Vulgata_Clementina/Liber_Genesis',
		about: 'The first major book printed in Europe with movable type, in two volumes, 42 lines to a column',
		caption: 'The first major book printed in Europe with movable type. Staatsbibliothek zu Berlin, a copy printed on parchment. Folio 5 recto of volume 1 is shown, the beginning of Genesis.',
		example_pages: [{ file: 'Gutenberg_Bible_Genesis.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/2/25/Gutenberg-Bibel_Bd1_005_r_Genesis.jpg', sha1: '486b5a5c3bed191c152be9ea920f881bcaf6891e' }],
		example_inputs: {
			page: 'gutenberg_bible', imageSource: 'Berlin, Staatsbibliothek, the Gutenberg Bible, volume 1, folio 5 recto: the beginning of Genesis, digitised by the Staatsbibliothek',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Gutenberg-Bibel_Bd1_005_r_Genesis.jpg', licence: 'pdm', language: 'la', script: 'blackletter',
			direction: 'ltr', period: 'c. 1454\u20131455', material: 'parchment', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by CATMuS Medieval, the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'catmus',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Gutenberg-Bibel_Bd1_005_r_Genesis.jpg/250px-Gutenberg-Bibel_Bd1_005_r_Genesis.jpg',
		notes: {
			work_date: 'The Vulgate, the Latin Bible, most of it translated by Jerome in these years',
			held_by: 'One of the copies that survive, printed on parchment; G\u00f6ttingen State and University Library shows its copy on GutenbergDigital (gutenbergdigital.de)',
			images_url: 'The beginning of Genesis in the Berlin copy, digitised by the Staatsbibliothek, on Wikimedia Commons',
			transcription: 'The text of the Vulgate as it was revised in 1592, whose spelling and wording differ a little from Gutenberg\'s',
		},
	},
	{
		// Wikipedia's page on the Rubaiyat; Heron-Allen's facsimile of the Bodleian's MS. Ouseley 140 (1898) on the Internet Archive,
		// whose plate of pages 51 and 52 the readings used; the quatrains read, on Persian Wikisource
		id: 'rubaiyat', name: 'Omar Khayyam Rubaiyat', url: 'https://en.wikipedia.org/wiki/Rub%C3%A1iy%C3%A1t_of_Omar_Khayy%C3%A1m', date: '1460', year: 1460, work_date: '11th\u201312th century', work_year: 1100, held_by: 'Bodleian Library, Oxford', shelfmark: 'MS. Ouseley 140',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Arabic'], languages: ['Persian'],
		images_url: 'https://archive.org/details/rubaiyatbodleian00omar', images_licence: 'Public domain', complete_url: 'https://archive.org/details/rubaiyatbodleian00omar',
		transcription: 'Heron-Allen (1898), the facsimile of MS. Ouseley 140 with a transcript into modern Persian characters', transcription_url: 'https://archive.org/details/rubaiyatbodleian00omar',
		about: 'The quatrains of Omar Khayyam (1048\u20131131), astronomer and mathematician of Nishapur, in which wine stands for the passing pleasures of a world without certainty. MS. Ouseley 140, copied at Shiraz in 1460, holds 158 of them; Edward FitzGerald translated from it',
		caption: 'A copy of 158 quatrains of Omar Khayyam, made at Shiraz in 1460. Bodleian Library, Oxford, MS. Ouseley 140. Pages 51 and 52 are shown, with quatrains 101 to 104, in Heron-Allen\'s facsimile of 1898. Edward FitzGerald translated from this manuscript.',
		example_pages: [{ file: 'Ouseley_140_pp51-52.jpg', url: 'https://archive.org/download/rubaiyatbodleian00omar/page/n120.jpg', sha1: '5137a945e15f3cfbba3307c6739e5947259b1158' }],
		example_inputs: {
			page: 'rubaiyat_ouseley_140', imageSource: 'Oxford, Bodleian Library, MS. Ouseley 140, the Rubaiyat of Omar Khayyam: pages 51 and 52, quatrains 101 to 104, in the facsimile of Heron-Allen (1898)', sourceLink: 'https://archive.org/details/rubaiyatbodleian00omar', licence: 'pdm', language: 'und', script: 'arabic', direction: 'rtl', period: '1460', material: 'paper', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by PP-OCRv6 [Medium], the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'ppocr',
		},
		thumbnail: 'https://archive.org/download/rubaiyatbodleian00omar/page/n120_w250.jpg',
		notes: {
			date: 'Copied at Shiraz in 1460, as its colophon says; Khayyam lived from 1048 to 1131',
			work_date: 'Khayyam lived from 1048 to 1131; how many of the quatrains are his is not known',
			images_url: 'The whole manuscript in Heron-Allen\'s facsimile of 1898, two pages to a plate',
			transcription: 'The readings were measured against the four quatrains of the page as Persian Wikisource gives them, from the editions of Yekani and of Foroughi and Ghani',
		},
	},
	{
		// Codex Arundel in the British Library's catalogue; the British Library's image of the opening ff. 24v-21r, folio 24 verso
		// with folio 21 recto, blank, beside it, in its Digitised Manuscripts, which the readings used
		id: 'arundel', name: 'Leonardo Codex Arundel', url: 'https://searcharchives.bl.uk/catalog/040-002039546', date: 'c. 1478\u20131518', year: 1500, work_date: null, work_year: null, held_by: 'British Library, London', shelfmark: 'Arundel MS 263',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100180783503.0x000001', images_licence: 'Public domain', complete_url: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100180783503.0x000001',
		transcription: 'The Reale Commissione Vinciana\'s facsimile, with diplomatic and critical transcriptions (1923\u20131930); Pedretti (1998)', transcription_url: null,
		about: 'Leonardo da Vinci\'s notes and drawings, 283 paper leaves, mostly written from right to left in mirror writing',
		caption: 'Leonardo da Vinci\'s notes and drawings, in his own hand. British Library, London, Arundel MS 263. Folio 24 verso is shown, in his mirror writing, from right to left, beside folio 21 recto, which is blank.',
		example_pages: [{ file: 'Codex_Arundel_ff24v-21r.jpg', url: 'https://bl.digirati.io/images/ark:/81055/vdc_100180886848.0x000025/full/2000,/0/default.jpg', sha1: '2372cd67c673d2d7a785bbdb2bfc84022fad221f' }],
		example_inputs: {
			page: 'codex_arundel', imageSource: 'London, British Library, Arundel MS 263, Leonardo da Vinci\'s Codex Arundel: folio 24 verso, with folio 21 recto, blank, beside it, digitised by the British Library',
			sourceLink: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100180783503.0x000001', licence: 'pdm', language: 'it', script: 'cursiva',
			direction: 'mirror', period: 'c. 1478\u20131518', material: 'paper', benchmark: 'no',
			// The lines found by BLLA, on the page turned over, and read by CATMuS Medieval, the most letters read
			segmenter: 'default', recogniser: 'catmus',
		},
		thumbnail: 'https://bl.digirati.io/thumbs/ark:/81055/vdc_100180886848.0x000025/full/400,/0/default.jpg',
		notes: {
			images_url: 'The British Library\'s Digitised Manuscripts, image 25 of 495: the opening ff. 24v-21r, at 2,000 pixels wide',
			transcription: 'In print; no open transcription is online',
		},
	},
	{
		// Wikipedia's page on Ibn al-Farid; the Bibliotheque nationale de France's Arabe 3150, whose view of the Khamriyya on Wikimedia
		// Commons the readings used; the Khamriyya on Arabic Wikisource
		id: 'khamriyya', name: 'Ibn al-F\u0101ri\u1e0d Khamriyya', url: 'https://en.wikipedia.org/wiki/Ibn_al-Farid', date: '16th century', year: 1550, work_date: 'By 1234', work_year: 1234, held_by: 'Biblioth\u00e8que nationale de France, Paris', shelfmark: 'Arabe 3150',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Arabic'], languages: ['Arabic'],
		images_url: 'https://gallica.bnf.fr/ark:/12148/btv1b11002701p', images_licence: 'Public domain', complete_url: 'https://gallica.bnf.fr/ark:/12148/btv1b11002701p',
		transcription: 'The Khamriyya on Arabic Wikisource', transcription_url: 'https://ar.wikisource.org/wiki/%D8%B4%D8%B1%D8%A8%D9%86%D8%A7_%D8%B9%D9%84%D9%89_%D8%B0%D9%83%D8%B1_%D8%A7%D9%84%D8%AD%D8%A8%D9%8A%D8%A8_%D9%85%D8%AF%D8%A7%D9%85%D8%A9',
		about: 'The Wine Ode of Ibn al-F\u0101ri\u1e0d (1181\u20131234), the Sufi poet of Cairo and Damascus, in which wine stands for the love of God, drunk before the vine was created. This copy of his Divan, of the 16th century, gives it whole on two facing pages',
		caption: 'A copy of the 16th century of the Divan of Ibn al-F\u0101ri\u1e0d. Biblioth\u00e8que nationale de France, Paris, Arabe 3150. The Khamriyya, his Wine Ode, is shown whole, on two facing pages.',
		example_pages: [{ file: 'Arabe_3150_Khamriyya.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Divan_d%27Ibn_al-F%C3%A2ridh._-_btv1b11002701p_%2856_of_78%29.jpg', sha1: 'f74da667975e37321b838fc41c8b034c85e1c4d4' }],
		example_inputs: {
			page: 'khamriyya_arabe_3150', imageSource: 'Paris, Biblioth\u00e8que nationale de France, Arabe 3150, the Divan of Ibn al-F\u0101ri\u1e0d: the Khamriyya, on two facing pages, digitised from a microfilm', sourceLink: 'https://commons.wikimedia.org/wiki/File:Divan_d\'Ibn_al-F\u00e2ridh._-_btv1b11002701p_(56_of_78).jpg', licence: 'pdm', language: 'ar', script: 'arabic', direction: 'rtl', period: '16th century', material: 'paper', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by PP-OCRv6 [Medium], the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'ppocr',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/Divan_d%27Ibn_al-F%C3%A2ridh._-_btv1b11002701p_%2856_of_78%29.jpg/250px-Divan_d%27Ibn_al-F%C3%A2ridh._-_btv1b11002701p_%2856_of_78%29.jpg',
		notes: {
			work_date: 'The year Ibn al-F\u0101ri\u1e0d died',
			images_url: 'The whole Divan on Gallica, digitised from a microfilm; its views are also on Wikimedia Commons',
			transcription: 'The ode in a printed text, not line by line of this copy',
		},
	},
	{
		// Wikipedia's page on the treatise; a copy of the edition of 1570 on the Internet Archive, whose page 18 of book 2 the readings used;
		// the edition of 1790 on Italian Wikisource
		id: 'palladio', name: 'Palladio I quattro libri dell\'architettura', url: 'https://en.wikipedia.org/wiki/I_quattro_libri_dell%27architettura', date: '1570', year: 1570, work_date: null, work_year: null, held_by: null, shelfmark: null,
		material: 'Paper', writing: ['Printed'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'https://archive.org/details/1570-palladio.-i-quattro-libri-dellarquitettura', images_licence: null, complete_url: 'https://archive.org/details/1570-palladio.-i-quattro-libri-dellarquitettura',
		transcription: 'The edition of 1790, on Italian Wikisource', transcription_url: 'https://it.wikisource.org/wiki/I_quattro_libri_dell%27architettura_(1790)',
		about: 'Andrea Palladio\'s treatise on architecture in four books, printed in Venice by Domenico de\' Franceschi in 1570, with woodcuts of his buildings and of those of antiquity',
		caption: 'The first edition, printed in Venice by Domenico de\' Franceschi in 1570. Pages 18 and 19 of book 2 are shown: Palladio\'s description of the Rotonda, the villa of Paolo Almerico near Vicenza, and its woodcut.',
		example_pages: [
			{ file: 'Palladio_1570_book2_p18.jpg', url: 'https://archive.org/download/1570-palladio.-i-quattro-libri-dellarquitettura/page/n81.jpg', sha1: '028e5991654db4e62c4c47f1bd17258d6505ebf1' },
			{ file: 'Palladio_1570_book2_p19.jpg', url: 'https://archive.org/download/1570-palladio.-i-quattro-libri-dellarquitettura/page/n82.jpg', sha1: 'f7caeadfb05a61820e32ba39b5ac5cfeba64efa1' },
		],
		// The woodcut of the Rotonda, its plan and elevation, which has no text to read but the sizes of its rooms
		shown_page: 1,
		example_inputs: {
			page: 'palladio_quattro_libri', imageSource: 'Andrea Palladio, I quattro libri dell\'architettura, Venice, Domenico de\' Franceschi, 1570: book 2, pages 18 and 19, on the Rotonda, the villa of Paolo Almerico near Vicenza, and its woodcut, from the Biblioteca digital SEdHC on the Internet Archive',
			sourceLink: 'https://archive.org/details/1570-palladio.-i-quattro-libri-dellarquitettura', licence: 'unknown', language: 'it', script: 'roman',
			direction: 'ltr', period: '1570', material: 'paper', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS-Print [Large], the readings of the lowest error rate
			segmenter: 'default', recogniser: 'catmusPrint',
		},
		thumbnail: 'https://archive.org/download/1570-palladio.-i-quattro-libri-dellarquitettura/page/n82_w250.jpg',
		notes: {
			held_by: 'A printed book, of which many copies survive',
			images_url: 'A copy of the edition of 1570, from the Biblioteca digital of the Sociedad Espa\u00f1ola de Historia de la Construcci\u00f3n, on the Internet Archive',
			images_licence: 'The Internet Archive gives none',
			transcription: 'A later edition, whose spelling differs from that of 1570',
		},
	},
	{
		// Wikipedia's page on the play Sir Thomas More; the facsimile of folio 9 recto on Wikimedia Commons the readings used;
		// Pollard et al. (1923), whose transcription of the three pages is on the Internet Archive
		id: 'handD', name: 'Sir Thomas More, Hand D', url: 'https://en.wikipedia.org/wiki/Sir_Thomas_More_(play)', date: 'c. 1600\u20131604', year: 1602, work_date: 'c. 1591\u20131593', work_year: 1592, held_by: 'British Library, London', shelfmark: 'Harley MS 7368',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Latin'], languages: ['English'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Sir_Thomas_More_Hand_D.jpg', images_licence: 'Public domain', complete_url: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100165170029.0x000001',
		transcription: 'Pollard et al. (1923), Shakespeare\'s Hand in the Play of Sir Thomas More, with a transcription of the three pages', transcription_url: 'https://archive.org/details/shakespeareshand00polluoft',
		about: 'Three pages of the manuscript of the play in a hand most scholars take to be Shakespeare\'s, the only literary manuscript thought to be in his hand',
		caption: 'The manuscript of the play of Sir Thomas More, by several hands. British Library, London, Harley MS 7368. A page in Hand D is shown, from a facsimile, in a hand most scholars take to be Shakespeare\'s.',
		example_pages: [{ file: 'Sir_Thomas_More_Hand_D.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/2/21/Sir_Thomas_More_Hand_D.jpg', sha1: '3148386797743c73c4e0a7bd07ed629d47e1efbb' }],
		example_inputs: {
			page: 'sir_thomas_more_hand_d', imageSource: 'London, British Library, Harley MS 7368, the play of Sir Thomas More: a page in Hand D, from a facsimile',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Sir_Thomas_More_Hand_D.jpg', licence: 'pdm', language: 'en', script: 'cursiva',
			direction: 'ltr', period: 'c. 1600\u20131604', material: 'paper', benchmark: 'no',
			// The lines found by BLLA and read by TRIDIS v2, the lowest error rate of the models that read most of the page
			segmenter: 'default', recogniser: 'tridis',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Sir_Thomas_More_Hand_D.jpg/250px-Sir_Thomas_More_Hand_D.jpg',
		notes: {
			date: 'The years most scholars give for the revisions',
			work_date: 'The play as first written, by Anthony Munday and Henry Chettle; its date is disputed',
			scripts: 'An English secretary hand',
			images_url: 'A facsimile of a page in Hand D, on Wikimedia Commons; the British Library shows the manuscript on its page on Shakespeare\'s handwriting',
		},
	},
	{
		// Wikipedia's page on the First Folio; Miami University Libraries' copy, whose first page of The Tempest on Wikimedia Commons the
		// readings used; the Internet Shakespeare Editions' transcription of the First Folio's Tempest, line by line
		id: 'firstFolio', name: 'Shakespeare\'s First Folio', url: 'https://en.wikipedia.org/wiki/First_Folio', date: '1623', year: 1623, work_date: '1610\u20131611', work_year: 1611, held_by: 'Miami University Libraries, Oxford, Ohio', shelfmark: null,
		material: 'Paper', writing: ['Printed'], scripts: ['Latin'], languages: ['English'],
		images_url: 'https://commons.wikimedia.org/wiki/File:First_Folio-_The_Tempest,_p._1_(22596323380).jpg', images_licence: 'No known copyright restrictions', complete_url: 'https://firstfolio.bodleian.ox.ac.uk/',
		transcription: 'The Internet Shakespeare Editions\' transcription of the First Folio\'s Tempest, line by line', transcription_url: 'https://internetshakespeare.uvic.ca/doc/Tmp_F1/complete/index.html',
		about: 'The first collected edition of Shakespeare\'s plays, 36 of them, 18 printed for the first time',
		caption: 'The first collected edition of Shakespeare\'s plays. Miami University Libraries, Oxford, Ohio, one of the copies that survive. The first page of The Tempest is shown.',
		example_pages: [{ file: 'First_Folio_Tempest_p1_Miami.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/2/2d/First_Folio-_The_Tempest%2C_p._1_%2822596323380%29.jpg', sha1: 'ef57247232541ceaf93f4767585678976f33d3ce' }],
		example_inputs: {
			page: 'first_folio', imageSource: 'Oxford, Ohio, Miami University Libraries, Shakespeare\'s First Folio: the first page of The Tempest, digitised by Miami University Libraries',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:First_Folio-_The_Tempest,_p._1_(22596323380).jpg', licence: 'other', licenceOther: 'No known copyright restrictions', language: 'en', script: 'roman',
			direction: 'ltr', period: '1623', material: 'paper', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by CATMuS-Print [Large], the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'catmusPrint',
		},
		thumbnail: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/First_Folio-_The_Tempest%2C_p._1_%2822596323380%29.jpg/250px-First_Folio-_The_Tempest%2C_p._1_%2822596323380%29.jpg',
		notes: {
			work_date: 'The Tempest, whose first page is shown',
			held_by: 'Miami University\'s copy, one of those that survive',
			images_url: 'Miami University Libraries\' image of the page, on Wikimedia Commons',
			complete_url: 'The Bodleian Library\'s copy, whole, in its digital facsimile',
		},
	},
	{
		// Newton's annotated copy, in the Cambridge Digital Library, whose image of page 402 the readings used; the text of the first
		// edition transcribed by the Text Creation Partnership (EEBO-TCP A52251)
		id: 'principia', name: 'Principia Mathematica', url: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001', date: '1687', year: 1687, work_date: null, work_year: null, held_by: 'Cambridge University Library', shelfmark: 'Adv.b.39.1',
		material: 'Paper', writing: ['Printed', 'Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001', images_licence: 'CC BY-NC 4.0', complete_url: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001',
		transcription: 'The text of the first edition, transcribed by the Text Creation Partnership, EEBO-TCP A52251 (CC0)', transcription_url: 'https://github.com/textcreationpartnership/A52251',
		about: 'Newton\'s own copy of the first edition of the Philosophiae Naturalis Principia Mathematica, with his handwritten corrections; on the page shown, from Book III, he struck out the Hypotheses and wrote Regulae Philosophandi, the Rules of Reasoning of the second edition, above them',
		caption: 'Newton\'s own copy of the Principia, first edition. Cambridge University Library, Adv.b.39.1. The annotations, in the margins and on interleaved leaves, are in Newton\'s hand: corrections for the second edition.',
		example_pages: [{ file: 'Principia_Adv_b_39_1_p402.jpg', url: 'https://images.lib.cam.ac.uk/iiif/PR-ADV-B-00039-00001-000-00780.jp2/full/2400,/0/default.jpg', sha1: 'ddaa90f674b56eba1c239f2d985f3f231e1e5174' }],
		example_inputs: {
			page: 'principia_regulae_philosophandi', imageSource: 'Cambridge University Library, Adv.b.39.1, Newton\'s copy of the Principia (1687): page 402, Book III, the Hypotheses that Newton changed to the Regulae Philosophandi, digitised by Cambridge University Library',
			sourceLink: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001', licence: 'ccbync', language: 'la', script: 'roman',
			direction: 'ltr', period: '1687', material: 'paper', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by CATMuS-Print [Large], the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'catmusPrint',
		},
		thumbnail: 'https://images.lib.cam.ac.uk/iiif/PR-ADV-B-00039-00001-000-00780.jp2/full/250,/0/default.jpg',
		notes: { transcription: 'The printed text of 1687, as it was before Newton struck out and changed words of it' },
	},
];

/** What the models Seshat.jl ports read, by document. */
export const DOCUMENT_READINGS: readonly IDocumentReading[] = [
	// The Rosetta Stone: the photograph of Wikimedia Commons, read as it was taken and with its shades inverted, the lines found
	// by BLLA or by PP-OCRv6's line detection, read by Tesseract's Ancient Greek (grc), Modern Greek (ell) and Greek script
	// (script/Greek) models; each reading of 8 letters or more matched to the passage of the 54 Greek lines of Greek Wikisource
	// closest to it, both in capitals, letters only
	...[
		{
			id: 'rosettaBlla', image: 'As taken', segmentation: 'BLLA', lines_found: 102, readings: 7, letters: 71, cer_min: 46.5, cer_max: 50, detection_seconds: 10.1, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 3, letters: 29, cer: 48.3, seconds: 0.6 },
				{ model: 'Tesseract: Modern Greek', readings: 1, letters: 8, cer: 50, seconds: 0.9 },
				{ model: 'Tesseract: Greek Script', readings: 7, letters: 71, cer: 46.5, seconds: 0.8 },
			]
		},
		{
			id: 'rosettaPaddle', image: 'As taken', segmentation: 'PP-OCRv6 Line Detection', lines_found: 7, readings: 2, letters: 18, cer_min: 37.5, cer_max: 44.4, detection_seconds: 50.6, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 2, letters: 16, cer: 43.8, seconds: 0.3 },
				{ model: 'Tesseract: Modern Greek', readings: 1, letters: 8, cer: 37.5, seconds: 0.1 },
				{ model: 'Tesseract: Greek Script', readings: 2, letters: 18, cer: 44.4, seconds: 0.2 },
			]
		},
		{
			id: 'rosettaBllaInverted', image: 'Shades inverted', segmentation: 'BLLA', lines_found: 199, readings: 22, letters: 229, cer_min: 42.3, cer_max: 49.6, detection_seconds: 9.6, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 13, letters: 137, cer: 49.6, seconds: 0.9 },
				{ model: 'Tesseract: Modern Greek', readings: 3, letters: 26, cer: 42.3, seconds: 1.9 },
				{ model: 'Tesseract: Greek Script', readings: 22, letters: 229, cer: 45.4, seconds: 1.6 },
			]
		},
		{
			id: 'rosettaPaddleInverted', image: 'Shades inverted', segmentation: 'PP-OCRv6 Line Detection', lines_found: 2, readings: 1, letters: 18, cer_min: 53.3, cer_max: 56.2, detection_seconds: 50.4, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 1, letters: 15, cer: 53.3, seconds: 0.1 },
				{ model: 'Tesseract: Modern Greek', readings: 1, letters: 16, cer: 56.2, seconds: 0.2 },
				{ model: 'Tesseract: Greek Script', readings: 1, letters: 18, cer: 55.6, seconds: 0.3 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'rosetta',
		part: 'Greek, lines 1 to about 15',
		recognition: 'Tesseract: Ancient Greek, Modern Greek, Greek Script',
		note: 'Each reading of 8 letters or more matched to the passage of the Greek text closest to it, both in capitals, letters only. Too few letters were read for a reading of the stone: models of line detection and recognition fine-tuned on carved letters are needed',
	})),
	// Magna Carta: the British Library's image of Cotton MS Augustus II 106, the lines found by BLLA or by PP-OCRv6's line
	// detection, read by CATMuS Medieval, Tesseract's Latin (lat) and TRIDIS v2; each reading of 8 letters or more matched to
	// the passage of Petrushevsky's Latin text closest to it, both in capitals, letters only, marks taken off
	...[
		{
			id: 'magnaCartaBlla', segmentation: 'BLLA', lines_found: 64, readings: 56, letters: 15871, cer_min: 45.5, cer_max: 65.3, detection_seconds: 8.8, models: [
				{ model: 'CATMuS Medieval', readings: 55, letters: 15871, cer: 45.5, seconds: 13.8 },
				{ model: 'Tesseract: Latin', readings: 45, letters: 2045, cer: 63.5, seconds: 4.4 },
				{ model: 'TRIDIS v2', readings: 56, letters: 4852, cer: 65.3, seconds: 183.3 },
			]
		},
		{
			id: 'magnaCartaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 29, readings: 24, letters: 7031, cer_min: 44.6, cer_max: 65.9, detection_seconds: 47.9, models: [
				{ model: 'CATMuS Medieval', readings: 23, letters: 7031, cer: 44.6, seconds: 8.1 },
				{ model: 'Tesseract: Latin', readings: 23, letters: 1527, cer: 64, seconds: 1.9 },
				{ model: 'TRIDIS v2', readings: 24, letters: 1881, cer: 65.9, seconds: 85.3 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'magnaCarta',
		part: 'The whole sheet',
		image: 'As taken',
		recognition: 'CATMuS Medieval, Tesseract: Latin, TRIDIS v2',
		note: 'Each reading of 8 letters or more matched to the passage of the Latin text closest to it, both in capitals, letters only. CATMuS Medieval reads best; it keeps the abbreviations of the charter, which the edited text expands. PP-OCRv6 Line Detection joins neighbouring lines',
	})),
	// The Guodian Laozi: the photograph of Wikimedia Commons, read as it was taken, in columns, and turned a quarter to the left,
	// so that its columns are lines; each reading of 8 characters or more matched to the passage of the text of the slips on
	// Chinese Wikisource closest to it
	...[
		{
			id: 'guodianBlla', image: 'As taken', segmentation: 'BLLA', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 4, readings: 0, letters: 0, cer_min: null, cer_max: null, detection_seconds: 2.6, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 0, letters: 0, cer: null, seconds: 0.4 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 0, letters: 0, cer: null, seconds: 0.1 },
			]
		},
		{
			id: 'guodianPaddle', image: 'As taken', segmentation: 'PP-OCRv6 Line Detection', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 13, readings: 13, letters: 264, cer_min: 89, cer_max: 89.3, detection_seconds: 1.8, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 13, letters: 264, cer: 89, seconds: 0.8 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 8, letters: 103, cer: 89.3, seconds: 1.1 },
			]
		},
		{
			id: 'guodianKoten', image: 'As taken', segmentation: 'NDLkotenOCR-Lite Layout', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 12, readings: 12, letters: 246, cer_min: 88.2, cer_max: 89, detection_seconds: 1.4, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 12, letters: 246, cer: 89, seconds: 0.9 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 7, letters: 119, cer: 88.2, seconds: 1.3 },
			]
		},
		{
			id: 'guodianBllaTurned', image: 'Turned a quarter left', segmentation: 'BLLA', recognition: 'PP-OCRv6_medium_rec; NDLkotenOCR-Lite; Tesseract: Traditional Chinese', lines_found: 52, readings: 0, letters: 0, cer_min: null, cer_max: null, detection_seconds: 9.4, models: [
				{ model: 'PP-OCRv6_medium_rec', readings: 0, letters: 0, cer: null, seconds: 3.1 },
				{ model: 'NDLkotenOCR-Lite', readings: 0, letters: 0, cer: null, seconds: 3.4 },
				{ model: 'Tesseract: Traditional Chinese', readings: 0, letters: 0, cer: null, seconds: 0.9 },
			]
		},
		{
			id: 'guodianPaddleTurned', image: 'Turned a quarter left', segmentation: 'PP-OCRv6 Line Detection', recognition: 'PP-OCRv6_medium_rec; NDLkotenOCR-Lite; Tesseract: Traditional Chinese', lines_found: 12, readings: 12, letters: 255, cer_min: 84.8, cer_max: 90.3, detection_seconds: 2, models: [
				{ model: 'PP-OCRv6_medium_rec', readings: 10, letters: 165, cer: 84.8, seconds: 4 },
				{ model: 'NDLkotenOCR-Lite', readings: 12, letters: 255, cer: 89.4, seconds: 0.8 },
				{ model: 'Tesseract: Traditional Chinese', readings: 7, letters: 124, cer: 90.3, seconds: 1.8 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'guodian',
		part: 'A few slips',
		note: 'Each reading of 8 characters or more matched to the passage of the text of the slips closest to it. The models read the characters of today, and the slips are written in the script of Chu: nearly all they read is wrong. A model fine-tuned on the script of the Warring States is needed. Turned a quarter left, the columns become lines, which Transcribe a Document does not do',
	})),
	// The Great Isaiah Scroll: the photograph of column 44 on Wikimedia Commons, read by Tesseract's Hebrew (heb) and Hebrew
	// script (script/Hebrew) models; each reading matched to the passage of columns 43 to 45 of the ETCBC transcription closest to it
	...[
		{
			id: 'isaiahBlla', segmentation: 'BLLA', lines_found: 21, readings: 18, letters: 645, cer_min: 56.9, cer_max: 81.7, detection_seconds: 5.9, models: [
				{ model: 'Tesseract: Hebrew', readings: 18, letters: 645, cer: 56.9, seconds: 0.2 },
				{ model: 'Tesseract: Hebrew Script', readings: 17, letters: 442, cer: 81.7, seconds: 0.7 },
			]
		},
		{
			id: 'isaiahPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 21, readings: 19, letters: 568, cer_min: 59.2, cer_max: 66.9, detection_seconds: 19.4, models: [
				{ model: 'Tesseract: Hebrew', readings: 19, letters: 568, cer: 59.2, seconds: 0.3 },
				{ model: 'Tesseract: Hebrew Script', readings: 18, letters: 534, cer: 66.9, seconds: 0.6 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'isaiah',
		part: 'Column 44, with Isaiah 53',
		image: 'As taken',
		recognition: 'Tesseract: Hebrew, Hebrew Script',
		note: 'Each reading of 8 letters or more matched to the passage of columns 43 to 45 of the transcription closest to it, letters only. Both models find the lines; Tesseract\'s models are of printed Hebrew, not of the scroll\'s hand',
	})),
	// The Gandharan Buddhist Scrolls: the British Library's photograph of a fragment, turned a quarter to the right
	...[
		{ id: 'gandharaBlla', segmentation: 'BLLA', lines_found: 199 },
		{ id: 'gandharaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 26 },
	].map(reading => ({
		...reading,
		document: 'gandhara',
		part: 'A fragment',
		image: 'Turned a quarter right',
		recognition: null, readings: null, letters: null, cer_min: null, cer_max: null,
		note: 'No model Seshat.jl ports reads Kharosthi: lines were found, not read. BLLA breaks the bark\'s cracks and fibres into many short lines; PP-OCRv6 Line Detection finds about the lines of writing',
	})),
	// The Bakhshali Manuscript: the photograph of a leaf on Wikimedia Commons
	...[
		{ id: 'bakhshaliBlla', segmentation: 'BLLA', lines_found: 0 },
		{ id: 'bakhshaliPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 8 },
	].map(reading => ({
		...reading,
		document: 'bakhshali',
		part: 'A leaf',
		image: 'As taken',
		recognition: null, readings: null, letters: null, cer_min: null, cer_max: null,
		note: 'No model Seshat.jl ports reads the Sharada script: lines were found, not read. BLLA finds none on the dark bark',
	})),
	// Codex Sinaiticus: the photograph of the end of John on Wikimedia Commons, read by Tesseract's Ancient Greek (grc), Modern
	// Greek (ell) and Greek script (script/Greek) models and by PP-OCRv6 [Medium]; each reading matched to the passage of John 21
	// in Scrivener's text (1894) on Greek Wikisource closest to it
	...[
		{
			id: 'sinaiticusBlla', segmentation: 'BLLA', lines_found: 196, readings: 179, letters: 2274, cer_min: 19.9, cer_max: 51.1, detection_seconds: 8.7, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 162, letters: 1980, cer: 46.8, seconds: 1.6 },
				{ model: 'Tesseract: Modern Greek', readings: 157, letters: 2118, cer: 51.1, seconds: 2.1 },
				{ model: 'Tesseract: Greek Script', readings: 170, letters: 2046, cer: 47.3, seconds: 2.2 },
				{ model: 'PP-OCRv6 [Medium]', readings: 179, letters: 2274, cer: 19.9, seconds: 38 },
			]
		},
		{
			id: 'sinaiticusPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 209, readings: 181, letters: 2381, cer_min: 25.3, cer_max: 47.2, detection_seconds: 11, models: [
				{ model: 'Tesseract: Ancient Greek', readings: 180, letters: 2381, cer: 37.9, seconds: 1.4 },
				{ model: 'Tesseract: Modern Greek', readings: 170, letters: 2253, cer: 47.2, seconds: 1.8 },
				{ model: 'Tesseract: Greek Script', readings: 181, letters: 2303, cer: 42.5, seconds: 1.8 },
				{ model: 'PP-OCRv6 [Medium]', readings: 180, letters: 2231, cer: 25.3, seconds: 45.4 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'sinaiticus',
		part: 'John 21, the end of the Gospel of John',
		image: 'As taken',
		recognition: 'Tesseract: Ancient Greek, Modern Greek, Greek Script; PP-OCRv6 [Medium]',
		note: 'Each reading of 8 letters or more matched to the passage of John 21 in Scrivener\'s text (1894) closest to it, both in capitals, letters only; the Latin and Cyrillic letters PP-OCRv6 [Medium] writes for Greek ones of the same shape counted as these, and the lunate sigma as \u03a3. Scrivener\'s text is not the codex\'s: where their spelling and wording differ, a right reading counts as an error. PP-OCRv6 [Medium] reads best',
	})),
	// The Birmingham Qur'an: the photograph of folio 1 recto on Wikimedia Commons, read by Tesseract's Arabic (ara) and Arabic
	// script (script/Arabic) models; each reading matched to the passage of Suras 18 to 20 closest to it, by the skeletons of the letters
	...[
		{
			id: 'birminghamBlla', segmentation: 'BLLA', lines_found: 36, readings: 24, letters: 448, cer_min: 51.3, cer_max: 75.5, detection_seconds: 5.9, models: [
				{ model: 'Tesseract: Arabic', readings: 24, letters: 448, cer: 51.3, seconds: 1 },
				{ model: 'Tesseract: Arabic Script', readings: 15, letters: 204, cer: 75.5, seconds: 1.2 },
			]
		},
		{
			id: 'birminghamPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 28, readings: 22, letters: 444, cer_min: 47.3, cer_max: 47.7, detection_seconds: 6, models: [
				{ model: 'Tesseract: Arabic', readings: 22, letters: 444, cer: 47.7, seconds: 0.8 },
				{ model: 'Tesseract: Arabic Script', readings: 21, letters: 351, cer: 47.3, seconds: 0.5 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'birmingham',
		part: 'Folio 1 recto',
		image: 'As taken',
		recognition: 'Tesseract: Arabic, Arabic Script',
		note: 'Each reading of 8 letters or more matched to the passage of Suras 18 to 20 closest to it, in the text quran.com gives, both written as the skeletons of their letters, without dots or vowels, as the manuscript writes few of them. Tesseract\'s models are of printed Arabic, not of the Hijazi hand',
	})),
	// The Sanaa Palimpsest: the photograph of folio 2 recto on Wikimedia Commons, its upper text, read by Tesseract's Arabic (ara)
	// and Arabic script (script/Arabic) models; each reading matched to the passage of Sura 2 closest to it, by the skeletons of the letters
	...[
		{
			id: 'sanaaBlla', segmentation: 'BLLA', lines_found: 61, readings: 12, letters: 139, cer_min: 38.8, cer_max: 100, detection_seconds: 4.3, models: [
				{ model: 'Tesseract: Arabic', readings: 12, letters: 139, cer: 38.8, seconds: 1 },
				{ model: 'Tesseract: Arabic Script', readings: 4, letters: 40, cer: 100, seconds: 0.8 },
			]
		},
		{
			id: 'sanaaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 5, readings: 2, letters: 28, cer_min: 35.7, cer_max: 36.4, detection_seconds: 1.4, models: [
				{ model: 'Tesseract: Arabic', readings: 2, letters: 28, cer: 35.7, seconds: 0.2 },
				{ model: 'Tesseract: Arabic Script', readings: 2, letters: 22, cer: 36.4, seconds: 0.1 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'sanaa',
		part: 'Folio 2 recto, its upper text',
		image: 'As taken',
		recognition: 'Tesseract: Arabic, Arabic Script',
		note: 'Each reading of 8 letters or more matched to the passage of Sura 2 closest to it, both written as the skeletons of their letters, without dots or vowels. Few readings are that long, and a short one finds a close passage in a long sura easily: the rates flatter them. The lower text, under ultraviolet light, was not read',
	})),
	// The Diamond Sutra: the British Library's photograph of its frontispiece and first columns, read as it was taken, in columns,
	// and turned a quarter to the left, so that its columns are lines; each reading matched to the passage of Kumarajiva's
	// translation on Chinese Wikisource closest to it
	...[
		{
			id: 'diamondSutraBlla', image: 'As taken', segmentation: 'BLLA', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 200, readings: 0, letters: 0, cer_min: null, cer_max: null, detection_seconds: 12.2, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 0, letters: 0, cer: null, seconds: 13.9 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 0, letters: 0, cer: null, seconds: 3.2 },
			]
		},
		{
			id: 'diamondSutraPaddle', image: 'As taken', segmentation: 'PP-OCRv6 Line Detection', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 28, readings: 7, letters: 114, cer_min: 32.5, cer_max: 79.8, detection_seconds: 7.8, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 7, letters: 114, cer: 32.5, seconds: 2.2 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 6, letters: 89, cer: 79.8, seconds: 0.5 },
			]
		},
		{
			id: 'diamondSutraKoten', image: 'As taken', segmentation: 'NDLkotenOCR-Lite Layout', recognition: 'NDLkotenOCR-Lite; Tesseract: Traditional Chinese, Vertical', lines_found: 16, readings: 11, letters: 180, cer_min: 51.1, cer_max: 79.9, detection_seconds: 1.2, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 11, letters: 180, cer: 51.1, seconds: 1.1 },
				{ model: 'Tesseract: Traditional Chinese, Vertical', readings: 10, letters: 154, cer: 79.9, seconds: 0.4 },
			]
		},
		{
			id: 'diamondSutraBllaTurned', image: 'Turned a quarter left', segmentation: 'BLLA', recognition: 'PP-OCRv6_medium_rec; NDLkotenOCR-Lite; Tesseract: Traditional Chinese', lines_found: 164, readings: 7, letters: 118, cer_min: 25.8, cer_max: 85.5, detection_seconds: 3.9, models: [
				{ model: 'PP-OCRv6_medium_rec', readings: 6, letters: 97, cer: 25.8, seconds: 10.2 },
				{ model: 'NDLkotenOCR-Lite', readings: 7, letters: 118, cer: 41.5, seconds: 9.5 },
				{ model: 'Tesseract: Traditional Chinese', readings: 4, letters: 55, cer: 85.5, seconds: 3 },
			]
		},
		{
			id: 'diamondSutraPaddleTurned', image: 'Turned a quarter left', segmentation: 'PP-OCRv6 Line Detection', recognition: 'PP-OCRv6_medium_rec; NDLkotenOCR-Lite; Tesseract: Traditional Chinese', lines_found: 27, readings: 6, letters: 108, cer_min: 18.9, cer_max: 89.6, detection_seconds: 6.3, models: [
				{ model: 'PP-OCRv6_medium_rec', readings: 6, letters: 106, cer: 18.9, seconds: 1.8 },
				{ model: 'NDLkotenOCR-Lite', readings: 6, letters: 108, cer: 36.1, seconds: 2 },
				{ model: 'Tesseract: Traditional Chinese', readings: 4, letters: 67, cer: 89.6, seconds: 0.8 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'diamondSutra',
		part: 'The frontispiece and the first columns',
		note: 'Each reading of 8 characters or more matched to the passage of the sutra closest to it. As the scroll stands, NDLkotenOCR-Lite reads best, on the columns PP-OCRv6 Line Detection finds; turned a quarter left, so that its columns are lines, which Transcribe a Document does not do, PP-OCRv6_medium_rec reads best. The invocations before the sutra are not in the text it is measured against',
	})),
	// Domesday Book: Open Domesday's image of the first page of Bedfordshire, read by CATMuS Medieval, Tesseract's Latin (lat)
	// and TRIDIS v2
	...[
		{
			id: 'domesdayBlla', segmentation: 'BLLA', recognition: 'CATMuS Medieval; Tesseract: Latin; TRIDIS v2', lines_found: 105, readings: 104, letters: 3219, detection_seconds: 5.1, models: [
				{ model: 'CATMuS Medieval', readings: 104, letters: 2777, cer: null, seconds: 4.4 },
				{ model: 'Tesseract: Latin', readings: 101, letters: 1946, cer: null, seconds: 1 },
				{ model: 'TRIDIS v2', readings: 104, letters: 3219, cer: null, seconds: 226.4 },
			]
		},
		{
			id: 'domesdayPaddle', segmentation: 'PP-OCRv6 Line Detection', recognition: 'CATMuS Medieval; Tesseract: Latin', lines_found: 101, readings: 100, letters: 2774, detection_seconds: 26.4, models: [
				{ model: 'CATMuS Medieval', readings: 100, letters: 2774, cer: null, seconds: 5.6 },
				{ model: 'Tesseract: Latin', readings: 98, letters: 2167, cer: null, seconds: 1.3 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'domesday',
		part: 'The first page of Bedfordshire',
		image: 'As taken',
		cer_min: null, cer_max: null,
		note: 'No open text of the Latin to measure the readings against: no error rate. CATMuS Medieval writes the abbreviations as they stand; TRIDIS v2 expands them',
	})),
	// The Genji Monogatari Emaki: the plate of a text sheet of the Hashihime chapter on Wikimedia Commons, read as it stands, in
	// columns from the right, by NDLkotenOCR-Lite and Tesseract's vertical Japanese (jpn_vert); each reading matched to the
	// passage of the Hashihime chapter on Japanese Wikisource closest to it
	...[
		{
			id: 'genjiBlla', segmentation: 'BLLA', lines_found: 119, readings: 0, letters: 0, cer_min: null, cer_max: null, detection_seconds: 14.2, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 0, letters: 0, cer: null, seconds: 7.1 },
				{ model: 'Tesseract: Japanese, Vertical', readings: 0, letters: 0, cer: null, seconds: 1.6 },
			]
		},
		{
			id: 'genjiPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 8, readings: 7, letters: 101, cer_min: 50, cer_max: 57.4, detection_seconds: 30.2, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 7, letters: 101, cer: 57.4, seconds: 0.8 },
				{ model: 'Tesseract: Japanese, Vertical', readings: 1, letters: 8, cer: 50, seconds: 0.6 },
			]
		},
		{
			id: 'genjiKoten', segmentation: 'NDLkotenOCR-Lite Layout', lines_found: 20, readings: 20, letters: 283, cer_min: 53.4, cer_max: 75.8, detection_seconds: 1.3, models: [
				{ model: 'NDLkotenOCR-Lite', readings: 20, letters: 283, cer: 53.4, seconds: 1.5 },
				{ model: 'Tesseract: Japanese, Vertical', readings: 3, letters: 33, cer: 75.8, seconds: 1.6 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'genji',
		part: 'A text sheet of the Hashihime chapter',
		image: 'As taken',
		recognition: 'NDLkotenOCR-Lite; Tesseract: Japanese, Vertical',
		note: 'Each reading of 8 characters or more matched to the passage of the chapter closest to it. The edition writes in kanji much that the scroll writes in kana, and in kana of today what the scroll writes in hentaigana: a right reading of the scroll often counts as an error. NDLkotenOCR-Lite, a model of classical Japanese books, reads the kana of the scroll; BLLA breaks its scattered columns into short pieces, and PP-OCRv6 Line Detection finds few of them, where NDLkotenOCR-Lite\'s layout model finds nearly all',
	})),
	// The Gutenberg Bible: the Staatsbibliothek zu Berlin's image of the beginning of Genesis, read by CATMuS-Print [Large],
	// CATMuS Medieval and Tesseract's Latin (lat); each reading matched to the passage of Genesis in the Clementine Vulgate closest to it
	...[
		{
			id: 'gutenbergBlla', segmentation: 'BLLA', lines_found: 82, readings: 80, letters: 2378, cer_min: 20.6, cer_max: 55.4, detection_seconds: 5.1, models: [
				{ model: 'CATMuS-Print [Large]', readings: 80, letters: 2318, cer: 47.4, seconds: 2.6 },
				{ model: 'CATMuS Medieval', readings: 80, letters: 2378, cer: 20.6, seconds: 2.9 },
				{ model: 'Tesseract: Latin', readings: 80, letters: 2080, cer: 55.4, seconds: 1 },
			]
		},
		{
			id: 'gutenbergPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 81, readings: 80, letters: 2384, cer_min: 20.4, cer_max: 52.9, detection_seconds: 30.2, models: [
				{ model: 'CATMuS-Print [Large]', readings: 80, letters: 2328, cer: 45.8, seconds: 2 },
				{ model: 'CATMuS Medieval', readings: 80, letters: 2384, cer: 20.4, seconds: 3.7 },
				{ model: 'Tesseract: Latin', readings: 80, letters: 2113, cer: 52.9, seconds: 0.9 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'gutenberg',
		part: 'Volume 1, folio 5 recto: Genesis 1',
		image: 'As taken',
		recognition: 'CATMuS-Print [Large]; CATMuS Medieval; Tesseract: Latin',
		note: 'Each reading of 8 letters or more matched to the passage of Genesis in the Clementine Vulgate closest to it, both in capitals, letters only, u and v, i and j, and \u00e6, \u0153 and e counted alike. Gutenberg\'s type imitates the textualis of manuscripts, with its abbreviations, which the Vulgate\'s text expands: CATMuS Medieval, a model of manuscripts, reads it best',
	})),
	// Dante's Commedia: the photograph of Plut. 90 sup. 125 on Wikimedia Commons, read by CATMuS Medieval, Tesseract's Italian
	// (ita) and old Italian (ita_old) and TRIDIS v2; each reading matched to the passage of Paradiso XXXIII on Italian Wikisource closest to it
	...[
		{
			id: 'danteBlla', segmentation: 'BLLA', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian; TRIDIS v2', lines_found: 62, readings: 60, letters: 1732, cer_min: 17.9, cer_max: 48, detection_seconds: 14.3, models: [
				{ model: 'CATMuS Medieval', readings: 60, letters: 1666, cer: 17.9, seconds: 2.3 },
				{ model: 'Tesseract: Italian', readings: 51, letters: 1021, cer: 48, seconds: 0.8 },
				{ model: 'Tesseract: Old Italian', readings: 53, letters: 1047, cer: 44.5, seconds: 1 },
				{ model: 'TRIDIS v2', readings: 60, letters: 1732, cer: 19.1, seconds: 104.6 },
			]
		},
		{
			id: 'dantePaddle', segmentation: 'PP-OCRv6 Line Detection', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian', lines_found: 62, readings: 60, letters: 1670, cer_min: 17.3, cer_max: 44.1, detection_seconds: 56.6, models: [
				{ model: 'CATMuS Medieval', readings: 60, letters: 1670, cer: 17.3, seconds: 3.4 },
				{ model: 'Tesseract: Italian', readings: 60, letters: 1457, cer: 44.1, seconds: 0.8 },
				{ model: 'Tesseract: Old Italian', readings: 60, letters: 1452, cer: 39.5, seconds: 1.4 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'dante',
		part: 'The end of Paradiso XXXIII and the colophon',
		image: 'As taken',
		note: 'Each reading of 8 letters or more matched to the passage of the canto closest to it, both in capitals, letters only, u and v, i and j counted alike; the scribe\'s abbreviations and spellings, and the colophon, which the canto does not hold, count as errors. CATMuS Medieval reads best',
	})),
	// Petrarch's Canzoniere: the Vatican Library's image of folio 1 recto of Vat. lat. 3195, read by CATMuS Medieval, Tesseract's
	// Italian (ita) and old Italian (ita_old) and TRIDIS v2; each reading matched to the passage of the Petrarchive's diplomatic
	// transcription of folios 1 recto and verso closest to it
	...[
		{
			id: 'petrarchBlla', segmentation: 'BLLA', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian; TRIDIS v2', lines_found: 48, readings: 44, letters: 1662, cer_min: 17.7, cer_max: 55.1, detection_seconds: 7.6, models: [
				{ model: 'CATMuS Medieval', readings: 42, letters: 1653, cer: 17.7, seconds: 3.1 },
				{ model: 'Tesseract: Italian', readings: 13, letters: 189, cer: 54, seconds: 1.2 },
				{ model: 'Tesseract: Old Italian', readings: 13, letters: 196, cer: 55.1, seconds: 1.4 },
				{ model: 'TRIDIS v2', readings: 44, letters: 1662, cer: 23.8, seconds: 107.7 },
			]
		},
		{
			id: 'petrarchPaddle', segmentation: 'PP-OCRv6 Line Detection', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian', lines_found: 37, readings: 31, letters: 1621, cer_min: 19.5, cer_max: 53, detection_seconds: 20.8, models: [
				{ model: 'CATMuS Medieval', readings: 31, letters: 1621, cer: 19.5, seconds: 3.6 },
				{ model: 'Tesseract: Italian', readings: 31, letters: 1426, cer: 53, seconds: 1.3 },
				{ model: 'Tesseract: Old Italian', readings: 31, letters: 1458, cer: 47.1, seconds: 1.1 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'petrarch',
		part: 'Folio 1 recto',
		image: 'As taken',
		note: 'Each reading of 8 letters or more matched to the passage of the diplomatic transcription closest to it, its abbreviations kept, both in capitals, letters only, u and v, i and j counted alike. CATMuS Medieval reads best; PP-OCRv6 Line Detection finds fewer lines than BLLA',
	})),
	// The Decameron: the Staatsbibliothek zu Berlin's image of folio 1 recto of Hamilton 90, read by CATMuS Medieval, Tesseract's
	// Italian (ita) and old Italian (ita_old) and TRIDIS v2; each reading matched to the passage of the Proem on Italian Wikisource closest to it
	...[
		{
			id: 'decameronBlla', segmentation: 'BLLA', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian; TRIDIS v2', lines_found: 111, readings: 90, letters: 2285, cer_min: 36.2, cer_max: 47.1, detection_seconds: 4.3, models: [
				{ model: 'CATMuS Medieval', readings: 76, letters: 1988, cer: 36.2, seconds: 3.1 },
				{ model: 'Tesseract: Italian', readings: 14, letters: 136, cer: 47.1, seconds: 1.9 },
				{ model: 'Tesseract: Old Italian', readings: 17, letters: 160, cer: 41.2, seconds: 1.9 },
				{ model: 'TRIDIS v2', readings: 90, letters: 2285, cer: 36.2, seconds: 190 },
			]
		},
		{
			id: 'decameronPaddle', segmentation: 'PP-OCRv6 Line Detection', recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian', lines_found: 112, readings: 86, letters: 2362, cer_min: 40.7, cer_max: 55.1, detection_seconds: 6.2, models: [
				{ model: 'CATMuS Medieval', readings: 86, letters: 2362, cer: 40.7, seconds: 5.6 },
				{ model: 'Tesseract: Italian', readings: 84, letters: 2041, cer: 55.1, seconds: 1.7 },
				{ model: 'Tesseract: Old Italian', readings: 82, letters: 1837, cer: 52.9, seconds: 1.7 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'decameron',
		part: 'Folio 1 recto, the beginning of the Proem',
		image: 'As taken',
		note: 'Each reading of 8 letters or more matched to the passage of the Proem closest to it, both in capitals, letters only, u and v, i and j counted alike. The notes of later hands in the margins, which the Proem does not hold, and Boccaccio\'s abbreviations count as errors. CATMuS Medieval and TRIDIS v2 read best',
	})),
	// The Tres Riches Heures: the photographs of the calendar, January to December, and of folios 14 verso to 23 verso on Wikimedia
	// Commons, 27 pages, read by CATMuS Medieval and Tesseract's Latin (lat); lines, readings and letters summed over the pages
	...[
		{
			id: 'berryBlla', segmentation: 'BLLA', lines_found: 816, readings: 513, letters: 9089, detection_seconds: 86.1, models: [
				{ model: 'CATMuS Medieval', readings: 513, letters: 9089, cer: null, seconds: 14.9 },
				{ model: 'Tesseract: Latin', readings: 481, letters: 6713, cer: null, seconds: 6.6 },
			]
		},
		{
			id: 'berryPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 889, readings: 530, letters: 9276, detection_seconds: 457.2, models: [
				{ model: 'CATMuS Medieval', readings: 530, letters: 9276, cer: null, seconds: 22.5 },
				{ model: 'Tesseract: Latin', readings: 498, letters: 6862, cer: null, seconds: 8.9 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'berry',
		part: 'The calendar, January to December, and folios 14 verso to 23 verso: 27 pages',
		image: 'As taken',
		recognition: 'CATMuS Medieval; Tesseract: Latin',
		cer_min: null, cer_max: null,
		note: 'No open transcription of its text to measure the readings against: no error rate. The months carry only a few words in their arches, from 12 to 36 letters read on a page; the pages of prayers, folios 17 verso to 23 verso, about 800 each. CATMuS Medieval reads the most letters',
	})),
	// Leonardo's Codex Arundel: the British Library's image of the opening ff. 24v-21r, turned over so that its mirror writing
	// reads from left to right, read by CATMuS Medieval and Tesseract's Italian (ita) and old Italian (ita_old)
	...[
		{
			id: 'arundelBlla', segmentation: 'BLLA', lines_found: 35, readings: 31, letters: 1267, detection_seconds: 6.4, models: [
				{ model: 'CATMuS Medieval', readings: 31, letters: 1267, cer: null, seconds: 1.8 },
				{ model: 'Tesseract: Italian', readings: 26, letters: 566, cer: null, seconds: 1.1 },
				{ model: 'Tesseract: Old Italian', readings: 25, letters: 583, cer: null, seconds: 0.8 },
			]
		},
		{
			id: 'arundelPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 33, readings: 31, letters: 1260, detection_seconds: 9.7, models: [
				{ model: 'CATMuS Medieval', readings: 31, letters: 1260, cer: null, seconds: 2 },
				{ model: 'Tesseract: Italian', readings: 31, letters: 1024, cer: null, seconds: 0.6 },
				{ model: 'Tesseract: Old Italian', readings: 31, letters: 1058, cer: null, seconds: 0.7 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'arundel',
		part: 'Folio 24 verso, with folio 21 recto, blank, beside it',
		image: 'Turned over',
		recognition: 'CATMuS Medieval; Tesseract: Italian, Old Italian',
		cer_min: null, cer_max: null,
		note: 'No open transcription to measure the readings against: no error rate. Turned over, Leonardo\'s mirror writing reads from left to right, as Transcribe a Document turns it with Mirror Writing; CATMuS Medieval reads the most letters, many words whole, as il quale serue and dachalafatare in qualunche parte deluiaggo',
	})),
	// Palladio's I quattro libri: page 18 of book 2 of the edition of 1570 on the Internet Archive, read by CATMuS-Print [Large] and
	// Tesseract's Italian (ita) and old Italian (ita_old); each reading matched to the passage of book 2, chapter 3, of the
	// edition of 1790 on Italian Wikisource closest to it
	...[
		{
			id: 'palladioBlla', segmentation: 'BLLA', lines_found: 21, readings: 19, letters: 1378, cer_min: 3, cer_max: 7.8, detection_seconds: 3.7, models: [
				{ model: 'CATMuS-Print [Large]', readings: 19, letters: 1378, cer: 3, seconds: 1.9 },
				{ model: 'Tesseract: Italian', readings: 19, letters: 1374, cer: 7.8, seconds: 0.9 },
				{ model: 'Tesseract: Old Italian', readings: 19, letters: 1377, cer: 4.9, seconds: 0.7 },
			]
		},
		{
			id: 'palladioPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 21, readings: 19, letters: 1379, cer_min: 3, cer_max: 8.1, detection_seconds: 39, models: [
				{ model: 'CATMuS-Print [Large]', readings: 19, letters: 1378, cer: 3, seconds: 2.7 },
				{ model: 'Tesseract: Italian', readings: 19, letters: 1376, cer: 8.1, seconds: 0.7 },
				{ model: 'Tesseract: Old Italian', readings: 19, letters: 1379, cer: 4.3, seconds: 0.9 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'palladio',
		part: 'Book 2, page 18, on the Rotonda',
		image: 'As taken',
		recognition: 'CATMuS-Print [Large]; Tesseract: Italian, Old Italian',
		note: 'Each reading of 8 letters or more matched to the passage on the Rotonda in the edition of 1790 closest to it, both in capitals, letters only, u and v, i and j counted alike; where the two editions spell differently, a right reading counts as an error. CATMuS-Print [Large] reads best. Page 19, the woodcut of the Rotonda, was not read: its only words are the sizes of its rooms',
	})),
	// Shakespeare's First Folio: Miami University Libraries' image of the first page of The Tempest, read by CATMuS-Print [Large] and
	// Tesseract's English (eng) and Middle English (enm); each reading matched to the passage of the Internet Shakespeare Editions'
	// transcription of the page closest to it
	...[
		{
			id: 'firstFolioBlla', segmentation: 'BLLA', lines_found: 102, readings: 83, letters: 2683, cer_min: 2.1, cer_max: 32, detection_seconds: 15.4, models: [
				{ model: 'CATMuS-Print [Large]', readings: 83, letters: 2683, cer: 2.1, seconds: 5.2 },
				{ model: 'Tesseract: English', readings: 81, letters: 2420, cer: 20, seconds: 3.2 },
				{ model: 'Tesseract: Middle English', readings: 75, letters: 1922, cer: 32, seconds: 2.7 },
			]
		},
		{
			id: 'firstFolioPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 102, readings: 84, letters: 2679, cer_min: 0.9, cer_max: 7.3, detection_seconds: 49.9, models: [
				{ model: 'CATMuS-Print [Large]', readings: 84, letters: 2679, cer: 0.9, seconds: 3.7 },
				{ model: 'Tesseract: English', readings: 84, letters: 2652, cer: 7.3, seconds: 2.5 },
				{ model: 'Tesseract: Middle English', readings: 84, letters: 2660, cer: 5.2, seconds: 2.3 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'firstFolio',
		part: 'The Tempest, page 1',
		image: 'As taken',
		recognition: 'CATMuS-Print [Large]; Tesseract: English, Middle English',
		note: 'Each reading of 8 letters or more matched to the passage of the Internet Shakespeare Editions\' transcription of the page closest to it, both in capitals, letters only, u and v, i and j counted alike. CATMuS-Print [Large] reads the page nearly without error, best on the lines PP-OCRv6 Line Detection finds',
	})),
	// Sir Thomas More, Hand D: the facsimile of folio 9 recto on Wikimedia Commons, read by CATMuS Medieval, Tesseract's English
	// (eng) and Middle English (enm) and TRIDIS v2; each reading matched to the passage of Pollard et al.'s transcription of
	// the three pages closest to it
	...[
		{
			id: 'handDBlla', segmentation: 'BLLA', recognition: 'CATMuS Medieval; Tesseract: English, Middle English; TRIDIS v2', lines_found: 71, readings: 57, letters: 1771, cer_min: 43.8, cer_max: 59.6, detection_seconds: 3.8, models: [
				{ model: 'CATMuS Medieval', readings: 54, letters: 1771, cer: 59.6, seconds: 3 },
				{ model: 'Tesseract: English', readings: 12, letters: 118, cer: 50.8, seconds: 2.4 },
				{ model: 'Tesseract: Middle English', readings: 8, letters: 73, cer: 43.8, seconds: 1.9 },
				{ model: 'TRIDIS v2', readings: 57, letters: 1687, cer: 52.5, seconds: 163.5 },
			]
		},
		{
			id: 'handDPaddle', segmentation: 'PP-OCRv6 Line Detection', recognition: 'CATMuS Medieval; Tesseract: English, Middle English', lines_found: 56, readings: 49, letters: 1618, cer_min: 53.5, cer_max: 58.6, detection_seconds: 5.6, models: [
				{ model: 'CATMuS Medieval', readings: 49, letters: 1618, cer: 58.6, seconds: 3.3 },
				{ model: 'Tesseract: English', readings: 37, letters: 461, cer: 54, seconds: 2.9 },
				{ model: 'Tesseract: Middle English', readings: 40, letters: 523, cer: 53.5, seconds: 2.7 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'handD',
		part: 'Folio 9 recto',
		image: 'As taken',
		note: 'Each reading of 8 letters or more matched to the passage of the transcription closest to it, both in capitals, letters only, u and v, i and j counted alike; the transcription was taken from the Internet Archive\'s text of the book, which has errors of its own. No model Seshat.jl ports was trained on the English secretary hand: the lowest rates are of Tesseract\'s models, which read few lines, and of TRIDIS v2',
	})),
	// The Principia: Cambridge University Library's image of page 402 of Newton's copy, read by CATMuS-Print [Large], CATMuS
	// Medieval and Tesseract's Latin (lat); each reading matched to the passage of the Text Creation Partnership's text of the
	// page closest to it. Read with Seshat.jl 0.1.89 on 24 December 2026
	...[
		{
			id: 'principiaBlla', segmentation: 'BLLA', lines_found: 33, readings: 27, letters: 1257, cer_min: 5, cer_max: 27.5, detection_seconds: 3, models: [
				{ model: 'CATMuS-Print [Large]', readings: 27, letters: 1253, cer: 5, seconds: 0.8 },
				{ model: 'CATMuS Medieval', readings: 27, letters: 1257, cer: 7.5, seconds: 0.8 },
				{ model: 'Tesseract: Latin', readings: 27, letters: 1179, cer: 27.5, seconds: 0.4 },
			]
		},
		{
			id: 'principiaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 68, readings: 31, letters: 1283, cer_min: 4.5, cer_max: 20.9, detection_seconds: 6.6, models: [
				{ model: 'CATMuS-Print [Large]', readings: 28, letters: 1213, cer: 4.5, seconds: 2.9 },
				{ model: 'CATMuS Medieval', readings: 30, letters: 1283, cer: 9.4, seconds: 2 },
				{ model: 'Tesseract: Latin', readings: 31, letters: 1234, cer: 20.9, seconds: 1 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'principia',
		part: 'Page 402, Book III: the Hypotheses, which Newton struck out and changed to the Regulae Philosophandi and the Phaenomena',
		image: 'As taken',
		recognition: 'CATMuS-Print [Large]; CATMuS Medieval; Tesseract: Latin',
		note: 'Each reading of 8 letters or more matched to the passage of the page\'s printed text closest to it, both in capitals, letters only, u and v, i and j, and \u00e6, \u0153 and e counted alike. Newton\'s own words, written between the lines, are not in the text, and the words he struck out are, so that both add to the error rates. CATMuS-Print [Large] reads best, on the lines PP-OCRv6 Line Detection finds',
	})),
	// Omar Khayyam's Rubaiyat: Heron-Allen's plate of pages 51 and 52 of MS. Ouseley 140, read by Tesseract's Arabic (ara), Persian (fas) and
	// Arabic script (script/Arabic) models and by PP-OCRv6 [Medium]; each reading matched to the passage of the page's four quatrains closest to it
	...[
		{
			id: 'rubaiyatBlla', segmentation: 'BLLA', lines_found: 17, readings: 7, letters: 127, cer_min: 35.4, cer_max: 100, detection_seconds: 3.4, models: [
				{ model: 'Tesseract: Arabic', readings: 1, letters: 8, cer: 37.5, seconds: 0.3 },
				{ model: 'Tesseract: Persian', readings: 1, letters: 8, cer: 50, seconds: 0.1 },
				{ model: 'Tesseract: Arabic Script', readings: 1, letters: 11, cer: 100, seconds: 0.2 },
				{ model: 'PP-OCRv6 [Medium]', readings: 7, letters: 127, cer: 35.4, seconds: 1.2 },
			]
		},
		{
			id: 'rubaiyatPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 25, readings: 15, letters: 293, cer_min: 25.9, cer_max: 100, detection_seconds: 29.9, models: [
				{ model: 'Tesseract: Arabic', readings: 1, letters: 10, cer: 40, seconds: 0.8 },
				{ model: 'Tesseract: Persian', readings: 4, letters: 42, cer: 45.2, seconds: 0.2 },
				{ model: 'Tesseract: Arabic Script', readings: 1, letters: 21, cer: 100, seconds: 0.3 },
				{ model: 'PP-OCRv6 [Medium]', readings: 15, letters: 293, cer: 25.9, seconds: 2.2 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'rubaiyat',
		part: 'Pages 51 and 52, quatrains 101 to 104',
		image: 'As taken',
		recognition: 'Tesseract: Arabic, Persian, Arabic Script; PP-OCRv6 [Medium]',
		note: 'Each reading of 8 letters or more matched to the passage of the four quatrains closest to it, both written as the skeletons of their letters, without dots or vowels. The nasta\'liq of the page slants its words, and its lines are short: few readings reach 8 letters. PP-OCRv6 [Medium] reads best',
	})),
	// Ibn al-Farid's Khamriyya: the view of Arabe 3150 with the ode, read by Tesseract's Arabic (ara), Persian (fas) and Arabic script
	// (script/Arabic) models and by PP-OCRv6 [Medium]; each reading matched to the passage of the ode on Arabic Wikisource closest to it
	...[
		{
			id: 'khamriyyaBlla', segmentation: 'BLLA', lines_found: 38, readings: 38, letters: 1664, cer_min: 6.7, cer_max: 49.6, detection_seconds: 6.3, models: [
				{ model: 'Tesseract: Arabic', readings: 38, letters: 1302, cer: 46.2, seconds: 1.2 },
				{ model: 'Tesseract: Persian', readings: 38, letters: 1308, cer: 45.6, seconds: 0.4 },
				{ model: 'Tesseract: Arabic Script', readings: 38, letters: 1153, cer: 49.6, seconds: 0.7 },
				{ model: 'PP-OCRv6 [Medium]', readings: 38, letters: 1664, cer: 6.7, seconds: 10.3 },
			]
		},
		{
			id: 'khamriyyaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 40, readings: 38, letters: 1673, cer_min: 6.6, cer_max: 49.7, detection_seconds: 52.2, models: [
				{ model: 'Tesseract: Arabic', readings: 38, letters: 1326, cer: 47, seconds: 1.2 },
				{ model: 'Tesseract: Persian', readings: 38, letters: 1315, cer: 47.1, seconds: 0.4 },
				{ model: 'Tesseract: Arabic Script', readings: 38, letters: 1158, cer: 49.7, seconds: 0.6 },
				{ model: 'PP-OCRv6 [Medium]', readings: 38, letters: 1673, cer: 6.6, seconds: 10.6 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'khamriyya',
		part: 'The Khamriyya, on two facing pages',
		image: 'As taken',
		recognition: 'Tesseract: Arabic, Persian, Arabic Script; PP-OCRv6 [Medium]',
		note: 'Each reading of 8 letters or more matched to the passage of the ode closest to it, both written as the skeletons of their letters, without dots or vowels. PP-OCRv6 [Medium] reads the clear naskh of the copy nearly without error; Tesseract\'s models misread about half its letters',
	})),
	// Saadi's Gulistan: the first page of Prince Baysunghur's Gulistan, Per 119, read by Tesseract's Arabic (ara), Persian (fas) and Arabic
	// script (script/Arabic) models and by PP-OCRv6 [Medium]; each reading matched to the passage of the Gulistan's preface on Persian Wikisource closest to it
	...[
		{
			id: 'gulistanBlla', segmentation: 'BLLA', lines_found: 35, readings: 25, letters: 762, cer_min: 14.2, cer_max: 100, detection_seconds: 2.2, models: [
				{ model: 'Tesseract: Arabic', readings: 13, letters: 183, cer: 45.9, seconds: 0.8 },
				{ model: 'Tesseract: Persian', readings: 3, letters: 38, cer: 44.7, seconds: 0.3 },
				{ model: 'Tesseract: Arabic Script', readings: 4, letters: 45, cer: 100, seconds: 0.6 },
				{ model: 'PP-OCRv6 [Medium]', readings: 25, letters: 762, cer: 14.2, seconds: 5.2 },
			]
		},
		{
			id: 'gulistanPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 25, readings: 24, letters: 801, cer_min: 12.5, cer_max: 48.1, detection_seconds: 9.5, models: [
				{ model: 'Tesseract: Arabic', readings: 15, letters: 268, cer: 48.1, seconds: 0.9 },
				{ model: 'Tesseract: Persian', readings: 19, letters: 324, cer: 47.5, seconds: 0.3 },
				{ model: 'Tesseract: Arabic Script', readings: 13, letters: 176, cer: 44.9, seconds: 0.4 },
				{ model: 'PP-OCRv6 [Medium]', readings: 24, letters: 801, cer: 12.5, seconds: 4.5 },
			]
		},
	].map(reading => ({
		...reading,
		document: 'gulistan',
		part: 'Folio 1 verso, the beginning of the preface',
		image: 'As taken',
		recognition: 'Tesseract: Arabic, Persian, Arabic Script; PP-OCRv6 [Medium]',
		note: 'Each reading of 8 letters or more matched to the passage of the preface closest to it, both written as the skeletons of their letters, without dots or vowels. The words written in the margin are not in the preface: their readings count as errors. PP-OCRv6 [Medium] reads best, on the lines PP-OCRv6 Line Detection finds',
	})),
];
