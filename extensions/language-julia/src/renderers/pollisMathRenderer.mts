/// <reference lib="dom" />
// Pollis: the formulas of the Markdown cells of notebooks, typeset by Tectonic in place of KaTeX. It extends VS Code's
// Markdown renderer: a formula whose SVG it has is drawn at once; any other is drawn as its LaTeX source, marked with
// an id, and asked for by message from the Julia extension (math/mathHost.ts), which answers with the SVGs, at once
// for those typeset before. Each answer is filled in where its id is, in the shadow roots of the cells, and kept for
// the next drawing of the cell.
import type MarkdownIt from 'markdown-it'
import { mathSyntax, sourceHtml, typesetHtml } from '../math/mathSyntax.js'

/** The renderer's context, as the notebook API gives it: only what this renderer uses. */
interface RendererContext {
    getRenderer(id: string): Promise<{ extendMarkdownIt(extend: (md: MarkdownIt) => void): void } | undefined>
    postMessage?(message: unknown): void
    onDidReceiveMessage?(listener: (message: unknown) => void): unknown
}

/** The SVG of each formula answered, by its display and source. */
const svgs = new Map<string, string>()
/** The formulas asked for and not answered yet, by the id of their place in a cell. */
const waiting = new Map<string, { readonly key: string; readonly display: boolean }>()
let asked: { id: string; tex: string; display: boolean }[] = []
let nextId = 0
let sending: ReturnType<typeof setTimeout> | undefined

function keyOf(tex: string, display: boolean): string {
    return `${display ? 'd' : 'i'}${tex}`
}

/** The shadow roots of the page, where the Markdown renderer draws the cells. */
function shadowRoots(): ShadowRoot[] {
    const roots: ShadowRoot[] = []
    document.querySelectorAll('*').forEach((element) => {
        if (element.shadowRoot) {
            roots.push(element.shadowRoot)
        }
    })
    return roots
}

/** Fills in the SVGs of an answer; an id without an SVG could not be typeset and stays as its source. */
function fill(message: unknown) {
    const results = (message as { type?: unknown; results?: unknown } | null)?.type === 'typeset' ? (message as { results: unknown }).results : undefined
    if (!Array.isArray(results)) {
        return
    }
    const html = new Map<string, string>()
    for (const result of results) {
        const formula = typeof result?.id === 'string' ? waiting.get(result.id) : undefined
        if (!formula) {
            continue
        }
        waiting.delete(result.id)
        if (typeof result.svg === 'string') {
            svgs.set(formula.key, result.svg)
            html.set(result.id, typesetHtml(result.svg, formula.display))
        }
    }
    if (!html.size) {
        return
    }
    for (const root of shadowRoots()) {
        root.querySelectorAll('[data-pollis-math]').forEach((element) => {
            const typeset = html.get(element.getAttribute('data-pollis-math') ?? '')
            if (typeset) {
                element.outerHTML = typeset
            }
        })
    }
}

export async function activate(ctx: RendererContext) {
    const markdown = await ctx.getRenderer('vscode.markdown-it-renderer')
    if (!markdown) {
        throw new Error(`Could not load 'vscode.markdown-it-renderer'`)
    }
    ctx.onDidReceiveMessage?.(fill)
    markdown.extendMarkdownIt((md) =>
        mathSyntax(md, (tex, display) => {
            const svg = svgs.get(keyOf(tex, display))
            if (svg) {
                return typesetHtml(svg, display)
            }
            const post = ctx.postMessage
            if (!post) {
                return sourceHtml(tex, display)
            }
            // Asked for once the cell is drawn: the answer is filled in where the id is
            const id = String(nextId++)
            waiting.set(id, { key: keyOf(tex, display), display })
            asked.push({ id, tex, display })
            sending ??= setTimeout(() => {
                sending = undefined
                post({ type: 'typeset', formulas: asked })
                asked = []
            }, 0)
            return sourceHtml(tex, display, id)
        })
    )
}
