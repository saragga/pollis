// Pollis: the base maps of Pollis.webmap and Pollis.leaflet. OpenStreetMap's own map comes first, as the pictures of its
// tile servers, which show it to any application that says who it is and asks for no more than its reader looks at. When
// they do not answer, the map is drawn again on OpenFreeMap's, of the same data, with a notice that says so and why.

/** The style whose tiles are OpenStreetMap's own, the one a map has when it asks for no other. */
export const OPEN_STREET_MAP = 'openstreetmap'

/** The style of OpenFreeMap drawn when OpenStreetMap's servers do not answer: without names when the map hides them. */
export function spareStyle(spec: { readonly labels?: boolean }): string {
    return spec.labels === false ? 'positron' : 'bright'
}

/** What draws a map: the libraries of the page, and the base map chosen. */
export interface MapHost {
    /** MapLibre GL JS, Leaflet and MapillaryJS, which have no types here; MapillaryJS only on a page of Pollis.streetview. */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly maplibregl: any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly L: any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly mapillary?: any
    /** Whether the page may run the scripts a map brings. */
    readonly trusted: boolean
    /** The style of the base map, by name or address. */
    readonly base: string
    /** Whether that base map stands in for OpenStreetMap's, whose servers did not answer. */
    readonly spare: boolean
    /** Called when OpenStreetMap's servers do not answer. */
    lost(): void
    /** Tries them again. */
    again(): void
}

/** A map drawn: what removes it, and what its reader has changed, to draw it again as it is. */
export interface DrawnMap {
    remove(): void
    state(): { center?: number[], zoom?: number, year?: number, layers?: unknown[] }
}

/** Hides the names and borders of today on a map of MapLibre GL JS, as a map of the past asks. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function hideNames(map: any): void {
    map.getStyle().layers.forEach(layer => (layer.type === 'symbol' || layer['source-layer'] === 'boundary') && map.setLayoutProperty(layer.id, 'visibility', 'none'))
}

/** The tiles of OpenStreetMap's own map, their deepest level and the credit they ask for. */
export const OPEN_STREET_MAP_TILES = {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxzoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
}

/** The base maps by name: OpenStreetMap's, and its data as vector tiles of OpenFreeMap, which asks for no key. */
export const MAP_STYLES: Record<string, string | object> = {
    [OPEN_STREET_MAP]: {
        version: 8,
        sources: { [OPEN_STREET_MAP]: { type: 'raster', tiles: [OPEN_STREET_MAP_TILES.url], tileSize: 256, maxzoom: OPEN_STREET_MAP_TILES.maxzoom, attribution: OPEN_STREET_MAP_TILES.attribution } },
        layers: [{ id: OPEN_STREET_MAP, type: 'raster', source: OPEN_STREET_MAP }],
    },
    positron: 'https://tiles.openfreemap.org/styles/positron',
    bright: 'https://tiles.openfreemap.org/styles/bright',
    liberty: 'https://tiles.openfreemap.org/styles/liberty',
    dark: 'https://tiles.openfreemap.org/styles/dark',
    fiord: 'https://tiles.openfreemap.org/styles/fiord',
}

/** The style a map opens with: a map without names and borders of today cannot be OpenStreetMap's, whose pictures hold them. */
export function styleName(spec: { readonly style?: string | null, readonly labels?: boolean }): string {
    const name = spec.style || OPEN_STREET_MAP
    return name === OPEN_STREET_MAP && spec.labels === false ? 'positron' : name
}

/** What follows the tiles of a map: whether they are asked for, come or fail. */
export interface TileWatch {
    asked(): void
    came(): void
    failed(): void
    stop(): void
}

/**
 * Calls `lost` once the tiles do not come: one failed, and none came in the second and a half after it, or none came in
 * the 12 seconds after the first was asked for.
 */
export function watchTiles(lost: () => void): TileWatch {
    let slow: ReturnType<typeof setTimeout> | undefined
    let failing: ReturnType<typeof setTimeout> | undefined
    let done = false, any = false
    const stop = () => {
        done = true
        clearTimeout(slow)
        clearTimeout(failing)
    }
    const end = () => {
        if (!done) {
            stop()
            lost()
        }
    }
    return {
        asked() {
            if (!done && !any) {
                slow ??= setTimeout(end, 12000)
            }
        },
        came() {
            any = true
            clearTimeout(slow)
            clearTimeout(failing)
            failing = undefined
        },
        failed() {
            if (!done) {
                failing ??= setTimeout(end, 1500)
            }
        },
        stop,
    }
}

/** The look of the notice, inside the element of class pollis-map. */
export const NOTICE_CSS = `
.pollis-map .pollis-map-spare { bottom: 44px; left: 10px; max-width: min(420px, 50%); max-height: 60%; overflow-y: auto; border-left: 3px solid #c2410c; }
.pollis-map .pollis-map-spare summary { cursor: pointer; font-weight: 600; }
.pollis-map .pollis-map-spare p { margin: 5px 0; }
.pollis-map .pollis-map-spare a { color: #0b57d0; }
.pollis-map .pollis-map-spare button { padding: 2px 9px; font: inherit; color: #222; background: #f2f2f2; border: 1px solid #bbb; border-radius: 3px; cursor: pointer; }
`

/**
 * Puts in `area` the notice that the base map is not OpenStreetMap's, with the limits of the use of its servers and a
 * button that tries them again; gives what says instead that no base map could be loaded.
 */
export function showSpareNotice(area: { insertAdjacentHTML(position: 'beforeend', html: string): void, readonly lastElementChild: Element | null }, again: () => void): () => void {
    area.insertAdjacentHTML('beforeend', `<div class="pollis-map-box pollis-map-spare" role="status"><details open>
<summary>OpenStreetMap's map is not available now: this is OpenFreeMap's, of the same data.</summary>
<p>OpenStreetMap's servers are shared by everyone, run on donations, and promise no service. They ask every application to say who it is, as Pollis does, and may refuse one, or a computer, that asks for too much. Looking at maps is within the limits; downloading large areas, or keeping them for use without a connection, is not. <a href="https://operations.osmfoundation.org/policies/tiles/" target="_blank" rel="noopener">Tile Usage Policy</a></p>
</details><button type="button">Try OpenStreetMap Again</button></div>`)
    const box = area.lastElementChild
    box.querySelector('button').addEventListener('click', again)
    return () => {
        box.querySelector('summary').textContent = 'No base map could be loaded: neither OpenStreetMap nor OpenFreeMap answers. Is this computer connected to the internet?'
    }
}
