/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { EXCELSETUP_METADATA } from './excelSetup.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getExcelSetupHtml(): string {
	return buildScaffoldHtml('excelSetup', EXCELSETUP_METADATA.excelSetup, { title: 'Create a Julia Excel Add-On', defaultModel: '' });
}
