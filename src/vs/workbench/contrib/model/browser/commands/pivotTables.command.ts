/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { PIVOTTABLES_METADATA } from '../webviews/pivotTables.data.js';
import { getPivotTablesHtml } from '../webviews/pivotTables.template.js';

export const PIVOT_TABLES_PANEL: IScaffoldPanel = {
	id: 'pivotTables',
	viewType: 'pollis.pivotTables',
	title: 'Interactive Pivot Tables',
	data: PIVOTTABLES_METADATA.pivotTables,
	html: getPivotTablesHtml,
};
