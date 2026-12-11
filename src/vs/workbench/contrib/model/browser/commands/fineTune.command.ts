/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IScaffoldPanel } from './scaffold.command.js';
import { openWithPortedModels, TRANSCRIPTION_SUBMENU } from './transcription.command.js';
import { localize } from '../../../../../nls.js';
import { FINETUNE_METADATA } from '../webviews/fineTune.data.js';
import { getFineTuneHtml } from '../webviews/fineTune.template.js';

/** The command that opens Fine-Tune a Recognition Model, from Explore > Transcription > Fine-Tune a Recognition Model.... */
export const FINE_TUNE_COMMAND_ID = 'pollis.fineTune';

/** Fine-Tune a Recognition Model, from Explore > Transcription: a reading model trained further on transcribed pages, with Seshat.jl in a Julia process of its own. */
const FINE_TUNE_PANEL: IScaffoldPanel = {
	id: 'fineTune',
	viewType: 'pollis.fineTune',
	title: 'Fine-Tune a Recognition Model',
	data: FINETUNE_METADATA.fineTune,
	html: () => getFineTuneHtml(FINETUNE_METADATA.fineTune),
	environments: { menuItem: localize('fineTune.menuItem', "Fine-Tune a Recognition Model"), submenu: TRANSCRIPTION_SUBMENU },
};

/** Open Fine-Tune a Recognition Model with the choices of Step 1.1 made from PollisATR, as Transcription's Step 4.1. */
export function openFineTune(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	return openWithPortedModels(accessor, FINE_TUNE_PANEL, getFineTuneHtml, { recogniser: 'recognition' }, inputs);
}
