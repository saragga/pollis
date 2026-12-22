/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IViewsService } from '../../../services/views/common/viewsService.js';
import { TERMINAL_VIEW_ID } from '../../terminal/common/terminal.js';
import { FLOAT_BAR_TERMINAL_COMMAND_ID, noteTerminalShown } from './handlers/floatBar.js';

/**
 * The Terminal icon of the bar on the right edge of the pages (floatBar.ts), as the Agents window's Open Terminal: it
 * hides the terminal while it is shown, and otherwise shows the Julia REPL, started, when it is not running, in the
 * Julia environment of the page it is clicked on; and whether the terminal is shown, which the icon shows.
 */
class FloatBarTerminalContribution extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pollisFloatBarTerminal';

	constructor(
		@IViewsService viewsService: IViewsService,
		@ICommandService commandService: ICommandService,
	) {
		super();
		const note = () => noteTerminalShown(viewsService.isViewVisible(TERMINAL_VIEW_ID));
		note();
		this._register(viewsService.onDidChangeViewVisibility(e => {
			if (e.id === TERMINAL_VIEW_ID) {
				note();
			}
		}));
		this._register(CommandsRegistry.registerCommand(FLOAT_BAR_TERMINAL_COMMAND_ID, async (_accessor, environment?: unknown) => {
			if (viewsService.isViewVisible(TERMINAL_VIEW_ID)) {
				viewsService.closeView(TERMINAL_VIEW_ID);
				return;
			}
			// A REPL not running starts in the page's environment; one running elsewhere is shown as it is, without asking
			if (typeof environment === 'object' && environment !== null) {
				await commandService.executeCommand<boolean>('language-julia.pollisFocusEnvironment', environment);
			}
			await commandService.executeCommand<boolean>('language-julia.startREPL');
		}));
	}
}

registerWorkbenchContribution2(FloatBarTerminalContribution.ID, FloatBarTerminalContribution, WorkbenchPhase.AfterRestored);
