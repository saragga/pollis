/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The DuckDB REPL and Extensions views of the SQL pane, as the Julia pane has Workspace and Packages: what each
// duckdb> terminal of this window holds, as its shell writes it after each command (node/duckdbShellState.ts). The
// DuckDB REPL lists its tables and views, opening into their columns, those the last command made in green and those
// it changed in amber; its variables (SET VARIABLE); its macros; and the databases the user attached. Extensions lists
// the extensions installed, those loaded first. A shell's file counts only while a terminal of this window runs it. The
// DuckDB REPL lists beside the terminals the notebooks whose SQL cells run on DuckDB (duckdbNotebookStates.ts).

import * as dom from '../../../../base/browser/dom.js';
import { ActionBar } from '../../../../base/browser/ui/actionbar/actionbar.js';
import { IListVirtualDelegate } from '../../../../base/browser/ui/list/list.js';
import { IObjectTreeElement, ITreeContextMenuEvent, ITreeNode, ITreeRenderer } from '../../../../base/browser/ui/tree/tree.js';
import { IAction, toAction } from '../../../../base/common/actions.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { basename, joinPath } from '../../../../base/common/resources.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { URI } from '../../../../base/common/uri.js';
import { isCodeEditor } from '../../../../editor/browser/editorBrowser.js';
import { localize } from '../../../../nls.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { FileChangeType, IFileService } from '../../../../platform/files/common/files.js';
import { IHoverService } from '../../../../platform/hover/browser/hover.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { WorkbenchObjectTree } from '../../../../platform/list/browser/listService.js';
import { alignTreeIndentToIcons } from '../../../browser/parts/views/iconAlignedTreeIndent.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IViewPaneOptions, ViewPane } from '../../../browser/parts/views/viewPane.js';
import { IViewDescriptorService } from '../../../common/views.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { ITerminalService } from '../../terminal/browser/terminal.js';
import { IDuckDBNotebookStatesService } from './duckdbNotebookStates.js';
import { DUCKDB_SHELLS_FOLDER, IShellColumn, IShellDatabase, IShellExtension, IShellObject, IShellState } from '../common/duckdbShellState.js';
import './media/connectionsView.css';

/** An item of the views. */
type ShellItem =
	| { readonly kind: 'shell'; readonly id: string; readonly state: IShellState }
	| { readonly kind: 'object'; readonly id: string; readonly object: IShellObject; readonly name: string; readonly label: string; readonly state: IShellState }
	| { readonly kind: 'column'; readonly id: string; readonly column: IShellColumn; readonly name: string }
	| { readonly kind: 'variable'; readonly id: string; readonly variable: IShellState['variables'][number]; readonly name: string }
	| { readonly kind: 'group'; readonly id: string; readonly title: string; readonly icon: ThemeIcon; readonly count: number; readonly hover: string }
	| { readonly kind: 'macro'; readonly id: string; readonly macro: IShellState['macros'][number]; readonly name: string }
	| { readonly kind: 'database'; readonly id: string; readonly database: IShellDatabase; readonly name: string }
	| { readonly kind: 'extension'; readonly id: string; readonly extension: IShellExtension; readonly state: IShellState }
	| { readonly kind: 'none'; readonly id: string; readonly label: string; readonly icon: ThemeIcon; readonly hover: string }
	| { readonly kind: 'message'; readonly id: string; readonly text: string };

/** A name as SQL writes it: in double quotes unless it is a plain lower-case word. */
function quoted(name: string): string {
	return /^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`;
}

/** A number of rows, as the views write it. */
function rowsText(rows: number): string {
	return rows === 1 ? localize('duckdbRepl.row', "1 row") : localize('duckdbRepl.rows', "{0} rows", rows.toLocaleString('en-GB'));
}

/** A number of columns, as the views write it. */
function columnsText(columns: number): string {
	return columns === 1 ? localize('duckdbRepl.column', "1 column") : localize('duckdbRepl.columns', "{0} columns", columns);
}

/** What tells a shell apart: the notebook it belongs to and its kernel, or the process of its terminal. */
function shellKey(state: IShellState): string {
	return state.notebook ? `${state.kernel}:${state.notebook}` : String(state.pid);
}

const SQL_REPL = localize('duckdbRepl.repl', "SQL REPL");
const SQL_NOTEBOOK_KERNEL = localize('duckdbRepl.kernel', "SQL Notebook Kernel");

/** The name of a shell: SQL REPL, and the file it opened or that its database is in memory; or SQL Notebook Kernel, in memory, and the notebook, with Julia when its SQL cells run there. */
function shellLabel(state: IShellState): { label: string; description: string } {
	if (state.notebook) {
		const name = basename(URI.parse(state.notebook));
		// In memory first, where a narrow pane does not cut it off
		return { label: SQL_NOTEBOOK_KERNEL, description: state.kernel === 'julia' ? localize('duckdbRepl.inMemoryInJulia', "in memory, in Julia · {0}", name) : localize('duckdbRepl.inMemoryOf', "in memory · {0}", name) };
	}
	return { label: SQL_REPL, description: state.file ? basename(URI.file(state.file)) : localize('duckdbRepl.inMemory', "in memory") };
}

interface IShellTemplate {
	readonly row: HTMLElement;
	readonly icon: HTMLElement;
	readonly name: HTMLElement;
	readonly description: HTMLElement;
	readonly actionBar: ActionBar;
	readonly disposables: DisposableStore;
}

class ShellDelegate implements IListVirtualDelegate<ShellItem> {
	getHeight(): number {
		return 22;
	}
	hasDynamicHeight(item: ShellItem): boolean {
		return item.kind === 'message';
	}
	getTemplateId(): string {
		return ShellRenderer.TEMPLATE_ID;
	}
}

/** The prompt of the SQL> terminal, set apart in its colour in the messages of the views. */
const SQL_PROMPT = 'SQL>';

class ShellRenderer implements ITreeRenderer<ShellItem, void, IShellTemplate> {

	static readonly TEMPLATE_ID = 'duckdbShellItem';
	readonly templateId = ShellRenderer.TEMPLATE_ID;

	constructor(
		private readonly hoverService: IHoverService,
		private readonly inlineActions: (item: ShellItem) => IAction[],
	) { }

	renderTemplate(container: HTMLElement): IShellTemplate {
		const row = dom.append(container, dom.$('.database-item'));
		const icon = dom.append(row, dom.$('span.icon'));
		const name = dom.append(row, dom.$('span.name'));
		const description = dom.append(row, dom.$('span.description'));
		const actionBar = new ActionBar(dom.append(row, dom.$('.actions')));
		return { row, icon, name, description, actionBar, disposables: new DisposableStore() };
	}

	renderElement(node: ITreeNode<ShellItem, void>, _index: number, template: IShellTemplate): void {
		const item = node.element;
		let icon: ThemeIcon;
		let name: string;
		let description = '';
		let hover: string | undefined;
		let changed: 'new' | 'changed' | undefined;
		switch (item.kind) {
			case 'shell': {
				icon = item.state.notebook ? Codicon.notebook : Codicon.terminal;
				({ label: name, description } = shellLabel(item.state));
				hover = item.state.kernel === 'julia' ? localize('duckdbRepl.juliaNotebookHover', "The in-memory database of this notebook's Julia, which its SQL cells and sql(\"...\") in its Julia cells use")
					: item.state.notebook ? localize('duckdbRepl.notebookHover', "The in-memory database of the SQL cells of this notebook")
						: item.state.file || localize('duckdbRepl.inMemoryHover', "An SQL> terminal on an in-memory database");
				break;
			}
			case 'object': {
				const { object } = item;
				icon = object.kind === 'view' ? Codicon.eye : Codicon.table;
				name = item.label;
				description = [
					object.kind === 'view' ? localize('duckdbRepl.view', "view") : undefined,
					object.rows !== undefined ? rowsText(object.rows) : undefined,
					object.columns?.length ? columnsText(object.columns.length) : undefined,
				].filter(part => part).join(', ');
				changed = object.changed;
				hover = [
					item.name,
					changed === 'new' ? localize('duckdbRepl.made', "Made by the last command") : changed === 'changed' ? localize('duckdbRepl.changed', "Changed by the last command") : undefined,
					object.kind === 'table' && object.rows !== undefined ? localize('duckdbRepl.estimate', "Rows as DuckDB estimates them") : undefined,
				].filter(line => line).join('\n');
				break;
			}
			case 'column':
				icon = Codicon.symbolField;
				name = item.column.name;
				description = item.column.type;
				break;
			case 'variable':
				icon = Codicon.symbolVariable;
				name = item.variable.name;
				description = item.variable.value;
				hover = `${item.name}\n${item.variable.type}`;
				break;
			case 'group':
				icon = item.icon;
				name = item.title;
				description = String(item.count);
				hover = item.hover;
				break;
			case 'macro':
				icon = Codicon.symbolFunction;
				name = `${item.macro.name}(${item.macro.parameters.join(', ')})`;
				description = item.macro.table ? localize('duckdbRepl.tableMacro', "table macro") : '';
				break;
			case 'database':
				icon = Codicon.database;
				name = item.database.name;
				description = [item.database.readonly ? localize('duckdbRepl.readOnly', "read-only") : undefined, localize('duckdbRepl.tables', "{0} tables", item.database.objects.length)].filter(part => part).join(', ');
				hover = item.database.path;
				break;
			case 'extension':
				icon = item.extension.loaded ? Codicon.circleFilled : Codicon.circleOutline;
				name = item.extension.name;
				description = item.extension.version ?? '';
				hover = [
					item.extension.description,
					item.extension.loaded ? localize('duckdbRepl.loaded', "Loaded") : localize('duckdbRepl.installed', "Installed, not loaded: DuckDB loads it when a query needs it"),
					item.extension.path,
				].filter(line => line).join('\n');
				break;
			case 'none':
				icon = item.icon;
				name = item.label;
				description = localize('duckdbRepl.noneRunning', "none running");
				hover = item.hover;
				break;
			case 'message':
				icon = Codicon.info;
				name = item.text;
				break;
		}
		template.row.classList.toggle('message', item.kind === 'message');
		template.row.classList.toggle('made', changed === 'new');
		template.row.classList.toggle('changed', changed === 'changed');
		template.icon.className = `icon ${ThemeIcon.asClassName(icon)}`;
		if (item.kind === 'message') {
			// SQL> in the ochre of the prompt of the SQL> terminal
			dom.reset(template.name, ...name.split(SQL_PROMPT).flatMap((part, i) => i ? [dom.$('span.sql-prompt', undefined, SQL_PROMPT), part] : [part]));
		} else {
			template.name.textContent = name;
		}
		template.description.textContent = description;
		if (hover) {
			template.disposables.add(this.hoverService.setupDelayedHover(template.row, { content: hover }));
		}
		template.actionBar.clear();
		template.actionBar.push(this.inlineActions(item), { icon: true, label: false });
	}

	disposeElement(_node: ITreeNode<ShellItem, void>, _index: number, template: IShellTemplate): void {
		template.disposables.clear();
	}

	disposeTemplate(template: IShellTemplate): void {
		template.actionBar.dispose();
		template.disposables.dispose();
	}
}

/** A view of the duckdb> shells of this window: reads their states, matched to the terminals running them. */
abstract class DuckDBShellsView extends ViewPane {

	private tree: WorkbenchObjectTree<ShellItem> | undefined;
	private folder: URI | undefined;
	/** The ids of the items opened, kept as the shells write again; a shell opens at first. */
	private readonly expanded = new Set<string>();
	/** The items listed once, so that one open at first and then closed by the user stays closed. */
	private readonly seen = new Set<string>();
	private readonly refreshScheduler = this._register(new RunOnceScheduler(() => this.refresh(), 100));

	constructor(
		options: IViewPaneOptions,
		@IKeybindingService keybindingService: IKeybindingService,
		@IContextMenuService contextMenuService: IContextMenuService,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IViewDescriptorService viewDescriptorService: IViewDescriptorService,
		@IInstantiationService instantiationService: IInstantiationService,
		@IOpenerService openerService: IOpenerService,
		@IThemeService themeService: IThemeService,
		@IHoverService hoverService: IHoverService,
		@IFileService private readonly fileService: IFileService,
		@IPathService private readonly pathService: IPathService,
		@ITerminalService private readonly terminalService: ITerminalService,
		@IClipboardService private readonly clipboardService: IClipboardService,
		@IEditorService private readonly editorService: IEditorService,
		@IDuckDBNotebookStatesService private readonly notebookStatesService: IDuckDBNotebookStatesService,
	) {
		super(options, keybindingService, contextMenuService, configurationService, contextKeyService, viewDescriptorService, instantiationService, openerService, themeService, hoverService);
		this._register(this.terminalService.onDidCreateInstance(() => this.refreshScheduler.schedule(1000)));
		this._register(this.terminalService.onDidDisposeInstance(() => this.refreshScheduler.schedule()));
		this._register(this.notebookStatesService.onDidChange(() => this.refreshScheduler.schedule()));
	}

	/** The items the view lists, from the shells' states. */
	protected abstract elements(states: readonly IShellState[]): IObjectTreeElement<ShellItem>[];

	protected override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		const root = dom.append(container, dom.$('.databases-view'));
		const treeContainer = dom.append(root, dom.$('.databases-tree'));
		this.tree = this._register(this.instantiationService.createInstance(
			WorkbenchObjectTree<ShellItem>,
			'DuckDBShell',
			treeContainer,
			new ShellDelegate(),
			[new ShellRenderer(this.hoverService, item => this.inlineActions(item))],
			{
				identityProvider: { getId: (item: ShellItem) => item.id },
				supportDynamicHeights: true,
				accessibilityProvider: {
					getAriaLabel: (item: ShellItem) => item.kind === 'message' ? item.text : item.id,
					getWidgetAriaLabel: () => this.title,
				},
			},
		));
		this._register(alignTreeIndentToIcons(this.tree, this.configurationService));
		this._register(this.tree.onDidChangeContentHeight(() => this._onDidChangeContentHeight.fire()));
		this._register(this.tree.onDidChangeCollapseState(e => {
			if (e.node.element) {
				if (e.node.collapsed) {
					this.expanded.delete(e.node.element.id);
				} else {
					this.expanded.add(e.node.element.id);
				}
			}
		}));
		this._register(this.tree.onContextMenu(e => this.onContextMenu(e)));
		this._register(this.onDidChangeBodyVisibility(visible => {
			if (visible) {
				this.refreshScheduler.schedule(0);
			}
		}));
		this.watch();
	}

	/** Watches the folder of the states, which may not exist yet, and reads them again when one changes. */
	private async watch(): Promise<void> {
		const home = await this.pathService.userHome();
		if (this._store.isDisposed) {
			return;
		}
		const folder = this.folder = joinPath(home, ...DUCKDB_SHELLS_FOLDER);
		// Made now, as a folder that does not exist yet cannot be watched
		try {
			await this.fileService.createFolder(folder);
		} catch {
			// There already
		}
		if (this._store.isDisposed) {
			return;
		}
		const watcher = this._register(this.fileService.createWatcher(folder, { recursive: false, excludes: [] }));
		this._register(watcher.onDidChange(e => {
			if (e.affects(folder, FileChangeType.ADDED, FileChangeType.UPDATED, FileChangeType.DELETED) && this.isBodyVisible()) {
				this.refreshScheduler.schedule();
			}
		}));
		this.refreshScheduler.schedule(0);
	}

	/** The processes of this window's terminals. */
	private terminalProcesses(): Set<number> {
		return new Set(this.terminalService.instances.map(instance => instance.processId).filter((pid): pid is number => pid !== undefined));
	}

	private async refresh(): Promise<void> {
		if (!this.folder || !this.tree) {
			return;
		}
		const running = this.terminalProcesses();
		const states: IShellState[] = [];
		try {
			const folder = await this.fileService.resolve(this.folder);
			for (const child of folder.children ?? []) {
				const pid = Number(/^(?<pid>\d+)\.json$/.exec(child.name)?.groups?.pid);
				if (!running.has(pid)) {
					continue;
				}
				try {
					states.push(JSON.parse((await this.fileService.readFile(child.resource)).value.toString()));
				} catch {
					// Being written: read at its next change
				}
			}
		} catch {
			// No shell has written yet
		}
		this.tree.setChildren(null, this.elements([...states.sort((a, b) => a.pid - b.pid), ...this.notebookStatesService.states]));
	}

	/** An item that opens into `children`: open while the user keeps it open, and, when `open`, at first. */
	protected openable(element: ShellItem, children: IObjectTreeElement<ShellItem>[], open = false): IObjectTreeElement<ShellItem> {
		if (open && !this.seen.has(element.id)) {
			this.expanded.add(element.id);
		}
		this.seen.add(element.id);
		return { element, children, collapsible: children.length > 0, collapsed: !this.expanded.has(element.id) };
	}

	/** The name Copy Name and Insert at Cursor give. */
	private nameOf(item: ShellItem): string | undefined {
		switch (item.kind) {
			case 'object': case 'column': case 'variable': case 'macro': case 'database': return item.name;
			case 'extension': return item.extension.name;
			default: return undefined;
		}
	}

	/** Runs `sql` in the duckdb> terminal of the shell `pid`, and shows it. */
	private async runInShell(pid: number, sql: string): Promise<void> {
		const instance = this.terminalService.instances.find(candidate => candidate.processId === pid);
		if (instance) {
			this.terminalService.setActiveInstance(instance);
			await this.terminalService.revealTerminal(instance, true);
			await instance.sendText(sql, true);
		}
	}

	/** Puts `text` at the cursors of the active editor. */
	private insertAtCursor(text: string): void {
		const editor = this.editorService.activeTextEditorControl;
		if (isCodeEditor(editor) && editor.hasModel()) {
			editor.executeEdits('pollis.duckdbRepl', editor.getSelections().map(range => ({ range, text })));
			editor.focus();
		}
	}

	private showAction(item: ShellItem & { kind: 'object' }): IAction {
		return toAction({
			id: 'pollis.duckdbRepl.show',
			label: localize('duckdbRepl.show', "Show in the SQL REPL"),
			class: ThemeIcon.asClassName(Codicon.terminal),
			run: () => this.runInShell(item.state.pid, `FROM ${item.name};`),
		});
	}

	private loadAction(item: ShellItem & { kind: 'extension' }): IAction {
		return toAction({
			id: 'pollis.duckdbRepl.load',
			label: localize('duckdbRepl.load', "Load in the SQL REPL"),
			class: ThemeIcon.asClassName(Codicon.play),
			run: () => this.runInShell(item.state.pid, `LOAD ${quoted(item.extension.name)};`),
		});
	}

	private inlineActions(item: ShellItem): IAction[] {
		if (item.kind === 'object' && !item.state.notebook) {
			return [this.showAction(item)];
		}
		if (item.kind === 'extension' && !item.extension.loaded) {
			return [this.loadAction(item)];
		}
		return [];
	}

	private onContextMenu(e: ITreeContextMenuEvent<ShellItem | null>): void {
		const item = e.element;
		const name = item && this.nameOf(item);
		if (!item || !name) {
			return;
		}
		const actions: IAction[] = [];
		actions.push(...this.inlineActions(item));
		actions.push(toAction({ id: 'pollis.duckdbRepl.copyName', label: localize('duckdbRepl.copyName', "Copy Name"), run: () => this.clipboardService.writeText(name) }));
		if (item.kind !== 'extension') {
			actions.push(toAction({ id: 'pollis.duckdbRepl.insert', label: localize('duckdbRepl.insertAtCursor', "Insert at Cursor"), run: () => this.insertAtCursor(name) }));
		}
		this.contextMenuService.showContextMenu({ getAnchor: () => e.anchor, getActions: () => actions });
	}

	override focus(): void {
		super.focus();
		this.tree?.domFocus();
	}

	override get contentHeight(): number | undefined {
		return this.tree?.contentHeight || undefined;
	}

	protected override layoutBody(height: number, width: number): void {
		super.layoutBody(height, width);
		this.tree?.layout(height, width);
	}
}

/** The SQL Workspace: what each SQL> terminal and each SQL notebook of this window holds. */
export class DuckDBReplView extends DuckDBShellsView {

	static readonly ID = 'pollis.databases.duckdbRepl';

	/** An entry for each SQL> terminal and each notebook, or, as in the Julia pane, one that says that none runs. */
	protected override elements(states: readonly IShellState[]): IObjectTreeElement<ShellItem>[] {
		const entries = (shells: readonly IShellState[], none: ShellItem & { kind: 'none' }): IObjectTreeElement<ShellItem>[] => shells.length
			? shells.map(state => this.openable({ kind: 'shell', id: `shell:${shellKey(state)}`, state }, this.contents(state), true))
			: [{ element: none }];
		return [
			...entries(states.filter(state => !state.notebook), {
				kind: 'none', id: 'none:repl', label: SQL_REPL, icon: Codicon.terminal,
				hover: localize('duckdbRepl.noRepl', "Open an SQL> terminal with SQL REPL in the + menu of the terminal to see its tables, variables and macros here."),
			}),
			...entries(states.filter(state => state.notebook), {
				kind: 'none', id: 'none:kernel', label: SQL_NOTEBOOK_KERNEL, icon: Codicon.notebook,
				hover: localize('duckdbRepl.noKernel', "Run an SQL cell of a notebook, with the kernel DuckDB SQL (Pollis) or a Julia kernel, to see its tables, variables and macros here."),
			}),
		];
	}

	private contents(state: IShellState): IObjectTreeElement<ShellItem>[] {
		const prefix = `${shellKey(state)}:`;
		const objectElement = (object: IShellObject, database?: string): IObjectTreeElement<ShellItem> => {
			// As a query names it: temp.x for a TEMP table, the database first for one attached, the schema unless main
			const label = [object.temporary ? 'temp' : undefined, object.schema !== 'main' ? object.schema : undefined, object.name].filter((part): part is string => !!part);
			const parts = database ? [database, ...label] : label;
			const item: ShellItem = {
				kind: 'object', id: `${prefix}${parts.join('.')}`, object, state,
				name: parts.map(quoted).join('.'),
				label: label.join('.'),
			};
			const columns = (object.columns ?? []).map((column): IObjectTreeElement<ShellItem> => ({
				element: { kind: 'column', id: `${item.id}:${column.name}`, column, name: quoted(column.name) },
			}));
			return this.openable(item, columns);
		};
		const elements: IObjectTreeElement<ShellItem>[] = state.objects.map(object => objectElement(object));
		for (const variable of state.variables) {
			elements.push({ element: { kind: 'variable', id: `${prefix}variable:${variable.name}`, variable, name: `getvariable('${variable.name.replace(/'/g, `''`)}')` } });
		}
		if (state.macros.length) {
			elements.push(this.openable(
				{ kind: 'group', id: `${prefix}macros`, title: localize('duckdbRepl.macros', "Macros"), icon: Codicon.symbolFunction, count: state.macros.length, hover: localize('duckdbRepl.macrosHover', "The macros made with CREATE MACRO") },
				state.macros.map(macro => ({ element: { kind: 'macro', id: `${prefix}macro:${macro.schema}.${macro.name}`, macro, name: quoted(macro.name) } })),
			));
		}
		if (state.databases.length) {
			elements.push(this.openable(
				{ kind: 'group', id: `${prefix}attached`, title: localize('duckdbRepl.attached', "Attached"), icon: Codicon.database, count: state.databases.length, hover: localize('duckdbRepl.attachedHover', "The databases attached with ATTACH. Those of Pollis and the Shared Session of the Julia REPL are in the other views of the pane.") },
				state.databases.map(database => this.openable(
					{ kind: 'database', id: `${prefix}database:${database.name}`, database, name: quoted(database.name) },
					database.objects.map(object => objectElement(object, database.name)),
				)),
			));
		}
		if (!elements.length) {
			elements.push({ element: { kind: 'message', id: `${prefix}none`, text: localize('duckdbRepl.nothing', "Nothing yet: the tables, views, variables and macros made here are listed. The result of a query, and the tables its WITH names, are not kept: CREATE TABLE name AS before the query keeps its result.") } });
		}
		return elements;
	}
}

/** Extensions: the DuckDB extensions installed, those loaded in each duckdb> terminal first. */
export class DuckDBExtensionsView extends DuckDBShellsView {

	static readonly ID = 'pollis.databases.duckdbExtensions';

	protected override elements(states: readonly IShellState[]): IObjectTreeElement<ShellItem>[] {
		const terminals = states.filter(state => !state.notebook);
		if (!terminals.length) {
			return [{ element: { kind: 'message', id: 'empty', text: localize('duckdbExtensions.empty', "No SQL> terminal is open. Open one with SQL REPL in the + menu of the terminal; the extensions it has loaded and installed are listed here.") } }];
		}
		const extensions = (state: IShellState) => state.extensions.map((extension): IObjectTreeElement<ShellItem> => ({
			element: { kind: 'extension', id: `${shellKey(state)}:extension:${extension.name}`, extension, state },
		}));
		return terminals.length === 1
			? extensions(terminals[0])
			: terminals.map(state => this.openable({ kind: 'shell', id: `shell:${shellKey(state)}`, state }, extensions(state), true));
	}
}
