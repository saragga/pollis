/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Map, beside a text input that holds a place or an area (`map` in the panel's TOML): it opens a map under the inputs, on
// which a click, or a marker dragged, writes the longitude and latitude of a place, and a rectangle drawn the west, south,
// east and north of an area. The fields stay the inputs: what is typed in them moves the map, and the code reads them as
// any other. Two lists on the map choose the base map, OpenStreetMap's own or OpenFreeMap's, and the library that draws it,
// MapLibre GL JS or Leaflet, whose copies the Julia extension holds. All are loaded only once a map is opened, and a page
// without such an input may load none. When the servers of OpenStreetMap do not answer, the map is drawn on OpenFreeMap's,
// with a notice that says so and why. The script deals with one kind of map: Leaflet's is given the functions it uses of
// MapLibre's (`leafletMap`).

import { dirname, joinPath } from '../../../../../base/common/resources.js';
import { FileAccess } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize } from '../../../../../nls.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import type { IModelInput, IScaffoldPanelData } from '../common/model.types.js';
import { panelSteps } from '../common/tomlPanelData.js';

/** The servers of the base maps: OpenStreetMap's tiles, and OpenFreeMap's style, tiles, letters and icons. */
export const MAP_SERVERS = 'https://tile.openstreetmap.org https://tiles.openfreemap.org';

/** The folder of the libraries the Julia extension comes with: MapLibre GL JS, and ECharts for the charts of live results. */
export function extensionLibraries(): URI {
	return joinPath(dirname(FileAccess.asFileUri('')), 'extensions', 'language-julia', 'libs');
}

/** The folders of MapLibre GL JS and Leaflet, which a page with a map input loads. */
export function mapLibraryFolders(): URI[] {
	return ['maplibre', 'leaflet'].map(folder => joinPath(extensionLibraries(), folder));
}

/** What a map input loads, in this order: MapLibre GL JS, Leaflet, and the plugin of Leaflet that draws OpenFreeMap's tiles. */
const MAP_FILES = ['maplibre/maplibre-gl', 'leaflet/leaflet', 'leaflet/plugins/maplibre/plugin'];

/** Whether an input of the panel, of any style, has a map beside it. */
export function hasMapInput(data: IScaffoldPanelData): boolean {
	const blocks = (data.sections ?? []).flatMap(section => [section, ...section.groups, ...section.groups.flatMap(group => group.cards)]).flatMap(part => part.blocks);
	return [data.inputs ?? [], ...panelSteps(data).map(step => step.inputs), ...blocks.map(block => block.inputs ?? [])].some(inputs => inputs.some(input => input.map));
}

function escaped(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The button Map beside the field of `input`. */
export function mapButtonHtml(input: IModelInput): string {
	const tip = input.map === 'area'
		? localize('mapInput.areaTip', "Draw the area on a map")
		: localize('mapInput.placeTip', "Choose the place on a map");
	return `<button type="button" class="input-action-btn map-input-btn${input.map === 'area' && !input.mapInputs?.length ? ' map-input-box' : ''}" data-input="${input.id}" aria-expanded="false" aria-controls="map-${input.id}" title="${escaped(tip)}">${localize('mapInput.map', "Map")}</button>`;
}

/** The map of `input`, closed, under the row of its field. */
export function mapPaneHtml(input: IModelInput): string {
	const addresses = (files: readonly string[], ending: string) => escaped(files.map(file => asWebviewUri(joinPath(extensionLibraries(), ...`${file}${ending}`.split('/'))).toString(true)).join(' '));
	const fields = input.mapInputs?.length ? input.mapInputs : [input.id];
	const area = input.map === 'area';
	const buttons = area
		? `<button type="button" class="map-input-draw" aria-pressed="false">${localize('mapInput.draw', "Draw a Rectangle")}</button><button type="button" class="map-input-take">${localize('mapInput.view', "Use This View")}</button>`
		: `<button type="button" class="map-input-take">${localize('mapInput.centre', "Use the Centre of the Map")}</button>`;
	return `\t\t<div class="map-input" id="map-${input.id}" role="group" aria-label="${escaped(localize('mapInput.name', "Map of {0}", input.label))}" data-input="${input.id}" data-map-shape="${area ? 'area' : 'place'}" data-fields="${fields.join(' ')}" data-scripts="${addresses(MAP_FILES, '.js')}" data-styles="${addresses(MAP_FILES.slice(0, 2), '.css')}" hidden>
			<div class="map-input-view">
				<div class="map-input-canvas"></div>
				<div class="map-input-choices">
					<select class="map-input-base" aria-label="${escaped(localize('mapInput.base', "Base Map"))}" title="${escaped(localize('mapInput.base', "Base Map"))}"><option value="osm">OpenStreetMap</option><option value="ofm">OpenFreeMap</option></select>
					<select class="map-input-library" aria-label="${escaped(localize('mapInput.library', "Map Library"))}" title="${escaped(localize('mapInput.library', "Map Library"))}"><option value="maplibre">MapLibre</option><option value="leaflet">Leaflet</option></select>
				</div>
			</div>
			<div class="map-input-notice" role="status" hidden><strong>${escaped(localize('mapInput.spare', "OpenStreetMap's map is not available now: this is OpenFreeMap's, of the same data."))}</strong> ${escaped(localize('mapInput.limits', "OpenStreetMap's servers are shared by everyone, run on donations, and promise no service. They ask every application to say who it is, as Pollis does, and may refuse one, or a computer, that asks for too much. Looking at maps is within the limits; downloading large areas, or keeping them for use without a connection, is not."))} <a href="https://operations.osmfoundation.org/policies/tiles/">${escaped(localize('mapInput.policy', "Tile Usage Policy"))}</a> <button type="button" class="map-input-again">${escaped(localize('mapInput.again', "Try OpenStreetMap Again"))}</button></div>
			<div class="map-input-bar">${buttons}<span class="map-input-status" role="status"></span></div>
		</div>`;
}

/** The styles of a map input. */
export const mapInputCss = `
		/* Not blue, as Choose... of another input may stand near it */
		.map-input-btn { color: var(--vscode-foreground); background: none; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); }
		.map-input-btn:hover, .map-input-btn[aria-expanded="true"] { background: var(--vscode-toolbar-hoverBackground); }
		.map-input-btn[aria-expanded="true"] { border-color: var(--vscode-focusBorder); }
		/* The four numbers of an area, or the two of a place, can be read in a row of many inputs, which breaks for them */
		.scaffold-inputs .form-row > .scaffold-input:has(.map-input-btn) { min-width: 260px; }
		.scaffold-inputs .form-row > .scaffold-input:has(.map-input-box) { min-width: 380px; }
		.map-input { margin: 0 0 14px 0; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 6px; overflow: hidden; }
		.map-input[hidden] { display: none; }
		.map-input-view { position: relative; }
		.map-input-canvas { height: 340px; }
		/* Leaflet numbers its panes up to 1000: they stay under the lists */
		.map-input-canvas.leaflet-container { z-index: 0; background: #f4f1ea; }
		.map-input-canvas.drawing .maplibregl-canvas-container, .map-input-canvas.drawing.leaflet-container { cursor: crosshair; }
		.map-input-canvas:not(.drawing)[data-shape="place"] .maplibregl-canvas-container, .map-input-canvas:not(.drawing)[data-shape="place"].leaflet-container { cursor: pointer; }
		.map-input-canvas .maplibregl-ctrl-attrib, .map-input-canvas .leaflet-control-attribution { color: #222222; }
		.map-input-canvas .maplibregl-ctrl-attrib a { color: #222222; }
		.map-input-canvas .leaflet-control a { color: #0b57d0; }
		.map-input-canvas .leaflet-bar a { color: #222222; }
		.map-input-choices { position: absolute; top: 10px; right: 50px; z-index: 1; display: flex; gap: 4px; }
		.map-input-choices select { padding: 2px 4px; font-size: 11px; color: #222222; background: #ffffff; border: 1px solid #bbbbbb; border-radius: 3px; }
		.map-input-notice { padding: 8px 10px; font-size: 12px; border-left: 3px solid #c2410c; }
		.map-input-notice[hidden] { display: none; }
		.map-input-notice button { padding: 2px 9px; font-size: 12px; color: var(--vscode-foreground); background: none; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 4px; cursor: pointer; }
		.map-input-corner { width: 12px; height: 12px; box-sizing: border-box; border: 2px solid #ffffff; border-radius: 50%; background: #c2410c; box-shadow: 0 0 3px rgba(0, 0, 0, 0.5); cursor: move; }
		.map-input-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 6px 10px; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.map-input-bar button { padding: 3px 10px; font-size: 12px; color: var(--vscode-foreground); background: none; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 4px; cursor: pointer; }
		.map-input-bar button:hover, .map-input-bar button[aria-pressed="true"] { background: var(--vscode-toolbar-hoverBackground); }
		.map-input-bar button[aria-pressed="true"] { border-color: var(--vscode-focusBorder); }
`;

/**
 * The script of the map inputs, inside that of the page, whose `inputRaw` and hidden inputs it reads: it gives
 * `refreshMapInput`, which the page calls for each map when its inputs change.
 */
export function mapInputJs(): string {
	// `</` cannot end the script element from inside a JSON text
	const text = JSON.stringify({
		place: localize('mapInput.placeHint', "Click the map, or drag the marker."),
		area: localize('mapInput.areaHint', "Drag a corner, or draw another rectangle."),
		drawing: localize('mapInput.drawing', "Drag across the map from one corner to the other. Escape cancels."),
		size: localize('mapInput.size', "About {0} by {1} km."),
		noPlace: localize('mapInput.noPlace', "The fields hold no longitude and latitude."),
		noArea: localize('mapInput.noArea', "The field holds no area, as west, south, east, north."),
		loading: localize('mapInput.loading', "Loading the map"),
		offline: localize('mapInput.offline', "No base map could be loaded: neither OpenStreetMap nor OpenFreeMap answers. Is this computer connected to the internet? The fields still take numbers."),
		failed: localize('mapInput.failed', "The map could not be shown on this computer. The fields still take numbers."),
		corner: localize('mapInput.corner', "Corner of the area"),
		marker: localize('mapInput.marker', "The place"),
	}).replace(/</g, '\\u003c');
	return `
		// ── Maps of the inputs ───────────────────────────────────────────────
		var MAP_TEXT = ${text};
		var OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
		var OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
		var OFM_STYLE = 'https://tiles.openfreemap.org/styles/bright';
		var mapLibraries = null;
		function loadMapLibraries(pane) {
			mapLibraries = mapLibraries || pane.dataset.scripts.split(' ').reduce(function(before, address) {
				return before.then(function() {
					return new Promise(function(resolve, reject) {
						var script = document.createElement('script');
						script.src = address;
						script.onload = resolve;
						script.onerror = function() { mapLibraries = null; reject(new Error(address)); };
						document.head.appendChild(script);
					});
				});
			}, Promise.resolve(pane.dataset.styles.split(' ').forEach(function(address) {
				var styles = document.createElement('link');
				styles.rel = 'stylesheet';
				styles.href = address;
				document.head.appendChild(styles);
			})));
			return mapLibraries;
		}
		// Calls \`lost\` when a tile fails and none comes in the second and a half after it, or none comes in the 12 seconds after the first is asked for
		function watchMapTiles(lost) {
			var slow = null, failing = null, done = false, any = false;
			function stop() { done = true; clearTimeout(slow); clearTimeout(failing); }
			function end() { if (!done) { stop(); lost(); } }
			return {
				asked: function() { if (!done && !any) { slow = slow || setTimeout(end, 12000); } },
				came: function() { any = true; clearTimeout(slow); clearTimeout(failing); failing = null; },
				failed: function() { if (!done) { failing = failing || setTimeout(end, 1500); } },
				stop: stop
			};
		}
		// A map of MapLibre GL JS, with the rectangle and the markers the inputs draw
		function maplibreMap(canvas, area, osm, watch, offline) {
			var maplibregl = window.maplibregl;
			var map = new maplibregl.Map({ container: canvas, style: osm ? { version: 8, sources: { osm: { type: 'raster', tiles: [OSM_TILES], tileSize: 256, maxzoom: 19, attribution: OSM_CREDIT } }, layers: [{ id: 'osm', type: 'raster', source: 'osm' }] } : OFM_STYLE,
				center: [0, 20], zoom: area ? 1 : 11, renderWorldCopies: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, boxZoom: !area });
			map.touchZoomRotate.disableRotation();
			map.keyboard.disableRotation();
			map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
			map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
			map.on('dataloading', function(e) { if (e.sourceId === 'osm' && e.tile) { watch.asked(); } });
			map.on('data', function(e) { if (e.sourceId === 'osm' && e.tile) { watch.came(); } });
			map.on('error', function(e) { if (e.sourceId === 'osm') { watch.failed(); } else if (!osm && !map.isStyleLoaded()) { offline(); } });
			var shape = boxShape(null);
			if (area) {
				map.on('load', function() {
					map.addSource('area', { type: 'geojson', data: shape });
					map.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': '#c2410c', 'fill-opacity': 0.15 } });
					map.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': '#c2410c', 'line-width': 2 } });
				});
			}
			map.setBox = function(box) { shape = boxShape(box); if (map.getSource('area')) { map.getSource('area').setData(shape); } };
			map.newMarker = function(element) { return new maplibregl.Marker(element ? { element: element, draggable: true } : { color: '#c2410c', draggable: true }).setLngLat([0, 0]); };
			return map;
		}
		// A map of Leaflet, with the functions and events of MapLibre GL JS that the inputs use. Leaflet counts the levels of
		// tiles of 256 pixels, MapLibre those of 512: its zoom is one more
		function leafletMap(canvas, area, osm, watch, offline) {
			var L = window.L;
			var map = L.map(canvas, { zoomControl: false, zoomSnap: 0, maxZoom: 23, boxZoom: !area, worldCopyJump: false, zoomAnimation: false }).setView([20, 0], area ? 2 : 12);
			map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
			L.control.zoom({ position: 'topright' }).addTo(map);
			L.control.scale({ imperial: false }).addTo(map);
			if (osm) {
				L.tileLayer(OSM_TILES, { maxNativeZoom: 19, maxZoom: 23, noWrap: true, attribution: OSM_CREDIT }).on('tileloadstart', watch.asked).on('tileload', watch.came).on('tileerror', watch.failed).addTo(map);
			} else {
				var vector = L.maplibreGL({ style: OFM_STYLE }).addTo(map).getMaplibreMap();
				vector.on('error', function() { if (!vector.isStyleLoaded()) { offline(); } });
			}
			var box = L.rectangle([[0, 0], [0, 0]], { color: '#c2410c', weight: 2, fillOpacity: 0.15, interactive: false });
			var size = new ResizeObserver(function() { map.invalidateSize({ animate: false }); });
			size.observe(canvas);
			var names = ['mousedown', 'mousemove', 'click', 'zoomend'];
			function at(place) { return Array.isArray(place) ? [place[1], place[0]] : [place.lat, place.lng]; }
			function bounds() {
				var view = map.getBounds();
				return { contains: function(place) { return view.contains(at(place)); }, getSouthWest: function() { return view.getSouthWest(); }, getNorthEast: function() { return view.getNorthEast(); } };
			}
			return {
				getZoom: function() { return map.getZoom() - 1; },
				getCenter: function() { return map.getCenter(); },
				getBounds: bounds,
				fitBounds: function(corners, options) { map.invalidateSize({ animate: false }); map.fitBounds(corners.map(at), { padding: [options.padding, options.padding], maxZoom: options.maxZoom + 1, animate: false }); },
				jumpTo: function(view) { map.setView(at(view.center), view.zoom === undefined ? map.getZoom() : view.zoom + 1, { animate: false }); },
				on: function(name, listener) {
					if (names.indexOf(name) < 0) { return; }
					map.on(name, function(e) {
						// Kept from moving under the rectangle, until the pointer is let go
						listener({ type: name, lngLat: e.latlng, point: e.containerPoint, originalEvent: e.originalEvent, preventDefault: function() {
							map.dragging.disable();
							window.addEventListener('mouseup', function() { map.dragging.enable(); }, { once: true });
						} });
					});
				},
				setBox: function(corners) { if (corners) { box.setBounds([[corners[1], corners[0]], [corners[3], corners[2]]]).addTo(map); } else { box.remove(); } },
				newMarker: function(element) {
					var body = element || document.createElement('div');
					if (!element) { body.innerHTML = '<svg width="27" height="41" viewBox="0 0 27 41" aria-hidden="true"><path fill="#c2410c" stroke="#ffffff" d="M13.5 40C9 30 1 21 1 13.5a12.5 12.5 0 0 1 25 0C26 21 18 30 13.5 40z"/><circle cx="13.5" cy="13.5" r="5" fill="#ffffff"/></svg>'; }
					var mark = L.marker([0, 0], { draggable: true, icon: L.divIcon({ className: '', html: body, iconSize: element ? [12, 12] : [27, 41], iconAnchor: element ? [6, 6] : [13.5, 40] }) });
					return {
						setLngLat: function(place) { mark.setLatLng(at(place)); return this; },
						getLngLat: function() { return mark.getLatLng(); },
						addTo: function() { mark.addTo(map); return this; },
						remove: function() { mark.remove(); },
						getElement: function() { return body; },
						on: function(name, listener) { mark.on(name, listener); }
					};
				},
				remove: function() { size.disconnect(); map.remove(); }
			};
		}
		function mapStatus(pane, text) { pane.querySelector('.map-input-status').textContent = text; }
		function isArea(pane) { return pane.dataset.mapShape === 'area'; }
		// The numbers the fields hold: longitude, latitude and, with a field for it, the zoom; or west, south, east and north. Null when they are none
		function mapNumbers(pane) {
			var ids = pane.dataset.fields.split(' ');
			var texts = ids.length > 1 ? ids.map(inputRaw) : inputRaw(ids[0]).trim().split(/[,;\\s]+/);
			var numbers = texts.map(function(text) { return String(text).trim() ? Number(text) : NaN; });
			if (isArea(pane)) {
				return numbers.length === 4 && numbers.every(isFinite) && numbers[0] < numbers[2] && numbers[1] < numbers[3]
					&& numbers[0] >= -180 && numbers[2] <= 180 && numbers[1] >= -90 && numbers[3] <= 90 ? numbers : null;
			}
			return numbers.length >= 2 && isFinite(numbers[0]) && isFinite(numbers[1]) && Math.abs(numbers[0]) <= 180 && Math.abs(numbers[1]) <= 90 ? numbers : null;
		}
		// Writes a text in the fields that change, as if typed; an empty text leaves its field as it is. The map stays where
		// it is meanwhile, as a longitude is written before its latitude
		function writeMapFields(pane, texts) {
			pane.mapWriting = true;
			var ids = pane.dataset.fields.split(' ');
			(ids.length > 1 ? texts : [texts.join(', ')]).forEach(function(text, index) {
				var field = ids[index] && document.getElementById('in-' + ids[index]);
				if (!field || !text || inputRaw(ids[index]) === text) { return; }
				field.value = text;
				field.dispatchEvent(new Event('input', { bubbles: true }));
			});
			pane.mapShown = null;
			showMapInput(pane, false);
			pane.mapWriting = false;
		}
		// A coordinate with the decimals a pixel of the map can tell apart
		function mapDegrees(pane, value) {
			var decimals = Math.min(6, Math.max(1, Math.ceil(Math.log10(512 * Math.pow(2, pane.map.getZoom()) / 360))));
			return String(Number(value.toFixed(decimals)));
		}
		function withinDegrees(value, most) { return Math.min(most, Math.max(-most, value)); }
		function writePlace(pane, at) { writeMapFields(pane, [mapDegrees(pane, withinDegrees(at.lng, 180)), mapDegrees(pane, withinDegrees(at.lat, 90))]); }
		function writeArea(pane, box) { writeMapFields(pane, box.map(function(value) { return mapDegrees(pane, value); })); }
		// The west, south, east and north of the box between two points of the map
		function boxBetween(a, b) {
			return [withinDegrees(Math.min(a.lng, b.lng), 180), withinDegrees(Math.min(a.lat, b.lat), 90), withinDegrees(Math.max(a.lng, b.lng), 180), withinDegrees(Math.max(a.lat, b.lat), 90)];
		}
		function boxCorners(box) { return [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]]; }
		function boxShape(box) {
			var corners = box ? boxCorners(box) : [];
			return { type: 'FeatureCollection', features: box ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [corners.concat([corners[0]])] } }] : [] };
		}
		function kilometres(value) { return value.toLocaleString('en', { maximumSignificantDigits: value < 1000 ? 2 : 3 }); }
		function areaText(box) {
			// Degrees of a great circle of the mean Earth, and, across, of the parallel through the middle
			var degree = Math.PI / 180 * 6371;
			return MAP_TEXT.size.replace('{0}', kilometres((box[2] - box[0]) * degree * Math.cos((box[1] + box[3]) / 2 * Math.PI / 180))).replace('{1}', kilometres((box[3] - box[1]) * degree));
		}
		// Moves the map without the move being taken for the reader's
		function moveMap(pane, move) {
			pane.mapOwnMove = true;
			move();
			pane.mapOwnMove = false;
		}
		function fitArea(pane, box) { moveMap(pane, function() { pane.map.fitBounds([[box[0], box[1]], [box[2], box[3]]], { padding: 30, maxZoom: 17, duration: 0 }); }); }
		// The rectangle, with its corners
		function showArea(pane, box) {
			pane.mapBox = box;
			pane.map.setBox(box);
			var corners = box ? boxCorners(box) : [];
			pane.mapMarks.forEach(function(mark, index) {
				if (box) { mark.setLngLat(corners[index]).addTo(pane.map); } else { mark.remove(); }
			});
		}
		// The map as the fields have it, moved to what is typed in them when it is out of view; \`first\`, once it is made
		function showMapInput(pane, first) {
			if (pane.mapDrawing) { return; }
			var numbers = mapNumbers(pane);
			var area = isArea(pane);
			if (!pane.mapOffline) { mapStatus(pane, !numbers ? (area ? MAP_TEXT.noArea : MAP_TEXT.noPlace) : area ? MAP_TEXT.area + ' ' + areaText(numbers) : MAP_TEXT.place); }
			var shown = JSON.stringify(numbers);
			if (!first && shown === pane.mapShown) { return; }
			pane.mapShown = shown;
			var view = pane.map.getBounds();
			if (area) {
				showArea(pane, numbers);
				if (numbers && !pane.mapWriting && (first || !view.contains([numbers[0], numbers[1]]) || !view.contains([numbers[2], numbers[3]]))) { fitArea(pane, numbers); }
				return;
			}
			if (!numbers) { pane.mapMarks[0].remove(); return; }
			var at = numbers.slice(0, 2);
			pane.mapMarks[0].setLngLat(at).addTo(pane.map);
			var zoom = isFinite(numbers[2]) && Math.abs(numbers[2] - pane.map.getZoom()) > 0.051 ? numbers[2] : null;
			if (!pane.mapWriting && (first || zoom !== null || !view.contains(at))) {
				moveMap(pane, function() { pane.map.jumpTo(zoom === null ? { center: at } : { center: at, zoom: zoom }); });
			}
		}
		function refreshMapInput(pane) {
			var field = document.getElementById('in-' + pane.dataset.input);
			var group = field && field.closest('.scaffold-input');
			pane.hidden = !pane.mapOpen || !!(group && group.hidden);
			if (pane.map && !pane.hidden) { showMapInput(pane, false); }
		}
		// Drawing on or off; off, the map shows what the fields hold again
		function setDrawing(pane, on) {
			pane.mapDrawing = on;
			pane.mapFrom = null;
			pane.querySelector('.map-input-draw').setAttribute('aria-pressed', String(on));
			pane.querySelector('.map-input-canvas').classList.toggle('drawing', on);
			if (on) { mapStatus(pane, MAP_TEXT.drawing); } else { writeMapFields(pane, []); }
		}
		function wireArea(pane) {
			var map = pane.map;
			pane.mapMarks = [0, 1, 2, 3].map(function(index) {
				var element = document.createElement('div');
				element.className = 'map-input-corner';
				var mark = map.newMarker(element);
				element.setAttribute('aria-label', MAP_TEXT.corner);
				// The corner across stays where it is; of the other two, one has its latitude and one its longitude
				mark.on('dragstart', function() { var across = boxCorners(pane.mapBox)[(index + 2) % 4]; pane.mapAcross = { lng: across[0], lat: across[1] }; });
				mark.on('drag', function() {
					var at = mark.getLngLat();
					pane.mapBox = boxBetween(at, pane.mapAcross);
					map.setBox(pane.mapBox);
					pane.mapMarks[index ^ 1].setLngLat([pane.mapAcross.lng, at.lat]);
					pane.mapMarks[3 - index].setLngLat([at.lng, pane.mapAcross.lat]);
					mapStatus(pane, areaText(pane.mapBox));
				});
				mark.on('dragend', function() { writeArea(pane, pane.mapBox); });
				return mark;
			});
			function begin(e) {
				if (!pane.mapDrawing && !(e.originalEvent.shiftKey && e.type === 'mousedown')) { return; }
				if (e.originalEvent.touches && e.originalEvent.touches.length > 1) { return; }
				// Keeps the map from moving under the rectangle
				e.preventDefault();
				if (!pane.mapDrawing) { setDrawing(pane, true); }
				pane.mapFrom = { at: e.lngLat, point: e.point };
			}
			function follow(e) {
				if (!pane.mapFrom) { return; }
				var box = boxBetween(pane.mapFrom.at, e.lngLat);
				pane.mapFrom.box = Math.abs(e.point.x - pane.mapFrom.point.x) > 4 && Math.abs(e.point.y - pane.mapFrom.point.y) > 4 ? box : null;
				showArea(pane, box);
				mapStatus(pane, areaText(box));
			}
			function end() {
				if (!pane.mapFrom) { return; }
				var box = pane.mapFrom.box;
				// A click draws nothing, and the next drag still does
				if (!box) { setDrawing(pane, false); setDrawing(pane, true); return; }
				setDrawing(pane, false);
				writeArea(pane, box);
			}
			map.on('mousedown', begin);
			map.on('touchstart', begin);
			map.on('mousemove', follow);
			map.on('touchmove', follow);
			// Let go outside the map too. The buttons and the window are wired once, for every map drawn in the pane
			pane.mapEnd = end;
			if (pane.mapWired) { return; }
			pane.mapWired = true;
			window.addEventListener('mouseup', function() { pane.mapEnd(); });
			window.addEventListener('touchend', function() { pane.mapEnd(); });
			pane.addEventListener('keydown', function(e) { if (e.key === 'Escape' && pane.mapDrawing) { e.preventDefault(); e.stopPropagation(); setDrawing(pane, false); } });
			pane.querySelector('.map-input-draw').addEventListener('click', function() { if (pane.map) { setDrawing(pane, !pane.mapDrawing); } });
			pane.querySelector('.map-input-take').addEventListener('click', function() {
				if (!pane.map) { return; }
				var view = pane.map.getBounds();
				if (pane.mapDrawing) { setDrawing(pane, false); }
				writeArea(pane, boxBetween(view.getSouthWest(), view.getNorthEast()));
			});
		}
		function wirePlace(pane) {
			var map = pane.map;
			var mark = map.newMarker();
			mark.getElement().setAttribute('aria-label', MAP_TEXT.marker);
			mark.on('dragend', function() { writePlace(pane, mark.getLngLat()); });
			pane.mapMarks = [mark];
			map.on('click', function(e) { if (!mark.getElement().contains(e.originalEvent.target)) { writePlace(pane, e.lngLat); } });
			map.on('zoomend', function() {
				if (pane.mapOwnMove || pane.dataset.fields.split(' ').length < 3) { return; }
				writeMapFields(pane, ['', '', String(Number(map.getZoom().toFixed(1)))]);
			});
			if (pane.mapWired) { return; }
			pane.mapWired = true;
			pane.querySelector('.map-input-take').addEventListener('click', function() { if (pane.map) { writePlace(pane, pane.map.getCenter()); } });
		}
		// The map drawn anew, on the base map and by the library chosen; \`spare\`, on OpenFreeMap because OpenStreetMap does not answer
		function drawMapInput(pane, spare) {
			var old = pane.map ? { center: pane.map.getCenter(), zoom: pane.map.getZoom() } : null;
			if (pane.mapDrawing) { setDrawing(pane, false); }
			clearMapInput(pane);
			var base = pane.querySelector('.map-input-base');
			if (spare) { base.value = 'ofm'; }
			pane.querySelector('.map-input-notice').hidden = !spare;
			var before = pane.querySelector('.map-input-canvas');
			var canvas = document.createElement('div');
			canvas.className = 'map-input-canvas';
			canvas.dataset.shape = pane.dataset.mapShape;
			before.replaceWith(canvas);
			pane.mapWatch = watchMapTiles(function() { drawMapInput(pane, true); });
			pane.mapOffline = false;
			var make = pane.querySelector('.map-input-library').value === 'leaflet' ? leafletMap : maplibreMap;
			pane.map = make(canvas, isArea(pane), base.value === 'osm', pane.mapWatch, function() { pane.mapOffline = true; mapStatus(pane, MAP_TEXT.offline); });
			if (isArea(pane)) { wireArea(pane); } else { wirePlace(pane); }
			// The view stays where it was, unless the fields are out of it
			if (old) { moveMap(pane, function() { pane.map.jumpTo(old); }); }
			pane.mapShown = null;
			showMapInput(pane, !old);
		}
		function clearMapInput(pane) {
			if (pane.mapWatch) { pane.mapWatch.stop(); }
			if (pane.map) { pane.map.remove(); }
			pane.map = null;
		}
		function makeMapInput(pane) {
			if (pane.mapLoading) { return; }
			pane.mapLoading = true;
			mapStatus(pane, MAP_TEXT.loading);
			function failed() {
				// Opened again, it tries again
				pane.mapLoading = false;
				clearMapInput(pane);
				mapStatus(pane, MAP_TEXT.failed);
			}
			function redraw(spare) { try { drawMapInput(pane, spare); } catch (error) { failed(); } }
			if (!pane.mapChoices) {
				pane.mapChoices = true;
				pane.querySelectorAll('.map-input-choices select').forEach(function(list) { list.addEventListener('change', function() {
					// Another library draws the spare map too, with its notice
					if (pane.mapLoading) { redraw(!pane.querySelector('.map-input-notice').hidden && !list.classList.contains('map-input-base')); }
				}); });
				pane.querySelector('.map-input-again').addEventListener('click', function() { pane.querySelector('.map-input-base').value = 'osm'; redraw(false); });
			}
			loadMapLibraries(pane).then(function() { redraw(false); }).catch(failed);
		}
		document.querySelectorAll('.map-input-btn').forEach(function(button) {
			var pane = document.getElementById('map-' + button.dataset.input);
			button.addEventListener('click', function() {
				pane.mapOpen = !pane.mapOpen;
				button.setAttribute('aria-expanded', String(pane.mapOpen));
				refreshMapInput(pane);
				if (pane.mapOpen && !pane.map) { makeMapInput(pane); }
			});
		});
`;
}
