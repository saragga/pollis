/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { basename, isAbsolute } from '../../../../../base/common/path.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { findPollisCabinet, pollisCabinetFolderPath } from '../../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { ATR_MODELS_COMMAND_ID, IAtrModelRecord, PORTED_MODELS } from '../../../compose/common/askPollis.js';
import { IModelInputOption, IModelStep, IScaffoldPanelData } from '../common/model.types.js';
import { IScaffoldPanel, openScaffoldWebview } from './scaffold.command.js';
import { runningPanelEnvironments } from '../handlers/juliaEnvironments.js';
import { TRANSCRIPTION_METADATA } from '../webviews/transcription.data.js';
import { getTranscriptionHtml } from '../webviews/transcription.template.js';

/** The command that opens Transcription, from Explore > Automatic Text Transcription > Transcribe a Document..., with some of its inputs set, by their ids, when given. */
export const TRANSCRIPTION_COMMAND_ID = 'pollis.transcription';

/** Transcribe a Document, from Explore > Automatic Text Transcription: a page read line by line, with Seshat.jl in the Julia REPL. */
export const TRANSCRIPTION_PANEL: IScaffoldPanel = {
	id: 'transcription',
	viewType: 'pollis.transcription',
	title: 'Transcribe a Document',
	data: TRANSCRIPTION_METADATA.transcription,
	html: () => getTranscriptionHtml(TRANSCRIPTION_METADATA.transcription),
};

/** The radio input of each task whose choices are the ported models of that task: Step 3.1's and Step 4.1's. */
const MODEL_INPUTS: Readonly<Record<string, PortedModelTask>> = { layoutModel: 'layout', segmenter: 'segmentation', recogniser: 'recognition' };

/** The radio input of Step 5.2, the language model of characters that reads with the recognition model. */
const CHARACTER_MODEL_INPUT = 'characterModel';

/** The folder of models/atr in the Pollis Cabinet where Fine-Tune a Character Language Model saves its models, each an ARPA file and its description in JSON. */
export const LANGUAGE_MODELS_FOLDER = 'language-models';

/**
 * Open Transcription with the choices of Steps 2, 3.1 and 4.1 made from PollisATR: the TOML's choices, then the models
 * of each task marked `ported` that Seshat.jl fine-tuned and whose file is on this computer (in Step 2, the layout
 * analysis models fine-tuned from PP-DocLayoutV4), then Load where there is one. Without PollisATR, the choices of the TOML. Step 5.2 offers, before Load, the language models
 * of characters made in Fine-Tune a Character Language Model.
 */
export function openTranscription(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	const contextService = accessor.get(IWorkspaceContextService);
	const fileService = accessor.get(IFileService);
	const configurationService = accessor.get(IConfigurationService);
	return openWithPortedModels(accessor, TRANSCRIPTION_PANEL, getTranscriptionHtml, MODEL_INPUTS, inputs, async data => {
		const own = await ownLanguageModels(contextService, fileService, configurationService);
		return withChoicesBeforeLoad(data, CHARACTER_MODEL_INPUT, own);
	});
}

/**
 * The language models of characters in models/atr/language-models of the Pollis Cabinet, as Seshat.jl's
 * save_language_model writes them: each an ARPA file and a JSON file beside it with its name and the file's name.
 */
export async function ownLanguageModels(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService): Promise<IModelInputOption[]> {
	const cabinet = await findPollisCabinet(contextService, fileService, configurationService);
	if (!cabinet) {
		return [];
	}
	const folder = joinPath(await pollisCabinetFolderPath(fileService, cabinet, 'models'), 'atr', LANGUAGE_MODELS_FOLDER);
	const children = await fileService.resolve(folder).then(stat => stat.children ?? [], () => []);
	const options = await Promise.all(children.filter(child => child.isFile && child.name.endsWith('.json')).map(async child => {
		try {
			const description: { readonly name?: unknown; readonly file?: unknown } = JSON.parse((await fileService.readFile(child.resource)).value.toString());
			const file = joinPath(folder, typeof description.file === 'string' ? basename(description.file) : child.name.replace(/\.json$/, '.arpa'));
			if (!await fileService.exists(file)) {
				return undefined;
			}
			const label = typeof description.name === 'string' && description.name ? description.name : basename(file.fsPath);
			return { value: file.fsPath, label };
		} catch {
			return undefined;
		}
	}));
	return options.filter((option): option is IModelInputOption => !!option).sort((a, b) => a.label.localeCompare(b.label));
}

/** The panel's data with the radio input `id` offering `options` after the TOML's choices and before Load. */
export function withChoicesBeforeLoad(data: IScaffoldPanelData, id: string, options: readonly IModelInputOption[]): IScaffoldPanelData {
	if (!options.length) {
		return data;
	}
	const step = (s: IModelStep): IModelStep => ({
		...s,
		inputs: s.inputs?.map(input => {
			if (input.id !== id || !input.options) {
				return input;
			}
			const load = input.options.filter(option => option.value === 'own');
			return { ...input, options: [...input.options.filter(option => option.value !== 'own'), ...options, ...load] };
		}),
		substeps: s.substeps?.map(step),
	});
	return { ...data, steps: data.steps?.map(step) };
}

/**
 * Open `panel` with the choices of its radio inputs of `modelInputs` (an input's id, the task of its models) made from
 * PollisATR, as Transcription's ([`openTranscription`]): its page made by `html` from its data so changed, and then
 * by `prepare` when given, with some inputs set, by their ids, when given.
 */
export async function openWithPortedModels(accessor: ServicesAccessor, panel: IScaffoldPanel, html: (data: IScaffoldPanelData) => string,
	modelInputs: Readonly<Record<string, PortedModelTask>>, inputs?: Readonly<Record<string, string>>,
	prepare?: (data: IScaffoldPanelData) => Promise<IScaffoldPanelData>): Promise<void> {
	// Read while the command that opens the panel runs, before the choices are read from PollisATR
	const environments = panel.environments ?? runningPanelEnvironments(panel.title);
	const commandService = accessor.get(ICommandService);
	const fileService = accessor.get(IFileService);
	const instantiationService = accessor.get(IInstantiationService);
	const choices: Record<string, IModelInputOption[] | undefined> = {};
	await Promise.all(Object.entries(modelInputs).map(async ([input, task]) => {
		choices[input] = await portedChoices(commandService, fileService, task);
	}));
	const chosen = withModelChoices(panel.data, choices);
	const data = prepare ? await prepare(chosen) : chosen;
	const opened: IScaffoldPanel = { ...panel, data, html: () => html(data), environments };
	instantiationService.invokeFunction(opener => openScaffoldWebview(opener, opened, undefined, inputs));
}

/**
 * The models a radio input of models offers: recognition models; segmentation models that find lines; or layout analysis
 * models, which find the regions of a page (a model of PORTED_MODELS marked `regions`, and those fine-tuned from it).
 */
export type PortedModelTask = IAtrModelRecord['model_type'] | 'layout';

/** The labels of the ported layout analysis models: a model fine-tuned from one has a label that starts with it, then `:`. */
const LAYOUT_LABELS = new Set(PORTED_MODELS.filter(model => model.regions).map(model => model.label));

/** Whether `record` is a layout analysis model, by the label its chain of fine-tunings starts from. */
function isLayoutAnalysis(record: IAtrModelRecord): boolean {
	return typeof record.label === 'string' && LAYOUT_LABELS.has(record.label.split(':')[0]);
}

/** The models Seshat.jl fine-tuned for `task` from a ported model, whose file is on this computer, as choices of a radio input; undefined when PollisATR cannot be read. */
async function portedChoices(commandService: ICommandService, fileService: IFileService, task: PortedModelTask): Promise<IModelInputOption[] | undefined> {
	let records: readonly IAtrModelRecord[];
	try {
		const request: IAtrModelRecord = { model_type: task === 'layout' ? 'segmentation' : task, sha256: null, hyper_params: null };
		records = await commandService.executeCommand<readonly IAtrModelRecord[]>(ATR_MODELS_COMMAND_ID, request) ?? [];
	} catch {
		return undefined;
	}
	if (!records.length) {
		return undefined;
	}
	const published = new Set(PORTED_MODELS.map(model => model.sha256));
	const fineTuned = await Promise.all(records.map(async record => {
		const file = record.file;
		if (record.ported !== true || !record.sha256 || published.has(record.sha256) || typeof file !== 'string' || !isAbsolute(file)
			|| (task === 'segmentation' || task === 'layout') && isLayoutAnalysis(record) !== (task === 'layout')) {
			return undefined;
		}
		const name = typeof record.name === 'string' && record.name ? record.name : typeof record.label === 'string' && record.label ? record.label : basename(file);
		return await fileService.exists(URI.file(file)) ? { value: file, label: name } : undefined;
	}));
	return fineTuned.filter((option): option is IModelInputOption => !!option);
}

/**
 * The panel's data with the radio inputs of `choices` offering the TOML's choices but Load (the published models, and
 * a choice of no model, as Transcription's None), then the fine-tuned models given, then Load; an input given no
 * choices keeps the TOML's.
 */
function withModelChoices(data: IScaffoldPanelData, choices: Readonly<Record<string, IModelInputOption[] | undefined>>): IScaffoldPanelData {
	const step = (s: IModelStep): IModelStep => ({
		...s,
		inputs: s.inputs?.map(input => {
			const fineTuned = choices[input.id];
			if (!fineTuned || !input.options) {
				return input;
			}
			const published = input.options.filter(option => option.value !== 'own');
			const load = input.options.filter(option => option.value === 'own');
			return { ...input, options: [...published, ...fineTuned, ...load] };
		}),
		substeps: s.substeps?.map(step),
	});
	return { ...data, steps: data.steps?.map(step) };
}
