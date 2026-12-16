// Pollis: charts of PollisECharts.jl (application/vnd.pollis.echarts+json): the option of ECharts and the chart's
// height, drawn with the extension's own copy of ECharts (libs/echarts) in notebook outputs, by the renderer
// pollisEChartsRenderer, and in the Plots tab, by plots.ts; a chart in three dimensions with ECharts GL too
// (libs/echarts-gl), and a word cloud with echarts-wordcloud (libs/echarts-wordcloud), each loaded after ECharts. drawPollisEChart is put into the Plots tab's page as its source, so it uses
// nothing from outside its body.

/**
 * A chart of PollisECharts.jl: the option of ECharts, the chart's height in pixels, and whether it needs ECharts GL or
 * echarts-wordcloud.
 */
export interface PollisEChartSpec {
    readonly option: Record<string, unknown>
    readonly height?: number
    readonly gl?: boolean
    readonly wordcloud?: boolean
}

/** The part of ECharts a chart is drawn with. */
interface EChartsLike {
    init(element: HTMLElement, theme?: string): { setOption(option: unknown): void; resize(): void; dispose(): void }
}

/**
 * Draws the chart `spec` in `element` with `echarts`, in ECharts' dark theme when the page is dark, on a transparent
 * background, and redraws it at its new size when the element's size changes. Returns what removes the chart.
 */
export function drawPollisEChart(echarts: EChartsLike, element: HTMLElement, spec: PollisEChartSpec): { remove(): void } {
    const dark = document.body.classList.contains('vscode-dark') || document.body.classList.contains('vscode-high-contrast')
    const chart = echarts.init(element, dark ? 'dark' : undefined)
    // a log axis that sets no labels shows values from 0.001 to 99,999 as numbers, others as powers of ten (1e-8)
    for (const key of ['xAxis', 'yAxis']) {
        for (const axis of ([] as Record<string, unknown>[]).concat((spec.option[key] as Record<string, unknown>[]) ?? [])) {
            const label = (axis.axisLabel ?? {}) as Record<string, unknown>
            if (axis.type === 'log' && !label.formatter) {
                axis.axisLabel = Object.assign(label, {
                    formatter: (v: number) => (Math.abs(v) >= 1e-3 && Math.abs(v) < 1e5) || v === 0
                        ? v.toLocaleString('en') : v.toExponential(0).replace('+', ''),
                })
            }
        }
    }
    chart.setOption(Object.assign({ backgroundColor: 'transparent' }, spec.option))
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(element)
    return {
        remove() {
            observer.disconnect()
            chart.dispose()
        },
    }
}
