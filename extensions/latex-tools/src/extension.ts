/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// LaTeX Tools of Pollis: the LaTeX view of the secondary side bar, with Commands (Templates, a new document from one
// of PollisTeX or Beamer, chosen by its picture; Build LaTeX Project, which compiles with PollisTeX, Tectonic, as
// Pollis' Compile LaTeX does; Clean Up Auxiliary Files, which moves what LaTeX leaves beside the document to the bin;
// View LaTeX PDF, in Pollis' PDF Viewer; and SyncTeX from Cursor, which shows in the PDF the place of the line of the cursor),
// Structure (the parts, chapters, sections, figures and tables of the document open, a click going to its line) and
// Symbols (Character Foundry, mathematics, modern and historical scripts, accents and phonetic symbols, music); the same structure in
// VS Code's Outline view and breadcrumbs; and, from a Cmd or Ctrl click in the PDF, the line of its source.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { characterFoundry } from './characterFoundry';
import { mutedRow } from './mutedRow';
import { References } from './references';
import { DOCUMENT_KINDS } from './templates';
import { TemplatesPage } from './templatesPage';
import { documentStructure, IStructureEntry, rootFile, StructureKind } from './structure';
import { SYMBOLS_VIEW_ID, SymbolsViewProvider } from './symbolsView';
import { IPdfPlace, lineAndColumn, synctexFileOf, toPdf, toSource } from './synctex';
import { isUnsaved, openFile, readText, rootOf, uriOf } from './target';

/** Pollis' Compile LaTeX (compose/browser/reports.ts), which saves a .tex file and compiles it with PollisTeX. */
const COMPILE_LATEX_COMMAND = 'pollis.reports.compileLatex';

/**
 * What LaTeX and its programs write beside NAME.tex and make again at each build. Not NAME.synctex.gz, by which a click
 * in the PDF finds its line.
 */
const AUXILIARY_EXTENSIONS: readonly string[] = [
	'acn', 'acr', 'alg', 'aux', 'bbl', 'bcf', 'blg', 'fdb_latexmk', 'fls', 'glg', 'glo', 'gls', 'idx', 'ilg', 'ind', 'ist',
	'loa', 'lof', 'log', 'lot', 'nav', 'out', 'run.xml', 'snm', 'toc', 'vrb', 'xdv',
];

/** The context key of the commands that need a LaTeX document, set once one has been opened. */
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

/** The document the commands and the structure work on, saved or not: the root of the active LaTeX editor's, or of the last one. */
class CurrentDocument {
	private last: string | undefined;
	/** Whether it was not saved yet when last active. */
	private unsaved = false;

	/** The root file, or undefined when no LaTeX document has been active. */
	root(): string | undefined {
		const document = vscode.window.activeTextEditor?.document;
		if (document?.languageId === 'latex' && (document.uri.scheme === 'file' || document.isUntitled)) {
			this.last = rootOf(document);
			this.unsaved = isUnsaved(this.last);
		} else if (this.last && this.unsaved && !isUnsaved(this.last)) {
			// Closed without being saved: nothing is left of it
			this.last = undefined;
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

/** The Commands view: Templates, opening into an empty document, the templates and the styles of references, Build LaTeX Project, Clean Up Auxiliary Files, View LaTeX PDF and SyncTeX from Cursor. */
class CommandsProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
	private readonly templates = new vscode.TreeItem(vscode.l10n.t("Templates"), vscode.TreeItemCollapsibleState.Collapsed);

	getTreeItem(item: vscode.TreeItem): vscode.TreeItem {
		return item;
	}

	getChildren(element?: vscode.TreeItem): vscode.TreeItem[] {
		if (element === this.templates) {
			const row = (label: string, tooltip: string, command: string) => {
				const item = new vscode.TreeItem(label);
				item.tooltip = tooltip;
				item.command = { command, title: label };
				return item;
			};
			return [
				row(vscode.l10n.t("Empty Document"), vscode.l10n.t("An untitled editor in LaTeX, with nothing in it"), 'pollis.action.newTexFile'),
				row(vscode.l10n.t("Document Templates..."), vscode.l10n.t("Choose an article, a report, a book, a thesis, slides or Beamer slides by its picture, each in three styles"), 'pollis.latex.newDocument'),
				row(vscode.l10n.t("Reference Styles..."), vscode.l10n.t("Choose by its picture how a new document, or the one open, cites and lists its references"), 'pollis.latex.referenceStyles'),
			];
		}
		if (element) {
			return [];
		}
		const templates = this.templates;
		templates.iconPath = new vscode.ThemeIcon('new-file');
		templates.tooltip = vscode.l10n.t("Start an empty document, or an article, report, book, thesis or slides from a template of PollisTeX, or choose how a document cites");
		const build = new vscode.TreeItem(vscode.l10n.t("Build LaTeX Project"));
		// The green of the run triangles of the code boxes
		build.iconPath = new vscode.ThemeIcon('play', new vscode.ThemeColor('testing.runAction'));
		build.tooltip = vscode.l10n.t("Compile the document with PollisTeX (Tectonic) in the Julia REPL, and show its PDF");
		build.command = { command: 'pollis.latex.build', title: vscode.l10n.t("Build LaTeX Project") };
		const clean = new vscode.TreeItem(vscode.l10n.t("Clean Up Auxiliary Files"));
		clean.iconPath = new vscode.ThemeIcon('trash');
		clean.tooltip = vscode.l10n.t("Move the files that LaTeX leaves beside the document, such as its .log and .aux, to the bin. The source, the bibliography, the PDF and its SyncTeX file stay.");
		clean.command = { command: 'pollis.latex.clean', title: vscode.l10n.t("Clean Up Auxiliary Files") };
		const view = new vscode.TreeItem(vscode.l10n.t("View LaTeX PDF"));
		view.iconPath = new vscode.ThemeIcon('open-preview');
		view.tooltip = vscode.l10n.t("Open the document's PDF in the PDF Viewer, beside the source");
		view.command = { command: 'pollis.latex.viewPdf', title: vscode.l10n.t("View LaTeX PDF") };
		const sync = new vscode.TreeItem(vscode.l10n.t("SyncTeX from Cursor"));
		sync.iconPath = new vscode.ThemeIcon('target');
		sync.tooltip = vscode.l10n.t("Show in the PDF the place of the line of the cursor. A Cmd or Ctrl click in the PDF goes back to its line in the source.");
		sync.command = { command: 'pollis.latex.synctexFromCursor', title: vscode.l10n.t("SyncTeX from Cursor") };
		return [templates, build, clean, view, sync];
	}
}

/** The Structure view: the parts, chapters, sections, figures and tables of the current document, or a row that says there are none. */
class StructureProvider implements vscode.TreeDataProvider<IStructureEntry | vscode.TreeItem>, vscode.Disposable {
	private readonly changed = new vscode.EventEmitter<void>();
	readonly onDidChangeTreeData = this.changed.event;
	private entries: IStructureEntry[] = [];

	constructor(private readonly current: CurrentDocument) { }

	refresh(): void {
		const root = this.current.root();
		this.entries = root ? documentStructure(root, readText) : [];
		this.changed.fire();
	}

	getTreeItem(entry: IStructureEntry | vscode.TreeItem): vscode.TreeItem {
		if (entry instanceof vscode.TreeItem) {
			return entry;
		}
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

	getChildren(entry?: IStructureEntry | vscode.TreeItem): (IStructureEntry | vscode.TreeItem)[] {
		if (entry) {
			return entry instanceof vscode.TreeItem ? [] : entry.children;
		}
		return this.entries.length ? this.entries : [mutedRow(this.current.root() ? vscode.l10n.t("No sections yet") : vscode.l10n.t("No LaTeX file open"))];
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

/** The editor of `document` to show a place of the source in: the one visible, else one in the first group. */
async function showSource(document: vscode.TextDocument): Promise<vscode.TextEditor> {
	const visible = vscode.window.visibleTextEditors.find(editor => editor.document === document);
	return vscode.window.showTextDocument(document, { viewColumn: visible?.viewColumn ?? vscode.ViewColumn.One, preserveFocus: false });
}

/** Clean Up Auxiliary Files: moves those of the document `root`, in its folder and with its name, to the bin. */
async function cleanUp(root: string): Promise<void> {
	const { dir, name } = path.parse(root);
	const files = isUnsaved(root) ? [] : AUXILIARY_EXTENSIONS.map(extension => `${name}.${extension}`).filter(file => fs.existsSync(path.join(dir, file)));
	if (!files.length) {
		void vscode.window.showInformationMessage(vscode.l10n.t("{0} has no auxiliary files.", path.basename(root)));
		return;
	}
	try {
		for (const file of files) {
			await vscode.workspace.fs.delete(vscode.Uri.file(path.join(dir, file)), { useTrash: true });
		}
		void vscode.window.showInformationMessage(vscode.l10n.t("Moved to the bin: {0}.", files.join(', ')));
	} catch (error) {
		void vscode.window.showErrorMessage(vscode.l10n.t("The auxiliary files of {0} could not be moved to the bin: {1}", path.basename(root), error instanceof Error ? error.message : String(error)));
	}
}

/** SyncTeX from Cursor: the place in the PDF of the line of the cursor, shown in the PDF Viewer beside the source. */
async function synctexFromCursor(): Promise<void> {
	const editor = vscode.window.activeTextEditor;
	if (!editor || editor.document.languageId !== 'latex' || editor.document.uri.scheme !== 'file') {
		void vscode.window.showInformationMessage(vscode.l10n.t("Put the cursor in a LaTeX file (.tex) to find its place in the PDF."));
		return;
	}
	const file = editor.document.uri.fsPath;
	const root = rootFile(file, editor.document.getText());
	const pdf = pdfOf(root);
	if (!fs.existsSync(pdf)) {
		void vscode.window.showInformationMessage(vscode.l10n.t("{0} has no PDF yet: build it first.", path.basename(root)));
		return;
	}
	if (!synctexFileOf(pdf)) {
		void vscode.window.showInformationMessage(vscode.l10n.t("{0} has no SyncTeX file: build it again with Build LaTeX Project, which writes one.", path.basename(pdf)));
		return;
	}
	const line = editor.selection.active.line + 1;
	const place = toPdf(file, line, pdf);
	if (!place) {
		void vscode.window.showInformationMessage(vscode.l10n.t("Line {0} of {1} has no place in {2}: build it again if the file has changed.", line, path.basename(file), path.basename(pdf)));
		return;
	}
	await vscode.commands.executeCommand('pollis.pdfViewer.open', vscode.Uri.file(pdf), { toSide: true, place });
	await vscode.window.showTextDocument(editor.document, { viewColumn: editor.viewColumn, preserveFocus: false });
}

/**
 * The line of the source of a place of a PDF, which the PDF Viewer sends on a Cmd or Ctrl click: selected at the
 * text clicked, which `before` and `after` surround, and marked for a moment.
 */
async function synctexToSource(mark: vscode.TextEditorDecorationType, pdfUri: vscode.Uri, place: IPdfPlace, before: string, after: string): Promise<void> {
	const pdf = pdfUri.fsPath;
	if (!synctexFileOf(pdf)) {
		const tex = path.join(path.dirname(pdf), `${path.basename(pdf, path.extname(pdf))}.tex`);
		if (fs.existsSync(tex)) {
			void vscode.window.showInformationMessage(vscode.l10n.t("{0} has no SyncTeX file: build {1} again with Build LaTeX Project, which writes one.", path.basename(pdf), path.basename(tex)));
		}
		return;
	}
	const source = toSource(place, pdf);
	if (!source) {
		void vscode.window.showInformationMessage(vscode.l10n.t("This place of {0} has no line in its source.", path.basename(pdf)));
		return;
	}
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(source.file));
	const editor = await showSource(document);
	const lines = document.getText().split(/\r?\n/);
	const [row, column] = lineAndColumn(lines, Math.min(Math.max(source.line - 1, 0), document.lineCount - 1), before, after);
	const position = new vscode.Position(row, column);
	editor.selection = new vscode.Selection(position, position);
	editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
	// LaTeX Workshop's animateToNotify: the line framed for half a second
	editor.setDecorations(mark, [document.lineAt(row).range]);
	setTimeout(() => editor.setDecorations(mark, []), 500);
}

/** LaTeX documents, saved and not saved yet. */
const LATEX_DOCUMENTS: vscode.DocumentSelector = [{ language: 'latex', scheme: 'file' }, { language: 'latex', scheme: 'untitled' }];

export function activate(context: vscode.ExtensionContext): void {
	// The view opens the extension too, with no LaTeX document open yet
	const activeWith = (document: vscode.TextDocument) => {
		if (document.languageId === 'latex') {
			void vscode.commands.executeCommand('setContext', ACTIVE_CONTEXT, true);
		}
	};
	vscode.workspace.textDocuments.forEach(activeWith);
	context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(activeWith));
	const current = new CurrentDocument();
	const structure = new StructureProvider(current);
	context.subscriptions.push(structure);
	context.subscriptions.push(vscode.window.registerTreeDataProvider('pollis.latex.commands', new CommandsProvider()));
	context.subscriptions.push(vscode.window.registerTreeDataProvider('pollis.latex.structure', structure));
	// The References: the view, the keys suggested in a citation, a work on hover, Add from Library on a missing key
	const references = new References(() => current.root(), readText);
	context.subscriptions.push(references);
	context.subscriptions.push(vscode.window.registerTreeDataProvider('pollis.latex.references', references));
	context.subscriptions.push(vscode.languages.registerCompletionItemProvider(LATEX_DOCUMENTS, references, '{', ','));
	context.subscriptions.push(vscode.languages.registerHoverProvider(LATEX_DOCUMENTS, references));
	context.subscriptions.push(vscode.languages.registerCodeActionsProvider(LATEX_DOCUMENTS, references, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.addFromLibrary', () => references.addFromLibrary()));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.addLibraryWork', (argument: unknown) => references.addWork(argument)));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.refreshReferences', () => references.refresh(true)));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.insertCitet', (argument: unknown) => references.insertCitation(argument, 'citet')));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.insertCitep', (argument: unknown) => references.insertCitation(argument, 'citep')));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.copyKey', (argument: unknown) => references.copyKey(argument)));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.goToCitations', (argument: unknown) => references.goToCitations(argument)));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.removeFromBib', (argument: unknown) => references.removeFromBib(argument)));
	context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider(LATEX_DOCUMENTS, new LatexSymbolProvider()));
	const symbols = new SymbolsViewProvider(context.extensionUri);
	context.subscriptions.push(vscode.window.registerWebviewViewProvider(SYMBOLS_VIEW_ID, symbols));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.characterFoundry', async () => {
		if (await characterFoundry()) {
			symbols.refresh();
		}
	}));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.searchSymbols', () => symbols.search()));

	const templates = new TemplatesPage(context);
	context.subscriptions.push(templates);
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.newDocument', () => templates.open({})));
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.referenceStyles', () => templates.open({ references: true })));
	// New LaTeX Document's kinds, each a command of its own for File > New LaTeX Document: pollis.latex.newArticle...
	for (const kind of DOCUMENT_KINDS) {
		context.subscriptions.push(vscode.commands.registerCommand(`pollis.latex.new${kind[0].toUpperCase()}${kind.slice(1)}`, () => templates.open({ kind })));
	}
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.synctexFromCursor', () => synctexFromCursor()));
	const mark = vscode.window.createTextEditorDecorationType({
		borderWidth: '1px', borderStyle: 'solid', borderColor: new vscode.ThemeColor('editor.findMatchBorder'), isWholeLine: true,
	});
	context.subscriptions.push(mark);
	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.synctexToSource', (pdfUri: vscode.Uri, place: IPdfPlace, before: string, after: string) =>
		synctexToSource(mark, pdfUri, place, before ?? '', after ?? '')));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.build', async () => {
		const root = current.root();
		if (!root) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to build it."));
			return;
		}
		// A document not saved yet is saved first, where the user says
		const file = isUnsaved(root) ? await vscode.workspace.save(uriOf(root)) : vscode.Uri.file(root);
		if (!file) {
			return;
		}
		await vscode.workspace.saveAll(false);
		await vscode.commands.executeCommand(COMPILE_LATEX_COMMAND, file);
	}));

	context.subscriptions.push(vscode.commands.registerCommand('pollis.latex.clean', async () => {
		const root = current.root();
		if (!root) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to clean up its auxiliary files."));
			return;
		}
		await cleanUp(root);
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
		const document = await openFile(file);
		const editor = await vscode.window.showTextDocument(document, { preserveFocus: false });
		const position = new vscode.Position(line, 0);
		editor.selection = new vscode.Selection(position, position);
		editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.AtTop);
	}));

	// The structure, the References and My Characters follow the active editor and its edits, a moment after typing
	// stops; the References also the edits of a .bib file
	const refresh = () => {
		structure.refresh();
		references.refresh();
		symbols.refresh();
	};
	let timer: ReturnType<typeof setTimeout> | undefined;
	const later = () => {
		if (timer) {
			clearTimeout(timer);
		}
		timer = setTimeout(refresh, 500);
	};
	context.subscriptions.push({ dispose: () => timer && clearTimeout(timer) });
	context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
		if (editor?.document.languageId === 'latex') {
			refresh();
		}
	}));
	context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => {
		if ((event.document.languageId === 'latex' || event.document.languageId === 'bibtex') && event.contentChanges.length) {
			later();
		}
	}));
	context.subscriptions.push(vscode.workspace.onDidCloseTextDocument(document => {
		if (document.languageId === 'latex' && document.isUntitled) {
			refresh();
		}
	}));
	context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(document => {
		if (document.languageId === 'latex' || document.languageId === 'bibtex') {
			refresh();
		}
	}));
	structure.refresh();
	references.refresh();
}

export function deactivate(): void { }
