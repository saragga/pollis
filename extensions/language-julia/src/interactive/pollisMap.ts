// Pollis: maps of Pollis.webmap (application/vnd.pollis.map+json), drawn with MapLibre GL JS in the plot pane and in
// notebook outputs: a base map, OpenStreetMap's own unless the map asks for another, and on it GeoJSON layers, each in one colour or coloured by a column, and layers of
// raster tiles (Pollis.tiles), with a legend, in which the layers of a map of several are shown or hidden, and the
// attributes of a feature on a click. Layers with years get a slider
// under the map, with Play, which shows the features of one year. A map can be drawn on a globe. Layers on the left or right of a line that the
// reader drags (a swipe) are drawn on two maps that move together, and an image without coordinates, such as an old map,
// can stand on the left of the map. A map of Pollis.streetview
// is a viewer of Mapillary's street-level images, drawn with MapillaryJS, alone or beside a map of Mapillary's coverage.

import { DrawnMap, hideNames, MAP_STYLES, MapHost, NOTICE_CSS, OPEN_STREET_MAP, showSpareNotice, watchTiles } from './pollisBaseMap'
import { attributesHtml, escapeHtml, legendHtml, readLayers, wireLegend } from './pollisMapLayers'

/** The look of a map's title, legend and popups, inside the element of class pollis-map that holds the map. */
export const MAP_CSS = `
.pollis-map { position: relative; overflow: hidden; }
.pollis-map .pollis-map-canvas { position: absolute; inset: 0; }
.pollis-map .pollis-map-box { position: absolute; z-index: 2; background: rgba(255, 255, 255, 0.92); color: #222;
    font: 12px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 6px 9px;
    border-radius: 4px; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); max-width: 40%; }
.pollis-map .pollis-map-title { top: 10px; left: 10px; font-size: 14px; font-weight: 600; }
.pollis-map .pollis-map-legend { bottom: 30px; right: 10px; max-height: 60%; overflow-y: auto; }
.pollis-map .pollis-map-legend-image { display: block; max-width: 100%; margin: 2px 0 4px; }
.pollis-map .pollis-map-legend-layer { margin: 2px 0 4px; font-weight: 600; }
.pollis-map label.pollis-map-legend-layer { display: block; cursor: pointer; }
.pollis-map label.pollis-map-legend-layer input { margin: 0 5px 0 0; vertical-align: -2px; }
.pollis-map .pollis-map-swatch { display: inline-block; width: 11px; height: 11px; margin-right: 5px;
    vertical-align: -1px; border-radius: 2px; }
.pollis-map .pollis-map-ramp { height: 9px; width: 140px; border-radius: 2px; }
.pollis-map .pollis-map-range { display: flex; justify-content: space-between; width: 140px; }
.pollis-map .pollis-map-timed { position: absolute; top: 0; left: 0; right: 0; bottom: 40px; overflow: hidden; }
.pollis-map .pollis-map-time { position: absolute; left: 0; right: 0; bottom: 0; height: 40px; box-sizing: border-box;
    display: flex; align-items: center; gap: 10px; padding: 0 12px; background: #ffffff; color: #222;
    font: 12px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; border-top: 1px solid #d0d0d0; }
.pollis-map .pollis-map-time button { flex: none; width: 56px; padding: 3px 0; font: inherit; color: #222;
    background: #f2f2f2; border: 1px solid #bbb; border-radius: 3px; cursor: pointer; }
.pollis-map .pollis-map-time input { flex: 1; min-width: 80px; margin: 0; }
.pollis-map .pollis-map-year { flex: none; min-width: 74px; font-size: 18px; font-weight: 600; text-align: right; }
.pollis-map .pollis-map-note { flex: 0 1 auto; min-width: 0; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pollis-map .maplibregl-popup-content { color: #222; }
.pollis-map .maplibregl-popup-content table { border-collapse: collapse; font-size: 12px; }
.pollis-map .maplibregl-popup-content td { padding: 1px 6px 1px 0; vertical-align: top; }
.pollis-map .maplibregl-popup-content td:first-child { color: #666; }
.pollis-map .maplibregl-popup-content .pollis-map-popup-image { display: block; max-width: 100%; max-height: 260px; margin: 0 auto 6px; }
.pollis-map .pollis-streetview { position: absolute; top: 0; bottom: 0; left: 0; width: 100%; }
.pollis-map .pollis-streetview-half { width: 55%; }
.pollis-map .pollis-streetview-map { position: absolute; top: 0; bottom: 0; right: 0; width: 45%; overflow: hidden;
    border-left: 2px solid #ffffff; }
.pollis-map .pollis-streetview-message { top: 10px; left: 10px; max-width: 80%; }
.pollis-map .pollis-streetview-marker { width: 0; height: 0; border-left: 8px solid transparent;
    border-right: 8px solid transparent; border-bottom: 20px solid #e15759; filter: drop-shadow(0 0 2px #ffffff); }
.pollis-map .pollis-map-right { clip-path: inset(0 0 0 50%); }
.pollis-map .pollis-map-swipe { position: absolute; top: 0; bottom: 0; left: 50%; width: 0; z-index: 3; }
.pollis-map .pollis-map-swipe-line { position: absolute; top: 0; bottom: 0; left: -6px; width: 12px; cursor: ew-resize; touch-action: none; }
.pollis-map .pollis-map-swipe-line::after { content: ''; position: absolute; top: 0; bottom: 0; left: 5px; width: 2px;
    background: #ffffff; box-shadow: 0 0 3px rgba(0, 0, 0, 0.6); }
.pollis-map .pollis-map-swipe-handle { position: absolute; top: 50%; left: -15px; width: 30px; height: 30px; margin-top: -15px;
    box-sizing: border-box; border-radius: 50%; background: #ffffff; color: #333; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    font: 16px/30px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; text-align: center; cursor: ew-resize; touch-action: none; }
.pollis-map .pollis-map-picture { position: absolute; top: 0; bottom: 0; left: 0; width: 50%; overflow: hidden; background: #f4f1ea; }
.pollis-map .pollis-map-beside { position: absolute; top: 0; bottom: 0; right: 0; width: 50%; overflow: hidden; border-left: 2px solid #ffffff; }
.pollis-map .pollis-map-caption { bottom: 10px; left: 10px; max-width: 80%; }
${NOTICE_CSS}`

/** The element that holds a map, of class pollis-map: only what the drawing uses of it. */
interface MapHolder {
    insertAdjacentHTML(position: 'beforeend', html: string): void
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly lastElementChild: any
}

/**
 * Draws a map of Pollis.webmap in `holder` with the MapLibre GL JS of the page, on the base map the host has chosen. A map
 * of Pollis.streetview is drawn with the MapillaryJS of the page.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function drawPollisMap(holder: MapHolder, spec: any, host: MapHost): DrawnMap {
    const { maplibregl, mapillary } = host
    const yearText = (y: number) => y < 0 ? -y + ' BCE' : String(y)
    const escape = escapeHtml
    const layers = readLayers(spec)
    // the layers shown: all, but those that Pollis.layer gives visible = false, until the reader ticks them in the legend
    const showing = layers.map(l => l.visible !== false)
    // the MapLibre layers drawn for each layer, with the map that draws them, which its box in the legend shows or hides
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const drawn: [any, string][][] = layers.map(() => [])
    // a street-level viewer: on its own, or on the left of a map of Mapillary's coverage
    const street = spec.streetview
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let viewer: any = null
    const say = (where: MapHolder, text: string) =>
        where.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-streetview-message">' + escape(text) + '</div>')
    // a move cancelled by the next one, as when the map is clicked again before the image opens, is no failure
    const failed = (where: MapHolder, id: string) => (error: { name?: string, message?: string }) =>
        error && error.name === 'CancelMapillaryError' || say(where, 'Mapillary cannot open the image ' + id + ': ' + (error && error.message || error))
    let area = holder
    if (street) {
        holder.insertAdjacentHTML('beforeend', '<div class="pollis-streetview' + (street.map ? ' pollis-streetview-half' : '') + '"></div>')
        const element = holder.lastElementChild
        if (!mapillary) {
            say(holder, 'MapillaryJS is not loaded in this page, so the street-level images cannot be shown.')
        } else if (!street.token) {
            say(holder, 'There is no Mapillary access token: set the Mapillary key, or give Pollis.streetview a token.')
        } else {
            viewer = new mapillary.Viewer({ accessToken: street.token, container: element, component: { cover: false } })
            viewer.moveTo(street.image).catch(failed(holder, street.image))
        }
        if (!street.map) {
            if (spec.title) {
                holder.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-title">' + escape(spec.title) + '</div>')
            }
            return { remove() { viewer?.remove() }, state: () => ({}) }
        }
        holder.insertAdjacentHTML('beforeend', '<div class="pollis-streetview-map"></div>')
        area = holder.lastElementChild
    }
    // a map in a tab not shown yet has no room for a box: it fits it when the tab gives it some
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fitWhenShown = (target: any, box: any, padding: number, maxZoom: number) => {
        const fit = () => {
            const container = target.getContainer()
            if (container.clientWidth <= 100 || container.clientHeight <= 100) {
                return false
            }
            target.fitBounds(box, { padding, maxZoom, duration: 0 })
            return true
        }
        if (!fit()) {
            const later = () => {
                if (fit()) {
                    target.off('resize', later)
                }
            }
            target.on('resize', later)
        }
    }
    // an image on the left of the map, such as an old map without coordinates, which can be moved and enlarged
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let picture: any = null
    if (spec.picture && !street) {
        holder.insertAdjacentHTML('beforeend', '<div class="pollis-map-picture"><div class="pollis-map-canvas"></div></div>')
        const pane = holder.lastElementChild
        picture = new maplibregl.Map({
            container: pane.firstElementChild,
            style: { version: 8, sources: {}, layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f4f1ea' } }] },
            center: [0, 0],
            zoom: 1,
            renderWorldCopies: false,
            attributionControl: false,
            canvasContextAttributes: { preserveDrawingBuffer: true },
        })
        picture.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
        const caption = [spec.picture.name, spec.picture.attribution].filter(text => text).map(escape).join('<br>')
        if (caption) {
            pane.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-caption">' + caption + '</div>')
        }
        const image = new Image()
        image.crossOrigin = 'anonymous'
        image.onload = () => {
            // the image lies on a box about the equator whose sides keep its proportions on the screen, in Web Mercator
            const ratio = image.naturalHeight / image.naturalWidth
            const half = Math.min(60, 75 / ratio)
            const lat = Math.atan(Math.sinh(half * ratio * Math.PI / 180)) * 180 / Math.PI
            const place = () => {
                picture.addSource('pollis-picture', { type: 'image', url: spec.picture.url, coordinates: [[-half, lat], [half, lat], [half, -lat], [-half, -lat]] })
                picture.addLayer({ id: 'pollis-picture', type: 'raster', source: 'pollis-picture', paint: { 'raster-fade-duration': 0 } })
                // the image can be enlarged to twice its own pixels
                const most = Math.log2(image.naturalWidth * 360 / (2 * half * 512)) + 1
                picture.setMaxZoom(most)
                fitWhenShown(picture, new maplibregl.LngLatBounds([-half, -lat], [half, lat]), 10, most)
            }
            if (picture.isStyleLoaded()) {
                place()
            } else {
                picture.once('load', place)
            }
        }
        image.onerror = () => say(pane, 'The image cannot be loaded: ' + spec.picture.url)
        image.src = spec.picture.url
        holder.insertAdjacentHTML('beforeend', '<div class="pollis-map-beside"></div>')
        area = holder.lastElementChild
    }
    // the layers with years, and the first and last year that they name
    const timed = layers.filter(l => !l.tiles && l.years)
    let first = Infinity, last = -Infinity
    timed.forEach(l => ((l.data && l.data.features) || []).forEach(f => l.years.forEach(key => {
        const y = f.properties ? f.properties[key] : null
        if (typeof y === 'number') {
            first = Math.min(first, Math.floor(y))
            last = Math.max(last, Math.ceil(y))
        }
    })))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let bar: any = null
    let year = 0
    if (first <= last) {
        year = Math.min(last, Math.max(first, Math.round(spec.year ?? first)))
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-time"><button type="button">Play</button>'
            + '<input type="range" aria-label="Year" step="1" min="' + first + '" max="' + last + '" value="' + year + '">'
            + '<span class="pollis-map-year"></span><span class="pollis-map-note"></span></div>')
        bar = area.lastElementChild
        // the map takes the space above the slider, with its boxes and controls
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-timed"></div>')
        area = area.lastElementChild
    }
    area.insertAdjacentHTML('beforeend', '<div class="pollis-map-canvas"></div>')
    const options = {
        style: MAP_STYLES[host.base] || host.base,
        center: spec.center || [0, 20],
        zoom: spec.zoom ?? 1,
        canvasContextAttributes: { preserveDrawingBuffer: true },
    }
    const map = new maplibregl.Map({ container: area.lastElementChild, ...options })
    if (spec.globe) {
        map.on('style.load', () => map.setProjection({ type: 'globe' }))
    }
    map.addControl(new maplibregl.NavigationControl(), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
    // layers on either side of a line that the reader drags: a second map over the first, shown right of the line,
    // and each map following the other's moves
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let right: any = null
    if (!street && layers.some(l => l.side === 'left' || l.side === 'right')) {
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-canvas pollis-map-right"></div>')
        const over = area.lastElementChild
        right = new maplibregl.Map({ container: over, ...options })
        if (spec.globe) {
            right.on('style.load', () => right.setProjection({ type: 'globe' }))
        }
        right.addControl(new maplibregl.NavigationControl(), 'top-right')
        right.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')
        let moving = false
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const follow = (from: any, to: any) => from.on('move', () => {
            if (moving) {
                return
            }
            moving = true
            to.jumpTo({ center: from.getCenter(), zoom: from.getZoom(), bearing: from.getBearing(), pitch: from.getPitch() })
            moving = false
        })
        follow(map, right)
        follow(right, map)
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-swipe"><div class="pollis-map-swipe-line"></div>'
            + '<div class="pollis-map-swipe-handle" role="slider" tabindex="0" aria-label="Swipe between the left and right layers" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">&#x2194;</div></div>')
        const swipe = area.lastElementChild
        let split = 50
        const cut = (percent: number) => {
            split = Math.min(100, Math.max(0, percent))
            swipe.style.left = split + '%'
            over.style.clipPath = 'inset(0 0 0 ' + split + '%)'
            swipe.lastElementChild.setAttribute('aria-valuenow', String(Math.round(split)))
        }
        for (const grip of [swipe.firstElementChild, swipe.lastElementChild]) {
            grip.onpointerdown = e => {
                grip.setPointerCapture(e.pointerId)
                e.preventDefault()
            }
            grip.onpointermove = e => {
                if (grip.hasPointerCapture(e.pointerId)) {
                    const box = swipe.parentElement.getBoundingClientRect()
                    cut((e.clientX - box.left) / box.width * 100)
                }
            }
        }
        swipe.lastElementChild.onkeydown = e => {
            const step = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : e.key === 'Home' ? -100 : e.key === 'End' ? 100 : 0
            if (step) {
                cut(split + step)
                e.preventDefault()
            }
        }
    }
    // OpenStreetMap's servers may not answer: the host then draws the map again on the spare
    let settled = false
    const watch = host.base === OPEN_STREET_MAP ? watchTiles(host.lost) : null
    if (watch) {
        map.on('dataloading', e => { if (e.sourceId === OPEN_STREET_MAP && e.tile) { watch.asked() } })
        map.on('data', e => { if (e.sourceId === OPEN_STREET_MAP && e.tile) { watch.came() } })
        map.on('error', e => { if (e.sourceId === OPEN_STREET_MAP) { watch.failed() } })
    } else if (host.spare) {
        const none = showSpareNotice(area, host.again)
        // with no base map at all, the layers are drawn on blank paper
        let blank = false
        map.on('error', () => {
            if (!blank && !map.isStyleLoaded() && !settled) {
                blank = true
                none()
                const paper = { version: 8, sources: {}, layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f4f1ea' } }] }
                map.setStyle(paper, { diff: false })
                right?.setStyle(paper, { diff: false })
            }
        })
    }
    if (spec.title) {
        area.insertAdjacentHTML('beforeend', '<div class="pollis-map-box pollis-map-title">' + escape(spec.title) + '</div>')
    }
    if (layers.length) {
        area.insertAdjacentHTML('beforeend', legendHtml(layers, showing))
        wireLegend(area.lastElementChild, layers, showing, i => {
            drawn[i].forEach(([target, id]) => target.setLayoutProperty(id, 'visibility', showing[i] ? 'visible' : 'none'))
            if (!showing[i]) {
                hover.remove()
            }
        })
    }
    // the box around every coordinate of the layers, which the map fits when it is given no centre
    let bounds = null
    const extend = c => {
        if (typeof c[0] === 'number') {
            bounds = bounds ? bounds.extend(c) : new maplibregl.LngLatBounds(c, c)
        } else {
            c.forEach(extend)
        }
    }
    layers.forEach(l => ((l.data && l.data.features) || []).forEach(f => f.geometry && f.geometry.coordinates && extend(f.geometry.coordinates)))
    // a feature is shown from its first year to its last, both included, and without end on a side with no year
    const inYear = l => ['all', ['<=', ['coalesce', ['get', l.years[0]], -1e9], year], ['>=', ['coalesce', ['get', l.years[1]], 1e9], year]]
    // the MapLibre layers whose filter follows the year: the layer of the map, and the filter of their geometries
    const filtered = []
    const hover = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let pinned: any = null
    let timer = null
    if (bar) {
        const button = bar.querySelector('button'), slider = bar.querySelector('input')
        const at = bar.querySelector('.pollis-map-year'), note = bar.querySelector('.pollis-map-note')
        // the years in which a feature appears, or is gone
        const changes = new Set<number>()
        timed.forEach(l => ((l.data && l.data.features) || []).forEach(f => {
            const start = f.properties ? f.properties[l.years[0]] : null
            const end = f.properties ? f.properties[l.years[1]] : null
            if (typeof start === 'number') {
                changes.add(start)
            }
            if (typeof end === 'number' && end < last) {
                changes.add(end + 1)
            }
        }))
        let drawn = null
        const show = () => {
            year = Number(slider.value)
            at.textContent = yearText(year)
            slider.setAttribute('aria-valuetext', yearText(year))
            const visible = [], counts = []
            timed.forEach(l => {
                const named = new Set<string>()
                ;((l.data && l.data.features) || []).forEach((f, i) => {
                    const p = f.properties || {}
                    if ((p[l.years[0]] ?? -1e9) <= year && (p[l.years[1]] ?? 1e9) >= year) {
                        visible.push(i)
                        named.add(String(l.column ? p[l.column] : i))
                    }
                })
                visible.push(';')
                counts.push(l.name + ': ' + named.size)
            })
            let changed = -Infinity
            changes.forEach(c => changed = c <= year ? Math.max(c, changed) : changed)
            note.textContent = counts.join(', ') + (isFinite(changed) ? '; last change in ' + yearText(changed) : '')
            note.title = note.textContent
            // most years change nothing, and a new filter makes the map redo its tiles
            const key = visible.join()
            if (key !== drawn) {
                drawn = key
                filtered.forEach(([target, id, l, kinds]) => target.setFilter(id, ['all', kinds, inYear(l)]))
                hover.remove()
                // the attributes held open belong to the year left
                if (pinned) {
                    pinned.remove()
                }
            }
        }
        const pause = () => {
            clearInterval(timer)
            timer = null
            button.textContent = 'Play'
        }
        button.onclick = () => {
            if (timer) {
                pause()
                return
            }
            if (Number(slider.value) >= last) {
                slider.value = first
                show()
            }
            button.textContent = 'Pause'
            timer = setInterval(() => {
                slider.value = Number(slider.value) + 1
                show()
                if (Number(slider.value) >= last) {
                    pause()
                }
            }, 120)
        }
        slider.oninput = show
        show()
    }
    // the layers that `keep` keeps, drawn on `target` once its base map is loaded
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const drawLayers = (target: any, keep: (layer: any) => boolean) => {
        const clickable = []
        const base = target.getStyle().layers
        // polygons go under the base map's labels, so place names stay readable
        const labels = (base.find(layer => layer.type === 'symbol') || {}).id
        if (spec.labels === false) {
            // without the names and borders of today, as a map of the past asks
            hideNames(target)
        }
        layers.forEach((l, i) => {
            if (!keep(l)) {
                return
            }
            const layout = { visibility: showing[i] ? 'visible' : 'none' }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const add = (definition: any, before?: string) => {
                target.addLayer({ ...definition, layout: { ...definition.layout, ...layout } }, before)
                drawn[i].push([target, definition.id])
            }
            const source = 'pollis-layer-' + i
            if (l.tiles) {
                // imagery goes under the base map's labels too, in the order of the layers
                target.addSource(source, { type: 'raster', tiles: [l.tiles], tileSize: l.tileSize || 256, maxzoom: l.maxzoom ?? 22, attribution: l.attribution || undefined })
                add({ id: source + '-raster', type: 'raster', source, paint: { 'raster-opacity': l.opacity ?? 1 } }, labels)
                return
            }
            const opacity = l.opacity ?? 0.6
            target.addSource(source, { type: 'geojson', data: l.data || { type: 'FeatureCollection', features: [] } })
            const follows = bar && l.years
            const is = (id: string, types: string[]) => {
                const kinds = ['in', ['geometry-type'], ['literal', types]]
                if (follows) {
                    filtered.push([target, source + id, l, kinds])
                    return ['all', kinds, inYear(l)]
                }
                return kinds
            }
            // neighbours of successive years are told apart by a dark line rather than by their colours alone
            const edge = follows && l.column
            add({ id: source + '-fill', type: 'fill', source, filter: is('-fill', ['Polygon', 'MultiPolygon']), paint: { 'fill-color': l.colour, 'fill-opacity': opacity } }, labels)
            add({ id: source + '-outline', type: 'line', source, filter: is('-outline', ['Polygon', 'MultiPolygon']), paint: { 'line-color': edge ? '#333333' : l.colour, 'line-width': edge ? 0.6 : 1 } }, labels)
            add({ id: source + '-line', type: 'line', source, filter: is('-line', ['LineString', 'MultiLineString']), paint: { 'line-color': l.colour, 'line-width': 2.5, 'line-opacity': Math.max(opacity, 0.8) } })
            add({ id: source + '-point', type: 'circle', source, filter: is('-point', ['Point', 'MultiPoint']), paint: { 'circle-color': l.colour, 'circle-radius': 5, 'circle-opacity': Math.max(opacity, 0.8), 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } })
            const drawnAs = [source + '-fill', source + '-line', source + '-point']
            clickable.push(...drawnAs)
            if (edge) {
                // pointing at a feature gives its value and years, unless a click holds its attributes open
                drawnAs.forEach(id => {
                    target.on('mousemove', id, e => {
                        if (pinned && pinned.isOpen()) {
                            return
                        }
                        const p = e.features[0].properties || {}
                        const from = p[l.years[0]], to = p[l.years[1]]
                        const span = typeof from === 'number' && typeof to === 'number' ? (from === to ? yearText(from) : yearText(from) + ' to ' + yearText(to))
                            : typeof from === 'number' ? 'from ' + yearText(from) : typeof to === 'number' ? 'until ' + yearText(to) : ''
                        hover.setLngLat(e.lngLat).setText([p[l.column] ?? '', span].filter(text => text !== '').join(', ')).addTo(target)
                    })
                    target.on('mouseleave', id, () => hover.remove())
                })
            }
        })
        clickable.forEach(id => {
            target.on('click', id, e => {
                hover.remove()
                // two layers shown at one place open one popup, that of the last
                if (pinned) {
                    pinned.remove()
                }
                pinned = new maplibregl.Popup({ maxWidth: '320px' }).setLngLat(e.lngLat)
                    .setHTML(attributesHtml(e.features[0].properties || {})).addTo(target)
                // once the picture has loaded, the popup is placed again for its height
                const picture = pinned.getElement().querySelector('img')
                if (picture) {
                    const opened = pinned
                    picture.addEventListener('load', () => { if (opened.isOpen()) { opened.setLngLat(e.lngLat) } })
                }
            })
            target.on('mouseenter', id, () => { target.getCanvas().style.cursor = 'pointer' })
            target.on('mouseleave', id, () => { target.getCanvas().style.cursor = '' })
        })
    }
    map.on('load', () => {
        drawLayers(map, l => l.side !== 'right')
        if (!spec.center && bounds && !viewer) {
            fitWhenShown(map, bounds, 40, 15)
        }
        settled = true
        if (viewer) {
            // Mapillary's vector tiles: its sequences as lines, and its images as dots from zoom 14
            map.addSource('mapillary', { type: 'vector', tiles: ['https://tiles.mapillary.com/maps/vtp/mly1_computed_public/2/{z}/{x}/{y}?access_token=' + encodeURIComponent(street.token)],
                minzoom: 6, maxzoom: 14, attribution: '© Mapillary' })
            map.addLayer({ id: 'mapillary-sequences', type: 'line', source: 'mapillary', 'source-layer': 'sequence',
                layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#05cb63', 'line-width': 2, 'line-opacity': 0.7 } })
            map.addLayer({ id: 'mapillary-images', type: 'circle', source: 'mapillary', 'source-layer': 'image', minzoom: 14,
                paint: { 'circle-color': '#05cb63', 'circle-radius': 3.5, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } })
            // a click opens the image clicked, or the first image of the sequence clicked
            map.on('click', e => {
                const near = [[e.point.x - 5, e.point.y - 5], [e.point.x + 5, e.point.y + 5]]
                const image = map.queryRenderedFeatures(near, { layers: ['mapillary-images'] })[0]
                const sequence = image ? null : map.queryRenderedFeatures(near, { layers: ['mapillary-sequences'] })[0]
                const id = image ? image.properties.id : sequence ? sequence.properties.image_id : null
                if (id !== null && id !== undefined) {
                    viewer.moveTo(String(id)).catch(failed(area, String(id)))
                }
            })
            map.on('mouseenter', 'mapillary-images', () => { map.getCanvas().style.cursor = 'pointer' })
            map.on('mouseleave', 'mapillary-images', () => { map.getCanvas().style.cursor = '' })
            map.on('mouseenter', 'mapillary-sequences', () => { map.getCanvas().style.cursor = 'pointer' })
            map.on('mouseleave', 'mapillary-sequences', () => { map.getCanvas().style.cursor = '' })
        }
    })
    if (viewer) {
        // a marker on the map follows the viewer as it walks, pointing where it looks
        const arrow = document.createElement('div')
        arrow.className = 'pollis-streetview-marker'
        const marker = new maplibregl.Marker({ element: arrow, rotationAlignment: 'map' })
        let placed = false
        viewer.on('image', e => {
            const at = [e.image.lngLat.lng, e.image.lngLat.lat]
            marker.setLngLat(at)
            if (!placed) {
                marker.addTo(map)
                map.jumpTo({ center: at, zoom: spec.zoom ?? 17 })
                placed = true
            } else {
                map.easeTo({ center: at, duration: 400 })
            }
        })
        viewer.on('bearing', e => marker.setRotation(e.bearing))
    }
    if (right) {
        right.on('load', () => drawLayers(right, l => l.side !== 'left'))
    }
    return {
        remove() { watch?.stop(); clearInterval(timer); viewer?.remove(); picture?.remove(); right?.remove(); map.remove() },
        state() {
            const at = map.getCenter()
            return { layers: (spec.layers || []).map((layer, i) => ({ ...layer, visible: showing[i] })), ...(bar ? { year } : {}),
                ...(settled && !viewer ? { center: [at.lng, at.lat], zoom: map.getZoom() } : {}) }
        },
    }
}
