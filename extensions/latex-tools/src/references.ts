/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The References of a LaTeX document: the works of its bibliographies (\bibliography, \addbibresource) and its
// citations (\cite, \citet, \citep...), in the References view as Missing (cited, in no bibliography), Cited and Not
// Cited; the keys suggested inside a citation, a work shown on hover, a missing key underlined; and Add from Library,
// which finds a work in the library, Pollis' works and the user's own (Pollis' command pollis.references.library),
// copies its entry into the document's .bib and cites it. \bibliography{pollis} is Pollis' library itself, pollis.bib,
// which Build LaTeX Project finds: a work of Pollis is then cited without a copy.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { mutedRow } from './mutedRow';
import { documentFiles, ReadText, withoutComment } from './structure';
import { isUnsaved, openFile, uriOf } from './target';

/** A work of the library, as Pollis' command pollis.references.library gives it. */
interface ILibraryWork {
	readonly key: string;
	/** pollis: as Pollis has it; corrected: Pollis' work as the user corrected it; user: the user's own. */
	readonly origin: 'pollis' | 'corrected' | 'user';
	/** The authors as Pollis cites them: Robbins and Monro, Bezanson et al. */
	readonly authors: string;
	readonly year?: number;
	readonly title: string;
	readonly venue?: string;
	readonly doi?: string;
	readonly bibtex: string;
}

/** An entry of a .bib file: its key, type and fields (by lower-case name, braces and quotes removed) and where it is. */
interface IBibEntry {
	readonly key: string;
	readonly type: string;
	readonly fields: Readonly<Record<string, string>>;
	readonly file: string;
	/** The offsets of the entry in the file, from its @ to its closing brace. */
	readonly start: number;
	readonly end: number;
	readonly line: number;
}

/** A key cited: the file, line and columns of the key in its citation. */
interface ICitation {
	readonly key: string;
	readonly file: string;
	readonly line: number;
	readonly start: number;
	readonly end: number;
}

/** A bibliography the document names: its file, whether it is there, and whether it is Pollis' library. */
interface IBibliography {
	readonly name: string;
	readonly file: string;
	readonly exists: boolean;
	readonly library: boolean;
}

/** What the References know of a document. */
interface IDocumentReferences {
	readonly root: string;
	readonly bibliographies: readonly IBibliography[];
	/** The entries of its .bib files, by key; the first of a key wins, as BibTeX's. */
	readonly entries: ReadonlyMap<string, IBibEntry>;
	readonly citations: readonly ICitation[];
	/** \nocite{*}: every entry of the .bib files is in the list of references. */
	readonly citesAll: boolean;
}

/** The bibliography that is Pollis' library, pollis.bib, when the document has no file of that name. */
const LIBRARY_NAME = 'pollis';

/** The command of Pollis that gives the library. */
const LIBRARY_COMMAND = 'pollis.references.library';

/** A citation command: any command with cite in its name (\cite, \citet, \Citep, \parencite, \nmcite...), and \nocite. */
const CITATION = /\\(?<command>[A-Za-z]*[Cc]ite[A-Za-z]*)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{(?<keys>[^{}]*)\}/g;

/** Commands with cite in their names that cite nothing. */
const NOT_CITATIONS = new Set(['citestyle', 'citeindextrue', 'citeindexfalse']);

/** The text before the cursor when it is inside the keys of a citation. */
const INSIDE_CITATION = /\\[A-Za-z]*[Cc]ite[A-Za-z]*\*?\s*(?:\[[^\]]*\]\s*){0,2}\{[^{}]*$/;

/** The characters of a key. */
const KEY = /[^\s,{}%\\#~"'()=]+/;

/** The offsets at which each line of `lines` starts in their text joined by newlines. */
function lineStarts(lines: readonly string[]): number[] {
	const starts: number[] = [];
	let offset = 0;
	for (const line of lines) {
		starts.push(offset);
		offset += line.length + 1;
	}
	return starts;
}

/** The line of the offset `index`, from the starts of the lines. */
function lineAt(starts: readonly number[], index: number): number {
	let low = 0;
	let high = starts.length - 1;
	while (low < high) {
		const middle = (low + high + 1) >> 1;
		if (starts[middle] <= index) {
			low = middle;
		} else {
			high = middle - 1;
		}
	}
	return low;
}

/** The end of the group that opens at `start` with { or (, after its closing brace; the end of the text when unclosed. */
function groupEnd(text: string, start: number): number {
	const close = text[start] === '(' ? ')' : '}';
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		const c = text[i];
		if (c === '{' || c === text[start]) {
			depth++;
		} else if (c === '}' || c === close) {
			depth--;
			if (depth === 0) {
				return i + 1;
			}
		}
	}
	return text.length;
}

/** The fields of the body of an entry, after its key: `name = {value}`, `"value"`, a number or a macro, by lower-case name. */
function bibFields(body: string): Record<string, string> {
	const fields: Record<string, string> = {};
	const name = /\s*,?\s*(?<name>[A-Za-z][\w-]*)\s*=\s*/y;
	let i = 0;
	while (i < body.length) {
		name.lastIndex = i;
		const match = name.exec(body);
		if (!match?.groups) {
			break;
		}
		i = name.lastIndex;
		let value = '';
		// A value may join parts with #: "a" # b
		for (; ;) {
			if (body[i] === '{') {
				const end = groupEnd(body, i);
				value += body.slice(i + 1, end - 1);
				i = end;
			} else if (body[i] === '"') {
				let end = i + 1;
				let depth = 0;
				while (end < body.length && (body[end] !== '"' || depth > 0)) {
					depth += body[end] === '{' ? 1 : body[end] === '}' ? -1 : 0;
					end++;
				}
				value += body.slice(i + 1, end);
				i = end + 1;
			} else {
				const bare = /[^\s,#}]+/y;
				bare.lastIndex = i;
				const word = bare.exec(body);
				value += word?.[0] ?? '';
				i = word ? bare.lastIndex : i + 1;
			}
			while (/\s/.test(body[i] ?? '')) {
				i++;
			}
			if (body[i] !== '#') {
				break;
			}
			i++;
			while (/\s/.test(body[i] ?? '')) {
				i++;
			}
		}
		fields[match.groups.name.toLowerCase()] = value.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
	}
	return fields;
}

/** The entries of the .bib file `file`, whose text is `text`; @string, @preamble and @comment left out. */
function bibEntries(file: string, text: string): IBibEntry[] {
	const entries: IBibEntry[] = [];
	const starts = lineStarts(text.split('\n'));
	const head = /@(?<type>[A-Za-z]+)\s*(?<open>[{(])/g;
	let match: RegExpExecArray | null;
	while ((match = head.exec(text)) !== null) {
		const open = match.index + match[0].length - 1;
		const end = groupEnd(text, open);
		const type = match.groups!.type.toLowerCase();
		head.lastIndex = end;
		if (type === 'string' || type === 'preamble' || type === 'comment') {
			continue;
		}
		const body = text.slice(open + 1, end - 1);
		const comma = body.indexOf(',');
		const key = (comma < 0 ? body : body.slice(0, comma)).trim();
		if (key) {
			entries.push({ key, type, fields: comma < 0 ? {} : bibFields(body.slice(comma + 1)), file, start: match.index, end, line: lineAt(starts, match.index) });
		}
	}
	return entries;
}

/** The References of the document whose root file is `root`, its files read by `read`. */
function documentReferences(root: string, read: ReadText): IDocumentReferences {
	const rootFolder = path.dirname(root);
	const bibliographies: IBibliography[] = [];
	const citations: ICitation[] = [];
	let citesAll = false;
	for (const file of documentFiles(root, read)) {
		const lines = (read(file) ?? '').split(/\r?\n/).map(withoutComment);
		const joined = lines.join('\n');
		const starts = lineStarts(lines);
		const bibliography = /\\(?:bibliography|addbibresource)\s*(?:\[[^\]]*\]\s*)?\{(?<names>[^{}]*)\}/g;
		let match: RegExpExecArray | null;
		while ((match = bibliography.exec(joined)) !== null) {
			for (const name of match.groups!.names.split(',').map(part => part.trim()).filter(part => part)) {
				const bib = path.resolve(rootFolder, path.extname(name) ? name : `${name}.bib`);
				const exists = fs.existsSync(bib);
				if (!bibliographies.some(other => other.file === bib)) {
					bibliographies.push({ name, file: bib, exists, library: !exists && name === LIBRARY_NAME });
				}
			}
		}
		const citation = new RegExp(CITATION.source, 'g');
		while ((match = citation.exec(joined)) !== null) {
			if (NOT_CITATIONS.has(match.groups!.command)) {
				continue;
			}
			const keysStart = match.index + match[0].length - 1 - match.groups!.keys.length;
			const key = new RegExp(KEY.source, 'g');
			let part: RegExpExecArray | null;
			while ((part = key.exec(match.groups!.keys)) !== null) {
				if (part[0] === '*') {
					citesAll = true;
					continue;
				}
				const offset = keysStart + part.index;
				const line = lineAt(starts, offset);
				citations.push({ key: part[0], file, line, start: offset - starts[line], end: offset - starts[line] + part[0].length });
			}
		}
	}
	const entries = new Map<string, IBibEntry>();
	for (const bibliography of bibliographies.filter(bib => bib.exists)) {
		for (const entry of bibEntries(bibliography.file, read(bibliography.file) ?? '')) {
			if (!entries.has(entry.key)) {
				entries.set(entry.key, entry);
			}
		}
	}
	return { root, bibliographies, entries, citations, citesAll };
}

/** The surnames of the authors of a .bib entry as Pollis cites them: one, two joined by and, three listed, four or more and others the first and et al. */
function entryAuthors(entry: IBibEntry): string {
	const names = (entry.fields.author ?? entry.fields.editor ?? '').split(/\s+and\s+/).map(name => name.trim()).filter(name => name);
	const others = names.includes('others');
	const surnames = names.filter(name => name !== 'others').map(name => name.includes(',') ? name.split(',')[0].trim() : name.split(/\s+/).at(-1) ?? name);
	if (surnames.length > 3 || (surnames.length && others)) {
		return vscode.l10n.t("{0} et al.", surnames[0]);
	}
	return surnames.length > 1 ? vscode.l10n.t("{0} and {1}", surnames.slice(0, -1).join(', '), surnames[surnames.length - 1]) : surnames[0] ?? '';
}

/** A work in a line: Robbins and Monro (1951) A Stochastic Approximation Method. */
function workLine(authors: string, year: string | number | undefined, title: string | undefined): string {
	return [authors, year ? `(${year})` : '', title ?? ''].filter(part => part).join(' ');
}

/** What the References view lists. */
type ReferenceNode =
	| { readonly kind: 'group'; readonly group: 'missing' | 'cited' | 'notCited' | 'files'; readonly count: number }
	| { readonly kind: 'work'; readonly group: 'missing' | 'cited' | 'notCited'; readonly key: string }
	| { readonly kind: 'file'; readonly bibliography: IBibliography }
	| { readonly kind: 'none' };

/** The References: the view, the completions, the hovers, the warnings of missing keys and Add from Library. */
export class References implements vscode.TreeDataProvider<ReferenceNode>, vscode.CompletionItemProvider, vscode.HoverProvider, vscode.CodeActionProvider, vscode.Disposable {
	private readonly changed = new vscode.EventEmitter<void>();
	readonly onDidChangeTreeData = this.changed.event;
	private readonly diagnostics = vscode.languages.createDiagnosticCollection('pollis.latex.references');
	private state: IDocumentReferences | undefined;
	private library: Promise<ReadonlyMap<string, ILibraryWork>> | undefined;
	private libraryWorks: ReadonlyMap<string, ILibraryWork> = new Map();

	constructor(
		private readonly root: () => string | undefined,
		private readonly read: ReadText,
	) { }

	/** The library, read once from Pollis and again on Refresh; empty outside Pollis. */
	private loadLibrary(): Promise<ReadonlyMap<string, ILibraryWork>> {
		this.library ??= (async () => {
			try {
				const works = await vscode.commands.executeCommand<ILibraryWork[]>(LIBRARY_COMMAND) ?? [];
				this.libraryWorks = new Map(works.map(work => [work.key, work]));
			} catch {
				// Not in Pollis, or its library could not be read
				this.libraryWorks = new Map();
			}
			return this.libraryWorks;
		})();
		return this.library;
	}

	/** Reads the document again; with `library`, the library too. */
	refresh(library = false): void {
		if (library) {
			this.library = undefined;
		}
		const root = this.root();
		this.state = root ? documentReferences(root, this.read) : undefined;
		this.changed.fire();
		this.updateDiagnostics();
		void this.loadLibrary().then(() => {
			this.changed.fire();
			this.updateDiagnostics();
		});
	}

	/** Whether the document can cite the library's work `key` without a copy: it names Pollis' library, which has it. */
	private inPollisBib(key: string): boolean {
		const work = this.libraryWorks.get(key);
		return !!this.state?.bibliographies.some(bib => bib.library) && !!work && work.origin !== 'user';
	}

	/** Whether the key `key` is in a bibliography of the document. */
	private known(key: string): boolean {
		return !!this.state?.entries.has(key) || this.inPollisBib(key);
	}

	/** The keys cited, each once, in the order first cited. */
	private citedKeys(): string[] {
		return [...new Set(this.state?.citations.map(citation => citation.key) ?? [])];
	}

	private groups(): { missing: string[]; cited: string[]; notCited: string[] } {
		const cited = this.citedKeys();
		const citedSet = new Set(cited);
		return {
			missing: cited.filter(key => !this.known(key)),
			cited: [...cited.filter(key => this.known(key)), ...this.state?.citesAll ? [...this.state.entries.keys()].filter(key => !citedSet.has(key)) : []],
			notCited: this.state?.citesAll ? [] : [...this.state?.entries.keys() ?? []].filter(key => !citedSet.has(key)),
		};
	}

	private updateDiagnostics(): void {
		this.diagnostics.clear();
		if (!this.state) {
			return;
		}
		const byFile = new Map<string, vscode.Diagnostic[]>();
		for (const citation of this.state.citations.filter(citation => !this.known(citation.key))) {
			const inLibrary = this.libraryWorks.has(citation.key);
			const diagnostic = new vscode.Diagnostic(
				new vscode.Range(citation.line, citation.start, citation.line, citation.end),
				inLibrary ? vscode.l10n.t("{0} is in no bibliography of the document; the library has it.", citation.key) : vscode.l10n.t("{0} is in no bibliography of the document.", citation.key),
				vscode.DiagnosticSeverity.Warning);
			diagnostic.source = vscode.l10n.t("References");
			diagnostic.code = inLibrary ? 'inLibrary' : 'missing';
			byFile.set(citation.file, [...byFile.get(citation.file) ?? [], diagnostic]);
		}
		for (const [file, list] of byFile) {
			this.diagnostics.set(uriOf(file), list);
		}
	}

	// --- The view

	getChildren(node?: ReferenceNode): ReferenceNode[] {
		if (!this.state) {
			return node ? [] : [{ kind: 'none' }];
		}
		const groups = this.groups();
		if (!node) {
			const files = this.state.bibliographies.length;
			return [
				...groups.missing.length ? [{ kind: 'group', group: 'missing', count: groups.missing.length } as const] : [],
				{ kind: 'group', group: 'cited', count: groups.cited.length },
				{ kind: 'group', group: 'notCited', count: groups.notCited.length },
				{ kind: 'group', group: 'files', count: files },
			];
		}
		if (node.kind === 'group') {
			return node.group === 'files'
				? this.state.bibliographies.map(bibliography => ({ kind: 'file', bibliography }))
				: groups[node.group].map(key => ({ kind: 'work', group: node.group as 'missing' | 'cited' | 'notCited', key }));
		}
		return [];
	}

	getTreeItem(node: ReferenceNode): vscode.TreeItem {
		if (node.kind === 'none') {
			return mutedRow(vscode.l10n.t("No LaTeX file open"));
		}
		if (node.kind === 'group') {
			const titles = {
				missing: vscode.l10n.t("Missing"),
				cited: vscode.l10n.t("Cited"),
				notCited: vscode.l10n.t("Not Cited"),
				files: vscode.l10n.t("Bibliographies"),
			};
			const tooltips = {
				missing: vscode.l10n.t("Cited, but in no bibliography of the document"),
				cited: vscode.l10n.t("In a bibliography of the document and cited"),
				notCited: vscode.l10n.t("In a .bib file of the document, but never cited, so left out of its references"),
				files: vscode.l10n.t("The bibliographies the document names with \\bibliography or \\addbibresource"),
			};
			const item = new vscode.TreeItem(`${titles[node.group]} (${node.count})`, node.count === 0 ? vscode.TreeItemCollapsibleState.None
				: node.group === 'files' || node.group === 'notCited' ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.Expanded);
			item.id = `group:${node.group}`;
			item.tooltip = tooltips[node.group];
			item.iconPath = node.group === 'missing' ? new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('list.errorForeground'))
				: node.group === 'cited' ? new vscode.ThemeIcon('circle-filled')
					: node.group === 'notCited' ? new vscode.ThemeIcon('circle-outline')
						: new vscode.ThemeIcon('library');
			return item;
		}
		if (node.kind === 'file') {
			const bib = node.bibliography;
			const item = new vscode.TreeItem(bib.library ? vscode.l10n.t("Pollis' Library") : path.basename(bib.file));
			item.description = bib.library ? 'pollis.bib' : bib.exists ? undefined : vscode.l10n.t("not found");
			item.tooltip = bib.library ? vscode.l10n.t("{0}: Pollis' library of references, which Build LaTeX Project finds", '\\bibliography{pollis}') : bib.file;
			item.iconPath = new vscode.ThemeIcon(bib.exists || bib.library ? 'book' : 'warning');
			if (bib.exists) {
				item.command = { command: 'vscode.open', title: vscode.l10n.t("Open"), arguments: [vscode.Uri.file(bib.file)] };
			}
			return item;
		}
		const entry = this.state?.entries.get(node.key);
		const work = this.libraryWorks.get(node.key);
		const cites = this.state?.citations.filter(citation => citation.key === node.key) ?? [];
		const item = new vscode.TreeItem(node.key);
		item.id = `work:${node.group}:${node.key}`;
		if (entry) {
			item.description = workLine(entryAuthors(entry), entry.fields.year, entry.fields.title);
		} else if (work) {
			item.description = workLine(work.authors, work.year, work.title);
		} else {
			item.description = vscode.l10n.t("not in the library either");
		}
		const tooltip = new vscode.MarkdownString();
		tooltip.appendText(String(item.description));
		tooltip.appendMarkdown('\n\n');
		tooltip.appendText(entry ? `${path.basename(entry.file)}:${entry.line + 1}` : this.inPollisBib(node.key) ? vscode.l10n.t("Pollis' library (pollis.bib)") : work ? vscode.l10n.t("In the library, not in the document's bibliography") : vscode.l10n.t("In no bibliography"));
		if (cites.length) {
			tooltip.appendMarkdown('\n\n');
			tooltip.appendText(cites.length === 1 ? vscode.l10n.t("Cited once") : vscode.l10n.t("Cited {0} times", cites.length));
		}
		item.tooltip = tooltip;
		if (node.group === 'cited' && cites.length > 1) {
			item.description = `${item.description}  ${cites.length}×`;
		}
		item.contextValue = node.group === 'missing' ? (work ? 'missingInLibrary' : 'missing') : node.group;
		item.iconPath = new vscode.ThemeIcon(work?.origin === 'user' ? 'account' : 'book');
		item.command = entry
			? { command: 'pollis.latex.reveal', title: vscode.l10n.t("Go to the Entry"), arguments: [entry.file, entry.line] }
			: cites.length ? { command: 'pollis.latex.reveal', title: vscode.l10n.t("Go to the Citation"), arguments: [cites[0].file, cites[0].line] } : undefined;
		return item;
	}

	// --- The actions of the view

	/** The key of a node of the view, or of a command's argument. */
	private static keyOf(argument: unknown): string | undefined {
		if (typeof argument === 'string') {
			return argument;
		}
		const node = argument as ReferenceNode | undefined;
		return node?.kind === 'work' ? node.key : undefined;
	}

	/** The LaTeX editor to insert into: the active one, else a visible one of the document. */
	private latexEditor(): vscode.TextEditor | undefined {
		const active = vscode.window.activeTextEditor;
		if (active?.document.languageId === 'latex') {
			return active;
		}
		return vscode.window.visibleTextEditors.find(editor => editor.document.languageId === 'latex');
	}

	/** Puts \COMMAND{key} at the cursor of the LaTeX editor, or, inside the keys of a citation, the key after a comma. */
	async insertCitation(argument: unknown, command: 'citet' | 'citep'): Promise<void> {
		const key = References.keyOf(argument);
		const editor = this.latexEditor();
		if (!key || !editor) {
			if (key) {
				void vscode.window.showInformationMessage(vscode.l10n.t("Open the LaTeX file to cite {0} in.", key));
			}
			return;
		}
		const position = editor.selection.active;
		const before = editor.document.lineAt(position.line).text.slice(0, position.character);
		const inside = INSIDE_CITATION.exec(before);
		const text = inside ? `${/[{,]\s*$/.test(inside[0]) ? '' : ','}${key}` : `\\${command}{${key}}`;
		await editor.edit(edit => edit.replace(editor.selection, text));
		await vscode.window.showTextDocument(editor.document, editor.viewColumn);
	}

	async copyKey(argument: unknown): Promise<void> {
		const key = References.keyOf(argument);
		if (key) {
			await vscode.env.clipboard.writeText(key);
		}
	}

	/** Goes to the place a key is cited, or lets the user choose among them. */
	async goToCitations(argument: unknown): Promise<void> {
		const key = References.keyOf(argument);
		const cites = this.state?.citations.filter(citation => citation.key === key) ?? [];
		if (!cites.length) {
			void vscode.window.showInformationMessage(vscode.l10n.t("{0} is not cited.", key ?? ''));
			return;
		}
		const chosen = cites.length === 1 ? cites[0] : (await vscode.window.showQuickPick(cites.map(citation => ({
			label: `${path.basename(citation.file)}:${citation.line + 1}`,
			detail: (this.read(citation.file) ?? '').split(/\r?\n/)[citation.line]?.trim(),
			citation,
		})), { title: vscode.l10n.t("The Citations of {0}", key ?? ''), matchOnDetail: true }))?.citation;
		if (chosen) {
			const document = await openFile(chosen.file);
			const editor = await vscode.window.showTextDocument(document);
			const range = new vscode.Range(chosen.line, chosen.start, chosen.line, chosen.end);
			editor.selection = new vscode.Selection(range.start, range.end);
			editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
		}
	}

	/** Takes out of its .bib file a work that is not cited, once the user agrees. */
	async removeFromBib(argument: unknown): Promise<void> {
		const key = References.keyOf(argument);
		const entry = key ? this.state?.entries.get(key) : undefined;
		if (!entry) {
			return;
		}
		const remove = vscode.l10n.t("Remove");
		const answer = await vscode.window.showWarningMessage(vscode.l10n.t("Remove {0} from {1}?", entry.key, path.basename(entry.file)), { modal: true }, remove);
		if (answer !== remove) {
			return;
		}
		const document = await openFile(entry.file);
		const text = document.getText();
		// The entry and the empty line after it
		let end = entry.end;
		while (end < text.length && (text[end] === '\n' || text[end] === '\r') && end - entry.end < 2) {
			end++;
		}
		const edit = new vscode.WorkspaceEdit();
		edit.delete(document.uri, new vscode.Range(document.positionAt(entry.start), document.positionAt(end)));
		await vscode.workspace.applyEdit(edit);
		await document.save();
		this.refresh();
	}

	/** Add from Library...: the user finds a work in the library; it is added to the document's bibliography and cited at the cursor. */
	async addFromLibrary(): Promise<void> {
		if (!this.state) {
			void vscode.window.showInformationMessage(vscode.l10n.t("Open a LaTeX file (.tex) to add a reference to it."));
			return;
		}
		const picker = vscode.window.createQuickPick<vscode.QuickPickItem & { readonly work?: ILibraryWork }>();
		picker.title = vscode.l10n.t("Add from Library");
		picker.placeholder = vscode.l10n.t("Search by author, title, year or key");
		picker.matchOnDescription = true;
		picker.matchOnDetail = true;
		picker.busy = true;
		picker.show();
		const works = await this.loadLibrary();
		picker.busy = false;
		if (!works.size) {
			picker.items = [{ label: vscode.l10n.t("The library could not be read: Add from Library needs Pollis' references.") }];
			return;
		}
		const mine = vscode.l10n.t("yours");
		picker.items = [...works.values()].map(work => ({
			label: workLine(work.authors, work.year, undefined) || work.key,
			description: work.origin === 'user' ? `${work.key} · ${mine}` : work.key,
			detail: [work.title, work.venue].filter(part => part).join(' — '),
			work,
		}));
		const chosen = await new Promise<ILibraryWork | undefined>(resolve => {
			picker.onDidAccept(() => {
				resolve(picker.selectedItems[0]?.work);
				picker.hide();
			});
			picker.onDidHide(() => resolve(undefined));
		});
		picker.dispose();
		if (chosen && await this.addWork(chosen.key)) {
			await this.insertCitation(chosen.key, 'citet');
		}
	}

	/**
	 * Adds the library's work `key` to the document's bibliography: nothing to do when a .bib of the document has it or
	 * it names Pollis' library, which has it; else its entry is copied at the end of the document's first .bib, which is
	 * made, as ROOT.bib, when the document names none. Whether the document can now cite it.
	 */
	async addWork(argument: unknown): Promise<boolean> {
		const key = References.keyOf(argument);
		const work = key ? (await this.loadLibrary()).get(key) : undefined;
		const state = this.state;
		if (!key || !state) {
			return false;
		}
		if (this.known(key)) {
			return true;
		}
		if (!work) {
			void vscode.window.showWarningMessage(vscode.l10n.t("The library has no work {0}.", key));
			return false;
		}
		const named = state.bibliographies.find(bib => !bib.library);
		if (isUnsaved(state.root) && !named?.exists) {
			return this.saveThenAdd(state.root, key);
		}
		const file = named?.file ?? path.join(path.dirname(state.root), `${path.basename(state.root, path.extname(state.root))}.bib`);
		if (!fs.existsSync(file)) {
			await fs.promises.writeFile(file, '', 'utf8');
		}
		const document = await openFile(file);
		const text = document.getText();
		const separator = !text.length ? '' : text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
		const edit = new vscode.WorkspaceEdit();
		edit.insert(document.uri, document.positionAt(text.length), `${separator}${work.bibtex}\n`);
		await vscode.workspace.applyEdit(edit);
		await document.save();
		if (!named) {
			const name = path.basename(file, '.bib');
			const command = `\\bibliography{${name}}`;
			const add = vscode.l10n.t("Add {0}", command);
			void vscode.window.showInformationMessage(vscode.l10n.t("{0} is in {1}, which the document does not name yet: {2} before {3} lists its references.", key, path.basename(file), command, '\\end{document}'), add).then(async answer => {
				if (answer === add) {
					await this.addBibliography(state.root, name);
				}
			});
		}
		this.refresh();
		return true;
	}

	/** Adds a work to a document not saved yet, whose .bib goes beside it: once the user saves it. */
	private async saveThenAdd(root: string, key: string): Promise<boolean> {
		const save = vscode.l10n.t("Save...");
		const answer = await vscode.window.showInformationMessage(vscode.l10n.t("Save the document to add {0}: its entry goes in a .bib file beside it.", key), save);
		if (answer !== save || !await vscode.workspace.save(uriOf(root))) {
			return false;
		}
		this.refresh();
		return this.state && !isUnsaved(this.state.root) ? this.addWork(key) : false;
	}

	/** Puts \bibliography{name} before \end{document} in the root file. */
	private async addBibliography(root: string, name: string): Promise<void> {
		const document = await openFile(root);
		const index = document.getText().lastIndexOf('\\end{document}');
		if (index < 0) {
			return;
		}
		const edit = new vscode.WorkspaceEdit();
		edit.insert(document.uri, document.positionAt(index), `\\bibliography{${name}}\n\n`);
		await vscode.workspace.applyEdit(edit);
		this.refresh();
	}

	// --- The editor

	/** The keys of the document's bibliographies, then the library's, inside the keys of a citation. */
	async provideCompletionItems(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.CompletionItem[] | undefined> {
		const before = document.lineAt(position.line).text.slice(0, position.character);
		if (!INSIDE_CITATION.test(before)) {
			return undefined;
		}
		const works = await this.loadLibrary();
		const range = document.getWordRangeAtPosition(position, new RegExp(KEY.source));
		const items: vscode.CompletionItem[] = [];
		const seen = new Set<string>();
		for (const entry of this.state?.entries.values() ?? []) {
			seen.add(entry.key);
			const item = new vscode.CompletionItem({ label: entry.key, description: workLine(entryAuthors(entry), entry.fields.year, undefined) }, vscode.CompletionItemKind.Reference);
			item.detail = entry.fields.title;
			item.documentation = path.basename(entry.file);
			item.sortText = `0${entry.key}`;
			item.filterText = `${entry.key} ${entryAuthors(entry)} ${entry.fields.year ?? ''} ${entry.fields.title ?? ''}`;
			item.range = range;
			items.push(item);
		}
		for (const work of works.values()) {
			if (seen.has(work.key)) {
				continue;
			}
			const item = new vscode.CompletionItem({ label: work.key, description: workLine(work.authors, work.year, undefined) }, vscode.CompletionItemKind.Reference);
			item.detail = work.title;
			item.documentation = this.inPollisBib(work.key) ? vscode.l10n.t("Pollis' library (pollis.bib)") : vscode.l10n.t("From the library: its entry is added to the document's .bib");
			item.sortText = `1${work.key}`;
			item.filterText = `${work.key} ${work.authors} ${work.year ?? ''} ${work.title}`;
			item.range = range;
			item.command = { command: 'pollis.latex.addLibraryWork', title: vscode.l10n.t("Add from Library"), arguments: [work.key] };
			items.push(item);
		}
		return items;
	}

	/** The work of the key under the cursor, inside a citation. */
	async provideHover(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover | undefined> {
		const range = document.getWordRangeAtPosition(position, new RegExp(KEY.source));
		if (!range || !INSIDE_CITATION.test(document.lineAt(position.line).text.slice(0, range.start.character))) {
			return undefined;
		}
		const key = document.getText(range);
		const entry = this.state?.entries.get(key);
		const work = (await this.loadLibrary()).get(key);
		const text = new vscode.MarkdownString();
		if (entry) {
			text.appendText(workLine(entryAuthors(entry), entry.fields.year, entry.fields.title));
			const venue = entry.fields.journal ?? entry.fields.booktitle ?? entry.fields.publisher;
			if (venue) {
				text.appendMarkdown('\n\n*');
				text.appendText(venue);
				text.appendMarkdown('*');
			}
			text.appendMarkdown('\n\n');
			text.appendText(`${path.basename(entry.file)}:${entry.line + 1}`);
		} else if (work) {
			text.appendText(workLine(work.authors, work.year, work.title));
			if (work.venue) {
				text.appendMarkdown('\n\n*');
				text.appendText(work.venue);
				text.appendMarkdown('*');
			}
			text.appendMarkdown('\n\n');
			text.appendText(this.inPollisBib(key) ? vscode.l10n.t("Pollis' library (pollis.bib)") : vscode.l10n.t("In the library, not in the document's bibliography"));
		} else {
			text.appendText(vscode.l10n.t("{0} is in no bibliography of the document, nor in the library.", key));
		}
		const doi = entry?.fields.doi ?? work?.doi;
		if (doi) {
			text.appendMarkdown(`\n\n[doi:${doi.replace(/[\[\]()]/g, '')}](https://doi.org/${encodeURI(doi)})`);
		}
		return new vscode.Hover(text, range);
	}

	/** Add from Library, on a key in no bibliography that the library has. */
	provideCodeActions(document: vscode.TextDocument, _range: vscode.Range, context: vscode.CodeActionContext): vscode.CodeAction[] {
		return context.diagnostics.filter(diagnostic => diagnostic.code === 'inLibrary').map(diagnostic => {
			const key = document.getText(diagnostic.range);
			const action = new vscode.CodeAction(vscode.l10n.t("Add {0} from the Library", key), vscode.CodeActionKind.QuickFix);
			action.command = { command: 'pollis.latex.addLibraryWork', title: action.title, arguments: [key] };
			action.diagnostics = [diagnostic];
			action.isPreferred = true;
			return action;
		});
	}

	dispose(): void {
		this.changed.dispose();
		this.diagnostics.dispose();
	}
}
