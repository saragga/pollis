/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { disposableTimeout } from '../../../../../base/common/async.js';
import { Emitter, Event } from '../../../../../base/common/event.js';
import { combinedDisposable, DisposableStore, IDisposable } from '../../../../../base/common/lifecycle.js';
import { ICommandActionTitle } from '../../../../../platform/action/common/action.js';
import { isIMenuItem, isISubmenuItem, MenuId, MenuRegistry } from '../../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { IJuliaEnvironmentRequest, JuliaEnvironmentLevel } from './model.handler.js';
import { createFloatBarWiring } from './floatBar.js';

/**
 * A submenu or a toolbox whose panels share a Julia environment: the key of its folder, its name, as `Transcription`, which
 * the status bar shows, and its path in the menus, as `Explore > Automatic Text Transcription`, which it shows on hover.
 */
export interface IEnvironmentGroup {
	readonly key: string;
	readonly name: string;
	readonly path: string;
}

/**
 * The Julia environments a panel can run its code in besides the shared one: its own, named by its menu item, as
 * `Transcribe a Document`, and those of its submenu and its toolbox, when given.
 */
export interface IPanelEnvironments {
	readonly menuItem: string;
	readonly submenu?: IEnvironmentGroup;
	readonly toolbox?: IEnvironmentGroup;
}

/** What separates the names of a path in the menus. */
const MENU_PATH_SEPARATOR = ' \u203a ';

/** The names of a path in the menus, joined as `Explore > Automatic Text Transcription`. */
export function menuPath(...names: readonly string[]): string {
	return names.filter(name => name).join(MENU_PATH_SEPARATOR);
}

/** The commands whose handlers are running, the innermost last: by which a panel that a menu item opens finds the item. */
const runningCommands: string[] = [];

/** Keep the commands whose handlers are running, each from just before its handler runs until it returns. */
export function trackRunningCommands(commandService: ICommandService): IDisposable {
	return combinedDisposable(
		commandService.onWillExecuteCommand(event => {
			// A handler that throws is not followed by the event that it returned: the list is emptied once the code that ran it ends
			if (!runningCommands.length) {
				queueMicrotask(() => runningCommands.length = 0);
			}
			runningCommands.push(event.commandId);
		}),
		commandService.onDidExecuteCommand(event => {
			const at = runningCommands.lastIndexOf(event.commandId);
			if (at >= 0) {
				runningCommands.splice(at, 1);
			}
		}),
	);
}

/** A title of the menus as it reads: without its mnemonic marks, and without the ellipsis of an item that asks for more. */
function plainTitle(title: string | ICommandActionTitle): string {
	return (typeof title === 'string' ? title : title.value).replace(/&&/g, '').replace(/(\.\.\.|\u2026)$/, '').trim();
}

/** Where the menu item of `commandId` is in the menus of the menubar, nearest the top: the titles of the menus down to its own, that menu, and its title. */
function findInMenus(commandId: string): { titles: string[]; menu: MenuId; title: string } | undefined {
	const queue: { menu: MenuId; titles: string[] }[] = [{ menu: MenuId.MenubarMainMenu, titles: [] }];
	const seen = new Set<string>([MenuId.MenubarMainMenu.id]);
	for (let i = 0; i < queue.length; i++) {
		const { menu, titles } = queue[i];
		for (const item of MenuRegistry.getMenuItems(menu)) {
			if (isISubmenuItem(item)) {
				if (!seen.has(item.submenu.id)) {
					seen.add(item.submenu.id);
					queue.push({ menu: item.submenu, titles: [...titles, plainTitle(item.title)] });
				}
			} else if (isIMenuItem(item) && item.command.id === commandId) {
				return { titles, menu, title: plainTitle(item.command.title) };
			}
		}
	}
	return undefined;
}

/**
 * The Julia environments of a panel that `commandId` opens, as the menus place its menu item: its own, named by the item,
 * and, when the item is in a submenu of a menu of the menubar, the one of that submenu. Without a menu item, `title` names the panel.
 */
function menuEnvironments(commandId: string | undefined, title: string): IPanelEnvironments {
	const found = commandId ? findInMenus(commandId) : undefined;
	if (!found) {
		return { menuItem: title };
	}
	if (found.titles.length < 2) {
		return { menuItem: found.title };
	}
	return {
		menuItem: found.title,
		submenu: { key: found.menu.id.replace(/[^A-Za-z0-9_-]+/g, '-'), name: found.titles[found.titles.length - 1], path: menuPath(...found.titles) },
	};
}

/** The Julia environments of the panel titled `title` that the command running opens, as the menus place its menu item. */
export function runningPanelEnvironments(title: string): IPanelEnvironments {
	return menuEnvironments(runningCommands[runningCommands.length - 1], title);
}

/** Fired when the Julia REPL starts, stops or changes environment, as the Julia extension says by the command below. */
const onDidChangeReplEnvironment = new Emitter<void>();
CommandsRegistry.registerCommand('pollis.juliaEnvironmentChanged', () => onDidChangeReplEnvironment.fire());

/** Where the Julia REPL runs, as the Julia extension gives it against the environment of a panel. */
interface IReplEnvironmentState {
	readonly running: boolean;
	/** The short name of the REPL's environment, undefined for the shared one. */
	readonly current?: string;
	/** Whether the REPL runs in the panel's environment, or, when it is not running, starts in it. */
	readonly matches: boolean;
}

/** A choice of the Julia Environment line. */
type EnvironmentChoice = JuliaEnvironmentLevel | 'shared';

/** The Julia Environment line below Powered by, and the environment the panel's code runs in. */
export interface IJuliaEnvironmentWiring {
	/** The environment the panel's code runs in, as the line has it. */
	request(): IJuliaEnvironmentRequest;
	/** Show the line, with the choice made. */
	post(): void;
	/** Handle a click on a choice of the line: kept, and the Julia REPL moved to it, when the user agrees to restart it. */
	choose(value: unknown): Promise<void>;
	/** Handle a click on Restart, beside the line while the REPL runs in another environment: the REPL moved, when the user agrees. */
	restart(): Promise<void>;
}

/** The storage key of the choice of the panel `panelId`. */
function choiceKey(panelId: string): string {
	return `pollis.juliaEnvironment.${panelId}`;
}

/** The storage key of the ids of the panels of a submenu or a toolbox opened on this computer. */
function membersKey(level: JuliaEnvironmentLevel, key: string): string {
	return `pollis.juliaEnvironment.members.${level}.${key}`;
}

/** The ids of the panels of a submenu or a toolbox opened on this computer, as `storageService` keeps them. */
function storedMembers(storageService: IStorageService, level: JuliaEnvironmentLevel, key: string): string[] {
	try {
		const stored: unknown = JSON.parse(storageService.get(membersKey(level, key), StorageScope.PROFILE, '[]'));
		return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [];
	} catch {
		return [];
	}
}

/**
 * The Julia Environment line of a panel, by which its code runs in an environment of its own, of its submenu or of its
 * toolbox, as `environments` gives them, or in the shared one. The panel in focus sets the REPL's environment while the
 * REPL is not running or has run nothing yet; a REPL that has run code in another is named beside the line, and restarts,
 * when the user agrees, only when the panel runs its code, its choice changes or Restart is clicked.
 * `onChange` is called when the choice changes, for the packages of the new environment to be checked.
 */
export function createJuliaEnvironmentWiring(
	webview: { postMessage(message: unknown): void; readonly onDidFocus: Event<void> },
	disposables: DisposableStore,
	panelId: string,
	panelTitle: string,
	environments: IPanelEnvironments,
	storageService: IStorageService,
	commandService: ICommandService,
	onChange: () => void,
): IJuliaEnvironmentWiring {
	// The status bar shows each environment by its short name, and its path in the menus on hover
	const { menuItem, submenu, toolbox } = environments;
	const itemPath = menuPath(submenu?.path ?? toolbox?.path ?? '', menuItem);
	const choices: { value: EnvironmentChoice; label: string; tooltip: string; request: IJuliaEnvironmentRequest }[] = [];
	choices.push({
		value: 'panel',
		label: localize('juliaEnvironment.panel', "Panel"),
		tooltip: localize('juliaEnvironment.panelTooltip', "The packages of {0} only, in a Julia environment of its own.", menuItem),
		request: { panel: panelTitle, level: 'panel', key: panelId, label: menuItem, path: itemPath, tooltip: localize('juliaEnvironment.panelHover', "{0}: the Julia environment of this panel alone. Click to choose another environment.", itemPath) },
	});
	if (submenu) {
		choices.push({
			value: 'submenu',
			label: localize('juliaEnvironment.submenu', "Submenu"),
			tooltip: localize('juliaEnvironment.submenuTooltip', "The packages of the panels of {0}, those of their own environments included, in a Julia environment they share.", submenu.path),
			request: { panel: panelTitle, level: 'submenu', key: submenu.key, label: submenu.name, path: submenu.path, tooltip: localize('juliaEnvironment.submenuHover', "{0}: the Julia environment its panels share. Click to choose another environment.", submenu.path) },
		});
	}
	if (toolbox) {
		choices.push({
			value: 'toolbox',
			label: localize('juliaEnvironment.toolbox', "Toolbox"),
			tooltip: localize('juliaEnvironment.toolboxTooltip', "The packages of the panels of {0}, those of their own environments included, in a Julia environment they share.", toolbox.name),
			request: { panel: panelTitle, level: 'toolbox', key: toolbox.key, label: toolbox.name, path: toolbox.name, tooltip: localize('juliaEnvironment.toolboxHover', "The {0} toolbox: the Julia environment its panels share. Click to choose another environment.", toolbox.name) },
		});
	}
	choices.push({
		value: 'shared',
		label: localize('juliaEnvironment.shared', "Shared"),
		tooltip: localize('juliaEnvironment.sharedTooltip', "Your shared Julia environment, which every panel runs in unless it chooses another."),
		request: { panel: panelTitle },
	});
	// The panel among those of its submenu and its toolbox, whose environments take the packages of its own as the REPL moves to them
	for (const [level, group] of [['submenu', submenu], ['toolbox', toolbox]] as const) {
		const members = group ? storedMembers(storageService, level, group.key) : [];
		if (group && !members.includes(panelId)) {
			storageService.store(membersKey(level, group.key), JSON.stringify([...members, panelId]), StorageScope.PROFILE, StorageTarget.MACHINE);
		}
	}
	const chosen = (): EnvironmentChoice => {
		const stored = storageService.get(choiceKey(panelId), StorageScope.PROFILE);
		return choices.some(choice => choice.value === stored) ? stored as EnvironmentChoice : 'shared';
	};
	const request = (): IJuliaEnvironmentRequest => {
		const found = choices.find(choice => choice.value === chosen())?.request ?? { panel: panelTitle };
		return (found.level === 'submenu' || found.level === 'toolbox') && found.key ? { ...found, members: storedMembers(storageService, found.level, found.key) } : found;
	};
	// Whether the REPL runs in another environment than the panel's: a mark on the line, which says where it runs
	const postState = async (): Promise<void> => {
		let state: IReplEnvironmentState | undefined;
		try {
			state = await commandService.executeCommand<IReplEnvironmentState>('language-julia.pollisEnvironmentState', request());
		} catch {
			// The Julia extension not started yet: no REPL to mark
			return;
		}
		const elsewhere = !!state && state.running && !state.matches;
		const current = state?.current ?? localize('juliaEnvironment.sharedName', "Shared");
		const target = choices.find(choice => choice.value === chosen())?.label ?? '';
		webview.postMessage({
			command: 'juliaEnvironmentState',
			elsewhere,
			text: elsewhere ? localize('juliaEnvironment.elsewhereText', "Julia REPL in {0}", current) : '',
			restart: elsewhere ? localize('juliaEnvironment.restartIn', "Restart in {0}", target) : '',
			tooltip: elsewhere ? localize('juliaEnvironment.elsewhere', "The Julia REPL has run code in {0}. It restarts in {1}, when you agree, as this panel runs its code, or now with Restart.", current, target) : '',
		});
	};
	// While this panel moves the REPL: the REPL, stopped in the environment it leaves before it starts in the one chosen,
	// would otherwise be said to run elsewhere for an instant; its state is posted once it has moved
	let moving = 0;
	const whileMoving = async (move: () => Promise<unknown>): Promise<void> => {
		moving++;
		try {
			await move();
		} catch {
			// The Julia extension not started yet: the REPL starts in the environment of the panel that runs it
		} finally {
			moving--;
		}
		await postState();
	};
	// The panel in focus moves the REPL to its environment when the REPL is not running, and leaves a running one as it is;
	// not while the panel moves it already, as after a click on the switch, which brings the panel into focus too
	const focus = async (): Promise<void> => {
		if (moving) {
			return;
		}
		await whileMoving(() => commandService.executeCommand<boolean>('language-julia.pollisFocusEnvironment', request()));
	};
	disposables.add(webview.onDidFocus(() => void focus()));
	disposables.add(onDidChangeReplEnvironment.event(() => {
		if (!moving) {
			void postState();
		}
	}));
	// The switch; with the REPL's state, except as the choice changes, when the state comes once the REPL has moved or
	// been left as it is, not before, while it still runs in the environment chosen before
	const postChoices = (): void => {
		webview.postMessage({
			command: 'juliaEnvironments',
			label: localize('juliaEnvironment.label', "Julia Environment:"),
			tooltip: localize('juliaEnvironment.tooltip', "The Julia environment the code of this panel runs in. The Julia REPL runs in one environment at a time: it restarts in another, when you agree."),
			choices: choices.map(choice => ({ value: choice.value, label: choice.label, tooltip: choice.tooltip })),
			chosen: chosen(),
		});
	};
	const post = (): void => {
		void postState();
		postChoices();
	};
	const choose = async (value: unknown): Promise<void> => {
		const choice = choices.find(c => c.value === value);
		if (!choice || choice.value === chosen()) {
			return;
		}
		storageService.store(choiceKey(panelId), choice.value, StorageScope.PROFILE, StorageTarget.USER);
		postChoices();
		// Moved at once when the REPL is not running or has run nothing yet, or when the user agrees to restart it; otherwise at
		// the next run. The packages checked after, the environment of a submenu or a toolbox having taken those of its panels
		await moveRepl();
		onChange();
	};
	const moveRepl = (): Promise<void> => whileMoving(async () => {
		if (!await commandService.executeCommand<boolean>('language-julia.pollisFocusEnvironment', request())) {
			await commandService.executeCommand<boolean>('language-julia.pollisUseEnvironment', request());
		}
	});
	// The panel opens in focus
	void focus();
	return { request, post, choose, restart: moveRepl };
}

/** A message of a page, as the Julia Environment line reads it: its command, and the value of a choice. */
function isEnvironmentMessage(message: unknown): message is { readonly command?: unknown; readonly value?: unknown } {
	return typeof message === 'object' && message !== null;
}

/**
 * The Julia Environment line of a page or a panel with a handler of its own whose code runs in the Julia REPL: its
 * environments those of the menu item that opens it, so made while the command that opens it runs; the choices of the
 * line handled here. Its code is sent with `sendToJuliaRepl(code, commandService, wiring.request())`.
 */
export function createOwnJuliaEnvironment(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: unknown }>; readonly onDidFocus: Event<void> },
	disposables: DisposableStore,
	panelId: string,
	panelTitle: string,
	storageService: IStorageService,
	commandService: ICommandService,
	onChange: () => void = () => { },
): IJuliaEnvironmentWiring {
	const wiring = createJuliaEnvironmentWiring(webview, disposables, panelId, panelTitle, runningPanelEnvironments(panelTitle), storageService, commandService, onChange);
	createFloatBarWiring(webview, disposables, storageService, commandService, wiring.request);
	disposables.add(disposableTimeout(() => wiring.post(), 0));
	disposables.add(webview.onMessage(({ message }) => {
		if (isEnvironmentMessage(message) && message.command === 'chooseJuliaEnvironment') {
			void wiring.choose(message.value);
		}
		if (isEnvironmentMessage(message) && message.command === 'restartJuliaEnvironment') {
			void wiring.restart();
		}
	}));
	return wiring;
}
