/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { buildScaffoldHtml } from './scaffoldParts.js';
import { IOdsMetadata } from '../common/ods.types.js';

export function getOdsHtml(metadata: IOdsMetadata): string {
	return buildScaffoldHtml('ods', metadata.ods, {
		title: 'Write and Import LibreOffice Calc Spreadsheets',
		defaultModel: 'write',
		decisionFirstColumn: 'Task',
	});
}
