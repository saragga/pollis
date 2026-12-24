/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { decodeBase64, encodeHex, VSBuffer } from '../../../../base/common/buffer.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { basename, dirname, extname, isEqual, joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IChecksumService } from '../../../../platform/checksum/common/checksumService.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { compareCss } from '../../compose/browser/compareShared.js';
import { ATR_MODELS_COMMAND_ID, AtrValue, IAtrModelRecord, PORTED_MODELS } from '../../compose/common/askPollis.js';
import { citedAuthors, IReference, ReferenceLibrary, referenceVenue } from '../../model/browser/common/referenceLibrary.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { ATRMODELS_METADATA } from '../../model/browser/webviews/atrModels.data.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCard, ICatalogueDetailLine, ICatalogueDetailSection, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc, namesLabelHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, pollisCabinetFolder, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { IZenodoSearch, KRAKEN_MODELS_COMMUNITY, ZENODO_REPOSITORY_COMMAND_ID } from '../common/zenodo.js';
import { atrModelCards } from './atrModelCards.js';
import { scriptFamilies, scriptsOverview, scriptsOverviewRows } from './atrScripts.js';

// Text Recognition Models by Script Type, from Explore > Automatic Text Transcription > Browse Text Recognition Models by Script Type... (explore.contribution.ts), in the Catalogue style of
// the scaffold (scaffoldCatalogue.ts): the models of automatic text recognition on this computer, segmentation models,
// which find the lines of a page, and recognition models, which read them. A row for each model the Transcribe a Document panel
// loaded or Zenodo Repository downloaded, which PollisATR keeps (the command ATR_MODELS_COMMAND_ID); and for each of
// Seshat.jl's published models not installed yet. Seshat.jl installs its published models as Julia artifacts, in the
// depot's artifacts, read from the Artifacts.toml of its versions installed (seshatArtifacts). A model file in models/atr
// of the Pollis Cabinet, where Zenodo Repository and the Fine-Tune panels save each model in a folder named after it
// (modelFolderName), or, without a Cabinet, in Seshat.jl's scratch space, that PollisATR does not keep yet, as one copied
// there by hand, is kept in it when the page reads it (keepModelFile). Copies of the published models that versions of
// Seshat.jl before its artifacts downloaded there are offered for removal once their artifacts are installed. What PollisATR does not hold comes from the models
// Pollis knows (knownModels), from the metadata.json a model is published with on Zenodo, and from the file itself: its
// VGSL specification and kind, near its start. The link of
// the introduction opens Zenodo Repository on Kraken's community of models.

/** The command that opens the page, from Explore > Automatic Text Transcription > Browse Text Recognition Models by Script Type... */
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

/** Whether the user chose to keep the earlier copies of Seshat.jl's published models, so the page no longer offers to remove them. */
const KEEP_EARLIER_COPIES_KEY = 'pollis.atrModels.keepEarlierCopies';

/** The UUID of Seshat.jl, whose scratch space holds the published models earlier versions of it downloaded outside Pollis. */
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

/** The kinds of model PollisATR keeps, whose files it reads. */
type AtrFileKind = 'recognition' | 'segmentation';

/** The tasks of the page's models: those PollisATR keeps, and the language models of characters that a recognition model reads with. */
type AtrKind = AtrFileKind | 'languageModel';

/**
 * The method by which a model finds the lines or regions of a page, or reads a line: Connectionist Temporal Classification,
 * PARSeq, TrOCR or a vision-language model for a recognition model; Baseline Layout Analysis (BLLA), Tesseract's tab-stop detection, Differentiable Binarization, RTMDet or RT-DETR
 * for a line detection or layout analysis model; modified Kneser-Ney smoothing for a language model of characters estimated by Seshat.jl.
 */
type AtrMethod = 'ctc' | 'parseq' | 'trocr' | 'vlm' | 'blla' | 'tabStops' | 'db' | 'rtmdet' | 'rtdetr' | 'kneserNey';

/** A model Pollis knows, by the name of its file: what its file does not say, and, for Seshat.jl's own, how the Transcribe a Document panel chooses it. */
interface IKnownModel {
	readonly file: string;
	readonly kind: AtrKind;
	readonly name: string;
	/** The name the page shows, when it is not `name`, by which PORTED_MODELS and PollisATR know the model. */
	readonly title?: string;
	/** What it was trained on: Manuscript, Print (with type), Woodblock Print, one or more; left out when its publication does not say. */
	readonly material?: readonly string[];
	readonly materialHint?: string;
	readonly languages: readonly string[];
	readonly script?: string;
	readonly period?: string;
	readonly trainedOn?: string;
	readonly source: string;
	/** Where it is published. */
	readonly url: string;
	/** The key, in PollisReferences, of the work that documents it, which its name links to. */
	readonly paper?: string;
	/** The page that documents it when no work does, as its repository on GitHub or its model card on Hugging Face, which its name links to. */
	readonly documentation?: string;
	readonly bytes?: number;
	/** Its licence, as where it was published gives it, for a model Seshat.jl downloads, whose licence PollisATR does not keep as it keeps that of a model saved by Zenodo Repository. */
	readonly licence?: string;
	/** For a published model of Seshat.jl, the choice of the Transcribe a Document panel that loads it, downloaded the first time; an empty record when the panel does not offer it. */
	readonly seshat?: Readonly<Record<string, string>>;
	/** The folder Seshat.jl downloads it into, in models/atr, when it is not named after the model. */
	readonly folder?: string;
	/** Whether Seshat.jl ports it when PORTED_MODELS does not list it, as tessdata_best, and what the pointer on Ported says. */
	readonly ported?: boolean;
	readonly portedHint?: string;
	/** The engine that runs it, when Tesseract, NDLOCR-Lite, NDLkotenOCR-Lite, NDLkotenOCR, PaddleOCR or PyLaia does, or `transformers` for a model no engine runs, which Hugging Face's Transformers library computes, or `polyscriptor` for Achim Rabus's CRNNs, which his application of that name runs by his own code; else Kraken, which Seshat.jl ports. */
	readonly engine?: 'tesseract' | 'ndlocr' | 'ndlkoten' | 'ndlkotenocr' | 'paddleocr' | 'pylaia' | 'transformers' | 'polyscriptor';
	/** For a model that finds lines, what it gives for each: its baseline, its topline, or a box around it. */
	readonly linesAs?: 'baselines' | 'toplines' | 'boxes';
	/** For a model of layout analysis, which finds the regions of a page, their kinds and reading order, not its lines. */
	readonly layout?: boolean;
	/**
	 * For a model of several files, as NDLOCR-Lite, its networks and its list of characters: their names, all in the folder
	 * Seshat.jl downloads them into, which stands for the model, `file` being the name of that folder; for a language model of
	 * characters, its file in the folder of its recognition model, `file` naming it apart from that model.
	 */
	readonly files?: readonly string[];
	/** For a language model of characters, the name of the recognition model it goes with, as the page shows it. */
	readonly recognitionModel?: string;
	/** For a language model of characters, whether Seshat.jl estimated it, in Julia; else its authors did, with software their model card does not name. */
	readonly estimated?: boolean;
	/** The format of its file, when it is not on this computer to be read by its extension. */
	readonly format?: string;
	/**
	 * Its architecture, for a model whose network is not read from a VGSL specification, as CNN + Transformer, or Rules
	 * for Tesseract's layout analysis, and what the pointer on it says.
	 */
	readonly architecture?: string;
	readonly architectureHint?: string;
	readonly method?: AtrMethod;
	/** For Tesseract's layout analysis, which finds the lines by rules and was never trained: why it has no training, file or accuracy. */
	readonly untrained?: string;
	/**
	 * For Tesseract's layout analysis, which finds the lines of any language by rules: what the pointers on its size,
	 * material, languages, scripts, period and characters say, in place of those of a model's training.
	 */
	readonly ruleHints?: { readonly size: string; readonly material: string; readonly languages: string; readonly scripts: string; readonly period: string; readonly characters: string };
	/** For a model whose file is not read for them: the characters it writes and its weights. */
	readonly characters?: number;
	readonly weights?: number;
	/** Its accuracies on characters and words, as its publication gives them, and what the pointer on them says. */
	readonly accuracy?: number;
	readonly wordAccuracy?: number;
	readonly accuracyHint?: string;
	/** Whether it holds a lexicon, a list of words that its reading prefers, and what the pointer on it says, when not Kraken's. */
	readonly lexicon?: boolean;
	readonly lexiconHint?: string;
	/** For Tesseract, the number of its lexicons, one in each model, and the page that lists its models. */
	readonly lexiconCount?: number;
	readonly lexiconsUrl?: string;
	/**
	 * For the recognition models of tessdata_best, which Tesseract runs, a model for each language and script, all in one row: the number of characters
	 * its models can write and the sizes of their files, the fewest and the most. A model of many scripts, as those of tessdata_best
	 * or PP-OCRv6, gives its languages and scripts as numbers, which Search finds it by, each linked to the page that
	 * lists them: Tesseract's documentation, or the record of PP-OCRv6, whose list is also on the pointer.
	 */
	readonly characterRange?: readonly [number, number];
	/** The range of characters in words, which models have the fewest and the most, and what the pointer on it says. */
	readonly characterText?: string;
	readonly characterHint?: string;
	readonly sizeRange?: readonly [number, number];
	readonly scripts?: readonly string[];
	readonly scriptsHint?: string;
	/** What the pointer on its languages says, for a model of few languages. */
	readonly languagesHint?: string;
	readonly languagesUrl?: string;
	readonly scriptsUrl?: string;
	/** The year of its newest version, or of the newest version of the engine that runs it, and what that version is. */
	readonly year?: number;
	readonly yearHint?: string;
	/** When and on what it was trained, for its details. */
	readonly trained?: string;
	/** What the pointer on its corpus says, as why it is not recorded. */
	readonly trainedOnHint?: string;
	/** The script families of the lines it was trained on, as its sources name them, in the names of the overview (atrScripts.ts). */
	readonly families?: readonly string[];
	/** Where its script families come from, for its details. */
	readonly familiesSource?: string;
}

/**
 * The models of tessdata_best, the most accurate Tesseract runs, as their file, name, whether it is that of a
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

/**
 * The 43 languages of Kraken's PP-OCRv6 Multilingual, as the table of its training data names them, without its mixed
 * lines, German shorthand counted as German and Serbian in Cyrillic as Serbian; those of Classical Armenian and Geʽez
 * are synthetic only.
 */
const PPOCR_LANGUAGES: readonly string[] = [
	'Ancient Greek', 'Arabic', 'Catalan', 'Church Slavonic', 'Classical Armenian', 'Corsican', 'Czech', 'Danish', 'Dutch', 'English', 'Finnish',
	'French', 'Georgian', 'German', 'Geʽez', 'Hebrew', 'Hungarian', 'Irish', 'Italian', 'Latin', 'Latvian', 'Lithuanian',
	'Malayalam', 'Middle Dutch', 'Middle French', 'Norwegian', 'Occitan', 'Ottoman Turkish', 'Persian', 'Picard', 'Polish', 'Portuguese',
	'Romanian', 'Russian', 'Serbian', 'Slovak', 'Slovenian', 'Spanish', 'Swedish', 'Syriac', 'Ukrainian', 'Urdu', 'Yiddish',
];

/** The newest version of Kraken, the engine the Engine column names for the models it runs. */
const KRAKEN_NEWEST = { version: '7.3', date: new Date(2026, 11, 4) };

/** The newest version of Tesseract, and the version Pollis runs, that of Tesseract_jll. */
const TESSERACT_NEWEST = { version: '5.5.5', date: new Date(2026, 10, 26) };
const TESSERACT_RUN = { version: '5.1.0', date: new Date(2022, 2, 1) };

/**
 * Tesseract, which Seshat.jl runs with Tesseract_jll, in two rows: its layout analysis, which finds the lines by rules,
 * and its recognition models of tessdata_best, in one row.
 */
function tesseractModels(): IKnownModel[] {
	const date = (value: Date) => value.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
	const yearHint = localize('atrModels.tesseractYear', "Tesseract {0}, published on {1}, the newest version of the engine. Pollis runs Tesseract {2}, of {3}, the newest version of Tesseract_jll; the models were trained on 29 June 2017 and read the same in both.", TESSERACT_NEWEST.version, date(TESSERACT_NEWEST.date), TESSERACT_RUN.version, date(TESSERACT_RUN.date));
	const layoutYearHint = localize('atrModels.tesseractLayoutYear', "Tesseract {0}, published on {1}, the newest version of the engine. Pollis runs Tesseract {2}, of {3}, the newest version of Tesseract_jll, whose layout analysis lacks the fix of a regression since 5.0.0 (in 5.3.3) and the layout analysis of 5.5.5, which finds more text, inside scan borders, between leaders and at the edges of the image.", TESSERACT_NEWEST.version, date(TESSERACT_NEWEST.date), TESSERACT_RUN.version, date(TESSERACT_RUN.date));
	const trained = localize('atrModels.tesseractTrained', "29 June 2017, for Tesseract 4, on lines rendered in many fonts from the texts of langdata_lstm");
	const print = localize('atrModels.print', "Print");
	// Cherokee and Canadian Aboriginal Syllabics are left out of its scripts, and Cherokee and Inuktitut, written in them,
	// of its languages, as the overview leaves them out
	const leftOut = new Set(['Cherokee', 'Canadian Aboriginal Syllabics', 'Inuktitut']);
	// Its languages without the script or direction of a model, as Serbian for srp and srp_latn
	const languages = [...new Set(TESSDATA_BEST.filter(([, name, script]) => !script && !leftOut.has(name)).map(([, name]) => name.replace(/ \([^)]*\)$/, '')))];
	// Its scripts by their common names: a vertical model is the script of the horizontal one; Japanese is three scripts,
	// and Vietnamese is Latin
	const scriptNames: Readonly<Record<string, readonly string[]>> = {
		'Japanese': ['Kanji', 'Hiragana', 'Katakana'],
		'Han (Simplified)': ['Simplified Chinese'],
		'Han (Traditional)': ['Traditional Chinese'],
		'Vietnamese': ['Latin'],
		'Oriya': ['Odia'],
		'Myanmar': ['Burmese'],
	};
	const scripts = [...new Set(TESSDATA_BEST.filter(([file, name, script]) => script && !file.endsWith('_vert.traineddata') && !leftOut.has(name)).flatMap(([, name]) => scriptNames[name] ?? [name]))];
	const characters = TESSDATA_BEST.map(([, , , , count]) => count);
	// The models with the fewest and the most characters, and those of Chinese, by the name of their file
	const fewest = TESSDATA_BEST.reduce((least, model) => model[4] < least[4] ? model : least);
	const most = TESSDATA_BEST.reduce((largest, model) => model[4] > largest[4] ? model : largest);
	const count = (file: string) => (TESSDATA_BEST.find(([name]) => name === file)?.[4] ?? 0).toLocaleString();
	const plain = (name: string) => name.replace(/ \((?<qualifier>[^)]*)\)$/, ', $<qualifier>');
	const characterText = localize('atrModels.tesseractCharacters', "{0} ({1}) to {2} ({3})", fewest[4].toLocaleString(), plain(fewest[1]), most[4].toLocaleString(), plain(most[1]));
	const characterHint = localize('atrModels.tesseractCharactersHint', "The fewest and the most among its models: {0} for {1}, {2}, and {3} for {4}, {5}. Chinese in its Simplified characters, as in Mainland China and Singapore: {6} for the language (chi_sim) and {7} for the script (script/HanS); in its Traditional characters, as in Taiwan, Hong Kong and Macau: {8} for the language (chi_tra) and {9} for the script (script/HanT). Every model writes Unicode characters, whatever standard a text is encoded in, as GB18030 in Mainland China or Big5 in Taiwan and Hong Kong; forms of a character that differ only by region share one Unicode character, as Unicode unifies them, and are written as that one.",
		fewest[4].toLocaleString(), plain(fewest[1]), fewest[0], most[4].toLocaleString(), plain(most[1]), most[0], count('chi_sim.traineddata'), count('script/HanS.traineddata'), count('chi_tra.traineddata'), count('script/HanT.traineddata'));
	const sizes = TESSDATA_BEST.map(([, , , bytes]) => bytes);
	const list = 'https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html';
	// Each named without the version of the engine, which the Engine column gives
	return [
		{
			// Its layout analysis finds the columns, blocks and lines by rules with parameters, from the tab-stops of the page
			file: 'tesseract-layout-analysis',
			kind: 'segmentation',
			engine: 'tesseract',
			name: localize('atrModels.tesseractLayoutName', "Tesseract Layout Analysis"),
			portedHint: localize('atrModels.tesseractLayoutPorted', "Run by Tesseract itself, through Tesseract_jll, not ported"),
			linesAs: 'baselines',
			material: [print],
			languages: [],
			source: 'Tesseract',
			url: 'https://github.com/tesseract-ocr/tesseract',
			paper: 'Smi2009a',
			architecture: localize('atrModels.rules', "Rules"),
			method: 'tabStops',
			architectureHint: localize('atrModels.rulesHint', "Tesseract's layout analysis: it finds the columns, blocks and lines of a page by rules with parameters, not by a neural network, from the tab-stops the page was set with (Smith, 2009)"),
			untrained: localize('atrModels.untrained', "Rules written in C++, part of Tesseract itself: never trained, with no file of its own"),
			ruleHints: {
				size: localize('atrModels.rulesSize', "No file of its own: the rules are part of Tesseract"),
				material: localize('atrModels.rulesMaterial', "Its rules find the tab-stops a printed page was formatted with, and from them its columns (Smith, 2009)"),
				languages: localize('atrModels.rulesLanguages', "It loads no language data and reads no words: it finds the lines from the shapes of the ink"),
				scripts: localize('atrModels.rulesScripts', "Its rules do not depend on the script, but as Seshat.jl runs it (page segmentation mode 3, without orientation detection) it finds horizontal lines only, not the vertical lines of Chinese, Japanese or Korean"),
				period: localize('atrModels.rulesPeriod', "Never trained, so it has no period of documents"),
				characters: localize('atrModels.rulesCharacters', "A segmentation model writes no characters"),
			},
			year: TESSERACT_NEWEST.date.getFullYear(),
			yearHint: layoutYearHint,
		},
		{
			file: 'tessdata_best',
			kind: 'recognition',
			engine: 'tesseract',
			name: 'Tesseract tessdata_best',
			ported: true,
			portedHint: localize('atrModels.tessdataPorted', "Seshat.jl reads its models in Julia, ported from Tesseract 5.1.0 and checked against it"),
			material: [print],
			languages,
			scripts,
			languagesUrl: `${list}#languages`,
			scriptsUrl: `${list}#scripts`,
			trainedOn: 'langdata_lstm',
			source: 'tessdata_best',
			url: 'https://github.com/tesseract-ocr/tessdata_best',
			// The overview of the engine, with its LSTM line recogniser
			paper: 'Smi2007a',
			format: 'traineddata',
			architecture: 'CNN + LSTM',
			method: 'ctc',
			architectureHint: localize('atrModels.tesseractNetwork', "Tesseract's LSTM engine: convolutions, then LSTM layers that read along the line"),
			lexicon: true,
			// One lexicon in each model, as the table of contents of each of the 160 files says (lstm-word-dawg)
			lexiconCount: TESSDATA_BEST.length,
			lexiconsUrl: list,
			lexiconHint: localize('atrModels.tesseractLexicons', "One in each model of tessdata_best, a list of the words of its language or script that its reading prefers: {0} language models, their vertical ones included, and {1} script models; Tesseract takes words of your own as well. Open the page that lists them", TESSDATA_BEST.filter(([, , script]) => !script).length, TESSDATA_BEST.filter(([, , script]) => script).length),
			characterRange: [Math.min(...characters), Math.max(...characters)],
			characterText,
			characterHint,
			sizeRange: [Math.min(...sizes), Math.max(...sizes)],
			year: TESSERACT_NEWEST.date.getFullYear(),
			yearHint,
			trained,
		},
	];
}

function knownModels(): IKnownModel[] {
	const latin = localize('atrModels.latinScript', "Latin");
	const families = scriptFamilies();
	const print = localize('atrModels.print', "Print");
	const manuscript = localize('atrModels.manuscript', "Manuscript");
	const printLanguages = [localize('atrModels.french', "French"), localize('atrModels.spanish', "Spanish"), localize('atrModels.german', "German"), localize('atrModels.english', "English"), localize('atrModels.corsican', "Corsican"), localize('atrModels.catalan', "Catalan"), localize('atrModels.latin', "Latin"), localize('atrModels.italian', "Italian")];
	const printPeriod = localize('atrModels.printPeriod', "16th to 21st century");
	// NDLkotenOCR-Lite's models: classical books of Japan, to the end of the Edo period, written by hand and printed from
	// woodblocks, as the transcriptions of Minna de Honkoku hold; the Japanese editions of Chinese texts among them are few
	const kotenLanguages = [localize('atrModels.classicalJapanese', "Classical Japanese")];
	const kotenLanguagesHint = localize('atrModels.kotenLanguages', "Classical Japanese. Japanese editions of Classical Chinese texts make up about 1.5% of its training images; the National Diet Library describes it as for Chinese books too, but its own example of one has misreadings");
	const kotenScript = localize('atrModels.kotenScript', "Kanji, Hiragana, Katakana");
	const kotenMaterial = [manuscript, localize('atrModels.woodblockPrint', "Woodblock Print")];
	const kotenMaterialHint = localize('atrModels.kotenMaterialHint', "Books written by hand and books printed from carved woodblocks, both in Kuzushiji, the cursive style of Japanese writing");
	// Kuzushiji, the style of the classical books of Minna de Honkoku, and the Hentaigana in them, among the script families
	const kotenFamilies = [families.kuzushiji, families.hentaigana];
	const kotenFamiliesSource = localize('atrModels.kotenFamilies', "Kuzushiji, the cursive style of Japanese writing of the classical books of Minna de Honkoku, written by hand or printed from woodblocks, with their Hentaigana, which it writes as the standard Hiragana");
	const kotenPeriod = localize('atrModels.kotenPeriod', "To the end of the Edo period (1868)");
	const kotenTrainedOn = localize('atrModels.kotenTrainedOn', "Minna de Honkoku, Japan's National Library classical texts");
	// PaddlePaddle's PP-OCRv6: the languages Seshat.jl records for its recognition model, and the scripts of its 18,709
	// characters, 15,908 of them Han, Simplified and Traditional
	const paddleLanguages = [localize('atrModels.chinese', "Chinese"), localize('atrModels.english', "English"), localize('atrModels.japanese', "Japanese")];
	const paddleScript = localize('atrModels.paddleScript', "Simplified Chinese, Traditional Chinese, Hiragana, Katakana, Latin");
	const paddleTrained = localize('atrModels.paddleTrained', "By PaddlePaddle, with PaddleOCR, in Python with PaddlePaddle, then published as safetensors files with the names of its port to Transformers");
	// The scripts of the table of training data of Kraken's PP-OCRv6
	const ppocrScripts = [localize('atrModels.arabicScript', "Arabic"), localize('atrModels.armenianScript', "Armenian"), localize('atrModels.cyrillicScript', "Cyrillic"), localize('atrModels.ethiopicScript', "Ethiopic"), localize('atrModels.georgianScript', "Georgian"), localize('atrModels.greekScript', "Greek"), localize('atrModels.hebrewScript', "Hebrew"), latin, localize('atrModels.malayalamScript', "Malayalam"), localize('atrModels.syriacScript', "Syriac")];
	// Teklia's PyLaia models: PyLaia's LaiaCRNN, which each reads a line with
	const laiaNetwork = localize('atrModels.himanisNetwork', "PyLaia's LaiaCRNN (Puigcerver, 2017): four convolutions of 12, 24, 48 and 48 channels, a max pooling of 2 by 2 after the first, second and fourth, and three bidirectional LSTM layers of 256 units; it reads a line scaled to 128 rows");
	const laiaPorted = localize('atrModels.laiaPorted', "Seshat.jl reads its folder and computes its network in Julia, as it does Himanis's");
	// Daniel Stökl Ben Ezra's models of medieval Hebrew manuscripts, BiblIA_01 and BiblIAlong02
	const hebrewLanguages = [localize('atrModels.hebrew', "Hebrew"), localize('atrModels.aramaic', "Aramaic")];
	const hebrewScript = localize('atrModels.hebrewScript', "Hebrew");
	const hebrewPeriod = localize('atrModels.hebrewPeriod', "11th to 16th century");
	const arabicScript = localize('atrModels.arabicScript', "Arabic");
	// The language models of characters: six-grams in the ARPA format, each a file of the folder of its recognition model
	const sixGram = localize('atrModels.sixGram', "6-Gram");
	const sixGramHint = localize('atrModels.sixGramHint', "The probability of each character after the five before it, and of each after fewer, to back off to when those five were not seen in its text, written in the ARPA format");
	const languageModel = (model: Omit<IKnownModel, 'kind' | 'format' | 'architecture' | 'architectureHint' | 'engine' | 'seshat' | 'ported' | 'source'> & Partial<Pick<IKnownModel, 'source'>>): IKnownModel => ({
		kind: 'languageModel', format: 'ARPA', architecture: sixGram, architectureHint: sixGramHint, engine: 'pylaia', seshat: {}, ported: true, source: 'Hugging Face', ...model,
	});
	const himanisLanguages = [localize('atrModels.french', "French"), localize('atrModels.latin', "Latin")];
	const catmusPrint = (file: string, size: string, record: string, weights?: number, ported?: Partial<IKnownModel>): IKnownModel => ({
		file, kind: 'recognition', method: 'ctc', name: `CATMuS-Print [${size}]`, material: [print], languages: printLanguages, script: latin, period: printPeriod,
		// Its record says only that it was trained on the data of several projects, published as no corpus
		source: 'Zenodo', url: `https://zenodo.org/records/${record}`, paper: 'GCR2023a',
		// Each was published once, in January 2024
		lexicon: false, year: 2024,
		// Its tensors, counted by Seshat.jl's weight_tensors, for those counted
		...(weights === undefined ? {} : { weights }),
		...ported,
	});
	return [
		{
			file: 'catmus-medieval-1.6.0.mlmodel',
			kind: 'recognition',
			name: 'CATMuS Medieval 1.6.2',
			method: 'ctc',
			material: [manuscript],
			// The languages of its description, those of Spain by the manuscripts of its dataset HTRomance's middle-ages-in-spain
			languages: [localize('atrModels.latin', "Latin"), localize('atrModels.oldFrench', "Old French"), localize('atrModels.middleFrench', "Middle French"), localize('atrModels.italian', "Italian"), localize('atrModels.castilian', "Castilian"), localize('atrModels.catalan', "Catalan"), localize('atrModels.navarrese', "Navarrese")],
			script: latin,
			period: localize('atrModels.catmusPeriod', "8th to 16th century"),
			trainedOn: 'CATMuS Medieval',
			// The scripts its dataset records for its lines on Hugging Face, print aside
			families: [families.caroline, families.textualis, families.semitextualis, families.cursiva, families.hybrida, families.semihybrida, families.humanistica],
			familiesSource: localize('atrModels.catmusFamilies', "As the CATMuS Medieval dataset records the script of its lines on Hugging Face, which follows Derolez's typology (Clérice et al., 2024)"),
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
			// The segmentation model Kraken runs by default, BLLA (baseline layout analysis), as Kraken 7.2 has it, the release
			// Seshat.jl downloads it from; its name links to the work that describes its method, and the Engine column gives
			// the version of Kraken. Seshat.jl downloads it into kiessling-2020, its name before
			name: 'BLLA',
			method: 'blla',
			folder: 'kiessling-2020',
			linesAs: 'baselines',
			material: [manuscript, print],
			languages: [],
			source: 'Kraken',
			url: 'https://github.com/mittagessen/kraken',
			paper: 'Kie2020a',
			bytes: 5047641,
			seshat: { segmenter: 'default' },
			lexicon: false,
			// The newest version of BLLA, committed to Kraken's repository on 21 September 2026
			year: 2026,
			yearHint: localize('atrModels.bllaYear', "BLLA as Kraken 7.2 has it, of 20 November 2026, the release Seshat.jl downloads it from and is checked against: the model of 21 September 2026, its newest version, which Kraken 7.3, of 4 December 2026, has too; Kiessling (2020), which its name links to, describes its method"),
		},
		{
			// The recognition model Kraken runs by default from Kraken 7.3, which kraken ocr reads with when no model is named; the
			// medium of its three sizes, tiny, small and medium. Its file has no VGSL specification: its network is described here
			file: 'medium.safetensors',
			kind: 'recognition',
			name: 'PP-OCRv6 [Medium]',
			title: 'PP-OCRv6 Multilingual',
			material: [manuscript, print],
			// The languages of the table of its training data, as its record names them
			languages: PPOCR_LANGUAGES,
			// Both listed in the table of its training data, in its record
			languagesUrl: 'https://zenodo.org/records/21788410',
			scriptsUrl: 'https://zenodo.org/records/21788410',
			scripts: ppocrScripts,
			scriptsHint: localize('atrModels.ppocrScriptsHint', "{0}, and German shorthand. Open its record, whose table of training data gives each language with its script; Search finds the model by any of them", ppocrScripts.join(', ')),
			// 160 public datasets its record links to, 55 private ones its table counts, and lines made by pangoline
			trainedOn: localize('atrModels.ppocrTrainedOn', "{0} published and {1} private datasets, and synthetic lines", 160, 55),
			source: 'Zenodo',
			url: 'https://zenodo.org/records/21788410',
			paper: 'Kie2026a',
			bytes: 63779644,
			format: 'safetensors',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.ppocrNetwork', "PP-OCRv6 as Kraken has it, the medium of its three sizes, tiny, small and medium: a convolutional backbone, PPLCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head that reads the line character by character"),
			// Seshat.jl downloads it into pp-ocrv6-medium
			folder: 'pp-ocrv6-medium',
			seshat: { recogniser: 'ppocr' },
			lexicon: false,
			// The codec of its file, read from the header of medium.safetensors, and its tensors, with BatchNorm's running statistics
			characters: 1622,
			weights: 15920372,
			// 1 minus its error rates on all the lines of its test set, as its record gives them
			accuracy: 0.9609,
			wordAccuracy: 0.8502,
			accuracyHint: localize('atrModels.ppocrAccuracy', "As its record gives them, on its test set, 5% of the pages of each language and at most 100: 3.91% of characters and 14.98% of words wrong over all lines; 4.93% and 19.07% as averages over its languages. Its test pages come from the same documents as its training pages, so they measure how it reads documents like those it was trained on"),
			trained: localize('atrModels.ppocrTrained', "With Kraken, on three NVIDIA H100, for 12 epochs, on lines normalised to Unicode NFD"),
			// Version of 4 August 2026, the newest of its record
			year: 2026,
			yearHint: localize('atrModels.ppocrYear', "Published on Zenodo on 4 August 2026, its newest version; the recognition model Kraken runs by default since Kraken 7.3, of 4 December 2026. Pollis's default recognition model is CATMuS Medieval, which Seshat.jl runs"),
		},
		{
			// NDLOCR-Lite, of the National Diet Library: three PARSeq networks, for lines of at most 30, 50 and 100 characters,
			// as ONNX files, and its list of characters, NDLmoji.yaml, which Seshat.jl downloads into ndlocr-lite; its
			// layout model, DEIMv2, is not ported
			file: 'ndlocr-lite',
			files: ['parseq-ndl-24x256-30-tiny-499epoch-261124.onnx', 'parseq-ndl-24x384-50-tiny-278epoch-261124.onnx', 'parseq-ndl-24x768-100-tiny-153epoch-261124.onnx', 'NDLmoji.yaml'],
			folder: 'ndlocr-lite',
			kind: 'recognition',
			name: 'NDLOCR-Lite',
			trainedOnHint: localize('atrModels.ndlocrTrainedOn', "Not published; NDLOCR, which it lightens, was trained on the National Diet Library's datasets of its digitised books and magazines"),
			material: [print, manuscript],
			materialHint: localize('atrModels.ndlocrMaterial', "Print, and handwriting in the documents it reads"),
			period: localize('atrModels.ndlocrPeriod', "From the end of the Edo period (1868) on"),
			languages: [localize('atrModels.japanese', "Japanese")],
			script: localize('atrModels.ndlocrScript', "Kanji, Hiragana, Katakana, Latin"),
			source: localize('atrModels.ndl', "National Diet Library"),
			url: 'https://github.com/ndl-lab/ndlocr-lite',
			// No work documents it: PARSeq's, which the pointer on its architecture names, describes only its network
			documentation: 'https://github.com/ndl-lab/ndlocr-lite',
			// Its four files, as Seshat.jl downloads them
			bytes: 117177676,
			format: 'ONNX',
			architecture: 'Vision Transformer + Transformer',
			method: 'parseq',
			architectureHint: localize('atrModels.parseqNetwork', "PARSeq (Bautista and Atienza, 2022): a Vision Transformer of 12 blocks that reads the line in patches of 4 by 8 pixels, and a transformer decoder that writes it a character at a time, then reads it again with all the other characters in view. Three networks of the same kind, for lines of at most 30, 50 and 100 characters, 24 pixels high and 256, 384 and 768 wide"),
			engine: 'ndlocr',
			seshat: { recogniser: 'ndlocr' },
			lexicon: false,
			// The characters of NDLmoji.yaml, and the numbers of the tensors of its three networks, read from their files
			characters: 7141,
			characterHint: localize('atrModels.ndlocrCharacters', "Among them 54 Greek letters, without accents"),
			weights: 26342898,
			trained: localize('atrModels.ndlocrTrained', "By the National Diet Library, with the code of PARSeq, in Python with PyTorch, then exported to ONNX"),
			year: 2026,
			yearHint: localize('atrModels.ndlocrYear', "Version 2 of NDLOCR-Lite, its networks of 24 November 2026, the version Seshat.jl downloads and is checked against"),
		},
		{
			// NDLkotenOCR-Lite, of the National Diet Library, for classical books: its layout model, an RTMDet network as an ONNX
			// file, which Seshat.jl downloads into ndlkotenocr-lite-layout
			file: 'rtmdet-s-1280x1280.onnx',
			folder: 'ndlkotenocr-lite-layout',
			kind: 'segmentation',
			name: 'NDLkotenOCR-Lite Layout',
			title: 'NDLkotenOCR-Lite',
			linesAs: 'boxes',
			material: kotenMaterial,
			materialHint: kotenMaterialHint,
			families: kotenFamilies,
			familiesSource: kotenFamiliesSource,
			languages: kotenLanguages,
			languagesHint: kotenLanguagesHint,
			script: kotenScript,
			period: kotenPeriod,
			trainedOn: kotenTrainedOn,
			source: localize('atrModels.ndl', "National Diet Library"),
			url: 'https://github.com/ndl-lab/ndlkotenocr-lite',
			// No work documents it: RTMDet's, which the pointer on its architecture names, describes only its network
			documentation: 'https://github.com/ndl-lab/ndlkotenocr-lite',
			bytes: 40188733,
			format: 'ONNX',
			architecture: 'CNN',
			method: 'rtmdet',
			architectureHint: localize('atrModels.rtmdetNetwork', "RTMDet-S (Lyu et al., 2022): a convolutional backbone, CSPNeXt, that looks at the page at three scales, a neck that passes what each scale finds to the others, and a head that gives, at each point of each scale, a box and how likely it is to hold a line. Each page is padded to a square and scaled to 1,024 by 1,024 pixels; the lines are the boxes that score above 0.3, put in reading order"),
			engine: 'ndlkoten',
			seshat: { segmenter: 'ndlkoten' },
			lexicon: false,
			// The tensors of its 92 convolutions, read from its file
			weights: 10023551,
			trained: localize('atrModels.rtmdetTrained', "By the National Diet Library, with MMDetection, in Python with PyTorch, on the classical books of its NDL-DocL dataset, with one kind of region, a line of text: its backbone from CSPNeXt-S trained on ImageNet, the rest from the start, not from RTMDet's weights trained on COCO. Then exported to ONNX with MMDeploy"),
			year: 2024,
			yearHint: localize('atrModels.rtmdetYear', "The layout model of NDLkotenOCR-Lite, of 24 December 2024, the version Seshat.jl downloads and is checked against"),
		},
		{
			// NDLkotenOCR-Lite's recognition model: one PARSeq network, for lines of at most 100 characters, as an ONNX file, and its
			// list of characters, NDLmoji.yaml, which Seshat.jl downloads into ndlkotenocr-lite
			file: 'ndlkotenocr-lite',
			files: ['parseq-ndl-32x384-tiny-10.onnx', 'NDLmoji.yaml'],
			folder: 'ndlkotenocr-lite',
			kind: 'recognition',
			name: 'NDLkotenOCR-Lite',
			material: kotenMaterial,
			materialHint: kotenMaterialHint,
			families: kotenFamilies,
			familiesSource: kotenFamiliesSource,
			languages: kotenLanguages,
			languagesHint: kotenLanguagesHint,
			script: kotenScript,
			period: kotenPeriod,
			trainedOn: kotenTrainedOn,
			source: localize('atrModels.ndl', "National Diet Library"),
			url: 'https://github.com/ndl-lab/ndlkotenocr-lite',
			// No work documents it: PARSeq's, which the pointer on its architecture names, describes only its network
			documentation: 'https://github.com/ndl-lab/ndlkotenocr-lite',
			// Its two files, as Seshat.jl downloads them
			bytes: 42484673,
			format: 'ONNX',
			architecture: 'Vision Transformer + Transformer',
			method: 'parseq',
			architectureHint: localize('atrModels.kotenParseqNetwork', "PARSeq (Bautista and Atienza, 2022): a Vision Transformer of 12 blocks that reads the line in patches of 4 by 8 pixels, and a transformer decoder that writes it a character at a time, then reads it again with all the other characters in view. One network, for lines of at most 100 characters, 32 pixels high and 384 wide; a line taller than wide is turned a quarter to the left first"),
			engine: 'ndlkoten',
			seshat: { recogniser: 'ndlkoten' },
			lexicon: false,
			// The characters of its NDLmoji.yaml, and the numbers of the tensors of its network, read from their files
			characters: 7141,
			weights: 8794790,
			trained: localize('atrModels.kotenTrained', "By the National Diet Library, with the code of PARSeq, in Python with PyTorch, then exported to ONNX"),
			year: 2026,
			yearHint: localize('atrModels.kotenYear', "The recognition model of NDLkotenOCR-Lite, of 16 February 2026, the version Seshat.jl downloads and is checked against"),
		},
		{
			// NDLkotenOCR's recognition model, of the National Diet Library, for classical books: a TrOCR network of a Vision
			// Transformer and a RoBERTa, the four files of its archive model-ver2.zip that Seshat.jl reads, in its artifact ndlkotenocr
			file: 'ndlkotenocr',
			files: ['model-ver2/kotenseki-trocr-honkoku-ver2/config.json', 'model-ver2/kotenseki-trocr-honkoku-ver2/generation_config.json', 'model-ver2/kotenseki-trocr-honkoku-ver2/pytorch_model.bin', 'model-ver2/decoder-roberta-v3/tokenizer.json'],
			folder: 'ndlkotenocr',
			kind: 'recognition',
			name: 'NDLkotenOCR',
			material: kotenMaterial,
			materialHint: kotenMaterialHint,
			families: kotenFamilies,
			familiesSource: kotenFamiliesSource,
			languages: kotenLanguages,
			languagesHint: localize('atrModels.kotenocrLanguages', "Classical Japanese. The README of NDLkotenOCR describes it as reading Japanese books to the end of the Edo period and Chinese books (kanseki) to the end of the Qing dynasty"),
			script: kotenScript,
			period: kotenPeriod,
			trainedOn: kotenTrainedOn,
			source: localize('atrModels.ndl', "National Diet Library"),
			url: 'https://github.com/ndl-lab/ndlkotenocr_cli',
			// No work documents it: TrOCR's, which the pointer on its architecture names, describes only its network
			documentation: 'https://github.com/ndl-lab/ndlkotenocr_cli',
			// Its four files, as its artifact holds them
			bytes: 397476954,
			format: 'PyTorch',
			architecture: 'Vision Transformer + Transformer',
			method: 'trocr',
			architectureHint: localize('atrModels.kotenocrNetwork', "TrOCR (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels in patches of 16 by 16, and a RoBERTa decoder of 12 layers writes its text a token at a time, a character or a piece of a word of its 5,000, keeping the four likeliest texts as it goes"),
			engine: 'ndlkotenocr',
			// Published by Seshat.jl, though not a choice of the Transcribe a Document panel
			seshat: {},
			ported: true,
			portedHint: localize('atrModels.kotenocrPorted', "Seshat.jl runs it in Julia, load_model(:ndlkotenocr), its texts checked against those of Transformers 5.8.1"),
			lexicon: false,
			lexiconHint: localize('atrModels.kotenocrLexicon', "It writes characters and pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl, its token embeddings once, as its decoder writes its
			// tokens with the same matrix (tie_word_embeddings)
			weights: 98710664,
			trained: localize('atrModels.kotenocrTrained', "By the National Diet Library, in Python with Hugging Face's Transformers 4.30.2, as its configuration records, and PyTorch; its training script, train.py, is published with NDLkotenOCR"),
			year: 2023,
			yearHint: localize('atrModels.kotenocrYear', "The archive model-ver2.zip, of 18 December 2023, which the Dockerfile of NDLkotenOCR downloads, the version Seshat.jl downloads and is checked against"),
		},
		{
			// PaddlePaddle's detection model of PP-OCRv6, its weights and configuration in the folder Seshat.jl downloads them into,
			// from the safetensors repository of its port to Transformers
			file: 'pp-ocrv6-medium-det',
			files: ['model.safetensors', 'config.json'],
			folder: 'pp-ocrv6-medium-det',
			kind: 'segmentation',
			name: 'PP-OCRv6_medium_det',
			title: 'PP-OCRv6',
			linesAs: 'boxes',
			languages: [],
			source: 'Hugging Face',
			url: 'https://huggingface.co/PaddlePaddle/PP-OCRv6_medium_det_safetensors',
			paper: 'ZWLZD...2026a',
			// Its two files, as Seshat.jl downloads them
			bytes: 88022546,
			format: 'safetensors',
			architecture: 'CNN',
			method: 'db',
			architectureHint: localize('atrModels.paddleDetNetwork', "PP-OCRv6's detection network, of medium size: a convolutional backbone, PP-LCNetV4, that looks at the page at four scales, a neck that joins them, and the head of Differentiable Binarization (DB) (Liao et al., 2020), which gives a map of the probability that each point lies on text. The page is kept at its size, its sides rounded to multiples of 32; each patch of the map above 0.3 becomes a line, a box of four corners turned with it"),
			engine: 'paddleocr',
			seshat: { segmenter: 'paddle' },
			lexicon: false,
			// Its tensors, read from its file
			weights: 21993025,
			trained: paddleTrained,
			year: 2026,
			yearHint: localize('atrModels.paddleDetYear', "PP-OCRv6 (Zhang et al., 2026), as its safetensors repository holds it at commit 4236c2b, the version Seshat.jl downloads and is checked against"),
		},
		{
			// PaddlePaddle's recognition model of PP-OCRv6, its weights and characters in the folder Seshat.jl downloads them into
			file: 'pp-ocrv6-medium-rec',
			files: ['model.safetensors', 'preprocessor_config.json'],
			folder: 'pp-ocrv6-medium-rec',
			kind: 'recognition',
			name: 'PP-OCRv6_medium_rec',
			title: 'PP-OCRv6',
			languages: paddleLanguages,
			script: paddleScript,
			source: 'Hugging Face',
			url: 'https://huggingface.co/PaddlePaddle/PP-OCRv6_medium_rec_safetensors',
			paper: 'ZWLZD...2026a',
			// Its two files, as Seshat.jl downloads them
			bytes: 76947897,
			format: 'safetensors',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.paddleRecNetwork', "PP-OCRv6 as PaddlePaddle publishes it, of medium size, the network of Kraken's PP-OCRv6 Multilingual: a convolutional backbone, PP-LCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head that reads the line character by character, here of 18,710 outputs. Each line is straightened from its four corners and scaled to 48 pixels high"),
			engine: 'paddleocr',
			seshat: { recogniser: 'paddleocr' },
			lexicon: false,
			// The characters of its preprocessor_config.json, the blank left out, and its tensors, read from its file
			characters: 18709,
			characterHint: localize('atrModels.paddleCharacters', "Greek letters as mathematical symbols, without accents or final sigma"),
			weights: 19176118,
			trained: paddleTrained,
			year: 2026,
			yearHint: localize('atrModels.paddleRecYear', "PP-OCRv6 (Zhang et al., 2026), as its safetensors repository holds it at commit 024cad6, the version Seshat.jl downloads and is checked against"),
		},
		...([
			// PaddlePaddle's mobile recognition models of PP-OCRv5 of one script each, its weights, configuration, characters and
			// PaddleOCR's settings in the folder Seshat.jl downloads them into: the bytes of the four files, the characters of
			// preprocessor_config.json, the blank left out, and the tensors of model.safetensors
			['devanagari', 'devanagari', 'PP-OCRv5 Devanagari', localize('atrModels.devanagariScript', "Devanagari"), [localize('atrModels.hindi', "Hindi"), localize('atrModels.sanskrit', "Sanskrit")], 22542281, 569, 5596974, '4b1f198', 'ppocrv5Devanagari'],
			['th', 'thai', 'PP-OCRv5 Thai', localize('atrModels.thaiScript', "Thai"), [localize('atrModels.thai', "Thai"), localize('atrModels.english', "English")], 22520141, 525, 5591650, '4cc4c99', 'ppocrv5Thai'],
			['te', 'telugu', 'PP-OCRv5 Telugu', localize('atrModels.teluguScript', "Telugu"), [localize('atrModels.telugu', "Telugu")], 22528189, 541, 5593586, '1949a6f', 'ppocrv5Telugu'],
			['ta', 'tamil', 'PP-OCRv5 Tamil', localize('atrModels.tamilScript', "Tamil"), [localize('atrModels.tamil', "Tamil")], 22514608, 514, 5590319, 'd1a8d42', 'ppocrv5Tamil'],
			['korean', 'korean', 'PP-OCRv5 Korean', localize('atrModels.hangulScript', "Hangul"), [localize('atrModels.korean', "Korean"), localize('atrModels.english', "English")], 28265430, 11946, 6973591, '6ef525a', 'ppocrv5Korean'],
			['el', 'greek', 'PP-OCRv5 Greek', localize('atrModels.greekScript', "Greek"), [localize('atrModels.greek', "Greek")], 22434632, 355, 5571080, '0d7a6ed', 'ppocrv5Greek'],
		] as const).map(([prefix, short, title, script, languages, bytes, characters, weights, commit, choice]): IKnownModel => ({
			file: `ppocrv5-${short}`,
			files: ['model.safetensors', 'preprocessor_config.json', 'config.json', 'inference.yml'],
			folder: `ppocrv5-${short}`,
			kind: 'recognition',
			name: `${prefix}_PP-OCRv5_mobile_rec`,
			title,
			languages,
			script,
			source: 'Hugging Face',
			url: `https://huggingface.co/PaddlePaddle/${prefix}_PP-OCRv5_mobile_rec_safetensors`,
			paper: 'CSLGZ...2025a',
			bytes,
			format: 'safetensors',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.paddleV5Network', "A mobile recognition model of PP-OCRv5: a convolutional backbone, PP-LCNetV3; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high"),
			engine: 'paddleocr',
			seshat: { recogniser: choice },
			lexicon: false,
			characters,
			weights,
			trained: localize('atrModels.paddleV5Trained', "By PaddlePaddle, from PP-OCRv5's recognition model, with PaddleOCR, in Python with PaddlePaddle, then published as safetensors files with the names of its port to Transformers"),
			portedHint: localize('atrModels.paddleV5Ported', "Seshat.jl reads its folder and computes its network in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			year: 2026,
			yearHint: localize('atrModels.paddleV5Year', "As its safetensors repository holds it at commit {0}, the version Seshat.jl downloads and is checked against", commit),
			// el_PP-OCRv5_mobile_rec: no character or word error rate published, Seshat.jl's measures
			...(prefix === 'el' ? {
				ported: true,
				characterHint: localize('atrModels.ppocrv5GreekCharacters', "The letters of monotonic Greek, without breathings or the accents of polytonic Greek, with Latin letters, digits and symbols; neither the Greek numeral sign (΄) nor the opening guillemet («)"),
				accuracy: 0.9944,
				wordAccuracy: 0.9685,
				accuracyHint: localize('atrModels.ppocrv5GreekAccuracy', "As Seshat.jl measured them, on the {0} lines of the body of pages 1370 to 1392 of the Government Gazette of the Hellenic Republic of 13 April 2020, each cut from its box in the gazette's PDF, whose text is their authoritative transcription: a character error rate of 0.56% and a word error rate of 3.15%, at least 286 of its 657 errors of characters being the Greek numeral sign (΄) and the opening guillemet («), which it cannot write. Its model card gives a line accuracy of 89.28%, a line error rate of 10.72%, a line counted wrong when any of its characters is", '2,532'),
			} : {}),
		})),
		{
			// KoHandOCR, PP-OCRv5_server_rec fine-tuned by gaebalja626 for Korean handwriting, in PaddlePaddle's own format: the
			// three files of its folder rec, in the folder Seshat.jl downloads them into
			file: 'kohandocr',
			files: ['inference.pdiparams', 'inference.json', 'inference.yml'],
			folder: 'kohandocr',
			kind: 'recognition',
			name: 'KoHandOCR',
			material: [manuscript, print],
			materialHint: localize('atrModels.kohandMaterial', "Handwriting above all, Korean and English, and handwritten formulas; also scans of administrative documents and photographs of signs"),
			languages: [localize('atrModels.korean', "Korean"), localize('atrModels.english', "English")],
			script: localize('atrModels.hangulScript', "Hangul"),
			trainedOn: localize('atrModels.kohandTrainedOn', "{0} lines: AI Hub's Korean handwriting, administrative documents, handwritten formulas and signs; IAM and GNHK; generated and synthetic lines", '1,992,366'),
			source: 'Hugging Face',
			url: 'https://huggingface.co/gaebalja626/KoHandOCR',
			paper: 'CSLGZ...2025a',
			bytes: 81695359,
			licence: 'Apache 2.0',
			format: 'pdiparams',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.paddleV5ServerNetwork', "PP-OCRv5's server recognition model: a convolutional backbone, PP-HGNetV2; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high"),
			engine: 'paddleocr',
			seshat: { recogniser: 'kohandocr' },
			lexicon: false,
			// Its characters, those of inference.yml with the space, the blank left out, and its tensors, as PaddlePaddle reads its program
			characters: 11946,
			weights: 20315555,
			// Its model card's, on 1,000 lines of high-school notes set aside from its training
			accuracy: 0.954,
			accuracyHint: localize('atrModels.kohandAccuracy', "As its model card gives it, on 1,000 lines of high-school notes of AI Hub set aside from its training: a character error rate of 4.6%, against 31.4% for korean_PP-OCRv5_mobile_rec; Seshat.jl reads the same text as PaddleOCR 3.8.0 on each of them, a character error rate of 4.44% when each line is read alone, the card's 4.6% being PaddleOCR's in batches of 64 lines"),
			trained: localize('atrModels.kohandTrained', "By gaebalja626, from PP-OCRv5_server_rec, its characters replaced by PP-OCRv5's 11,945 Korean characters, with PaddleOCR, in Python with PaddlePaddle, then published in PaddlePaddle's own format"),
			portedHint: localize('atrModels.kohandPorted', "Seshat.jl reads its folder, in PaddlePaddle's own format, without PaddlePaddle, and computes its network in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			year: 2026,
			yearHint: localize('atrModels.kohandYear', "As its repository holds it at commit 246760d, of 8 December 2026, the version Seshat.jl downloads and is checked against"),
		},
		{
			// korean-handwriting-rec, korean_PP-OCRv5_mobile_rec fine-tuned by VerifiedIdiot for Korean handwriting, as an ONNX file
			// exported from PyTorch: inference.onnx and its settings with its characters (model/ppocrv5_korean_dict.yml, saved as
			// inference.yml), in the folder Seshat.jl downloads them into
			file: 'korean-handwriting-rec',
			files: ['inference.onnx', 'inference.yml'],
			folder: 'korean-handwriting-rec',
			kind: 'recognition',
			name: 'korean-handwriting-rec',
			material: [manuscript, print],
			materialHint: localize('atrModels.koreanHandwritingMaterial', "Handwriting above all, single words most of all, on paper and on tablets; also the printed words of government forms, and handwritten amounts, dates and signs"),
			languages: [localize('atrModels.korean', "Korean")],
			script: localize('atrModels.hangulScript', "Hangul"),
			trainedOn: localize('atrModels.koreanHandwritingTrainedOn', "AI Hub's Korean handwriting, {0} handwritten words in its first stage, printed words of government forms and students' handwritten words; generated lines of handwritten digits and signs", '3,860,000'),
			source: 'Hugging Face',
			url: 'https://huggingface.co/Rebeccaaaaaaaa/korean-handwriting-rec',
			paper: 'CSLGZ...2025a',
			bytes: 14887139,
			licence: 'Apache 2.0',
			format: 'ONNX',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.paddleV5Network', "A mobile recognition model of PP-OCRv5: a convolutional backbone, PP-LCNetV3; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high"),
			engine: 'paddleocr',
			seshat: { recogniser: 'koreanHandwriting' },
			lexicon: false,
			// Its characters, those of inference.yml with the space, the blank left out, and the initializers of its ONNX file
			characters: 11948,
			weights: 3677457,
			// Its model card's: the share of 20,000 handwritten words set aside from its training read exactly right, and its character error rate
			// without spaces on 1,300 cursive sentences
			accuracy: 0.937,
			wordAccuracy: 0.959,
			accuracyHint: localize('atrModels.koreanHandwritingAccuracy', "As its model card gives them: a word error rate of 4.1% on 20,000 handwritten words set aside from its training, each read alone, against 32.8% for korean_PP-OCRv5_mobile_rec; and a character error rate of 6.3% on 1,300 cursive sentences, spaces left out, against 30.0%. It was trained on words, and writes almost no spaces in a whole line"),
			trained: localize('atrModels.koreanHandwritingTrained', "By VerifiedIdiot, from korean_PP-OCRv5_mobile_rec converted to PyTorch, in four stages, its characters extended by the won sign and the ditto mark, then exported to ONNX"),
			portedHint: localize('atrModels.koreanHandwritingPorted', "Seshat.jl reads its ONNX file without ONNX Runtime and computes its network in Julia, its probabilities checked against those of ONNX Runtime"),
			year: 2026,
			yearHint: localize('atrModels.koreanHandwritingYear', "As its repository holds it at commit 5daa70e, the version Seshat.jl downloads and is checked against"),
		},
		{
			// PP-OCRv6 Medium Cyrillic, PP-OCRv6_medium_rec trained by Metrika Labs for Cyrillic, in PaddlePaddle's own format: its
			// program, weights and settings with its characters, in the folder Seshat.jl downloads them into
			file: 'ppocrv6-cyrillic',
			files: ['inference.pdiparams', 'inference.json', 'inference.yml'],
			folder: 'ppocrv6-cyrillic',
			kind: 'recognition',
			name: 'PP-OCRv6 Medium Cyrillic',
			material: [manuscript, print],
			materialHint: localize('atrModels.ppocrv6CyrillicMaterial', "Print and handwriting, from scans of documents and synthetic images; its handwriting Russian alone"),
			languages: [
				localize('atrModels.russian', "Russian"), localize('atrModels.kazakh', "Kazakh"), localize('atrModels.belarusian', "Belarusian"),
				localize('atrModels.uzbek', "Uzbek"), localize('atrModels.tajik', "Tajik"), localize('atrModels.ukrainian', "Ukrainian"),
				localize('atrModels.bulgarian', "Bulgarian"), localize('atrModels.serbian', "Serbian"), localize('atrModels.macedonian', "Macedonian"),
				localize('atrModels.tatar', "Tatar"), localize('atrModels.kyrgyz', "Kyrgyz"), localize('atrModels.mongolian', "Mongolian"),
				localize('atrModels.bashkir', "Bashkir"), localize('atrModels.ossetian', "Ossetian"), localize('atrModels.chuvash', "Chuvash"),
				localize('atrModels.chechen', "Chechen"), localize('atrModels.yakut', "Yakut"), localize('atrModels.avar', "Avar"),
			],
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			trainedOn: localize('atrModels.ppocrv6CyrillicTrainedOn', "{0} lines of printed and handwritten text, from scans of documents and synthetic images", '27 million'),
			source: 'Hugging Face',
			url: 'https://huggingface.co/metrika-labs/PP-OCRv6_medium_rec_cyrillic',
			paper: 'ZWLZD...2026a',
			bytes: 62909249,
			licence: 'Apache 2.0',
			format: 'pdiparams',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.ppocrv6CyrillicNetwork', "PP-OCRv6 of medium size: a convolutional backbone, PP-LCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head of 852 outputs that reads the line character by character. Each line is straightened from its four corners, scaled to 48 pixels high and set on a canvas at least 640 pixels wide and half as wide again as the line, as its model card prepares it"),
			engine: 'paddleocr',
			seshat: { recogniser: 'ppocrv6Cyrillic' },
			lexicon: false,
			// Its characters, those of inference.yml with the space, the blank left out, and its tensors, as the header of its
			// safetensors file gives them
			characters: 851,
			weights: 15729524,
			// Metrika Labs' benchmark, on its 3,182 Russian lines cut from their pages: one minus the normalised edit distance, and
			// the share of words read right
			accuracy: 0.944979,
			wordAccuracy: 0.8349,
			accuracyHint: localize('atrModels.ppocrv6CyrillicAccuracy', "As Metrika Labs' benchmark ru-ocr-benchmark-hard gives them, on 3,182 lines cut from Russian pages with distortions, printing defects and low quality: a character error rate of 5.5%, as a normalised edit distance, and a word error rate of 16.51%, against 34.1% and 60.65% for Tesseract 5 Best; on its 145 whole pages, its lines found by PP-OCRv6_medium_det, 2.6% and 5.89%"),
			trained: localize('atrModels.ppocrv6CyrillicTrained', "By Metrika Labs, on PaddlePaddle's PP-OCRv6, with 851 characters of Cyrillic, Latin and Greek letters, digits and signs, then published in PaddlePaddle's own format, as ONNX and as safetensors"),
			portedHint: localize('atrModels.ppocrv6CyrillicPorted', "Seshat.jl reads its folder, in PaddlePaddle's own format, without PaddlePaddle, and computes its network in Julia, its texts checked against those of ONNX Runtime running its ONNX file"),
			year: 2026,
			yearHint: localize('atrModels.ppocrv6CyrillicYear', "As its repository holds it at commit ce58153, the version Seshat.jl downloads and is checked against"),
		},
		{
			// PaddlePaddle's PP-DocLayoutV4, the layout model of PaddleOCR-VL-1.8, its weights, configuration and preprocessing in
			// the folder Seshat.jl downloads them into, from the safetensors repository of its port to Transformers
			file: 'pp-doclayoutv4',
			files: ['model.safetensors', 'config.json', 'preprocessor_config.json'],
			folder: 'pp-doclayoutv4',
			kind: 'segmentation',
			layout: true,
			name: 'PP-DocLayoutV4',
			languages: [],
			source: 'Hugging Face',
			url: 'https://huggingface.co/PaddlePaddle/PP-DocLayoutV4_safetensors',
			paper: 'CLZWZ...2026a',
			// Its three files, as Seshat.jl downloads them
			bytes: 137718758,
			format: 'safetensors',
			architecture: 'CNN + Transformer',
			method: 'rtdetr',
			architectureHint: localize('atrModels.docLayoutNetwork', "PP-DocLayoutV4, an RT-DETR (Zhao et al., 2024): a convolutional backbone, HGNetV2, a hybrid encoder that joins what it finds at three scales, and a decoder of six layers in which 300 queries look at the page through deformable attention (Zhu et al., 2021), each query a region of four corners with a score for each of 25 kinds; two heads give the reading order, which region comes directly after which and which before which, and a third the page's roll, shear and perspective. Each page is scaled to 800 by 800 pixels; the regions are those that score above 0.5"),
			engine: 'paddleocr',
			seshat: { layout: 'doclayout' },
			lexicon: false,
			// Its tensors, read from its file
			weights: 34397848,
			trained: localize('atrModels.docLayoutTrained', "By PaddlePaddle, in Python with PaddlePaddle, in two phases (Cui et al., 2026): from the weights of its earlier layout model, PP-DocLayout_plus-L, for 200 epochs; then only the head that measures the deformation of the page, on pages deformed on purpose, the rest kept as it was. Published as safetensors files with the names of its port to Transformers"),
			year: 2026,
			yearHint: localize('atrModels.docLayoutYear', "PP-DocLayoutV4, the layout model of PaddleOCR-VL-1.8 (Cui et al., 2026), as its safetensors repository holds it at commit 129c3f7, the version Seshat.jl downloads and is checked against"),
		},
		{
			// TRIDIS v2, a TrOCR model of medieval manuscripts, its weights, configuration and tokenizer in the folder Seshat.jl
			// downloads them into, from its repository on Hugging Face
			file: 'tridis-v2',
			files: ['model.safetensors', 'config.json', 'tokenizer.json'],
			folder: 'tridis-v2',
			kind: 'recognition',
			name: 'TRIDIS v2',
			material: [manuscript],
			// The languages of its corpora, as Torres Aguilar (2025) names them, Spanish as its model card says
			languages: [localize('atrModels.latin', "Latin"), localize('atrModels.oldFrench', "Old French"), localize('atrModels.middleHighGerman', "Middle High German"), localize('atrModels.spanish', "Spanish")],
			script: latin,
			period: localize('atrModels.tridisPeriod', "11th to 16th century"),
			trainedOn: 'Alcar-HOME, e-NDP, Himanis, Königsfelden Abbey, CODEA, Monumenta Luxemburgensia',
			// The script families of these six corpora in Table I of Torres Aguilar (2025)
			families: [families.textualis, families.cursiva, families.cursivaAntiquior, families.hybrida, families.humanistica, families.praegothica],
			familiesSource: localize('atrModels.tridisFamilies', "Those of its six corpora in Table I of Torres Aguilar (2025), which writes Curs.Ant., Humanistic and Pr.Gothic"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/magistermilitum/tridis_v2_HTR_historical_manuscripts',
			paper: 'Tor2024a',
			// Its three files, as Seshat.jl downloads them
			bytes: 2298868886,
			format: 'safetensors',
			architecture: 'Vision Transformer + Transformer',
			method: 'trocr',
			architectureHint: localize('atrModels.tridisNetwork', "TrOCR-large (Li et al., 2023): a Vision Transformer of 24 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text"),
			// No engine of text recognition runs it
			engine: 'transformers',
			seshat: { recogniser: 'tridis' },
			portedHint: localize('atrModels.tridisPorted', "Seshat.jl runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			lexicon: false,
			lexiconHint: localize('atrModels.tridisLexicon', "It writes pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl; it writes pieces of words, not characters
			weights: 522097472,
			trained: localize('atrModels.tridisTrained', "From Microsoft's trocr-large-handwritten and a RoBERTa trained on medieval texts, as its README says: on 2,950 pages and 245,000 lines for training and evaluation, and 400,000 synthetic lines for pre-training"),
			// Its weights, uploaded on 5 November 2024
			year: 2024,
			yearHint: localize('atrModels.tridisYear', "Its weights as uploaded to Hugging Face on 5 November 2024, which Seshat.jl downloads and is checked against"),
		},
		{
			// TrOCR Medieval Base, a TrOCR model of medieval manuscripts by Medieval Data, its weights, configuration and
			// tokenizer in the folder Seshat.jl downloads them into, from its repository on Hugging Face
			file: 'trocr-medieval-base',
			files: ['model.safetensors', 'config.json', 'tokenizer.json'],
			folder: 'trocr-medieval-base',
			kind: 'recognition',
			name: 'TrOCR Medieval Base',
			material: [manuscript],
			// The languages of its model card
			languages: [localize('atrModels.latin', "Latin"), localize('atrModels.french', "French"), localize('atrModels.spanish', "Spanish")],
			script: latin,
			// The period and script families of the dataset it was trained on, as for CATMuS Medieval 1.6.2
			period: localize('atrModels.catmusPeriod', "8th to 16th century"),
			trainedOn: 'CATMuS Medieval',
			families: [families.caroline, families.textualis, families.semitextualis, families.cursiva, families.hybrida, families.semihybrida, families.humanistica],
			familiesSource: localize('atrModels.trocrMedievalFamilies', "Those the CATMuS Medieval dataset, which its model card names as its training data, records for its lines on Hugging Face"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/medieval-data/trocr-medieval-base',
			// No work documents it: its name links to its model card
			documentation: 'https://huggingface.co/medieval-data/trocr-medieval-base',
			// Its three files, as Seshat.jl downloads them
			bytes: 1337860667,
			format: 'safetensors',
			architecture: 'Vision Transformer + Transformer',
			method: 'trocr',
			architectureHint: localize('atrModels.trocrMedievalNetwork', "TrOCR-base (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text"),
			// No engine of text recognition runs it
			engine: 'transformers',
			seshat: { recogniser: 'trocrMedieval' },
			portedHint: localize('atrModels.trocrMedievalPorted', "Seshat.jl runs it in Julia, its text of a line checked against the authoritative transcription of CREMMA Medieval LAT"),
			lexicon: false,
			lexiconHint: localize('atrModels.tridisLexicon', "It writes pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl; it writes pieces of words, not characters
			weights: 333331200,
			trained: localize('atrModels.trocrMedievalTrained', "From Microsoft's trocr-base-handwritten, on CATMuS Medieval, as its model card says"),
			// Its weights, uploaded on 8 July 2024
			year: 2024,
			yearHint: localize('atrModels.trocrMedievalYear', "Its weights as uploaded to Hugging Face on 8 July 2024, which Seshat.jl downloads and is checked against"),
		},
		{
			// ru-trocr-1700s, Maria Levchenko's TrOCR model of Russian printed in the civil type of the 18th century, its weights,
			// configuration and tokenizer in the folder Seshat.jl downloads them into, from its repository on Hugging Face
			file: 'ru-trocr-1700s',
			files: ['model.safetensors', 'config.json', 'tokenizer.json'],
			folder: 'ru-trocr-1700s',
			kind: 'recognition',
			name: 'ru-trocr-1700s',
			material: [print],
			materialHint: localize('atrModels.ruTrocrMaterial', "Books printed in the civil type of the 18th century"),
			languages: [localize('atrModels.russian', "Russian")],
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			period: localize('atrModels.ruTrocrPeriod', "18th century"),
			trainedOn: localize('atrModels.ruTrocrTrainedOn', "18th-century books of the National Library of Russia"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/taiga75/ru-trocr-1700s',
			// No work documents it: its name links to its model card
			documentation: 'https://huggingface.co/taiga75/ru-trocr-1700s',
			// Its three files, as Seshat.jl downloads them
			bytes: 1337860334,
			licence: 'MIT',
			format: 'safetensors',
			architecture: 'Vision Transformer + Transformer',
			method: 'trocr',
			architectureHint: localize('atrModels.ruTrocrNetwork', "TrOCR-base (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text, by a beam search of 4 texts"),
			// No engine of text recognition runs it
			engine: 'transformers',
			seshat: { recogniser: 'ruTrocr' },
			portedHint: localize('atrModels.ruTrocrPorted', "Seshat.jl runs it in Julia, its texts of seven lines of Lomonosov's Russian Grammar (1755) checked against those of Transformers 5.8.1"),
			lexicon: false,
			lexiconHint: localize('atrModels.tridisLexicon', "It writes pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl; it writes pieces of words, not characters
			weights: 333331200,
			// Its model card: a character error rate of 1.69% and a word error rate of 5.75%
			accuracy: 0.9831,
			wordAccuracy: 0.9425,
			accuracyHint: localize('atrModels.ruTrocrAccuracy', "As its model card gives them: a character error rate of 1.69% and a word error rate of 5.75%. On 14 pages of 18th-century books whose lines Maria Levchenko transcribed (llm-ocr), each line cut to the box of its outline, Seshat.jl measures a character error rate of 2.33% and a word error rate of 13.64%"),
			trained: localize('atrModels.ruTrocrTrained', "By Maria Levchenko, from raxtemur's trocr-base-ru, on 18th-century books of the National Library of Russia, for 3 epochs, as its model card says"),
			// Its weights, uploaded on 31 December 2024
			year: 2024,
			yearHint: localize('atrModels.ruTrocrYear', "Its weights as uploaded to Hugging Face on 31 December 2024; Seshat.jl downloads them at commit 375e207 and is checked against it"),
		},
		{
			// cyrillic-htr-model, the National Archives of Finland's TrOCR model of Russian handwriting, its weights, configuration
			// and tokenizer in Seshat.jl's artifact of that name, from its repository on Hugging Face
			file: 'cyrillic-htr-model',
			files: ['pytorch_model.bin', 'config.json', 'tokenizer.json'],
			folder: 'cyrillic-htr-model',
			kind: 'recognition',
			name: 'cyrillic-htr-model',
			material: [manuscript],
			materialHint: localize('atrModels.cyrillicHtrMaterial', "Handwriting of the 17th to the 20th century"),
			languages: [localize('atrModels.russian', "Russian")],
			languagesHint: localize('atrModels.cyrillicHtrLanguages', "Its model card names the script, Cyrillic, not a language"),
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			period: localize('atrModels.cyrillicHtrPeriod', "17th to 20th century"),
			trainedOn: localize('atrModels.cyrillicHtrTrainedOn', "740 pages of handwriting of the 17th to the 20th century"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/Kansallisarkisto/cyrillic-htr-model',
			// No work documents it: its name links to its model card
			documentation: 'https://huggingface.co/Kansallisarkisto/cyrillic-htr-model',
			// Its three files, as Seshat.jl downloads them
			bytes: 2235560106,
			licence: 'Apache 2.0',
			format: 'PyTorch',
			architecture: 'Vision Transformer + Transformer',
			method: 'trocr',
			architectureHint: localize('atrModels.cyrillicHtrNetwork', "TrOCR-large (Li et al., 2023): a Vision Transformer of 24 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text, by a beam search of 4 texts"),
			// No engine of text recognition runs it
			engine: 'transformers',
			seshat: { recogniser: 'cyrillicHtr' },
			portedHint: localize('atrModels.cyrillicHtrPorted', "Seshat.jl runs it in Julia, its texts of the ten lines of Pushkin's autograph of the Akathist to Ekaterina Nikolaevna Karamzina (1827) checked against those of Transformers 5.8.1"),
			lexicon: false,
			lexiconHint: localize('atrModels.tridisLexicon', "It writes pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl; it writes pieces of words, not characters
			weights: 608793600,
			// Its model card: a character error rate of 8, without a unit; no word error rate
			accuracy: 0.92,
			accuracyHint: localize('atrModels.cyrillicHtrAccuracy', "As its model card gives it, on about 33,400 lines: a character error rate of 8, without a unit, here 8%; it gives no word error rate. Seshat.jl measures a character error rate of 58.02% and a word error rate of 97.08% on 10 test pages of Digital Peter, Peter the Great's manuscripts of the early 18th century, and 25.41% and 70.38% on 7 of school_notebooks_RU, each line cut to the box of its outline"),
			trained: localize('atrModels.cyrillicHtrTrained', "By the National Archives of Finland, from Microsoft's trocr-large-handwritten, on more than 30,000 lines of 740 pages of handwriting of the 17th to the 20th century, as its model card says"),
			// Its weights, uploaded on 18 June 2025
			year: 2025,
			yearHint: localize('atrModels.cyrillicHtrYear', "Its weights as uploaded to Hugging Face on 18 June 2025; Seshat.jl downloads them at commit 0a43f33 and is checked against it"),
		},
		{
			// cyrillic-large-handwritten, the National Archives of Finland's model of Russian handwriting, of a DINOv2 encoder and
			// a RoBERTa decoder, its weights, configuration, tokenizer and image processor in Seshat.jl's artifact of that name,
			// from its repository on Hugging Face
			file: 'cyrillic-large-handwritten',
			files: ['model.safetensors', 'config.json', 'tokenizer.json', 'processor_config.json'],
			folder: 'cyrillic-large-handwritten',
			kind: 'recognition',
			name: 'cyrillic-large-handwritten',
			material: [manuscript, print],
			materialHint: localize('atrModels.cyrillicLargeMaterial', "Historical documents, handwritten above all, with some printed and typed lines"),
			languages: [localize('atrModels.russian', "Russian")],
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			trainedOn: localize('atrModels.cyrillicLargeTrainedOn', "121,956 lines of the National Archives of Estonia, Finland and Latvia"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/Kansallisarkisto/cyrillic-large-handwritten',
			// No work documents it: its name links to its model card
			documentation: 'https://huggingface.co/Kansallisarkisto/cyrillic-large-handwritten',
			// Its four files, as Seshat.jl downloads them
			bytes: 2447695546,
			licence: 'Apache 2.0',
			format: 'safetensors',
			architecture: 'DINOv2 + RoBERTa',
			method: 'trocr',
			architectureHint: localize('atrModels.cyrillicLargeNetwork', "An encoder and a decoder, as in TrOCR (Li et al., 2023): a DINOv2 of 24 blocks encodes the line, scaled to 182 by 1,022 pixels, and a RoBERTa decoder of 12 layers writes its text, by a greedy search"),
			// No engine of text recognition runs it
			engine: 'transformers',
			seshat: { recogniser: 'cyrillicLarge' },
			portedHint: localize('atrModels.cyrillicLargePorted', "Seshat.jl runs it in Julia, its texts of the ten lines of Pushkin's autograph of the Akathist to Ekaterina Nikolaevna Karamzina (1827) checked against those of Transformers 5.8.1"),
			lexicon: false,
			lexiconHint: localize('atrModels.tridisLexicon', "It writes pieces of words of its own vocabulary, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl; it writes pieces of words, not characters
			weights: 610502745,
			// Its model card: a character error rate of 4.05% and a word error rate of 16.08%
			accuracy: 0.9595,
			wordAccuracy: 0.8392,
			accuracyHint: localize('atrModels.cyrillicLargeAccuracy', "As its model card gives them, on 13,950 test lines of the same archives: a character error rate of 4.05% and a word error rate of 16.08%. Seshat.jl measures a character error rate of 64.05% and a word error rate of 95.30% on 10 test pages of Digital Peter, Peter the Great's manuscripts of the early 18th century, and 25.77% and 61.46% on 10 of school_notebooks_RU, each line cut to the box of its outline"),
			trained: localize('atrModels.cyrillicLargeTrained', "By the National Archives of Finland, from their cyrillic-large-stage1, on 121,956 lines of the National Archives of Estonia, Finland and Latvia, for 400 epochs, as its model card says"),
			// Its weights, uploaded on 16 November 2026
			year: 2026,
			yearHint: localize('atrModels.cyrillicLargeYear', "Its weights as uploaded to Hugging Face on 16 November 2026; Seshat.jl downloads them at commit e2f188d and is checked against it"),
		},
		{
			// PaddlePaddle's PaddleOCR-VL-1.8, a vision-language model of documents, its weights, configuration and tokenizer in the
			// folder Seshat.jl downloads them into, from its repository on Hugging Face
			file: 'paddleocr-vl-1.8',
			files: ['model.safetensors', 'config.json', 'tokenizer.json'],
			folder: 'paddleocr-vl-1.8',
			kind: 'recognition',
			name: 'PaddleOCR-VL-1.8',
			// The languages of its model card, which adds multilingual
			languages: [localize('atrModels.english', "English"), localize('atrModels.chinese', "Chinese")],
			languagesHint: localize('atrModels.paddleVlLanguages', "Those its model card names, with multilingual; its card measures it on MDPBench, of 17 languages, and on eight languages of ethnic minorities of China"),
			source: 'Hugging Face',
			url: 'https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.8',
			paper: 'CLZWZ...2026a',
			licence: 'Apache 2.0',
			// Its three files, as Seshat.jl downloads them
			bytes: 1928447183,
			format: 'safetensors',
			architecture: 'Vision Transformer + Transformer',
			method: 'vlm',
			architectureHint: localize('atrModels.paddleVlNetwork', "PaddleOCR-VL-1.8 (Cui et al., 2026): a vision encoder of SigLIP's design, of 27 layers, cuts the image, scaled to a multiple of 28 pixels each way, into patches of 14 by 14 pixels with rotary positions in two dimensions; a projector joins each block of 2 by 2 patches into one token; and the decoder, ERNIE-4.5 0.3B, of 18 layers, reads them with a prompt and writes the text a token at a time, each the most probable of 103,424"),
			engine: 'paddleocr',
			seshat: { recogniser: 'paddleocrVl' },
			portedHint: localize('atrModels.paddleVlPorted', "Seshat.jl runs it in Julia, a line or a region of a page at a time, its tokens checked against those of Transformers 5.8.1 on three crops, and the Markdown of four pages against that of PaddleX 3.8.0"),
			lexicon: false,
			lexiconHint: localize('atrModels.paddleVlLexicon', "It writes pieces of words of its own vocabulary, of 103,424, with no list of words"),
			// The weights its network computes with, counted by Seshat.jl: all those of its file but a pooling head and the positions of packed images
			weights: 905601648,
			trained: localize('atrModels.paddleVlTrained', "By PaddlePaddle, as its model card says: the network of PaddleOCR-VL-1.5 and 1.6, its weights updated on recognition data rebuilt around rare characters, the scripts of ethnic minorities, complex tables and formulas"),
			year: 2026,
			yearHint: localize('atrModels.paddleVlYear', "PaddleOCR-VL-1.8 (Cui et al., 2026), released on 3 December 2026, as its repository on Hugging Face holds it at commit 104b2c0, the version Seshat.jl downloads and is checked against"),
		},
		{
			// BiblIA_01, Daniel Stökl Ben Ezra's general model of medieval Hebrew manuscripts in square script, trained on the
			// BiblIA dataset, as its record on Zenodo publishes it; Seshat.jl downloads it, not as an artifact, into biblia of
			// its folder of models, models/atr of the Pollis Cabinet
			file: 'BiblIA_01.mlmodel',
			folder: 'biblia',
			kind: 'recognition',
			name: 'BiblIA_01',
			method: 'ctc',
			material: [manuscript],
			languages: hebrewLanguages,
			script: hebrewScript,
			period: hebrewPeriod,
			trainedOn: 'BiblIA',
			source: 'Zenodo',
			url: 'https://zenodo.org/records/5468286',
			paper: 'SBJLK...2021a',
			bytes: 16079359,
			licence: 'CC BY-SA 4.0',
			seshat: { recogniser: 'biblia' },
			lexicon: false,
			// The article's, on its test pages: an accuracy of 97.24% and a word error rate of 8.5%
			accuracy: 0.9724,
			wordAccuracy: 0.915,
			accuracyHint: localize('atrModels.bibliaAccuracy', "As its article gives them, on the test pages of BiblIA: 2.76% of characters and 8.5% of words wrong; 3.55%, 3.61% and 1.52% of characters on the pages of Ashkenazi hands, of hands written in Italy and of Sephardi hands"),
			trained: localize('atrModels.bibliaTrained', "With Kraken, on the BiblIA dataset: its consonants and abbreviations as written, without the vowel points. The BiblIA dataset is published under CC BY-NC-SA 4.0, for non-commercial use only"),
			portedHint: localize('atrModels.bibliaPorted', "Seshat.jl reads its file and computes its network in Julia, its reading of a line of Hebrew checked against Kraken 7.2's, in display order and in the order of reading"),
			year: 2021,
		},
		{
			// Generic Old Cyrillic, Achim Rabus, Walker Riggs Thompson and Daniel Stökl Ben Ezra's model of Old Cyrillic uncial
			// and semi-uncial hands, as its record on Zenodo publishes it; Seshat.jl downloads it, not as an artifact, into
			// generic-old-cyrillic of its folder of models, models/atr of the Pollis Cabinet
			file: 'Cyr02full_best.mlmodel',
			folder: 'generic-old-cyrillic',
			kind: 'recognition',
			name: 'Generic Old Cyrillic',
			method: 'ctc',
			material: [manuscript],
			materialHint: localize('atrModels.oldCyrillicMaterial', "Manuscripts in uncial and semi-uncial hands"),
			languages: [localize('atrModels.churchSlavonic', "Church Slavonic")],
			languagesHint: localize('atrModels.oldCyrillicLanguages', "Old Church Slavonic in the Codex Suprasliensis and the Catecheses of Cyril of Jerusalem, Russian Church Slavonic in the Great Reading Menology, as its record says"),
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			period: localize('atrModels.oldCyrillicPeriod', "11th to 16th century"),
			trainedOn: localize('atrModels.oldCyrillicTrainedOn', "Parts of the Great Reading Menology, the Codex Suprasliensis and an 11th-century manuscript of the Catecheses of Cyril of Jerusalem"),
			source: 'Zenodo',
			url: 'https://zenodo.org/records/7755483',
			// No work documents it: its name links to its record
			documentation: 'https://doi.org/10.5281/zenodo.7755483',
			bytes: 16327306,
			// Its record's; the metadata published beside it gives CC BY-SA 2.0
			licence: 'CC BY 2.0',
			seshat: { recogniser: 'oldCyrillic' },
			lexicon: false,
			// Its metadata's accuracy, 94.3%
			accuracy: 0.943,
			accuracyHint: localize('atrModels.oldCyrillicAccuracy', "As its metadata gives it: 5.7% of characters wrong, an accuracy of 94.3%. Its record warns that the export of its training lines from Transkribus may have distorted some baselines and outlines, which may have raised that rate"),
			trained: localize('atrModels.oldCyrillicTrained', "With Kraken, for 28 epochs, on lines prepared in Transkribus. The metadata published beside it gives the licence CC BY-SA 2.0, by which what is made from it is to be shared under the same licence"),
			portedHint: localize('atrModels.oldCyrillicPorted', "Seshat.jl reads its file and computes its network in Julia, its reading of three lines of the Codex Suprasliensis checked against Kraken 7.2's"),
			year: 2023,
		},
		{
			// crnn-ctc-church-slavonic, Achim Rabus's CRNN of Church Slavonic manuscripts, PyLaia's network in his own PyTorch:
			// its weights, characters and settings in the folder Seshat.jl downloads them into, from its repository on Hugging Face
			file: 'crnn-church-slavonic',
			files: ['best_model.pt', 'symbols.txt', 'model_config.json'],
			folder: 'crnn-church-slavonic',
			kind: 'recognition',
			name: 'crnn-ctc-church-slavonic',
			material: [manuscript],
			materialHint: localize('atrModels.crnnChurchSlavonicMaterial', "Manuscripts in uncial and semi-uncial hands, mostly of the East Slavic recension, as its model card says"),
			languages: [localize('atrModels.churchSlavonic', "Church Slavonic")],
			script: localize('atrModels.cyrillicScript', "Cyrillic"),
			period: localize('atrModels.crnnChurchSlavonicPeriod', "10th to 17th century"),
			trainedOn: localize('atrModels.crnnChurchSlavonicTrainedOn', "{0} lines of {1} pages: the Codex Suprasliensis, the Catecheses of Cyril of Jerusalem, Methodius of Olympus's Symposion and the Great Reading Menology", '309,959', '2,643'),
			source: 'Hugging Face',
			url: 'https://huggingface.co/achimrabus/crnn-ctc-church-slavonic',
			// No work documents it: its name links to its model card
			documentation: 'https://huggingface.co/achimrabus/crnn-ctc-church-slavonic',
			// Its three files, as Seshat.jl downloads them
			bytes: 42987355,
			licence: 'Apache 2.0',
			format: 'PyTorch',
			architecture: 'CNN + BiLSTM',
			method: 'ctc',
			architectureHint: localize('atrModels.crnnChurchSlavonicNetwork', "PyLaia's LaiaCRNN (Puigcerver, 2017) in Achim Rabus's own PyTorch: four convolutions of 12, 24, 48 and 48 channels, each with a bias and a leaky ReLU of slope 0.2, a max pooling of 2 by 2 after the first, second and fourth, and three bidirectional LSTM layers of 256 units; it reads a line scaled to 128 rows, its grey from -1 to 1"),
			// No engine of text recognition runs it: his application polyscriptor does
			engine: 'polyscriptor',
			seshat: { recogniser: 'crnnChurchSlavonic' },
			lexicon: false,
			// Its labels after the blank, from symbols.txt, and its weights, counted from its checkpoint without the running
			// statistics of batch normalisation
			characters: 152,
			weights: 5367857,
			// Its model card's, on its validation lines
			accuracy: 0.9711,
			accuracyHint: localize('atrModels.crnnChurchSlavonicAccuracy', "As its model card gives it: 2.89% of characters wrong on {0} lines of {1} pages held out for validation", '20,679', '205'),
			trained: localize('atrModels.crnnChurchSlavonicTrained', "By Achim Rabus, in PyTorch, for 59 epochs, on the lines of the Transkribus model of Church Slavonic handwriting that Elena Renje trained for the QuantiSlav project"),
			portedHint: localize('atrModels.crnnChurchSlavonicPorted', "Seshat.jl reads its folder without Python and computes its network in Julia as PyLaia's, its reading of three lines of the Codex Suprasliensis checked against his network's, run in PyTorch with his weights"),
			year: 2025,
			yearHint: localize('atrModels.crnnChurchSlavonicYear', "Trained in November 2025, as the name of its folder in polyscriptor says; its repository on Hugging Face at commit 2b253a8 is the version Seshat.jl downloads and is checked against"),
		},
		{
			// CLLG Polytonic Greek Model (Recognition), Antonia Karamolegkou, Thibault Clérice and their co-authors' model of printed
			// polytonic Greek, a network of PP-OCRv6 [Medium], as its record on Zenodo publishes it; Seshat.jl downloads it, not
			// as an artifact, into cllg-polytonic-greek of its folder of models, models/atr of the Pollis Cabinet
			file: 'CLLG - 3.safetensors',
			folder: 'cllg-polytonic-greek',
			kind: 'recognition',
			name: 'CLLG Polytonic Greek Model',
			material: [print],
			materialHint: localize('atrModels.cllgMaterial', "Printed editions of polytonic Greek, with the Latin of their translations and apparatus"),
			languages: [localize('atrModels.ancientGreek', "Ancient Greek"), localize('atrModels.latin', "Latin")],
			script: localize('atrModels.greekScript', "Greek"),
			trainedOn: localize('atrModels.cllgTrainedOn', "{0} lines of {1} books, found by aligning their scans with digital editions", '794,564', '3,351'),
			source: 'Zenodo',
			url: 'https://zenodo.org/records/23999544',
			// The work its README cites
			documentation: 'https://inria.hal.science/hal-05732094v1',
			bytes: 62716928,
			licence: 'CC BY 4.0',
			format: 'safetensors',
			architecture: 'CNN + Transformer',
			method: 'ctc',
			architectureHint: localize('atrModels.cllgNetwork', "PP-OCRv6 [Medium] as Kraken has it: a convolutional backbone, PPLCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head that reads the line character by character. Each line is scaled to 96 pixels high"),
			seshat: { recogniser: 'cllgGreek' },
			ported: true,
			portedHint: localize('atrModels.cllgPorted', "Seshat.jl reads its file and computes its network in Julia as PP-OCRv6 [Medium]'s, its reading of six lines of Kinkel's Epicorum Graecorum Fragmenta (Teubner, 1877) checked against Kraken 7.2's"),
			lexicon: false,
			// The codec of its file and its tensors, read from its header
			characters: 281,
			weights: 15661559,
			// Its record's, on its Greek pages held out
			accuracy: 0.9607,
			wordAccuracy: 0.7837,
			accuracyHint: localize('atrModels.cllgAccuracy', "As its record gives them, after NFKD: a character error rate of 3.93% and a word error rate of 21.63% on pages of Greek held out; 1.41% and 9.08% on the development set of ICDAR; 2.57% and 16.20% on five volumes of the Patrologia Graeca. On {0} lines of Pogretra, up to 100 of each of its 19 volumes, Seshat.jl measures a character error rate of 3.11% and a word error rate of 15.29% after NFKD; Pogretra's pages come from scans of the Internet Archive, as some of the books it was trained on do", '1,750'),
			trained: localize('atrModels.cllgTrained', "With Kraken, on lines aligned with digital editions and corrected by recognition models, with lines of CATMuS Print and CATMuS Gothic Print; then one more epoch on 30,000 synthetic lines and the training lines of ICDAR"),
			// Version 26.11, published on 6 November 2026
			year: 2026,
			yearHint: localize('atrModels.cllgYear', "Version 26.11, published on Zenodo on 6 November 2026, the version Seshat.jl downloads and is checked against"),
		},
		{
			// Greek Handwritten Text Recognition Model (9th-12th century minuscule), NFC-normalized, Annette von Stockhausen's model
			// of the Patristic Text Archive, as its record on Zenodo publishes it; Seshat.jl downloads it, not as an artifact, into
			// greek-minuscule of its folder of models, models/atr of the Pollis Cabinet
			file: 'greek_minuscule_s9-12_NFC.mlmodel',
			folder: 'greek-minuscule',
			kind: 'recognition',
			name: 'Greek Minuscule 9th-12th Century (NFC)',
			method: 'ctc',
			material: [manuscript],
			materialHint: localize('atrModels.greekMinusculeMaterial', "Manuscripts in Greek minuscule"),
			languages: [localize('atrModels.ancientGreek', "Ancient Greek")],
			script: localize('atrModels.greekScript', "Greek"),
			period: localize('atrModels.greekMinusculePeriod', "9th to 12th century"),
			trainedOn: localize('atrModels.greekMinusculeTrainedOn', "Pages of manuscripts of the Patristic Text Archive and of the Vatican Library's Greek Paleography, as the list of its GreekHTR repository gives them; the dataset is not yet published"),
			source: 'Zenodo',
			url: 'https://zenodo.org/records/15838142',
			documentation: 'https://github.com/PatristicTextArchive/GreekHTR',
			bytes: 20148129,
			licence: 'CC BY-SA 4.0',
			seshat: { recogniser: 'greekMinuscule' },
			ported: true,
			portedHint: localize('atrModels.greekMinusculePorted', "Seshat.jl reads its file and computes its network in Julia, its reading of five lines of the Clarke Plato (Oxford, Bodleian Library, MS. E. D. Clarke 39) checked against Kraken 7.2's"),
			lexicon: false,
			characters: 205,
			weights: 5038670,
			// Its metadata's accuracy, 94.9956%
			accuracy: 0.949956,
			accuracyHint: localize('atrModels.greekMinusculeAccuracy', "As its metadata gives it: 5.0% of characters wrong. On the {0} lines of pages 143 to 215 of the Palatine Anthology (Heidelberg, Cod. Pal. gr. 23, 10th century), a manuscript it was not trained on, Seshat.jl measures a character error rate of 21.39% and a word error rate of 76.66%; 15.66% and 61.68% with final sigma written σ and punctuation and marks left out in both texts, as their transcription writes them otherwise; 12.96% and 56.32% on the letters alone", '3,345'),
			trained: localize('atrModels.greekMinusculeTrained', "By Annette von Stockhausen, with Kraken, for 57 epochs, on lines normalised to Unicode NFC; its record calls it a preview. Under CC BY-SA 4.0, what is made from it is to be shared under the same licence"),
			year: 2025,
			yearHint: localize('atrModels.greekMinusculeYear', "Published on Zenodo on 8 July 2025, the version Seshat.jl downloads and is checked against"),
		},
		{
			// BiblIAlong02, Daniel Stökl Ben Ezra's segmentation model of medieval Hebrew manuscripts, which finds toplines and
			// takes pages in black and white, as the repository of Sofer Mahir publishes it at its commit 0a16ec6; Seshat.jl
			// downloads it, not as an artifact, into biblialong02 of its folder of models, models/atr of the Pollis Cabinet
			file: 'BiblIAlong02_se3_2_tl.mlmodel',
			folder: 'biblialong02',
			kind: 'segmentation',
			name: 'BiblIAlong02',
			method: 'blla',
			linesAs: 'toplines',
			material: [manuscript],
			languages: hebrewLanguages,
			script: hebrewScript,
			source: 'GitHub',
			url: 'https://github.com/dstoekl/sofer_mahir',
			// No work documents it: the repository of Sofer Mahir, which publishes it, does
			documentation: 'https://github.com/dstoekl/sofer_mahir',
			bytes: 5174691,
			licence: 'CC BY-NC-SA 4.0',
			seshat: { segmenter: 'biblialong02' },
			lexicon: false,
			portedHint: localize('atrModels.biblialong02Ported', "Seshat.jl binarises the page as Kraken's nlbin does, then finds its toplines and outlines in Julia, checked against Kraken 7.2's on a drawn page of Hebrew"),
			trained: localize('atrModels.biblialong02Trained', "By Daniel Stökl Ben Ezra, with Kraken, on pages in black and white, to find toplines and the regions of the main text, as its file says; its repository does not say on which pages. Its licence, CC BY-NC-SA 4.0, covers the BiblIA dataset and its weights: for non-commercial use only, and what is made from them is shared under the same licence"),
		},
		{
			// OpenITI Printed Arabic, Benjamin Kiessling's base model of printed Arabic, trained on the Arabic lines of OpenITI's
			// arabic_print_data, as its record on Zenodo publishes it; an artifact of Seshat.jl, openiti-arabic, installed with it
			file: 'arabic_best.mlmodel',
			folder: 'openiti-arabic',
			kind: 'recognition',
			name: 'OpenITI Printed Arabic',
			method: 'ctc',
			material: [print],
			languages: [localize('atrModels.arabic', "Arabic")],
			script: arabicScript,
			trainedOn: 'OpenITI arabic_print_data',
			source: 'Zenodo',
			url: 'https://zenodo.org/records/7050296',
			paper: 'Kie2022a',
			bytes: 16279935,
			licence: 'CC0 1.0',
			seshat: { recogniser: 'openitiArabic' },
			lexicon: false,
			// As its file records it: 96.43% of the characters of the lines held out in its training read right
			accuracy: 0.9643,
			accuracyHint: localize('atrModels.openitiAccuracy', "As its file records it, on the lines held out from its training"),
			trained: localize('atrModels.openitiTrained', "With Kraken, by fine-tuning a model of printed Arabic-script text on the Arabic lines of OpenITI's arabic_print_data, about 23,000 in a variety of typefaces, with 600 lines drawn in Tahoma; its transcriptions in NFD. Meant above all as a model to fine-tune for a given typeface"),
			portedHint: localize('atrModels.openitiPorted', "Seshat.jl reads its file and computes its network in Julia, its reading of a line of Arabic checked against Kraken 7.2's, in display order and in the order of reading"),
			year: 2022,
		},
		{
			// Himanis, Teklia's PyLaia model of medieval manuscripts, trained on Himanis and HOME-Alcar, whose weights HOME-Alcar
			// publishes too, of the same SHA-256: one row for both. Its folder, as Seshat.jl downloads it, with the language
			// models of characters of both
			file: 'pylaia-himanis',
			files: ['model', 'weights.ckpt', 'syms.txt'],
			folder: 'pylaia-himanis',
			kind: 'recognition',
			name: 'Himanis',
			title: 'Himanis / HOME-Alcar',
			material: [manuscript],
			// The languages of their model cards
			languages: [localize('atrModels.french', "French"), localize('atrModels.latin', "Latin")],
			script: latin,
			trainedOn: 'Himanis, HOME-Alcar',
			source: 'Hugging Face',
			url: 'https://huggingface.co/Teklia/pylaia-himanis',
			// The work its model card asks to be cited by, as the cards of Teklia's other PyLaia models do
			paper: 'TSGBA...2024a',
			// The files of its folder, as Seshat.jl downloads them, the two language models and the tokens and lexicon included
			bytes: 75621098,
			format: 'ckpt',
			architecture: 'CNN + BiLSTM',
			method: 'ctc',
			architectureHint: laiaNetwork,
			engine: 'pylaia',
			seshat: {},
			ported: true,
			portedHint: localize('atrModels.himanisPorted', "Seshat.jl reads its folder and computes its network in Julia, its reading of a line checked against PyLaia 1.1.2's"),
			lexicon: false,
			lexiconHint: localize('atrModels.himanisLexicon', "Its files tokens.txt and lexicon.txt list its characters, each spelt as itself, for the decoder PyLaia gives its language model to: no list of words"),
			// Its labels after the blank, from syms.txt, and its weights, counted from its checkpoint without the running statistics of batch normalisation
			characters: 129,
			weights: 5355926,
			// Its model card's, on the test lines of Himanis, without the language model
			accuracy: 0.9013,
			wordAccuracy: 0.7075,
			accuracyHint: localize('atrModels.himanisAccuracy', "As their model cards give them, without the language model: on the 2,241 test lines of Himanis, 9.87% of characters and 29.25% of words wrong (8.87% and 24.37% with it); on the 6,932 test lines of HOME-Alcar, 8.35% and 26.15% (7.85% and 23.20% with its own)"),
			trained: localize('atrModels.himanisTrained', "By Teklia with PyLaia, on Himanis and HOME-Alcar, lines scaled to 128 rows, as its model card says"),
			// Its weights, uploaded on 23 January 2024
			year: 2024,
			yearHint: localize('atrModels.himanisYear', "Its weights as uploaded to Hugging Face on 23 January 2024, which Seshat.jl downloads"),
		},
		{
			// NewsEye Austrian, Teklia's PyLaia model of Austrian newspapers printed in Fraktur. Its folder, as Seshat.jl
			// downloads it; its card gives results with a language model of characters that its repository does not hold
			file: 'pylaia-newseye-austrian',
			files: ['model', 'weights.ckpt', 'syms.txt'],
			folder: 'pylaia-newseye-austrian',
			kind: 'recognition',
			name: 'NewsEye Austrian',
			material: [print],
			// The language its model card names, and the century of its dataset's title on Zenodo
			languages: [localize('atrModels.austrianGerman', "Austrian German")],
			script: localize('atrModels.frakturScript', "Fraktur"),
			period: localize('atrModels.newseyePeriod', "19th century"),
			trainedOn: 'NewsEye / READ Austrian Newspapers',
			source: 'Hugging Face',
			url: 'https://huggingface.co/Teklia/pylaia-newseye-austrian',
			paper: 'TSGBA...2024a',
			// The files of its folder, as Seshat.jl downloads them
			bytes: 42998791,
			format: 'ckpt',
			architecture: 'CNN + BiLSTM',
			method: 'ctc',
			architectureHint: laiaNetwork,
			engine: 'pylaia',
			seshat: {},
			ported: true,
			portedHint: laiaPorted,
			lexicon: false,
			lexiconHint: localize('atrModels.newseyeLexicon', "It is published with no list of words"),
			// Its labels after the blank, from syms.txt, and its weights, counted from its checkpoint without the running statistics of batch normalisation
			characters: 159,
			weights: 5371316,
			// Its model card's, on its validation lines, without a language model
			accuracy: 0.9818,
			wordAccuracy: 0.9223,
			accuracyHint: localize('atrModels.newseyeAccuracy', "As its model card gives them, on its 4,667 validation lines, without a language model: 1.82% of characters and 7.77% of words wrong (1.77% and 7.01% with a language model of characters, which Pollis found neither in its repository nor elsewhere at Teklia to download); it gives no test lines"),
			trained: localize('atrModels.newseyeTrained', "By Teklia with PyLaia, on 52,834 lines of the NewsEye / READ OCR training dataset from Austrian Newspapers, scaled to 128 rows, as its model card says"),
			// Its weights, uploaded on 11 September 2023
			year: 2023,
			yearHint: localize('atrModels.newseyeYear', "Its weights as uploaded to Hugging Face on 11 September 2023, which Seshat.jl downloads"),
		},
		{
			// CASIA-HWDB2, Teklia's PyLaia model of modern Chinese handwriting. Its folder, as Seshat.jl downloads it, with its
			// language model of characters
			file: 'pylaia-casia-hwdb2',
			files: ['model', 'weights.ckpt', 'syms.txt'],
			folder: 'pylaia-casia-hwdb2',
			kind: 'recognition',
			name: 'CASIA-HWDB2',
			material: [manuscript],
			// The language of its model card, written in Simplified characters, as the lines of its dataset are
			languages: [localize('atrModels.chinese', "Chinese")],
			script: localize('atrModels.simplifiedChinese', "Simplified Chinese"),
			period: localize('atrModels.casiaPeriod', "Modern"),
			trainedOn: 'CASIA-HWDB2',
			source: 'Hugging Face',
			url: 'https://huggingface.co/Teklia/pylaia-casia-hwdb2',
			paper: 'TSGBA...2024a',
			// The files of its folder, as Seshat.jl downloads them, the language model and the tokens and lexicon included
			bytes: 65238806,
			format: 'ckpt',
			architecture: 'CNN + BiLSTM',
			method: 'ctc',
			architectureHint: localize('atrModels.casiaNetwork', "PyLaia's LaiaCRNN (Puigcerver, 2017): four convolutions of 12, 24, 48 and 48 channels, a max pooling of 2 by 2 after the first, second and fourth, and three bidirectional LSTM layers of 256 units; it averages each column over the rows of a line, so that it reads lines of any height, and was trained on lines scaled to 128 rows, at which Seshat.jl reads them"),
			engine: 'pylaia',
			seshat: {},
			ported: true,
			portedHint: laiaPorted,
			lexicon: false,
			lexiconHint: localize('atrModels.casiaLexicon', "Its files tokens.txt and lexicon.txt list its characters, each spelt as itself, for the decoder PyLaia gives its language model to: no list of words"),
			// Its labels after the blank, from syms.txt, and its weights, counted from its checkpoint without the running statistics of batch normalisation
			characters: 2679,
			weights: 6664076,
			// Its model card's, on the test lines of CASIA-HWDB2, without the language model; it gives none for words
			accuracy: 0.9539,
			accuracyHint: localize('atrModels.casiaAccuracy', "As its model card gives it, on the 10,449 test lines of CASIA-HWDB2: 4.61% of characters wrong without the language model, 1.53% with it; it gives no error on words"),
			trained: localize('atrModels.casiaTrained', "By Teklia with PyLaia, on 33,425 lines of CASIA-HWDB2, scaled to 128 rows, as its model card says"),
			// Its weights, uploaded on 21 December 2023
			year: 2023,
			yearHint: localize('atrModels.casiaYear', "Its weights as uploaded to Hugging Face on 21 December 2023, which Seshat.jl downloads"),
		},
		// The language models of characters of Teklia's PyLaia models, from the text of their training lines, as their model cards say,
		// which Seshat.jl downloads with them; their characters and n-grams, as their files count them, the start, end and unknown
		// symbols left out of the characters
		languageModel({
			file: 'pylaia-himanis/language_model.arpa.gz',
			files: ['language_model.arpa.gz'],
			folder: 'pylaia-himanis',
			name: 'Himanis 6-Gram',
			recognitionModel: 'Himanis / HOME-Alcar',
			material: [manuscript],
			languages: himanisLanguages,
			script: latin,
			trainedOn: 'Himanis',
			url: 'https://huggingface.co/Teklia/pylaia-himanis',
			paper: 'TSGBA...2024a',
			bytes: 13091444,
			characters: 108,
			weights: 410404,
			// Its model card's, on the test lines of Himanis
			accuracy: 0.9113,
			wordAccuracy: 0.7563,
			accuracyHint: localize('atrModels.himanisModelAccuracy', "As its model card gives them, read with Himanis / HOME-Alcar: on the 2,241 test lines of Himanis, 8.87% of characters and 24.37% of words wrong, against 9.87% and 29.25% without it"),
			trained: localize('atrModels.himanisModelTrained', "By Teklia, from the text of Himanis's training lines, as its model card says, which does not name the software that estimated it"),
			// Its file, uploaded on 23 January 2024
			year: 2024,
			yearHint: localize('atrModels.himanisModelYear', "Its file as uploaded to Hugging Face on 23 January 2024, which Seshat.jl downloads with Himanis"),
		}),
		languageModel({
			file: 'pylaia-himanis/home-alcar/language_model.arpa.gz',
			files: ['home-alcar/language_model.arpa.gz'],
			folder: 'pylaia-himanis',
			name: 'HOME-Alcar 6-Gram',
			recognitionModel: 'Himanis / HOME-Alcar',
			material: [manuscript],
			languages: himanisLanguages,
			script: latin,
			trainedOn: 'HOME-Alcar',
			url: 'https://huggingface.co/Teklia/pylaia-home-alcar',
			paper: 'TSGBA...2024a',
			bytes: 19663009,
			characters: 113,
			weights: 624464,
			// Its model card's, on the test lines of HOME-Alcar
			accuracy: 0.9215,
			wordAccuracy: 0.7680,
			accuracyHint: localize('atrModels.homeAlcarModelAccuracy', "As its model card gives them, read with Himanis / HOME-Alcar: on the 6,932 test lines of HOME-Alcar, 7.85% of characters and 23.20% of words wrong, against 8.35% and 26.15% without it"),
			trained: localize('atrModels.homeAlcarModelTrained', "By Teklia, from the text of HOME-Alcar's training lines, as its model card says, which does not name the software that estimated it"),
			// Its file, uploaded on 1 February 2024
			year: 2024,
			yearHint: localize('atrModels.homeAlcarModelYear', "Its file as uploaded to Hugging Face on 1 February 2024, which Seshat.jl downloads with Himanis"),
		}),
		languageModel({
			file: 'pylaia-casia-hwdb2/language_model.arpa.gz',
			files: ['language_model.arpa.gz'],
			folder: 'pylaia-casia-hwdb2',
			name: 'CASIA-HWDB2 6-Gram',
			recognitionModel: 'CASIA-HWDB2',
			material: [manuscript],
			languages: [localize('atrModels.chinese', "Chinese")],
			script: localize('atrModels.simplifiedChinese', "Simplified Chinese"),
			period: localize('atrModels.casiaPeriod', "Modern"),
			trainedOn: 'CASIA-HWDB2',
			url: 'https://huggingface.co/Teklia/pylaia-casia-hwdb2',
			paper: 'TSGBA...2024a',
			bytes: 11844625,
			characters: 2679,
			weights: 323904,
			// Its model card's, on the test lines of CASIA-HWDB2; it gives none for words
			accuracy: 0.9847,
			accuracyHint: localize('atrModels.casiaModelAccuracy', "As its model card gives it, read with CASIA-HWDB2: on the 10,449 test lines of CASIA-HWDB2, 1.53% of characters wrong, against 4.61% without it; it gives no error on words"),
			trained: localize('atrModels.casiaModelTrained', "By Teklia, from the text of CASIA-HWDB2's training lines, as its model card says, which does not name the software that estimated it"),
			// Its file, uploaded on 21 December 2023
			year: 2023,
			yearHint: localize('atrModels.casiaModelYear', "Its file as uploaded to Hugging Face on 21 December 2023, which Seshat.jl downloads with CASIA-HWDB2"),
		}),
		// NewsEye Austrian's, which Seshat.jl estimated and publishes with the model, as its model card gives results with one
		// that Teklia did not publish
		languageModel({
			file: 'pylaia-newseye-austrian/language_model.arpa',
			files: ['language_model.arpa'],
			folder: 'pylaia-newseye-austrian',
			name: 'NewsEye Austrian 6-Gram',
			recognitionModel: 'NewsEye Austrian',
			estimated: true,
			method: 'kneserNey',
			material: [print],
			languages: [localize('atrModels.austrianGerman', "Austrian German")],
			script: localize('atrModels.frakturScript', "Fraktur"),
			period: localize('atrModels.newseyePeriod', "19th century"),
			trainedOn: 'NewsEye / READ Austrian Newspapers',
			source: 'GitHub',
			url: 'https://github.com/Trumpingtons/Seshat.jl/releases/tag/models-1',
			documentation: 'https://github.com/Trumpingtons/Seshat.jl',
			bytes: 27228863,
			characters: 157,
			weights: 889738,
			// Seshat.jl's measures, on the validation lines of Teklia/NewsEye-Austrian-line
			accuracy: 0.9863,
			wordAccuracy: 0.9331,
			accuracyHint: localize('atrModels.newseyeModelAccuracy', "As Seshat.jl measured them, read with NewsEye Austrian with a weight of 0.5 and a bonus of 1 for each character, the best of six settings tried on these lines: on the 4,379 validation lines of Teklia/NewsEye-Austrian-line, 1.37% of characters and 6.69% of words wrong, against 1.59% and 7.81% without it"),
			trained: localize('atrModels.newseyeModelTrained', "By CharacterLanguageModel of Seshat.jl, in Julia, from the text of the 51,588 training lines of Teklia/NewsEye-Austrian-line, of the order of Teklia's: NewsEye Austrian's model card gives its error with a language model of characters that Pollis found neither in its repository nor elsewhere at Teklia to download"),
			year: 2026,
			yearHint: localize('atrModels.newseyeModelYear', "Estimated by Seshat.jl in 2026, and downloaded with NewsEye Austrian"),
		}),
		// Seshat.jl downloads it into catmus-print-large
		catmusPrint('catmus-print-fondue-large.mlmodel', 'Large', '10592716', 5721725, { bytes: 22874456, seshat: { recogniser: 'catmusPrint' } }),
		catmusPrint('catmus-print-fondue-small-2024-01-31.mlmodel', 'Small', '10602307'),
		catmusPrint('catmus-print-fondue-tiny-2024-01-31.mlmodel', 'Tiny', '10602357'),
		...tesseractModels(),
	];
}

/** What the metadata.json of a model published by Kraken's tools, beside its file, says of it. */
interface IKrakenMetadata {
	readonly summary?: string;
	readonly accuracy?: number;
	readonly script?: readonly string[];
	readonly language?: readonly string[];
	readonly graphemes?: readonly string[];
	/** The keys of PollisReferences of the works it cites, as the work its training lines come from, for a model of yours. */
	readonly references?: readonly string[];
}

/** The names of the scripts of ISO 15924 that the metadata of the models name. */
const SCRIPTS: Readonly<Record<string, string>> = { Latn: 'Latin', Grek: 'Greek', Cyrl: 'Cyrillic', Hebr: 'Hebrew', Arab: 'Arabic', Syrc: 'Syriac', Armn: 'Armenian', Geor: 'Georgian', Copt: 'Coptic', Goth: 'Gothic', Runr: 'Runic', Ethi: 'Ethiopic', Deva: 'Devanagari' };

/** The names of the languages of ISO 639 that the metadata of the models name. */
const LANGUAGES: Readonly<Record<string, string>> = {
	lat: 'Latin', fro: 'Old French', frm: 'Middle French', fra: 'French', fre: 'French', ita: 'Italian', spa: 'Spanish', osp: 'Spanish', cat: 'Catalan',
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
	/** For a model fine-tuned, its error rates and those of the model it was fine-tuned from on the lines held out. */
	readonly heldOut?: IHeldOutRates;
}

/** The error rates of a reading of the lines held out, as compare_recognition_models of Seshat.jl writes them. */
interface IReadingRates {
	readonly name: string;
	readonly cer: number;
	readonly wer?: number;
}

/** The error rates of a fine-tuned model and of the model it was fine-tuned from, on the same lines held out. */
interface IHeldOutRates {
	readonly base: IReadingRates;
	readonly tuned: IReadingRates;
	readonly lines: number;
}

/**
 * The file of a fine-tuned model's error rates on the lines held out, beside it: test.systems.json in the folder of a
 * model in PaddlePaddle's format, else the name of its file with .test.systems.json in place of its extension. The
 * Fine-Tune a Recognition Model panel copies there the test.systems.json of Step 5 when it saves the model.
 */
function heldOutFile(file: URI): URI {
	return basename(file) === 'model.safetensors' ? joinPath(dirname(file), 'test.systems.json') : joinPath(dirname(file), `${basename(file).replace(/\.[^.]+$/, '')}.test.systems.json`);
}

/** The rates of the file beside a model, its first reading that of the base model and its last the fine-tuned one's. */
async function heldOutRates(fileService: IFileService, file: URI): Promise<IHeldOutRates | undefined> {
	try {
		const value: unknown = JSON.parse((await fileService.readFile(heldOutFile(file))).value.toString());
		const pages = typeof value === 'object' && value !== null ? (value as { pages?: unknown }).pages : undefined;
		const rates = (Array.isArray(pages) ? pages : []).flatMap((row: unknown): IReadingRates[] => {
			const { name, cer, wer } = (typeof row === 'object' && row !== null ? row : {}) as { name?: unknown; cer?: unknown; wer?: unknown };
			return typeof name === 'string' && typeof cer === 'number' ? [{ name, cer, wer: typeof wer === 'number' ? wer : undefined }] : [];
		});
		const lines = (Array.isArray(pages) ? pages : []).map((row: unknown) => (row as { count?: unknown }).count).find((count): count is number => typeof count === 'number');
		return rates.length >= 2 ? { base: rates[0], tuned: rates[rates.length - 1], lines: lines ?? 0 } : undefined;
	} catch {
		// A model with no file of rates beside it
		return undefined;
	}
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
async function atrRecords(commandService: ICommandService, kind: AtrFileKind): Promise<readonly IAtrModelRecord[]> {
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

/** The metadata.json a model is published with on Zenodo, in the folder of `file`, when it is there and describes it. */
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
			references: texts(metadata.references),
		};
	} catch {
		return undefined;
	}
}

/** The kind of a model known only by its file: segmentation when its name says so, as `blla` and `seg` do; else recognition, as most published models are. */
function kindOfFile(file: URI): AtrFileKind {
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
export async function keepModelFile(fileService: IFileService, commandService: ICommandService, checksumService: IChecksumService, file: URI, downloaded: number, origin?: IModelOrigin): Promise<boolean> {
	// Its checksum from the checksum service, which reads the file a piece at a time outside the window, as the weights of
	// a model may take gigabytes; the window reads only the start of the file
	const sha256 = encodeHex(decodeBase64(await checksumService.checksum(file)));
	const head = (await fileService.readFile(file, { length: HEAD_BYTES })).value;
	const typed = /"model_type"\s*:\s*"(?<kind>recognition|segmentation)"/.exec(new TextDecoder('latin1').decode(head.buffer))?.groups?.kind;
	const known = knownModels().find(model => model.file === basename(file));
	const knownKind = known?.kind === 'recognition' || known?.kind === 'segmentation' ? known.kind : undefined;
	const kind: AtrFileKind = knownKind ?? (typed === 'segmentation' || typed === 'recognition' ? typed : kindOfFile(file));
	const metadata = await krakenMetadata(fileService, file);
	const languages = known?.languages.length ? known.languages : (metadata?.language ?? []).map(code => LANGUAGES[code] ?? code);
	const script = known?.script ?? (metadata?.script?.length ? metadata.script.map(code => SCRIPTS[code] ?? code).join(', ') : undefined);
	const record: IAtrModelRecord = {
		model_type: kind,
		sha256,
		hyper_params: null,
		// A model saved in PaddlePaddle's format is a folder whose weights are model.safetensors: named after its folder
		label: (basename(file) === 'model.safetensors' ? basename(dirname(file)) : basename(file)).replace(/\.[^.]+$/, ''),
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
		licence: origin?.licence ?? known?.licence ?? null,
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
 * The artifacts of Seshat.jl, from the Artifacts.toml of each of its versions installed in the Julia depot `depot`: each
 * name with the folder of the depot's artifacts its content goes in, that of a version whose folder is installed first;
 * and the folders installed. None when no version of Seshat.jl with artifacts is installed.
 */
async function seshatArtifacts(fileService: IFileService, depot: URI): Promise<{ folders: Map<string, URI>; installed: Set<string> }> {
	const children = async (folder: URI) => {
		try {
			return (await fileService.resolve(folder)).children ?? [];
		} catch {
			return [];
		}
	};
	const installed = new Set((await children(joinPath(depot, 'artifacts'))).filter(child => child.isDirectory).map(child => child.name));
	const folders = new Map<string, URI>();
	for (const version of (await children(joinPath(depot, 'packages', 'Seshat'))).filter(child => child.isDirectory)) {
		let text: string;
		try {
			text = (await fileService.readFile(joinPath(version.resource, 'Artifacts.toml'))).value.toString();
		} catch {
			continue;
		}
		let name: string | undefined;
		for (const line of text.split(/\r?\n/)) {
			const section = /^\[(?:"(?<quoted>[^"]+)"|(?<bare>[^\[\]".]+))\]\s*$/.exec(line);
			if (section?.groups) {
				name = section.groups.quoted ?? section.groups.bare;
				continue;
			}
			const tree = /^git-tree-sha1\s*=\s*"(?<hash>[0-9a-f]{40})"/.exec(line);
			if (name && tree?.groups && (!folders.has(name) || (installed.has(tree.groups.hash) && !installed.has(basename(folders.get(name)!))))) {
				folders.set(name, joinPath(depot, 'artifacts', tree.groups.hash));
			}
		}
	}
	return { folders, installed };
}

/** The name of the artifact of a published model of Seshat.jl, which is also the folder earlier versions downloaded it into. */
function artifactName(model: IKnownModel): string {
	return model.folder ?? modelFolderName(model.name);
}

/** The models of the page, and the earlier copies of Seshat.jl's published models that their artifacts make unneeded. */
interface IReadModels {
	readonly models: IAtrModel[];
	readonly earlierCopies: URI[];
}

/**
 * The models of the page: PollisATR's, after keeping in it the model files of models/atr of the Pollis Cabinet, or,
 * without a Cabinet, of Seshat.jl's scratch space, that it lacks; then the files it could not keep; then Seshat.jl's
 * published models not installed; then the models Kraken runs and Pollis does not, not downloaded; then Tesseract.
 * Seshat.jl keeps its published models as Julia artifacts; a copy that a version before them downloaded, into models/atr
 * of the Cabinet or its scratch space, is an earlier copy once the model's artifact is installed.
 */
async function readModels(fileService: IFileService, commandService: ICommandService, checksumService: IChecksumService, userHome: URI, cabinetModels: URI | undefined): Promise<IReadModels> {
	const depot = joinPath(userHome, '.julia');
	const scratchFolder = joinPath(depot, 'scratchspaces', SESHAT_UUID, 'models');
	const known = knownModels();
	const artifacts = await seshatArtifacts(fileService, depot);
	const artifactOf = (model: IKnownModel) => artifacts.folders.get(artifactName(model));
	const artifactInstalled = (model: IKnownModel) => {
		const folder = artifactOf(model);
		return !!folder && artifacts.installed.has(basename(folder));
	};
	// Where a version of Seshat.jl before its artifacts downloaded a published model: its folder in the Pollis Cabinet;
	// in its scratch space, run outside Pollis, a model of one file in the scratch space itself
	const earlierFolders = (model: IKnownModel) => [
		...(cabinetModels ? [joinPath(cabinetModels, artifactName(model))] : []),
		model.files ? joinPath(scratchFolder, artifactName(model)) : scratchFolder,
	];
	// Where a published model is in a folder: its file in it, or, for a model of several files, the folder itself
	const locationIn = (model: IKnownModel, folder: URI) => model.files ? folder : joinPath(folder, model.file);
	// Whether a model is on this computer: its file, or, for a model of several files, every one of them
	const present = async (file: URI, model: IKnownModel | undefined) => model?.files ? (await Promise.all(model.files.map(name => fileService.exists(joinPath(file, name))))).every(exists => exists) : fileService.exists(file);
	// The folder of each published model: its artifact when installed; else an earlier copy, which Seshat.jl installs as the
	// artifact the first time it runs the model; else its artifact, or, with no version of Seshat.jl with artifacts, where
	// an earlier version downloads it
	const folderOf = new Map<IKnownModel, URI>();
	const earlierCopies: URI[] = [];
	for (const model of known.filter(candidate => candidate.seshat)) {
		const artifact = artifactOf(model);
		const earlier: URI[] = [];
		for (const folder of earlierFolders(model)) {
			if (await present(locationIn(model, folder), model)) {
				earlier.push(folder);
			}
		}
		if (artifact && artifactInstalled(model)) {
			folderOf.set(model, artifact);
			// The copy itself: the folder named after the model, or the file in the scratch space
			earlierCopies.push(...earlier.map(folder => isEqual(folder, scratchFolder) ? locationIn(model, folder) : folder));
		} else {
			folderOf.set(model, earlier[0] ?? artifact ?? earlierFolders(model)[0]);
		}
	}
	const seshatFolder = (model: IKnownModel) => folderOf.get(model) ?? earlierFolders(model)[0];
	const locationOf = (model: IKnownModel) => locationIn(model, seshatFolder(model));
	// A published model whose artifact is installed, when `file` is an earlier copy of it
	const earlierCopyOf = (file: URI) => known.find(model => model.seshat && artifactInstalled(model) && !isEqual(file, locationOf(model)) && earlierFolders(model).some(folder => isEqual(file, locationIn(model, folder))));
	// A model Pollis knows by the name of its file; one of Seshat.jl's only in its folder, or one of its earlier folders;
	// one of several files only as their folder
	const knownAt = (file: URI | undefined) => file ? known.find(model => {
		const folders = model.seshat ? [seshatFolder(model), ...earlierFolders(model)] : [];
		return model.files ? folders.some(folder => isEqual(file, folder)) : model.file === basename(file) && (!model.seshat || folders.some(folder => isEqual(dirname(file), folder)));
	}) : undefined;
	// A published model Seshat.jl ports, by the checksum of its file, which PollisATR holds before it is installed
	const portedAt = (sha256: string | null) => {
		const ported = PORTED_MODELS.find(model => model.sha256 === sha256);
		// By its name, else by the title the page shows of a model of its kind, as Himanis / HOME-Alcar is Himanis's; never
		// NDLkotenOCR-Lite Layout, a line detection model, whose title is the recognition model's name
		return ported ? known.find(model => model.name === ported.name) ?? known.find(model => model.title === ported.name && model.kind === ported.model_type) : undefined;
	};
	// The models in models/atr of the Pollis Cabinet, or, only when there is no Cabinet, Seshat.jl's scratch space; a model
	// of several files in its folder, as PaddlePaddle's, is listed as its folder, not as the weights file in it; an earlier
	// copy of a published model, as its artifact
	const files = (await modelFiles(fileService, cabinetModels ?? scratchFolder))
		.filter(found => !earlierCopyOf(found.resource) && !known.some(model => model.files && model.seshat && earlierFolders(model).some(folder => isEqual(dirname(found.resource), folder))));
	const records = async () => [...await atrRecords(commandService, 'recognition'), ...await atrRecords(commandService, 'segmentation')];
	let kept = await records();
	const keptFiles = new Set(kept.map(record => textField(record, 'file')).filter(path => path));
	const lacking = files.filter(found => !keptFiles.has(found.resource.fsPath));
	if (lacking.length) {
		let written = false;
		for (const found of lacking) {
			written = await keepModelFile(fileService, commandService, checksumService, found.resource, found.mtime).catch(() => false) || written;
		}
		if (written) {
			kept = await records();
		}
	}
	const models: IAtrModel[] = [];
	const add = async (model: Omit<IAtrModel, 'metadata' | 'vgsl'>, found: { resource: URI; mtime: number } | undefined) => {
		const [metadata, vgsl, heldOut] = found ? await Promise.all([krakenMetadata(fileService, found.resource), fileVgsl(fileService, found), heldOutRates(fileService, found.resource)]) : [undefined, undefined, undefined];
		models.push({ ...model, metadata, vgsl: textField(model.record, 'vgsl') ?? vgsl, heldOut });
	};
	for (const record of kept) {
		const path = textField(record, 'file');
		const ported = path ? undefined : portedAt(record.sha256);
		// A ported model not installed yet: where Seshat.jl installs it; one kept at an earlier copy: its artifact
		const recorded = path ? URI.file(path) : ported ? locationOf(ported) : undefined;
		const earlier = recorded ? earlierCopyOf(recorded) : undefined;
		const file = earlier ? locationOf(earlier) : recorded;
		const found = file ? files.find(candidate => isEqual(candidate.resource, file)) : undefined;
		const model = earlier ?? knownAt(file) ?? ported;
		// A published model PollisATR holds at its earlier copy and at its artifact is one row
		if (file && model && models.some(other => other.known === model && other.file && isEqual(other.file, file))) {
			continue;
		}
		const onComputer = !!found || (!!file && await present(file, model));
		// A file of yours that Pollis does not know, no longer on this computer: not one of the models it can run
		if (path && !model && !onComputer) {
			continue;
		}
		await add({
			id: record.sha256 ?? path ?? textField(record, 'label') ?? String(models.length),
			kind: record.model_type,
			kindGuessed: false,
			file,
			bytes: found?.bytes,
			onComputer,
			record,
			known: model,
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
			// A model of several files may be in its folder with no row of PollisATR yet, as when Seshat.jl downloaded it outside Pollis;
			// so may an ONNX file, which the models of models/atr are not looked for among
			const file = locationOf(model);
			const onComputer = (!!model.files || formatOf(file) === undefined) && await present(file, model);
			// A language model of characters, a file of the folder of its recognition model, as that file
			models.push({ id: `published:${model.file}`, kind: model.kind, kindGuessed: false, file: model.kind === 'languageModel' && model.files ? joinPath(file, model.files[0]) : file, onComputer, known: model });
		}
	}
	// Tesseract: its layout analysis, part of Tesseract itself, with no file; and its recognition models, with those of
	// tessdata_best installed, each an artifact of Seshat.jl (tesseract-lat, tesseract-script-Latin); with no version of
	// Seshat.jl with artifacts, those an earlier version downloaded into its folder tesseract of models/atr, or, without a
	// Cabinet, of its scratch space
	const tesseractArtifacts = [...artifacts.folders].filter(([name]) => name.startsWith('tesseract-'));
	const tesseractName = (artifact: string) => artifact.slice('tesseract-'.length).replace(/-/g, '/');
	const earlierTesseract = [...(cabinetModels ? [joinPath(cabinetModels, 'tesseract')] : []), joinPath(scratchFolder, 'tesseract')];
	for (const model of known.filter(candidate => candidate.engine === 'tesseract')) {
		if (model.kind === 'segmentation') {
			models.push({ id: 'tesseract-layout-analysis', kind: model.kind, kindGuessed: false, onComputer: true, known: model });
			continue;
		}
		if (tesseractArtifacts.length) {
			const installed = tesseractArtifacts.filter(([, folder]) => artifacts.installed.has(basename(folder))).map(([name]) => tesseractName(name));
			const downloaded = installed.filter(name => !NOT_READING_TESSERACT.has(name)).sort();
			models.push({ id: 'tesseract', kind: model.kind, kindGuessed: false, file: joinPath(depot, 'artifacts'), onComputer: downloaded.length > 0, known: model, downloaded });
			// The files of tessdata_best an earlier version downloaded, whose artifacts are installed
			for (const folder of earlierTesseract) {
				for (const name of await tesseractFiles(fileService, folder, true)) {
					if (installed.includes(name)) {
						earlierCopies.push(joinPath(folder, `${name}.traineddata`));
					}
				}
			}
		} else {
			const folder = earlierTesseract[0];
			const downloaded = (await tesseractFiles(fileService, folder)).sort();
			models.push({ id: 'tesseract', kind: model.kind, kindGuessed: false, file: folder, onComputer: downloaded.length > 0, known: model, downloaded });
		}
	}
	// A language model of characters shares the folder of its recognition model, and so its earlier copies: each once
	return { models, earlierCopies: [...new Map(earlierCopies.map(copy => [copy.toString(), copy])).values()] };
}

/** The files of tessdata_best that are not recognition models: osd, to detect the orientation and script of a page, and equ. */
const NOT_READING_TESSERACT = new Set(['osd', 'equ']);

/**
 * The recognition models of tessdata_best in `folder`, by their names: `lat` for lat.traineddata, `script/Latin` for
 * script/Latin.traineddata; not osd nor equ (NOT_READING_TESSERACT), unless `all`.
 */
async function tesseractFiles(fileService: IFileService, folder: URI, all = false): Promise<string[]> {
	const names: string[] = [];
	const read = async (at: URI, prefix: string) => {
		try {
			for (const child of (await fileService.resolve(at)).children ?? []) {
				const name = prefix + child.name.slice(0, -'.traineddata'.length);
				if (child.isDirectory && !prefix && child.name === 'script') {
					await read(child.resource, 'script/');
				} else if (!child.isDirectory && child.name.endsWith('.traineddata') && (all || !NOT_READING_TESSERACT.has(name))) {
					names.push(name);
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
		any: localize('atrModels.any', "Any"),
		recognitionOnly: localize('atrModels.recognitionOnly', "A recognition model only: it reads the lines a segmentation model finds"),
		segmentationOnly: localize('atrModels.segmentationOnly', "A line detection model only: it finds the lines a recognition model reads"),
		segmentationTask: localize('atrModels.lineDetectionTask', "Line Detection"),
		layoutTask: localize('atrModels.layoutTask', "Layout Analysis"),
		layoutOnly: localize('atrModels.layoutOnly', "A layout analysis model: it finds the regions of a page, their kinds and the order to read them in, not its lines; a line detection model finds the lines"),
		regionsHint: localize('atrModels.regionsHint', "A layout analysis model finds regions, not lines: each a quadrilateral with its kind, among 25 (text, titles, tables, images, formulas...), and its place in the reading order"),
		layoutNoLexicon: localize('atrModels.layoutNoLexicon', "A layout analysis model reads no text, so it has no lexicon"),
		baselines: localize('atrModels.baselines', "Baselines"),
		baselinesHint: localize('atrModels.baselinesHint', "Each line found as its baseline, the line its letters stand on, with the outline around it"),
		tesseractBaselinesHint: localize('atrModels.tesseractBaselinesHint', "Each line found as its baseline, the line its letters stand on, with the upright box around it"),
		toplines: localize('atrModels.toplines', "Toplines"),
		toplinesHint: localize('atrModels.toplinesHint', "Each line found as its topline, the line its letters hang from, as Hebrew letters hang from the line ruled for them, with the outline below it"),
		boxes: localize('atrModels.boxes', "Boxes"),
		boxesHint: localize('atrModels.boxesHint', "Each line found as a box around it, upright, with no baseline"),
		turnedBoxesHint: localize('atrModels.turnedBoxesHint', "Each line found as a box of four corners around it, turned with the line, with no baseline"),
		linesUnknown: localize('atrModels.linesUnknown', "As its file says: a model Kraken runs gives the baselines of the lines"),
		readsLines: localize('atrModels.readsLines', "A recognition model reads the lines another model finds"),
		recognitionTask: localize('atrModels.recognitionTask', "Recognition"),
		kraken: localize('atrModels.krakenVersion', "Kraken {0}", KRAKEN_NEWEST.version),
		tesseract: localize('atrModels.tesseractVersion', "Tesseract {0}", TESSERACT_NEWEST.version),
		krakenEngine: localize('atrModels.krakenEngine', "Run by Kraken, the engine of automatic text recognition in Python (Kiessling, 2019): {0}, of {1}, its newest version. Seshat.jl ports Kraken 7.2, which Step 2.1 of the Compare Text Recognition Systems panel runs", KRAKEN_NEWEST.version, KRAKEN_NEWEST.date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })),
		tesseractEngine: localize('atrModels.tesseractEngine', "Tesseract, the engine of optical character recognition in C++ (Smith, 2007): {0}, of {1}, its newest version. Pollis runs Tesseract {2}, through Tesseract_jll", TESSERACT_NEWEST.version, TESSERACT_NEWEST.date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), TESSERACT_RUN.version),
		ndlocrEngine: localize('atrModels.ndlocrEngine', "No engine: NDLOCR-Lite, the National Diet Library's own application in Python, runs its ONNX files with ONNX Runtime. Seshat.jl reads the same ONNX files and computes their networks in Julia, its results checked against ONNX Runtime's"),
		ndlkotenEngine: localize('atrModels.ndlkotenEngine', "No engine: NDLkotenOCR-Lite, the National Diet Library's own application in Python for classical books, runs its ONNX files with ONNX Runtime and puts the lines in reading order. Seshat.jl reads the same ONNX files and computes their networks and the reading order in Julia, its lines and texts checked against NDLkotenOCR-Lite's"),
		ndlkotenocrEngine: localize('atrModels.ndlkotenocrEngine', "No engine: NDLkotenOCR, the National Diet Library's own application in Python for classical books, runs it with Hugging Face's Transformers library. Seshat.jl reads its PyTorch file and computes its network and its beam search in Julia, its texts checked against those of Transformers 5.8.1"),
		spanish: localize('atrModels.spanish', "Spanish"),
		spanishHint: localize('atrModels.spanishHint', "Spanish, as its sources say: they do not say which languages of Spain it includes, as Castilian, Catalan, Galician or Basque"),
		tokensHint: localize('atrModels.tokensHint', "It writes pieces of words, not characters"),
		transformersEngine: localize('atrModels.transformersEngine', "No engine: its README runs it in Python with Hugging Face's Transformers library. Seshat.jl reads its safetensors file and computes its network and its beam search in Julia, its texts checked against those of Transformers 5.8.1"),
		polyscriptorEngine: localize('atrModels.polyscriptorEngine', "No engine: its model card runs it with polyscriptor, Achim Rabus's application in Python, by his own PyTorch code. Seshat.jl reads its folder without Python and computes its network in Julia as PyLaia's, its readings checked against his network's, run in PyTorch with his weights"),
		paddleocrEngine: localize('atrModels.paddleocrEngine', "Run by PaddleOCR, PaddlePaddle's program of optical character recognition in Python, which computes the models with PaddlePaddle. Seshat.jl reads the safetensors files of the models and computes their networks, the boxes of the lines and the cutting of each line in Julia, its boxes and texts checked against PaddleOCR 3.8.0's, and the regions of PP-DocLayoutV4 against those of PaddleOCR 3.8.0 and PaddleX 3.8.0, and the texts of PaddleOCR-VL-1.8 against those of Transformers 5.8.1"),
		pylaiaEngine: localize('atrModels.pylaiaEngine', "Run by PyLaia, Teklia's library of handwritten text recognition in Python, built on PyTorch (Tarride et al., 2024). Seshat.jl reads its folders without Python and computes their networks in Julia, its readings checked against PyLaia 1.1.2's"),
		seshatEngine: localize('atrModels.seshatEngine', "A model fine-tuned by Seshat.jl, which runs it in Julia"),
		noLexicon: localize('atrModels.noLexicon', "A line detection model reads no text, so it has no lexicon"),
		languageModelTask: localize('atrModels.languageModelTask', "Character Language Model"),
		languageModelOnly: localize('atrModels.languageModelOnly', "A language model of characters: the probability of each character after those before it, estimated from text, which the reading of the recognition model it goes with adds to the network's"),
		languageModelNoLines: localize('atrModels.languageModelNoLines', "A language model of characters finds no lines: it adds to the reading of a recognition model"),
		languageModelNoLexicon: localize('atrModels.languageModelNoLexicon', "A language model of characters holds no list of words, so no word is outside it, but the spellings of its text are favoured"),
		languageModelNoMethod: localize('atrModels.languageModelNoMethod', "Its file, in the ARPA format, gives the probabilities, not how they were estimated, and its model card does not say"),
		languageModelEngine: localize('atrModels.languageModelEngine', "Read by PyLaia's decoder, torchaudio's, with the outputs of the recognition model it goes with. Seshat.jl reads the ARPA file in Julia, with CharacterLanguageModel"),
		languageModelPorted: localize('atrModels.languageModelPorted', "Seshat.jl reads its ARPA file in Julia and adds it to a reading of the recognition model it goes with: apply_language_model, or recognise with language_model"),
		languageModelWeights: (count: string) => localize('atrModels.languageModelWeights', "{0} n-grams of characters, each with its probability, as its file counts them", count),
		notLanguageModel: localize('atrModels.notLanguageModel', "Only a language model of characters goes with a recognition model"),
		kindGuessed: localize('atrModels.kindGuessed', "Read from the name of the file: PollisATR records the kind once the Transcribe a Document panel loads the model"),
		yes: localize('atrModels.yes', "Yes"),
		portedHint: localize('atrModels.portedYes', "Seshat.jl runs it in Julia, its results checked against Kraken's; Steps 3.1 and 4.1 of the Transcribe a Document panel offer it"),
		layoutPortedHint: localize('atrModels.layoutPorted', "Seshat.jl runs it in Julia, its regions checked against those of PaddleOCR and PaddleX; Step 2, the Layout Phase of the Transcribe a Document panel, offers it"),
		notPortedHint: localize('atrModels.portedNo', "Seshat.jl does not run it as a checked port; a model Kraken runs can still be read in Julia through Load, in Steps 3.1 and 4.1 of the Transcribe a Document panel"),
		no: localize('atrModels.no', "No"),
		tesseractLexicon: localize('atrModels.tesseractLexicon', "Each model holds a list of the words of its language, which its reading prefers; Tesseract takes words of your own as well"),
		range: (low: string, high: string) => localize('atrModels.range', "{0} to {1}", low, high),
		rangeHint: localize('atrModels.rangeHint', "The fewest and the most among its models, one for each language and script"),
		languageCount: (count: number) => localize('atrModels.languageCount', "{0} languages", count),
		scriptCount: (count: number) => localize('atrModels.scriptCount', "{0} scripts", count),
		lexiconCount: (count: number) => localize('atrModels.lexiconCount', "{0} lexicons", count),
		listHint: localize('atrModels.listHint', "Open the page of Tesseract's documentation that lists them; Search finds Tesseract by any of them"),
		listedHint: (list: string) => localize('atrModels.listedHint', "{0}. Open its record, whose table of training data gives each language with its script; Search finds the model by any of them", list),
		krakenLexicon: localize('atrModels.krakenLexicon', "Kraken reads each line character by character, with no list of words"),
		python: localize('atrModels.python', "Python"),
		cpp: localize('atrModels.cpp', "C++"),
		julia: localize('atrModels.julia', "Julia"),
		pytorch: localize('atrModels.pytorch', "PyTorch"),
		paddlepaddle: localize('atrModels.paddlepaddle', "PaddlePaddle"),
		seshatFramework: localize('atrModels.seshatFramework', "Seshat.jl"),
		ownFramework: localize('atrModels.ownFramework', "Own"),
		krakenMade: localize('atrModels.krakenMade', "Trained by Kraken, in Python, with PyTorch"),
		tesseractMade: localize('atrModels.tesseractMade', "Trained by Tesseract's own training, lstmtraining, in C++, with no outside framework"),
		seshatMade: localize('atrModels.seshatMade', "Fine-tuned by fine_tune of Seshat.jl, in Julia: Seshat's own layers, computed with NNlib.jl"),
		methods: {
			ctc: { text: localize('atrModels.ctc', "Connectionist Temporal Classification"), hint: localize('atrModels.ctcHint', "Connectionist Temporal Classification (CTC) (Graves et al., 2006): the network gives, for each slice of the line, how likely each character is, or none, and the text is read from all the slices at once, repeats and gaps removed") },
			trocr: { text: 'TrOCR', hint: localize('atrModels.trocrHint', "TrOCR (Li et al., 2023): it writes the line a token at a time, each a piece of a word, after those before it, and keeps the three likeliest texts as it goes (a beam search)") },
			parseq: { text: 'PARSeq', hint: localize('atrModels.parseqHint', "Permuted autoregressive sequence model (Bautista and Atienza, 2022): it writes the line a character at a time, each after those before it, then reads it again with all the other characters in view and corrects it") },
			vlm: { text: localize('atrModels.vlm', "Vision-Language Model"), hint: localize('atrModels.vlmHint', "A vision-language model (Cui et al., 2026): a vision encoder turns the image into tokens, which a language model reads with a prompt that says what to read, text, a table or a formula, and answers a token at a time, each the most probable after those before it") },
			blla: { text: localize('atrModels.blla', "Baseline Layout Analysis"), hint: localize('atrModels.bllaHint', "Baseline Layout Analysis (BLLA) (Kiessling, 2020): the network labels each point of the page as on a baseline or not, and the baselines are traced from those points, then grouped into regions") },
			tabStops: { text: localize('atrModels.tabStops', "Tab-Stop Detection"), hint: localize('atrModels.tabStopsHint', "Tesseract's layout analysis (Smith, 2009): rules find the tab-stops a printed page was set with, and from them its columns, blocks and lines") },
			db: { text: localize('atrModels.db', "Differentiable Binarization"), hint: localize('atrModels.dbHint', "Differentiable Binarization (Liao et al., 2020): the network gives a map of how likely each point of the page is to be text, and learns in training the threshold that cuts it into text and not text; each patch of text becomes a line") },
			rtmdet: { text: 'RTMDet', hint: localize('atrModels.rtmdetHint', "RTMDet (Lyu et al., 2022), a detector of objects in images, here of lines: at each point of the page, at three scales, it gives a box and how likely the box is to hold a line, and the overlapping boxes are reduced to one") },
			rtdetr: { text: 'RT-DETR', hint: localize('atrModels.rtdetrHint', "RT-DETR (Zhao et al., 2024), a detection transformer: a fixed number of queries each look at the page and give a region and its kind, with no overlapping boxes to remove afterwards") },
			kneserNey: { text: localize('atrModels.kneserNey', "Modified Kneser-Ney"), hint: localize('atrModels.kneserNeyHint', "Interpolated modified Kneser-Ney smoothing, as KenLM's lmplz estimates it: the counts of each n-gram discounted, the rest of the probability given to the n-gram one character shorter, whose probability comes from the number of different characters it follows") },
		} satisfies Record<AtrMethod, { text: string; hint: string }>,
		fineTuneHint: (base: string) => localize('atrModels.fineTuneHint', "Fine-tuned from {0} by fine_tune of Seshat.jl, with this label", base),
		notFineTuned: localize('atrModels.notFineTuned', "Not a model fine-tuned by Seshat.jl"),
		fineTunedFrom: (base: string) => localize('atrModels.fineTunedFrom', "from {0}", base),
		seshatName: localize('atrModels.seshatName', "In Seshat.jl"),
		cardModel: localize('atrModels.cardModel', "The Model"),
		cardScripts: localize('atrModels.cardScripts', "Scripts"),
		cardLanguages: localize('atrModels.cardLanguages', "Target Languages"),
		cardCorpora: localize('atrModels.cardCorpora', "Training Corpora"),
		heldOut: (base: string, tuned: string) => localize('atrModels.heldOutRates', "{0} \u2192 {1}", base, tuned),
		heldOutHint: (lines: number, base: string, baseCer: string, baseWer: string, tunedCer: string, tunedWer: string) => localize('atrModels.heldOutHint', "On {0} lines held out from training: {1} reads them with a character error rate of {2} (word error rate {3}), the fine-tuned model with {4} ({5})", lines, base, baseCer, baseWer, tunedCer, tunedWer),
		noHeldOut: localize('atrModels.noHeldOut', "No error rates on lines held out: a model not fine-tuned here, or one whose test of Step 5 of the Fine-Tune a Recognition Model panel was not run before it was saved"),
		heldOutLine: localize('atrModels.heldOutLine', "Held-Out CER"),
		tesseractFirstUsed: localize('atrModels.tesseractFirstUsed', "Seshat.jl downloads a model of tessdata_best the first time the Transcribe a Document panel reads with it"),
		tesseractModels: localize('atrModels.tesseractModels', "Models on this computer"),
		trained: localize('atrModels.trained', "Trained"),
		families: localize('atrModels.familiesLabel', "Script Families"),
		print: localize('atrModels.print', "Print"),
		notRecorded: localize('atrModels.notRecorded', "Not Recorded"),
		yourOwnFile: localize('atrModels.yourOwnFile', "Your Own File"),
		whenFirstUsed: localize('atrModels.whenFirstUsed', "Downloaded When First Used"),
		whenFirstUsedHint: localize('atrModels.whenFirstUsedHint', "Seshat.jl downloads the model the first time the Transcribe a Document panel runs it"),
		notFound: localize('atrModels.notFound', "File Not Found"),
		notFoundHint: localize('atrModels.notFoundHint', "PollisATR keeps the model, but its file is no longer where it was loaded from"),
		paperHint: localize('atrModels.paperHint', "Open the work that documents the model"),
		trainingPaperHint: localize('atrModels.trainingPaperHint', "Open the work that documents the lines the model was fine-tuned on"),
		documentationHint: localize('atrModels.documentationHint', "Open its page on GitHub, which documents the model"),
		modelCardHint: localize('atrModels.modelCardHint', "Open its model card on Hugging Face, which documents the model"),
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

/** What the pointer on a model's held-out error rates says, and its line in the details. */
function heldOutHint(heldOut: IHeldOutRates, text: ReturnType<typeof rowTexts>): string {
	const rate = (value: number | undefined) => value === undefined ? text.none : percent(value);
	return text.heldOutHint(heldOut.lines, heldOut.base.name, percent(heldOut.base.cer), rate(heldOut.base.wer), percent(heldOut.tuned.cer), rate(heldOut.tuned.wer));
}

function percent(value: number): string {
	return `${(value * 100).toFixed(2)}%`;
}

/** The size of a file, or of every file in a folder, in bytes; 0 for one that is not there. */
async function sizeOf(fileService: IFileService, resource: URI): Promise<number> {
	try {
		const stat = await fileService.resolve(resource, { resolveMetadata: true });
		if (!stat.isDirectory) {
			return stat.size;
		}
		return (await Promise.all((stat.children ?? []).map(child => sizeOf(fileService, child.resource)))).reduce((sum, size) => sum + size, 0);
	} catch {
		return 0;
	}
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
export function paperLine(reference: IReference): ICatalogueDetailLine {
	const venue = referenceVenue(reference);
	const url = reference.doi ? `https://doi.org/${reference.doi}` : reference.url;
	return {
		text: `${citedAuthors(reference)} (${reference.year ?? ''}). ${reference.title}${venue ? `. ${venue}` : ''}.`,
		...(url ? { url, urlText: reference.doi || url } : {}),
	};
}

/**
 * A model as a row of the catalogue: its name, linked to the work that documents it, its engine, whether Seshat.jl ports
 * it, its task, architecture and method, its fine-tune, lexicon, year, programming language, framework, format, weights and size;
 * its training corpus, material, languages, period and character set; its accuracies on characters and words; and its
 * source. Its file, whether it is on this computer, VGSL, how it reads, its training and papers in its details.
 */
function atrRow(model: IAtrModel, papers: ReadonlyMap<string, IReference>, text: ReturnType<typeof rowTexts>): ICatalogueRow {
	const { record, known, metadata } = model;
	const name = known?.title ?? known?.name ?? textField(record, 'name') ?? metadata?.summary ?? textField(record, 'label') ?? (model.file ? basename(model.file) : model.id);
	const recorded = textField(record, 'languages')?.split(/\s*,\s*/).filter(language => language);
	const languages = [...new Set(known?.languages.length ? known.languages : recorded ?? (metadata?.language ?? []).map(code => LANGUAGES[code] ?? code))];
	const words = [name, textField(record, 'label'), model.file ? basename(model.file) : undefined, textField(record, 'training_data'), model.heldOut?.base.name, textField(record, 'base_model')].filter(word => word).join(' ');
	const material = known?.material ?? (/print|imprim|incunab|druck/i.test(words) ? [text.print] : undefined);
	// The corpus of a model Pollis knows is what Pollis knows, Not Recorded when it was published as no corpus, whatever an
	// earlier version of the page recorded for it in PollisATR
	const trainedOn = known ? known.trainedOn : textField(record, 'training_data');
	// Where it is published: the page Pollis knows, else the one its download recorded
	const sourceUrl = known?.url ?? textField(record, 'source');
	const source = known?.source ?? (sourceUrl && /zenodo\.org/.test(sourceUrl) ? 'Zenodo' : undefined);
	const accuracy = numberField(record, 'best_accuracy') ?? metadata?.accuracy ?? known?.accuracy;
	const wordAccuracy = numberField(record, 'best_word_accuracy') ?? known?.wordAccuracy;
	// The pointer on the accuracies, for those its publication gives
	const accuracyHint = numberField(record, 'best_accuracy') === undefined && metadata?.accuracy === undefined && known?.accuracyHint ? { hint: known.accuracyHint } : {};
	const characters = numberField(record, 'labels') ?? (metadata?.graphemes?.length || undefined) ?? known?.characters;
	const weights = numberField(record, 'weights') ?? known?.weights;
	const bytes = model.bytes ?? known?.bytes;
	const family = known?.architecture ?? (model.vgsl ? familyOf(model.vgsl) : undefined);
	const format = known?.format ?? formatOf(model.file);
	// Every model Kraken runs reads without a lexicon; the models Pollis knows say whether they hold one
	const lexicon = known?.lexicon ?? false;
	const script = known?.script ?? textField(record, 'script') ?? (metadata?.script?.length ? metadata.script.map(code => SCRIPTS[code] ?? code).join(', ') : undefined);
	const tesseract = known?.engine === 'tesseract';
	const ndlocr = known?.engine === 'ndlocr';
	const ndlkoten = known?.engine === 'ndlkoten';
	const ndlkotenocr = known?.engine === 'ndlkotenocr';
	const paddleocr = known?.engine === 'paddleocr';
	const transformers = known?.engine === 'transformers';
	const pylaia = known?.engine === 'pylaia';
	const polyscriptor = known?.engine === 'polyscriptor';
	const characterModel = model.kind === 'languageModel';
	// Spanish, for a model of documents of before modern times, as every model but Tesseract's is: its sources do not say which
	// languages of Spain; Tesseract names its own, modern Spanish and the Castilian of old prints
	const spanish = !tesseract && (languages.includes(text.spanish) || languages.includes('Spanish'));
	const languagesHint = [known?.languagesHint, spanish ? text.spanishHint : undefined].filter(hint => hint).join('. ');
	// A model fine-tuned by Seshat.jl: its label is that of the model it was fine-tuned from, `:` and the label given to
	// fine_tune, as `catmus-medieval-1.6.2:my_fine_tune_01`
	const baseModel = textField(record, 'base_model');
	const label = textField(record, 'label');
	const fineTune = baseModel ? (label?.startsWith(`${baseModel}:`) ? label.slice(baseModel.length) : label) : undefined;
	// A model fine-tuned here: by the model PollisATR names as its base, or by its error rates on the lines held out; the
	// name of the model it comes from, as Pollis knows it, else as the file of rates or PollisATR names it
	const heldOut = model.heldOut;
	const fineTuned = !!baseModel || !!heldOut;
	const baseName = (baseModel ? PORTED_MODELS.find(ported => ported.label === baseModel)?.name : undefined) ?? heldOut?.base.name ?? baseModel;
	// The software that trained it: Tesseract's own, NDL's for NDLOCR-Lite and NDLkotenOCR-Lite, Seshat.jl for a fine-tune of its, else Kraken,
	// which wrote its file; Tesseract's layout analysis, never trained, is written in C++ with no framework
	const untrained = known?.untrained ? { text: text.none, hint: known.untrained } : undefined;
	const rules = known?.ruleHints;
	// A language model of characters: Seshat.jl's, estimated in Julia; another's, by software its model card does not name
	const made = untrained ? { language: text.cpp, framework: text.none, hint: untrained.hint }
		: characterModel ? (known?.estimated ? { language: text.julia, framework: text.seshatFramework, hint: known.trained ?? '' } : { language: text.none, framework: text.none, hint: known?.trained ?? '' })
		: tesseract ? { language: text.cpp, framework: text.ownFramework, hint: text.tesseractMade }
		: ndlocr || ndlkoten || ndlkotenocr || transformers || pylaia || polyscriptor ? { language: text.python, framework: text.pytorch, hint: known?.trained ?? '' }
		: paddleocr ? { language: text.python, framework: text.paddlepaddle, hint: known?.trained ?? '' }
			: fineTuned ? { language: text.julia, framework: text.seshatFramework, hint: text.seshatMade }
				: { language: text.python, framework: text.pytorch, hint: text.krakenMade };
	// The engine it belongs to: Tesseract, PaddleOCR, Seshat.jl for a fine-tune of its, else Kraken; none for the models of the National Diet Library, which only its own applications run
	const engine = tesseract ? { text: text.tesseract, hint: text.tesseractEngine }
		: ndlocr ? { text: text.none, hint: text.ndlocrEngine }
			: ndlkoten ? { text: text.none, hint: text.ndlkotenEngine }
			: ndlkotenocr ? { text: text.none, hint: text.ndlkotenocrEngine }
			: paddleocr ? { text: 'PaddleOCR', hint: text.paddleocrEngine }
			: pylaia ? { text: 'PyLaia', hint: characterModel ? text.languageModelEngine : text.pylaiaEngine }
			: transformers ? { text: text.none, hint: text.transformersEngine }
			: polyscriptor ? { text: text.none, hint: text.polyscriptorEngine }
			: fineTuned ? { text: text.seshatFramework, hint: text.seshatEngine }
				: { text: text.kraken, hint: text.krakenEngine };
	// The work that documents the model: the one Pollis knows, else the first its record cites
	const keys = [...new Set([...(known?.paper ? [known.paper] : []), ...(textField(record, 'references')?.split(/[\s,;]+/).filter(key => key) ?? []), ...(metadata?.references ?? [])])];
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
	add(text.families, known?.families ? `${known.families.join(', ')}. ${known.familiesSource ?? ''}` : undefined);
	add(text.tesseractModels, model.downloaded?.join(', '));

	add(text.baseModel, textField(record, 'base_model') ?? heldOut?.base.name);
	add(text.heldOutLine, heldOut ? heldOutHint(heldOut, text) : undefined);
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
	add(text.licence, textField(record, 'licence') ?? known?.licence);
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
	// Its task, whether it finds the lines or reads them, and its architecture: the family of its network, from its VGSL
	// specification or as Pollis knows it, or Tesseract's rules
	const task = characterModel ? { text: text.languageModelTask, hint: text.languageModelOnly } : known?.layout ? { text: text.layoutTask, hint: text.layoutOnly } : model.kind === 'segmentation' ? { text: text.segmentationTask, hint: model.kindGuessed ? text.kindGuessed : text.segmentationOnly } : { text: text.recognitionTask, hint: model.kindGuessed ? text.kindGuessed : text.recognitionOnly };
	const architecture = family ? { text: family, hint: known?.architectureHint ?? model.vgsl?.replace(/\{[^}]*\}/g, '') } : notRecorded;
	// Its method: as Pollis knows it; for a model fine-tuned by Seshat.jl, that of the model it was fine-tuned from, by its
	// label; else Kraken's, which reads by Connectionist Temporal Classification and finds lines with BLLA; for a language model
	// of characters, Seshat.jl's smoothing, none known for another's
	const method: AtrMethod | undefined = characterModel ? known?.method : known?.method ?? (model.kind === 'recognition'
		? (/ndl/i.test(baseModel ?? '') ? 'parseq' : 'ctc')
		: /ndlkoten/i.test(baseModel ?? '') ? 'rtmdet' : /pp-ocrv6.*det/i.test(baseModel ?? '') ? 'db' : 'blla');
	// What it gives for each line it finds: the models Pollis knows say; any other model of Kraken's gives baselines
	const linesAs = characterModel ? { text: text.none, hint: text.languageModelNoLines } : known?.layout ? { text: text.none, hint: text.regionsHint } : model.kind !== 'segmentation' ? { text: text.none, hint: text.readsLines }
		: known?.linesAs === 'boxes' ? { text: text.boxes, hint: paddleocr ? text.turnedBoxesHint : text.boxesHint }
			: known?.linesAs === 'baselines' ? { text: text.baselines, hint: tesseract ? text.tesseractBaselinesHint : text.baselinesHint }
				: known?.linesAs === 'toplines' ? { text: text.toplines, hint: text.toplinesHint }
				: { text: text.baselines, hint: text.linesUnknown };
	const year = known?.year;
	// Ported: a published model Seshat.jl ports, or one fine-tuned from it, as PollisATR marks it
	const portedModel = (model: IKnownModel) => model.ported === true || PORTED_MODELS.some(ported => ported.name === model.name || (ported.name === model.title && ported.model_type === model.kind));
	// A model fine-tuned from a ported model is ported too, as PollisATR marks one whose base model it records
	const baseKnown = fineTuned && baseName ? knownModels().find(model => model.name === baseName || model.title === baseName) : undefined;
	const ported = record?.ported === true || (!!known && portedModel(known)) || (!!baseKnown && portedModel(baseKnown));

	// Its scripts, for Filter by and the overview, each by itself, as its Scripts cell may give only their number
	const scriptList = rules || untrained ? [] : known?.scripts ?? script?.split(/\s*,\s*/).filter(name => name) ?? [];
	// Its code and card: those of a model Pollis knows; else the code the user gave it, as PollisATR records it, and a card
	// of its row alone. A part of a card its sources say nothing of is a dash
	const knownCard = known ? atrModelCards().get(known.file) : undefined;
	const code = knownCard?.code ?? textField(record, 'code');
	const dash = '–';
	const card: ICatalogueCard = knownCard ? {
		lines: knownCard.seshat ? [{ label: text.seshatName, text: knownCard.seshat }] : [],
		keyPoints: knownCard.keyPoints,
		sections: [
			{ heading: text.cardModel, text: knownCard.model },
			{ heading: text.cardScripts, text: knownCard.scripts ?? (known?.scripts?.join(', ') || known?.script || dash) },
			{ heading: text.cardLanguages, text: knownCard.languages ?? (languages.join(', ') || dash) },
			{ heading: text.cardCorpora, text: knownCard.corpora ?? trainedOn ?? dash },
			...knownCard.more ?? [],
		],
	} : {};
	return {
		id: model.id,
		section: fineTuned ? FINE_TUNED_SECTION : OTHER_SECTION,
		// Its scripts, its script families, and for a model of many lexicons, Yes in Filter by Lexicon
		...(scriptList.length || known?.families || known?.lexiconCount ? { values: { ...(scriptList.length ? { scripts: scriptList } : {}), ...(known?.families ? { families: known.families } : {}),...(known?.lexiconCount ? { lexicon: [text.yes] } : {}) } } : {}),
		search: [words, ...languages, ...known?.scripts ?? [script ?? ''], code ?? ''].join(' ').toLowerCase(),
		cells: {
			name: { text: name, ...(code ? { code } : {}), ...(fineTuned && baseName ? { subText: text.fineTunedFrom(baseKnown?.title ?? baseName) } : {}), ...(paper && paperUrl ? { url: paperUrl, hint: `${fineTuned && !known ? text.trainingPaperHint : text.paperHint}: ${citedAuthors(paper)} (${paper.year})` } : known?.documentation ? { url: known.documentation, hint: known.documentation.startsWith('https://huggingface.co/') ? text.modelCardHint : text.documentationHint } : {}) },
			engine,
			ported: { text: ported ? text.yes : text.no, hint: known?.portedHint ?? (characterModel ? text.languageModelPorted : ported ? known?.layout ? text.layoutPortedHint : text.portedHint : text.notPortedHint) },
			task,
			recognitionModel: known?.recognitionModel ? { text: known.recognitionModel } : { text: text.none, hint: text.notLanguageModel },
			linesAs,
			architecture,
			method: method ? text.methods[method] : { text: text.none, hint: text.languageModelNoMethod },
			fineTune: fineTune && baseModel ? { text: fineTune, hint: text.fineTuneHint(baseModel) } : { text: text.none, hint: text.notFineTuned },
			lexicon: characterModel ? { text: text.none, hint: text.languageModelNoLexicon } : model.kind === 'segmentation' ? { text: text.none, hint: known?.layout ? text.layoutNoLexicon : text.noLexicon }
				: known?.lexiconCount ? { text: text.lexiconCount(known.lexiconCount), sort: known.lexiconCount, ...(known.lexiconsUrl ? { url: known.lexiconsUrl } : {}), hint: known.lexiconHint ?? text.tesseractLexicon }
					: { text: lexicon ? text.yes : text.no, hint: known?.lexiconHint ?? (lexicon ? text.tesseractLexicon : text.krakenLexicon) },
			year: year === undefined ? {} : { text: String(year), sort: year, ...(known?.yearHint ? { hint: known.yearHint } : {}) },
			language: { text: made.language, hint: made.hint },
			framework: { text: made.framework, hint: made.hint },
			format: untrained ?? (format ? { text: format } : {}),
			weights: untrained ?? (weights === undefined ? {} : { text: `${(weights / 1e6).toFixed(1)} M`, sort: weights, hint: characterModel ? text.languageModelWeights(weights.toLocaleString()) : weights.toLocaleString() }),
			size: rules ? { text: text.none, hint: rules.size } : known?.sizeRange ? { text: text.range(megabytes(known.sizeRange[0]), megabytes(known.sizeRange[1])), sort: known.sizeRange[1], hint: text.rangeHint } : bytes === undefined ? {} : { text: megabytes(bytes), sort: bytes },
			trainedOn: untrained ?? (trainedOn ? { text: trainedOn } : { ...notRecorded, ...(known?.trainedOnHint ? { hint: known.trainedOnHint } : {}) }),
			// Each kind of material a value of its own, in Filter by too
			material: rules ? { tags: (material ?? []).map(value => ({ value })), hint: rules.material } : untrained ?? (material ? { tags: material.map(value => ({ value })), ...(known?.materialHint ? { hint: known.materialHint } : {}) } : notRecorded),
			// Its languages and scripts written out, fewer than LISTED_MOST of them; more, as their number, linked to the page that
			// lists them: Tesseract's documentation, or the record of PP-OCRv6, whose list is on the pointer too
			languages: rules ? { text: text.any, hint: rules.languages } : untrained ?? (known?.scripts && languages.length >= LISTED_MOST ? { text: text.languageCount(languages.length), ...(known.languagesUrl ? { url: known.languagesUrl } : {}), hint: tesseract ? text.listHint : [text.listedHint(languages.join(', ')), spanish ? text.spanishHint : undefined].filter(hint => hint).join('. ') } : languages.length ? { text: languages.join(', '), ...(languagesHint ? { hint: languagesHint } : {}) } : notRecorded),
			scripts: rules ? { text: text.any, hint: rules.scripts } : untrained ?? (known?.scripts && known.scripts.length >= LISTED_MOST ? { text: text.scriptCount(known.scripts.length), ...(known.scriptsUrl ? { url: known.scriptsUrl } : {}), hint: known.scriptsHint ?? (tesseract ? text.listHint : text.listedHint(known.scripts.join(', '))) }
				: known?.scripts?.length ? { text: known.scripts.join(', '), ...(known.scriptsUrl ? { url: known.scriptsUrl } : {}), ...(known.scriptsHint ? { hint: known.scriptsHint } : {}) } : script ? { text: script } : notRecorded),
			period: rules ? { text: text.none, hint: rules.period } : untrained ?? (known?.period ? { text: known.period } : notRecorded),
			characters: rules ? { text: text.none, hint: rules.characters } : untrained ? untrained : transformers ? { text: text.none, hint: text.tokensHint } : known?.characterRange ? { text: known.characterText ?? text.range(known.characterRange[0].toLocaleString(), known.characterRange[1].toLocaleString()), sort: known.characterRange[1], hint: known.characterHint ?? text.rangeHint } : characters === undefined ? {} : { number: characters, ...(known?.characterHint ? { hint: known.characterHint } : {}) },
			// Its error rates, one minus the shares read right that its file or its source records
			accuracy: untrained ?? (accuracy === undefined ? {} : { text: percent(1 - accuracy), sort: 1 - accuracy, ...accuracyHint }),
			wordAccuracy: untrained ?? (wordAccuracy === undefined ? {} : { text: percent(1 - wordAccuracy), sort: 1 - wordAccuracy, ...accuracyHint }),
			heldOut: heldOut ? { text: text.heldOut(percent(heldOut.base.cer), percent(heldOut.tuned.cer)), sort: heldOut.tuned.cer, hint: heldOutHint(heldOut, text) } : { text: text.none, hint: text.noHeldOut },
			source: { text: source ?? text.yourOwnFile },
		},
		...(details.length ? { details } : {}),
		card,
	};
}

/** The fewest languages or scripts a cell gives as their number, linked to the page that lists them, rather than written out. */
const LISTED_MOST = 20;

/** The sections of the table: the models fine-tuned here first, then the others. */
const FINE_TUNED_SECTION = 'fineTuned';
const OTHER_SECTION = 'others';

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Text Recognition Models by Script Type, or shows it again when it is open. */
async function openAtrModelsPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const checksumService = accessor.get(IChecksumService);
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
	const title = localize('atrModels.title', "Text Recognition Models by Script Type");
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
	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return webviewInput.webview.postMessage(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'atrModels', title, ATRMODELS_METADATA.atrModels, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	/**
	 * Asks, once while the page is open, and never again once the user keeps them, whether to move to the Trash the earlier
	 * copies of Seshat.jl's published models, which their artifacts make unneeded; nothing is removed without the answer.
	 */
	let offered = false;
	const offerRemoval = (copies: readonly URI[]) => {
		if (offered || !copies.length || storageService.getBoolean(KEEP_EARLIER_COPIES_KEY, StorageScope.APPLICATION, false)) {
			return;
		}
		offered = true;
		(async () => {
			const bytes = (await Promise.all(copies.map(copy => sizeOf(fileService, copy)))).reduce((sum, size) => sum + size, 0);
			const places = [...new Set(copies.map(copy => dirname(copy).path.includes('/scratchspaces/') ? localize('atrModels.scratchSpace', "Seshat.jl's scratch space") : localize('atrModels.cabinetModels', "models/atr of the Pollis Cabinet")))];
			notificationService.prompt(Severity.Info,
				localize('atrModels.earlierCopies', "Seshat.jl installs its published models as Julia artifacts, in {0}. {1} earlier copies of them, {2} in all, are in {3}, where Seshat.jl no longer reads them. Move the earlier copies to the Trash?", joinPath(userHome, '.julia', 'artifacts').fsPath, copies.length, megabytes(bytes), places.join(localize('atrModels.and', " and "))),
				[{
					label: localize('atrModels.moveToTrash', "Move to Trash"),
					run: async () => {
						for (const copy of copies) {
							await fileService.del(copy, { recursive: true, useTrash: true }).catch(error => notificationService.error(toErrorMessage(error)));
						}
						await sendState();
					},
				}, {
					label: localize('atrModels.keepCopies', "Keep Them"),
					run: () => storageService.store(KEEP_EARLIER_COPIES_KEY, true, StorageScope.APPLICATION, StorageTarget.MACHINE),
				}]);
		})().catch(error => notificationService.error(toErrorMessage(error)));
	};
	const sendState = async () => {
		const cabinetModels = await atrModelsFolder(contextService, fileService, configurationService, false);
		const [read, { references }] = await Promise.all([readModels(fileService, commandService, checksumService, userHome, cabinetModels), library.pollis()]);
		models = read.models;
		offerRemoval(read.earlierCopies);
		const keys = new Set(models.flatMap(model => [...(model.known?.paper ? [model.known.paper] : []), ...(textField(model.record, 'references')?.split(/[\s,;]+/) ?? []), ...(model.metadata?.references ?? [])]));
		const papers = new Map(references.filter(reference => keys.has(reference.key)).map(reference => [reference.key, reference] as const));
		const text = rowTexts();
		const rows = models.map(model => atrRow(model, papers, text));
		send({
			command: 'state',
			rows,
			// Your fine-tuned models first, under their own heading, then the published models and the files loaded
			sections: rows.some(row => row.section === FINE_TUNED_SECTION) ? [
				{ id: FINE_TUNED_SECTION, label: localize('atrModels.fineTunedSection', "Your Fine-Tuned Models"), hint: localize('atrModels.fineTunedSectionHint', "The models fine-tuned on this computer by Seshat.jl, from the Fine-Tune panels or fine_tune, each with the model it comes from under its name and its error rates on the lines held out from training, before and after. Close or open them here") },
				{ id: OTHER_SECTION, label: localize('atrModels.otherSection', "Other Models"), hint: localize('atrModels.otherSectionHint', "The models published by others, as Seshat.jl installs them, Zenodo Repository downloads them or a file of yours holds them. Close or open them here") },
			] : [],
			// The scripts of the models that read or find text, not of the language models of characters, which go with a recognition model
			overview: scriptsOverviewRows(rows.filter((_row, index) => models[index].kind !== 'languageModel'), text.yes),
			summary: localize('atrModels.summaryTasks', "{0} recognition, {1} line detection, {2} layout analysis, {3} character language models", models.filter(model => model.kind === 'recognition').length, models.filter(model => model.kind === 'segmentation' && !model.known?.layout).length, models.filter(model => model.known?.layout).length, models.filter(model => model.kind === 'languageModel').length),
			countHint: joinPath(userHome, '.pollis', 'atr', 'PollisATR.duckdb').fsPath,
		});
	};
	// Read again when the page has the focus again, as the Transcribe a Document panel may have loaded a model meanwhile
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
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(rows: number): ICataloguePage {
	const intro = namesLabelHtml(localize('atrModels.introTasks', "The line detection, recognition and layout analysis models Pollis can run, and the language models of characters a recognition model can read with. A model's name opens the work that documents it; for a model you fine-tuned, the work that documents the lines it was fine-tuned on."));
	const more = localize('atrModels.findMore', "Find More on Zenodo");
	const moreHint = localize('atrModels.findMoreHint', "Open Zenodo Repository on the community ocr_models, of models that Kraken runs, whose files the Transcribe a Document panel reads");
	return {
		title: localize('atrModels.title', "Text Recognition Models by Script Type"),
		omitPoweredBy: !ATRMODELS_METADATA.atrModels.packages.length,
		introHtml: `${intro} <button class="link findMore" data-url="${ZENODO_LINK}" title="${htmlEsc(moreHint)}">${htmlEsc(more)}</button>`,
		extraCss: `${compareCss}
		.container { max-width: none; }
		.catalogue thead th, .catalogue thead th.number, .catalogue tr.catalogueRow td, .catalogue tr.catalogueRow td.number { text-align: center; }
		/*
		 * Brighter lines between the rows, under the headings and under the heading of each group of columns, and more space
		 * before Learn More; more specific than the Catalogue's rules, which come after these
		 */
		div.catalogue { --rowLine: color-mix(in srgb, var(--vscode-foreground) 35%, transparent); margin-bottom: 32px; }
		.catalogue table.stickyHead td { border-bottom-color: var(--rowLine); }
		.catalogue table.stickyHead th { box-shadow: inset 0 -1px var(--rowLine); }
		.catalogue table.stickyHead th.groupHeading { box-shadow: none; }
		.catalogue table.stickyHead th.groupHeading span { border-bottom-color: var(--rowLine); }
		button.findMore { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; }
		button.findMore:hover { text-decoration: underline; }`,
		rows,
		sortColumn: 'name',
		overview: scriptsOverview(),
		tableHeading: localize('atrModels.tableHeading', "List of Models"),
		cardRowHeading: localize('atrModels.cardRowHeading', "In the List of Models"),
		filters: [{ id: 'families', label: localize('atrModels.familiesFilter', "Script Families"), hint: localize('atrModels.familiesFilterHint', "The script families of the lines it was trained on, as its sources name them") }],
		groups: [
			{ id: 'model', label: localize('atrModels.modelGroup', "Model"), hint: localize('atrModels.modelGroupHint', "The model itself: its name, engine, whether Seshat.jl ports it, its task, the recognition model a language model of characters goes with, its architecture and method, its fine-tune, lexicon and year, the programming language and framework it was trained with, and its file") },
			{ id: 'training', label: localize('atrModels.trainingGroup', "Training"), hint: localize('atrModels.trainingGroupHint', "The lines it was trained on") },
			{ id: 'accuracy', label: localize('atrModels.errorRatesGroup', "Error Rates"), hint: localize('atrModels.errorRatesGroupHint', "The share read wrong on its validation lines, at the best point of its training; for a model fine-tuned here, its character error rate on the lines held out from training, before and after") },
		],
		columns: [
			{ id: 'name', label: localize('atrModels.name', "Name"), hint: localize('atrModels.nameHint', "The model's name, a link to the work that documents it when there is one"), kind: 'title', group: 'model' },
			{ id: 'engine', label: localize('atrModels.engine', "Engine"), hint: localize('atrModels.engineHint', "The engine of automatic text recognition the model belongs to, with its newest version: Kraken, Tesseract, PaddleOCR or PyLaia, or Seshat.jl for a model fine-tuned by it; a dash for a model no engine runs, as the National Diet Library's, which only its own applications run, and TRIDIS v2"), filter: true, group: 'model' },
			{ id: 'ported', label: localize('atrModels.ported', "Ported"), hint: localize('atrModels.portedColumnHint', "Whether Seshat.jl runs the model in Julia, its results checked against Kraken's: BLLA, CATMuS Medieval 1.6.2, PP-OCRv6 Multilingual, CATMuS-Print [Large], and the models Seshat.jl fine-tuned from them; or against ONNX Runtime's: NDLOCR-Lite, and NDLkotenOCR-Lite's line detection and recognition models; or against PaddleOCR's: PaddlePaddle's PP-OCRv6 line detection and recognition models, and the models Seshat.jl fine-tuned from the latter; or against PaddleOCR's and PaddleX's: PP-DocLayoutV4; or against Tesseract's: Tesseract tessdata_best; or against PyLaia's: Himanis; and the language models of characters, which Seshat.jl reads from their ARPA files"), filter: true, group: 'model' },
			{ id: 'task', label: localize('atrModels.task', "Task"), hint: localize('atrModels.taskHint', "Line Detection for a model that finds the lines of a page, Recognition for one that reads each line, Layout Analysis for one that finds the regions of a page, their kinds and reading order, Character Language Model for the probability of each character after those before it, which the reading of a recognition model adds to the network's"), filter: true, group: 'model' },
			{ id: 'recognitionModel', label: localize('atrModels.recognitionModel', "Recognition Model"), hint: localize('atrModels.recognitionModelHint', "For a language model of characters, the recognition model it goes with, whose characters it gives the probabilities of; a dash for any other model"), filter: true, group: 'model' },
			{ id: 'linesAs', label: localize('atrModels.linesAs', "Lines As"), hint: localize('atrModels.linesAsHint', "What a line detection model gives for each line: its baseline, the line its letters stand on (Baselines), its topline, the line its letters hang from (Toplines), or a box around it (Boxes); a dash for a recognition model, for a layout analysis model, which finds regions, or for a language model of characters"), filter: true, group: 'model' },
			{ id: 'architecture', label: localize('atrModels.architecture', "Architecture"), hint: localize('atrModels.architectureHint', "The kinds of layer of its network: CNN for convolutions, LSTM or BiLSTM for long short-term memory, GRU or BiGRU for gated recurrent units, Transformer for self-attention, Vision Transformer for self-attention over patches of the image; Rules for Tesseract's layout analysis, which has no network; 6-Gram for a language model of characters of six-grams"), filter: true, group: 'model' },
			{ id: 'method', label: localize('atrModels.method', "Method"), hint: localize('atrModels.methodHint', "How it reads a line, for a recognition model: Connectionist Temporal Classification, PARSeq, TrOCR or a vision-language model; or how it finds the lines or regions of a page: Baseline Layout Analysis, Tab-Stop Detection, Differentiable Binarization, RTMDet or RT-DETR; or how a language model of characters was estimated, when known: Modified Kneser-Ney"), filter: true, group: 'model' },
			{ id: 'fineTune', label: localize('atrModels.fineTune', "Fine-Tune"), hint: localize('atrModels.fineTuneColumnHint', "For a model fine-tuned by Seshat.jl, as in the Transcribe a Document panel, the label given to fine_tune, after the label of the model it was fine-tuned from; a dash for any other model"), group: 'model' },
			{ id: 'lexicon', label: localize('atrModels.lexicon', "Lexicon"), hint: localize('atrModels.lexiconHint', "Whether it holds a list of words that its reading prefers; for Tesseract, the number of its lexicons, one in each model, a link to the page that lists the models"), filter: true, group: 'model' },
			{ id: 'year', label: localize('atrModels.year', "Year"), hint: localize('atrModels.yearHint', "The year of its newest version, or, for Tesseract, of the newest version of Tesseract"), filter: true, group: 'model' },
			{ id: 'language', label: localize('atrModels.programmingLanguage', "Programming Language"), hint: localize('atrModels.programmingLanguageHint', "The programming language of the software that trained it: Python for Kraken, PaddleOCR and the National Diet Library's programs, C++ for Tesseract, Julia for Seshat.jl; a dash for a language model of characters whose authors do not name the software that estimated it"), filter: true, group: 'model' },
			{ id: 'framework', label: localize('atrModels.framework', "Framework"), hint: localize('atrModels.frameworkHint', "The framework of neural networks it was trained with: PyTorch for Kraken, PaddlePaddle for PaddleOCR, Seshat.jl for a model fine-tuned by it, Own for Tesseract, which trains its networks with code of its own; a dash for Tesseract's layout analysis, which has no network, and for a language model of characters whose authors do not name the software that estimated it"), filter: true, group: 'model' },
			{ id: 'format', label: localize('atrModels.format', "Format"), hint: localize('atrModels.formatHint', "The format of its file: mlmodel, Kraken's Core ML format, safetensors, traineddata, Tesseract's, or ARPA, the text format of n-gram language models"), filter: true, group: 'model' },
			{ id: 'weights', label: localize('atrModels.weights', "Weights"), hint: localize('atrModels.weightsHint', "The number of its weights, in millions; for a language model of characters, of its n-grams, each with its probability"), kind: 'number', group: 'model' },
			{ id: 'size', label: localize('atrModels.size', "Size"), hint: localize('atrModels.sizeHint', "The size of its file"), kind: 'number', group: 'model' },
			{ id: 'trainedOn', label: localize('atrModels.corpus', "Corpus"), hint: localize('atrModels.corpusHint', "The corpus of transcribed lines it was trained on, or, for a language model of characters, whose text it was estimated from"), filter: true, group: 'training' },
			{ id: 'material', label: localize('atrModels.material', "Material"), hint: localize('atrModels.materialHint', "What it was trained on: manuscripts, books printed with type, or books printed from woodblocks"), filter: true, group: 'training' },
			{ id: 'scripts', label: localize('atrModels.scripts', "Scripts"), hint: localize('atrModels.scriptsHint', "The writing systems of the lines it was trained on (Latin, Greek, Cyrillic...), not palaeographic hands such as Caroline minuscule; for Tesseract, a link to the page that lists them"), filter: true, group: 'training' },
			{ id: 'languages', label: localize('atrModels.languages', "Languages"), hint: localize('atrModels.languagesHint', "The languages of the lines it was trained on; Search finds the models by them. For Tesseract, a link to the page that lists them"), group: 'training' },
			{ id: 'period', label: localize('atrModels.period', "Period"), hint: localize('atrModels.periodHint', "The centuries of the documents it was trained on"), group: 'training' },
			{ id: 'characters', label: localize('atrModels.characterSet', "Character Set"), hint: localize('atrModels.characterSetHint', "The number of characters a recognition model can write: letters, signs and digits, or the characters of Chinese, Japanese or Korean; for a language model of characters, those it gives the probabilities of"), kind: 'number', group: 'training' },
			{ id: 'accuracy', label: localize('atrModels.cer', "CER"), hint: localize('atrModels.cerHint', "Its character error rate on its validation lines, at the best point of its training: the characters to change, add or remove to reach their authoritative transcription, as a share of its characters; one minus the share read right that its file or its published metadata records"), kind: 'number', group: 'accuracy' },
			{ id: 'wordAccuracy', label: localize('atrModels.wer', "WER"), hint: localize('atrModels.werHint', "Its word error rate on its validation lines, at the best point of its training: the words to change, add or remove to reach their authoritative transcription, as a share of its words"), kind: 'number', group: 'accuracy' },
			{ id: 'heldOut', label: localize('atrModels.heldOut', "Held-Out CER"), hint: localize('atrModels.heldOutColumnHint', "For a model fine-tuned here, the character error rate on the lines held out from training of the model it comes from, then its own; sorted by its own. A dash for any other model"), kind: 'number', group: 'accuracy' },
			{ id: 'source', label: localize('atrModels.source', "Source"), hint: localize('atrModels.sourceHint', "Where it is published: Zenodo, Kraken, Tesseract, tessdata_best, the National Diet Library, Hugging Face, GitHub, or Your Own File for a model loaded from a file of yours"), filter: true },
		],
		text: {
			count: localize('atrModels.count', "{0} of {1} models"),
			searchHint: localize('atrModels.searchHint', "The models whose name, file, corpus or languages hold these words"),
			noMatch: localize('atrModels.noMatch', "No model matches the search and the filters."),
			loading: localize('atrModels.loading', "Reading the models on this computer..."),
			unreadable: localize('atrModels.unreadable', "The models could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(rows: number): string {
	return buildCatalogueHtml(pageOptions(rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: ATR_MODELS_PAGE_COMMAND_ID, title: localize2('atrModels.action', "Browse Text Recognition Models by Script Type"), category: localize2('atrModels.category', "Explore"), f1: true });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openAtrModelsPage(accessor);
	}
});
