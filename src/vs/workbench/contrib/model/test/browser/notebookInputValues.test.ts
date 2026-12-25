/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IModelInput } from '../../browser/common/model.types.js';
import { changedInputValues, notebookCellHash } from '../../browser/handlers/timeArrowNotebook.js';

suite('Values of inputs changed in a notebook', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const inputs = new Map<string, IModelInput>(([
		{ id: 'place', label: 'Place', kind: 'text' },
		{ id: 'zoom', label: 'Zoom', kind: 'text' },
		{ id: 'style', label: 'Base Map', kind: 'select', options: [{ value: 'openstreetmap', label: 'OpenStreetMap' }, { value: 'dark', label: 'Dark' }, { value: 'positron', label: 'Positron' }] },
		{ id: 'library', label: 'Map Library', kind: 'select', options: [{ value: 'maplibre', label: 'MapLibre' }, { value: 'leaflet', label: 'Leaflet' }] },
		{ id: 'labels', label: 'Labels', kind: 'checkbox' },
	] as IModelInput[]).map(input => [input.id, input]));
	const values = new Map([['place', 'Trinity "Great" Court'], ['zoom', '12'], ['style', 'positron'], ['library', 'leaflet'], ['labels', 'yes']]);
	const template = [
		'place = "{{place}}"',
		'{{?labels=yes}}labels = true',
		'{{?labels=no}}labels = false',
		'webmap(place; zoom = {{zoom}}, style = "{{style}}", library = "{{library}}")',
	].join('\n');
	const cell = [
		'place = "Trinity \\"Great\\" Court" #@param {type:"string"}',
		'labels = true #@param {type:"boolean"}',
		'webmap(place; zoom = 12, style = "positron", library = "leaflet")',
	].join('\n');

	/** The values changed in `cell` once `change` is made in it. */
	function changed(...change: [string, string][]): Record<string, string> | undefined {
		const code = change.reduce((text, [from, to]) => text.replace(from, () => to), cell);
		const found = changedInputValues(template, code, notebookCellHash(cell), inputs, values);
		return found && Object.fromEntries(found);
	}

	test('takes values changed, and nothing when more was changed', () => {
		assert.deepStrictEqual({
			options: changed(['"positron"', '"dark"'], ['"leaflet"', '"maplibre"']),
			number: changed(['zoom = 12', 'zoom = 9']),
			escaped: changed(['Trinity \\"Great\\" Court', 'The \\$5 \\"Mill\\"']),
			tickBox: changed(['labels = true', 'labels = false']),
			unknownOption: changed(['"positron"', '"satellite"']),
			codeToo: changed(['"positron"', '"dark"'], ['webmap(place;', 'webmap(place; height = 300,']),
			lineAdded: changed(['"positron"', '"dark"'], ['labels = true', 'x = 1\nlabels = true']),
			unchanged: changed(),
		}, {
			options: { style: 'dark', library: 'maplibre' },
			number: { zoom: '9' },
			escaped: { place: 'The $5 "Mill"' },
			tickBox: { labels: 'no' },
			unknownOption: undefined,
			codeToo: undefined,
			lineAdded: undefined,
			unchanged: undefined,
		});
	});
});
