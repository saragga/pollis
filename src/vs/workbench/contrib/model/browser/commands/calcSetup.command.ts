/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { CALCSETUP_METADATA } from '../webviews/calcSetup.data.js';
import { getCalcSetupHtml } from '../webviews/calcSetup.template.js';

/** Create a Julia LibreOffice Calc Add-On, from Compose > Spreadsheets: install PollisSpreadsheets.jl, start its server, install the add-on in LibreOffice, open LibreOffice Calc and try formulas. */
export const CALCSETUP_PANEL: IScaffoldPanel = {
	id: 'calcSetup',
	viewType: 'pollis.calcSetup',
	title: 'Create a Julia LibreOffice Calc Add-On',
	data: CALCSETUP_METADATA.calcSetup,
	html: getCalcSetupHtml,
};
