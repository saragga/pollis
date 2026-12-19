/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { MUSICXML_METADATA } from '../webviews/musicxml.data.js';
import { getMusicxmlHtml } from '../webviews/musicxml.template.js';

export const MUSICXML_PANEL: IScaffoldPanel = {
	id: 'musicxml',
	viewType: 'pollis.musicxml',
	title: 'MusicXML Files',
	data: MUSICXML_METADATA.musicxml,
	html: getMusicxmlHtml,
};
