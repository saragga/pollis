/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { TRANSCRIPTION_METADATA } from '../webviews/transcription.data.js';
import { getTranscriptionHtml } from '../webviews/transcription.template.js';

/** The command that opens Transcription, from Explore > Transcription > Transcribe a Document..., with some of its inputs set, by their ids, when given. */
export const TRANSCRIPTION_COMMAND_ID = 'pollis.transcription';

/** Transcription, from Explore > Transcription: a page read line by line, with Seshat.jl in the Julia REPL. */
export const TRANSCRIPTION_PANEL: IScaffoldPanel = {
	id: 'transcription',
	viewType: 'pollis.transcription',
	title: 'Transcription',
	data: TRANSCRIPTION_METADATA.transcription,
	html: getTranscriptionHtml,
};
