/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { trackRunningCommands } from './handlers/juliaEnvironments.js';

/**
 * Keeps the commands whose handlers are running, so that a panel finds the menu item that opened it, and from its place
 * in the menus the Julia environments of its Julia Environment line: its own and its submenu's.
 */
class PollisJuliaEnvironments extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'pollis.juliaEnvironments';

	constructor(@ICommandService commandService: ICommandService) {
		super();
		this._register(trackRunningCommands(commandService));
	}
}

registerWorkbenchContribution2(PollisJuliaEnvironments.ID, PollisJuliaEnvironments, WorkbenchPhase.BlockRestore);
