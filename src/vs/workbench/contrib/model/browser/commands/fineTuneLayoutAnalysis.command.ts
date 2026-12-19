/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IScaffoldPanel } from './scaffold.command.js';
import { openWithPortedModels } from './transcription.command.js';
import { FINETUNELAYOUTANALYSIS_METADATA } from '../webviews/fineTuneLayoutAnalysis.data.js';
import { getFineTuneLayoutAnalysisHtml } from '../webviews/fineTuneLayoutAnalysis.template.js';

/** The command that opens Fine-Tune a Layout Analysis Model, from Explore > Automatic Text Transcription > Fine-Tune a Layout Analysis Model.... */
export const FINE_TUNE_LAYOUT_ANALYSIS_COMMAND_ID = 'pollis.fineTuneLayoutAnalysis';

/** Fine-Tune a Layout Analysis Model, from Explore > Automatic Text Transcription: PP-DocLayoutV4 trained further on pages with their regions, with Seshat.jl in a Julia process of its own. */
const FINE_TUNE_LAYOUT_ANALYSIS_PANEL: IScaffoldPanel = {
	id: 'fineTuneLayoutAnalysis',
	viewType: 'pollis.fineTuneLayoutAnalysis',
	title: 'Fine-Tune a Layout Analysis Model',
	data: FINETUNELAYOUTANALYSIS_METADATA.fineTuneLayoutAnalysis,
	html: () => getFineTuneLayoutAnalysisHtml(FINETUNELAYOUTANALYSIS_METADATA.fineTuneLayoutAnalysis),
};

/** Open Fine-Tune a Layout Analysis Model with the choices of Step 2.1 made from PollisATR: PP-DocLayoutV4 and the models fine-tuned from it. */
export function openFineTuneLayoutAnalysis(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	return openWithPortedModels(accessor, FINE_TUNE_LAYOUT_ANALYSIS_PANEL, getFineTuneLayoutAnalysisHtml, { segmenter: 'layout' }, inputs);
}
