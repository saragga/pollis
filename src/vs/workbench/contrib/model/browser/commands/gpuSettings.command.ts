/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { CREDENTIALS } from '../common/credentials.js';
import { GPUSETTINGS_METADATA } from '../webviews/gpuSettings.data.js';
import { getGpuSettingsHtml } from '../webviews/gpuSettings.template.js';

/** The command that opens Tune GPU Settings, from Explore > Automatic Text Transcription. */
export const GPU_SETTINGS_COMMAND_ID = 'pollis.gpuSettings';

/** Tune GPU Settings, from Explore > Automatic Text Transcription: Seshat.jl timed on a GPU of another computer under each of its settings. */
export const GPUSETTINGS_PANEL: IScaffoldPanel = {
	id: 'gpuSettings',
	viewType: 'pollis.gpuSettings',
	title: 'Tune GPU Settings',
	data: GPUSETTINGS_METADATA.gpuSettings,
	html: getGpuSettingsHtml,
	apiKey: {
		label: 'Kaggle',
		noun: 'credentials',
		fields: [
			{ ...CREDENTIALS.kaggleUsername, prompt: 'Kaggle username', password: false },
			{ ...CREDENTIALS.kaggleKey, prompt: 'Kaggle API key' },
		],
	},
};
