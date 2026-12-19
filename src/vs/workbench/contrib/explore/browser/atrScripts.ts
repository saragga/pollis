/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { ICatalogueCell, ICatalogueOverview, ICatalogueOverviewRow, ICatalogueRow } from '../../model/browser/webviews/scaffoldCatalogue.js';

// The overview of Text Recognition Models by Script Type (atrModelsPage.ts): the scripts of the world, grouped by the kind of their writing system,
// each with the codes of the models of the table trained on lines in it, filled for those Seshat.jl ports, the number of the languages
// of Tesseract's models and of langdata_lstm's texts in it, and of the datasets of HTR-United in it; under Latin, its script families, as Derolez (2003) names the Gothic ones, Fraktur and Gaelic;
// under Arabic, the scripts of Arabic manuscripts, as Gacek (2009) names them; under Hiragana, the Hentaigana, and under Kanji,
// Kuzushiji, the cursive style of Japanese writing.

/** The script families of Latin script, and the Hentaigana and Kuzushiji of Japanese, as the overview and the models that record them name them. */
export function scriptFamilies() {
	return {
		caroline: localize('atrScripts.caroline', "Caroline"),
		praegothica: localize('atrScripts.praegothica', "Praegothica"),
		textualis: localize('atrScripts.textualis', "Textualis"),
		semitextualis: localize('atrScripts.semitextualis', "Semitextualis"),
		cursivaAntiquior: localize('atrScripts.cursivaAntiquior', "Cursiva Antiquior"),
		cursiva: localize('atrScripts.cursiva', "Cursiva"),
		hybrida: localize('atrScripts.hybrida', "Hybrida"),
		semihybrida: localize('atrScripts.semihybrida', "Semihybrida"),
		humanistica: localize('atrScripts.humanistica', "Humanistica"),
		hentaigana: localize('atrScripts.hentaigana', "Hentaigana"),
		kuzushiji: localize('atrScripts.kuzushiji', "Kuzushiji"),
	};
}

/**
 * A script of the overview: its code of ISO 15924, when it has one, its name, as the models' rows name it, its
 * direction, a word on it, and its datasets in HTR-United.
 */
interface IScript {
	/** Its code of ISO 15924 (its registry kept by the Unicode Consortium, unicode.org/iso15924, read on 11 December 2026). */
	readonly code?: string;
	readonly name: string;
	/** Its name in the overview, when not the one the rows know it by. */
	readonly title?: string;
	readonly direction: string;
	readonly hint?: string;
	readonly htrUnited?: number;
}

/**
 * The datasets of HTR-United in each script, by the ISO 15924 codes of its catalogue, htr-united.yml at commit 682d3eb of
 * 8 November 2026, read on 10 December 2026: Latf as Fraktur, Syrj and Syre as Syriac, Hant as Traditional Chinese.
 */
const HTR_UNITED: Readonly<Record<string, number>> = {
	Latin: 119, Greek: 12, Arabic: 5, Fraktur: 4, Devanagari: 2, Syriac: 2, Malayalam: 1, 'Traditional Chinese': 1, Hebrew: 1,
};

/**
 * The languages of the language models of tessdata_best in each script, their vertical models aside, each model with
 * a lexicon of its words: the script of most of the letters of its character set (its LSTM unicharset), read from each
 * file on 10 December 2026; Han as Simplified or Traditional Chinese by the model's name, and as Kanji, Hiragana and
 * Katakana for Japanese, whose kana its character set holds; German (Fraktur) as Latin and Fraktur. Cherokee and
 * Inuktitut, in Canadian Aboriginal Syllabics, are left out, as their scripts are.
 */
const TESSERACT_LANGUAGES: Readonly<Record<string, readonly string[]>> = {
	Arabic: ['Arabic', 'Persian', 'Pashto', 'Sindhi', 'Uyghur', 'Urdu'],
	Armenian: ['Armenian'],
	Bengali: ['Assamese', 'Bengali'],
	Burmese: ['Burmese'],
	Cyrillic: ['Azerbaijani (Cyrillic)', 'Belarusian', 'Bulgarian', 'Kazakh', 'Kyrgyz', 'Macedonian', 'Mongolian', 'Russian', 'Serbian', 'Tajik', 'Ukrainian', 'Uzbek (Cyrillic)'],
	Devanagari: ['Hindi', 'Marathi', 'Nepali', 'Sanskrit'],
	Ethiopic: ['Amharic', 'Tigrinya'],
	Fraktur: ['German (Fraktur)'],
	Georgian: ['Georgian', 'Old Georgian'],
	Greek: ['Greek', 'Ancient Greek'],
	Gujarati: ['Gujarati'],
	Gurmukhi: ['Punjabi'],
	Hangul: ['Korean'],
	Hebrew: ['Hebrew', 'Yiddish'],
	Hiragana: ['Japanese'],
	Kanji: ['Japanese'],
	Kannada: ['Kannada'],
	Katakana: ['Japanese'],
	Khmer: ['Khmer'],
	Lao: ['Lao'],
	Latin: ['Afrikaans', 'Azerbaijani', 'Bosnian', 'Breton', 'Catalan', 'Cebuano', 'Czech', 'Corsican', 'Welsh', 'Danish', 'German', 'German (Fraktur)', 'English', 'Middle English', 'Esperanto', 'Estonian', 'Basque', 'Faroese', 'Filipino', 'Finnish', 'French', 'Middle French', 'Western Frisian', 'Scottish Gaelic', 'Irish', 'Galician', 'Haitian Creole', 'Croatian', 'Hungarian', 'Indonesian', 'Icelandic', 'Italian', 'Old Italian', 'Javanese', 'Northern Kurdish', 'Latin', 'Latvian', 'Lithuanian', 'Luxembourgish', 'Maltese', 'Maori', 'Malay', 'Dutch', 'Norwegian', 'Occitan', 'Polish', 'Portuguese', 'Quechua', 'Romanian', 'Slovak', 'Slovenian', 'Spanish', 'Old Spanish', 'Albanian', 'Serbian (Latin)', 'Sundanese', 'Swahili', 'Swedish', 'Tatar', 'Tongan', 'Turkish', 'Uzbek', 'Vietnamese', 'Yoruba'],
	Malayalam: ['Malayalam'],
	Odia: ['Odia'],
	'Simplified Chinese': ['Chinese (Simplified)'],
	Sinhala: ['Sinhala'],
	Syriac: ['Syriac'],
	Tamil: ['Tamil'],
	Telugu: ['Telugu'],
	Thaana: ['Dhivehi'],
	Thai: ['Thai'],
	Tibetan: ['Tibetan', 'Dzongkha'],
	'Traditional Chinese': ['Chinese (Traditional)'],
};

/**
 * The languages of Tesseract's models of tessdata, beyond those of tessdata_best, each with an LSTM network and its
 * lexicon, as the table of contents of its file says: Tagalog (tgl), read on 10 December 2026. Its other files beyond
 * tessdata_best's, dan_frak, deu_frak and slk_frak, hold only Tesseract's legacy engine, without an LSTM network.
 */
const TESSDATA_ONLY: Readonly<Record<string, readonly string[]>> = {
	Latin: ['Tagalog'],
};

/**
 * The languages of langdata_lstm, the texts tessdata_best was trained on, beyond those of its models: each with a
 * training text and a word list but no model, in the script of its text, read on 10 December 2026 (the unicharset of
 * Akkadian, the letters of the texts of the others). Its other folders are those of the models' languages.
 */
const LANGDATA_ONLY: Readonly<Record<string, readonly string[]>> = {
	'Mesopotamian Cuneiform': ['Akkadian'],
	Devanagari: ['Bihari'],
	Arabic: ['Kurdish'],
	Latin: ['Tagalog'],
};

/** The pane of the overview: its heading and its columns. */
export function scriptsOverview(): ICatalogueOverview {
	return {
		heading: localize('atrScripts.heading', "List of Scripts"),
		columns: [
			{ id: 'script', label: localize('atrScripts.script', "Script"), hint: localize('atrScripts.scriptHint', "The scripts of the world, grouped by the kind of their writing system, each group opening and closing; the Brahmic scripts of the Alphasyllabaries in a group of their own; under Latin, its script families; under Arabic, the scripts of Arabic manuscripts"), kind: 'title' },
			{ id: 'iso', label: localize('atrScripts.iso', "ISO 15924"), hint: localize('atrScripts.isoHint', "The script's four-letter code in ISO 15924, the international standard of the codes of scripts, its registry kept by the Unicode Consortium; a dash where it has none") },
			{ id: 'direction', label: localize('atrScripts.direction', "Direction"), hint: localize('atrScripts.directionHint', "The direction its lines are read in") },
			{ id: 'models', label: localize('atrScripts.models', "Models"), hint: localize('atrScripts.modelCodesHint', "The codes of the models of the table below trained on lines in this script, filled for those Seshat.jl runs in Julia; a code clicked opens the model's card") },
			{ id: 'tesseract', label: localize('atrScripts.tesseract', "Tesseract Lexicons"), hint: localize('atrScripts.tesseractHint', "The languages of tessdata_best in this script, and Tagalog, of tessdata, each model with a lexicon, a list of the words of its language that its reading prefers; the pointer on the number names them. The script models of tessdata_best hold lexicons too, of the words of the languages of their script"), kind: 'number' },
			{ id: 'langdata', label: localize('atrScripts.langdata', "langdata_lstm Texts"), hint: localize('atrScripts.langdataHint', "The languages of langdata_lstm in this script, the texts Tesseract's models were trained on, each with a training text rendered as lines and a word list: those of the models of tessdata_best, and Akkadian, Bihari, Kurdish and Tagalog, which have none there; the pointer on the number names them"), kind: 'number' },
			{ id: 'htrUnited', label: 'HTR-United', hint: localize('atrScripts.htrUnitedHint', "HTR-United is a shared catalogue of authoritative transcriptions for text recognition: line images paired with the text of each line, the data used to train and test text recognition models. It is a list of descriptions only. The datasets themselves stay where their projects published them, mostly on GitHub or Zenodo. The number of its datasets in this script, on 10 December 2026; a dash where it lists none, though datasets may be published elsewhere"), kind: 'number' },
		],
		filterHint: localize('atrScripts.filterHint', "Show these models in the table below"),
		openHint: localize('atrScripts.openHint', "Show the rows under it"),
		closeHint: localize('atrScripts.closeHint', "Hide the rows under it"),
	};
}

/**
 * The rows of the overview, from the rows of the table: for each script, the codes of the models whose `values.scripts`
 * name it, filled for those whose Ported cell says `yes`; for each script family, those of the models whose
 * `values.families` name it. A model without a code, one the user fine-tuned without giving it one, is labelled by its name.
 */
export function scriptsOverviewRows(rows: readonly ICatalogueRow[], yes: string): ICatalogueOverviewRow[] {
	const dash = '–';
	const leftToRight = localize('atrScripts.leftToRight', "Left to right");
	const rightToLeft = localize('atrScripts.rightToLeft', "Right to left");
	const eastAsian = localize('atrScripts.eastAsian', "Left to right or top to bottom");
	const anyDirection = localize('atrScripts.anyDirection', "Right to left, left to right or top to bottom");
	const noModels = localize('atrScripts.noModels', "No model of the table is trained on lines in this script");
	const noDatasets = localize('atrScripts.noDatasets', "HTR-United lists none; datasets may be published elsewhere");
	const noFamilies = localize('atrScripts.noFamilies', "HTR-United does not record script families, and none of its datasets' descriptions names this one");
	const noLexicon = localize('atrScripts.noLexicon', "Tesseract has no language model in this script");
	const fromTessdata = (language: string) => localize('atrScripts.fromTessdata', "{0} (tessdata)", language);
	const noFamilyLexicon = localize('atrScripts.noFamilyLexicon', "Tesseract has no models or texts of script families");
	const noTexts = localize('atrScripts.noTexts', "langdata_lstm has no text in this script");
	const noCode = localize('atrScripts.noCode', "ISO 15924 has no code for it");
	const code = (value: string | undefined): ICatalogueCell => value ? { text: value } : { text: dash, muted: true, hint: noCode };
	// The number of the languages of langdata_lstm in a script, named on the pointer
	const texts = (name: string): ICatalogueCell => {
		const languages = [...TESSERACT_LANGUAGES[name] ?? [], ...LANGDATA_ONLY[name] ?? []];
		return languages.length ? { text: String(languages.length), sort: languages.length, hint: languages.join(', ') } : { text: dash, muted: true, hint: noTexts };
	};
	// The number of the languages of Tesseract in a script, named on the pointer
	const lexicons = (name: string): ICatalogueCell => {
		const languages = [...TESSERACT_LANGUAGES[name] ?? [], ...(TESSDATA_ONLY[name] ?? []).map(language => fromTessdata(language))];
		return languages.length ? { text: String(languages.length), sort: languages.length, hint: languages.join(', ') } : { text: dash, muted: true, hint: noLexicon };
	};
	const families = scriptFamilies();
	const result: ICatalogueOverviewRow[] = [];

	// The codes of the models with the value, each a label that opens the model's card, its name on the pointer
	const counted = (field: string, value: string, hint?: string): ICatalogueCell => {
		const labels = rows.filter(row => row.values?.[field]?.includes(value)).map(row => {
			const name = row.cells.name ?? {};
			return { text: name.code ?? name.text ?? row.id, row: row.id, hint: name.text, filled: row.cells.ported?.text === yes };
		}).sort((a, b) => a.text.localeCompare(b.text));
		return labels.length ? { labels, sort: labels.length, ...(hint ? { hint } : {}) } : { text: dash, muted: true, hint: noModels };
	};
	// The group the scripts after it go under: a kind of writing system, opened at first, or a group within one, closed
	let group = '';
	const heading = (text: string, hint?: string, parent?: string) => {
		group = `group${result.length}`;
		result.push({ id: group, heading: text, ...(hint ? { hint } : {}), ...(parent ? { parent } : { open: true }) });
		return group;
	};
	const script = (entry: IScript, id?: string) => {
		const models = counted('scripts', entry.name);
		const datasets = entry.htrUnited ?? HTR_UNITED[entry.name];
		result.push({
			id: id ?? `script${result.length}`,
			parent: group,
			cells: {
				script: { text: entry.title ?? entry.name, ...(entry.hint ? { hint: entry.hint } : {}) },
				iso: code(entry.code),
				direction: entry.direction === dash ? { text: dash, muted: true } : { text: entry.direction },
				models,
				tesseract: lexicons(entry.name),
				langdata: texts(entry.name),
				htrUnited: datasets ? { text: String(datasets), sort: datasets } : { text: dash, muted: true, hint: noDatasets },
			},
		});
	};
	// A script family of a script, under it; with the datasets of HTR-United whose descriptions name it, its code of ISO
	// 15924 when it has one of its own, and what the pointer on the number of its models says, when anything
	const family = (name: string, hint: string, parent = 'latin', datasets?: { readonly count: number; readonly names: string }, iso?: string, modelsHint?: string) => {
		const models = counted('families', name, modelsHint);
		result.push({
			id: `family${result.length}`,
			parent,
			cells: {
				script: { text: name, hint }, iso: code(iso), direction: {}, models, tesseract: { text: dash, muted: true, hint: noFamilyLexicon }, langdata: { text: dash, muted: true, hint: noFamilyLexicon },
				htrUnited: datasets ? { text: String(datasets.count), sort: datasets.count, hint: datasets.names } : { text: dash, muted: true, hint: iso ? noDatasets : noFamilies },
			},
		});
	};

	heading(localize('atrScripts.group1', "Left-to-Right True Alphabets"));
	script({ code: 'Latn', name: localize('atrScripts.latin', "Latin"), direction: leftToRight }, 'latin');
	family(families.caroline, localize('atrScripts.carolineHint', "Caroline minuscule, as the CATMuS Medieval dataset names it; before the Gothic scripts of Derolez (2003)"));
	family(families.praegothica, localize('atrScripts.praegothicaHint', "As Derolez (2003) names it; Praegotica and Pr.Gothic in Torres Aguilar (2025)"));
	family(families.textualis, localize('atrScripts.textualisHint', "As Derolez (2003) names it, Northern and Southern"));
	family(families.semitextualis, localize('atrScripts.semitextualisHint', "As Derolez (2003) names it"));
	family(families.cursivaAntiquior, localize('atrScripts.cursivaAntiquiorHint', "As Derolez (2003) names it; Cursiva Antiqua and Curs.Ant. in Torres Aguilar (2025)"));
	family(families.cursiva, localize('atrScripts.cursivaHint', "As Derolez (2003) names it"));
	family(families.hybrida, localize('atrScripts.hybridaHint', "As Derolez (2003) names it"));
	family(families.semihybrida, localize('atrScripts.semihybridaHint', "As Derolez (2003) names it; Semi-Hybrida in Torres Aguilar (2025)"));
	family(families.humanistica, localize('atrScripts.humanisticaHint', "As the CATMuS Medieval dataset names it, after the Gothic scripts of Derolez (2003); Humanistic in Torres Aguilar (2025)"));
	{
		// Fraktur, a Gothic typeface of print, which Tesseract and HTR-United count as a script of its own
		const models = counted('scripts', 'Fraktur');
		result.push({
			id: 'fraktur',
			parent: 'latin',
			cells: {
				script: { text: 'Fraktur', hint: localize('atrScripts.frakturHint', "A Gothic typeface of print, which Tesseract and HTR-United count as a script of its own") },
				iso: code('Latf'), direction: {}, models, tesseract: lexicons('Fraktur'), langdata: texts('Fraktur'), htrUnited: { text: String(HTR_UNITED.Fraktur), sort: HTR_UNITED.Fraktur },
			},
		});
	}
	// Gaelic, which ISO 15924 codes as a variant of Latin, as it does Fraktur
	family(localize('atrScripts.gaelic', "Gaelic"), localize('atrScripts.gaelicHint', "The Gaelic letters Irish was written and printed in, which ISO 15924 codes as a variant of Latin (Latg)"), 'latin', undefined, 'Latg');
	script({ code: 'Cyrl', name: localize('atrScripts.cyrillic', "Cyrillic"), direction: leftToRight }, 'cyrillic');
	// The variant of Cyrillic that ISO 15924 codes
	family(localize('atrScripts.oldChurchSlavonic', "Old Church Slavonic"), localize('atrScripts.oldChurchSlavonicHint', "The Cyrillic of Old Church Slavonic, which ISO 15924 codes as a variant of Cyrillic (Cyrs)"), 'cyrillic', undefined, 'Cyrs');
	script({ code: 'Grek', name: localize('atrScripts.greek', "Greek"), direction: leftToRight });
	script({ code: 'Armn', name: localize('atrScripts.armenian', "Armenian"), direction: leftToRight });
	script({ code: 'Geor', name: localize('atrScripts.georgian', "Georgian"), direction: leftToRight });
	script({ code: 'Copt', name: localize('atrScripts.coptic', "Coptic"), direction: leftToRight });
	script({ code: 'Goth', name: localize('atrScripts.gothic', "Gothic"), direction: leftToRight, hint: localize('atrScripts.gothicHint', "The alphabet of the Gothic language, not the Gothic script families of Latin") });
	script({ code: 'Runr', name: localize('atrScripts.runic', "Runic"), direction: leftToRight });
	script({ code: 'Mong', name: localize('atrScripts.mongolian', "Mongolian"), direction: localize('atrScripts.topToBottom', "Top to bottom"), hint: localize('atrScripts.mongolianHint', "Written down the page, its columns from left to right; Tesseract's Mongolian model is written in Cyrillic") });

	heading(localize('atrScripts.group2', "Right-to-Left True Alphabets"));
	script({ code: 'Hebr', name: localize('atrScripts.hebrew', "Hebrew"), title: localize('atrScripts.yiddish', "Hebrew (Yiddish)"), direction: rightToLeft, hint: localize('atrScripts.yiddishHint', "Hebrew script as Yiddish writes it, with its vowels: the same script as Hebrew among the consonantal alphabets, so the same models and datasets") });
	script({ code: 'Ital', name: localize('atrScripts.etruscan', "Etruscan"), direction: rightToLeft, hint: localize('atrScripts.etruscanHint', "ISO 15924 codes it as Old Italic (Ital), with Oscan and the other alphabets of ancient Italy") });
	script({ code: 'Thaa', name: localize('atrScripts.thaana', "Thaana"), direction: rightToLeft, hint: localize('atrScripts.thaanaHint', "Dhivehi, the language of the Maldives, its vowels marks over or under the consonants") });

	heading(localize('atrScripts.group3', "Right-to-Left Consonantal Alphabets"));
	script({ code: 'Arab', name: localize('atrScripts.arabic', "Arabic"), direction: rightToLeft }, 'arabic');
	// The scripts of Arabic manuscripts, as Gacek (2009) names them, from the earliest to the regional ones
	const gacek = localize('atrScripts.gacekHint', "As Gacek (2009) names it");
	const sixPens = localize('atrScripts.sixPensHint', "As Gacek (2009) names it; one of the six pens, the six classical scripts");
	family(localize('atrScripts.hijazi', "Hijazi"), gacek, 'arabic');
	family(localize('atrScripts.earlyAbbasid', "Early Abbasid"), localize('atrScripts.earlyAbbasidHint', "The Early Abbasid scripts, as Gacek (2009) names them"), 'arabic');
	family(localize('atrScripts.newAbbasid', "New Abbasid Style"), localize('atrScripts.newAbbasidHint', "As Gacek (2009) names it, also called broken cursive"), 'arabic');
	family(localize('atrScripts.naskh', "Naskh"), sixPens, 'arabic');
	family(localize('atrScripts.thuluth', "Thuluth"), sixPens, 'arabic');
	family(localize('atrScripts.muhaqqaq', "Muhaqqaq"), sixPens, 'arabic');
	family(localize('atrScripts.rayhan', "Rayhan"), sixPens, 'arabic');
	family(localize('atrScripts.tawqi', "Tawqi'"), sixPens, 'arabic');
	family(localize('atrScripts.riqa', "Riqa'"), sixPens, 'arabic');
	family(localize('atrScripts.nastaliq', "Nasta'liq"), gacek, 'arabic', undefined, 'Aran');
	family(localize('atrScripts.ruqah', "Ruq'ah"), gacek, 'arabic');
	// RASAM 1 and TariMa, whose descriptions in HTR-United say they are in Maghribi scripts
	family(localize('atrScripts.maghribi', "Maghribi"), gacek, 'arabic', { count: 2, names: localize('atrScripts.maghribiDatasets', "RASAM 1 and TariMa, whose descriptions say they are in Maghribi scripts") });
	family(localize('atrScripts.andalusi', "Andalusi"), gacek, 'arabic');
	family(localize('atrScripts.sudani', "Sudani"), gacek, 'arabic');
	family(localize('atrScripts.bihari', "Bihari"), gacek, 'arabic');
	script({ code: 'Hebr', name: localize('atrScripts.hebrew', "Hebrew"), direction: rightToLeft });
	script({ code: 'Samr', name: localize('atrScripts.samaritan', "Samaritan"), direction: rightToLeft });
	script({ code: 'Syrc', name: localize('atrScripts.syriac', "Syriac"), direction: rightToLeft }, 'syriac');
	// The variants of Syriac that ISO 15924 codes, by its names, with the datasets of HTR-United coded in each
	family(localize('atrScripts.estrangelo', "Estrangelo"), localize('atrScripts.estrangeloHint', "Estrangela, which ISO 15924 codes as a variant of Syriac (Syre)"), 'syriac', { count: 1, names: localize('atrScripts.estrangeloDatasets', "MS Jerusalem, Saint Mark's Monastery 36") }, 'Syre');
	family(localize('atrScripts.westernSyriac', "Western"), localize('atrScripts.westernSyriacHint', "Serto, the West Syriac script, which ISO 15924 codes as a variant of Syriac (Syrj)"), 'syriac', { count: 1, names: localize('atrScripts.westernSyriacDatasets', "ÖNB Cod. Syr. 1") }, 'Syrj');
	family(localize('atrScripts.easternSyriac', "Eastern"), localize('atrScripts.easternSyriacHint', "Madnhaya, the East Syriac script, which ISO 15924 codes as a variant of Syriac (Syrn)"), 'syriac', undefined, 'Syrn');
	script({ code: 'Armi', name: localize('atrScripts.aramaic', "Aramaic"), direction: rightToLeft, hint: localize('atrScripts.aramaicHint', "ISO 15924 codes Imperial Aramaic (Armi); the later Aramaic scripts, as Nabataean and Palmyrene, have codes of their own") });
	script({ code: 'Phnx', name: localize('atrScripts.phoenician', "Phoenician"), direction: rightToLeft });

	heading(localize('atrScripts.group3Multidirectional', "Multidirectional Consonantal Alphabets"), localize('atrScripts.group3MultidirectionalHint', "The early consonantal alphabets, written in more than one direction"));
	script({ code: 'Psin', name: localize('atrScripts.protoSinaitic', "Proto-Sinaitic"), direction: anyDirection });
	script({ name: localize('atrScripts.protoCanaanite', "Proto-Canaanite"), direction: localize('atrScripts.protoCanaaniteDirection', "Right to left, left to right, top to bottom or boustrophedon") });
	script({ code: 'Sarb', name: localize('atrScripts.oldSouthArabian', "Old South Arabian"), direction: localize('atrScripts.oldSouthArabianDirection', "Right to left or boustrophedon") });

	heading(localize('atrScripts.group4', "Featural Alphabets"), localize('atrScripts.group4Hint', "Syllable blocks made of letters for consonants and vowels"));
	script({ code: 'Hang', name: localize('atrScripts.hangul', "Hangul"), direction: eastAsian, hint: localize('atrScripts.hangulHint', "Korean") });

	const alphasyllabaries = heading(localize('atrScripts.group5', "Alphasyllabaries"), localize('atrScripts.group5Hint', "Consonant letters carry a vowel of their own, usually a, which marks change or remove"));
	heading(localize('atrScripts.group5Brahmic', "Brahmic Scripts"), undefined, alphasyllabaries);
	script({ code: 'Deva', name: localize('atrScripts.devanagari', "Devanagari"), direction: leftToRight, hint: localize('atrScripts.devanagariHint', "Hindi, Marathi, Sanskrit, Nepali") });
	script({ code: 'Gujr', name: localize('atrScripts.gujarati', "Gujarati"), direction: leftToRight });
	script({ code: 'Guru', name: localize('atrScripts.gurmukhi', "Gurmukhi"), direction: leftToRight, hint: localize('atrScripts.gurmukhiHint', "Punjabi") });
	script({ code: 'Beng', name: localize('atrScripts.bengali', "Bengali"), direction: leftToRight, hint: localize('atrScripts.bengaliHint', "Bengali, Assamese") });
	script({ code: 'Orya', name: localize('atrScripts.odia', "Odia"), direction: leftToRight });
	script({ code: 'Sinh', name: localize('atrScripts.sinhala', "Sinhala"), direction: leftToRight });
	script({ code: 'Taml', name: localize('atrScripts.tamil', "Tamil"), direction: leftToRight });
	script({ code: 'Telu', name: localize('atrScripts.telugu', "Telugu"), direction: leftToRight });
	script({ code: 'Knda', name: localize('atrScripts.kannada', "Kannada"), direction: leftToRight });
	script({ code: 'Mlym', name: localize('atrScripts.malayalam', "Malayalam"), direction: leftToRight });
	script({ code: 'Thai', name: localize('atrScripts.thai', "Thai"), direction: leftToRight });
	script({ code: 'Laoo', name: localize('atrScripts.lao', "Lao"), direction: leftToRight });
	script({ code: 'Mymr', name: localize('atrScripts.burmese', "Burmese"), direction: leftToRight });
	script({ code: 'Khmr', name: localize('atrScripts.khmer', "Khmer"), direction: leftToRight });
	script({ code: 'Tibt', name: localize('atrScripts.tibetan', "Tibetan"), direction: leftToRight, hint: localize('atrScripts.tibetanHint', "Tibetan, Dzongkha") });
	// Scripts Sanskrit was written in beside Devanagari, as the Unicode Standard describes them
	script({ code: 'Gran', name: localize('atrScripts.grantha', "Grantha"), direction: leftToRight, hint: localize('atrScripts.granthaHint', "Sanskrit in Tamil Nadu and Kerala, and the Manipravalam that mixes it with Tamil or Malayalam") });
	script({ code: 'Shrd', name: localize('atrScripts.sharada', "Sharada"), direction: leftToRight, hint: localize('atrScripts.sharadaHint', "Sanskrit and Kashmiri in Kashmir, from about the 8th century") });
	script({ code: 'Sidd', name: localize('atrScripts.siddham', "Siddham"), direction: leftToRight, hint: localize('atrScripts.siddhamHint', "Sanskrit in Buddhist texts, carried to East Asia, where Japan still writes its mantras in it") });
	script({ code: 'Nand', name: localize('atrScripts.nandinagari', "Nandinagari"), direction: leftToRight, hint: localize('atrScripts.nandinagariHint', "Sanskrit in the south of India, in manuscripts and inscriptions from about the 8th to the 19th century") });
	script({ code: 'Ranj', name: localize('atrScripts.ranjana', "Ranjana"), direction: leftToRight, hint: localize('atrScripts.ranjanaHint', "Also called Lantsa: Nepal Bhasa and Sanskrit in Nepal from the 11th century, and mantras and the titles of texts in Tibetan Buddhism; not yet in Unicode") });
	script({ code: 'Tglg', name: localize('atrScripts.baybayin', "Baybayin"), direction: leftToRight, hint: localize('atrScripts.baybayinHint', "The script the Tagalog language of the Philippines was written in before the Spanish colonised the islands") });
	// Ethiopic, the one alphasyllabary outside the Brahmic scripts, under the group itself
	group = alphasyllabaries;
	script({ code: 'Ethi', name: localize('atrScripts.ethiopic', "Ethiopic"), title: localize('atrScripts.geez', "Ethiopic (Ge'ez)"), direction: leftToRight, hint: localize('atrScripts.ethiopicHint', "Amharic, Tigrinya") });

	heading(localize('atrScripts.group6', "Syllabaries"));
	script({ code: 'Hira', name: localize('atrScripts.hiragana', "Hiragana"), direction: eastAsian, hint: localize('atrScripts.japanese', "Japanese") }, 'hiragana');
	family(families.hentaigana, localize('atrScripts.hentaiganaHint', "Variant forms of Hiragana, from other Kanji, in use until the standardisation of 1900; Unicode encodes them as Hiragana"), 'hiragana', undefined, undefined,
		localize('atrScripts.hentaiganaModels', "Read by them, written as the standard Hiragana: their characters hold no Hentaigana"));
	script({ code: 'Kana', name: localize('atrScripts.katakana', "Katakana"), direction: eastAsian, hint: localize('atrScripts.japanese', "Japanese") });
	script({ code: 'Lina', name: localize('atrScripts.linearA', "Linear A"), direction: leftToRight, hint: localize('atrScripts.linearAHint', "In part logosyllabic") });
	script({ code: 'Linb', name: localize('atrScripts.linearB', "Linear B"), direction: leftToRight });
	script({ name: localize('atrScripts.tartessian', "Tartessian"), direction: rightToLeft, hint: localize('atrScripts.tartessianHint', "The southwestern Palaeohispanic script, of the south of Portugal and Spain from the 7th century BCE; in part an alphabet, with syllables for its stops, and in part undeciphered; not yet in Unicode, though proposed as Southern Palaeohispanic") });

	heading(localize('atrScripts.group7', "Logographic (Morphosyllabic)"));
	script({ code: 'Hant', name: localize('atrScripts.traditionalChinese', "Traditional Chinese"), direction: eastAsian });
	script({ code: 'Hans', name: localize('atrScripts.simplifiedChinese', "Simplified Chinese"), direction: eastAsian });
	script({ code: 'Hani', name: localize('atrScripts.kanji', "Kanji"), direction: eastAsian, hint: localize('atrScripts.japanese', "Japanese") }, 'kanji');
	family(families.kuzushiji, localize('atrScripts.kuzushijiHint', "The cursive style of Japanese writing, of its Kanji and of its kana, whose variant forms are the Hentaigana (under Hiragana)"), 'kanji');

	heading(localize('atrScripts.group8', "Logoconsonantal"));
	script({ code: 'Egyp', name: localize('atrScripts.hieroglyphs', "Egyptian Hieroglyphs"), direction: anyDirection });
	// The cursive forms of Egyptian writing, in the order they arose, by the names of ISO 15924 (Egyh, Egyd)
	script({ code: 'Egyh', name: localize('atrScripts.hieratic', "Egyptian Hieratic"), direction: rightToLeft, hint: localize('atrScripts.hieraticHint', "The cursive form of the hieroglyphs, written with a reed brush on papyrus and ostraca; in its earliest texts also in columns, top to bottom") });
	script({ code: 'Egyd', name: localize('atrScripts.demotic', "Egyptian Demotic"), direction: rightToLeft, hint: localize('atrScripts.demoticHint', "A later and more cursive script, which grew out of Hieratic from the 7th century BCE, the script of the middle text of the Rosetta Stone") });

	heading(localize('atrScripts.group9', "Logosyllabic"));
	script({ code: 'Xsux', name: localize('atrScripts.cuneiform', "Mesopotamian Cuneiform"), direction: leftToRight, hint: localize('atrScripts.cuneiformHint', "Sumerian, Akkadian, Hittite, Elamite and others") });
	script({ name: localize('atrScripts.zapotec', "Zapotec"), direction: dash });
	script({ code: 'Maya', name: localize('atrScripts.maya', "Maya"), direction: localize('atrScripts.mayaDirection', "In pairs of columns") });
	script({ code: 'Inds', name: localize('atrScripts.indus', "Indus"), direction: rightToLeft, hint: localize('atrScripts.indusHint', "The Harappan script of the Indus Valley, from about 2600 BCE; undeciphered, most likely logosyllabic, read mostly from right to left; not in Unicode") });

	heading(localize('atrScripts.group10', "Pictographic"));
	script({ code: 'Pcun', name: localize('atrScripts.protoCuneiform', "Proto-Cuneiform"), direction: dash });
	script({ name: localize('atrScripts.aztec', "Aztec"), title: localize('atrScripts.aztecTitle', "Aztec (Nahuatl)"), direction: dash });
	script({ name: localize('atrScripts.olmec', "Olmec"), direction: dash });
	return result;
}
