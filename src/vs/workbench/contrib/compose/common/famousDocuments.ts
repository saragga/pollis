/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Famous documents to transcribe, and what the models Seshat.jl ports read on them: the rows of the tables
// famous_documents and document_readings of PollisATR.duckdb, which Pollis writes again each time it opens the database
// (askPollisMain.ts) and the Famous Documents page (famousDocumentsPage.ts) reads. Every value comes from the holder's
// page, the work or the page its comment names, read on 10 December 2026; a value no source gives is null, shown as a dash.

/** The command that gives the tables of famous documents and their readings of PollisATR (`IAskPollisService.famousDocuments`). */
export const FAMOUS_DOCUMENTS_COMMAND_ID = '_pollis.atr.famousDocuments';

/** A row of PollisATR.famous_documents: a famous document, where it is and how it is written. */
export interface IFamousDocument {
	readonly id: string;
	readonly name: string;
	/** Its page at its holder, or a page about it. */
	readonly url: string;
	readonly date: string;
	/** The year it is sorted by, negative before the common era: the year of its date, or about the middle of its period. */
	readonly year: number;
	readonly held_by: string | null;
	readonly shelfmark: string | null;
	/** What it is written on: Stone, Parchment, Paper, Bamboo, Birch Bark. */
	readonly material: string | null;
	/** Carved, Handwritten or Printed. */
	readonly writing: readonly string[];
	/** Its scripts, by the names of the Scripts overview of ATR Models where it has them. */
	readonly scripts: readonly string[];
	readonly languages: readonly string[];
	/** Where its images can be seen or downloaded. */
	readonly images_url: string | null;
	readonly images_licence: string | null;
	/** Where an authoritative transcription of it is: an edition, or a site. */
	readonly transcription: string | null;
	readonly transcription_url: string | null;
	readonly about: string;
	/**
	 * The pages Transcribe a Document downloads into the folder its Step 1 names (`example_inputs.page`, in data/examples
	 * of the Pollis Cabinet), each checked by its SHA-1 checksum, or null when it opens no document.
	 */
	readonly example_pages: readonly IExamplePage[] | null;
	/** The values the Transcribe a Document page opens with for it, by the ids of its inputs: its pages, source, licence, language... */
	readonly example_inputs: Readonly<Record<string, string>> | null;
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
	/** The models that read them. */
	readonly recognition: string;
	readonly lines_found: number | null;
	/** The most readings of 8 letters or more that one of the recognition models gave. */
	readonly readings: number | null;
	/** The most letters those readings held. */
	readonly letters: number | null;
	/** The lowest and highest character error rates of the recognition models, in percent. */
	readonly cer_min: number | null;
	readonly cer_max: number | null;
	readonly note: string | null;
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
		id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', url: 'VARCHAR', date: 'VARCHAR', year: 'INTEGER', held_by: 'VARCHAR', shelfmark: 'VARCHAR', material: 'VARCHAR', writing: 'VARCHAR[]',
		scripts: 'VARCHAR[]', languages: 'VARCHAR[]', images_url: 'VARCHAR', images_licence: 'VARCHAR', transcription: 'VARCHAR', transcription_url: 'VARCHAR', about: 'VARCHAR',
		example_pages: 'JSON', example_inputs: 'JSON', notes: 'JSON',
	},
	document_readings: {
		id: 'VARCHAR PRIMARY KEY', document: 'VARCHAR', part: 'VARCHAR', image: 'VARCHAR', segmentation: 'VARCHAR', recognition: 'VARCHAR', lines_found: 'INTEGER',
		readings: 'INTEGER', letters: 'INTEGER', cer_min: 'DOUBLE', cer_max: 'DOUBLE', note: 'VARCHAR',
	},
} as const;

/** What each table holds, as its comment in the database says. */
export const FAMOUS_DOCUMENT_COMMENTS = {
	famous_documents: 'Famous documents to transcribe, one row each, written by Pollis from its sources each time it opens PollisATR: its name and page, its date and a year to sort by (negative before the common era), its holder and shelfmark, what it is written on, whether it is carved, handwritten or printed, its scripts and languages, where its images are and their licence, where an authoritative transcription of it is, what it is, the page images Transcribe a Document downloads, each with the name it is saved under, its address and its SHA-1 checksum (JSON), and the values the Transcribe a Document page opens with for it (JSON, by the ids of its inputs), and notes on these values (JSON, by column).',
	document_readings: 'What the models Seshat.jl ports read on the famous documents, one row for each image and model of line detection: its document (famous_documents.id), the part read, the image, the models that found and read the lines, the lines found, the most readings of 8 letters or more and the most letters in them that one recognition model gave, the lowest and highest character error rates of the recognition models (percent), and a note.',
} as const;

/** The documents, by their age. */
export const FAMOUS_DOCUMENTS: readonly IFamousDocument[] = [
	{
		// Wikipedia's page on the Guodian Chu Slips, which cites their edition by the Jingmen City Museum (1998)
		id: 'guodian', name: 'Guodian Laozi', url: 'https://en.wikipedia.org/wiki/Guodian_Chu_Slips', date: 'c. 300 BCE', year: -300, held_by: null, shelfmark: null,
		material: 'Bamboo', writing: ['Handwritten'], scripts: ['Chu Script'], languages: ['Chinese'],
		images_url: null, images_licence: null, transcription: 'Jingmen City Museum (1998), with photographs of the slips', transcription_url: null,
		about: 'The oldest known text of the Laozi, in three bundles of bamboo slips from tomb 1 at Guodian, excavated in 1993; its order and wording differ from the received text',
		example_pages: null, example_inputs: null,
		notes: {
			date: 'The tomb was closed before 278 BCE, when Qin took the region from Chu',
			held_by: 'Wikipedia gives the Hubei Provincial Museum',
			scripts: 'The script of the state of Chu in the Warring States period, before the Chinese script was unified; not in the Scripts overview of ATR Models',
		},
	},
	{
		// The British Museum's page; the Greek text of Greek Wikisource; the photograph of Wikimedia Commons the readings used
		id: 'rosetta', name: 'Rosetta Stone', url: 'https://www.britishmuseum.org/collection/object/Y_EA24', date: '196 BCE', year: -196, held_by: 'British Museum, London', shelfmark: 'EA 24',
		material: 'Stone', writing: ['Carved'], scripts: ['Egyptian Hieroglyphs', 'Egyptian Demotic', 'Greek'], languages: ['Egyptian', 'Ancient Greek'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Greek_Script_from_Rosetta_Stone_(36536697465).jpg', images_licence: 'CC0',
		transcription: 'The Greek text, on Greek Wikisource', transcription_url: 'https://el.wikisource.org/wiki/%CE%A3%CF%84%CE%AE%CE%BB%CE%B7_%CF%84%CE%B7%CF%82_%CE%A1%CE%BF%CE%B6%CE%AD%CF%84%CF%84%CE%B1%CF%82',
		about: 'A decree of the priests of Egypt in honour of Ptolemy V, carved three times: in hieroglyphs (14 lines remain), in Demotic (32 lines) and in Greek (54 lines)',
		example_pages: [{ file: 'Rosetta_Stone_Greek_1.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Greek_Script_from_Rosetta_Stone_%2836536697465%29.jpg', sha1: '47758846b603be24a397bf4f5d257b708c02a669' }],
		example_inputs: {
			page: 'rosetta_stone', imageSource: 'London, British Museum, EA 24, the Rosetta Stone: the middle of the first lines of its Greek text, photographed by Gary Todd',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Greek_Script_from_Rosetta_Stone_(36536697465).jpg', licence: 'cc0', language: 'grc', script: 'greek',
			direction: 'ltr', period: '196 BCE', material: 'stone', benchmark: 'no',
			// The lines found by PP-OCRv6_medium_det and read by Tesseract's model of Ancient Greek, the readings of the lowest error rate
			segmenter: 'paddle', recogniser: 'tesseract', tesseractLanguage: 'grc',
		},
		notes: { images_url: 'A photograph of the first lines of the Greek, one of many of the stone on Wikimedia Commons' },
	},
	{
		// The Israel Museum's Digital Dead Sea Scrolls
		id: 'isaiah', name: 'Great Isaiah Scroll', url: 'http://dss.collections.imj.org.il/isaiah', date: '2nd century BCE', year: -150, held_by: 'Israel Museum, Jerusalem', shelfmark: '1QIsa\u1d43',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hebrew'], languages: ['Hebrew'],
		images_url: 'http://dss.collections.imj.org.il/isaiah', images_licence: null, transcription: null, transcription_url: null,
		about: 'The book of Isaiah, whole, in 54 columns, the best preserved of the scrolls found at Qumran in 1947',
		example_pages: null, example_inputs: null,
		notes: { held_by: 'In the Shrine of the Book' },
	},
	{
		// The British Library's Kharosthi fragments, as the University of Washington describes them
		id: 'gandhara', name: 'Gandharan Buddhist Scrolls', url: 'https://asian.washington.edu/british-library-kharosthi-fragments', date: '1st century CE', year: 50, held_by: 'British Library, London', shelfmark: null,
		material: 'Birch Bark', writing: ['Handwritten'], scripts: ['Kharosthi'], languages: ['Gandhari'],
		images_url: null, images_licence: null, transcription: 'Salomon (1999), and the series Gandharan Buddhist Texts', transcription_url: 'https://gandhari.org',
		about: 'Twenty-nine fragments of birch-bark scrolls, acquired by the British Library in 1994, probably the oldest Buddhist manuscripts known',
		example_pages: null, example_inputs: null,
		notes: {
			images_url: 'Photographed by the Early Buddhist Manuscripts Project of the British Library and the University of Washington, copyright reserved',
			scripts: 'Not in the Scripts overview of ATR Models',
			transcription_url: 'The dictionary and catalogue of Gandhari texts of Baums and Glass',
		},
	},
	{
		// The Bodleian's announcement of 2017; Plofker et al. (2017)
		id: 'bakhshali', name: 'Bakhshali Manuscript', url: 'https://www.glam.ox.ac.uk/node/218481', date: '3rd\u201310th century', year: 300, held_by: 'Bodleian Library, Oxford', shelfmark: 'MS. Sansk. d. 14',
		material: 'Birch Bark', writing: ['Handwritten'], scripts: ['Sharada'], languages: ['Sanskrit'],
		images_url: null, images_licence: null, transcription: null, transcription_url: null,
		about: 'Seventy birch-bark leaves of a work of arithmetic, in which a dot stands for zero',
		example_pages: null, example_inputs: null,
		notes: {
			date: 'The radiocarbon dates of its leaves fall in at least three periods, from the 3rd to the 10th century; Plofker et al. (2017) take the latest to date the writing',
			scripts: 'Not in the Scripts overview of ATR Models',
		},
	},
	{
		// The Codex Sinaiticus Project
		id: 'sinaiticus', name: 'Codex Sinaiticus', url: 'https://codexsinaiticus.org/en/', date: '4th century', year: 350, held_by: 'British Library; Leipzig University Library; St Catherine\'s Monastery; National Library of Russia', shelfmark: 'Add MS 43725',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Greek'], languages: ['Ancient Greek'],
		images_url: 'https://codexsinaiticus.org/en/', images_licence: null, transcription: 'The Codex Sinaiticus Project, beside each page', transcription_url: 'https://codexsinaiticus.org/en/',
		about: 'One of the two oldest complete Bibles in Greek, written in majuscule in four columns to a page; its leaves, held in four places, are brought together online',
		example_pages: null, example_inputs: null,
		notes: { shelfmark: 'The British Library\'s part' },
	},
	{
		// The University of Birmingham's pages on the manuscript
		id: 'birmingham', name: 'Birmingham Qur\'an', url: 'https://www.birmingham.ac.uk/facilities/cadbury/birmingham-quran-mingana-collection/birmingham-quran/what-is', date: '568\u2013645 CE', year: 606,
		held_by: 'Cadbury Research Library, University of Birmingham', shelfmark: 'Islamic Arabic 1572a',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hijazi'], languages: ['Arabic'],
		images_url: null, images_licence: null, transcription: null, transcription_url: null,
		about: 'Two leaves, four pages, with parts of Suras 18 to 20, among the oldest manuscripts of the Qur\'an',
		example_pages: null, example_inputs: null,
		notes: {
			date: 'The parchment, by radiocarbon at 95.4% probability (Oxford Radiocarbon Accelerator Unit, 2014); the ink cannot be dated so',
			images_url: 'On the Cadbury Research Library\'s Flickr pages and in the Virtual Manuscript Room, as the University says',
		},
	},
	{
		// Wikipedia's page on the Sanaa manuscript; Sadeghi and Goudarzi (2012), Der Islam 87; Hilali (2017)
		id: 'sanaa', name: 'Sanaa Palimpsest', url: 'https://en.wikipedia.org/wiki/Sanaa_manuscript', date: '7th century', year: 650, held_by: 'House of Manuscripts, Sanaa', shelfmark: 'DAM 01-27.1',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Hijazi'], languages: ['Arabic'],
		images_url: null, images_licence: null, transcription: 'Sadeghi and Goudarzi (2012); Hilali (2017)', transcription_url: null,
		about: 'A palimpsest: its lower text, washed off and written over, differs from the standard text in the order of the suras and in its wording; the upper text follows the standard text. The lower text shows under ultraviolet light',
		example_pages: null, example_inputs: null,
		notes: {
			date: 'The lower text; the upper text is of the late 7th or early 8th century',
			images_url: 'Images under natural and ultraviolet light, made by an Italian and French team, underlie both editions; microfilms at the House of Manuscripts',
		},
	},
	{
		// Wikipedia's page on the Diamond Sutra; the British Library
		id: 'diamondSutra', name: 'Diamond Sutra', url: 'https://en.wikipedia.org/wiki/Diamond_Sutra', date: '868 CE', year: 868, held_by: 'British Library, London', shelfmark: 'Or.8210/P.2',
		material: 'Paper', writing: ['Printed'], scripts: ['Traditional Chinese'], languages: ['Chinese'],
		images_url: null, images_licence: null, transcription: null, transcription_url: null,
		about: 'A scroll printed from woodblocks, found in the Library Cave at Dunhuang: the earliest complete printed book that carries a date',
		example_pages: null, example_inputs: null,
		notes: { date: '11 May 868, by its colophon' },
	},
	{
		// Wikipedia's page on Domesday Book; Open Domesday
		id: 'domesday', name: 'Domesday Book', url: 'https://en.wikipedia.org/wiki/Domesday_Book', date: '1086', year: 1086, held_by: 'The National Archives, Kew', shelfmark: 'E 31',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://opendomesday.org', images_licence: null, transcription: null, transcription_url: null,
		about: 'The survey of England ordered by William I, in two volumes, Great and Little Domesday, in abbreviated Latin',
		example_pages: null, example_inputs: null,
		notes: { images_url: 'Images of Great Domesday, page by page, on Open Domesday' },
	},
	{
		// Wikipedia's page on Magna Carta; the British Library's image of Cotton MS Augustus II 106 on Wikimedia Commons;
		// the Latin text edited by Petrushevsky (1936) on Latin Wikisource
		id: 'magnaCarta', name: 'Magna Carta', url: 'https://en.wikipedia.org/wiki/Magna_Carta', date: '1215', year: 1215, held_by: 'British Library; Lincoln Cathedral; Salisbury Cathedral', shelfmark: 'Cotton MS Augustus II 106',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://commons.wikimedia.org/wiki/File:Magna_Carta_(British_Library_Cotton_MS_Augustus_II.106).jpg', images_licence: 'Public domain',
		transcription: 'The Latin text edited by Petrushevsky (1936), on Latin Wikisource', transcription_url: 'https://la.wikisource.org/wiki/Magna_Carta_(Petrushevskiy)',
		about: 'The charter King John sealed at Runnymede in 1215, of which four exemplars survive, each a single sheet of dense, abbreviated Latin',
		example_pages: [{ file: 'Magna_Carta_Cotton_Augustus_II_106.jpg', url: 'https://upload.wikimedia.org/wikipedia/commons/e/ee/Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg', sha1: '84511e11f8be8bfb46e17370421e036d58fb026c' }],
		example_inputs: {
			page: 'magna_carta', imageSource: 'London, British Library, Cotton MS Augustus II 106: Magna Carta, 1215, digitised by the British Library',
			sourceLink: 'https://commons.wikimedia.org/wiki/File:Magna_Carta_(British_Library_Cotton_MS_Augustus_II.106).jpg', licence: 'pdm', language: 'la', script: 'other',
			direction: 'ltr', period: '1215', material: 'parchment', benchmark: 'no',
			// The lines found by BLLA and read by CATMuS Medieval, the readings of the lowest error rate
			segmenter: 'default', recogniser: 'catmus',
		},
		notes: {
			held_by: 'The four exemplars of 1215: two in the British Library, one in each cathedral', shelfmark: 'One of the British Library\'s two; the other is Cotton Charter XIII 31A',
			images_url: 'The whole sheet, 7,200 by 4,800 pixels, digitised by the British Library',
			transcription: 'The text of the charter, its abbreviations expanded, not line by line of this exemplar',
		},
	},
	{
		// The Staatsbibliothek zu Berlin, through the Deutsche Digitale Bibliothek; Singleton (1974)
		id: 'decameron', name: 'Decameron, Boccaccio\'s Autograph', url: 'https://www.deutsche-digitale-bibliothek.de/searchresults?query=Ham.%2090%20Decameron', date: 'c. 1370', year: 1370,
		held_by: 'Staatsbibliothek zu Berlin', shelfmark: 'Hamilton 90',
		material: 'Parchment', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: 'https://www.deutsche-digitale-bibliothek.de/searchresults?query=Ham.%2090%20Decameron', images_licence: 'Public Domain Mark 1.0',
		transcription: 'Singleton (1974), a diplomatic and interpretive edition of Hamilton 90', transcription_url: null,
		about: 'The Decameron in Boccaccio\'s own hand, from his last years, in two columns',
		example_pages: null, example_inputs: null,
		notes: { images_url: 'Digitised by the Staatsbibliothek zu Berlin', images_licence: 'As the Deutsche Digitale Bibliothek gives it for the Staatsbibliothek\'s images; other photographs of the manuscript are in copyright' },
	},
	{
		// Wikipedia's page on the Gutenberg Bible; GutenbergDigital of the Goettingen State and University Library
		id: 'gutenberg', name: 'Gutenberg Bible', url: 'https://en.wikipedia.org/wiki/Gutenberg_Bible', date: 'c. 1454\u20131455', year: 1455, held_by: 'G\u00f6ttingen State and University Library', shelfmark: null,
		material: 'Parchment', writing: ['Printed'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'http://www.gutenbergdigital.de/', images_licence: null, transcription: null, transcription_url: null,
		about: 'The first major book printed in Europe with movable type, in two volumes, 42 lines to a column',
		example_pages: null, example_inputs: null,
		notes: { held_by: 'One of the copies that survive, the one GutenbergDigital shows' },
	},
	{
		// Codex Arundel in the British Library's catalogue
		id: 'arundel', name: 'Codex Arundel', url: 'https://searcharchives.bl.uk/catalog/040-002039546', date: 'c. 1478\u20131518', year: 1500, held_by: 'British Library, London', shelfmark: 'Arundel MS 263',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Latin'], languages: ['Italian'],
		images_url: null, images_licence: null, transcription: null, transcription_url: null,
		about: 'Leonardo da Vinci\'s notes and drawings, 283 paper leaves, mostly written from right to left in mirror writing',
		example_pages: null, example_inputs: null,
		notes: { images_url: 'Fully digitised, as its catalogue record says, on the British Library\'s Digitised Manuscripts' },
	},
	{
		// Wikipedia's page on the play Sir Thomas More
		id: 'handD', name: 'Sir Thomas More, Hand D', url: 'https://en.wikipedia.org/wiki/Sir_Thomas_More_(play)', date: 'c. 1600\u20131604', year: 1602, held_by: 'British Library, London', shelfmark: 'Harley MS 7368',
		material: 'Paper', writing: ['Handwritten'], scripts: ['Latin'], languages: ['English'],
		images_url: null, images_licence: null, transcription: null, transcription_url: null,
		about: 'Three pages of the manuscript of the play in a hand most scholars take to be Shakespeare\'s, the only literary manuscript thought to be in his hand',
		example_pages: null, example_inputs: null,
		notes: { date: 'The years most scholars give for the revisions' },
	},
	{
		// The Bodleian First Folio
		id: 'firstFolio', name: 'Shakespeare\'s First Folio', url: 'https://firstfolio.bodleian.ox.ac.uk/', date: '1623', year: 1623, held_by: 'Bodleian Library, Oxford', shelfmark: 'Arch. G c.7',
		material: 'Paper', writing: ['Printed'], scripts: ['Latin'], languages: ['English'],
		images_url: 'https://firstfolio.bodleian.ox.ac.uk/', images_licence: null, transcription: null, transcription_url: null,
		about: 'The first collected edition of Shakespeare\'s plays, 36 of them, 18 printed for the first time',
		example_pages: null, example_inputs: null,
		notes: { held_by: 'The Bodleian\'s copy, one of those that survive' },
	},
	{
		// Newton's annotated copy, in the Cambridge Digital Library
		id: 'principia', name: 'Principia Mathematica', url: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001', date: '1687', year: 1687, held_by: 'Cambridge University Library', shelfmark: 'Adv.b.39.1',
		material: 'Paper', writing: ['Printed', 'Handwritten'], scripts: ['Latin'], languages: ['Latin'],
		images_url: 'https://cudl.lib.cam.ac.uk/view/PR-ADV-B-00039-00001', images_licence: null, transcription: null, transcription_url: null,
		about: 'Newton\'s own copy of the first edition of the Philosophiae Naturalis Principia Mathematica, with his handwritten corrections in the margins',
		example_pages: null, example_inputs: null,
		notes: {},
	},
];

/** What the models Seshat.jl ports read, by document. */
export const DOCUMENT_READINGS: readonly IDocumentReading[] = [
	// The Rosetta Stone: the photograph of Wikimedia Commons, read as it was taken and with its shades inverted, the lines found
	// by BLLA or by PP-OCRv6's line detection, read by Tesseract's Ancient Greek (grc), Modern Greek (ell) and Greek script
	// (script/Greek) models; each reading of 8 letters or more matched to the passage of the 54 Greek lines of Greek Wikisource
	// closest to it, both in capitals, letters only
	...[
		{ id: 'rosettaBlla', image: 'As taken', segmentation: 'BLLA', lines_found: 102, readings: 7, letters: 71, cer_min: 46, cer_max: 50 },
		{ id: 'rosettaPaddle', image: 'As taken', segmentation: 'PP-OCRv6 Line Detection', lines_found: 7, readings: 2, letters: 18, cer_min: 37.5, cer_max: 44 },
		{ id: 'rosettaBllaInverted', image: 'Shades inverted', segmentation: 'BLLA', lines_found: 199, readings: 22, letters: 229, cer_min: 42, cer_max: 50 },
		{ id: 'rosettaPaddleInverted', image: 'Shades inverted', segmentation: 'PP-OCRv6 Line Detection', lines_found: 2, readings: 1, letters: 18, cer_min: 53, cer_max: 56 },
	].map(reading => ({
		...reading,
		document: 'rosetta',
		part: 'Greek, lines 1 to about 15',
		recognition: 'Tesseract: Ancient Greek, Modern Greek, Greek Script',
		note: 'Each reading of 8 letters or more matched to the passage of the Greek text closest to it, both in capitals, letters only. Too few letters were read for a reading of the stone: models of line detection and recognition fine-tuned on carved letters are needed',
	})),
];
	// Magna Carta: the British Library's image of Cotton MS Augustus II 106, the lines found by BLLA or by PP-OCRv6's line
	// detection, read by CATMuS Medieval, Tesseract's Latin (lat) and TRIDIS v2; each reading of 8 letters or more matched to
	// the passage of Petrushevsky's Latin text closest to it, both in capitals, letters only, marks taken off
	...[
		{ id: 'magnaCartaBlla', segmentation: 'BLLA', lines_found: 64, readings: 56, letters: 15588, cer_min: 46, cer_max: 65.4 },
		{ id: 'magnaCartaPaddle', segmentation: 'PP-OCRv6 Line Detection', lines_found: 29, readings: 24, letters: 6897, cer_min: 45, cer_max: 66 },
	].map(reading => ({
		...reading,
		document: 'magnaCarta',
		part: 'The whole sheet',
		image: 'As taken',
		recognition: 'CATMuS Medieval, Tesseract: Latin, TRIDIS v2',
		note: 'Each reading of 8 letters or more matched to the passage of the Latin text closest to it, both in capitals, letters only. CATMuS Medieval reads best; it keeps the abbreviations of the charter, which the edited text expands. PP-OCRv6 Line Detection joins neighbouring lines',
	})),
