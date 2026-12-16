/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { MIXNN_METADATA } from './mixnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getMixnnHtml(): string {
	return buildScaffoldHtml('mixnn', MIXNN_METADATA.mixnn, {
		title: 'Mixed-Curvature Networks',
		defaultModel: 'rings',
		decisionFirstColumn: 'Tools',
	});
}
