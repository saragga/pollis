/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { MIDI_METADATA } from '../webviews/midi.data.js';
import { getMidiHtml } from '../webviews/midi.template.js';

export const MIDI_PANEL: IScaffoldPanel = {
	id: 'midi',
	viewType: 'pollis.midi',
	title: 'MIDI Files',
	data: MIDI_METADATA.midi,
	html: getMidiHtml,
};
