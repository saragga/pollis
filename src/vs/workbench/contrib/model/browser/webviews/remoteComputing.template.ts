/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { REMOTECOMPUTING_METADATA } from './remoteComputing.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getRemoteComputingHtml(): string {
	return buildScaffoldHtml('remoteComputing', REMOTECOMPUTING_METADATA.remoteComputing, { title: 'Remote Computing', defaultModel: '' });
}
