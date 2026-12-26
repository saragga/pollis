/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanel } from './scaffold.command.js';
import { WEATHER_METADATA } from '../webviews/weather.data.js';
import { getWeatherHtml } from '../webviews/weather.template.js';

export const WEATHER_PANEL: IScaffoldPanel = {
	id: 'weather',
	viewType: 'pollis.weather',
	title: 'Weather Forecasts',
	data: WEATHER_METADATA.weather,
	html: getWeatherHtml,
};
