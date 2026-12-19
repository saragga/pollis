/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { MIDI_METADATA } from './midi.data.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

export function getMidiHtml(): string {
	return buildScaffoldHtml('midi', MIDI_METADATA.midi, {
		title: 'MIDI Files',
		defaultModel: 'read',
	});
}
