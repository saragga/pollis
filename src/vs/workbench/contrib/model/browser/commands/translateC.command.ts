/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { TRANSLATEC_METADATA } from '../webviews/translateC.data.js';
import { getTranslateCHtml } from '../webviews/translateC.template.js';

/** Translate Julia to C, from Compose > Compilation Lab: a Julia function, the C that LegibleC.jl writes from it, the two compared, and a program in C. */
export const TRANSLATEC_PANEL: IScaffoldPanel = {
	id: 'translateC',
	viewType: 'pollis.translateC',
	title: 'Translate Julia to C',
	data: TRANSLATEC_METADATA.translateC,
	html: getTranslateCHtml,
};
