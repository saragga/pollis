/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as dom from '../../../../base/browser/dom.js';
import { IListRenderer, IListVirtualDelegate } from '../../../../base/browser/ui/list/list.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { MarkdownString } from '../../../../base/common/htmlContent.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ContextKeyExpr, IContextKey, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { FileChangeType, IFileService } from '../../../../platform/files/common/files.js';
import { IHoverService } from '../../../../platform/hover/browser/hover.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { WorkbenchList } from '../../../../platform/list/browser/listService.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IQuickInputService, IQuickPickItem } from '../../../../platform/quickinput/common/quickInput.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IViewPaneOptions, ViewAction, ViewPane } from '../../../browser/parts/views/viewPane.js';
import { IViewDescriptorService } from '../../../common/views.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import './media/connectionsView.css';
import { DUCKDB_QUERY_LOG, IQueryHistoryEntry, parseDuckDBQueryLog, RUN_IN_DUCKDB_TERMINAL_COMMAND_ID } from '../common/duckdbSql.js';

/** The queries the view lists, the newest first. */
const SHOWN_QUERIES = 500;

/** When the view was last cleared, in milliseconds since 1970: it lists only the queries run after. */
const CLEARED_KEY = 'pollis.databases.history.cleared';

/** Whether the view is cleared, so that Restore shows in its title. */
const HISTORY_CLEARED = new RawContextKey<boolean>('pollis.databases.historyCleared', false);

/** The sources the view lists, as a JSON array; unset, all of them. */
const SOURCES_KEY = 'pollis.databases.history.sources';

/** Whether the view lists only some sources, so that its filter shows filled. */
const HISTORY_FILTERED = new RawContextKey<boolean>('pollis.databases.historyFiltered', false);

type QuerySource = IQueryHistoryEntry['source'];

const QUERY_SOURCES: readonly QuerySource[] = ['duckdb', 'pollis', 'notebook'];

interface IQueryTemplate {
	readonly row: HTMLElement;
	readonly icon: HTMLElement;
	readonly sql: HTMLElement;
	readonly description: HTMLElement;
	readonly disposables: DisposableStore;
}

/** A query takes two lines: its SQL, then where it ran, its rows and how long it took; the date is in the hover. */
const QUERY_ROW_HEIGHT = 40;

class QueryDelegate implements IListVirtualDelegate<IQueryHistoryEntry> {
	getHeight(): number {
		return QUERY_ROW_HEIGHT;
	}
	getTemplateId(): string {
		return QueryRenderer.TEMPLATE_ID;
	}
}

/** Where a query was run: the prompt it was typed at, or a notebook. */
function sourceLabel(entry: IQueryHistoryEntry): string {
	switch (entry.source) {
		case 'duckdb': return 'duckdb>';
		case 'notebook': return localize('queryHistory.notebook', "notebook");
		case 'pollis': return 'pollis>';
	}
}

/** Where a query was run, as the hover says it. */
function sourceSentence(entry: IQueryHistoryEntry): string {
	switch (entry.source) {
		case 'duckdb': return localize('queryHistory.fromDuckDB', "Run in the DuckDB terminal, on {0}", entry.database ?? localize('queryHistory.memory', "an in-memory database"));
		case 'notebook': return entry.database
			? localize('queryHistory.fromNotebook', "Run in the notebook {0}", entry.database)
			: localize('queryHistory.fromUnsavedNotebook', "Run in an unsaved notebook");
		case 'pollis': return localize('queryHistory.fromPollisRepl', "Run in the Pollis REPL terminal, on the Shared Session");
	}
}

/** How long a query took: 0.024 s. */
function durationLabel(ms: number): string {
	return localize('queryHistory.seconds', "{0} s", (ms / 1000).toFixed(3));
}

function rowsLabel(rows: number): string {
	return rows === 1 ? localize('queryHistory.oneRow', "1 row") : localize('queryHistory.rows', "{0} rows", rows);
}

class QueryRenderer implements IListRenderer<IQueryHistoryEntry, IQueryTemplate> {

	static readonly TEMPLATE_ID = 'queryHistoryItem';
	readonly templateId = QueryRenderer.TEMPLATE_ID;

	constructor(private readonly hoverService: IHoverService) { }

	renderTemplate(container: HTMLElement): IQueryTemplate {
		const row = dom.append(container, dom.$('.database-item.query-item'));
		const icon = dom.append(row, dom.$('span.icon'));
		const text = dom.append(row, dom.$('.query-text'));
		const sql = dom.append(text, dom.$('span.name.query-sql'));
		const description = dom.append(text, dom.$('span.description'));
		return { row, icon, sql, description, disposables: new DisposableStore() };
	}

	renderElement(entry: IQueryHistoryEntry, _index: number, template: IQueryTemplate): void {
		template.disposables.clear();
		// A tick for a query that ran, a cross for one that failed
		const icon = entry.error ? Codicon.error : Codicon.check;
		template.icon.className = `icon ${ThemeIcon.asClassName(icon)}`;
		template.row.classList.toggle('failed', !!entry.error);
		template.row.classList.toggle('succeeded', !entry.error);
		template.sql.textContent = entry.sql.replace(/\s+/g, ' ').trim();
		const details = [sourceLabel(entry)];
		if (entry.rows !== undefined && !entry.error) {
			details.push(rowsLabel(entry.rows));
		}
		if (entry.durationMs !== undefined) {
			details.push(durationLabel(entry.durationMs));
		}
		template.description.textContent = details.join(' · ');

		const hover = new MarkdownString();
		hover.appendCodeblock('sql', entry.sql);
		const facts = [sourceSentence(entry), new Date(entry.time).toLocaleString()];
		if (entry.rows !== undefined && !entry.error) {
			facts.push(rowsLabel(entry.rows));
		}
		if (entry.durationMs !== undefined) {
			facts.push(durationLabel(entry.durationMs));
		}
		hover.appendText(facts.join(' · '));
		if (entry.error) {
			hover.appendText('\n\n').appendText(entry.error);
		}
		hover.appendText('\n\n').appendText(localize('queryHistory.click', "Click to run it again, copy it or open it in an editor."));
		template.disposables.add(this.hoverService.setupDelayedHover(template.row, { content: hover }));
	}

	disposeTemplate(template: IQueryTemplate): void {
		template.disposables.dispose();
	}
}

/**
 * The History view of the Databases view: the queries run in the duckdb> and Pollis REPL terminals and in the SQL
 * cells of notebooks, from the log they keep in ~/.pollis/duckdb; the newest first.
 */
export class QueryHistoryView extends ViewPane {

	static readonly ID = 'pollis.databases.history';

	private list: WorkbenchList<IQueryHistoryEntry> | undefined;
	private empty: HTMLElement | undefined;
	private readonly refreshScheduler = this._register(new RunOnceScheduler(() => this.refresh(), 500));
	private log: URI | undefined;
	private size: { readonly height: number; readonly width: number } | undefined;
	private readonly cleared: IContextKey<boolean>;
	private readonly filtered: IContextKey<boolean>;
	private emptyText: HTMLElement | undefined;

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
		@IQuickInputService private readonly quickInputService: IQuickInputService,
		@ICommandService private readonly commandService: ICommandService,
		@IClipboardService private readonly clipboardService: IClipboardService,
		@IEditorService private readonly editorService: IEditorService,
		@IStorageService private readonly storageService: IStorageService,
	) {
		super(options, keybindingService, contextMenuService, configurationService, contextKeyService, viewDescriptorService, instantiationService, openerService, themeService, hoverService);
		this.cleared = HISTORY_CLEARED.bindTo(this.scopedContextKeyService);
		this.cleared.set(this.storageService.getNumber(CLEARED_KEY, StorageScope.APPLICATION, 0) > 0);
		this.filtered = HISTORY_FILTERED.bindTo(this.scopedContextKeyService);
		this.filtered.set(this.shownSources().length < QUERY_SOURCES.length);
	}

	/** The sources the view lists: those chosen with Filter by Source, or all of them. */
	private shownSources(): readonly QuerySource[] {
		try {
			const value: unknown = JSON.parse(this.storageService.get(SOURCES_KEY, StorageScope.APPLICATION, '[]'));
			const sources = Array.isArray(value) ? QUERY_SOURCES.filter(source => value.includes(source)) : [];
			return sources.length ? sources : QUERY_SOURCES;
		} catch {
			return QUERY_SOURCES;
		}
	}

	protected override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		const root = dom.append(container, dom.$('.databases-view'));
		this.empty = dom.append(root, dom.$('.welcome-view-content.databases-empty'));
		this.emptyText = dom.append(this.empty, dom.$('p'));
		const listContainer = dom.append(root, dom.$('.databases-tree'));
		this.list = this._register(this.instantiationService.createInstance(
			WorkbenchList<IQueryHistoryEntry>,
			'QueryHistory',
			listContainer,
			new QueryDelegate(),
			[new QueryRenderer(this.hoverService)],
			{
				accessibilityProvider: {
					getAriaLabel: (entry: IQueryHistoryEntry) => `${sourceLabel(entry)} ${entry.sql}`,
					getWidgetAriaLabel: () => localize('queryHistory.aria', "Query History"),
				},
			},
		));
		this._register(this.list.onDidOpen(e => {
			if (e.element) {
				this.pickAction(e.element);
			}
		}));
		this._register(this.onDidChangeBodyVisibility(visible => {
			if (visible) {
				this.refreshScheduler.schedule(0);
			}
		}));
		this.watch();
	}

	protected override layoutBody(height: number, width: number): void {
		super.layoutBody(height, width);
		this.size = { height, width };
		// The message, while there are no queries, takes the place of the list
		this.list?.layout(height - (this.empty && !this.empty.classList.contains('hidden') ? this.empty.offsetHeight : 0), width);
	}

	/** Watches the folder of the log, which may not exist yet, and reads it again when it changes. */
	private async watch(): Promise<void> {
		const home = await this.pathService.userHome();
		if (this._store.isDisposed) {
			return;
		}
		const log = this.log = joinPath(home, '.pollis', 'duckdb', DUCKDB_QUERY_LOG);
		const watcher = this._register(this.fileService.createWatcher(joinPath(log, '..'), { recursive: false, excludes: [] }));
		this._register(watcher.onDidChange(e => {
			if (e.contains(log, FileChangeType.ADDED, FileChangeType.UPDATED, FileChangeType.DELETED) && this.isBodyVisible()) {
				this.refreshScheduler.schedule();
			}
		}));
		this.refreshScheduler.schedule(0);
	}

	private async read(file: URI): Promise<string> {
		try {
			return (await this.fileService.readFile(file)).value.toString();
		} catch {
			return '';
		}
	}

	private async refresh(): Promise<void> {
		if (!this.log || !this.list) {
			return;
		}
		const cleared = this.storageService.getNumber(CLEARED_KEY, StorageScope.APPLICATION, 0);
		const sources = this.shownSources();
		const logged = parseDuckDBQueryLog(await this.read(this.log));
		const entries = logged
			.filter(entry => entry.time > cleared && sources.includes(entry.source))
			.sort((a, b) => b.time - a.time)
			.slice(0, SHOWN_QUERIES);
		this.list.splice(0, this.list.length, entries);
		this.empty?.classList.toggle('hidden', entries.length > 0);
		if (this.emptyText) {
			this.emptyText.textContent = logged.length
				? localize('queryHistory.hidden', "No queries to show. Restore lists the queries cleared from the view, and Filter by Source those of the other sources.")
				: localize('queryHistory.empty', "No queries yet. The queries you run in the DuckDB terminal, in the Pollis REPL terminal and in the SQL cells of notebooks show here.");
		}
		if (this.size) {
			this.layoutBody(this.size.height, this.size.width);
		}
	}

	/** Empties the view: the queries run so far stay in the log, and those run from now on are listed. */
	async clear(): Promise<void> {
		this.storageService.store(CLEARED_KEY, Date.now(), StorageScope.APPLICATION, StorageTarget.MACHINE);
		this.cleared.set(true);
		await this.refresh();
	}

	/** Lists again the queries the view was cleared of. */
	async restore(): Promise<void> {
		this.storageService.remove(CLEARED_KEY, StorageScope.APPLICATION);
		this.cleared.set(false);
		await this.refresh();
	}

	/** Chooses the sources the view lists; none chosen lists them all. */
	async filterBySource(): Promise<void> {
		const shown = this.shownSources();
		const item = (source: QuerySource, label: string, description: string): IQuickPickItem & { readonly source: QuerySource } =>
			({ label, description, source, picked: shown.includes(source) });
		const items = [
			item('duckdb', 'duckdb>', localize('queryHistory.source.duckdb', "DuckDB REPL")),
			item('pollis', 'pollis>', localize('queryHistory.source.pollis', "Pollis REPL")),
			item('notebook', localize('queryHistory.notebook', "notebook"), localize('queryHistory.source.notebook', "SQL cells of notebooks")),
		];
		// A list of its own, for one without the box that ticks all the sources
		const disposables = new DisposableStore();
		const quickPick = disposables.add(this.quickInputService.createQuickPick<IQuickPickItem & { readonly source: QuerySource }>());
		quickPick.canSelectMany = true;
		quickPick.hideCheckAll = true;
		quickPick.placeholder = localize('queryHistory.filterPlaceholder', "The sources whose queries the History lists");
		quickPick.items = items;
		quickPick.selectedItems = items.filter(candidate => candidate.picked);
		const picks = await new Promise<readonly (IQuickPickItem & { readonly source: QuerySource })[] | undefined>(resolve => {
			disposables.add(quickPick.onDidAccept(() => {
				resolve(quickPick.selectedItems);
				quickPick.hide();
			}));
			disposables.add(quickPick.onDidHide(() => resolve(undefined)));
			quickPick.show();
		});
		disposables.dispose();
		if (!picks) {
			return;
		}
		const chosen = picks.length && picks.length < QUERY_SOURCES.length ? picks.map(pick => pick.source) : [];
		if (chosen.length) {
			this.storageService.store(SOURCES_KEY, JSON.stringify(chosen), StorageScope.APPLICATION, StorageTarget.MACHINE);
		} else {
			this.storageService.remove(SOURCES_KEY, StorageScope.APPLICATION);
		}
		this.filtered.set(chosen.length > 0);
		await this.refresh();
	}

	/** Run Again, Copy SQL or Open in Editor, for a query clicked. */
	private async pickAction(entry: IQueryHistoryEntry): Promise<void> {
		type Action = 'run' | 'copy' | 'open';
		const items: (IQuickPickItem & { readonly action: Action })[] = [
			{ label: `$(play) ${localize('queryHistory.runAgain', "Run Again")}`, description: localize('queryHistory.runAgain.description', "in the DuckDB terminal"), action: 'run' },
			{ label: `$(copy) ${localize('queryHistory.copy', "Copy SQL")}`, action: 'copy' },
			{ label: `$(go-to-file) ${localize('queryHistory.open', "Open in Editor")}`, action: 'open' },
		];
		const pick = await this.quickInputService.pick(items, { placeHolder: entry.sql.replace(/\s+/g, ' ').trim() });
		switch (pick?.action) {
			case 'run':
				await this.commandService.executeCommand(RUN_IN_DUCKDB_TERMINAL_COMMAND_ID, entry.sql);
				break;
			case 'copy':
				await this.clipboardService.writeText(entry.sql);
				break;
			case 'open':
				// A new SQL file holding the query, as New File > SQL File makes it
				await this.editorService.openEditor({ resource: undefined, contents: `${entry.sql}\n`, languageId: 'sql' });
				break;
		}
	}
}

registerAction2(class extends ViewAction<QueryHistoryView> {
	constructor() {
		super({
			id: 'pollis.databases.history.clear',
			title: localize2('queryHistory.clear', "Clear"),
			icon: Codicon.clearAll,
			viewId: QueryHistoryView.ID,
			menu: {
				id: MenuId.ViewTitle,
				when: ContextKeyExpr.equals('view', QueryHistoryView.ID),
				group: 'navigation',
				order: 2,
			},
		});
	}

	runInView(_accessor: ServicesAccessor, view: QueryHistoryView): Promise<void> {
		return view.clear();
	}
});

registerAction2(class extends ViewAction<QueryHistoryView> {
	constructor() {
		super({
			id: 'pollis.databases.history.restore',
			title: localize2('queryHistory.restore', "Restore"),
			icon: Codicon.discard,
			viewId: QueryHistoryView.ID,
			menu: {
				id: MenuId.ViewTitle,
				when: ContextKeyExpr.and(ContextKeyExpr.equals('view', QueryHistoryView.ID), HISTORY_CLEARED),
				group: 'navigation',
				order: 1,
			},
		});
	}

	runInView(_accessor: ServicesAccessor, view: QueryHistoryView): Promise<void> {
		return view.restore();
	}
});

for (const filtered of [false, true]) {
	registerAction2(class extends ViewAction<QueryHistoryView> {
		constructor() {
			super({
				id: filtered ? 'pollis.databases.history.filterFiltered' : 'pollis.databases.history.filter',
				title: localize2('queryHistory.filter', "Filter by Source"),
				icon: filtered ? Codicon.filterFilled : Codicon.filter,
				viewId: QueryHistoryView.ID,
				menu: {
					id: MenuId.ViewTitle,
					when: ContextKeyExpr.and(ContextKeyExpr.equals('view', QueryHistoryView.ID), filtered ? HISTORY_FILTERED : HISTORY_FILTERED.negate()),
					group: 'navigation',
					order: 0,
				},
			});
		}

		runInView(_accessor: ServicesAccessor, view: QueryHistoryView): Promise<void> {
			return view.filterBySource();
		}
	});
}
