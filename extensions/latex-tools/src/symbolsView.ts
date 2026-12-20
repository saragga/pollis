/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Symbols view of the LaTeX view: the groups of symbols.ts as tiles, with a search box; a click on a tile puts its
// symbol in the LaTeX editor, with what it needs in the preamble (insert.ts). The historical scripts are drawn with
// the fonts of their own packages (media/fonts, made by scripts/historical_scripts.py).

import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import { insertSymbol } from './insert';
import { rootFile } from './structure';
import { ISymbolGroup, symbolGroups } from './symbols';

/** The id of the view, as package.json declares it. */
export const SYMBOLS_VIEW_ID = 'pollis.latex.symbols';

/** What the view's script sends. */
type SymbolsMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'insert'; readonly section: string; readonly index: number };

/** A symbol as the view's script draws it. */
interface ITile {
	readonly glyph: string;
	readonly name: string;
	/** What it puts in the document, without the places of the cursor. */
	readonly command: string;
}

/** A snippet's text without its places of the cursor: ${1:text} becomes text, $1 nothing. */
function plainOf(snippet: string): string {
	return snippet.replace(/\$\{\d+:(?<text>[^}]*)\}/g, '$<text>').replace(/\$\d+/g, '');
}

/** A text for an attribute or the body of the page. */
function escapeHtml(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The LaTeX editor a symbol goes in: the active editor when it is one, else the first LaTeX editor visible. */
function targetEditor(): vscode.TextEditor | undefined {
	const active = vscode.window.activeTextEditor;
	if (active?.document.languageId === 'latex') {
		return active;
	}
	return vscode.window.visibleTextEditors.find(editor => editor.document.languageId === 'latex');
}

/** The Symbols view. */
export class SymbolsViewProvider implements vscode.WebviewViewProvider {
	private groups: ISymbolGroup[] | undefined;

	constructor(private readonly extensionUri: vscode.Uri) { }

	resolveWebviewView(view: vscode.WebviewView): void {
		const media = vscode.Uri.joinPath(this.extensionUri, 'media');
		view.webview.options = { enableScripts: true, localResourceRoots: [media] };
		view.webview.html = this.html(view.webview, media);
		const listener = view.webview.onDidReceiveMessage((message: SymbolsMessage) => {
			if (message.command === 'ready') {
				void view.webview.postMessage({ command: 'groups', groups: this.tiles() });
			} else if (message.command === 'insert') {
				void this.insert(message.section, message.index);
			}
		});
		view.onDidDispose(() => listener.dispose());
	}

	private symbolGroups(): ISymbolGroup[] {
		this.groups ??= symbolGroups();
		return this.groups;
	}

	/** The groups as the view's script draws them. */
	private tiles() {
		return this.symbolGroups().map(group => ({
			id: group.id,
			title: group.title,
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
		}));
	}

	/** Puts the symbol `index` of section `id` in the LaTeX editor, and gives the editor the focus back. */
	private async insert(id: string, index: number): Promise<void> {
		const section = this.symbolGroups().flatMap(group => group.sections).find(s => s.id === id);
		const symbol = section?.symbols[index];
		if (!section || !symbol) {
			return;
		}
		const target = targetEditor();
		if (!target) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to put symbols in it."));
			return;
		}
		const editor = await vscode.window.showTextDocument(target.document, { viewColumn: target.viewColumn, preserveFocus: false });
		const file = editor.document.uri.fsPath;
		const root = editor.document.uri.scheme === 'file' ? rootFile(file, editor.document.getText()) : file;
		await insertSymbol(editor, root, section, symbol);
	}

	private html(webview: vscode.Webview, media: vscode.Uri): string {
		const nonce = crypto.randomBytes(16).toString('base64');
		const script = webview.asWebviewUri(vscode.Uri.joinPath(media, 'symbols.js'));
		const style = webview.asWebviewUri(vscode.Uri.joinPath(media, 'symbols.css'));
		const text = {
			search: vscode.l10n.t("Search Symbols"),
			none: vscode.l10n.t("No symbol matches."),
			needs: vscode.l10n.t("Needs {0}"),
		};
		const csp = `default-src 'none'; font-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';`;
		return `<!DOCTYPE html>
<html lang="${vscode.env.language}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
</head>
<body>
<input id="search" type="search" spellcheck="false" placeholder="${escapeHtml(text.search)}" aria-label="${escapeHtml(text.search)}">
<div id="groups"></div>
<p id="none" hidden>${escapeHtml(text.none)}</p>
<script nonce="${nonce}">const TEXT = ${JSON.stringify(text).replace(/</g, '\\u003c')};</script>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
	}
}
