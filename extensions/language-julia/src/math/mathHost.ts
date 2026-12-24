// POLLIS: the formulas of the Markdown preview, where Learn More opens the wikis, and of the Markdown cells of
// notebooks, typeset by Tectonic in place of the KaTeX of markdown-math, whose grammars and settings stay.
// - The preview: `extendMarkdownIt`, which the Markdown extension calls as this extension contributes
//   `markdown.markdownItPlugins`, draws a formula typeset before from its SVG, and any other as its LaTeX source; once
//   the new formulas are typeset, the previews are drawn again.
// - Notebooks: the renderer pollisMathRenderer.mts asks for the SVGs of the formulas of a cell by message, and fills
//   them in as they come: at once those typeset before, the others once typeset.
// - The panels of Pollis: the command language-julia.pollisTypesetMath gives the SVGs of the formulas a panel's page
//   shows, as the text of a Wild panel has them: those typeset before, or all of them, once typeset.
// `markdown.math.enabled` turns both off: the formulas stay as their source.

import type MarkdownIt from 'markdown-it'
import * as vscode from 'vscode'
import { Formula, formulaOf, svgOf, toTypeset, typeset } from './mathCache'
import { mathSyntax, sourceHtml, typesetHtml } from './mathSyntax'

/** The id of the notebook renderer, as package.json contributes it. */
const RENDERER_ID = 'pollis-math-renderer'
/** How long the preview waits for more formulas before it asks for them: a preview is drawn again as one types. */
const PREVIEW_WAIT_MS = 300

/** The formulas of the previews not typeset yet, gathered to be asked for together. */
const previewWaiting = new Map<string, Formula>()
let previewTimer: NodeJS.Timeout | undefined

function enabled(): boolean {
    return vscode.workspace.getConfiguration('markdown').get<boolean>('math.enabled', true)
}

/** A formula of the preview: its SVG when typeset, else its source, and asked for. */
function previewFormula(tex: string, display: boolean): string {
    const formula = formulaOf(tex, display)
    const svg = svgOf(formula)
    if (svg) {
        return typesetHtml(svg, display)
    }
    if (toTypeset(formula)) {
        previewWaiting.set(formula.key, formula)
        previewTimer ??= setTimeout(typesetPreviews, PREVIEW_WAIT_MS)
    }
    return sourceHtml(tex, display)
}

/** Typesets the formulas the previews are waiting for, and draws the previews again if any were typeset. */
async function typesetPreviews() {
    previewTimer = undefined
    const formulas = [...previewWaiting.values()]
    previewWaiting.clear()
    if ((await typeset(formulas)).length) {
        await vscode.commands.executeCommand('markdown.preview.refresh')
    }
}

/** The plugin of the Markdown preview, as the Markdown extension asks for it. */
export function extendMarkdownIt(md: MarkdownIt): MarkdownIt {
    if (enabled()) {
        mathSyntax(md, previewFormula)
    }
    return md
}

/** A formula a notebook's page asks for, by the id the renderer gave it. */
interface AskedFormula {
    readonly id: string
    readonly tex: string
    readonly display: boolean
}

function askedFormulas(message: unknown): AskedFormula[] {
    if (typeof message !== 'object' || message === null || (message as { type?: unknown }).type !== 'typeset') {
        return []
    }
    const formulas = (message as { formulas?: unknown }).formulas
    return Array.isArray(formulas)
        ? formulas.filter(
              (formula): formula is AskedFormula =>
                  typeof formula?.id === 'string' && typeof formula?.tex === 'string' && typeof formula?.display === 'boolean'
          )
        : []
}

/** The formulas a panel of Pollis asks for, `{ tex, display, marks }` each, in its order; one of another shape is none. */
function panelFormulas(value: unknown): (Formula | undefined)[] {
    return Array.isArray(value)
        ? value.map((item) =>
              typeof item?.tex === 'string' && typeof item?.display === 'boolean' ? formulaOf(item.tex, item.display, item.marks === true) : undefined
          )
        : []
}

export function activate(context: vscode.ExtensionContext) {
    const messaging = vscode.notebooks.createRendererMessaging(RENDERER_ID)
    context.subscriptions.push(
        // The SVGs of the formulas of a panel's page, in their order, null for one not typeset: with `cachedOnly`
        // those typeset before, at once; else each typeset first, when it can be
        vscode.commands.registerCommand('language-julia.pollisTypesetMath', async (formulas: unknown, cachedOnly: unknown) => {
            const asked = panelFormulas(formulas)
            if (!enabled()) {
                return asked.map(() => null)
            }
            if (cachedOnly !== true) {
                const wanted = asked.filter((formula): formula is Formula => !!formula && toTypeset(formula))
                if (wanted.length) {
                    await typeset(wanted)
                }
            }
            return asked.map((formula) => (formula ? svgOf(formula) ?? null : null))
        }),
        vscode.workspace.onDidChangeConfiguration((event) => {
            if (event.affectsConfiguration('markdown.math')) {
                vscode.commands.executeCommand('markdown.api.reloadPlugins')
            }
        }),
        // The SVGs of the formulas a notebook's page asks for: at once those typeset, then the others, and an id
        // without an SVG for each that could not be typeset, which stays as its source
        messaging.onDidReceiveMessage(async ({ editor, message }) => {
            if (!enabled()) {
                return
            }
            const asked = askedFormulas(message).map((formula) => ({ id: formula.id, formula: formulaOf(formula.tex, formula.display) }))
            if (!asked.length) {
                return
            }
            const reply = (results: { id: string; svg?: string }[]) =>
                results.length && messaging.postMessage({ type: 'typeset', results }, editor)
            const ready = asked.map(({ id, formula }) => ({ id, formula, svg: svgOf(formula) }))
            reply(ready.filter((item) => item.svg).map(({ id, svg }) => ({ id, svg })))
            const missing = ready.filter((item) => !item.svg)
            const wanted = missing.filter((item) => toTypeset(item.formula))
            if (wanted.length) {
                await typeset(wanted.map((item) => item.formula))
            }
            reply(missing.map(({ id, formula }) => ({ id, svg: svgOf(formula) })))
        })
    )
}
