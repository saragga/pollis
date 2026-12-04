/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { basename, dirname, extname, isEqual, joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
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
import { compareCss } from '../../compose/browser/compareShared.js';
import { ATR_MODELS_COMMAND_ID, AtrValue, IAtrModelRecord } from '../../compose/common/askPollis.js';
import { TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { IModelPaper } from '../../model/browser/common/model.types.js';
import { ReferenceLibrary, referencePaper } from '../../model/browser/common/referenceLibrary.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { ATRMODELS_METADATA } from '../../model/browser/webviews/atrModels.data.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueDetailLine, ICatalogueDetailSection, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc, namesLabelHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { IZenodoSearch, KRAKEN_MODELS_COMMUNITY, ZENODO_REPOSITORY_COMMAND_ID } from '../common/zenodo.js';

// ATR Models, from Explore > Transcription > Browse ATR Models... (explore.contribution.ts), in the Catalogue style of
// the scaffold (scaffoldCatalogue.ts): the models of automatic text recognition on this computer, segmentation models,
// which find the lines of a page, and recognition models, which read them. A row for each model the Transcription panel
// loaded, which PollisATR keeps (the command ATR_MODELS_COMMAND_ID, read without writing); for each model file in
// Seshat.jl's folder of models or in ~/.pollis/atr/models, where Zenodo Repository saves the models it downloads; and for
// each of Seshat.jl's published models not downloaded yet. Use in Transcription opens the Transcription panel with the
// models picked; the link of the introduction opens Zenodo Repository on Kraken's community of models.

/** The command that opens the page, from Explore > Transcription > Browse ATR Models... */
export const ATR_MODELS_PAGE_COMMAND_ID = 'pollis.transcription.atrModels';

/** The folder of the models of automatic text recognition that Zenodo Repository downloads, under the home folder. */
export function atrModelsFolder(userHome: URI): URI {
	return joinPath(userHome, '.pollis', 'atr', 'models');
}

/** The name of the page for the rows the user chose (webviewPager.ts). */
const ROWS_PAGE = 'atrModels';

/** The UUID of Seshat.jl, whose scratch space holds the published models it downloads. */
const SESHAT_UUID = 'c4158f39-fa67-4ebc-83e4-d9175d156aae';

/** The files of models that Seshat.jl reads: Kraken's format, and its own weights. */
const MODEL_EXTENSIONS = new Set(['.mlmodel', '.safetensors']);

/** The link of the introduction that opens Zenodo Repository on Kraken's community, in place of a web address. */
const ZENODO_LINK = 'pollis:zenodo';

type AtrKind = 'recognition' | 'segmentation';

/** A model Seshat.jl publishes, as its `MODELS` (download.jl) names it, and what the Transcription panel calls it. */
interface IPublishedModel {
	/** The name of its file in Seshat.jl's folder of models. */
	readonly file: string;
	readonly kind: AtrKind;
	readonly name: string;
	readonly material: string;
	readonly languages: readonly string[];
	readonly script?: string;
	readonly trainedOn?: string;
	readonly source: string;
	readonly url: string;
	readonly bytes: number;
	/** The choice of the Transcription panel that loads it. */
	readonly inputs: Readonly<Record<string, string>>;
}

function publishedModels(): IPublishedModel[] {
	return [
		{
			file: 'catmus-medieval-1.6.0.mlmodel',
			kind: 'recognition',
			name: 'CATMuS Medieval 1.6.2',
			material: localize('atrModels.manuscript', "Manuscript"),
			languages: [localize('atrModels.catmusFrench', "Old and Middle French"), localize('atrModels.latin', "Latin"), localize('atrModels.catmusSpanish', "Spanish and other languages of Spain"), localize('atrModels.italian', "Italian")],
			script: localize('atrModels.catmusScript', "Latin script, 8th to 16th century"),
			trainedOn: 'CATMuS Medieval',
			source: 'Zenodo',
			url: 'https://zenodo.org/records/21488839',
			bytes: 16388487,
			inputs: { recognizer: 'catmus' },
		},
		{
			file: 'blla.mlmodel',
			kind: 'segmentation',
			name: localize('atrModels.defaultSegmentation', "Default Segmentation Model"),
			material: localize('atrModels.manuscriptAndPrint', "Manuscript and Print"),
			languages: [],
			source: 'Kraken',
			url: 'https://github.com/mittagessen/kraken',
			bytes: 5047641,
			inputs: { segmenter: 'default' },
		},
	];
}

/** A model of the page: from PollisATR, a model file, or a published model, or more than one of them. */
interface IAtrModel {
	readonly id: string;
	readonly kind: AtrKind;
	/** Whether its kind is read from the name of its file, not known from PollisATR or Seshat.jl. */
	readonly kindGuessed: boolean;
	readonly file?: URI;
	readonly bytes?: number;
	readonly onComputer: boolean;
	readonly record?: IAtrModelRecord;
	readonly published?: IPublishedModel;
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
async function modelFiles(fileService: IFileService, folder: URI): Promise<{ resource: URI; bytes: number }[]> {
	const files: { resource: URI; bytes: number }[] = [];
	const read = async (at: URI, deeper: boolean) => {
		try {
			const stat = await fileService.resolve(at, { resolveMetadata: true });
			for (const child of stat.children ?? []) {
				if (child.isDirectory) {
					if (deeper) {
						await read(child.resource, false);
					}
				} else if (MODEL_EXTENSIONS.has(extname(child.resource).toLowerCase())) {
					files.push({ resource: child.resource, bytes: child.size });
				}
			}
		} catch {
			// A folder not made yet has no models
		}
	};
	await read(folder, true);
	return files;
}

/** The kind of a model known only by its file: segmentation when its name says so, as `blla` and `seg` do; else recognition, as most published models are. */
function kindOfFile(file: URI): AtrKind {
	return /seg|blla/i.test(basename(file)) ? 'segmentation' : 'recognition';
}

/** The models of the page: PollisATR's, then the model files it does not keep, then the published models not downloaded. */
async function readModels(fileService: IFileService, commandService: ICommandService, userHome: URI): Promise<IAtrModel[]> {
	const seshatFolder = joinPath(userHome, '.julia', 'scratchspaces', SESHAT_UUID, 'models');
	const [recognition, segmentation, seshatFiles, downloaded] = await Promise.all([
		atrRecords(commandService, 'recognition'),
		atrRecords(commandService, 'segmentation'),
		modelFiles(fileService, seshatFolder),
		modelFiles(fileService, atrModelsFolder(userHome)),
	]);
	const files = [...seshatFiles, ...downloaded];
	const published = publishedModels();
	const publishedAt = (file: URI | undefined) => file && isEqual(dirname(file), seshatFolder) ? published.find(model => model.file === basename(file)) : undefined;

	const models: IAtrModel[] = [];
	for (const record of [...recognition, ...segmentation]) {
		const path = textField(record, 'file');
		const file = path ? URI.file(path) : undefined;
		const found = file ? files.find(candidate => isEqual(candidate.resource, file)) : undefined;
		const onComputer = !!found || (!!file && await fileService.exists(file));
		models.push({
			id: record.sha256 ?? path ?? textField(record, 'label') ?? String(models.length),
			kind: record.model_type,
			kindGuessed: false,
			file,
			bytes: found?.bytes,
			onComputer,
			record,
			published: publishedAt(file),
		});
	}
	for (const found of files) {
		if (models.some(model => model.file && isEqual(model.file, found.resource))) {
			continue;
		}
		const published = publishedAt(found.resource);
		models.push({
			id: found.resource.toString(),
			kind: published?.kind ?? kindOfFile(found.resource),
			kindGuessed: !published,
			file: found.resource,
			bytes: found.bytes,
			onComputer: true,
			published,
		});
	}
	for (const model of published) {
		if (!models.some(other => other.published === model)) {
			models.push({ id: `published:${model.file}`, kind: model.kind, kindGuessed: false, file: joinPath(seshatFolder, model.file), onComputer: false, published: model });
		}
	}
	return models;
}

/** The texts of the rows and their details, made here as the handler makes the rows. */
function rowTexts() {
	return {
		recognition: localize('atrModels.recognition', "Recognition"),
		segmentation: localize('atrModels.segmentation', "Segmentation"),
		kindGuessed: localize('atrModels.kindGuessed', "Read from the name of the file: PollisATR records the kind once the Transcription panel loads the model"),
		print: localize('atrModels.print', "Print"),
		notRecorded: localize('atrModels.notRecorded', "Not Recorded"),
		yourOwnFile: localize('atrModels.yourOwnFile', "Your Own File"),
		yes: localize('atrModels.yes', "Yes"),
		whenFirstUsed: localize('atrModels.whenFirstUsed', "Downloaded When First Used"),
		whenFirstUsedHint: localize('atrModels.whenFirstUsedHint', "Seshat.jl downloads the model the first time the Transcription panel runs it"),
		notFound: localize('atrModels.notFound', "File Not Found"),
		notFoundHint: localize('atrModels.notFoundHint', "PollisATR keeps the model, but its file is no longer where it was loaded from"),
		model: localize('atrModels.modelSection', "Model"),
		file: localize('atrModels.file', "File"),
		baseModel: localize('atrModels.baseModel', "Base model"),
		trainingData: localize('atrModels.trainingData', "Trained on"),
		weights: localize('atrModels.weights', "Weights"),
		normalization: localize('atrModels.normalization', "Unicode normalization"),
		wordAccuracy: localize('atrModels.wordAccuracy', "Word accuracy"),
		firstLoaded: localize('atrModels.firstLoaded', "First loaded"),
		lastLoaded: localize('atrModels.lastLoaded', "Last loaded"),
		published: localize('atrModels.published', "Published at"),
		papers: localize('atrModels.papers', "Papers"),
	};
}

function percent(value: number): string {
	return `${(value * 100).toFixed(2)}%`;
}

function megabytes(bytes: number): string {
	return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
}

/**
 * A model as a row of the catalogue: its name, kind, material, languages, script and period, what it was trained on,
 * its accuracy, size, source and whether it is on this computer; its file, training and papers in its details.
 */
function atrRow(model: IAtrModel, papers: Record<string, IModelPaper>, text: ReturnType<typeof rowTexts>): ICatalogueRow {
	const { record, published } = model;
	const name = textField(record, 'name') ?? published?.name ?? textField(record, 'label') ?? (model.file ? basename(model.file) : model.id);
	const languages = textField(record, 'languages')?.split(/\s*,\s*/).filter(language => language) ?? published?.languages ?? [];
	const words = [name, textField(record, 'label'), model.file ? basename(model.file) : undefined, textField(record, 'training_data')].filter(word => word).join(' ');
	const material = published?.material ?? (/print|imprim|incunab|druck/i.test(words) ? text.print : undefined);
	const trainedOn = textField(record, 'training_data') ?? published?.trainedOn;
	const accuracy = numberField(record, 'best_accuracy');
	const bytes = model.bytes ?? published?.bytes;
	const source = published?.source ?? text.yourOwnFile;

	const lines: ICatalogueDetailLine[] = [];
	if (model.file) {
		lines.push({ label: text.file, text: model.file.fsPath });
	}
	const add = (label: string, value: string | undefined) => {
		if (value) {
			lines.push({ label, text: value });
		}
	};
	add(text.baseModel, textField(record, 'base_model'));
	add(text.trainingData, trainedOn);
	const weights = numberField(record, 'weights');
	add(text.weights, weights === undefined ? undefined : weights.toLocaleString());
	add(text.normalization, textField(record, 'normalization'));
	const wordAccuracy = numberField(record, 'best_word_accuracy');
	add(text.wordAccuracy, wordAccuracy === undefined ? undefined : percent(wordAccuracy));
	const firstLoaded = numberField(record, 'first_loaded');
	const lastLoaded = numberField(record, 'last_loaded');
	add(text.firstLoaded, firstLoaded === undefined ? undefined : new Date(firstLoaded).toLocaleString());
	add(text.lastLoaded, lastLoaded === undefined ? undefined : new Date(lastLoaded).toLocaleString());
	if (published) {
		lines.push({ label: text.published, text: published.source, url: published.url, urlText: published.url });
	}
	const details: ICatalogueDetailSection[] = lines.length ? [{ heading: text.model, lines }] : [];
	const keys = textField(record, 'references')?.split(/[\s,;]+/).filter(key => key) ?? [];
	if (keys.length) {
		details.push({
			heading: text.papers,
			lines: keys.map(key => {
				const paper = papers[key];
				const url = paper?.doi ? `https://doi.org/${paper.doi}` : paper?.url;
				return {
					text: paper ? `${paper.authors} (${paper.year}). ${paper.title}${paper.journal ? `. ${paper.journal}` : ''}.` : key,
					...(url ? { url, urlText: paper?.doi || url } : {}),
				};
			}),
		});
	}

	return {
		id: model.id,
		search: words.toLowerCase(),
		cells: {
			name: { text: name },
			kind: { text: model.kind === 'segmentation' ? text.segmentation : text.recognition, ...(model.kindGuessed ? { hint: text.kindGuessed } : {}) },
			material: material ? { text: material } : { text: text.notRecorded, muted: true },
			languages: languages.length ? { tags: languages.map(value => ({ value })) } : { text: text.notRecorded, muted: true },
			script: published?.script ? { text: published.script } : { text: text.notRecorded, muted: true },
			trainedOn: trainedOn ? { text: trainedOn } : { text: text.notRecorded, muted: true },
			accuracy: accuracy === undefined ? {} : { text: percent(accuracy), sort: accuracy },
			size: bytes === undefined ? {} : { text: megabytes(bytes), sort: bytes },
			source: { text: source },
			onComputer: model.onComputer
				? { text: text.yes }
				: published
				? { text: text.whenFirstUsed, muted: true, hint: text.whenFirstUsedHint }
				: { text: text.notFound, muted: true, hint: text.notFoundHint },
		},
		...(details.length ? { details } : {}),
	};
}

/**
 * The inputs of the Transcription panel that load the models picked, at most one of each kind: a published model by
 * its choice, another by Import with the path of its file; undefined, with the reason, when they cannot be loaded.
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
		if (model.published) {
			Object.assign(inputs, model.published.inputs);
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
		const [read, { references }] = await Promise.all([readModels(fileService, commandService, userHome), library.pollis()]);
		models = read;
		const keys = new Set(models.flatMap(model => textField(model.record, 'references')?.split(/[\s,;]+/) ?? []));
		const papers: Record<string, IModelPaper> = {};
		for (const reference of references.filter(candidate => keys.has(candidate.key))) {
			papers[reference.key] = referencePaper(reference);
		}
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
	const intro = namesLabelHtml(localize('atrModels.intro', "ATR Models lists the models of automatic text recognition (ATR) on this computer: segmentation models, which find the lines of a page, and recognition models, which read them. They are the models the Transcription panel has loaded, the model files in the folder of `Seshat.jl` and in `~/.pollis/atr/models`, and the published models of `Seshat.jl` not downloaded yet. Use in Transcription opens the Transcription panel with the models picked, one of each kind at most."));
	const more = localize('atrModels.findMore', "Find More on Zenodo");
	const moreHint = localize('atrModels.findMoreHint', "Open Zenodo Repository on Kraken's community of models, whose files the Transcription panel reads");
	return buildCatalogueHtml({
		title: localize('atrModels.title', "ATR Models"),
		omitPoweredBy: !ATRMODELS_METADATA.atrModels.packages.length,
		introHtml: `${intro} <button class="link findMore" data-url="${ZENODO_LINK}" title="${htmlEsc(moreHint)}">${htmlEsc(more)}</button>`,
		extraCss: `${compareCss}
		.container { max-width: 1300px; }
		button.findMore { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; }
		button.findMore:hover { text-decoration: underline; }`,
		rows,
		sortColumn: 'kind',
		columns: [
			{ id: 'name', label: localize('atrModels.model', "Model"), hint: localize('atrModels.modelHint', "The model's name, as its file records it, else the name of its file"), kind: 'title' },
			{ id: 'kind', label: localize('atrModels.kind', "Kind"), hint: localize('atrModels.kindHint', "Segmentation: finds the lines of a page; Recognition: reads each line"), filter: true },
			{ id: 'material', label: localize('atrModels.material', "Material"), hint: localize('atrModels.materialHint', "Whether the model was trained on manuscripts or on printed books"), filter: true },
			{ id: 'languages', label: localize('atrModels.languages', "Languages"), hint: localize('atrModels.languagesHint', "The languages of the lines the model was trained on, as its file records them"), filter: true },
			{ id: 'script', label: localize('atrModels.script', "Script and Period"), hint: localize('atrModels.scriptHint', "The script of the documents the model was trained on, and their centuries") },
			{ id: 'trainedOn', label: localize('atrModels.trainedOn', "Trained On"), hint: localize('atrModels.trainedOnHint', "The dataset the model was trained on, as its file records it"), filter: true },
			{ id: 'accuracy', label: localize('atrModels.accuracy', "Accuracy"), hint: localize('atrModels.accuracyHint', "The share of characters read right on the model's validation lines, at the best point of its training, as its file records it"), kind: 'number' },
			{ id: 'size', label: localize('atrModels.size', "Size"), hint: localize('atrModels.sizeHint', "The size of the model's file"), kind: 'number' },
			{ id: 'source', label: localize('atrModels.source', "Source"), hint: localize('atrModels.sourceHint', "Where the model is published, or Your Own File for a model loaded from a file of yours"), filter: true },
			{ id: 'onComputer', label: localize('atrModels.onComputer', "On This Computer"), hint: localize('atrModels.onComputerHint', "Yes when the model's file is on this computer; Downloaded When First Used for a published model of Seshat.jl not downloaded yet"), filter: true },
		],
		actions: [
			{ id: 'transcription', label: localize('atrModels.useInTranscription', "Use in Transcription"), hint: localize('atrModels.useInTranscriptionHint', "Open the Transcription panel with the models picked, one recognition model and one segmentation model at most") },
			{ id: 'folder', label: localize('atrModels.openFolder', "Open Folder"), hint: localize('atrModels.openFolderHint', "Show the files of the models picked in their folder") },
		],
		text: {
			count: localize('atrModels.count', "{0} of {1} models"),
			searchHint: localize('atrModels.searchHint', "The models whose name, file or training data holds these words"),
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
