/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanelData } from '../common/model.types.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

/** The page of Fine-Tune a Character Language Model, from its data with the language models of the Pollis Cabinet among its choices. */
export function getFineTuneCharacterModelHtml(data: IScaffoldPanelData): string {
	return buildScaffoldHtml('fineTuneCharacterModel', data, { title: 'Fine-Tune a Character Language Model', defaultModel: '' });
}
