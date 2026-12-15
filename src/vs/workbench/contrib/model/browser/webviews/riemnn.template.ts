/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RIEMNN_METADATA } from './riemnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getRiemnnHtml(): string {
	return buildScaffoldHtml('riemnn', RIEMNN_METADATA.riemnn, {
		title: 'Riemannian Neural Networks',
		defaultModel: 'spdnet',
		decisionFirstColumn: 'Layers',
	});
}
