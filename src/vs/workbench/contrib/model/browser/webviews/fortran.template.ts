/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { FORTRAN_METADATA } from './fortran.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getFortranHtml(): string {
	return buildScaffoldHtml('fortran', FORTRAN_METADATA.fortran, { title: 'Fortran', defaultModel: '' });
}
