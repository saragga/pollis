/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { COMPAREATRSYSTEMS_METADATA } from './compareAtrSystems.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

/** The page of Compare Text Recognition Systems, from its TOML. */
export function getCompareAtrSystemsHtml(): string {
	return buildScaffoldHtml('compareAtrSystems', COMPAREATRSYSTEMS_METADATA.compareAtrSystems, { title: 'Compare Text Recognition Systems', defaultModel: '' });
}
