/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { runningPanelEnvironments } from '../handlers/juliaEnvironments.js';
import { IScaffoldPanel, openScaffoldWebview } from './scaffold.command.js';
import { ownLanguageModels, withChoicesBeforeLoad } from './transcription.command.js';
import { FINETUNECHARACTERMODEL_METADATA } from '../webviews/fineTuneCharacterModel.data.js';
import { getFineTuneCharacterModelHtml } from '../webviews/fineTuneCharacterModel.template.js';

/** The command that opens Fine-Tune a Character Language Model, from Explore > Automatic Text Transcription and from Step 5.2 of Transcribe a Document. */
export const FINE_TUNE_CHARACTER_MODEL_COMMAND_ID = 'pollis.fineTuneCharacterModel';

/** Fine-Tune a Character Language Model, from Explore > Automatic Text Transcription: a language model of characters made or fine-tuned with Seshat.jl in the Julia REPL. */
const FINE_TUNE_CHARACTER_MODEL_PANEL: IScaffoldPanel = {
	id: 'fineTuneCharacterModel',
	viewType: 'pollis.fineTuneCharacterModel',
	title: 'Fine-Tune a Character Language Model',
	data: FINETUNECHARACTERMODEL_METADATA.fineTuneCharacterModel,
	html: () => getFineTuneCharacterModelHtml(FINETUNECHARACTERMODEL_METADATA.fineTuneCharacterModel),
};

/**
 * Open Fine-Tune a Character Language Model with the language models of characters it saved in the Pollis Cabinet
 * among the base models of Step 2.2, before Load, with some inputs set, by their ids, when given.
 */
export async function openFineTuneCharacterModel(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	const panel = FINE_TUNE_CHARACTER_MODEL_PANEL;
	// Read while the command that opens the panel runs, before the models of the Pollis Cabinet are read
	const environments = panel.environments ?? runningPanelEnvironments(panel.title);
	const contextService = accessor.get(IWorkspaceContextService);
	const fileService = accessor.get(IFileService);
	const configurationService = accessor.get(IConfigurationService);
	const instantiationService = accessor.get(IInstantiationService);
	const own = await ownLanguageModels(contextService, fileService, configurationService);
	const data = withChoicesBeforeLoad(panel.data, 'baseModel', own);
	const opened: IScaffoldPanel = { ...panel, data, html: () => getFineTuneCharacterModelHtml(data), environments };
	instantiationService.invokeFunction(opener => openScaffoldWebview(opener, opened, undefined, inputs));
}
