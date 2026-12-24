// POLLIS: the SVGs of the formulas typeset by Tectonic, in ~/.pollis/math/svg, each named by a hash of its formula, and
// the typesetting of those not there yet, by the hidden process of math_tools.jl (pollisHiddenJulia.ts). Shared by the
// documentation browser, the Markdown preview and the Markdown cells of notebooks.

import * as crypto from 'crypto'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as vscode from 'vscode'

/** The folder of the SVG of each formula typeset. */
const CACHE = path.join(os.homedir(), '.pollis', 'math', 'svg')
/** Changed when the way a formula is typeset changes, so that the SVGs made before are not used. */
const STYLE = '2'
/** How long to wait before asking again while the tools are installed, and how many times: about five minutes. */
const RETRY_MS = 10_000
const ATTEMPTS = 30
/** The most formulas the hidden process typesets at once. */
const MOST_AT_ONCE = 200

/** A formula to typeset. */
export interface Formula {
    readonly key: string
    readonly tex: string
    readonly display: boolean
    /** Whether its equations show no numbers, and its SVG says at what heights they go: those of a panel, which writes them. */
    readonly marks?: boolean
}

/** The formulas that could not be typeset in this session, not asked for again. */
const failed = new Set<string>()

export function formulaOf(tex: string, display: boolean, marks = false): Formula {
    const key = crypto
        .createHash('sha256')
        .update(`${STYLE}\0${display ? 'display' : 'inline'}\0${marks ? 'marks\0' : ''}${tex}`)
        .digest('hex')
        .slice(0, 32)
    return marks ? { key, tex, display, marks } : { key, tex, display }
}

/** The SVG of `formula` when it has been typeset, without the line break after it, which a page would show as a space. */
export function svgOf(formula: Formula): string | undefined {
    try {
        return fs.readFileSync(path.join(CACHE, `${formula.key}.svg`), 'utf8').trim()
    } catch {
        return undefined
    }
}

/** Whether `formula` is worth asking for: not typeset, nor failed in this session. */
export function toTypeset(formula: Formula): boolean {
    return !failed.has(formula.key) && !fs.existsSync(path.join(CACHE, `${formula.key}.svg`))
}

/** The formulas being typeset, each with whether it was. */
const pending = new Map<string, Promise<boolean>>()

/**
 * Typesets `formulas` into the cache, asking again while the hidden process installs its packages, until
 * `stillWanted` says they are not needed any more: the keys of those typeset. A formula already being typeset is
 * waited for, not asked for again; those that fail are not asked for again in this session.
 */
export async function typeset(formulas: readonly Formula[], stillWanted: () => boolean = () => true): Promise<string[]> {
    const unique = [...new Map(formulas.map((formula) => [formula.key, formula])).values()]
    const fresh = unique.filter((formula) => !pending.has(formula.key))
    if (fresh.length) {
        const parts = Array.from({ length: Math.ceil(fresh.length / MOST_AT_ONCE) }, (_, part) => fresh.slice(part * MOST_AT_ONCE, (part + 1) * MOST_AT_ONCE))
        const run = Promise.all(parts.map((part) => request(part, stillWanted))).then((keys) => keys.flat())
        for (const formula of fresh) {
            pending.set(formula.key, run.then((keys) => keys.includes(formula.key)))
        }
        void run.finally(() => fresh.forEach((formula) => pending.delete(formula.key)))
    }
    const done = await Promise.all(unique.map((formula) => pending.get(formula.key) ?? Promise.resolve(false)))
    return unique.filter((_, i) => done[i]).map((formula) => formula.key)
}

/** Asks the hidden process to typeset `formulas`: the keys of those typeset. */
async function request(formulas: readonly Formula[], stillWanted: () => boolean): Promise<string[]> {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const answer = await vscode.commands
            .executeCommand<{ error?: string; rendered?: string[]; failed?: string[] }>('language-julia.pollisMath', {
                op: 'render',
                dir: CACHE,
                formulas,
            })
            .then(
                (result) => result,
                () => undefined
            )
        if (answer?.error === 'installing') {
            await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
            if (!stillWanted()) {
                return []
            }
            continue
        }
        if (!answer || answer.error) {
            formulas.forEach((formula) => failed.add(formula.key))
            return []
        }
        answer.failed?.forEach((key) => failed.add(key))
        return answer.rendered ?? []
    }
    return []
}
