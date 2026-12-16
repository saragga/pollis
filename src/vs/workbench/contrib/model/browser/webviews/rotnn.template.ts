/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ROTNN_METADATA } from './rotnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getRotnnHtml(): string {
	return buildScaffoldHtml('rotnn', ROTNN_METADATA.rotnn, {
		title: 'Rigid Motion Networks (SO(3) and SE(3))',
		defaultModel: 'alignment',
		decisionFirstColumn: 'Layers',
	});
}
