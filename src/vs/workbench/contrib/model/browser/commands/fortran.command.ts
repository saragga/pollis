/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { FORTRAN_METADATA } from '../webviews/fortran.data.js';
import { getFortranHtml } from '../webviews/fortran.template.js';

/** Fortran, from Compose > Historical Languages: install LFortran, choose a program, run it, see it compiled, and compare it with Julia. */
export const FORTRAN_PANEL: IScaffoldPanel = {
	id: 'fortran',
	viewType: 'pollis.fortran',
	title: 'Fortran',
	data: FORTRAN_METADATA.fortran,
	html: getFortranHtml,
};
