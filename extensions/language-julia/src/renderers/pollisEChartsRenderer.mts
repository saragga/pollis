/// <reference lib="dom" />
// Pollis: the notebook renderer of charts of PollisECharts.jl (application/vnd.pollis.echarts+json). It loads ECharts
// from dist/libs/echarts the first time a chart is shown, ECharts GL from dist/libs/echarts-gl the first time a
// chart in three dimensions is, and echarts-wordcloud from dist/libs/echarts-wordcloud the first time a word cloud
// is, and draws each chart with drawPollisEChart. The build copies them beside the renderer, as a notebook's page
// loads files only from the folder of a renderer's entry point.
import { drawPollisEChart, PollisEChartSpec } from '../interactive/pollisECharts.js'

/** An output of a notebook cell, as the renderer API gives it: only what the renderer uses. */
interface OutputItem {
    readonly id: string
    json(): unknown
}

declare global {
    interface Window {
        echarts?: Parameters<typeof drawPollisEChart>[0]
    }
}

/** The height of a chart that does not give its own, in pixels: outputs have no height of their own. */
const CHART_HEIGHT = 400

/** The scripts loaded into the notebook's page, by their paths beside the renderer: each loaded once. */
const loading = new Map<string, Promise<void>>()

/** Loads the script at `path` into the notebook's page, once; `loaded` says whether it has defined what it should. */
function loadScript(path: string, loaded: () => boolean): Promise<void> {
    let promise = loading.get(path)
    if (!promise) {
        promise = new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = new URL(path, import.meta.url).href
            script.onload = () => loaded() ? resolve() : reject(new Error(`${path} loaded, but did not define what it should`))
            script.onerror = () => reject(new Error(`Cannot load ${script.src}`))
            document.head.append(script)
        })
        loading.set(path, promise)
    }
    return promise
}

/** Loads ECharts into the notebook's page, and ECharts GL and echarts-wordcloud after it when a chart needs them. */
async function loadECharts(spec: PollisEChartSpec): Promise<void> {
    await loadScript('./libs/echarts/echarts.min.js', () => !!window.echarts)
    if (spec.gl === true) {
        await loadScript('./libs/echarts-gl/echarts-gl.min.js', () => 'graphicGL' in (window.echarts ?? {}))
    }
    if (spec.wordcloud === true) {
        // echarts-wordcloud defines nothing of its own on echarts: it registers the series wordCloud
        await loadScript('./libs/echarts-wordcloud/echarts-wordcloud.min.js', () => !!window.echarts)
    }
}

export function activate() {
    const charts = new Map<string, { remove(): void }>()
    const dispose = (id: string) => {
        charts.get(id)?.remove()
        charts.delete(id)
    }
    return {
        async renderOutputItem(item: OutputItem, element: HTMLElement) {
            dispose(item.id)
            element.replaceChildren()
            const spec = item.json() as PollisEChartSpec
            await loadECharts(spec)
            const holder = document.createElement('div')
            holder.style.width = '100%'
            holder.style.height = `${spec.height ?? CHART_HEIGHT}px`
            element.append(holder)
            charts.set(item.id, drawPollisEChart(window.echarts!, holder, spec))
        },
        disposeOutputItem(id?: string) {
            if (id) {
                dispose(id)
            } else {
                [...charts.keys()].forEach(dispose)
            }
        },
    }
}
