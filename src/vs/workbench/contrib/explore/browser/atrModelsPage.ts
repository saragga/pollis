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
// (modelFolderName), or in Seshat.jl's scratch space, its folder outside Pollis, that PollisATR does not keep yet, as one copied
// there by hand, is kept in it when the page reads it (keepModelFile). What PollisATR does not hold comes from the models
// Pollis knows (knownModels), from the metadata.json Kraken's models are published with, and from the file itself: its
// VGSL specification and kind, near its start. Use in Transcription sets the models picked in the Transcription panel; the link of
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
 * by hyphens, as CATMuS-Print [Large] is in catmus-print-large and Kiessling (2020) in kiessling-2020, as Seshat.jl names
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
			seshat: { recognizer: 'catmus' },
		},
		{
			file: 'blla.mlmodel',
			kind: 'segmentation',
			// Kraken's default segmentation model, named by the work that describes it, as the Transcription panel names it
			name: 'Kiessling (2020)',
			material: localize('atrModels.manuscriptAndPrint', "Manuscript and Print"),
			languages: [],
			source: 'Kraken',
			url: 'https://github.com/mittagessen/kraken',
			paper: 'Kie2020a',
			bytes: 5047641,
			seshat: { segmenter: 'default' },
		},
		catmusPrint('catmus-print-fondue-large.mlmodel', 'Large', '10592716'),
		catmusPrint('catmus-print-fondue-small-2024-01-31.mlmodel', 'Small', '10602307'),
		catmusPrint('catmus-print-fondue-tiny-2024-01-31.mlmodel', 'Tiny', '10602357'),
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
 * The models of the page: PollisATR's, after keeping in it the model files of models/atr of the Pollis Cabinet and of
 * Seshat.jl's scratch space that it lacks; then the files it could not keep; then Seshat.jl's published models not downloaded.
 */
async function readModels(fileService: IFileService, commandService: ICommandService, userHome: URI, cabinetModels: URI | undefined): Promise<IAtrModel[]> {
	const scratchFolder = joinPath(userHome, '.julia', 'scratchspaces', SESHAT_UUID, 'models');
	const [seshatFiles, downloaded] = await Promise.all([modelFiles(fileService, scratchFolder), cabinetModels ? modelFiles(fileService, cabinetModels) : []]);
	const files = [...seshatFiles, ...downloaded];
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
	const known = knownModels();
	// Where Seshat.jl downloads a published model: its folder in the Pollis Cabinet, else, outside Pollis, its scratch space
	const seshatFolder = (model: IKnownModel) => cabinetModels ? joinPath(cabinetModels, modelFolderName(model.name)) : scratchFolder;
	// A model Pollis knows by the name of its file; one of Seshat.jl's only in a folder Seshat.jl downloads it into
	const knownAt = (file: URI | undefined) => file ? known.find(model => model.file === basename(file) && (!model.seshat || isEqual(dirname(file), seshatFolder(model)) || isEqual(dirname(file), scratchFolder))) : undefined;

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
	return models;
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
		recognition: localize('atrModels.recognition', "Recognition"),
		segmentation: localize('atrModels.segmentation', "Segmentation"),
		kindGuessed: localize('atrModels.kindGuessed', "Read from the name of the file: PollisATR records the kind once the Transcription panel loads the model"),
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
 * A model as a row of the catalogue: its name, linked to the work that documents it, kind, family, format, weights and
 * size; its training corpus, material, languages, period and alphabet; its accuracies on characters and words; and its
 * source. Its file, whether it is on this computer, VGSL, how it reads, its training and papers in its details.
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
	const family = model.vgsl ? familyOf(model.vgsl) : undefined;
	const format = formatOf(model.file);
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
	add(text.onComputer, model.onComputer ? undefined : known?.seshat ? `${text.whenFirstUsed}: ${text.whenFirstUsedHint}` : `${text.notFound}: ${text.notFoundHint}`);
	add(text.vgsl, model.vgsl?.replace(/\{[^}]*\}/g, ''));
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

	return {
		id: model.id,
		search: [words, ...languages].join(' ').toLowerCase(),
		cells: {
			name: { text: name, ...(paper && paperUrl ? { url: paperUrl, hint: `${text.paperHint}: ${citedAuthors(paper)} (${paper.year})` } : {}) },
			kind: { text: model.kind === 'segmentation' ? text.segmentation : text.recognition, ...(model.kindGuessed ? { hint: text.kindGuessed } : {}) },
			family: family ? { text: family, hint: model.vgsl?.replace(/\{[^}]*\}/g, '') } : notRecorded,
			format: format ? { text: format } : {},
			weights: weights === undefined ? {} : { text: `${(weights / 1e6).toFixed(1)} M`, sort: weights, hint: weights.toLocaleString() },
			size: bytes === undefined ? {} : { text: megabytes(bytes), sort: bytes },
			trainedOn: trainedOn ? { text: trainedOn } : notRecorded,
			material: material ? { text: material } : notRecorded,
			languages: languages.length ? { text: languages.join(', ') } : notRecorded,
			period: known?.period ? { text: known.period } : notRecorded,
			characters: characters === undefined ? {} : { number: characters },
			accuracy: accuracy === undefined ? {} : { text: percent(accuracy), sort: accuracy },
			wordAccuracy: wordAccuracy === undefined ? {} : { text: percent(wordAccuracy), sort: wordAccuracy },
			source: { text: source ?? text.yourOwnFile },
		},
		...(details.length ? { details } : {}),
	};
}

/**
 * The inputs of the Transcription panel that load the models picked, at most one of each kind: a published model of
 * Seshat.jl by its choice, another by Load with the path of its file; undefined, with the reason, when they cannot be loaded.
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
		if (model.known?.seshat) {
			Object.assign(inputs, model.known.seshat);
		} else if (model.file && model.onComputer) {
			Object.assign(inputs, kind === 'recognition' ? { recognizer: 'own', modelFile: model.file.fsPath } : { segmenter: 'own', segmenterFile: model.file.fsPath });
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
	const intro = namesLabelHtml(localize('atrModels.intro', "ATR Models lists the models of automatic text recognition (ATR) on this computer: segmentation models, which find the lines of a page, and recognition models, which read them. They are the models in `models/atr` of the Pollis Cabinet, where Zenodo Repository and `Seshat.jl` download them, and those the Transcription panel has loaded, all kept in the database PollisATR, and the published models of `Seshat.jl` not downloaded yet. A model's name opens the work that documents it. Use in Transcription sets the models picked in the Transcription panel, one of each kind at most."));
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
		sortColumn: 'kind',
		groups: [
			{ id: 'model', label: localize('atrModels.modelGroup', "Model"), hint: localize('atrModels.modelGroupHint', "The model itself: its name, kind, network and file") },
			{ id: 'training', label: localize('atrModels.trainingGroup', "Training"), hint: localize('atrModels.trainingGroupHint', "The lines it was trained on") },
			{ id: 'accuracy', label: localize('atrModels.accuracyGroup', "Accuracy"), hint: localize('atrModels.accuracyGroupHint', "The share read right on its validation lines, at the best point of its training") },
		],
		columns: [
			{ id: 'name', label: localize('atrModels.name', "Name"), hint: localize('atrModels.nameHint', "The model's name, a link to the work that documents it when there is one"), kind: 'title', group: 'model' },
			{ id: 'kind', label: localize('atrModels.kind', "Kind"), hint: localize('atrModels.kindHint', "Segmentation: finds the lines of a page; Recognition: reads each line"), filter: true, group: 'model' },
			{ id: 'family', label: localize('atrModels.family', "Family"), hint: localize('atrModels.familyHint', "The kinds of layer of its network, read from its VGSL specification: CNN for convolutions, LSTM or BiLSTM for long short-term memory, GRU or BiGRU for gated recurrent units"), filter: true, group: 'model' },
			{ id: 'format', label: localize('atrModels.format', "Format"), hint: localize('atrModels.formatHint', "The format of its file: mlmodel, Kraken's Core ML format, or safetensors"), filter: true, group: 'model' },
			{ id: 'weights', label: localize('atrModels.weights', "Weights"), hint: localize('atrModels.weightsHint', "The number of its weights, in millions"), kind: 'number', group: 'model' },
			{ id: 'size', label: localize('atrModels.size', "Size"), hint: localize('atrModels.sizeHint', "The size of its file"), kind: 'number', group: 'model' },
			{ id: 'trainedOn', label: localize('atrModels.corpus', "Corpus"), hint: localize('atrModels.corpusHint', "The corpus of transcribed lines it was trained on"), filter: true, group: 'training' },
			{ id: 'material', label: localize('atrModels.material', "Material"), hint: localize('atrModels.materialHint', "Whether it was trained on manuscripts or on printed books"), filter: true, group: 'training' },
			{ id: 'languages', label: localize('atrModels.languages', "Languages"), hint: localize('atrModels.languagesHint', "The languages of the lines it was trained on; Search finds the models by them"), group: 'training' },
			{ id: 'period', label: localize('atrModels.period', "Period"), hint: localize('atrModels.periodHint', "The centuries of the documents it was trained on"), group: 'training' },
			{ id: 'characters', label: localize('atrModels.alphabet', "Alphabet"), hint: localize('atrModels.alphabetHint', "The number of characters a recognition model can write"), kind: 'number', group: 'training' },
			{ id: 'accuracy', label: localize('atrModels.characterAccuracy', "Character"), hint: localize('atrModels.characterAccuracyHint', "The share of characters read right on its validation lines, at the best point of its training, as its file or its published metadata records it"), kind: 'number', group: 'accuracy' },
			{ id: 'wordAccuracy', label: localize('atrModels.wordAccuracy', "Word"), hint: localize('atrModels.wordAccuracyHint', "The share of words read right on its validation lines, at the best point of its training"), kind: 'number', group: 'accuracy' },
			{ id: 'source', label: localize('atrModels.source', "Source"), hint: localize('atrModels.sourceHint', "Where it is published, or Your Own File for a model loaded from a file of yours"), filter: true },
		],
		actions: [
			{ id: 'transcription', label: localize('atrModels.useInTranscription', "Use in Transcription"), hint: localize('atrModels.useInTranscriptionHint', "Set the models picked in the Transcription panel, one recognition model and one segmentation model at most: in the one open, else in a new one") },
			{ id: 'folder', label: localize('atrModels.openFolder', "Open Folder"), hint: localize('atrModels.openFolderHint', "Show the files of the models picked in their folder") },
		],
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
