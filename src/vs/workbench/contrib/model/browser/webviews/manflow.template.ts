/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { MANFLOW_METADATA } from './manflow.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getManflowHtml(): string {
	return buildScaffoldHtml('manflow', MANFLOW_METADATA.manflow, {
		title: 'Flows on Manifolds',
		defaultModel: 'earthquakes',
		decisionFirstColumn: 'Tools',
	});
}
