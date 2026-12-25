/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable, DisposableMap, DisposableStore, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { TerminalSettingId } from '../../../../platform/terminal/common/terminal.js';
import { ICommandDetectionCapability, TerminalCapability } from '../../../../platform/terminal/common/capabilities/capabilities.js';
import { PromptInputState } from '../../../../platform/terminal/common/capabilities/commandDetection/promptInputModel.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { ITerminalInstance, ITerminalService } from '../../terminal/browser/terminal.js';
import { IReplTerminal, noteRunPart, noteTerminalCommand, REPL_RUN_PART_COMMAND_ID, REPL_TERMINAL_COMMAND_ID, SEND_TO_TERMINAL_COMMAND_ID } from './handlers/model.handler.js';

/** Set by the Julia extension while the Julia REPL runs code. */
const JULIA_IS_EVALUATING = 'julia.isEvaluating';

/**
 * Follows the commands each terminal says it has finished, with their exit codes (shell integration, OSC 633), as the
 * Julia REPL and the duckdb> shell write them, so that the code boxes of the pages say whether the code sent from them
 * ran, stopped with an error or is running (model.handler.ts); and gives a terminal, or the active one, to which code
 * sent to the Julia REPL goes, with whether it says how its commands end: it does when shell integration is on, with
 * which the Julia REPL and the duckdb> shell report them, or when it already has; and whether Julia is running code or
 * at its prompt, by which code sent to it waits its turn.
 */
class ReplRunsContribution extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pollisReplRuns';

	private readonly followed = this._register(new DisposableMap<ITerminalInstance, DisposableStore>());

	constructor(
		@ITerminalService terminalService: ITerminalService,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
	) {
		super();
		this._register(CommandsRegistry.registerCommand(REPL_TERMINAL_COMMAND_ID, (_accessor, id?: unknown): IReplTerminal => {
			const instance = typeof id === 'number' ? terminalService.getInstanceFromId(id) : terminalService.activeInstance;
			const detection = instance?.capabilities.get(TerminalCapability.CommandDetection);
			const reports = configurationService.getValue<boolean>(TerminalSettingId.ShellIntegrationEnabled) === true || !!detection;
			return {
				id: instance?.instanceId,
				reports,
				evaluating: contextKeyService.getContextKeyValue<boolean>(JULIA_IS_EVALUATING) === true,
				running: detection?.promptInputModel.state === PromptInputState.Execute,
				...(reports ? { atPrompt: detection?.promptInputModel.state === PromptInputState.Input } : {}),
			};
		}));
		this._register(CommandsRegistry.registerCommand(SEND_TO_TERMINAL_COMMAND_ID, async (_accessor, id?: unknown, text?: unknown) => {
			const instance = typeof id === 'number' ? terminalService.getInstanceFromId(id) : terminalService.activeInstance;
			if (instance && typeof text === 'string') {
				await instance.sendText(text, false);
			}
		}));
		// Pollis.run_first, through the Julia extension, as each part of what it runs starts
		this._register(CommandsRegistry.registerCommand(REPL_RUN_PART_COMMAND_ID, (_accessor, part?: unknown, total?: unknown) => {
			if (typeof part === 'number' && typeof total === 'number') {
				noteRunPart(part, total);
			}
		}));
		for (const instance of terminalService.instances) {
			this.follow(instance);
		}
		this._register(terminalService.onDidCreateInstance(instance => this.follow(instance)));
		this._register(terminalService.onDidDisposeInstance(instance => this.followed.deleteAndDispose(instance)));
	}

	private follow(instance: ITerminalInstance): void {
		if (this.followed.has(instance)) {
			return;
		}
		const store = new DisposableStore();
		this.followed.set(instance, store);
		const listener = store.add(new MutableDisposable());
		const listen = (detection: ICommandDetectionCapability) => {
			listener.value = detection.onCommandFinished(command => noteTerminalCommand(instance.instanceId, command.command, command.exitCode, command.timestamp));
		};
		const detection = instance.capabilities.get(TerminalCapability.CommandDetection);
		if (detection) {
			listen(detection);
		}
		store.add(instance.capabilities.onDidAddCommandDetectionCapability(listen));
	}
}

registerWorkbenchContribution2(ReplRunsContribution.ID, ReplRunsContribution, WorkbenchPhase.AfterRestored);
