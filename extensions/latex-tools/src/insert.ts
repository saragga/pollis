/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Puts a symbol of the Symbols view where the cursor is: between dollar signs when it is a symbol of mathematics and
// the cursor is not in mathematics, in its script's command (\textlinb{...}) unless the cursor is in one, in the form
// unicode-math has when the document loads it; and adds to the preamble of the root file the packages and the fonts
// it needs, after the packages already there.

import * as fs from 'node:fs';
import * as vscode from 'vscode';
import { ISymbol, ISymbolSection } from './symbols';

/** The packages the classes of PollisTeX (pollis and pollisslides) load, in every style. */
const POLLIS_CLASS_PACKAGES = ['amsmath', 'fontspec', 'graphicx', 'xcolor', 'tikz', 'booktabs', 'hyperref', 'natbib'];

/** The styles of PollisTeX without unicode-math: only the Pollis style, which sets mathematics with mathastext. */
const STYLES_WITHOUT_UNICODE_MATH = ['pollis'];

/** The environments whose body is mathematics. */
const MATH_ENVIRONMENTS = new Set(['equation', 'align', 'alignat', 'gather', 'multline', 'flalign', 'eqnarray', 'math', 'displaymath']
	.flatMap(name => [name, `${name}*`]));

/** What a preamble holds, for the symbols that need packages or fonts. */
export interface IPreamble {
	/** Mathematics set with unicode-math, by the document or its style. */
	readonly unicodeMath: boolean;
	/** The packages loaded, by the document or its class. */
	readonly loaded: ReadonlySet<string>;
	/** The preamble without its comments. */
	readonly text: string;
	/** The line (from 0) after which new packages go: that of the last package, else of \documentclass. */
	readonly lastLine: number;
}

/** A line without its comment. */
function stripComment(line: string): string {
	return line.replace(/(?<!\\)%.*$/, '');
}

/** The preamble of a root file: undefined when it has no \begin{document}. */
export function readPreamble(text: string): IPreamble | undefined {
	const lines = text.split(/\r?\n/).map(stripComment);
	const begin = lines.findIndex(line => /\\begin\s*\{document\}/.test(line));
	if (begin < 0) {
		return undefined;
	}
	const preamble = lines.slice(0, begin).join('\n');
	const lineOf = (offset: number) => preamble.slice(0, offset).split('\n').length - 1;
	const loaded = new Set<string>();
	let lastLine = -1;
	let unicodeMath = false;

	const documentClass = /\\documentclass\s*(\[(?<options>[^\]]*)\])?\s*\{(?<name>[^}]*)\}/.exec(preamble);
	if (documentClass?.groups) {
		lastLine = lineOf(documentClass.index + documentClass[0].length);
		const name = documentClass.groups.name.trim();
		if (name === 'pollis' || name === 'pollisslides') {
			POLLIS_CLASS_PACKAGES.forEach(p => loaded.add(p));
			const style = /(?:^|,)\s*style\s*=\s*(?<style>[A-Za-z]+)/.exec(documentClass.groups.options ?? '')?.groups?.style ?? 'pollis';
			unicodeMath = !STYLES_WITHOUT_UNICODE_MATH.includes(style);
		}
	}
	for (const match of preamble.matchAll(/\\(?:usepackage|RequirePackage)\s*(\[[^\]]*\])?\s*\{(?<names>[^}]*)\}/g)) {
		for (const name of match.groups?.names.split(',') ?? []) {
			loaded.add(name.trim());
		}
		lastLine = Math.max(lastLine, lineOf((match.index ?? 0) + match[0].length));
	}
	if (loaded.has('unicode-math')) {
		unicodeMath = true;
	}
	return { unicodeMath, loaded, text: preamble, lastLine: lastLine < 0 ? begin - 1 : lastLine };
}

/** Whether a preamble defines `command`, by \newcommand, \NewDocumentCommand or \def. */
function defines(preamble: IPreamble, command: string): boolean {
	const name = command.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
	return new RegExp(`\\\\(?:(?:re|provide)?newcommand\\*?|NewDocumentCommand|DeclareRobustCommand|def)\\s*\\{?${name}(?![A-Za-z])`).test(preamble.text);
}

/** Whether the cursor is in mathematics: in a mathematical environment, or after an opening \[, \( or $ of its paragraph. */
function inMath(document: vscode.TextDocument, position: vscode.Position): boolean {
	const before = document.getText(new vscode.Range(new vscode.Position(0, 0), position)).split(/\r?\n/).map(stripComment).join('\n');
	const open: string[] = [];
	for (const match of before.matchAll(/\\(?<kind>begin|end)\s*\{(?<name>[^}]*)\}/g)) {
		const name = match.groups!.name.trim();
		if (match.groups!.kind === 'begin') {
			open.push(name);
		} else {
			const at = open.lastIndexOf(name);
			if (at >= 0) {
				open.splice(at);
			}
		}
	}
	if (open.some(name => MATH_ENVIRONMENTS.has(name))) {
		return true;
	}
	const paragraph = before.slice(before.search(/\n\s*\n(?![\s\S]*\n\s*\n)/) + 1);
	// \\[2pt] is a line break, not display mathematics
	const count = (pattern: RegExp) => (paragraph.match(pattern) ?? []).length;
	if (count(/(?<!\\)\\\[/g) > count(/(?<!\\)\\\]/g) || count(/(?<!\\)\\\(/g) > count(/(?<!\\)\\\)/g)) {
		return true;
	}
	return count(/(?<!\\)\$\$?/g) % 2 === 1;
}

/** A text of the symbols' tables as a snippet: its backslashes kept, its $1, $2 and ${1:text} the places of the cursor. */
function snippetOf(text: string): string {
	return text.replace(/\\/g, '\\\\');
}

/** The text of a file: from its open editor, else from the disk. */
function textOf(file: string): string | undefined {
	const open = vscode.workspace.textDocuments.find(d => d.uri.scheme === 'file' && d.uri.fsPath === file);
	if (open) {
		return open.getText();
	}
	try {
		return fs.readFileSync(file, 'utf8');
	} catch {
		return undefined;
	}
}

/** The text of `root`, the root file of the document of `editor`: the editor's own when it is the root, which may not be saved yet. */
export function rootTextOf(editor: vscode.TextEditor, root: string): string | undefined {
	return editor.document.uri.fsPath === root ? editor.document.getText() : textOf(root);
}

/**
 * Adds `lines` to the preamble of `root` after its packages, in `editor` when it is the root, and says so in the status
 * bar; when there is no preamble, asks for them in a message.
 */
export async function addToPreamble(editor: vscode.TextEditor, root: string, preamble: IPreamble | undefined, lines: readonly string[]): Promise<void> {
	if (!lines.length) {
		return;
	}
	if (!preamble) {
		void vscode.window.showWarningMessage(vscode.l10n.t("This symbol needs these lines in the preamble of the document: {0}", lines.join(' ')));
		return;
	}
	const at = new vscode.Position(preamble.lastLine + 1, 0);
	const text = lines.join('\n') + '\n';
	if (editor.document.uri.fsPath === root) {
		await editor.edit(builder => builder.insert(at, text), { undoStopBefore: true, undoStopAfter: false });
	} else {
		const edit = new vscode.WorkspaceEdit();
		edit.insert(vscode.Uri.file(root), at, text);
		await vscode.workspace.applyEdit(edit);
	}
	const added = lines.filter(line => !line.startsWith('%')).join(', ');
	vscode.window.setStatusBarMessage(vscode.l10n.t("Added to the preamble: {0}", added), 5000);
}

/**
 * Puts a symbol in `editor` where its cursor is, and what it needs in the preamble of `root`, the root file of its
 * document.
 */
export async function insertSymbol(editor: vscode.TextEditor, root: string, section: ISymbolSection, symbol: ISymbol): Promise<void> {
	const rootText = rootTextOf(editor, root);
	const preamble = rootText === undefined ? undefined : readPreamble(rootText);
	if (preamble?.unicodeMath && symbol.unicodeMath === null) {
		void vscode.window.showInformationMessage(vscode.l10n.t("unicode-math, which this document's style loads, has no {0}.", symbol.insert));
		return;
	}
	const body = preamble?.unicodeMath && symbol.unicodeMath ? symbol.unicodeMath : symbol.insert;

	// The text, in its wrapper or between dollar signs
	const position = editor.selection.active;
	const linePrefix = editor.document.lineAt(position.line).text.slice(0, position.character);
	let snippet = snippetOf(body);
	if (section.wrapper) {
		const inWrapper = new RegExp(`${section.wrapper.replace(/\\/g, '\\\\')}\\{[^{}]*$`).test(linePrefix);
		if (!inWrapper) {
			snippet = symbol.combining ? `${snippetOf(section.wrapper)}{\${1:a}${snippet}}` : `${snippetOf(section.wrapper)}{${snippet}}`;
		}
	} else if (section.math && !inMath(editor.document, position)) {
		snippet = `\\$${snippet}\\$`;
	} else if (section.math) {
		// A space after it, as LaTeX Workshop puts, so that a letter typed next does not join its command
		snippet += ' ';
	}

	// The packages and fonts it needs, which the preamble lacks
	const lines: string[] = [];
	const needed = [...section.packages ?? [], ...(preamble?.unicodeMath ? [] : symbol.mathPackages ?? []), ...(section.setup ? ['fontspec'] : [])];
	for (const name of new Set(needed)) {
		if (!preamble?.loaded.has(name)) {
			lines.push(`\\usepackage{${name}}`);
		}
	}
	if (section.setup && !(preamble && defines(preamble, section.setup.command))) {
		lines.push(...section.setup.lines);
	}
	await addToPreamble(editor, root, preamble, lines);
	await editor.insertSnippet(new vscode.SnippetString(snippet), editor.selections, { undoStopBefore: !lines.length, undoStopAfter: true });
}
