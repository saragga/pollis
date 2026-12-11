/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IScaffoldPanel } from './scaffold.command.js';
import { openWithPortedModels, TRANSCRIPTION_SUBMENU } from './transcription.command.js';
import { localize } from '../../../../../nls.js';
import { FINETUNELAYOUT_METADATA } from '../webviews/fineTuneLayout.data.js';
import { getFineTuneLayoutHtml } from '../webviews/fineTuneLayout.template.js';

/** The command that opens Fine-Tune a Line Detection Model, from Explore > Transcription > Fine-Tune a Line Detection Model.... */
export const FINE_TUNE_LAYOUT_COMMAND_ID = 'pollis.fineTuneLayout';

/** Fine-Tune a Line Detection Model, from Explore > Transcription: a segmentation model trained further on pages with their layout, with Seshat.jl in a Julia process of its own. */
const FINE_TUNE_LAYOUT_PANEL: IScaffoldPanel = {
	id: 'fineTuneLayout',
	viewType: 'pollis.fineTuneLayout',
	title: 'Fine-Tune a Line Detection Model',
	data: FINETUNELAYOUT_METADATA.fineTuneLayout,
	html: () => getFineTuneLayoutHtml(FINETUNELAYOUT_METADATA.fineTuneLayout),
	environments: { menuItem: localize('fineTuneLayout.menuItem', "Fine-Tune a Line Detection Model"), submenu: TRANSCRIPTION_SUBMENU },
};

/** Open Fine-Tune a Line Detection Model with the choices of Steps 2.1 and 5 made from PollisATR, as Transcription's Steps 3.1 and 4.1. */
export function openFineTuneLayout(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	return openWithPortedModels(accessor, FINE_TUNE_LAYOUT_PANEL, getFineTuneLayoutHtml, { segmenter: 'segmentation', recogniser: 'recognition' }, inputs);
}
