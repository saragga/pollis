/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { SPHNN_METADATA } from './sphnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getSphnnHtml(): string {
	return buildScaffoldHtml('sphnn', SPHNN_METADATA.sphnn, {
		title: 'Spherical Networks',
		defaultModel: 'cosine',
		decisionFirstColumn: 'Layers',
	});
}
