/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { INTERACTIVEMAPS_METADATA } from './interactiveMaps.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getInteractiveMapsHtml(): string {
	return buildScaffoldHtml('interactiveMaps', INTERACTIVEMAPS_METADATA.interactiveMaps, {
		title: 'Interactive Maps',
		defaultModel: 'place',
		decisionFirstColumn: 'Map',
	});
}
