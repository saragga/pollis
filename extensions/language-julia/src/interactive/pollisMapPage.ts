/// <reference lib="dom" />
// Pollis: a map of Pollis.webmap, or a viewer of Pollis.streetview, on a page of its own, which Pollis.jl writes and
// opens in Pollis' browser, in the Plots tab, or in the output of a cell of a Pluto notebook. The page loads MapLibre GL
// JS and Leaflet, with the plugins the map uses (and MapillaryJS for a viewer), and this script, which draws the map with
// drawMap, as notebook outputs do, and writes what the map shows as text, for screen readers and for agents that read the page.
import { OPEN_STREET_MAP, styleName } from './pollisBaseMap'
import { drawMap, MAP_CSS } from './pollisMapDraw'

declare global {
    interface Window {
        maplibregl?: unknown
        L?: unknown
        mapillary?: unknown
        PollisMap?: {
            draw(holder: HTMLElement, text: HTMLElement, spec: unknown): { remove(): void }
            output(holder: HTMLElement, text: HTMLElement, spec: unknown): { remove(): void }
        }
    }
}

/** A layer of a map as its JSON gives it: only what the text uses. */
interface LayerSpec {
    readonly name?: string
    readonly tiles?: string
    readonly flow?: unknown
    readonly maximum?: number
    readonly scan?: string
    readonly iiif?: string
    readonly attribution?: string
    readonly opacity?: number
    readonly side?: 'left' | 'right' | null
    readonly column?: string | null
    readonly years?: readonly string[]
    readonly data?: { readonly features?: ReadonlyArray<{ readonly geometry?: { readonly type?: string } | null, readonly properties?: Record<string, unknown> | null }> }
}

/** A map as its JSON gives it: only what the text uses. */
interface MapSpec {
    readonly title?: string
    readonly style?: string
    readonly library?: string
    readonly use?: readonly string[]
    readonly grid?: { readonly code: string }
    readonly center?: readonly number[] | null
    readonly zoom?: number | null
    readonly year?: number
    readonly labels?: boolean
    readonly globe?: boolean
    readonly layers?: readonly LayerSpec[]
    readonly streetview?: { readonly image?: string, readonly map?: boolean }
    readonly picture?: { readonly url?: string, readonly name?: string, readonly attribution?: string }
}

/** The lines of text that say what the map shows: its title, base map, view, layers and viewer. */
function describe(spec: MapSpec): string[] {
    const lines: string[] = []
    if (spec.streetview) {
        lines.push(`A street-level viewer of Mapillary, opened on the image ${spec.streetview.image}` + (spec.streetview.map ? ', beside a map of Mapillary\'s coverage.' : '.'))
        if (!spec.streetview.map) {
            return lines
        }
    }
    if (spec.picture && !spec.streetview) {
        lines.push(`On the left, an image without coordinates, which can be moved and enlarged: ${spec.picture.name || spec.picture.url}` + (spec.picture.attribution ? `; ${spec.picture.attribution}.` : '.') + ' The map stands on the right.')
    }
    if (!spec.streetview && (spec.layers || []).some(layer => layer.side === 'left' || layer.side === 'right')) {
        lines.push('A line that can be dragged across the map, or moved with the arrow keys, divides it: the layers marked left show on its left, those marked right on its right, and the others on both sides.')
    }
    const style = styleName(spec)
    const library = spec.library === 'leaflet' ? 'Leaflet' : 'MapLibre'
    if (spec.grid) {
        lines.push(`No base map of the web: the map is in the grid ${spec.grid.code}, drawn by ${library}.`)
    } else if (!(spec.layers || []).some(layer => layer.iiif)) {
        lines.push((style === OPEN_STREET_MAP ? 'Base map: OpenStreetMap' : `Base map: OpenFreeMap, of OpenStreetMap data, style ${style}${spec.labels === false ? ', without its names and borders' : ''}`)
            + `${spec.globe ? ', on a globe that can be turned' : ''}, drawn by ${library}. Two lists on the map choose another base map and library.`)
    }
    lines.push(spec.center ? `Centre: longitude ${spec.center[0]}, latitude ${spec.center[1]}, zoom ${spec.zoom ?? 'not given'}.`
        : spec.streetview ? 'The map is centred on the image the viewer shows, and follows it.'
            : spec.layers && spec.layers.length ? 'The view fits the layers.' : 'The view shows the whole world.')
    ;(spec.layers || []).forEach((layer, index) => {
        const name = (layer.name || `Layer ${index + 1}`) + (layer.side === 'left' ? ' (left of the line)' : layer.side === 'right' ? ' (right of the line)' : '')
        if (layer.flow) {
            lines.push(`Layer ${name}: wind or a current, as moving lines coloured by speed, up to ${layer.maximum} m/s.`)
            return
        }
        if (layer.scan) {
            lines.push(`Layer ${name}: an image laid over the map, whose corners can be pulled; their longitudes and latitudes are in a box on the map.`)
            return
        }
        if (layer.iiif) {
            lines.push(`${name}: a scan that can be enlarged to its finest detail, from ${layer.iiif}` + (layer.attribution ? `; ${layer.attribution}.` : '.'))
            return
        }
        if (layer.tiles) {
            let host = layer.tiles
            try {
                host = new URL(layer.tiles.replace(/\{[^}]*\}/g, '0')).host
            } catch {
                // the address as it is
            }
            lines.push(`Layer ${name}: raster tiles from ${host}, opacity ${layer.opacity ?? 1}` + (layer.attribution ? `; ${layer.attribution}.` : '.'))
            return
        }
        const features = (layer.data && layer.data.features) || []
        const kinds = new Map<string, number>()
        features.forEach(f => {
            const kind = (f.geometry && f.geometry.type) || 'no geometry'
            kinds.set(kind, (kinds.get(kind) || 0) + 1)
        })
        const counts = [...kinds].map(([kind, n]) => `${n} ${kind}`).join(', ')
        let colour = ''
        if (layer.column) {
            const values = features.map(f => f.properties && f.properties[layer.column as string]).filter(v => v !== null && v !== undefined)
            const numbers = values.filter((v): v is number => typeof v === 'number')
            colour = values.length && numbers.length === values.length
                ? `, coloured by ${layer.column} from ${Math.min(...numbers)} to ${Math.max(...numbers)}`
                : `, coloured by ${layer.column}, ${new Set(values.map(String)).size} values`
        }
        let years = ''
        if (layer.years) {
            let first = Infinity, last = -Infinity
            features.forEach(f => layer.years!.forEach(key => {
                const year = f.properties && f.properties[key]
                if (typeof year === 'number') {
                    first = Math.min(first, year)
                    last = Math.max(last, year)
                }
            }))
            if (first <= last) {
                const opens = Math.min(last, Math.max(first, spec.year ?? first))
                const text = (year: number) => year < 0 ? `${-year} BCE` : `${year}`
                years = `, each shown in its years by a slider, which runs from ${text(first)} to ${text(last)} and opens on ${text(opens)}`
            }
        }
        lines.push(`Layer ${name}: ${features.length} features (${counts || 'none'})${colour}${years}.`)
    })
    return lines
}

/** Draws the map of `spec` in `holder`, and writes what it shows into `text`, under a heading of its title. */
function output(holder: HTMLElement, text: HTMLElement, spec: MapSpec): { remove(): void } {
    if (!document.getElementById('pollis-map-css')) {
        const style = document.createElement('style')
        style.id = 'pollis-map-css'
        style.textContent = MAP_CSS
        document.head.append(style)
    }
    const list = document.createElement('ul')
    const tell = (drawn: { style: string, library: string }) => list.replaceChildren(...describe({ ...spec, ...drawn }).map(line => {
        const item = document.createElement('li')
        item.textContent = line
        return item
    }))
    const heading = document.createElement('h1')
    heading.textContent = spec.title || (spec.streetview ? 'Street-Level Viewer' : 'Map')
    text.replaceChildren(heading, list)
    return drawMap(holder, spec, { maplibregl: window.maplibregl, L: window.L, mapillary: window.mapillary }, true, tell)
}

/** Draws the map of `spec` on a page of its own, which takes the map's title. */
function draw(holder: HTMLElement, text: HTMLElement, spec: MapSpec): { remove(): void } {
    document.title = spec.title || (spec.streetview ? 'Street-Level Viewer' : 'Map')
    return output(holder, text, spec)
}

window.PollisMap = { draw, output }
