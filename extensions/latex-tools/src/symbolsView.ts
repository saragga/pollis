/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Symbols view of the LaTeX view: Character Foundry, then the groups of symbols.ts, rows that open and close as
// those of the trees above them. An open group has the list of its sections and their symbols, as LaTeX Workshop draws
// its Math Symbols; a click on one puts it in the LaTeX editor, with what it needs in the preamble (insert.ts). Search
// Symbols, in the view's title bar, looks in every group. The view's script reads the drawings of Math Symbols, LaTeX
// Workshop's and those of More Maths, from their files; the historical scripts are drawn with the fonts of their own
// packages (media/fonts, made by scripts/historical_scripts.py).

import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import { codePointName, myCharacters } from './characterFoundry';
import { insertSymbol, rootTextOf } from './insert';
import { rootFile } from './structure';
import { MATH_SYMBOLS_FILES } from './mathSymbols';
import { ISymbolGroup, ISymbolSection, symbolGroups } from './symbols';

/** The id of the view, as package.json declares it. */
export const SYMBOLS_VIEW_ID = 'pollis.latex.symbols';

/** The Character Foundry's command, which the view's first row runs. */
const CHARACTER_FOUNDRY_COMMAND = 'pollis.latex.characterFoundry';

/** The section of My Characters. */
const MY_CHARACTERS = 'mine.characters';

/** What the view's script sends. */
type SymbolsMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'insert'; readonly section: string; readonly index: number }
	| { readonly command: 'foundry' };

/** A symbol as the view's script draws it. */
interface ITile {
	readonly glyph: string;
	readonly name: string;
	/** What it puts in the document, without the places of the cursor. */
	readonly command: string;
}

/** A snippet's text without its places of the cursor: ${1:text} becomes text, $1 and the text selected nothing. */
function plainOf(snippet: string): string {
	return snippet.replace(/\$\{TM_SELECTED_TEXT\}/g, '').replace(/\$\{\d+:(?<text>[^}]*)\}/g, '$<text>').replace(/\$\d+/g, '');
}

/** The LaTeX editor a symbol goes in: the active editor when it is one, else the first LaTeX editor visible. */
function targetEditor(): vscode.TextEditor | undefined {
	const active = vscode.window.activeTextEditor;
	if (active?.document.languageId === 'latex') {
		return active;
	}
	return vscode.window.visibleTextEditors.find(editor => editor.document.languageId === 'latex');
}

/** The root file of the document of `editor`; the editor's own name for a document not saved yet. */
function rootOf(editor: vscode.TextEditor): string {
	const file = editor.document.uri.fsPath;
	return editor.document.uri.scheme === 'file' ? rootFile(file, editor.document.getText()) : file;
}

/**
 * The LaTeX editor the Symbols view and the Character Foundry work in, given the focus, with the root file of its
 * document; undefined, with a message, when no LaTeX file is open.
 */
export async function focusedLatexEditor(): Promise<{ editor: vscode.TextEditor; root: string } | undefined> {
	const target = targetEditor();
	if (!target) {
		void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to put symbols in it."));
		return undefined;
	}
	const editor = await vscode.window.showTextDocument(target.document, { viewColumn: target.viewColumn, preserveFocus: false });
	return { editor, root: rootOf(editor) };
}

/** The Symbols view. */
export class SymbolsViewProvider implements vscode.WebviewViewProvider {
	private groups: ISymbolGroup[] | undefined;
	private view: vscode.WebviewView | undefined;
	/** The My Characters the view shows, to draw them again only when they change. */
	private characters: string | undefined;
	/** Whether the view's script listens, and whether it is to show the search as soon as it does. */
	private ready = false;
	private searchWhenReady = false;

	constructor(private readonly extensionUri: vscode.Uri) { }

	resolveWebviewView(view: vscode.WebviewView): void {
		const media = vscode.Uri.joinPath(this.extensionUri, 'media');
		view.webview.options = { enableScripts: true, localResourceRoots: [media] };
		view.webview.html = this.html(view.webview, media);
		this.view = view;
		const listener = view.webview.onDidReceiveMessage((message: SymbolsMessage) => {
			if (message.command === 'ready') {
				this.ready = true;
				this.characters = undefined;
				void view.webview.postMessage({ command: 'groups', groups: this.fixedGroups().map(group => this.drawn(group)) });
				this.refresh();
				if (this.searchWhenReady) {
					this.searchWhenReady = false;
					void view.webview.postMessage({ command: 'search' });
				}
			} else if (message.command === 'insert') {
				void this.insert(message.section, message.index);
			} else if (message.command === 'foundry') {
				void vscode.commands.executeCommand(CHARACTER_FOUNDRY_COMMAND);
			}
		});
		// Its page is not kept while it is hidden, and its script sends ready again when it shows
		const visibility = view.onDidChangeVisibility(() => {
			this.ready &&= view.visible;
		});
		view.onDidDispose(() => {
			listener.dispose();
			visibility.dispose();
			this.view = undefined;
			this.ready = false;
		});
	}

	/** Draws My Characters again when those of the document open now are others; with none, the group is left out. */
	refresh(): void {
		const group = this.myCharactersGroup();
		const characters = JSON.stringify(group);
		if (this.view && characters !== this.characters) {
			this.characters = characters;
			void this.view.webview.postMessage({ command: 'characters', group: group.sections[0].symbols.length ? this.drawn(group) : undefined });
		}
	}

	/** Shows the search field of the view, or hides it when it shows; the view is opened first when it is closed. */
	async search(): Promise<void> {
		const ready = this.ready;
		this.searchWhenReady = !ready;
		await vscode.commands.executeCommand(`${SYMBOLS_VIEW_ID}.focus`);
		if (ready) {
			void this.view?.webview.postMessage({ command: 'search' });
		}
	}

	/** The section of My Characters: the characters the document's preamble sets in fonts of their own. */
	private myCharacters(): ISymbolSection {
		const editor = targetEditor();
		const characters = editor ? myCharacters(rootTextOf(editor, rootOf(editor))) : [];
		return {
			id: MY_CHARACTERS,
			title: vscode.l10n.t("This Document"),
			font: 'text',
			symbols: characters.map(c => ({
				glyph: c.character,
				insert: c.character,
				name: c.family ? `${codePointName(c.code)}, ${c.family}` : codePointName(c.code),
			})),
		};
	}

	/** The group of My Characters. */
	private myCharactersGroup(): ISymbolGroup {
		return { id: 'mine', title: vscode.l10n.t("My Characters"), icon: 'account', sections: [this.myCharacters()] };
	}

	/** The groups of symbols.ts, the same for every document. */
	private fixedGroups(): ISymbolGroup[] {
		return this.groups ??= symbolGroups(this.extensionUri.fsPath);
	}

	/** A group as the view's script draws it. */
	private drawn(group: ISymbolGroup) {
		return {
			id: group.id,
			title: group.title,
			icon: group.icon,
			sections: group.sections.map(section => ({
				id: section.id,
				title: section.title,
				font: section.font,
				packages: section.packages ?? [],
				symbols: section.symbols.map((symbol): ITile => ({
					glyph: symbol.glyph,
					name: symbol.name,
					command: plainOf(symbol.insert),
				})),
			})),
		};
	}

	/** Puts the symbol `index` of section `id` in the LaTeX editor, and gives the editor the focus back. */
	private async insert(id: string, index: number): Promise<void> {
		const section = [...this.fixedGroups(), this.myCharactersGroup()].flatMap(group => group.sections).find(s => s.id === id);
		const symbol = section?.symbols[index];
		if (!section || !symbol) {
			return;
		}
		const target = await focusedLatexEditor();
		if (target) {
			await insertSymbol(target.editor, target.root, section, symbol);
		}
	}

	private html(webview: vscode.Webview, media: vscode.Uri): string {
		const nonce = crypto.randomBytes(16).toString('base64');
		const script = webview.asWebviewUri(vscode.Uri.joinPath(media, 'symbols.js'));
		const style = webview.asWebviewUri(vscode.Uri.joinPath(media, 'symbols.css'));
		const text = {
			search: vscode.l10n.t("Search Symbols"),
			none: vscode.l10n.t("No symbol matches."),
			all: vscode.l10n.t("All"),
			sections: vscode.l10n.t("Sections"),
			needs: vscode.l10n.t("Needs {0}"),
			foundry: vscode.l10n.t("Character Foundry..."),
			foundryHint: vscode.l10n.t("Set a character the document's font lacks, given as itself or by its Unicode code point, in a font of Tectonic that draws it"),
			// The files with the drawings of Math Symbols
			drawings: MATH_SYMBOLS_FILES.map(file => webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, ...file)).toString()),
		};
		// The drawings of LaTeX Workshop have styles of their own, for their place on the line
		const csp = `default-src 'none'; connect-src ${webview.cspSource}; font-src ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';`;
		return `<!DOCTYPE html>
<html lang="${vscode.env.language}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
</head>
<body>
<div id="search" hidden></div>
<div id="symbols"></div>
<script nonce="${nonce}">const TEXT = ${JSON.stringify(text).replace(/</g, '\\u003c')};</script>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
	}
}
