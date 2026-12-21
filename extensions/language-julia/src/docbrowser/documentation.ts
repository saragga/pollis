// POLLIS: the documentation of Julia names, from the running REPL, for the hovers of the editor and of the panels'
// code, and for Ask Pollis.

import * as vscode from 'vscode'
import { onEvent, registerCommand } from '../utils'
import * as repl from '../interactive/repl'
import { hoverMarkdown, HoveredName, nameAt } from './hoverName'

/** A Julia name, with macros (@time) and qualified names (Base.sort!). */
const JULIA_NAME = /@?[A-Za-z_][\w!]*(?:\.[A-Za-z_][\w!]*)*/

/**
 * The documentation of `name` for Ask Pollis, from the REPL already running: a question is not a reason to start one.
 * Nothing unless the whole of `name` is a Julia name, since the REPL evaluates what it looks up, or when Julia has no
 * documentation for it. Cross-references become their text, as they lead nowhere in Ask Pollis.
 */
async function docOfName(name: string): Promise<string | undefined> {
    if (name.match(JULIA_NAME)?.[0] !== name || !repl.isConnected()) {
        return undefined
    }
    const doc = (await repl.getDocFromWord(name))?.trim()
    return doc && !doc.startsWith('No documentation found') ? doc.replace(/\[([^\]]+)\]\(@ref[^)]*\)/g, '$1') : undefined
}

/** How long a hover waits for the REPL, which cannot answer while it computes. */
const HOVER_WAIT_MS = 2000
/** The packages built into Pollis (PollisDB.PACKAGES), which the REPL loads for the first lookup of one of their names. */
const BUILT_IN_PACKAGES = new Set(['DuckDB', 'DBInterface', 'Tables'])
/** How long a hover of a name of a package built into Pollis waits: the first one waits for the REPL to load it. */
const BUILT_IN_WAIT_MS = 30000

/** Whether a lookup of a hover waits in the REPL: another would queue behind it. */
let hoverLookupWaits = false

/**
 * The documentation for a hover at `offset` of `code`, which runs after `earlier`, in the editor and in the code boxes
 * of the panels, from the REPL already running: a hover neither starts one nor loads a package, except one built into
 * Pollis. It gives up after `HOVER_WAIT_MS`, or `BUILT_IN_WAIT_MS` for a name of a package built into Pollis, and
 * until the REPL has answered the hovers after it show nothing.
 */
async function hoverDoc(
    code: string,
    offset: number,
    earlier = ''
): Promise<(HoveredName & { markdown: string }) | undefined> {
    if (hoverLookupWaits || !repl.isConnected()) {
        return undefined
    }
    const hovered = nameAt(code, offset, earlier)
    if (!hovered || hovered.name.match(JULIA_NAME)?.[0] !== hovered.name) {
        return undefined
    }
    // Help mode evaluates what comes before the last dot: of a.b.c it gets a.b, which runs code when a is an object
    if (hovered.name.split('.').length > 2) {
        return undefined
    }
    hoverLookupWaits = true
    const lookup = repl
        .getDocFromWord(hovered.name)
        // The REPL can close while it is asked
        .catch(() => undefined)
        .finally(() => {
            hoverLookupWaits = false
        })
    let timer: NodeJS.Timeout
    const answer = await Promise.race([
        lookup,
        new Promise<undefined>((resolve) => {
            timer = setTimeout(
                () => resolve(undefined),
                BUILT_IN_PACKAGES.has(hovered.name.split('.')[0]) ? BUILT_IN_WAIT_MS : HOVER_WAIT_MS
            )
        }),
    ])
    clearTimeout(timer)
    const markdown = answer && hoverMarkdown(answer)
    return markdown ? { ...hovered, markdown } : undefined
}

/** The hover of Julia code in the editor, and in the code cells of a notebook, whose cells before it are its earlier code. */
class DocumentationHoverProvider implements vscode.HoverProvider {
    async provideHover(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover | undefined> {
        let earlier = ''
        if (document.uri.scheme === 'vscode-notebook-cell') {
            for (const notebook of vscode.workspace.notebookDocuments) {
                const cells = notebook.getCells()
                const index = cells.findIndex((cell) => cell.document === document)
                if (index >= 0) {
                    earlier = cells
                        .slice(0, index)
                        .filter((cell) => cell.document.languageId === 'julia')
                        .map((cell) => cell.document.getText())
                        .join('\n')
                    break
                }
            }
        }
        const doc = await hoverDoc(document.getText(), document.offsetAt(position), earlier)
        return (
            doc &&
            new vscode.Hover(
                new vscode.MarkdownString(doc.markdown),
                new vscode.Range(document.positionAt(doc.start), document.positionAt(doc.end))
            )
        )
    }
}

export function activate(context: vscode.ExtensionContext) {
    context.subscriptions.push(
        registerCommand('language-julia.pollisDocOfName', docOfName),
        registerCommand('language-julia.pollisHoverDoc', hoverDoc),
        vscode.languages.registerHoverProvider('julia', new DocumentationHoverProvider()),
        onEvent(repl.onExit, () => {
            hoverLookupWaits = false
        })
    )
}
