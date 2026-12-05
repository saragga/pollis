// POLLIS: the formulas of Markdown, as markdown-it reads them, for the documentation browser, the Markdown preview and
// the Markdown cells of notebooks, which typeset them by Tectonic in place of KaTeX. An inline formula is $...$; a
// displayed one is $$ on lines of their own, as Julia's Markdown writes it, or $$...$$ on one line. This module runs
// both in the extension host and in a notebook's page, so it uses neither Node nor the VS Code API.

import type MarkdownIt from 'markdown-it'

/** Draws a formula as HTML; `env` is what markdown-it's `render` was given. */
export type FormulaRenderer = (tex: string, display: boolean, env: unknown) => string

export function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** The HTML of a typeset formula, its SVG, which is sized in em and set on the baseline. */
export function typesetHtml(svg: string, display: boolean): string {
    return display
        ? `<span class="pollis-math" style="display: block; margin: 0.8em 0; text-align: center; overflow-x: auto; overflow-y: hidden">${svg}</span>`
        : `<span class="pollis-math">${svg}</span>`
}

/** The HTML of a formula not typeset (yet): its LaTeX source, as the REPL shows it; `id` marks it to be filled in. */
export function sourceHtml(tex: string, display: boolean, id?: string): string {
    const source = `<code style="background: none; color: var(--vscode-terminal-ansiMagenta)">${escapeHtml(display ? `$$${tex}$$` : `$${tex}$`)}</code>`
    const mark = id === undefined ? '' : ` data-pollis-math="${escapeHtml(id)}"`
    return display
        ? `<span class="pollis-math"${mark} style="display: block; margin: 0.8em 0">${source}</span>`
        : `<span class="pollis-math"${mark}>${source}</span>`
}

/**
 * A formula within a line: $...$, not opened by a space, not closed after one, nor by a $ before a digit, as in $5 and
 * $10; or $$...$$, displayed.
 */
function mathInline(state: MarkdownIt.StateInline, silent: boolean): boolean {
    const src = state.src
    const start = state.pos
    if (src.charCodeAt(start) !== 0x24) {
        return false
    }
    if (src.charCodeAt(start + 1) === 0x24) {
        const close = src.indexOf('$$', start + 2)
        if (close < 0 || !src.slice(start + 2, close).trim()) {
            return false
        }
        if (!silent) {
            const token = state.push('math_inline_display', 'math', 0)
            token.content = src.slice(start + 2, close).trim()
            token.markup = '$$'
        }
        state.pos = close + 2
        return true
    }
    const first = src.charAt(start + 1)
    if (!first || /\s/.test(first)) {
        return false
    }
    let end = start + 1
    for (;;) {
        end = src.indexOf('$', end)
        if (end < 0) {
            return false
        }
        if (src.charAt(end - 1) !== '\\') {
            break
        }
        end++
    }
    if (/\s/.test(src.charAt(end - 1)) || /\d/.test(src.charAt(end + 1))) {
        return false
    }
    if (!silent) {
        const token = state.push('math_inline', 'math', 0)
        token.content = src.slice(start + 1, end)
        token.markup = '$'
    }
    state.pos = end + 1
    return true
}

/** A displayed formula: $$ at the start of a line, up to the line that ends with $$, or on one line, $$...$$. */
function mathBlock(state: MarkdownIt.StateBlock, startLine: number, endLine: number, silent: boolean): boolean {
    const begin = state.bMarks[startLine] + state.tShift[startLine]
    const lineEnd = state.eMarks[startLine]
    if (state.sCount[startLine] - state.blkIndent >= 4 || state.src.slice(begin, begin + 2) !== '$$') {
        return false
    }
    const firstLine = state.src.slice(begin + 2, lineEnd).trimEnd()
    let content: string | undefined
    let last = startLine
    if (firstLine.endsWith('$$')) {
        content = firstLine.slice(0, -2)
    } else {
        const lines = [firstLine]
        for (let line = startLine + 1; line < endLine; line++) {
            const text = state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]).trimEnd()
            if (text.endsWith('$$')) {
                lines.push(text.slice(0, -2))
                content = lines.join('\n')
                last = line
                break
            }
            lines.push(text)
        }
    }
    if (content === undefined || !content.trim()) {
        return false
    }
    if (silent) {
        return true
    }
    state.line = last + 1
    const token = state.push('math_block', 'math', 0)
    token.block = true
    token.content = content.trim()
    token.markup = '$$'
    token.map = [startLine, state.line]
    return true
}

/** A LaTeX environment on lines of its own, \begin{align} ... \end{align}, displayed, as Jupyter reads it. */
function mathEnvironment(state: MarkdownIt.StateBlock, startLine: number, endLine: number, silent: boolean): boolean {
    const first = state.src.slice(state.bMarks[startLine] + state.tShift[startLine], state.eMarks[startLine])
    const name = /^\\begin\{([A-Za-z]+\*?)\}/.exec(first)?.[1]
    if (!name || state.sCount[startLine] - state.blkIndent >= 4) {
        return false
    }
    const close = `\\end{${name}}`
    let last = -1
    for (let line = startLine; line < endLine; line++) {
        if (state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]).includes(close)) {
            last = line
            break
        }
    }
    if (last < 0) {
        return false
    }
    if (silent) {
        return true
    }
    const token = state.push('math_block', 'math', 0)
    token.block = true
    token.content = state.src.slice(state.bMarks[startLine] + state.tShift[startLine], state.eMarks[last]).trim()
    token.markup = '\\begin'
    token.map = [startLine, last + 1]
    state.line = last + 1
    return true
}

/** Adds the rules of formulas to `md`, each drawn by `render`: $...$, $$...$$, ```math fences and LaTeX environments. */
export function mathSyntax(md: MarkdownIt, render: FormulaRenderer) {
    md.inline.ruler.after('escape', 'math_inline', mathInline)
    md.block.ruler.after('blockquote', 'math_block', mathBlock, { alt: ['paragraph', 'reference', 'blockquote', 'list'] })
    md.block.ruler.after('math_block', 'math_environment', mathEnvironment, { alt: ['paragraph', 'reference', 'blockquote', 'list'] })
    const fence = md.renderer.rules.fence
    md.renderer.rules.fence = (tokens, idx, options, env, self) =>
        tokens[idx].info.trim() === 'math'
            ? render(tokens[idx].content.trim(), true, env) + '\n'
            : fence
              ? fence(tokens, idx, options, env, self)
              : self.renderToken(tokens, idx, options)
    md.renderer.rules.math_inline = (tokens, idx, _options, env) => render(tokens[idx].content, false, env)
    md.renderer.rules.math_inline_display = (tokens, idx, _options, env) => render(tokens[idx].content, true, env)
    md.renderer.rules.math_block = (tokens, idx, _options, env) => render(tokens[idx].content, true, env) + '\n'
}
