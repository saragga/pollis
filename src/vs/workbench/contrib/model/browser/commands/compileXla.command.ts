/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { COMPILEXLA_METADATA } from '../webviews/compileXla.data.js';
import { getCompileXlaHtml } from '../webviews/compileXla.template.js';

export const COMPILEXLA_PANEL: IScaffoldPanel = {
	id: 'compileXla',
	viewType: 'pollis.compileXla',
	title: 'Compile Julia to MLIR and XLA',
	data: COMPILEXLA_METADATA.compileXla,
	html: getCompileXlaHtml,
};
