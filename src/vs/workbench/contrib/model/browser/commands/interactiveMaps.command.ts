/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { INTERACTIVEMAPS_METADATA } from '../webviews/interactiveMaps.data.js';
import { getInteractiveMapsHtml } from '../webviews/interactiveMaps.template.js';

export const INTERACTIVE_MAPS_PANEL: IScaffoldPanel = {
	id: 'interactiveMaps',
	viewType: 'pollis.interactiveMaps',
	title: 'Interactive Maps',
	data: INTERACTIVEMAPS_METADATA.interactiveMaps,
	html: getInteractiveMapsHtml,
};
