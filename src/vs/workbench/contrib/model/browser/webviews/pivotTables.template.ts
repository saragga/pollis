/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { PIVOTTABLES_METADATA } from './pivotTables.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getPivotTablesHtml(): string {
	return buildScaffoldHtml('pivotTables', PIVOTTABLES_METADATA.pivotTables, {
		title: 'Interactive Pivot Tables',
		defaultModel: 'titanic',
		decisionFirstColumn: 'Dataset',
	});
}
