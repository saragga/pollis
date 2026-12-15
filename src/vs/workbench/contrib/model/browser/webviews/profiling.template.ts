/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { PROFILING_METADATA } from './profiling.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

/** The page of Profiling, from its TOML. */
export function getProfilingHtml(): string {
	return buildScaffoldHtml('profiling', PROFILING_METADATA.profiling, { title: 'Profiling', defaultModel: '' });
}
