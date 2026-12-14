/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { COMPILEXLA_METADATA } from './compileXla.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getCompileXlaHtml(): string {
	return buildScaffoldHtml('compileXla', COMPILEXLA_METADATA.compileXla, {
		title: 'Compile Julia to MLIR and XLA',
		defaultModel: 'fractal',
		decisionFirstColumn: 'Backend',
	});
}
