/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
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

/** A choice of the Julia Environment line. */
type EnvironmentChoice = JuliaEnvironmentLevel | 'shared';

/** The Julia Environment line below Powered by, and the environment the panel's code runs in. */
export interface IJuliaEnvironmentWiring {
	/** The environment the panel's code runs in, as the line has it: the shared one for a panel without the line. */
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
 * The Julia Environment line of a panel with `environments`, by which its code runs in an environment of its own, of its
 * submenu, of its toolbox or in the shared one; a panel without them runs in the shared one, and shows no line.
 * `onChange` is called when the choice changes, for the packages of the new environment to be checked.
 */
export function createJuliaEnvironmentWiring(
	webview: { postMessage(message: unknown): void },
	panelId: string,
	panelTitle: string,
	environments: IPanelEnvironments | undefined,
	storageService: IStorageService,
	commandService: ICommandService,
	onChange: () => void,
): IJuliaEnvironmentWiring {
	const choices: { value: EnvironmentChoice; label: string; tooltip: string; request: IJuliaEnvironmentRequest }[] = [];
	if (environments) {
		// The status bar shows each environment by its short name, and its path in the menus on hover
		const { menuItem, submenu, toolbox } = environments;
		const menuPath = [submenu?.path ?? toolbox?.path, menuItem].filter(name => name).join(MENU_PATH_SEPARATOR);
		choices.push({
			value: 'panel',
			label: localize('juliaEnvironment.panel', "Panel"),
			tooltip: localize('juliaEnvironment.panelTooltip', "The packages of {0} only, in a Julia environment of its own.", menuItem),
			request: { panel: panelTitle, level: 'panel', key: panelId, label: menuItem, tooltip: localize('juliaEnvironment.panelHover', "{0}: the Julia environment of this panel alone. Click to choose another environment.", menuPath) },
		});
		if (submenu) {
			choices.push({
				value: 'submenu',
				label: localize('juliaEnvironment.submenu', "Submenu"),
				tooltip: localize('juliaEnvironment.submenuTooltip', "The packages of the panels of {0} that run in it, in a Julia environment they share.", submenu.path),
				request: { panel: panelTitle, level: 'submenu', key: submenu.key, label: submenu.name, tooltip: localize('juliaEnvironment.submenuHover', "{0}: the Julia environment its panels share. Click to choose another environment.", submenu.path) },
			});
		}
		if (toolbox) {
			choices.push({
				value: 'toolbox',
				label: localize('juliaEnvironment.toolbox', "Toolbox"),
				tooltip: localize('juliaEnvironment.toolboxTooltip', "The packages of the panels of {0} that run in it, in a Julia environment they share.", toolbox.name),
				request: { panel: panelTitle, level: 'toolbox', key: toolbox.key, label: toolbox.name, tooltip: localize('juliaEnvironment.toolboxHover', "The {0} toolbox: the Julia environment its panels share. Click to choose another environment.", toolbox.name) },
			});
		}
		choices.push({
			value: 'shared',
			label: localize('juliaEnvironment.shared', "Shared"),
			tooltip: localize('juliaEnvironment.sharedTooltip', "Your shared Julia environment, which every panel runs in unless it chooses another."),
			request: { panel: panelTitle },
		});
	}
	const chosen = (): EnvironmentChoice => {
		const stored = storageService.get(choiceKey(panelId), StorageScope.PROFILE);
		return choices.some(choice => choice.value === stored) ? stored as EnvironmentChoice : 'shared';
	};
	const request = (): IJuliaEnvironmentRequest => choices.find(choice => choice.value === chosen())?.request ?? { panel: panelTitle };
	const post = (): void => {
		if (!choices.length) {
			return;
		}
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
