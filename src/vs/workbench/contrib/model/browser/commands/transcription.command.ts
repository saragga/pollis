/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { basename, isAbsolute } from '../../../../../base/common/path.js';
import { URI } from '../../../../../base/common/uri.js';
import { ATR_MODELS_COMMAND_ID, IAtrModelRecord, PORTED_MODELS } from '../../../compose/common/askPollis.js';
import { IModelInputOption, IModelStep, IScaffoldPanelData } from '../common/model.types.js';
import { IScaffoldPanel, openScaffoldWebview } from './scaffold.command.js';
import { IEnvironmentGroup } from '../handlers/juliaEnvironments.js';
import { localize } from '../../../../../nls.js';
import { TRANSCRIPTION_METADATA } from '../webviews/transcription.data.js';
import { getTranscriptionHtml } from '../webviews/transcription.template.js';

/** The command that opens Transcription, from Explore > Transcription > Transcribe a Document..., with some of its inputs set, by their ids, when given. */
export const TRANSCRIPTION_COMMAND_ID = 'pollis.transcription';

/** Explore > Transcription, whose panels share a Julia environment when they choose Submenu on their Julia Environment line. */
export const TRANSCRIPTION_SUBMENU: IEnvironmentGroup = {
	key: 'explore-transcription',
	name: localize('transcription.submenuName', "Transcription"),
	path: localize('transcription.submenuPath', "Explore \u203a Transcription"),
};

/** Transcription, from Explore > Transcription: a page read line by line, with Seshat.jl in the Julia REPL. */
export const TRANSCRIPTION_PANEL: IScaffoldPanel = {
	id: 'transcription',
	viewType: 'pollis.transcription',
	title: 'Transcription',
	data: TRANSCRIPTION_METADATA.transcription,
	html: () => getTranscriptionHtml(TRANSCRIPTION_METADATA.transcription),
	environments: { menuItem: localize('transcription.menuItem', "Transcribe a Document"), submenu: TRANSCRIPTION_SUBMENU },
};

/** The radio input of each task whose choices are the ported models of that task: Step 3.1's and Step 4.1's. */
const MODEL_INPUTS: Readonly<Record<string, IAtrModelRecord['model_type']>> = { segmenter: 'segmentation', recogniser: 'recognition' };

/**
 * Open Transcription with the choices of Steps 3.1 and 4.1 made from PollisATR: of the models of each task marked
 * `ported`, the published ones the panel's TOML has a choice for, then those Seshat.jl fine-tuned whose file is on this
 * computer, then Load. Without PollisATR, the choices of the TOML.
 */
export function openTranscription(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	return openWithPortedModels(accessor, TRANSCRIPTION_PANEL, getTranscriptionHtml, MODEL_INPUTS, inputs);
}

/**
 * Open `panel` with the choices of its radio inputs of `modelInputs` (an input's id, the task of its models) made from
 * PollisATR, as Transcription's ([`openTranscription`]): its page made by `html` from its data so changed, with some
 * inputs set, by their ids, when given.
 */
export async function openWithPortedModels(accessor: ServicesAccessor, panel: IScaffoldPanel, html: (data: IScaffoldPanelData) => string,
	modelInputs: Readonly<Record<string, IAtrModelRecord['model_type']>>, inputs?: Readonly<Record<string, string>>): Promise<void> {
	const commandService = accessor.get(ICommandService);
	const fileService = accessor.get(IFileService);
	const instantiationService = accessor.get(IInstantiationService);
	const choices: Record<string, IModelInputOption[] | undefined> = {};
	await Promise.all(Object.entries(modelInputs).map(async ([input, task]) => {
		choices[input] = await portedChoices(commandService, fileService, task);
	}));
	const data = withModelChoices(panel.data, choices);
	const opened: IScaffoldPanel = { ...panel, data, html: () => html(data) };
	instantiationService.invokeFunction(opener => openScaffoldWebview(opener, opened, undefined, inputs));
}

/** The models Seshat.jl fine-tuned for `task` from a ported model, whose file is on this computer, as choices of a radio input; undefined when PollisATR cannot be read. */
async function portedChoices(commandService: ICommandService, fileService: IFileService, task: IAtrModelRecord['model_type']): Promise<IModelInputOption[] | undefined> {
	let records: readonly IAtrModelRecord[];
	try {
		const request: IAtrModelRecord = { model_type: task, sha256: null, hyper_params: null };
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
		if (record.ported !== true || !record.sha256 || published.has(record.sha256) || typeof file !== 'string' || !isAbsolute(file)) {
			return undefined;
		}
		const name = typeof record.name === 'string' && record.name ? record.name : typeof record.label === 'string' && record.label ? record.label : basename(file);
		return await fileService.exists(URI.file(file)) ? { value: file, label: name } : undefined;
	}));
	return fineTuned.filter((option): option is IModelInputOption => !!option);
}

/**
 * The panel's data with the radio inputs of `choices` offering, of the TOML's choices, those of the ported published
 * models, then the fine-tuned models given, then Load; an input given no choices keeps the TOML's.
 */
function withModelChoices(data: IScaffoldPanelData, choices: Readonly<Record<string, IModelInputOption[] | undefined>>): IScaffoldPanelData {
	const portedChoice = new Set(PORTED_MODELS.map(model => model.choice).filter(choice => !!choice));
	const step = (s: IModelStep): IModelStep => ({
		...s,
		inputs: s.inputs?.map(input => {
			const fineTuned = choices[input.id];
			if (!fineTuned || !input.options) {
				return input;
			}
			const published = input.options.filter(option => portedChoice.has(option.value));
			const load = input.options.filter(option => option.value === 'own');
			return { ...input, options: [...published, ...fineTuned, ...load] };
		}),
		substeps: s.substeps?.map(step),
	});
	return { ...data, steps: data.steps?.map(step) };
}
