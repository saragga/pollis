/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { basename, dirname, extname, isEqual, joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { ATR_MODELS_COMMAND_ID, AtrValue, IAtrModelRecord } from '../../compose/common/askPollis.js';
import { TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { citedAuthors, IReference, ReferenceLibrary, referenceVenue } from '../../model/browser/common/referenceLibrary.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { ATRMODELS_METADATA } from '../../model/browser/webviews/atrModels.data.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueDetailLine, ICatalogueDetailSection, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc, namesLabelHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, pollisCabinetFolder, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { IZenodoSearch, KRAKEN_MODELS_COMMUNITY, ZENODO_REPOSITORY_COMMAND_ID } from '../common/zenodo.js';

// ATR Models, from Explore > Transcription > Browse ATR Models... (explore.contribution.ts), in the Catalogue style of
// the scaffold (scaffoldCatalogue.ts): the models of automatic text recognition on this computer, segmentation models,
// which find the lines of a page, and recognition models, which read them. A row for each model the Transcription panel
// loaded or Zenodo Repository downloaded, which PollisATR keeps (the command ATR_MODELS_COMMAND_ID); and for each of
// Seshat.jl's published models not downloaded yet. A model file in models/atr of the Pollis Cabinet, where Zenodo
// Repository and Seshat.jl (told by SESHAT_MODELS, which Pollis gives Julia) save each model in a folder named after it
// (modelFolderName), or, without a Cabinet, in Seshat.jl's scratch space, its folder outside Pollis, that PollisATR does not keep yet, as one copied
// there by hand, is kept in it when the page reads it (keepModelFile). What PollisATR does not hold comes from the models
// Pollis knows (knownModels), from the metadata.json Kraken's models are published with, and from the file itself: its
// VGSL specification and kind, near its start. The link of
// the introduction opens Zenodo Repository on Kraken's community of models.

/** The command that opens the page, from Explore > Transcription > Browse ATR Models... */
export const ATR_MODELS_PAGE_COMMAND_ID = 'pollis.transcription.atrModels';

/**
 * The folder of the models of automatic text recognition that Zenodo Repository downloads, models/atr in the Pollis
 * Cabinet, made when `make` and it is not there; undefined without a Pollis Cabinet.
 */
export async function atrModelsFolder(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService, make: boolean): Promise<URI | undefined> {
	const cabinet = await findPollisCabinet(contextService, fileService, configurationService);
	if (!cabinet) {
		return undefined;
	}
	const models = make ? await pollisCabinetFolder(fileService, cabinet, 'models') : await pollisCabinetFolderPath(fileService, cabinet, 'models');
	const folder = joinPath(models, 'atr');
	if (make) {
		await fileService.createFolder(folder).catch(() => undefined);
	}
	return folder;
}

/** The name of the page for the rows the user chose (webviewPager.ts). */
const ROWS_PAGE = 'atrModels';

/** The UUID of Seshat.jl, whose scratch space holds the published models it downloads outside Pollis. */
const SESHAT_UUID = 'c4158f39-fa67-4ebc-83e4-d9175d156aae';

/**
 * The folder of a model in models/atr of the Pollis Cabinet: its name in lower case, without accents, its words joined
 * by hyphens, as CATMuS-Print [Large] is in catmus-print-large, as Seshat.jl names
 * the folders of its published models.
 */
export function modelFolderName(name: string): string {
	return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80);
}

/** The files of models that Seshat.jl reads: Kraken's format, and its own weights. */
const MODEL_EXTENSIONS = new Set(['.mlmodel', '.safetensors']);

/** The bytes at the start of a model's file read for its VGSL specification, which Kraken writes before the weights. */
const HEAD_BYTES = 128 * 1024;

/** The link of the introduction that opens Zenodo Repository on Kraken's community, in place of a web address. */
const ZENODO_LINK = 'pollis:zenodo';

type AtrKind = 'recognition' | 'segmentation';

/** A model Pollis knows, by the name of its file: what its file does not say, and, for Seshat.jl's own, how the Transcription panel chooses it. */
interface IKnownModel {
	readonly file: string;
	readonly kind: AtrKind;
	readonly name: string;
	readonly material: string;
	readonly languages: readonly string[];
	readonly script?: string;
	readonly period?: string;
	readonly trainedOn?: string;
	readonly source: string;
	/** Where it is published. */
	readonly url: string;
	/** The key, in PollisReferences, of the work that documents it, which its name links to. */
	readonly paper?: string;
	readonly bytes?: number;
	/** For a published model of Seshat.jl, the choice of the Transcription panel that loads it, downloaded the first time. */
	readonly seshat?: Readonly<Record<string, string>>;
	/** The folder Seshat.jl downloads it into, in models/atr, when it is not named after the model. */
	readonly folder?: string;
	/** The engine that runs it, for a model of Tesseract; else a model of Kraken, which Seshat.jl runs. */
	readonly engine?: 'tesseract';
	/** The format of its file, when it is not on this computer to be read by its extension. */
	readonly format?: string;
	/** How it finds the lines and how it reads them, for a model whose network is not read from a VGSL specification. */
	readonly segmentation?: string;
	readonly recognition?: string;
	/** Whether it holds a lexicon, a list of words that its reading prefers. */
	readonly lexicon?: boolean;
	/**
	 * For Tesseract, which has a model for each language and script, all in one row: the number of characters its models
	 * can write and the sizes of their files, the fewest and the most; the scripts it reads, which Search finds, as it
	 * finds the languages; and the page of its documentation that lists both, which the counts link to.
	 */
	readonly characterRange?: readonly [number, number];
	readonly sizeRange?: readonly [number, number];
	readonly scripts?: readonly string[];
	readonly listUrl?: string;
	/** The year of its newest version, or of the newest version of the engine that runs it, and what that version is. */
	readonly year?: number;
	readonly yearHint?: string;
	/** When and on what it was trained, for its details. */
	readonly trained?: string;
}

/**
 * The models of Tesseract in tessdata_best, its most accurate models, as their file, name, whether it is that of a
 * script, size and number of characters: one for each language and one for each script, all trained on 29 June 2017
 * for Tesseract 4, which Tesseract 5 reads. Each holds an LSTM network and a lexicon of words (lstm-word-dawg), as the
 * table of contents of each file says. osd.traineddata, which finds the orientation and script of a page, and
 * equ.traineddata, which finds equations, are left out: neither holds an LSTM network nor reads text.
 */
const TESSDATA_BEST: readonly (readonly [file: string, name: string, script: boolean, bytes: number, characters: number])[] = [
	['afr.traineddata', 'Afrikaans', false, 12800552, 97],
	['amh.traineddata', 'Amharic', false, 8389639, 286],
	['ara.traineddata', 'Arabic', false, 12603724, 85],
	['asm.traineddata', 'Assamese', false, 11315350, 115],
	['aze.traineddata', 'Azerbaijani', false, 6281404, 90],
	['aze_cyrl.traineddata', 'Azerbaijani (Cyrillic)', false, 4700277, 94],
	['bel.traineddata', 'Belarusian', false, 10870278, 97],
	['ben.traineddata', 'Bengali', false, 11045427, 111],
	['bod.traineddata', 'Tibetan', false, 8623846, 152],
	['bos.traineddata', 'Bosnian', false, 5264248, 97],
	['bre.traineddata', 'Breton', false, 15640760, 126],
	['bul.traineddata', 'Bulgarian', false, 8844613, 94],
	['cat.traineddata', 'Catalan', false, 3802329, 90],
	['ceb.traineddata', 'Cebuano', false, 3452674, 75],
	['ces.traineddata', 'Czech', false, 10918912, 123],
	['chi_sim.traineddata', 'Chinese (Simplified)', false, 13077423, 4022],
	['chi_sim_vert.traineddata', 'Chinese (Simplified, Vertical)', false, 13077507, 4022],
	['chi_tra.traineddata', 'Chinese (Traditional)', false, 12985735, 4589],
	['chi_tra_vert.traineddata', 'Chinese (Traditional, Vertical)', false, 12985521, 4589],
	['chr.traineddata', 'Cherokee', false, 2258703, 104],
	['cos.traineddata', 'Corsican', false, 8830216, 106],
	['cym.traineddata', 'Welsh', false, 8750784, 110],
	['dan.traineddata', 'Danish', false, 9758142, 102],
	['deu.traineddata', 'German', false, 8628461, 116],
	['deu_latf.traineddata', 'German (Fraktur)', false, 12938047, 100],
	['div.traineddata', 'Dhivehi', false, 4574116, 121],
	['dzo.traineddata', 'Dzongkha', false, 3243805, 117],
	['ell.traineddata', 'Greek', false, 8945021, 215],
	['eng.traineddata', 'English', false, 15400601, 112],
	['enm.traineddata', 'Middle English', false, 13281564, 106],
	['epo.traineddata', 'Esperanto', false, 7402169, 103],
	['est.traineddata', 'Estonian', false, 15833749, 105],
	['eus.traineddata', 'Basque', false, 7933869, 91],
	['fao.traineddata', 'Faroese', false, 10030003, 128],
	['fas.traineddata', 'Persian', false, 3325955, 95],
	['fil.traineddata', 'Filipino', false, 8978743, 83],
	['fin.traineddata', 'Finnish', false, 14369979, 96],
	['fra.traineddata', 'French', false, 3972885, 141],
	['frm.traineddata', 'Middle French', false, 4043005, 142],
	['fry.traineddata', 'Western Frisian', false, 8442509, 108],
	['gla.traineddata', 'Scottish Gaelic', false, 9599424, 106],
	['gle.traineddata', 'Irish', false, 3942458, 93],
	['glg.traineddata', 'Galician', false, 12709487, 99],
	['grc.traineddata', 'Ancient Greek', false, 5168122, 219],
	['guj.traineddata', 'Gujarati', false, 8515761, 113],
	['hat.traineddata', 'Haitian Creole', false, 12128251, 98],
	['heb.traineddata', 'Hebrew', false, 3704077, 69],
	['hin.traineddata', 'Hindi', false, 11895564, 123],
	['hrv.traineddata', 'Croatian', false, 11195424, 107],
	['hun.traineddata', 'Hungarian', false, 12350405, 99],
	['hye.traineddata', 'Armenian', false, 6372242, 106],
	['iku.traineddata', 'Inuktitut', false, 6139484, 597],
	['ind.traineddata', 'Indonesian', false, 8253606, 86],
	['isl.traineddata', 'Icelandic', false, 9486436, 112],
	['ita.traineddata', 'Italian', false, 8863635, 120],
	['ita_old.traineddata', 'Old Italian', false, 9852171, 119],
	['jav.traineddata', 'Javanese', false, 8650382, 94],
	['jpn.traineddata', 'Japanese', false, 14330109, 2693],
	['jpn_vert.traineddata', 'Japanese (Vertical)', false, 14330809, 2693],
	['kan.traineddata', 'Kannada', false, 10233763, 140],
	['kat.traineddata', 'Georgian', false, 4487336, 80],
	['kat_old.traineddata', 'Old Georgian', false, 3174400, 86],
	['kaz.traineddata', 'Kazakh', false, 7528853, 118],
	['khm.traineddata', 'Khmer', false, 8104332, 152],
	['kir.traineddata', 'Kyrgyz', false, 11948344, 144],
	['kmr.traineddata', 'Northern Kurdish', false, 10196464, 141],
	['kor.traineddata', 'Korean', false, 12528128, 1158],
	['kor_vert.traineddata', 'Korean (Vertical)', false, 3964469, 1166],
	['lao.traineddata', 'Lao', false, 13532551, 85],
	['lat.traineddata', 'Latin', false, 9705145, 101],
	['lav.traineddata', 'Latvian', false, 5623473, 115],
	['lit.traineddata', 'Lithuanian', false, 10252680, 109],
	['ltz.traineddata', 'Luxembourgish', false, 12721945, 88],
	['mal.traineddata', 'Malayalam', false, 12524967, 120],
	['mar.traineddata', 'Marathi', false, 13437670, 123],
	['mkd.traineddata', 'Macedonian', false, 3453054, 85],
	['mlt.traineddata', 'Maltese', false, 5060029, 86],
	['mon.traineddata', 'Mongolian', false, 8646663, 98],
	['mri.traineddata', 'Maori', false, 3610177, 83],
	['msa.traineddata', 'Malay', false, 8230552, 88],
	['mya.traineddata', 'Burmese', false, 14971060, 147],
	['nep.traineddata', 'Nepali', false, 12387399, 110],
	['nld.traineddata', 'Dutch', false, 8903736, 151],
	['nor.traineddata', 'Norwegian', false, 14312333, 105],
	['oci.traineddata', 'Occitan', false, 12917692, 130],
	['ori.traineddata', 'Odia', false, 8110602, 142],
	['pan.traineddata', 'Punjabi', false, 11893154, 109],
	['pol.traineddata', 'Polish', false, 11978867, 114],
	['por.traineddata', 'Portuguese', false, 8159939, 120],
	['pus.traineddata', 'Pashto', false, 11987930, 115],
	['que.traineddata', 'Quechua', false, 10774587, 124],
	['ron.traineddata', 'Romanian', false, 9595755, 111],
	['rus.traineddata', 'Russian', false, 15301764, 125],
	['san.traineddata', 'Sanskrit', false, 15136202, 145],
	['sin.traineddata', 'Sinhala', false, 8282713, 114],
	['slk.traineddata', 'Slovak', false, 11542252, 120],
	['slv.traineddata', 'Slovenian', false, 5879151, 93],
	['snd.traineddata', 'Sindhi', false, 11981538, 135],
	['spa.traineddata', 'Spanish', false, 13570187, 109],
	['spa_old.traineddata', 'Old Spanish', false, 9476925, 125],
	['sqi.traineddata', 'Albanian', false, 4631498, 80],
	['srp.traineddata', 'Serbian', false, 9345851, 103],
	['srp_latn.traineddata', 'Serbian (Latin)', false, 9831713, 113],
	['sun.traineddata', 'Sundanese', false, 4132820, 95],
	['swa.traineddata', 'Swahili', false, 4914855, 83],
	['swe.traineddata', 'Swedish', false, 14325549, 100],
	['syr.traineddata', 'Syriac', false, 12498294, 136],
	['tam.traineddata', 'Tamil', false, 6023201, 99],
	['tat.traineddata', 'Tatar', false, 7585204, 99],
	['tel.traineddata', 'Telugu', false, 9098795, 136],
	['tgk.traineddata', 'Tajik', false, 4602842, 122],
	['tha.traineddata', 'Thai', false, 7614571, 109],
	['tir.traineddata', 'Tigrinya', false, 2410256, 269],
	['ton.traineddata', 'Tongan', false, 3729371, 109],
	['tur.traineddata', 'Turkish', false, 7456265, 104],
	['uig.traineddata', 'Uyghur', false, 13074609, 133],
	['ukr.traineddata', 'Ukrainian', false, 10859081, 92],
	['urd.traineddata', 'Urdu', false, 7994323, 129],
	['uzb.traineddata', 'Uzbek', false, 12953454, 88],
	['uzb_cyrl.traineddata', 'Uzbek (Cyrillic)', false, 4325478, 94],
	['vie.traineddata', 'Vietnamese', false, 12435550, 270],
	['yid.traineddata', 'Yiddish', false, 3278995, 73],
	['yor.traineddata', 'Yoruba', false, 3736121, 102],
	['script/Arabic.traineddata', 'Arabic', true, 17095279, 307],
	['script/Armenian.traineddata', 'Armenian', true, 18908681, 193],
	['script/Bengali.traineddata', 'Bengali', true, 16711376, 184],
	['script/Canadian_Aboriginal.traineddata', 'Canadian Aboriginal Syllabics', true, 15184388, 654],
	['script/Cherokee.traineddata', 'Cherokee', true, 7126553, 193],
	['script/Cyrillic.traineddata', 'Cyrillic', true, 36730735, 208],
	['script/Devanagari.traineddata', 'Devanagari', true, 28561664, 217],
	['script/Ethiopic.traineddata', 'Ethiopic', true, 11211460, 387],
	['script/Fraktur.traineddata', 'Fraktur', true, 17613343, 168],
	['script/Georgian.traineddata', 'Georgian', true, 13806109, 227],
	['script/Greek.traineddata', 'Greek', true, 10634749, 244],
	['script/Gujarati.traineddata', 'Gujarati', true, 7074537, 185],
	['script/Gurmukhi.traineddata', 'Gurmukhi', true, 11642032, 181],
	['script/HanS.traineddata', 'Han (Simplified)', true, 16633038, 4037],
	['script/HanS_vert.traineddata', 'Han (Simplified, Vertical)', true, 12320913, 4037],
	['script/HanT.traineddata', 'Han (Traditional)', true, 12344619, 4603],
	['script/HanT_vert.traineddata', 'Han (Traditional, Vertical)', true, 12344866, 4603],
	['script/Hangul.traineddata', 'Hangul', true, 12225308, 1225],
	['script/Hangul_vert.traineddata', 'Hangul (Vertical)', true, 16522140, 1232],
	['script/Hebrew.traineddata', 'Hebrew', true, 12218204, 155],
	['script/Japanese.traineddata', 'Japanese', true, 17789735, 2708],
	['script/Japanese_vert.traineddata', 'Japanese (Vertical)', true, 17789844, 2708],
	['script/Kannada.traineddata', 'Kannada', true, 14163058, 213],
	['script/Khmer.traineddata', 'Khmer', true, 12025463, 222],
	['script/Lao.traineddata', 'Lao', true, 17479398, 163],
	['script/Latin.traineddata', 'Latin', true, 101402885, 303],
	['script/Malayalam.traineddata', 'Malayalam', true, 11073689, 195],
	['script/Myanmar.traineddata', 'Myanmar', true, 14664489, 214],
	['script/Oriya.traineddata', 'Oriya', true, 16265327, 200],
	['script/Sinhala.traineddata', 'Sinhala', true, 6842699, 188],
	['script/Syriac.traineddata', 'Syriac', true, 15352617, 193],
	['script/Tamil.traineddata', 'Tamil', true, 18607472, 174],
	['script/Telugu.traineddata', 'Telugu', true, 13981001, 209],
	['script/Thaana.traineddata', 'Thaana', true, 12783652, 181],
	['script/Thai.traineddata', 'Thai', true, 11544984, 182],
	['script/Tibetan.traineddata', 'Tibetan', true, 12523531, 214],
	['script/Vietnamese.traineddata', 'Vietnamese', true, 12435419, 270],
];

/** The newest version of Tesseract, and the version Pollis runs, that of Tesseract_jll. */
const TESSERACT_NEWEST = { version: '5.5.5', date: new Date(2026, 10, 26) };
const TESSERACT_RUN = { version: '5.1.0', date: new Date(2022, 2, 1) };

/** Tesseract, with its models of tessdata_best, in one row, which Seshat.jl runs with Tesseract_jll. */
function tesseractModel(): IKnownModel {
	const date = (value: Date) => value.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
	const yearHint = localize('atrModels.tesseractYear', "Tesseract {0}, published on {1}, the newest version of the engine. Pollis runs Tesseract {2}, of {3}, the newest version of Tesseract_jll; the models were trained on 29 June 2017 and read the same in both.", TESSERACT_NEWEST.version, date(TESSERACT_NEWEST.date), TESSERACT_RUN.version, date(TESSERACT_RUN.date));
	const trained = localize('atrModels.tesseractTrained', "29 June 2017, for Tesseract 4, on lines rendered in many fonts from the texts of langdata_lstm");
	const print = localize('atrModels.print', "Print");
	const rules = localize('atrModels.rules', "Rules");
	const languages = TESSDATA_BEST.filter(([, , script]) => !script).map(([, name]) => name);
	const scripts = TESSDATA_BEST.filter(([, , script]) => script).map(([, name]) => name);
	const characters = TESSDATA_BEST.map(([, , , , count]) => count);
	const sizes = TESSDATA_BEST.map(([, , , bytes]) => bytes);
	return {
		file: 'tessdata_best',
		kind: 'recognition',
		engine: 'tesseract',
		name: 'Tesseract',
		material: print,
		languages,
		scripts,
		listUrl: 'https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html',
		trainedOn: 'langdata_lstm',
		source: 'tessdata_best',
		url: 'https://github.com/tesseract-ocr/tessdata_best',
		// The overview of the engine, with its line finding; its layout analysis is that of Smi2009a
		paper: 'Smi2007a',
		format: 'traineddata',
		// Its layout analysis finds the lines by rules with parameters, not by a network
		segmentation: rules,
		recognition: 'CNN + LSTM',
		lexicon: true,
		characterRange: [Math.min(...characters), Math.max(...characters)],
		sizeRange: [Math.min(...sizes), Math.max(...sizes)],
		year: TESSERACT_NEWEST.date.getFullYear(),
		yearHint,
		trained,
	};
}

function knownModels(): IKnownModel[] {
	const latin = localize('atrModels.latinScript', "Latin");
	const print = localize('atrModels.print', "Print");
	const printLanguages = [localize('atrModels.french', "French"), localize('atrModels.spanish', "Spanish"), localize('atrModels.german', "German"), localize('atrModels.english', "English"), localize('atrModels.corsican', "Corsican"), localize('atrModels.catalan', "Catalan"), localize('atrModels.latin', "Latin"), localize('atrModels.italian', "Italian")];
	const printPeriod = localize('atrModels.printPeriod', "16th to 21st century");
	const catmusPrint = (file: string, size: string, record: string): IKnownModel => ({
		file, kind: 'recognition', name: `CATMuS-Print [${size}]`, material: print, languages: printLanguages, script: latin, period: printPeriod,
		// Its record says only that it was trained on the data of several projects, published as no corpus
		source: 'Zenodo', url: `https://zenodo.org/records/${record}`, paper: 'GCR2023a',
		// Each was published once, in January 2024
		lexicon: false, year: 2024,
	});
	return [
		{
			file: 'catmus-medieval-1.6.0.mlmodel',
			kind: 'recognition',
			name: 'CATMuS Medieval 1.6.2',
			material: localize('atrModels.manuscript', "Manuscript"),
			// The languages of its description, those of Spain by the manuscripts of its dataset HTRomance's middle-ages-in-spain
			languages: [localize('atrModels.latin', "Latin"), localize('atrModels.oldFrench', "Old French"), localize('atrModels.middleFrench', "Middle French"), localize('atrModels.italian', "Italian"), localize('atrModels.castilian', "Castilian"), localize('atrModels.catalan', "Catalan"), localize('atrModels.navarrese', "Navarrese")],
			script: latin,
			period: localize('atrModels.catmusPeriod', "8th to 16th century"),
			trainedOn: 'CATMuS Medieval',
			source: 'Zenodo',
			url: 'https://zenodo.org/records/21488839',
			paper: 'CPVCC...2024a',
			bytes: 16388487,
			seshat: { recogniser: 'catmus' },
			lexicon: false,
			// Version 1.6.2 of its record, published on 22 July 2026
			year: 2026,
		},
		{
			file: 'blla.mlmodel',
			kind: 'segmentation',
			// Kraken's default segmentation model, BLLA (baseline layout analysis), with the work that describes it, as the
			// Transcription panel names it; Seshat.jl downloads it into kiessling-2020, its name before
			name: 'BLLA (Kiessling, 2020)',
			folder: 'kiessling-2020',
			material: localize('atrModels.manuscriptAndPrint', "Manuscript and Print"),
			languages: [],
			source: 'Kraken',
			url: 'https://github.com/mittagessen/kraken',
			paper: 'Kie2020a',
			bytes: 5047641,
			seshat: { segmenter: 'default' },
			lexicon: false,
			// The newest BLLA model of Kraken, committed to its repository on 21 September 2026
			year: 2026,
			yearHint: localize('atrModels.bllaYear', "The newest version of BLLA, Kraken's default segmentation model, of 21 September 2026; the work it is named after describes its method"),
		},
		catmusPrint('catmus-print-fondue-large.mlmodel', 'Large', '10592716'),
		catmusPrint('catmus-print-fondue-small-2024-01-31.mlmodel', 'Small', '10602307'),
		catmusPrint('catmus-print-fondue-tiny-2024-01-31.mlmodel', 'Tiny', '10602357'),
		tesseractModel(),
	];
}

/** What the metadata.json of a model published by Kraken's tools, beside its file, says of it. */
interface IKrakenMetadata {
	readonly summary?: string;
	readonly accuracy?: number;
	readonly script?: readonly string[];
	readonly language?: readonly string[];
	readonly graphemes?: readonly string[];
}

/** The names of the scripts of ISO 15924 that Kraken's models name. */
const SCRIPTS: Readonly<Record<string, string>> = { Latn: 'Latin', Grek: 'Greek', Cyrl: 'Cyrillic', Hebr: 'Hebrew', Arab: 'Arabic', Syrc: 'Syriac', Armn: 'Armenian', Geor: 'Georgian', Copt: 'Coptic', Goth: 'Gothic', Runr: 'Runic', Ethi: 'Ethiopic', Deva: 'Devanagari' };

/** The names of the languages of ISO 639 that Kraken's models name. */
const LANGUAGES: Readonly<Record<string, string>> = {
	lat: 'Latin', fro: 'Old French', frm: 'Middle French', fra: 'French', fre: 'French', ita: 'Italian', spa: 'Spanish', osp: 'Old Spanish', cat: 'Catalan',
	oci: 'Occitan', pro: 'Old Occitan', dum: 'Middle Dutch', nld: 'Dutch', dut: 'Dutch', deu: 'German', ger: 'German', gmh: 'Middle High German', eng: 'English',
	enm: 'Middle English', ang: 'Old English', por: 'Portuguese', glg: 'Galician', cos: 'Corsican', grc: 'Ancient Greek', ell: 'Greek', heb: 'Hebrew', ara: 'Arabic',
	syr: 'Syriac', chu: 'Church Slavonic', non: 'Old Norse', isl: 'Icelandic', ces: 'Czech', pol: 'Polish',
};

/** A model of the page: from PollisATR, a model file, or a model Pollis knows, or more than one of them. */
interface IAtrModel {
	readonly id: string;
	readonly kind: AtrKind;
	/** Whether its kind is read from the name of its file, not known from PollisATR or Pollis. */
	readonly kindGuessed: boolean;
	readonly file?: URI;
	readonly bytes?: number;
	readonly onComputer: boolean;
	readonly record?: IAtrModelRecord;
	readonly known?: IKnownModel;
	readonly metadata?: IKrakenMetadata;
	/** Its VGSL specification, from PollisATR or from its file. */
	readonly vgsl?: string;
	/** For Tesseract, the models of tessdata_best on this computer, by their names, as lat or script/Latin. */
	readonly downloaded?: readonly string[];
}

function field(record: IAtrModelRecord | undefined, name: string): AtrValue | undefined {
	const value = record?.[name];
	return value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : undefined;
}

function textField(record: IAtrModelRecord | undefined, name: string): string | undefined {
	const value = field(record, name);
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function numberField(record: IAtrModelRecord | undefined, name: string): number | undefined {
	const value = field(record, name);
	return typeof value === 'number' && isFinite(value) ? value : undefined;
}

/** The models PollisATR keeps of a kind; none when it cannot be read, as in a browser. */
async function atrRecords(commandService: ICommandService, kind: AtrKind): Promise<readonly IAtrModelRecord[]> {
	try {
		const request: IAtrModelRecord = { model_type: kind, sha256: null, hyper_params: null };
		return await commandService.executeCommand<readonly IAtrModelRecord[]>(ATR_MODELS_COMMAND_ID, request) ?? [];
	} catch {
		return [];
	}
}

/** The model files of `folder`, and of its folders one level down, as Zenodo Repository saves a record's files in a folder of its own. */
async function modelFiles(fileService: IFileService, folder: URI): Promise<{ resource: URI; bytes: number; mtime: number }[]> {
	const files: { resource: URI; bytes: number; mtime: number }[] = [];
	const read = async (at: URI, deeper: boolean) => {
		try {
			const stat = await fileService.resolve(at, { resolveMetadata: true });
			for (const child of stat.children ?? []) {
				if (child.isDirectory) {
					if (deeper) {
						await read(child.resource, false);
					}
				} else if (MODEL_EXTENSIONS.has(extname(child.resource).toLowerCase())) {
					files.push({ resource: child.resource, bytes: child.size, mtime: child.mtime });
				}
			}
		} catch {
			// A folder not made yet has no models
		}
	};
	await read(folder, true);
	return files;
}

/** The VGSL specification near the start of a model's file, in Kraken's metadata of a .mlmodel file or the header of a .safetensors file. */
function vgslOfHead(head: VSBuffer): string | undefined {
	const text = new TextDecoder('latin1').decode(head.buffer);
	return /vgsl[^[]{0,12}(?<spec>\[\d[^\]]*\])/.exec(text)?.groups?.spec;
}

/** The VGSL specification of each file read, by its path, with the time it was changed, so that a file is read once. */
const vgslRead = new Map<string, { readonly mtime: number; readonly vgsl: string | undefined }>();

async function fileVgsl(fileService: IFileService, file: { resource: URI; mtime: number }): Promise<string | undefined> {
	const read = vgslRead.get(file.resource.toString());
	if (read && read.mtime === file.mtime) {
		return read.vgsl;
	}
	const vgsl = await fileService.readFile(file.resource, { length: HEAD_BYTES }).then(content => vgslOfHead(content.value), () => undefined);
	vgslRead.set(file.resource.toString(), { mtime: file.mtime, vgsl });
	return vgsl;
}

/** The metadata.json Kraken's models are published with, in the folder of `file`, when it is there and describes it. */
async function krakenMetadata(fileService: IFileService, file: URI): Promise<IKrakenMetadata | undefined> {
	try {
		const folder = await fileService.resolve(dirname(file));
		const json = (folder.children ?? []).find(child => !child.isDirectory && /^metadata.*\.json$/i.test(child.name));
		if (!json) {
			return undefined;
		}
		const value: unknown = JSON.parse((await fileService.readFile(json.resource)).value.toString());
		if (typeof value !== 'object' || value === null) {
			return undefined;
		}
		const metadata = value as Record<string, unknown>;
		const texts = (item: unknown) => Array.isArray(item) ? item.filter((entry): entry is string => typeof entry === 'string') : typeof item === 'string' ? [item] : [];
		return {
			summary: typeof metadata.summary === 'string' ? metadata.summary : undefined,
			// Kraken writes the accuracy in percent
			accuracy: typeof metadata.accuracy === 'number' ? metadata.accuracy / 100 : undefined,
			script: texts(metadata.script),
			language: texts(metadata.language),
			graphemes: texts(metadata.graphemes),
		};
	} catch {
		return undefined;
	}
}

/** The kind of a model known only by its file: segmentation when its name says so, as `blla` and `seg` do; else recognition, as most published models are. */
function kindOfFile(file: URI): AtrKind {
	return /seg|blla/i.test(basename(file)) ? 'segmentation' : 'recognition';
}

/** Where a model downloaded from Zenodo comes from: its record's authors, licence and page. */
export interface IModelOrigin {
	readonly authors?: string;
	readonly licence?: string;
	readonly source?: string;
	/** The record's title, the model's name when its metadata.json has none. */
	readonly title?: string;
}

/**
 * Keeps a model file in PollisATR, as Zenodo Repository does when it saves one and the page does for a file it finds
 * that PollisATR lacks: known by the SHA-256 checksum of the file, with what can be read without loading it, from the
 * models Pollis knows, from the metadata.json beside it, from the start of the file (its kind and VGSL specification)
 * and from `origin`; `downloaded`, when it was saved. What only loading it gives, Seshat.jl writes when the Transcription
 * panel loads it, merged with this. False when PollisATR cannot be written, as in a browser.
 */
export async function keepModelFile(fileService: IFileService, commandService: ICommandService, file: URI, downloaded: number, origin?: IModelOrigin): Promise<boolean> {
	const content = (await fileService.readFile(file)).value;
	const digest = await crypto.subtle.digest('SHA-256', content.buffer as Uint8Array<ArrayBuffer>);
	const sha256 = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
	const head = content.slice(0, HEAD_BYTES);
	const typed = /"model_type"\s*:\s*"(?<kind>recognition|segmentation)"/.exec(new TextDecoder('latin1').decode(head.buffer))?.groups?.kind;
	const known = knownModels().find(model => model.file === basename(file));
	const kind: AtrKind = known?.kind ?? (typed === 'segmentation' || typed === 'recognition' ? typed : kindOfFile(file));
	const metadata = await krakenMetadata(fileService, file);
	const languages = known?.languages.length ? known.languages : (metadata?.language ?? []).map(code => LANGUAGES[code] ?? code);
	const script = known?.script ?? (metadata?.script?.length ? metadata.script.map(code => SCRIPTS[code] ?? code).join(', ') : undefined);
	const record: IAtrModelRecord = {
		model_type: kind,
		sha256,
		hyper_params: null,
		label: basename(file).replace(/\.[^.]+$/, ''),
		name: known?.name ?? metadata?.summary ?? origin?.title ?? null,
		file: file.fsPath,
		languages: languages.length ? languages.join(', ') : null,
		training_data: known?.trainedOn ?? null,
		references: known?.paper ?? null,
		labels: kind === 'recognition' && metadata?.graphemes?.length ? metadata.graphemes.length : null,
		best_accuracy: metadata?.accuracy ?? null,
		vgsl: vgslOfHead(head) ?? null,
		script: script ?? null,
		authors: origin?.authors ?? null,
		licence: origin?.licence ?? null,
		source: origin?.source ?? known?.url ?? null,
		downloaded,
	};
	try {
		await commandService.executeCommand(ATR_MODELS_COMMAND_ID, record);
		return true;
	} catch {
		return false;
	}
}

/**
 * The models of the page: PollisATR's, after keeping in it the model files of models/atr of the Pollis Cabinet, or,
 * without a Cabinet, of Seshat.jl's scratch space, that it lacks; then the files it could not keep; then Seshat.jl's
 * published models not downloaded; then Tesseract.
 */
async function readModels(fileService: IFileService, commandService: ICommandService, userHome: URI, cabinetModels: URI | undefined): Promise<IAtrModel[]> {
	const scratchFolder = joinPath(userHome, '.julia', 'scratchspaces', SESHAT_UUID, 'models');
	const known = knownModels();
	// Where Seshat.jl downloads a published model: its folder in the Pollis Cabinet, else, outside Pollis, its scratch space
	const seshatFolder = (model: IKnownModel) => cabinetModels ? joinPath(cabinetModels, model.folder ?? modelFolderName(model.name)) : scratchFolder;
	// A model Pollis knows by the name of its file; one of Seshat.jl's only in a folder Seshat.jl downloads it into
	const knownAt = (file: URI | undefined) => file ? known.find(model => model.file === basename(file) && (!model.seshat || isEqual(dirname(file), seshatFolder(model)) || isEqual(dirname(file), scratchFolder))) : undefined;
	// The models in models/atr of the Pollis Cabinet, where Pollis has Seshat.jl download them; Seshat.jl's scratch space,
	// where it downloads them run outside Pollis, only when there is no Cabinet
	const files = await modelFiles(fileService, cabinetModels ?? scratchFolder);
	const records = async () => [...await atrRecords(commandService, 'recognition'), ...await atrRecords(commandService, 'segmentation')];
	let kept = await records();
	const keptFiles = new Set(kept.map(record => textField(record, 'file')).filter(path => path));
	const lacking = files.filter(found => !keptFiles.has(found.resource.fsPath));
	if (lacking.length) {
		let written = false;
		for (const found of lacking) {
			written = await keepModelFile(fileService, commandService, found.resource, found.mtime).catch(() => false) || written;
		}
		if (written) {
			kept = await records();
		}
	}
	const models: IAtrModel[] = [];
	const add = async (model: Omit<IAtrModel, 'metadata' | 'vgsl'>, found: { resource: URI; mtime: number } | undefined) => {
		const [metadata, vgsl] = found ? await Promise.all([krakenMetadata(fileService, found.resource), fileVgsl(fileService, found)]) : [undefined, undefined];
		models.push({ ...model, metadata, vgsl: textField(model.record, 'vgsl') ?? vgsl });
	};
	for (const record of kept) {
		const path = textField(record, 'file');
		const file = path ? URI.file(path) : undefined;
		const found = file ? files.find(candidate => isEqual(candidate.resource, file)) : undefined;
		const onComputer = !!found || (!!file && await fileService.exists(file));
		await add({
			id: record.sha256 ?? path ?? textField(record, 'label') ?? String(models.length),
			kind: record.model_type,
			kindGuessed: false,
			file,
			bytes: found?.bytes,
			onComputer,
			record,
			known: knownAt(file),
		}, found);
	}
	for (const found of files) {
		if (models.some(model => model.file && isEqual(model.file, found.resource))) {
			continue;
		}
		const model = knownAt(found.resource);
		await add({
			id: found.resource.toString(),
			kind: model?.kind ?? kindOfFile(found.resource),
			kindGuessed: !model,
			file: found.resource,
			bytes: found.bytes,
			onComputer: true,
			known: model,
		}, found);
	}
	for (const model of known.filter(candidate => candidate.seshat)) {
		if (!models.some(other => other.known === model)) {
			models.push({ id: `published:${model.file}`, kind: model.kind, kindGuessed: false, file: joinPath(seshatFolder(model), model.file), onComputer: false, known: model });
		}
	}
	// Tesseract, with the models of tessdata_best Seshat.jl has downloaded, in its folder tesseract of models/atr, or,
	// without a Cabinet, of its scratch space
	for (const model of known.filter(candidate => candidate.engine === 'tesseract')) {
		const folder = joinPath(cabinetModels ?? scratchFolder, 'tesseract');
		const downloaded = (await tesseractFiles(fileService, folder)).sort();
		models.push({ id: 'tesseract', kind: model.kind, kindGuessed: false, file: folder, onComputer: downloaded.length > 0, known: model, downloaded });
	}
	return models;
}

/** The models of Tesseract in `folder`, by their names: `lat` for lat.traineddata, `script/Latin` for script/Latin.traineddata. */
async function tesseractFiles(fileService: IFileService, folder: URI): Promise<string[]> {
	const names: string[] = [];
	const read = async (at: URI, prefix: string) => {
		try {
			for (const child of (await fileService.resolve(at)).children ?? []) {
				if (child.isDirectory && !prefix && child.name === 'script') {
					await read(child.resource, 'script/');
				} else if (!child.isDirectory && child.name.endsWith('.traineddata')) {
					names.push(prefix + child.name.slice(0, -'.traineddata'.length));
				}
			}
		} catch {
			// A folder not made yet has no models
		}
	};
	await read(folder, '');
	return names;
}

/**
 * The family of a network, from its VGSL specification: CNN for convolutions, LSTM or BiLSTM for long short-term
 * memory layers, one way or both, GRU or BiGRU for gated recurrent units, joined by +.
 */
function familyOf(vgsl: string): string | undefined {
	const blocks = vgsl.replace(/\{[^}]*\}/g, '').replace(/^\[|\]$/g, '').split(/\s+/).slice(1);
	const parts: string[] = [];
	const add = (part: string) => {
		if (!parts.includes(part)) {
			parts.push(part);
		}
	};
	for (const block of blocks) {
		if (/^C[rstlm]?\d/.test(block)) {
			add('CNN');
		} else if (/^L[fbr][xy]/.test(block)) {
			add(block[1] === 'b' ? 'BiLSTM' : 'LSTM');
		} else if (/^G[fbr][xy]/.test(block)) {
			add(block[1] === 'b' ? 'BiGRU' : 'GRU');
		}
	}
	return parts.length ? parts.join(' + ') : undefined;
}

/** The texts of the rows and their details, made here as the handler makes the rows. */
function rowTexts() {
	const colourModes: Readonly<Record<string, string>> = { L: localize('atrModels.greyscale', "Greyscale"), RGB: localize('atrModels.colourMode', "Colour"), '1': localize('atrModels.blackAndWhite', "Black and White") };
	return {
		none: '\u2013',
		recognitionOnly: localize('atrModels.recognitionOnly', "A recognition model only: it reads the lines a segmentation model finds"),
		segmentationOnly: localize('atrModels.segmentationOnly', "A segmentation model only: it finds the lines a recognition model reads"),
		rulesHint: localize('atrModels.rulesHint', "Tesseract's layout analysis: it finds the columns, blocks and lines of a page by rules with parameters, not by a neural network, from the tab-stops the page was set with (Smith, 2009)"),
		tesseractNetwork: localize('atrModels.tesseractNetwork', "Tesseract's LSTM engine: convolutions, then LSTM layers that read along the line"),
		kindGuessed: localize('atrModels.kindGuessed', "Read from the name of the file: PollisATR records the kind once the Transcription panel loads the model"),
		yes: localize('atrModels.yes', "Yes"),
		no: localize('atrModels.no', "No"),
		tesseractLexicon: localize('atrModels.tesseractLexicon', "Each model holds a list of the words of its language, which its reading prefers; Tesseract takes words of your own as well"),
		range: (low: string, high: string) => localize('atrModels.range', "{0} to {1}", low, high),
		rangeHint: localize('atrModels.rangeHint', "The fewest and the most among its models, one for each language and script"),
		languageCount: (count: number) => localize('atrModels.languageCount', "{0} languages", count),
		scriptCount: (count: number) => localize('atrModels.scriptCount', "{0} scripts", count),
		listHint: localize('atrModels.listHint', "Open the page of Tesseract's documentation that lists them; Search finds Tesseract by any of them"),
		krakenLexicon: localize('atrModels.krakenLexicon', "Kraken reads each line character by character, with no list of words"),
		python: localize('atrModels.python', "Python"),
		cpp: localize('atrModels.cpp', "C++"),
		julia: localize('atrModels.julia', "Julia"),
		pytorch: localize('atrModels.pytorch', "PyTorch"),
		seshatFramework: localize('atrModels.seshatFramework', "Seshat.jl"),
		ownFramework: localize('atrModels.ownFramework', "Own"),
		krakenMade: localize('atrModels.krakenMade', "Trained by Kraken, in Python, with PyTorch"),
		tesseractMade: localize('atrModels.tesseractMade', "Trained by Tesseract's own training, lstmtraining, in C++, with no outside framework"),
		seshatMade: localize('atrModels.seshatMade', "Fine-tuned by fine_tune of Seshat.jl, in Julia: Seshat's own layers, computed with NNlib.jl"),
		fineTuneHint: (base: string) => localize('atrModels.fineTuneHint', "Fine-tuned from {0} by fine_tune of Seshat.jl, with this label", base),
		notFineTuned: localize('atrModels.notFineTuned', "Not a model fine-tuned by Seshat.jl"),
		tesseractFirstUsed: localize('atrModels.tesseractFirstUsed', "Seshat.jl downloads a model of Tesseract the first time the Transcription panel reads with it"),
		tesseractModels: localize('atrModels.tesseractModels', "Models on this computer"),
		trained: localize('atrModels.trained', "Trained"),
		print: localize('atrModels.print', "Print"),
		notRecorded: localize('atrModels.notRecorded', "Not Recorded"),
		yourOwnFile: localize('atrModels.yourOwnFile', "Your Own File"),
		whenFirstUsed: localize('atrModels.whenFirstUsed', "Downloaded When First Used"),
		whenFirstUsedHint: localize('atrModels.whenFirstUsedHint', "Seshat.jl downloads the model the first time the Transcription panel runs it"),
		notFound: localize('atrModels.notFound', "File Not Found"),
		notFoundHint: localize('atrModels.notFoundHint', "PollisATR keeps the model, but its file is no longer where it was loaded from"),
		paperHint: localize('atrModels.paperHint', "Open the work that documents the model"),
		model: localize('atrModels.modelSection', "Model"),
		file: localize('atrModels.file', "File"),
		onComputer: localize('atrModels.onComputer', "On this computer"),
		vgsl: localize('atrModels.vgsl', "VGSL"),
		baseModel: localize('atrModels.baseModel', "Base model"),
		normalization: localize('atrModels.normalization', "Unicode normalization"),
		colour: localize('atrModels.colour', "Sees the page in"),
		lines: localize('atrModels.lines', "Lines it reads"),
		finds: localize('atrModels.finds', "Lines and regions it finds"),
		checkpoints: localize('atrModels.checkpoints', "Checkpoints of its training"),
		loss: localize('atrModels.loss', "Last training loss"),
		authors: localize('atrModels.authors', "Authors"),
		licence: localize('atrModels.licence', "Licence"),
		downloaded: localize('atrModels.downloaded', "Downloaded"),
		firstLoaded: localize('atrModels.firstLoaded', "First loaded"),
		lastLoaded: localize('atrModels.lastLoaded', "Last loaded"),
		published: localize('atrModels.published', "Published at"),
		papers: localize('atrModels.papers', "Papers"),
		modes: colourModes,
	};
}

function percent(value: number): string {
	return `${(value * 100).toFixed(2)}%`;
}

function megabytes(bytes: number): string {
	return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
}

/** The format of a model's file, by its extension. */
function formatOf(file: URI | undefined): string | undefined {
	const extension = file ? extname(file).toLowerCase() : '';
	return extension === '.mlmodel' ? 'mlmodel' : extension === '.safetensors' ? 'safetensors' : undefined;
}

/** A work as the details of a model list it: its authors as Pollis cites them, its year, title and venue, and its link. */
function paperLine(reference: IReference): ICatalogueDetailLine {
	const venue = referenceVenue(reference);
	const url = reference.doi ? `https://doi.org/${reference.doi}` : reference.url;
	return {
		text: `${citedAuthors(reference)} (${reference.year ?? ''}). ${reference.title}${venue ? `. ${venue}` : ''}.`,
		...(url ? { url, urlText: reference.doi || url } : {}),
	};
}

/**
 * A model as a row of the catalogue: its name, linked to the work that documents it, its fine-tune, how it finds the
 * lines and how it reads them, its lexicon, year, programming language, framework, format, weights and size; its training corpus, material, languages, period and
 * character set; its accuracies on characters and words; and its source. Its file, whether it is on this computer, VGSL, how it reads, its training and papers in its details.
 */
function atrRow(model: IAtrModel, papers: ReadonlyMap<string, IReference>, text: ReturnType<typeof rowTexts>): ICatalogueRow {
	const { record, known, metadata } = model;
	const name = known?.name ?? textField(record, 'name') ?? metadata?.summary ?? textField(record, 'label') ?? (model.file ? basename(model.file) : model.id);
	const recorded = textField(record, 'languages')?.split(/\s*,\s*/).filter(language => language);
	const languages = known?.languages.length ? known.languages : recorded ?? (metadata?.language ?? []).map(code => LANGUAGES[code] ?? code);
	const words = [name, textField(record, 'label'), model.file ? basename(model.file) : undefined, textField(record, 'training_data')].filter(word => word).join(' ');
	const material = known?.material ?? (/print|imprim|incunab|druck/i.test(words) ? text.print : undefined);
	// The corpus of a model Pollis knows is what Pollis knows, Not Recorded when it was published as no corpus, whatever an
	// earlier version of the page recorded for it in PollisATR
	const trainedOn = known ? known.trainedOn : textField(record, 'training_data');
	// Where it is published: the page Pollis knows, else the one its download recorded
	const sourceUrl = known?.url ?? textField(record, 'source');
	const source = known?.source ?? (sourceUrl && /zenodo\.org/.test(sourceUrl) ? 'Zenodo' : undefined);
	const accuracy = numberField(record, 'best_accuracy') ?? metadata?.accuracy;
	const wordAccuracy = numberField(record, 'best_word_accuracy');
	const characters = numberField(record, 'labels') ?? (metadata?.graphemes?.length || undefined);
	const weights = numberField(record, 'weights');
	const bytes = model.bytes ?? known?.bytes;
	const family = known?.recognition ?? (model.vgsl ? familyOf(model.vgsl) : undefined);
	const format = known?.format ?? formatOf(model.file);
	// Every model of Kraken reads without a lexicon; the models Pollis knows say whether they hold one
	const lexicon = known?.lexicon ?? false;
	const script = known?.script ?? textField(record, 'script') ?? (metadata?.script?.length ? metadata.script.map(code => SCRIPTS[code] ?? code).join(', ') : undefined);
	const tesseract = known?.engine === 'tesseract';
	// A model fine-tuned by Seshat.jl: its label is that of the model it was fine-tuned from, `:` and the label given to
	// fine_tune, as `catmus-medieval-1.6.2:my_fine_tune_01`
	const baseModel = textField(record, 'base_model');
	const label = textField(record, 'label');
	const fineTune = baseModel ? (label?.startsWith(`${baseModel}:`) ? label.slice(baseModel.length) : label) : undefined;
	// The software that trained it: Tesseract's own, Seshat.jl for a fine-tune of its, else Kraken, which wrote its file
	const made = tesseract ? { language: text.cpp, framework: text.ownFramework, hint: text.tesseractMade }
		: baseModel ? { language: text.julia, framework: text.seshatFramework, hint: text.seshatMade }
			: { language: text.python, framework: text.pytorch, hint: text.krakenMade };
	// The work that documents the model: the one Pollis knows, else the first its record cites
	const keys = [...new Set([...(known?.paper ? [known.paper] : []), ...(textField(record, 'references')?.split(/[\s,;]+/).filter(key => key) ?? [])])];
	const paper = keys.map(key => papers.get(key)).find(reference => reference);
	const paperUrl = paper?.doi ? `https://doi.org/${paper.doi}` : paper?.url;

	const lines: ICatalogueDetailLine[] = [];
	const add = (label: string, value: string | undefined) => {
		if (value) {
			lines.push({ label, text: value });
		}
	};
	add(text.file, model.file?.fsPath);
	add(text.onComputer, model.onComputer ? undefined : known?.seshat ? `${text.whenFirstUsed}: ${text.whenFirstUsedHint}` : tesseract ? `${text.whenFirstUsed}: ${text.tesseractFirstUsed}` : `${text.notFound}: ${text.notFoundHint}`);
	add(text.vgsl, model.vgsl?.replace(/\{[^}]*\}/g, ''));
	add(text.trained, known?.trained);
	add(text.tesseractModels, model.downloaded?.join(', '));

	add(text.baseModel, textField(record, 'base_model'));
	add(text.normalization, textField(record, 'normalization'));
	const mode = textField(record, 'one_channel_mode');
	add(text.colour, mode ? text.modes[mode] ?? mode : undefined);
	add(text.lines, textField(record, 'seg_type'));
	add(text.finds, textField(record, 'kinds'));
	add(text.checkpoints, numberField(record, 'checkpoints')?.toLocaleString());
	add(text.loss, numberField(record, 'last_train_loss')?.toLocaleString(undefined, { maximumFractionDigits: 2 }));
	const firstLoaded = numberField(record, 'first_loaded');
	const lastLoaded = numberField(record, 'last_loaded');
	add(text.authors, textField(record, 'authors'));
	add(text.licence, textField(record, 'licence'));
	const downloadedAt = numberField(record, 'downloaded');
	add(text.downloaded, downloadedAt === undefined ? undefined : new Date(downloadedAt).toLocaleString());
	add(text.firstLoaded, firstLoaded === undefined ? undefined : new Date(firstLoaded).toLocaleString());
	add(text.lastLoaded, lastLoaded === undefined ? undefined : new Date(lastLoaded).toLocaleString());
	if (sourceUrl) {
		lines.push({ label: text.published, text: source ?? '', url: sourceUrl, urlText: sourceUrl });
	}
	const details: ICatalogueDetailSection[] = lines.length ? [{ heading: text.model, lines }] : [];
	const cited = keys.map(key => papers.get(key)).filter((reference): reference is IReference => !!reference);
	if (cited.length) {
		details.push({ heading: text.papers, lines: cited.map(paperLine) });
	}
	const notRecorded = { text: text.notRecorded, muted: true };
	// How the model finds the lines and how it reads them: the family of its network for its own kind, a dash for the
	// other kind, and Tesseract's rules
	const network = family ? { text: family, hint: tesseract ? text.tesseractNetwork : model.vgsl?.replace(/\{[^}]*\}/g, '') } : notRecorded;
	const guessed = model.kindGuessed ? { hint: text.kindGuessed } : {};
	const segmentation = known?.segmentation ? { text: known.segmentation, hint: text.rulesHint } : model.kind === 'segmentation' ? { ...network, ...guessed } : { text: text.none, hint: text.recognitionOnly, ...guessed };
	const recognition = model.kind === 'recognition' ? { ...network, ...guessed } : { text: text.none, hint: text.segmentationOnly, ...guessed };
	const year = known?.year;

	return {
		id: model.id,
		search: [words, ...languages, ...known?.scripts ?? [script ?? '']].join(' ').toLowerCase(),
		cells: {
			name: { text: name, ...(paper && paperUrl ? { url: paperUrl, hint: `${text.paperHint}: ${citedAuthors(paper)} (${paper.year})` } : {}) },
			fineTune: fineTune && baseModel ? { text: fineTune, hint: text.fineTuneHint(baseModel) } : { text: text.none, hint: text.notFineTuned },
			segmentation,
			recognition,
			lexicon: { text: lexicon ? text.yes : text.no, hint: lexicon ? text.tesseractLexicon : text.krakenLexicon },
			year: year === undefined ? {} : { text: String(year), sort: year, ...(known?.yearHint ? { hint: known.yearHint } : {}) },
			language: { text: made.language, hint: made.hint },
			framework: { text: made.framework, hint: made.hint },
			format: format ? { text: format } : {},
			weights: weights === undefined ? {} : { text: `${(weights / 1e6).toFixed(1)} M`, sort: weights, hint: weights.toLocaleString() },
			size: known?.sizeRange ? { text: text.range(megabytes(known.sizeRange[0]), megabytes(known.sizeRange[1])), sort: known.sizeRange[1], hint: text.rangeHint } : bytes === undefined ? {} : { text: megabytes(bytes), sort: bytes },
			trainedOn: trainedOn ? { text: trainedOn } : notRecorded,
			material: material ? { text: material } : notRecorded,
			languages: known?.listUrl ? { text: text.languageCount(languages.length), url: `${known.listUrl}#languages`, hint: text.listHint } : languages.length ? { text: languages.join(', ') } : notRecorded,
			scripts: known?.listUrl && known.scripts ? { text: text.scriptCount(known.scripts.length), url: `${known.listUrl}#scripts`, hint: text.listHint } : script ? { text: script } : notRecorded,
			period: known?.period ? { text: known.period } : notRecorded,
			characters: known?.characterRange ? { text: text.range(known.characterRange[0].toLocaleString(), known.characterRange[1].toLocaleString()), sort: known.characterRange[1], hint: text.rangeHint } : characters === undefined ? {} : { number: characters },
			accuracy: accuracy === undefined ? {} : { text: percent(accuracy), sort: accuracy },
			wordAccuracy: wordAccuracy === undefined ? {} : { text: percent(wordAccuracy), sort: wordAccuracy },
			source: { text: source ?? text.yourOwnFile },
		},
		...(details.length ? { details } : {}),
	};
}

/**
 * The inputs of the Transcription panel that load the models picked, at most one of each kind: a published model of
 * Seshat.jl by its choice, Tesseract by its choice in Step 3.1, and in Step 2.1 too without a segmentation model
 * picked, another by Load with the path of its file; undefined, with the reason, when they cannot be loaded.
 */
function transcriptionInputs(picked: readonly IAtrModel[]): { inputs?: Record<string, string>; problem?: string } {
	const inputs: Record<string, string> = {};
	for (const kind of ['recognition', 'segmentation'] as const) {
		const models = picked.filter(model => model.kind === kind);
		if (models.length > 1) {
			return { problem: localize('atrModels.oneOfEach', "Pick at most one recognition model and one segmentation model: the Transcription panel loads one of each.") };
		}
		const model = models[0];
		if (!model) {
			continue;
		}
		if (model.known?.engine === 'tesseract') {
			// Tesseract reads the lines, and finds them too when no segmentation model is picked
			Object.assign(inputs, { recogniser: 'tesseract' }, picked.some(other => other.kind === 'segmentation') ? {} : { segmenter: 'tesseract' });
		} else if (model.known?.seshat) {
			Object.assign(inputs, model.known.seshat);
		} else if (model.file && model.onComputer) {
			Object.assign(inputs, kind === 'recognition' ? { recogniser: 'own', modelFile: model.file.fsPath } : { segmenter: 'own', segmenterFile: model.file.fsPath });
		} else {
			return { problem: localize('atrModels.noFile', "The file of {0} is no longer on this computer.", model.file ? basename(model.file) : model.id) };
		}
	}
	return { inputs };
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens ATR Models, or shows it again when it is open. */
async function openAtrModelsPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const editorService = accessor.get(IEditorService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);
	const contextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('atrModels.title', "ATR Models");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.atrModels',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, 40)));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'atrModels', title, ATRMODELS_METADATA.atrModels, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	const userHome = pathService.userHome({ preferLocal: true });
	/** The works of PollisReferences, as a panel lists them, by their keys. */
	const library = new ReferenceLibrary(fileService, userHome);

	let models: IAtrModel[] = [];
	const send = (state: ICatalogueState) => webviewInput.webview.postMessage(state);
	const sendState = async () => {
		const cabinetModels = await atrModelsFolder(contextService, fileService, configurationService, false);
		const [read, { references }] = await Promise.all([readModels(fileService, commandService, userHome, cabinetModels), library.pollis()]);
		models = read;
		const keys = new Set(models.flatMap(model => [...(model.known?.paper ? [model.known.paper] : []), ...(textField(model.record, 'references')?.split(/[\s,;]+/) ?? [])]));
		const papers = new Map(references.filter(reference => keys.has(reference.key)).map(reference => [reference.key, reference] as const));
		const text = rowTexts();
		send({
			command: 'state',
			rows: models.map(model => atrRow(model, papers, text)),
			summary: localize('atrModels.summary', "{0} recognition, {1} segmentation", models.filter(model => model.kind === 'recognition').length, models.filter(model => model.kind === 'segmentation').length),
			countHint: joinPath(userHome, '.pollis', 'atr', 'PollisATR.duckdb').fsPath,
		});
	};
	// Read again when the page has the focus again, as the Transcription panel may have loaded a model meanwhile
	disposables.add(webviewInput.webview.onDidFocus(() => sendState().catch(error => send({ command: 'state', error: toErrorMessage(error) }))));

	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await sendState().catch(error => send({ command: 'state', error: toErrorMessage(error) }));
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && message.url === ZENODO_LINK) {
				const search: IZenodoSearch = { community: KRAKEN_MODELS_COMMUNITY };
				await commandService.executeCommand(ZENODO_REPOSITORY_COMMAND_ID, search);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			} else if (message.command === 'action' && hasKey(message, { action: true, ids: true })) {
				const picked = models.filter(model => message.ids.includes(model.id));
				if (message.action === 'transcription') {
					const { inputs, problem } = transcriptionInputs(picked);
					if (problem || !inputs) {
						notificationService.info(problem ?? '');
						return;
					}
					await commandService.executeCommand(TRANSCRIPTION_COMMAND_ID, inputs);
				} else if (message.action === 'folder') {
					const files = picked.filter(model => model.onComputer && model.file);
					if (!files.length) {
						notificationService.info(localize('atrModels.noFolder', "None of the models picked is on this computer yet."));
						return;
					}
					for (const model of files) {
						await commandService.executeCommand('revealFileInOS', model.file);
					}
				}
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageHtml(rows: number): string {
	const intro = namesLabelHtml(localize('atrModels.intro', "ATR Models lists the models of automatic text recognition (ATR) on this computer: segmentation models, which find the lines of a page, and recognition models, which read them. They are the models in `models/atr` of the Pollis Cabinet, where Zenodo Repository and `Seshat.jl` download them, and those the Transcription panel has loaded, all kept in the database PollisATR, and the published models of `Seshat.jl` not downloaded yet, and Tesseract, with its models of tessdata_best for 123 languages and 37 scripts. A model's name opens the work that documents it."));
	const more = localize('atrModels.findMore', "Find More on Zenodo");
	const moreHint = localize('atrModels.findMoreHint', "Open Zenodo Repository on Kraken's community of models, whose files the Transcription panel reads");
	return buildCatalogueHtml({
		title: localize('atrModels.title', "ATR Models"),
		omitPoweredBy: !ATRMODELS_METADATA.atrModels.packages.length,
		introHtml: `${intro} <button class="link findMore" data-url="${ZENODO_LINK}" title="${htmlEsc(moreHint)}">${htmlEsc(more)}</button>`,
		extraCss: `${compareCss}
		.container { max-width: none; }
		button.findMore { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; }
		button.findMore:hover { text-decoration: underline; }`,
		rows,
		sortColumn: 'name',
		groups: [
			{ id: 'model', label: localize('atrModels.modelGroup', "Model"), hint: localize('atrModels.modelGroupHint', "The model itself: its name and fine-tune, how it finds and reads the lines, its lexicon and year, the programming language and framework it was trained with, and its file") },
			{ id: 'training', label: localize('atrModels.trainingGroup', "Training"), hint: localize('atrModels.trainingGroupHint', "The lines it was trained on") },
			{ id: 'accuracy', label: localize('atrModels.accuracyGroup', "Accuracy"), hint: localize('atrModels.accuracyGroupHint', "The share read right on its validation lines, at the best point of its training") },
		],
		columns: [
			{ id: 'name', label: localize('atrModels.name', "Name"), hint: localize('atrModels.nameHint', "The model's name, a link to the work that documents it when there is one"), kind: 'title', group: 'model' },
			{ id: 'fineTune', label: localize('atrModels.fineTune', "Fine-Tune"), hint: localize('atrModels.fineTuneColumnHint', "For a model fine-tuned by Seshat.jl, as in the Transcription panel, the label given to fine_tune, after the label of the model it was fine-tuned from; a dash for any other model"), group: 'model' },
			{ id: 'segmentation', label: localize('atrModels.segmentationColumn', "Segmentation"), hint: localize('atrModels.segmentationHint', "How it finds the lines of a page: the kinds of layer of a segmentation model's network, read from its VGSL specification, Rules for Tesseract's layout analysis, a dash for a model that does not find lines"), filter: true, group: 'model' },
			{ id: 'recognition', label: localize('atrModels.recognitionColumn', "Recognition"), hint: localize('atrModels.recognitionHint', "How it reads each line: the kinds of layer of its network, CNN for convolutions, LSTM or BiLSTM for long short-term memory, GRU or BiGRU for gated recurrent units; a dash for a model that does not read"), filter: true, group: 'model' },
			{ id: 'lexicon', label: localize('atrModels.lexicon', "Lexicon"), hint: localize('atrModels.lexiconHint', "Whether it holds a list of words that its reading prefers"), filter: true, group: 'model' },
			{ id: 'year', label: localize('atrModels.year', "Year"), hint: localize('atrModels.yearHint', "The year of its newest version, or, for Tesseract, of the newest version of Tesseract"), filter: true, group: 'model' },
			{ id: 'language', label: localize('atrModels.programmingLanguage', "Programming Language"), hint: localize('atrModels.programmingLanguageHint', "The programming language of the software that trained it: Python for Kraken, C++ for Tesseract, Julia for Seshat.jl"), filter: true, group: 'model' },
			{ id: 'framework', label: localize('atrModels.framework', "Framework"), hint: localize('atrModels.frameworkHint', "The framework of neural networks it was trained with: PyTorch for Kraken, Seshat.jl for a model fine-tuned by it, Own for Tesseract, which trains its networks with code of its own"), filter: true, group: 'model' },
			{ id: 'format', label: localize('atrModels.format', "Format"), hint: localize('atrModels.formatHint', "The format of its file: mlmodel, Kraken's Core ML format, safetensors, or traineddata, Tesseract's"), filter: true, group: 'model' },
			{ id: 'weights', label: localize('atrModels.weights', "Weights"), hint: localize('atrModels.weightsHint', "The number of its weights, in millions"), kind: 'number', group: 'model' },
			{ id: 'size', label: localize('atrModels.size', "Size"), hint: localize('atrModels.sizeHint', "The size of its file"), kind: 'number', group: 'model' },
			{ id: 'trainedOn', label: localize('atrModels.corpus', "Corpus"), hint: localize('atrModels.corpusHint', "The corpus of transcribed lines it was trained on"), filter: true, group: 'training' },
			{ id: 'material', label: localize('atrModels.material', "Material"), hint: localize('atrModels.materialHint', "Whether it was trained on manuscripts or on printed books"), filter: true, group: 'training' },
			{ id: 'languages', label: localize('atrModels.languages', "Languages"), hint: localize('atrModels.languagesHint', "The languages of the lines it was trained on; Search finds the models by them. For Tesseract, a link to the page that lists them"), group: 'training' },
			{ id: 'scripts', label: localize('atrModels.scripts', "Scripts"), hint: localize('atrModels.scriptsHint', "The scripts of the lines it was trained on; for Tesseract, a link to the page that lists them"), filter: true, group: 'training' },
			{ id: 'period', label: localize('atrModels.period', "Period"), hint: localize('atrModels.periodHint', "The centuries of the documents it was trained on"), group: 'training' },
			{ id: 'characters', label: localize('atrModels.characterSet', "Character Set"), hint: localize('atrModels.characterSetHint', "The number of characters a recognition model can write: letters, signs and digits, or the characters of Chinese, Japanese or Korean"), kind: 'number', group: 'training' },
			{ id: 'accuracy', label: localize('atrModels.characterAccuracy', "Character"), hint: localize('atrModels.characterAccuracyHint', "The share of characters read right on its validation lines, at the best point of its training, as its file or its published metadata records it"), kind: 'number', group: 'accuracy' },
			{ id: 'wordAccuracy', label: localize('atrModels.wordAccuracy', "Word"), hint: localize('atrModels.wordAccuracyHint', "The share of words read right on its validation lines, at the best point of its training"), kind: 'number', group: 'accuracy' },
			{ id: 'source', label: localize('atrModels.source', "Source"), hint: localize('atrModels.sourceHint', "Where it is published: Zenodo, Kraken, tessdata_best, or Your Own File for a model loaded from a file of yours"), filter: true },
		],
		ticks: true,
		text: {
			count: localize('atrModels.count', "{0} of {1} models"),
			searchHint: localize('atrModels.searchHint', "The models whose name, file, corpus or languages hold these words"),
			noMatch: localize('atrModels.noMatch', "No model matches the search and the filters."),
			loading: localize('atrModels.loading', "Reading the models on this computer..."),
			unreadable: localize('atrModels.unreadable', "The models could not be read: {0}"),
		},
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: ATR_MODELS_PAGE_COMMAND_ID, title: localize2('atrModels.action', "Browse ATR Models"), category: localize2('atrModels.category', "Explore"), f1: true });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openAtrModelsPage(accessor);
	}
});
