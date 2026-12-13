/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanelData } from '../common/model.types.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

/** The page of Fine-Tune a Layout Analysis Model, from `data`: its TOML's, with the choices of models PollisATR gives (fineTuneLayoutAnalysis.command.ts). */
export function getFineTuneLayoutAnalysisHtml(data: IScaffoldPanelData): string {
	return buildScaffoldHtml('fineTuneLayoutAnalysis', data, { title: 'Fine-Tune a Layout Analysis Model', defaultModel: '' });
}
