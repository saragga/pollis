/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { COMPAREATRSYSTEMS_METADATA } from '../webviews/compareAtrSystems.data.js';
import { getCompareAtrSystemsHtml } from '../webviews/compareAtrSystems.template.js';

/** The command that opens Compare Text Recognition Systems, from Explore > Automatic Text Transcription and the Next Steps of Transcribe a Document. */
export const COMPARE_ATR_SYSTEMS_COMMAND_ID = 'pollis.compareAtrSystems';

/** Compare Text Recognition Systems, from Explore > Automatic Text Transcription: other text recognition systems measured on the pages Transcribe a Document read. */
export const COMPARE_ATR_SYSTEMS_PANEL: IScaffoldPanel = {
	id: 'compareAtrSystems',
	viewType: 'pollis.compareAtrSystems',
	title: 'Compare Text Recognition Systems',
	data: COMPAREATRSYSTEMS_METADATA.compareAtrSystems,
	html: getCompareAtrSystemsHtml,
};
