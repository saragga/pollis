// Pollis: the layers of a map of Pollis.webmap or Pollis.leaflet: the colour of each feature, the same in both, and what
// the legend shows of each layer.

/** A layer as the map's JSON gives it, with its name, its entry in the legend and its colours. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MapLayer = any

const palette = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac', '#b6992d', '#d37295']
const ramp = ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725']
const grey = '#999999'

export function escapeHtml(text: unknown): string {
    return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
}

/** The hue of a value comes from its text alone, so that a name keeps its colour from one map to another. */
function hueOf(value: string): string {
    let hash = 2166136261
    for (let i = 0; i < value.length; i++) {
        hash = Math.imul(hash ^ value.charCodeAt(i), 16777619) >>> 0
    }
    return 'hsl(' + hash % 360 + ',55%,' + (54 + (hash >>> 12) % 3 * 8) + '%)'
}

/** The colour of the scale at `t`, from 0 to 1. */
function rampAt(t: number): string {
    const at = Math.min(1, Math.max(0, t)) * (ramp.length - 1)
    const low = Math.min(ramp.length - 2, Math.floor(at))
    const part = (colour: string, i: number) => parseInt(colour.slice(1 + 2 * i, 3 + 2 * i), 16)
    return 'rgb(' + [0, 1, 2].map(i => Math.round(part(ramp[low], i) + (part(ramp[low + 1], i) - part(ramp[low], i)) * (at - low))).join(',') + ')'
}

/**
 * The layers of the map: each with `head` and `body`, its entry in the legend, `colour`, an expression of MapLibre GL JS,
 * and `colourOf`, the same colour of one feature's properties.
 */
export function readLayers(spec: { readonly layers?: readonly MapLayer[] }): MapLayer[] {
    return (spec.layers || []).map((layer, index) => {
        const features = (layer.data && layer.data.features) || []
        // a layer on one side of the swipe says which in the legend
        const name = (layer.name || 'Layer ' + (index + 1)) + (layer.side === 'left' ? ' (left)' : layer.side === 'right' ? ' (right)' : '')
        const scaleHtml = (low: number, high: number, unit = '') => {
            const format = (v: number) => Number(v.toPrecision(4)).toLocaleString() + unit
            return '<div class="pollis-map-ramp" style="background:linear-gradient(to right,' + ramp.join(',') + ')"></div>'
                + '<div class="pollis-map-range"><span>' + format(low) + '</span><span>' + format(high) + '</span></div>'
        }
        if (layer.flow) {
            // wind or a current, coloured by its speed
            return { ...layer, name, scale: ramp, head: escapeHtml(name), body: scaleHtml(0, layer.maximum, ' m/s') }
        }
        if (!layer.data) {
            // a layer of raster tiles or of an image: its name, and the image of its legend when the service gives one
            return { ...layer, name, head: escapeHtml(name),
                body: layer.legendImage ? '<img class="pollis-map-legend-image" alt="" src="' + escapeHtml(layer.legendImage) + '">' : '' }
        }
        const fixed = layer.color || palette[index % palette.length]
        if (!layer.column) {
            return { ...layer, name, colour: fixed, colourOf: () => fixed, head: '<span class="pollis-map-swatch" style="background:' + escapeHtml(fixed) + '"></span>' + escapeHtml(name), body: '', plain: true }
        }
        const heading = name.toLowerCase() === String(layer.column).toLowerCase() ? name : name + ': ' + layer.column
        const valueOf = properties => properties && properties[layer.column]
        const values = features.map(f => valueOf(f.properties)).filter(v => v !== null && v !== undefined)
        if (values.length && values.every(v => typeof v === 'number')) {
            const low = Math.min(...values), high = Math.max(...values)
            // a feature without a number in the column is grey, not the colour of 0
            const colour = ['case', ['==', ['typeof', ['get', layer.column]], 'number'],
                low === high ? ramp[2] : ['interpolate', ['linear'], ['get', layer.column], ...ramp.flatMap((c, i) => [low + (high - low) * i / (ramp.length - 1), c])],
                grey]
            const colourOf = properties => typeof valueOf(properties) !== 'number' ? grey : low === high ? ramp[2] : rampAt((valueOf(properties) - low) / (high - low))
            return { ...layer, name, colour, colourOf, head: escapeHtml(heading), body: scaleHtml(low, high) }
        }
        // the values in the order of their text, numbers within it as numbers (Day 2 before Day 10), when each gets a
        // colour; else the most common first, the first twelve with a colour each and the rest one grey
        const counts = new Map<string, number>()
        values.forEach(v => counts.set(String(v), (counts.get(String(v)) || 0) + 1))
        const categories = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))
        if (categories.length <= palette.length) {
            categories.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        }
        const among = (colours: Map<string, string>) => properties => colours.get(String(valueOf(properties))) || grey
        if (layer.years && categories.length > palette.length) {
            // a layer with years can hold hundreds of names, few of them in any one year: each gets a colour
            return { ...layer, name, colour: ['match', ['to-string', ['get', layer.column]], ...categories.flatMap(c => [c, hueOf(c)]), grey],
                colourOf: among(new Map(categories.map(c => [c, hueOf(c)]))),
                head: escapeHtml(heading), body: '<div>' + categories.length + ' values: point at one to read it</div>' }
        }
        const shown = categories.slice(0, palette.length)
        const colour = shown.length ? ['match', ['to-string', ['get', layer.column]], ...shown.flatMap((c, i) => [c, palette[i]]), grey] : grey
        const items = shown.map((c, i) => '<div><span class="pollis-map-swatch" style="background:' + palette[i] + '"></span>' + escapeHtml(c) + '</div>').join('')
            + (categories.length > shown.length ? '<div><span class="pollis-map-swatch" style="background:' + grey + '"></span>' + (categories.length - shown.length) + ' more</div>' : '')
        return { ...layer, name, colour, colourOf: among(new Map(shown.map((c, i) => [c, palette[i]]))), head: escapeHtml(heading), body: items }
    })
}

/** The table of a feature's attributes, in its popup: those with a value, and above them the picture of an attribute `image`. */
export function attributesHtml(properties: Record<string, unknown>): string {
    // an attribute image that is the address of a picture, such as a painting of the place, is drawn above the others
    const image = typeof properties.image === 'string' && /^https:\/\//.test(properties.image) ? properties.image : null
    const rows = Object.keys(properties).filter(k => !(k === 'image' && image) && properties[k] !== null && properties[k] !== undefined && properties[k] !== '')
        .map(k => '<tr><td>' + escapeHtml(k) + '</td><td>' + escapeHtml(properties[k]) + '</td></tr>').join('')
    return (image ? '<img class="pollis-map-popup-image" alt="" src="' + escapeHtml(image) + '">' : '') + '<table>' + (rows || '<tr><td>No attributes</td></tr>') + '</table>'
}

/** The legend: of a map of several layers, a box ticked for each layer shown, whose colours show under it. */
export function legendHtml(layers: readonly MapLayer[], showing: readonly boolean[]): string {
    if (layers.length === 1) {
        const l = layers[0]
        return '<div class="pollis-map-box pollis-map-legend"><div>' + (l.plain ? l.head : '<div class="pollis-map-legend-layer">' + l.head + '</div>') + l.body + '</div></div>'
    }
    return '<div class="pollis-map-box pollis-map-legend">' + layers.map((l, i) =>
        '<div><label class="pollis-map-legend-layer"><input type="checkbox"' + (showing[i] ? ' checked' : '') + '>' + l.head + '</label>'
        + '<div' + (showing[i] ? '' : ' hidden') + '>' + l.body + '</div></div>').join('') + '</div>'
}

/** Has the boxes of a legend of legendHtml write in `showing` the layers shown, and call `changed` for the layer clicked. */
export function wireLegend(legend: Element, layers: readonly MapLayer[], showing: boolean[], changed: (index: number) => void): void {
    if (layers.length < 2) {
        return
    }
    layers.forEach((_, i) => {
        const entry = legend.children[i]
        entry.querySelector('input').onchange = e => {
            showing[i] = (e.target as HTMLInputElement).checked
            ;(entry.lastElementChild as HTMLElement).hidden = !showing[i]
            changed(i)
        }
    })
}
