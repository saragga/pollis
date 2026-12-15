/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { SPDNN_METADATA } from './spdnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getSpdnnHtml(): string {
	return buildScaffoldHtml('spdnn', SPDNN_METADATA.spdnn, {
		title: 'SPD Matrix Networks',
		defaultModel: 'spdnet',
		decisionFirstColumn: 'Layers',
	});
}
