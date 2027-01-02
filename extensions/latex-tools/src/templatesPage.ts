/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Templates page of LaTeX Tools: a new document chosen by its picture, its kind and style in one grid of cards and
// how it cites in another, with the name and the folder of its files below; the citation style can also be given to
// the document in use. The pictures are in media/templates, typeset from the templates by
// scripts/template_pictures.mts; the page's script is media/templates.js.

import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import { citationStyles, createDocument, documentInUse, documentKinds, nameProblem, setCitations } from './newDocument';
import { defaultFolder } from './target';
import { CITATION_STYLES, DOCUMENT_KINDS, DocumentKind, stylesOf } from './templates';

/** Where the page opens: at the documents, one of their kinds chosen, or at the references. */
export interface ITemplatesPlace {
	readonly kind?: DocumentKind;
	readonly references?: boolean;
}

/** What the page's script sends. */
type TemplatesMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'folder' }
	| { readonly command: 'create'; readonly kind: string; readonly style: string; readonly citations: string; readonly name: string }
	| { readonly command: 'apply'; readonly citations: string };

/** The choices of the last document made, with which the page opens. */
interface ILastChoice {
	readonly kind: DocumentKind;
	readonly style: string;
	readonly citations: string;
}

/** The key the last choices are kept under. */
const LAST_CHOICE = 'templates.lastChoice';

/** Whether `value` is one of `values`. */
function isOneOf<T extends string>(values: readonly T[], value: string): value is T {
	return (values as readonly string[]).includes(value);
}

/** The Templates page, one at a time. */
export class TemplatesPage implements vscode.Disposable {
	private panel: vscode.WebviewPanel | undefined;
	private folder: vscode.Uri | undefined;
	private place: ITemplatesPlace = {};

	constructor(private readonly context: vscode.ExtensionContext) { }

	/** Opens the page at `place`, or shows it there when it is open. */
	open(place: ITemplatesPlace): void {
		this.place = place;
		if (this.panel) {
			this.panel.reveal();
			void this.panel.webview.postMessage({ command: 'place', ...place });
			return;
		}
		const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
		const panel = vscode.window.createWebviewPanel('pollis.latex.templates', vscode.l10n.t("LaTeX Templates"), vscode.ViewColumn.Active, { enableScripts: true, localResourceRoots: [media], retainContextWhenHidden: true });
		const icon = (name: string) => vscode.Uri.joinPath(this.context.extensionUri, 'images', name);
		panel.iconPath = { light: icon('tex-light.svg'), dark: icon('tex-dark.svg') };
		this.panel = panel;
		this.folder = defaultFolder();
		const listeners = [
			panel.webview.onDidReceiveMessage((message: TemplatesMessage) => this.answer(panel, message)),
			// The document in use may be another when the page shows again
			panel.onDidChangeViewState(() => panel.visible && this.sendDocument(panel)),
			vscode.workspace.onDidChangeTextDocument(event => event.document.languageId === 'latex' && panel.visible && this.sendDocument(panel)),
			vscode.window.tabGroups.onDidChangeTabs(() => panel.visible && this.sendDocument(panel)),
		];
		panel.onDidDispose(() => {
			listeners.forEach(listener => listener.dispose());
			this.panel = undefined;
		});
		panel.webview.html = this.html(panel.webview, media);
	}

	dispose(): void {
		this.panel?.dispose();
	}

	/** Tells the page the document in use and its citation style. */
	private async sendDocument(panel: vscode.WebviewPanel): Promise<void> {
		const document = await documentInUse();
		if (this.panel === panel) {
			void panel.webview.postMessage({ command: 'document', document });
		}
	}

	private async answer(panel: vscode.WebviewPanel, message: TemplatesMessage): Promise<void> {
		const say = (text: string, error: boolean) => panel.webview.postMessage({ command: 'status', text, error });
		if (message.command === 'ready') {
			void panel.webview.postMessage({ command: 'folder', folder: this.folder?.fsPath });
			await this.sendDocument(panel);
			void panel.webview.postMessage({ command: 'place', ...this.context.globalState.get<ILastChoice>(LAST_CHOICE), ...this.place });
		} else if (message.command === 'folder') {
			const folders = await vscode.window.showOpenDialog({
				title: vscode.l10n.t("The Folder of the New Document"),
				canSelectFiles: false,
				canSelectFolders: true,
				canSelectMany: false,
				openLabel: vscode.l10n.t("Choose"),
				defaultUri: this.folder,
			});
			if (folders?.[0]) {
				this.folder = folders[0];
				void panel.webview.postMessage({ command: 'folder', folder: this.folder.fsPath });
			}
		} else if (message.command === 'apply') {
			if (isOneOf(CITATION_STYLES, message.citations)) {
				const problem = await setCitations(message.citations);
				const document = await documentInUse();
				const label = citationStyles().find(style => style.id === message.citations)?.label ?? message.citations;
				void say(problem ?? vscode.l10n.t("{0} now cites in the style {1}. Build it to see its references.", document?.name ?? '', label), !!problem);
				await this.sendDocument(panel);
			}
		} else if (message.command === 'create') {
			const { kind, style, citations, name } = message;
			if (!isOneOf(DOCUMENT_KINDS, kind) || !isOneOf(stylesOf(kind), style) || !isOneOf(CITATION_STYLES, citations) || !this.folder) {
				return;
			}
			let problem = nameProblem(name);
			if (!problem) {
				try {
					problem = await createDocument({ kind, style, citations, name }, this.folder.fsPath);
				} catch (error) {
					problem = error instanceof Error ? error.message : String(error);
				}
			}
			if (problem) {
				void say(problem, true);
				return;
			}
			await this.context.globalState.update(LAST_CHOICE, { kind, style, citations } satisfies ILastChoice);
			panel.dispose();
		}
	}

	private html(webview: vscode.Webview, media: vscode.Uri): string {
		const nonce = crypto.randomBytes(16).toString('base64');
		const uri = (...parts: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(media, ...parts)).toString();
		const data = {
			pictures: uri('templates'),
			kinds: documentKinds(),
			citations: citationStyles(),
			// What is chosen at first, until a document has been made
			first: { style: 'pollis', citations: 'pollis' },
			text: {
				enlarge: vscode.l10n.t("Enlarge (or double-click the picture)"),
				larger: vscode.l10n.t("Click for the full size"),
				whole: vscode.l10n.t("Click to see the whole page"),
				close: vscode.l10n.t("Close"),
				template: vscode.l10n.t("{0}, {1}"),
				apply: vscode.l10n.t("Use in {0}"),
				cites: vscode.l10n.t("{0} cites in the style {1}."),
				otherClass: vscode.l10n.t("{0} has none of these styles: it is not a document of PollisTeX."),
				chosen: vscode.l10n.t("{0} in the style {1}, its references in the style {2}"),
			},
		};
		const csp = `default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';`;
		return `<!DOCTYPE html>
<html lang="${vscode.env.language}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${uri('templates.css')}">
</head>
<body>
<main>
<h1>${vscode.l10n.t("LaTeX Templates")}</h1>
<p class="intro">${vscode.l10n.t("Choose the document by its picture, then how it cites. The two are separate: any document goes with any style of references. A double click on a picture enlarges it.")}</p>
<section id="documents">
<h2>${vscode.l10n.t("Document")}</h2>
<div id="kinds" role="radiogroup" aria-label="${vscode.l10n.t("Document")}"></div>
</section>
<section id="references">
<div class="heading"><h2>${vscode.l10n.t("References")}</h2><span id="cites"></span><button id="apply" class="secondary" hidden></button></div>
<div id="citations" role="radiogroup" aria-label="${vscode.l10n.t("References")}"></div>
</section>
</main>
<footer>
<div id="chosen"></div>
<label>${vscode.l10n.t("Name")} <input id="name" type="text" value="main" spellcheck="false" title="${vscode.l10n.t("The document is NAME.tex and its bibliography NAME.bib")}"></label>
<span class="where">${vscode.l10n.t("Folder")} <span id="folder"></span></span>
<button id="browse" class="secondary">${vscode.l10n.t("Browse...")}</button>
<button id="create">${vscode.l10n.t("Create Document")}</button>
<div id="status" role="status"></div>
</footer>
<dialog id="enlarged"></dialog>
<script nonce="${nonce}">const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};</script>
<script nonce="${nonce}" src="${uri('templates.js')}"></script>
</body>
</html>`;
	}
}
