/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { CREDENTIALS } from '../common/credentials.js';
import { REMOTECOMPUTING_METADATA } from '../webviews/remoteComputing.data.js';
import { getRemoteComputingHtml } from '../webviews/remoteComputing.template.js';

/** Remote Computing, from Explore: a Julia job run on another computer, by SSH, on Kaggle or in Google Colab, and its results brought back. */
export const REMOTECOMPUTING_PANEL: IScaffoldPanel = {
	id: 'remoteComputing',
	viewType: 'pollis.remoteComputing',
	title: 'Remote Computing',
	data: REMOTECOMPUTING_METADATA.remoteComputing,
	html: getRemoteComputingHtml,
	apiKey: {
		label: 'Kaggle',
		noun: 'credentials',
		fields: [
			{ ...CREDENTIALS.kaggleUsername, prompt: 'Kaggle username', password: false },
			{ ...CREDENTIALS.kaggleKey, prompt: 'Kaggle API key' },
		],
	},
};
