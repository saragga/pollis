/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { MEI_METADATA } from '../webviews/mei.data.js';
import { getMeiHtml } from '../webviews/mei.template.js';

export const MEI_PANEL: IScaffoldPanel = {
	id: 'mei',
	viewType: 'pollis.mei',
	title: 'MEI Files',
	data: MEI_METADATA.mei,
	html: getMeiHtml,
};
