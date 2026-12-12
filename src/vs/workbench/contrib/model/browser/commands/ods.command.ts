/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { ODS_METADATA } from '../webviews/ods.data.js';
import { getOdsHtml } from '../webviews/ods.template.js';

/** Read, Edit and Write Calc Spreadsheets, from Compose > Spreadsheets Lab: OpenDocument spreadsheets with OpenDocumentSpreadsheets.jl */
export const ODS_PANEL: IScaffoldPanel = {
	id: 'ods',
	viewType: 'pollis.ods',
	title: 'Read, Edit and Write Calc Spreadsheets',
	data: ODS_METADATA.ods,
	html: () => getOdsHtml(ODS_METADATA),
};
