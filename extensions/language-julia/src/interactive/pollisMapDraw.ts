// Pollis: a map of Pollis.webmap or Pollis.leaflet with the two choices its reader always has on it: the base map,
// OpenStreetMap's own or one of OpenFreeMap's styles, and the library that draws it, MapLibre GL JS or Leaflet. A map that
// needs what only one library has stays with it, and says why when the other is chosen.

import { DrawnMap, MAP_STYLES, OPEN_STREET_MAP, spareStyle, styleName } from './pollisBaseMap'
import { drawLeafletMap, LEAFLET_CSS } from './pollisLeaflet'
import { drawPollisMap, MAP_CSS as MAPLIBRE_CSS } from './pollisMap'

/** The look of a map, of either library. */
export const MAP_CSS = `${MAPLIBRE_CSS}${LEAFLET_CSS}
.pollis-map .pollis-map-choices { top: 10px; right: 52px; z-index: 4; max-width: 50%; padding: 4px 6px; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.pollis-map .pollis-map-choices select { max-width: 160px; font: 11px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #222; background: #ffffff; border: 1px solid #bbb; border-radius: 3px; }
.pollis-map .pollis-map-choices div { flex-basis: 100%; text-align: right; }
.pollis-map .pollis-map-choices code { font: 11px/1.4 ui-monospace, Menlo, Consolas, monospace; user-select: all; }
.pollis-map { container-type: inline-size; }
/* A narrow map, beside a panel or in a side bar: the choices on one line, the title under them, the legend above the credits */
@container (max-width: 540px) {
    .pollis-map .pollis-map-choices { left: 10px; max-width: none; justify-content: flex-start; }
    .pollis-map .pollis-map-choices select { flex: 1 1 0; min-width: 0; }
    .pollis-map .pollis-map-choices select:first-child { flex-grow: 1.5; }
    .pollis-map .pollis-map-choices div { text-align: left; }
    .pollis-map .pollis-map-title { top: 46px; max-width: calc(100% - 62px); box-sizing: border-box; padding: 4px 9px; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pollis-map .pollis-map-corners, .pollis-map .pollis-map-problem { top: 82px; max-width: calc(100% - 62px); box-sizing: border-box; }
    .pollis-map .pollis-map-legend { bottom: 56px; max-width: 65%; max-height: 45%; }
    .pollis-map .pollis-map-spare { z-index: 3; right: 10px; bottom: 56px; max-width: none; max-height: 60%; }
}
`

/** The libraries of the page: MapLibre GL JS and Leaflet, and MapillaryJS on a page of Pollis.streetview. */
export interface MapLibraries {
    readonly maplibregl: unknown
    readonly L: unknown
    readonly mapillary?: unknown
}

/** Of a map's JSON, only what the choice of its files, base map and library reads. */
export interface MapChoices {
    readonly library?: string
    readonly style?: string | null
    readonly labels?: boolean
    readonly globe?: boolean
    readonly use?: readonly string[]
    readonly grid?: unknown
    readonly own?: unknown
    readonly picture?: unknown
    readonly streetview?: { readonly map?: boolean }
    readonly layers?: ReadonlyArray<{ readonly years?: unknown, readonly side?: string | null, readonly flow?: unknown, readonly scan?: string, readonly iiif?: string }>
}

/** The stylesheets and scripts a map needs, in the order they load, as paths in the extension's `libs`. */
export function mapFiles(spec: MapChoices): { readonly styles: string[], readonly scripts: string[] } {
    const plugins = ['maplibre', ...(spec.use || [])].map(name => `leaflet/plugins/${name}/plugin`)
    const street = spec.streetview ? ['mapillary/mapillary'] : []
    return {
        styles: ['maplibre/maplibre-gl', 'leaflet/leaflet', ...plugins, ...street].map(file => `${file}.css`),
        scripts: ['maplibre/maplibre-gl', 'leaflet/leaflet', ...plugins, ...street].map(file => `${file}.js`),
    }
}

/** Why the map cannot be drawn with that library, or nothing when it can. */
function onlyOther(spec: MapChoices, library: string): string | undefined {
    const layers = spec.layers || []
    const needs = library === 'leaflet'
        ? spec.streetview ? 'the street-level viewer' : spec.picture ? 'an image beside the map' : spec.globe ? 'a globe'
            : layers.some(l => l.years) ? 'the slider of the years' : layers.some(l => l.side) ? 'the line dragged across the map' : ''
        : layers.some(l => l.flow) ? 'wind or currents' : layers.some(l => l.scan) ? 'a scan pulled by its corners' : layers.some(l => l.iiif) ? 'the deep zoom of a scan'
            : spec.grid ? 'a national grid' : spec.own || (spec.use || []).length ? 'a plugin of Leaflet' : ''
    return needs && `This map has ${needs}, which only ${library === 'leaflet' ? 'MapLibre' : 'Leaflet'} draws here.`
}

/** The options of Pollis.webmap or Pollis.leaflet that open the map as it was chosen, to be kept in the code of a panel or a notebook. */
function optionsText(spec: MapChoices, base: string, library: string): string {
    // OpenStreetMap's pictures hold the names of today
    const names = spec.labels === false && base === OPEN_STREET_MAP ? 'labels = true, ' : ''
    return `${names}style = ${JSON.stringify(base)}, library = "${library}"`
}

/** Draws a map in `holder`, with its two choices, and returns what removes it; `told` hears of the base map and library drawn. */
export function drawMap(holder: HTMLElement, spec: MapChoices, libraries: MapLibraries, trusted: boolean, told?: (drawn: { style: string, library: string }) => void): { remove(): void } {
    let library = spec.library === 'leaflet' ? 'leaflet' : 'maplibre'
    let base = styleName(spec)
    let spare = false
    let drawn: DrawnMap | undefined
    // a style of the map's own, given by its address, stays among the choices
    const address = MAP_STYLES[base] ? '' : base
    const bare = !!spec.grid || (spec.layers || []).some(l => l.iiif)
    const draw = () => {
        const state = drawn?.state()
        drawn?.remove()
        holder.replaceChildren()
        const style = spare ? spareStyle(spec) : base
        const host = { ...libraries, trusted, base: style, spare,
            lost: () => { spare = true; draw() }, again: () => { spare = false; draw() } }
        drawn = (library === 'leaflet' ? drawLeafletMap : drawPollisMap)(holder, { ...spec, ...state }, host as Parameters<typeof drawPollisMap>[2])
        told?.({ style, library })
        if (!spec.streetview || spec.streetview.map) {
            choices(style)
        }
    }
    const chosen = () => {
        spare = false
        draw()
        const line = holder.querySelector<HTMLElement>('.pollis-map-choices [role="status"]')
        line.insertAdjacentHTML('beforeend', 'To keep it, in the code: <code></code>')
        line.querySelector('code').textContent = optionsText(spec, base, library)
        line.hidden = false
    }
    const choices = (style: string) => {
        const option = (value: string, text: string, chosen: string) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${text}</option>`
        holder.insertAdjacentHTML('beforeend', `<div class="pollis-map-box pollis-map-choices"><select aria-label="Base Map" title="Base Map">
${bare ? option('none', 'No Base Map', 'none') : ''}${option(OPEN_STREET_MAP, 'OpenStreetMap', bare ? '' : style)}<optgroup label="OpenFreeMap">${['bright', 'positron', 'liberty', 'dark', 'fiord'].map(name => option(name, 'OpenFreeMap ' + name[0].toUpperCase() + name.slice(1), bare ? '' : style)).join('')}</optgroup>
${address ? option('address', 'Its Own Style', style === address ? 'address' : '') : ''}</select>
<select aria-label="Map Library" title="Map Library">${option('maplibre', 'MapLibre', library)}${option('leaflet', 'Leaflet', library)}</select><div role="status" hidden></div></div>`)
        const box = holder.lastElementChild
        const [bases, drawers] = Array.from(box.querySelectorAll('select'))
        const refuse = (select: HTMLSelectElement, value: string, why: string) => {
            select.value = value
            const line = box.querySelector('div')
            line.textContent = why
            line.hidden = false
        }
        bases.onchange = () => {
            if (bare) {
                refuse(bases, 'none', 'This map is of a scan or in a national grid, so it has no base map of the web.')
                return
            }
            base = bases.value === 'address' ? address : bases.value
            chosen()
        }
        drawers.onchange = () => {
            const why = onlyOther(spec, drawers.value)
            if (why) {
                refuse(drawers, library, why)
                return
            }
            library = drawers.value
            chosen()
        }
    }
    draw()
    return { remove() { drawn?.remove() } }
}
