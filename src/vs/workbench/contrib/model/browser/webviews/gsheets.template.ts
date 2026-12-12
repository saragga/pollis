/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { buildScaffoldHtml } from './scaffoldParts.js';
import { IGsheetsMetadata } from '../common/gsheets.types.js';

export function getGsheetsHtml(metadata: IGsheetsMetadata): string {
	return buildScaffoldHtml('gsheets', metadata.gsheets, {
		title: 'Read, Edit and Write Google Sheets',
		defaultModel: 'write',
		decisionFirstColumn: 'Task',
	});
}
