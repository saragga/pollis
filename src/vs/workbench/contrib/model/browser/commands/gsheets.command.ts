/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { CREDENTIALS } from '../common/credentials.js';
import { GSHEETS_METADATA } from '../webviews/gsheets.data.js';
import { getGsheetsHtml } from '../webviews/gsheets.template.js';

/** Read, Edit and Write Google Sheets, from Compose > Spreadsheets Lab: Google Sheets through its web API, with PollisSpreadsheets.jl; the OAuth client of the user's Google Cloud project on the Credentials line */
export const GSHEETS_PANEL: IScaffoldPanel = {
	id: 'gsheets',
	viewType: 'pollis.gsheets',
	title: 'Read, Edit and Write Google Sheets',
	data: GSHEETS_METADATA.gsheets,
	html: () => getGsheetsHtml(GSHEETS_METADATA),
	apiKey: {
		label: 'Google Sheets',
		noun: 'credentials',
		fields: [
			{ ...CREDENTIALS.googleClientId, prompt: 'Google OAuth client ID (Desktop app), ending in .apps.googleusercontent.com', password: false },
			{ ...CREDENTIALS.googleClientSecret, prompt: 'Google OAuth client secret' },
		],
	},
};
