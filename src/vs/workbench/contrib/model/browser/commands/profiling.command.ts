/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { PROFILING_METADATA } from '../webviews/profiling.data.js';
import { getProfilingHtml } from '../webviews/profiling.template.js';

/** The command that opens Profiling, from Explore > Automatic Text Transcription. */
export const PROFILING_COMMAND_ID = 'pollis.profiling';

/** Profiling, from Explore > Automatic Text Transcription: Seshat.jl's benchmark run on this computer, case by case. */
export const PROFILING_PANEL: IScaffoldPanel = {
	id: 'profiling',
	viewType: 'pollis.profiling',
	title: 'Profiling',
	data: PROFILING_METADATA.profiling,
	html: getProfilingHtml,
};
