/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { FORTRESS_METADATA } from './fortress.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getFortressHtml(): string {
	return buildScaffoldHtml('fortress', FORTRESS_METADATA.fortress, { title: 'Fortress', defaultModel: '' });
}
