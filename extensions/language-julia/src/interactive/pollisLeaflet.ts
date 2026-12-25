// Pollis: maps of Pollis.webmap drawn with Leaflet, which the reader or the map (`library` leaflet, as Pollis.leaflet gives)
// chooses, for what its plugins add. Those that come with Pollis are in libs/leaflet/plugins: the vector tiles of
// OpenFreeMap (maplibre), lines that move (ant-path), the height profile of a route (elevation), wind and currents
// (velocity), a scan laid over the map and pulled by its corners (distortable-image), the deep zoom of a library's scans
// (iiif), and maps in a national grid (proj4). A map can also bring the text of a plugin of its own.

import { DrawnMap, hideNames, MAP_STYLES, MapHost, OPEN_STREET_MAP, OPEN_STREET_MAP_TILES, showSpareNotice, watchTiles } from './pollisBaseMap'
import { attributesHtml, escapeHtml, legendHtml, MapLayer, readLayers, wireLegend } from './pollisMapLayers'

/** The look of what a map of Leaflet adds, inside the element of class pollis-map. */
export const LEAFLET_CSS = `
.pollis-map .pollis-map-canvas.leaflet-container { z-index: 0; background: #f4f1ea; font: 12px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
.pollis-map .leaflet-popup-content { margin: 10px 14px; color: #222; }
.pollis-map .leaflet-popup-content table { border-collapse: collapse; font-size: 12px; }
.pollis-map .leaflet-popup-content td { padding: 1px 6px 1px 0; vertical-align: top; }
.pollis-map .leaflet-popup-content td:first-child { color: #666; }
.pollis-map .leaflet-popup-content .pollis-map-popup-image { display: block; max-width: 100%; max-height: 260px; margin: 0 auto 6px; }
.pollis-map .pollis-map-over-profile { position: absolute; top: 0; left: 0; right: 0; bottom: 190px; overflow: hidden; }
.pollis-map .pollis-map-profile { position: absolute; left: 0; right: 0; bottom: 0; height: 190px; box-sizing: border-box; overflow: hidden;
    padding: 0 8px; background: #ffffff; color: #222; border-top: 1px solid #d0d0d0; }
.pollis-map .pollis-map-corners { top: 44px; left: 10px; }
.pollis-map .pollis-map-corners code:not([hidden]) { display: block; margin: 4px 0 0; font: 11px/1.4 ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; }
.pollis-map .pollis-map-corners button { padding: 2px 9px; font: inherit; color: #222; background: #f2f2f2; border: 1px solid #bbb; border-radius: 3px; cursor: pointer; }
.pollis-map .pollis-map-problem { top: 44px; left: 10px; border-left: 3px solid #b3261e; }
`

/** A map with a national grid: its EPSG code, its definition for proj4, the metres of a pixel at each level, and its corner. */
interface Grid {
    readonly code: string
    readonly definition: string
    readonly resolutions: readonly number[]
    readonly origin?: readonly number[] | null
}

/** The plugins a map brings: the texts of their scripts and stylesheets, and what starts them. */
interface OwnPlugins {
    readonly scripts?: readonly string[]
    readonly styles?: readonly string[]
    readonly start?: string
}

const loaded = new Set<string>()

/** Runs the scripts and adds the stylesheets of a map's own plugins to the page, each once. */
function loadOwn(own: OwnPlugins) {
    for (const [tag, texts] of [['style', own.styles || []], ['script', own.scripts || []]] as const) {
        for (const text of texts) {
            if (!loaded.has(text)) {
                loaded.add(text)
                const element = document.createElement(tag)
                element.textContent = text
                document.head.append(element)
            }
        }
    }
}

/** The corners of a scan as Julia writes them, clockwise from the top left, in longitude and latitude. */
function cornersText(corners: ReadonlyArray<{ lat: number, lng: number }>): string {
    // the plugin holds the bottom left before the bottom right
    return 'corners = [' + [corners[0], corners[1], corners[3], corners[2]].map(c => `(${c.lng.toFixed(5)}, ${c.lat.toFixed(5)})`).join(', ') + ']'
}

/**
 * Draws a map in `holder` with the Leaflet of the page and its plugins, on the base map the host has chosen.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function drawLeafletMap(holder: HTMLElement, spec: any, host: MapHost): DrawnMap {
    const { L } = host
    const layers = readLayers(spec)
    const showing = layers.map(l => l.visible !== false)
    const uses = (name: string) => (spec.use || []).includes(name)
    const flat = layers.some(l => l.iiif)
    const grid: Grid | undefined = spec.grid
    let area = holder
    let profile: Element | null = null
    if (uses('elevation')) {
        holder.insertAdjacentHTML('beforeend', '<div class="pollis-map-profile"></div><div class="pollis-map-over-profile"></div>')
        area = holder.lastElementChild as HTMLElement
        profile = area.previousElementSibling
    }
    area.insertAdjacentHTML('beforeend', '<div class="pollis-map-canvas"></div>')
    const canvas = area.lastElementChild as HTMLElement
    let problems: Element | null = null
    const say = (text: string) => {
        if (!problems) {
            area.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-problem" role="status"></div>')
            problems = area.lastElementChild
        }
        const line = document.createElement('div')
        line.textContent = text
        problems.append(line)
    }
    const crs = flat ? L.CRS.Simple : !grid ? L.CRS.EPSG3857
        : new L.Proj.CRS(grid.code, grid.definition, { resolutions: grid.resolutions, ...(grid.origin ? { origin: grid.origin } : {}) })
    // Leaflet counts the levels of tiles of 256 pixels, MapLibre GL JS those of 512: a zoom shows the same width in both
    const level = flat || grid ? 0 : 1
    const zoom = spec.zoom ?? (flat || grid ? 0 : 1)
    const map = L.map(canvas, { crs, zoomControl: false, zoomSnap: Number.isInteger(zoom) ? 1 : 0,
        ...(flat ? { minZoom: -5 } : grid ? { minZoom: 0, maxZoom: grid.resolutions.length - 1 } : { maxZoom: 22 }) })
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank">Leaflet</a>')
    L.control.zoom({ position: 'topright' }).addTo(map)
    if (!flat) {
        L.control.scale({ imperial: false }).addTo(map)
    }
    map.setView(flat ? [0, 0] : spec.center ? [spec.center[1], spec.center[0]] : [20, 0], zoom + level)

    // the base map, which only the usual projection of web maps has
    let settled = false
    const watch = host.base === OPEN_STREET_MAP && !flat && !grid ? watchTiles(host.lost) : null
    if (watch) {
        L.tileLayer(OPEN_STREET_MAP_TILES.url, { maxNativeZoom: OPEN_STREET_MAP_TILES.maxzoom, maxZoom: 22, attribution: OPEN_STREET_MAP_TILES.attribution })
            .on('tileloadstart', () => watch.asked()).on('tileload', () => watch.came()).on('tileerror', () => watch.failed()).addTo(map)
    } else if (!flat && !grid) {
        const vector = L.maplibreGL({ style: MAP_STYLES[host.base] || host.base }).addTo(map).getMaplibreMap()
        if (spec.labels === false) {
            vector.on('load', () => hideNames(vector))
        }
        if (host.spare) {
            const none = showSpareNotice(area, host.again)
            vector.on('error', () => { if (!vector.isStyleLoaded()) { none() } })
        }
    }

    // the layers, each drawn once and shown or hidden by its box in the legend
    const drawn = layers.map((l, i) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let shown: any
        if (l.tiles) {
            const options = { attribution: l.attribution || undefined, opacity: l.opacity ?? 1, tileSize: l.tileSize || 256, maxNativeZoom: l.maxzoom ?? 22, maxZoom: 22,
                ...(l.tileSize === 512 && !grid ? { zoomOffset: -1 } : {}) }
            shown = L.tileLayer(l.tiles, options)
            if (/\{bbox/.test(l.tiles)) {
                // a request of a WMS: the box of the tile, in the metres of the map's projection
                shown.getTileUrl = (coords: { x: number, y: number, z: number, scaleBy(size: unknown): { add(size: unknown): unknown } }) => {
                    const size = shown.getTileSize()
                    const corner = coords.scaleBy(size)
                    const [a, b] = [corner, corner.add(size)].map(point => crs.transformation.untransform(point, crs.scale(coords.z)))
                    return l.tiles.replace(/\{bbox(-epsg-3857)?\}/g, [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)].join(','))
                }
            }
        } else if (l.flow) {
            shown = L.velocityLayer({ data: l.flow, displayValues: true, minVelocity: 0, maxVelocity: l.maximum, colorScale: l.scale, velocityScale: 0.01, opacity: 0.97,
                displayOptions: { velocityType: l.name, position: 'bottomleft', emptyString: l.name + ': no value here', angleConvention: 'bearingCW', speedUnit: 'm/s', directionString: 'Towards', speedString: 'Speed' } })
        } else if (l.scan) {
            const corners = l.corners ? l.corners.map(([lng, lat]) => L.latLng(lat, lng)) : null
            shown = L.distortableImageOverlay(l.scan, { crossOrigin: false, attribution: l.attribution || undefined, selected: true, height: Math.max(200, Math.round(canvas.clientHeight * 0.55)),
                ...(corners ? { corners: [corners[0], corners[1], corners[3], corners[2]] } : {}),
                actions: [L.DragAction, L.ScaleAction, L.DistortAction, L.RotateAction, L.OpacityAction, L.BorderAction, L.LockAction, L.RestoreAction] })
            area.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-corners">' + escapeHtml(l.name) + ': pull its corners to fit the map <button type="button">Copy Corners</button><code hidden></code></div>')
            const box = area.lastElementChild
            const text = box.querySelector('code'), button = box.querySelector('button')
            const tell = () => { if (shown.getCorners()) { text.textContent = cornersText(shown.getCorners()) } }
            shown.on('update', tell)
            // without corners the plugin places the image once it has loaded
            shown.on('add', () => {
                shown.setOpacity(l.opacity ?? 0.7)
                shown.getElement().addEventListener('load', () => setTimeout(tell))
            })
            button.onclick = () => {
                tell()
                // shown once asked for, as it would lie over the image
                text.hidden = false
                navigator.clipboard.writeText(text.textContent).then(() => { button.textContent = 'Copied' }, () => getSelection().selectAllChildren(text))
                setTimeout(() => { button.textContent = 'Copy Corners'; text.hidden = true }, 4000)
            }
        } else if (l.iiif) {
            shown = L.layerGroup()
            // the plugin says nothing when the address holds no image
            fetch(l.iiif).then(answer => answer.ok ? answer.json() : Promise.reject(new Error(String(answer.status)))).then(info => {
                if (!info.width || !info.height) {
                    throw new Error('it is not the info.json of an image')
                }
                // a library can take a while to cut the first parts of a scan
                area.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-corners" role="status">Loading the scan</div>')
                const waiting = area.lastElementChild
                shown.addLayer(L.tileLayer.iiif(l.iiif, { attribution: l.attribution ? escapeHtml(l.attribution) : undefined }).once('tileload', () => waiting.remove()))
            }).catch(error => say(`${l.name} cannot be read from ${l.iiif}: ${error.message}`))
        } else {
            const opacity = l.opacity ?? 0.6
            const moving = uses('ant-path')
            const still = matchMedia('(prefers-reduced-motion: reduce)').matches
            const isLine = feature => /LineString$/.test(feature.geometry?.type || '')
            const attributes = (feature, layer) => layer.bindPopup(attributesHtml(feature.properties || {}), { maxWidth: 320 })
            shown = L.geoJSON(l.data, {
                filter: feature => !(moving && isLine(feature)),
                style: feature => {
                    const colour = l.colourOf(feature.properties)
                    return isLine(feature) ? { color: colour, weight: 2.5, opacity: Math.max(opacity, 0.8) } : { color: colour, weight: 1, fillColor: colour, fillOpacity: opacity }
                },
                pointToLayer: (feature, at) => L.circleMarker(at, { radius: 5, color: '#ffffff', weight: 1, fillColor: l.colourOf(feature.properties), fillOpacity: Math.max(opacity, 0.8) }),
                onEachFeature: attributes,
            })
            if (moving) {
                for (const feature of l.data.features || []) {
                    if (isLine(feature)) {
                        const path = L.polyline.antPath(L.GeoJSON.coordsToLatLngs(feature.geometry.coordinates, feature.geometry.type === 'LineString' ? 0 : 1),
                            { color: l.colourOf(feature.properties), pulseColor: '#ffffff', weight: 4, opacity: 0.85, delay: 900, dashArray: [10, 22], paused: still })
                        attributes(feature, path)
                        shown.addLayer(path)
                    }
                }
            }
        }
        if (showing[i]) {
            shown.addTo(map)
        }
        return shown
    })
    if (spec.title) {
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-title">' + escapeHtml(spec.title) + '</div>')
    }
    if (layers.length && !flat) {
        area.insertAdjacentHTML('beforeend', legendHtml(layers, showing))
        wireLegend(area.lastElementChild, layers, showing, i => showing[i] ? drawn[i].addTo(map) : drawn[i].remove())
    }

    // the height profile of the lines whose points have a height, as their third number
    if (profile) {
        const high = layers.flatMap(l => (l.data?.features || []).filter(f => f.geometry?.type === 'LineString' && f.geometry.coordinates.every(c => typeof c[2] === 'number')))
        if (high.length) {
            // the plugin finds its place by a selector
            profile.id = 'pollis-map-profile-' + Math.random().toString(36).slice(2)
            // the plugin's own line, unseen over the layer's, only takes the pointer
            const heights = L.control.elevation({ detached: true, elevationDiv: '#' + profile.id, handlers: [L.Control.Elevation.Distance, L.Control.Elevation.Altitude],
                width: Math.max(300, holder.clientWidth - 16), height: 180, theme: 'lightblue-theme', time: false, slope: false, speed: false, hotline: false, edgeScale: false, distanceMarkers: false,
                almostOver: false, waypoints: false, wptLabels: false, wptIcons: false, legend: false, downloadLink: false, autofitBounds: false, closeBtn: false, collapsed: false, summary: 'inline',
                polyline: { color: '#c2410c', opacity: 0, weight: 8 } }).addTo(map)
            heights.load(JSON.stringify({ type: 'FeatureCollection', features: [high[0]] }))
            if (high.length > 1) {
                say(`The profile is of the first of ${high.length} lines.`)
            }
        } else {
            say('No line has heights, so there is no profile: a point of a line needs its height as a third number.')
        }
    }

    // a map with no centre fits its features, once it has some room, as in a tab shown later
    const boxes = drawn.filter((shown, i) => layers[i].data && shown.getBounds().isValid()).map(shown => shown.getBounds())
    layers.forEach(l => l.corners && boxes.push(L.latLngBounds(l.corners.map(([lng, lat]) => [lat, lng]))))
    if (!flat && !spec.center) {
        layers.forEach(l => l.flow && boxes.push(L.latLngBounds([l.box[1], l.box[0]], [l.box[3], l.box[2]])))
    }
    const settle = () => {
        map.invalidateSize({ animate: false })
        if (!settled && canvas.clientWidth > 100 && canvas.clientHeight > 100) {
            settled = true
            if (!spec.center && boxes.length) {
                map.fitBounds(boxes.reduce((all, box) => all.extend(box), L.latLngBounds(boxes[0])), { padding: [40, 40], maxZoom: grid ? undefined : 16, animate: false })
            }
        }
    }
    const resized = new ResizeObserver(settle)
    resized.observe(canvas)
    settle()

    if (spec.own) {
        if (host.trusted) {
            try {
                loadOwn(spec.own)
                if (spec.own.start) {
                    new Function('map', 'L', 'layers', spec.own.start)(map, L, drawn)
                }
            } catch (error) {
                say('The plugin of this map failed: ' + (error && error.message || error))
            }
        } else {
            say('This map brings a plugin of its own, which runs only in a workspace that you trust.')
        }
    }
    return {
        remove() { watch?.stop(); resized.disconnect(); map.remove() },
        state() {
            const at = map.getCenter()
            return { layers: (spec.layers || []).map((layer: MapLayer, i: number) => ({ ...layer, visible: showing[i] })),
                ...(settled && !flat && !grid ? { center: [at.lng, at.lat], zoom: map.getZoom() - level } : {}) }
        },
    }
}
