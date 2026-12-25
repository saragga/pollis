/// <reference lib="dom" />
// Pollis: the notebook renderer of maps of Pollis.webmap (application/vnd.pollis.map+json). It loads the libraries a map
// needs, MapLibre GL JS and Leaflet, with the plugins of Leaflet it uses, and MapillaryJS for a street-level viewer, from
// dist/libs, and draws each map with drawMap. The build copies them beside the renderer, as a notebook's page loads files
// only from the folder of a renderer's entry point.
import { drawMap, MAP_CSS, mapFiles, type MapChoices } from '../interactive/pollisMapDraw.js'

/** An output of a notebook cell, as the renderer API gives it: only what the renderer uses. */
interface OutputItem {
    readonly id: string
    json(): unknown
}

/** What the renderer API says of the notebook: only what the renderer uses. */
interface RendererContext {
    readonly workspace?: { readonly isTrusted: boolean }
}

declare global {
    interface Window {
        maplibregl?: unknown
        L?: unknown
        mapillary?: unknown
    }
}

/** The height of a map in a notebook output, in pixels: outputs have no height of their own. */
const MAP_HEIGHT = 480

const loading = new Map<string, Promise<void>>()

/** Adds an element that loads a file to the notebook's page, once. */
function load(file: string): Promise<void> {
    let done = loading.get(file)
    if (!done) {
        done = new Promise<void>((resolve, reject) => {
            const address = new URL(`./libs/${file}`, import.meta.url).href
            const element = file.endsWith('.css') ? Object.assign(document.createElement('link'), { rel: 'stylesheet', href: address })
                : Object.assign(document.createElement('script'), { src: address })
            element.onload = () => resolve()
            element.onerror = () => { loading.delete(file); reject(new Error(`Cannot load ${address}`)) }
            document.head.append(element)
        })
        loading.set(file, done)
    }
    return done
}

/** Loads the files of a map, the scripts one after the other, as each builds on those before it. */
async function loadFiles(spec: MapChoices): Promise<void> {
    if (!document.getElementById('pollis-map-css')) {
        document.head.append(Object.assign(document.createElement('style'), { id: 'pollis-map-css', textContent: MAP_CSS }))
    }
    const files = mapFiles(spec)
    await Promise.all(files.styles.map(load))
    for (const script of files.scripts) {
        await load(script)
    }
}

export function activate(context: RendererContext) {
    const maps = new Map<string, { remove(): void }>()
    const dispose = (id: string) => {
        maps.get(id)?.remove()
        maps.delete(id)
    }
    return {
        async renderOutputItem(item: OutputItem, element: HTMLElement) {
            dispose(item.id)
            element.replaceChildren()
            const spec = item.json() as MapChoices
            await loadFiles(spec)
            const holder = document.createElement('div')
            holder.className = 'pollis-map'
            holder.style.height = `${MAP_HEIGHT}px`
            element.append(holder)
            maps.set(item.id, drawMap(holder, spec, { maplibregl: window.maplibregl, L: window.L, mapillary: window.mapillary }, !!context.workspace?.isTrusted))
        },
        disposeOutputItem(id?: string) {
            if (id) {
                dispose(id)
            } else {
                [...maps.keys()].forEach(dispose)
            }
        },
    }
}
