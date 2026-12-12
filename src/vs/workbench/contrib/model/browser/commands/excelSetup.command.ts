/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { EXCELSETUP_METADATA } from '../webviews/excelSetup.data.js';
import { getExcelSetupHtml } from '../webviews/excelSetup.template.js';

/** Create a Julia Excel Add-On, from Compose > Spreadsheets Lab: install PollisSpreadsheets.jl, start its server, install the add-in, open it in Excel and try formulas. */
export const EXCELSETUP_PANEL: IScaffoldPanel = {
	id: 'excelSetup',
	viewType: 'pollis.excelSetup',
	title: 'Create a Julia Excel Add-On',
	data: EXCELSETUP_METADATA.excelSetup,
	html: getExcelSetupHtml,
};
