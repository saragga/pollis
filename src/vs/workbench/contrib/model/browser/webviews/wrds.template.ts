/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { WRDS_METADATA } from './wrds.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getWrdsHtml(): string {
	return buildScaffoldHtml('wrds', WRDS_METADATA.wrds, { title: 'Wharton Research Data Services (WRDS)', defaultModel: '' });
}
