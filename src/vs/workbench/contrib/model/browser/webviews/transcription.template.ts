/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { TRANSCRIPTION_METADATA } from './transcription.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getTranscriptionHtml(): string {
	return buildScaffoldHtml('transcription', TRANSCRIPTION_METADATA.transcription, { title: 'Transcription', defaultModel: '' });
}
