/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { HYPNN_METADATA } from './hypnn.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getHypnnHtml(): string {
	return buildScaffoldHtml('hypnn', HYPNN_METADATA.hypnn, {
		title: 'Hyperbolic Networks',
		defaultModel: 'embedding',
		decisionFirstColumn: 'Layers',
	});
}
