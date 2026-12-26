/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { buildScaffoldHtml } from './scaffoldParts.js';
import { WEATHER_METADATA } from './weather.data.js';

export function getWeatherHtml(): string {
	return buildScaffoldHtml('weather', WEATHER_METADATA.weather, {
		title: 'Weather Forecasts',
		defaultModel: 'gfs',
		decisionFirstColumn: 'Forecast',
	});
}
