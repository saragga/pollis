/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { Emitter } from '../../../../base/common/event.js';
import { parse } from '../../../../base/common/json.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { basename, extname, isEqualOrParent, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { ICommandActionTitle } from '../../../../platform/action/common/action.js';
import { IMenuItem, isIMenuItem, ISubmenuItem, MenuId, MenuRegistry } from '../../../../platform/actions/common/actions.js';
import { MenuViewFilter, MenuViewScope } from '../../../../platform/actions/common/menuViewFilter.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { ExtensionIdentifier } from '../../../../platform/extensions/common/extensions.js';
import { FileSystemProviderCapabilities, IFileService } from '../../../../platform/files/common/files.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { localize } from '../../../../nls.js';
import { IViewContainersRegistry, IViewDescriptorService, ViewContainer, ViewContainerLocation, Extensions as ViewExtensions } from '../../../common/views.js';
import { ExtensionsRegistry, IExtensionPointUser } from '../../../services/extensions/common/extensionsRegistry.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { EXTENSIONS_VIEW_CONTAINER_ID, SideBarViewFilter } from '../../../services/views/common/sideBarViewFilter.js';
import { TOOLBOX_SUBMENU_PREFIX } from '../../compose/common/toolboxPanels.js';
import { IPollisMenuNode, IPollisView, IPollisViewsService, IPollisViewToolbox, MAX_VIEW_NAME, POLLIS_VIEW_SETTING } from '../common/pollisViews.js';

/** The menus a View can trim with its `show` list, in menu bar order. */
const POLLIS_MENUS = [MenuId.MenubarExploreMenu, MenuId.MenubarModelMenu, MenuId.MenubarSimulateMenu, MenuId.MenubarOptimiseMenu, MenuId.MenubarExtendMenu, MenuId.MenubarComposeMenu];

const BUILTIN_VIEWS: readonly IPollisView[] = [
	{ name: MAX_VIEW_NAME },
	{
		name: 'Min',
		show: [
			// Explore: the Visualise plot types StatsPlots.jl can draw (it includes Plots.jl),
			// and Descriptive Statistics
			'chiara.explore.dvcs.scatter',
			'chiara.explore.dvcs.bar',
			'chiara.explore.dvcs.histogram',
			'chiara.explore.dvcs.box',
			'chiara.explore.dvcs.violin',
			'chiara.explore.dvcs.pie',
			'chiara.explore.dvcs.line',
			'chiara.explore.dvdist.ecdf',
			'chiara.explore.dvdist.qq',
			'chiara.explore.dvdist.marginal',
			'chiara.explore.dvdist.correlogram',
			'chiara.explore.dvmulti.corner',
			'chiara.explore.dvmulti.parallel',
			'chiara.explore.dvmulti.bubble',
			'chiara.explore.dvmulti.heatmap',
			'chiara.explore.dvts.tsplot',
			'chiara.explore.dvts.ribbon',
			'chiara.explore.dvts.stacked',
			'chiara.explore.dvts.ohlc',
			'chiara.explore.dvcp.mosaic',
			'chiara.explore.dvcp.nightingale',
			'chiara.explore.dvcp.waterfall',
			'chiara.explore.dvcp.treemap',
			'chiara.explore.dvsf.contour',
			'chiara.explore.dvsf.surface',
			'chiara.explore.dstats',
			// Explore > Browse the Web
			'workbench.action.browser.openFromViewMenu',
			// Model
			'chiara.statistics.d',
			'chiara.statistics.de',
			'chiara.statistics.ht',
			'chiara.statistics.lm.hac',
			'chiara.statistics.glm',
			'chiara.statistics.dtrf.dt',
			// Simulate
			'chiara.statistics.ds',
			'chiara.statistics.up',
			// Optimise
			'chiara.optimise.qn',
			'chiara.mp.lp',
		],
	},
];

/** The side bars whose view containers a View can hide: the primary and the secondary. */
const SIDE_BARS = [ViewContainerLocation.Sidebar, ViewContainerLocation.AuxiliaryBar];

/** The Views of the toolboxes read last time, applied at startup until the extensions are read. */
const TOOLBOX_VIEWS_STORAGE_KEY = 'pollis.views.toolboxViews';

/** A View contributed by an extension (a toolbox): a JSON file in it, in the form of the files of ~/.pollis/views. */
interface IViewContribution {
	readonly path: string;
}

const viewsExtensionPoint = ExtensionsRegistry.registerExtensionPoint<IViewContribution[]>({
	extensionPoint: 'pollisViews',
	jsonSchema: {
		description: localize('pollisViews.extensionPoint', "Contributes Pollis Views: the menu items and side bar views Pollis shows. A View of a toolbox is locked: while it is in use, no other View can be, until the toolbox is uninstalled or disabled. Pollis asks once whether to use it."),
		type: 'array',
		items: {
			type: 'object',
			required: ['path'],
			properties: {
				path: { type: 'string', description: localize('pollisViews.extensionPoint.path', "The View's JSON file, relative to the extension folder, with its name and its show, hide and sideBar lists, as in the files of ~/.pollis/views.") },
			},
		},
	},
});

/** The part of a toolbox manifest that names what its View always shows. */
interface IToolboxItems {
	readonly id?: unknown;
	readonly panels?: readonly { readonly command?: unknown; readonly tabs?: readonly { readonly command?: unknown }[] }[];
	readonly pages?: readonly { readonly command?: unknown }[];
}

/**
 * The menu ids and commands of the toolboxes an extension contributes: the toolbox menus (with everything below
 * them) and, for a toolbox whose panels go straight into Extend, each panel's and page's command.
 */
function toolboxItems(extension: IExtensionPointUser<unknown>): string[] {
	const contributes = extension.description.contributes as { readonly pollisToolboxes?: unknown } | undefined;
	const toolboxes: readonly IToolboxItems[] = Array.isArray(contributes?.pollisToolboxes) ? contributes.pollisToolboxes : [];
	const items: string[] = [];
	for (const toolbox of toolboxes) {
		if (typeof toolbox.id === 'string') {
			items.push(`${TOOLBOX_SUBMENU_PREFIX}${toolbox.id}`);
		}
		for (const panel of toolbox.panels ?? []) {
			items.push(...[panel.command, ...(panel.tabs ?? []).map(tab => tab.command)].filter((command): command is string => typeof command === 'string'));
		}
		items.push(...(toolbox.pages ?? []).map(page => page.command).filter((command): command is string => typeof command === 'string'));
	}
	return items;
}

export class PollisViewsService extends Disposable implements IPollisViewsService {

	declare readonly _serviceBrand: undefined;

	private readonly _onDidChange = this._register(new Emitter<void>());
	readonly onDidChange = this._onDidChange.event;

	readonly folder: URI;

	private userViews: readonly IPollisView[] = [];
	private toolboxViews: readonly IPollisView[] = [];
	private readonly readScheduler = this._register(new RunOnceScheduler(() => this.readViews(), 300));
	/** Counts the reads of the toolboxes' Views, so a slower earlier one does not overwrite a later one. */
	private toolboxGeneration = 0;

	constructor(
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IFileService private readonly fileService: IFileService,
		@IPathService pathService: IPathService,
		@ILogService private readonly logService: ILogService,
		@IContextKeyService private readonly contextKeyService: IContextKeyService,
		@IStorageService private readonly storageService: IStorageService,
		@IViewDescriptorService private readonly viewDescriptorService: IViewDescriptorService,
	) {
		super();
		this.folder = joinPath(pathService.userHome({ preferLocal: true }), '.pollis', 'views');

		// A built-in View applies at once, a toolbox's View as it was read last time (so a locked View holds from the
		// start), and a View in a file once the folder is read.
		this.toolboxViews = this.readStoredToolboxViews();
		this.apply();
		viewsExtensionPoint.setHandler(extensions => this.readToolboxViews(extensions));
		// The side bar views a View hides: those registered later, or moved between bars, too
		const viewContainersRegistry = Registry.as<IViewContainersRegistry>(ViewExtensions.ViewContainersRegistry);
		this._register(viewContainersRegistry.onDidRegister(() => this.applySideBar()));
		this._register(this.viewDescriptorService.onDidChangeContainerLocation(() => this.applySideBar()));
		this._register(this.configurationService.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration(POLLIS_VIEW_SETTING)) {
				this.apply();
				this._onDidChange.fire();
			}
		}));
		this._register({ dispose: () => MenuViewFilter.set(undefined) });
		void this.watchViews();
	}

	getViews(): readonly IPollisView[] {
		return [...BUILTIN_VIEWS, ...this.toolboxViews, ...this.userViews];
	}

	getActiveView(): IPollisView {
		const name = this.configurationService.getValue<string>(POLLIS_VIEW_SETTING);
		return this.getViews().find(view => view.name === name) ?? BUILTIN_VIEWS[0];
	}

	async setActiveView(name: string): Promise<void> {
		const lock = this.getLock();
		if (lock && name !== this.getActiveView().name) {
			throw new Error(localize('pollisViews.locked', "The View \"{0}\" comes with the toolbox {1}, which locks it: uninstall or disable the toolbox to use another View.", this.getActiveView().name, lock.title));
		}
		await this.configurationService.updateValue(POLLIS_VIEW_SETTING, name, ConfigurationTarget.USER);
	}

	getLock(): IPollisViewToolbox | undefined {
		return this.getActiveView().toolbox;
	}

	async createView(name: string, base: IPollisView): Promise<URI> {
		const resource = joinPath(this.folder, `${name.replace(/[\\/:*?"<>|]/g, '-')}.json`);
		// A copy of a toolbox's View lists the toolbox's menus, which that View shows without listing them
		const show = base.show && base.toolbox ? [...base.show, ...base.toolbox.items] : base.show;
		await this.writeView(resource, { name, show, hide: base.hide, sideBar: base.sideBar });
		return resource;
	}

	async editView(view: IPollisView): Promise<URI> {
		if (!view.resource) {
			throw new Error(`The View "${view.name}" is built in or comes with a toolbox, so it cannot be edited.`);
		}
		await this.writeView(view.resource, view);
		return view.resource;
	}

	async updateView(view: IPollisView, show: readonly string[] | undefined, hide: readonly string[], sideBar: readonly string[] | undefined): Promise<void> {
		if (!view.resource) {
			throw new Error(`The View "${view.name}" is built in or comes with a toolbox, so it cannot be changed.`);
		}
		await this.writeView(view.resource, { ...view, show, hide, sideBar });
	}

	getMenuTree(): readonly IPollisMenuNode[] {
		const build = (menu: MenuId, scope: MenuViewScope, path: ReadonlySet<string>): IPollisMenuNode[] => {
			const nodes: IPollisMenuNode[] = [];
			// An item registered twice (under different conditions) is one entry: its id is its identity
			const ids = new Set<string>();
			for (const item of sortMenuItems(MenuRegistry.getMenuItems(menu))) {
				const id = isIMenuItem(item) ? item.command.id : item.submenu.id;
				if (ids.has(id) || id === MenuId.MenubarPreferencesMenu.id) {
					continue;
				}
				ids.add(id);
				if (isIMenuItem(item)) {
					nodes.push({ id: item.command.id, title: titleOf(item.command.title), pollis: scope === 'pollis' });
				} else if (!path.has(item.submenu.id)) {
					const submenuScope = MenuViewFilter.scopeOf(item.submenu, scope);
					const children = submenuScope === 'none' ? [] : build(item.submenu, submenuScope, new Set([...path, item.submenu.id]));
					if (children.length) {
						nodes.push({ id: item.submenu.id, title: titleOf(item.title), pollis: submenuScope === 'pollis', children });
					}
				}
			}
			return nodes;
		};
		// The menus the menu bar shows here; the Help menu is never filtered, so it is left out, and
		// Preferences (top level on macOS, under File elsewhere) is left out so a View is not used to hide it
		const menus = sortMenuItems(MenuRegistry.getMenuItems(MenuId.MenubarMainMenu))
			.filter((item): item is ISubmenuItem => !isIMenuItem(item) && item.submenu.id !== MenuId.MenubarPreferencesMenu.id && this.contextKeyService.contextMatchesRules(item.when));
		const tree: IPollisMenuNode[] = [];
		for (const menu of menus) {
			const scope = MenuViewFilter.scopeOf(menu.submenu, 'menubar');
			const children = scope === 'none' ? [] : build(menu.submenu, scope, new Set([menu.submenu.id]));
			if (children.length) {
				tree.push({ id: menu.submenu.id, title: titleOf(menu.title), pollis: scope === 'pollis', children });
			}
		}
		return tree;
	}

	getSideBarTree(): readonly IPollisMenuNode[] {
		return this.sideBarContainers()
			.filter(container => this.viewDescriptorService.getViewContainerModel(container).allViewDescriptors.length)
			.map(container => ({ id: container.id, title: titleOf(container.title), pollis: false, sideBar: true }));
	}

	async deleteView(view: IPollisView): Promise<void> {
		if (!view.resource) {
			throw new Error(`The View "${view.name}" is built in or comes with a toolbox, so it cannot be deleted.`);
		}
		if (this.getActiveView().name === view.name) {
			await this.setActiveView(MAX_VIEW_NAME);
		}
		await this.fileService.del(view.resource, { useTrash: this.fileService.hasCapability(view.resource, FileSystemProviderCapabilities.Trash) });
		await this.readViews();
	}

	/**
	 * Writes a View as the list of every item of the Pollis menus, in menu order: the items the
	 * View shows as lines, the others as commented-out lines, so that showing or hiding an item
	 * is toggling its comment.
	 */
	private async writeView(resource: URI, view: IPollisView): Promise<void> {
		const show = view.show && new Set(view.show);
		const lines = [
			'{',
			'\t// A Pollis View. Comment out the line of an item to hide it (Cmd+/ or Ctrl+/), uncomment it to',
			'\t// show it again. A menu with nothing left disappears. To show a whole menu, including items added',
			'\t// later, list its id (given after "menu:"). Ids under "hide" are hidden anywhere in the menu bar,',
			'\t// the File to Help menus included. "Pollis: Edit View..." rewrites this file in this form.',
			`\t"name": ${JSON.stringify(view.name)},`,
			'\t"show": [',
		];
		const seen = new Set<string>();
		const walk = (menu: MenuId, path: string, shownByMenu: boolean) => {
			for (const item of sortMenuItems(MenuRegistry.getMenuItems(menu))) {
				if (isIMenuItem(item)) {
					if (!seen.has(item.command.id)) {
						seen.add(item.command.id);
						const shown = !show || shownByMenu || show.has(item.command.id);
						lines.push(`\t\t${shown ? '' : '// '}${JSON.stringify(item.command.id)}, // ${titleOf(item.command.title)}`);
					}
				} else {
					// allow-any-unicode-next-line
					const submenuPath = `${path} › ${titleOf(item.title)}`;
					seen.add(item.submenu.id);
					lines.push(show?.has(item.submenu.id) ? `\t\t${JSON.stringify(item.submenu.id)}, // ${submenuPath} (whole menu)` : `\t\t// ${submenuPath} (menu: ${item.submenu.id})`);
					walk(item.submenu, submenuPath, shownByMenu || !!show?.has(item.submenu.id));
				}
			}
		};
		const mainMenuItems = MenuRegistry.getMenuItems(MenuId.MenubarMainMenu);
		for (const menu of POLLIS_MENUS) {
			const root = mainMenuItems.find((item): item is ISubmenuItem => !isIMenuItem(item) && item.submenu.id === menu.id);
			const title = root ? titleOf(root.title) : menu.id;
			seen.add(menu.id);
			lines.push(show?.has(menu.id) ? `\t\t${JSON.stringify(menu.id)}, // ${title} (whole menu)` : `\t\t// ${title} (menu: ${menu.id})`);
			walk(menu, title, !!show?.has(menu.id));
		}
		// Ids of items the menus don't have now (an extension not installed, say) are kept
		for (const id of show ?? []) {
			if (!seen.has(id)) {
				lines.push(`\t\t${JSON.stringify(id)},`);
			}
		}
		lines.push('\t],', `\t"hide": ${JSON.stringify(view.hide ?? [])},`);

		// The views of the side bars, each on its line when the View lists them, else as a comment
		const containers = this.getSideBarTree();
		if (view.sideBar) {
			const sideBar = new Set(view.sideBar);
			lines.push(
				'\t// The views of the side bars that show, by the id of their icon. Comment out a line to hide the icon;',
				'\t// leave out "sideBar" to show them all. Extensions always shows.',
				'\t"sideBar": [',
				...containers.map(container => `\t\t${sideBar.has(container.id) ? '' : '// '}${JSON.stringify(container.id)}, // ${container.title}`),
				// Ids of views the side bars don't have now are kept
				...view.sideBar.filter(id => !containers.some(container => container.id === id)).map(id => `\t\t${JSON.stringify(id)},`),
				'\t],',
			);
		} else {
			lines.push(
				'\t// Every view of the side bars shows. To show only some of them, add "sideBar": [...] with the ids of',
				'\t// their icons, which are now:',
				...containers.map(container => `\t// ${JSON.stringify(container.id)}, // ${container.title}`),
			);
		}
		lines.push('}', '');

		await this.fileService.writeFile(resource, VSBuffer.fromString(lines.join('\n')));
		await this.readViews();
	}

	private apply(): void {
		const view = this.getActiveView();
		// A toolbox's View shows the toolbox's own menus and panels, whatever its list says
		const show = view.show && new Set([...view.show, ...(view.toolbox?.items ?? [])]);
		MenuViewFilter.set(show || view.hide?.length ? { show, hide: new Set(view.hide) } : undefined);
		this.applySideBar();
	}

	/** Hides the view containers of the side bars that the active View does not list. */
	private applySideBar(): void {
		const sideBar = this.getActiveView().sideBar;
		const shown = new Set(sideBar);
		SideBarViewFilter.set(new Set(sideBar ? this.sideBarContainers().map(container => container.id).filter(id => !shown.has(id)) : []));
	}

	/** The view containers of the side bars, in the order of their bars, but Extensions, which always shows. */
	private sideBarContainers(): ViewContainer[] {
		return SIDE_BARS.flatMap(location => [...this.viewDescriptorService.getViewContainersByLocation(location)]
			.sort((a, b) => (a.order ?? Number.MAX_VALUE) - (b.order ?? Number.MAX_VALUE)))
			.filter(container => container.id !== EXTENSIONS_VIEW_CONTAINER_ID);
	}

	/** The toolboxes' Views read when Pollis last ran. */
	private readStoredToolboxViews(): IPollisView[] {
		try {
			const value = JSON.parse(this.storageService.get(TOOLBOX_VIEWS_STORAGE_KEY, StorageScope.APPLICATION, '[]'));
			return Array.isArray(value) ? value.filter((view: IPollisView) => typeof view?.name === 'string' && typeof view.toolbox?.extensionId === 'string') : [];
		} catch {
			return [];
		}
	}

	/** Reads the Views of the installed toolboxes. */
	private async readToolboxViews(extensions: readonly IExtensionPointUser<IViewContribution[]>[]): Promise<void> {
		const generation = ++this.toolboxGeneration;
		const views: IPollisView[] = [];
		for (const extension of extensions) {
			const location = extension.description.extensionLocation;
			const toolbox: IPollisViewToolbox = {
				extensionId: ExtensionIdentifier.toKey(extension.description.identifier),
				title: extension.description.displayName ?? extension.description.name,
				items: toolboxItems(extension),
			};
			for (const contribution of extension.value) {
				const resource = typeof contribution.path === 'string' ? joinPath(location, contribution.path) : undefined;
				if (!resource || !isEqualOrParent(resource, location)) {
					extension.collector.error(localize('pollisViews.extensionPoint.outside', "The View {0} must be a file inside the extension folder.", String(contribution.path)));
					continue;
				}
				try {
					const json: { name?: unknown; show?: unknown; hide?: unknown; sideBar?: unknown } | undefined = parse((await this.fileService.readFile(resource)).value.toString());
					const name = typeof json?.name === 'string' && json.name.trim() ? json.name.trim() : toolbox.title;
					if (BUILTIN_VIEWS.some(view => view.name === name) || views.some(view => view.name === name)) {
						extension.collector.error(localize('pollisViews.extensionPoint.name', "The View {0} is left out: a built-in View or another toolbox's View has its name, {1}.", contribution.path, name));
						continue;
					}
					views.push({ name, show: stringsOf(json?.show), hide: stringsOf(json?.hide), sideBar: stringsOf(json?.sideBar), toolbox });
				} catch (error) {
					extension.collector.error(localize('pollisViews.extensionPoint.read', "Cannot read the View {0}: {1}", contribution.path, String(error)));
				}
			}
		}
		if (generation !== this.toolboxGeneration) {
			return;
		}
		this.toolboxViews = views.sort((a, b) => a.name.localeCompare(b.name));
		this.storageService.store(TOOLBOX_VIEWS_STORAGE_KEY, JSON.stringify(this.toolboxViews), StorageScope.APPLICATION, StorageTarget.MACHINE);
		this.apply();
		this._onDidChange.fire();
	}

	private async watchViews(): Promise<void> {
		try {
			await this.fileService.createFolder(this.folder);
		} catch {
			// Already there.
		}
		this._register(this.fileService.createWatcher(this.folder, { recursive: false, excludes: [] }).onDidChange(() => this.readScheduler.schedule()));
		await this.readViews();
	}

	private async readViews(): Promise<void> {
		const views: IPollisView[] = [];
		try {
			const folder = await this.fileService.resolve(this.folder);
			for (const child of folder.children ?? []) {
				if (child.isDirectory || extname(child.resource).toLowerCase() !== '.json') {
					continue;
				}
				try {
					const content = (await this.fileService.readFile(child.resource)).value.toString();
					const json: { name?: unknown; show?: unknown; hide?: unknown; sideBar?: unknown } | undefined = parse(content);
					const name = typeof json?.name === 'string' && json.name.trim() ? json.name.trim() : basename(child.resource).slice(0, -'.json'.length);
					if (BUILTIN_VIEWS.some(view => view.name === name)) {
						this.logService.warn(`[Pollis Views] ${child.resource.fsPath} is skipped: "${name}" is a built-in View.`);
						continue;
					}
					if (this.toolboxViews.some(view => view.name === name)) {
						this.logService.warn(`[Pollis Views] ${child.resource.fsPath} is skipped: "${name}" is the View of a toolbox.`);
						continue;
					}
					views.push({ name, show: stringsOf(json?.show), hide: stringsOf(json?.hide), sideBar: stringsOf(json?.sideBar), resource: child.resource });
				} catch (error) {
					this.logService.warn(`[Pollis Views] Cannot read ${child.resource.fsPath}: ${error}`);
				}
			}
		} catch {
			// No folder yet.
		}
		this.userViews = views.sort((a, b) => a.name.localeCompare(b.name));
		this.apply();
		this._onDidChange.fire();
	}
}

function stringsOf(value: unknown): string[] | undefined {
	return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : undefined;
}

function titleOf(title: string | ICommandActionTitle | { readonly value: string }): string {
	return (typeof title === 'string' ? title : title.value).replace(/&&/g, '');
}

/** Menu bar order: by group, then order, then title, as the menu service sorts them. */
function sortMenuItems(items: (IMenuItem | ISubmenuItem)[]): (IMenuItem | ISubmenuItem)[] {
	const title = (item: IMenuItem | ISubmenuItem) => titleOf(isIMenuItem(item) ? item.command.title : item.title);
	return [...items].sort((a, b) => (a.group ?? '').localeCompare(b.group ?? '') || (a.order ?? 0) - (b.order ?? 0) || title(a).localeCompare(title(b)));
}
