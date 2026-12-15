/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { SPHNN_METADATA } from '../webviews/sphnn.data.js';
import { getSphnnHtml } from '../webviews/sphnn.template.js';

export const SPHNN_PANEL: IScaffoldPanel = {
	id: 'sphnn',
	viewType: 'pollis.sphnn',
	title: 'Spherical Networks',
	data: SPHNN_METADATA.sphnn,
	html: getSphnnHtml,
};
