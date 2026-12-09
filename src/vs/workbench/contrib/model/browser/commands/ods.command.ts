/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { ODS_METADATA } from '../webviews/ods.data.js';
import { getOdsHtml } from '../webviews/ods.template.js';

/** Write and Import LibreOffice Calc Spreadsheets, from Compose > Spreadsheets: OpenDocument spreadsheets with OpenDocumentSpreadsheets.jl */
export const ODS_PANEL: IScaffoldPanel = {
	id: 'ods',
	viewType: 'pollis.ods',
	title: 'Write and Import LibreOffice Calc Spreadsheets',
	data: ODS_METADATA.ods,
	html: () => getOdsHtml(ODS_METADATA),
};
