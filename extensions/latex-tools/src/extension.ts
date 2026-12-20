/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// LaTeX Tools of Pollis: the LaTeX view of the activity bar, with Commands (Build LaTeX Project, which compiles with
// PollisTeX, Tectonic, as Pollis' Compile LaTeX does, and View LaTeX PDF, in Pollis' PDF Viewer) and Structure (the
// parts, chapters, sections, figures and tables of the document open, a click going to its line), and the same
// structure in VS Code's Outline view and breadcrumbs.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { documentStructure, IStructureEntry, rootFile, StructureKind } from './structure';

/** Pollis' Compile LaTeX (compose/browser/reports.ts), which saves a .tex file and compiles it with PollisTeX. */
const COMPILE_LATEX_COMMAND = 'pollis.reports.compileLatex';

/** The context key that shows the LaTeX view, set once a LaTeX document has been opened. */
const ACTIVE_CONTEXT = 'pollis.latex.active';

/** The icon of each kind of entry of the structure. */
const ICONS: Readonly<Record<StructureKind, string>> = {
	part: 'book', chapter: 'bookmark', section: 'symbol-class', subsection: 'symbol-method', subsubsection: 'symbol-field',
	paragraph: 'symbol-text', figure: 'file-media', table: 'table',
};

/** The kind of outline symbol of each kind of entry. */
const SYMBOL_KINDS: Readonly<Record<StructureKind, vscode.SymbolKind>> = {
	part: vscode.SymbolKind.Namespace, chapter: vscode.SymbolKind.Module, section: vscode.SymbolKind.Class,
	subsection: vscode.SymbolKind.Method, subsubsection: vscode.SymbolKind.Field, paragraph: vscode.SymbolKind.String,
	figure: vscode.SymbolKind.Object, table: vscode.SymbolKind.Array,
};

/** A file's text: from its open editor when it is open, so that the structure follows unsaved edits; else from the disk. */
function readText(file: string): string | undefined {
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

/** The .tex file the commands and the structure work on: the root of the active LaTeX editor's document, or of the last one. */
class CurrentDocument {
	private last: string | undefined;

	/** The root file, or undefined when no LaTeX file has been active. */
	root(): string | undefined {
		const editor = vscode.window.activeTextEditor;
		if (editor && editor.document.languageId === 'latex' && editor.document.uri.scheme === 'file') {
			this.last = rootFile(editor.document.uri.fsPath, editor.document.getText());
		}
		return this.last;
	}
}

/** A label for an entry: its number and its title, or its kind when it has no caption. */
function entryLabel(entry: IStructureEntry): string {
	if (entry.kind === 'figure') {
		return entry.title ? vscode.l10n.t("Figure: {0}", entry.title) : vscode.l10n.t("Figure");
	}
	if (entry.kind === 'table') {
		return entry.title ? vscode.l10n.t("Table: {0}", entry.title) : vscode.l10n.t("Table");
	}
	return entry.number ? `${entry.number} ${entry.title}` : entry.title;
}

/** The Commands view: Build LaTeX Project and View LaTeX PDF. */
class CommandsProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
	getTreeItem(item: vscode.TreeItem): vscode.TreeItem {
		return item;
	}

	getChildren(): vscode.TreeItem[] {
		const build = new vscode.TreeItem(vscode.l10n.t("Build LaTeX Project"));
		build.iconPath = new vscode.ThemeIcon('play');
		build.tooltip = vscode.l10n.t("Compile the document with PollisTeX (Tectonic) in the Julia REPL, and show its PDF");
		build.command = { command: 'pollis.latex.build', title: vscode.l10n.t("Build LaTeX Project") };
		const view = new vscode.TreeItem(vscode.l10n.t("View LaTeX PDF"));
		view.iconPath = new vscode.ThemeIcon('open-preview');
		view.tooltip = vscode.l10n.t("Open the document's PDF in the PDF Viewer, beside the source");
		view.command = { command: 'pollis.latex.viewPdf', title: vscode.l10n.t("View LaTeX PDF") };
		return [build, view];
	}
}

/** The Structure view: the parts, chapters, sections, figures and tables of the current document. */
class StructureProvider implements vscode.TreeDataProvider<IStructureEntry>, vscode.Disposable {
	private readonly changed = new vscode.EventEmitter<void>();
	readonly onDidChangeTreeData = this.changed.event;
	private entries: IStructureEntry[] = [];

	constructor(private readonly current: CurrentDocument) { }

	refresh(): void {
		const root = this.current.root();
		this.entries = root ? documentStructure(root, readText) : [];
		this.changed.fire();
	}

	getTreeItem(entry: IStructureEntry): vscode.TreeItem {
		const divisions: StructureKind[] = ['part', 'chapter', 'section'];
		const state = entry.children.length === 0 ? vscode.TreeItemCollapsibleState.None
			: divisions.includes(entry.kind) ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed;
		const item = new vscode.TreeItem(entryLabel(entry), state);
		item.iconPath = new vscode.ThemeIcon(ICONS[entry.kind]);
		item.description = path.basename(entry.file) === path.basename(this.current.root() ?? '') ? undefined : path.basename(entry.file);
		item.tooltip = `${entryLabel(entry)}\n${path.basename(entry.file)}:${entry.line + 1}`;
		item.command = { command: 'pollis.latex.reveal', title: vscode.l10n.t("Go to This Place in the Source"), arguments: [entry.file, entry.line] };
		return item;
	}

	getChildren(entry?: IStructureEntry): IStructureEntry[] {
		return entry ? entry.children : this.entries;
	}

	dispose(): void {
		this.changed.dispose();
	}
}

/** The structure of one file as symbols, for the Outline view and the breadcrumbs: only the entries in that file. */
class LatexSymbolProvider implements vscode.DocumentSymbolProvider {
	provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
		const file = document.uri.fsPath;
		const entries = documentStructure(file, f => f === file ? document.getText() : undefined);
		const lastLine = document.lineCount - 1;
		const toSymbols = (list: IStructureEntry[], end: number): vscode.DocumentSymbol[] => list.map((entry, i) => {
			const next = i + 1 < list.length ? list[i + 1].line - 1 : end;
			const stop = Math.max(entry.line, next);
			const range = new vscode.Range(entry.line, 0, stop, document.lineAt(stop).text.length);
			const selection = document.lineAt(entry.line).range;
			const symbol = new vscode.DocumentSymbol(entryLabel(entry) || ' ', '', SYMBOL_KINDS[entry.kind], range, selection);
			symbol.children = toSymbols(entry.children, stop);
			return symbol;
		});
		return toSymbols(entries, lastLine);
	}
}

/** The PDF of a root .tex file: the same name, beside it. */
function pdfOf(root: string): string {
	return path.join(path.dirname(root), `${path.basename(root, path.extname(root))}.pdf`);
}

export function activate(context: vscode.ExtensionContext): void {
	void vscode.commands.executeCommand('setContext', ACTIVE_CONTEXT, true);
	const current = new CurrentDocument();
	const structure = new StructureProvider(current);
	context.subscriptions.push(structure);
	context.subscriptions.push(vscode.window.registerTreeDataProvider('pollis.latex.commands', new CommandsProvider()));
	context.subscriptions.push(vscode.window.registerTreeDataProvider('pollis.latex.structure', structure));
	context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider({ language: 'latex', scheme: 'file' }, new LatexSymbolProvider()));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.build', async () => {
		const root = current.root();
		if (!root) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to build it."));
			return;
		}
		await vscode.workspace.saveAll(false);
		await vscode.commands.executeCommand(COMPILE_LATEX_COMMAND, vscode.Uri.file(root));
	}));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.viewPdf', async () => {
		const root = current.root();
		if (!root) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to view its PDF."));
			return;
		}
		const pdf = pdfOf(root);
		if (!fs.existsSync(pdf)) {
			void vscode.window.showInformationMessage(vscode.l10n.t("{0} has no PDF yet: build it first.", path.basename(root)));
			return;
		}
		await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(pdf), { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true });
	}));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.refreshStructure', () => structure.refresh()));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.reveal', async (file: string, line: number) => {
		const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
		const editor = await vscode.window.showTextDocument(document, { preserveFocus: false });
		const position = new vscode.Position(line, 0);
		editor.selection = new vscode.Selection(position, position);
		editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.AtTop);
	}));

	// The structure follows the active editor and its edits, a moment after typing stops
	let timer: ReturnType<typeof setTimeout> | undefined;
	const later = () => {
		if (timer) {
			clearTimeout(timer);
		}
		timer = setTimeout(() => structure.refresh(), 500);
	};
	context.subscriptions.push({ dispose: () => timer && clearTimeout(timer) });
	context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
		if (editor?.document.languageId === 'latex') {
			structure.refresh();
		}
	}));
	context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => {
		if (event.document.languageId === 'latex' && event.contentChanges.length) {
			later();
		}
	}));
	context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(document => {
		if (document.languageId === 'latex') {
			structure.refresh();
		}
	}));
	structure.refresh();
}

export function deactivate(): void { }
