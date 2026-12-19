/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { MUSICXML_METADATA } from './musicxml.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getMusicxmlHtml(): string {
	return buildScaffoldHtml('musicxml', MUSICXML_METADATA.musicxml, {
		title: 'MusicXML Files',
		defaultModel: 'read',
	});
}
