/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { COMPAREATRSYSTEMS_METADATA } from '../webviews/compareAtrSystems.data.js';
import { getCompareAtrSystemsHtml } from '../webviews/compareAtrSystems.template.js';

/** The command that opens Compare ATR Systems, from Explore > Transcription and the Next Steps of Transcribe a Document. */
export const COMPARE_ATR_SYSTEMS_COMMAND_ID = 'pollis.compareAtrSystems';

/** Compare ATR Systems, from Explore > Transcription: other ATR systems measured on the pages Transcribe a Document read. */
export const COMPARE_ATR_SYSTEMS_PANEL: IScaffoldPanel = {
	id: 'compareAtrSystems',
	viewType: 'pollis.compareAtrSystems',
	title: 'Compare ATR Systems',
	data: COMPAREATRSYSTEMS_METADATA.compareAtrSystems,
	html: getCompareAtrSystemsHtml,
};
