/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { EXCELSETUP_METADATA } from '../webviews/excelSetup.data.js';
import { getExcelSetupHtml } from '../webviews/excelSetup.template.js';

/** Set Up Excel, from Compose > Julia Functions in Excel: install PollisExcel.jl, start its server, install the add-in, open it in Excel and try formulas. */
export const EXCELSETUP_PANEL: IScaffoldPanel = {
	id: 'excelSetup',
	viewType: 'pollis.excelSetup',
	title: 'Set Up Excel',
	data: EXCELSETUP_METADATA.excelSetup,
	html: getExcelSetupHtml,
};
