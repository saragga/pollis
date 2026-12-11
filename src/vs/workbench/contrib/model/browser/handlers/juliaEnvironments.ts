/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { disposableTimeout } from '../../../../../base/common/async.js';
import { Event } from '../../../../../base/common/event.js';
import { combinedDisposable, DisposableStore, IDisposable } from '../../../../../base/common/lifecycle.js';
import { ICommandActionTitle } from '../../../../../platform/action/common/action.js';
import { isIMenuItem, isISubmenuItem, MenuId, MenuRegistry } from '../../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../../platform/storage/common/storage.js';
import { IJuliaEnvironmentRequest, JuliaEnvironmentLevel } from './model.handler.js';

/**
 * A submenu or a toolbox whose panels share a Julia environment: the key of its folder, its name, as `Transcription`, which
 * the status bar shows, and its path in the menus, as `Explore > Transcription`, which it shows on hover.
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

/** The names of a path in the menus, joined as `Explore > Transcription`. */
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
}

/** The storage key of the choice of the panel `panelId`. */
function choiceKey(panelId: string): string {
	return `pollis.juliaEnvironment.${panelId}`;
}

/**
 * The Julia Environment line of a panel, by which its code runs in an environment of its own, of its submenu or of its
 * toolbox, as `environments` gives them, or in the shared one.
 * `onChange` is called when the choice changes, for the packages of the new environment to be checked.
 */
export function createJuliaEnvironmentWiring(
	webview: { postMessage(message: unknown): void },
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
			tooltip: localize('juliaEnvironment.submenuTooltip', "The packages of the panels of {0} that run in it, in a Julia environment they share.", submenu.path),
			request: { panel: panelTitle, level: 'submenu', key: submenu.key, label: submenu.name, path: submenu.path, tooltip: localize('juliaEnvironment.submenuHover', "{0}: the Julia environment its panels share. Click to choose another environment.", submenu.path) },
		});
	}
	if (toolbox) {
		choices.push({
			value: 'toolbox',
			label: localize('juliaEnvironment.toolbox', "Toolbox"),
			tooltip: localize('juliaEnvironment.toolboxTooltip', "The packages of the panels of {0} that run in it, in a Julia environment they share.", toolbox.name),
			request: { panel: panelTitle, level: 'toolbox', key: toolbox.key, label: toolbox.name, path: toolbox.name, tooltip: localize('juliaEnvironment.toolboxHover', "The {0} toolbox: the Julia environment its panels share. Click to choose another environment.", toolbox.name) },
		});
	}
	choices.push({
		value: 'shared',
		label: localize('juliaEnvironment.shared', "Shared"),
		tooltip: localize('juliaEnvironment.sharedTooltip', "Your shared Julia environment, which every panel runs in unless it chooses another."),
		request: { panel: panelTitle },
	});
	const chosen = (): EnvironmentChoice => {
		const stored = storageService.get(choiceKey(panelId), StorageScope.PROFILE);
		return choices.some(choice => choice.value === stored) ? stored as EnvironmentChoice : 'shared';
	};
	const request = (): IJuliaEnvironmentRequest => choices.find(choice => choice.value === chosen())?.request ?? { panel: panelTitle };
	const post = (): void => {
		webview.postMessage({
			command: 'juliaEnvironments',
			label: localize('juliaEnvironment.label', "Julia Environment:"),
			tooltip: localize('juliaEnvironment.tooltip', "The Julia environment the code of this panel runs in. The Julia REPL runs in one environment at a time: it restarts in another, when you agree."),
			choices: choices.map(choice => ({ value: choice.value, label: choice.label, tooltip: choice.tooltip })),
			chosen: chosen(),
		});
	};
	const choose = async (value: unknown): Promise<void> => {
		const choice = choices.find(c => c.value === value);
		if (!choice || choice.value === chosen()) {
			return;
		}
		storageService.store(choiceKey(panelId), choice.value, StorageScope.PROFILE, StorageTarget.USER);
		post();
		onChange();
		// Moved at once when the REPL is not running, or when the user agrees to restart it; otherwise at the next run
		await commandService.executeCommand<boolean>('language-julia.pollisUseEnvironment', choice.request);
	};
	return { request, post, choose };
}

/**
 * The Julia Environment line of a page or a panel with a handler of its own whose code runs in the Julia REPL: its
 * environments those of the menu item that opens it, so made while the command that opens it runs; the choices of the
 * line handled here. Its code is sent with `sendToJuliaRepl(code, commandService, wiring.request())`.
 */
export function createOwnJuliaEnvironment(
	webview: { postMessage(message: unknown): void; readonly onMessage: Event<{ readonly message: unknown }> },
	disposables: DisposableStore,
	panelId: string,
	panelTitle: string,
	storageService: IStorageService,
	commandService: ICommandService,
	onChange: () => void = () => { },
): IJuliaEnvironmentWiring {
	const wiring = createJuliaEnvironmentWiring(webview, panelId, panelTitle, runningPanelEnvironments(panelTitle), storageService, commandService, onChange);
	disposables.add(disposableTimeout(() => wiring.post(), 0));
	disposables.add(webview.onMessage(({ message }) => {
		if (typeof message === 'object' && message !== null && 'command' in message && message.command === 'chooseJuliaEnvironment' && 'value' in message) {
			void wiring.choose(message.value);
		}
	}));
	return wiring;
}
