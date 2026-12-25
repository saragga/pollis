/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { Event } from '../../../../../base/common/event.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IReplTerminal, noteTerminalCommand, REPL_TERMINAL_COMMAND_ID, SEND_TO_TERMINAL_COMMAND_ID, sendToJuliaRepl } from '../../browser/handlers/model.handler.js';

suite('sendToJuliaRepl', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	/** A Julia REPL in terminal 7, and what it was sent, in order. */
	function createRepl() {
		const repl = { session: 1, evaluating: false, sent: [] as string[] };
		const commandService: ICommandService = {
			_serviceBrand: undefined,
			onWillExecuteCommand: Event.None,
			onDidExecuteCommand: Event.None,
			executeCommand: async <T>(id: string, ...args: unknown[]): Promise<T | undefined> => {
				let result: boolean | number | IReplTerminal | undefined;
				switch (id) {
					case 'language-julia.startREPL': result = true; break;
					case 'language-julia.replSession': result = repl.session; break;
					case REPL_TERMINAL_COMMAND_ID: result = { id: 7, reports: true, evaluating: repl.evaluating, atPrompt: !repl.evaluating }; break;
					case SEND_TO_TERMINAL_COMMAND_ID: repl.sent.push(`${args[0]}: ${/[a-z] = \d/.exec(String(args[1]))?.[0]}`); break;
				}
				return result as T | undefined;
			},
		};
		return { repl, commandService };
	}

	test('sends code at once to a Julia at rest, and keeps what comes next, in order, until Julia is free', () => runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 1000 }, async () => {
		const { repl, commandService } = createRepl();
		const seen: string[][] = [];
		await sendToJuliaRepl('a = 1', commandService);
		seen.push([...repl.sent]);

		repl.evaluating = true;
		const next = [sendToJuliaRepl('b = 2', commandService), sendToJuliaRepl('c = 3', commandService)];
		await timeout(10_000);
		seen.push([...repl.sent]);

		repl.evaluating = false;
		noteTerminalCommand(7, 'a = 1', 0, Date.now());
		await timeout(1000);
		seen.push([...repl.sent]);

		noteTerminalCommand(7, 'b = 2', 0, Date.now());
		const results = await Promise.all(next);
		noteTerminalCommand(7, 'c = 3', 0, Date.now());
		assert.deepStrictEqual({ seen, sent: repl.sent, results }, {
			seen: [['7: a = 1'], ['7: a = 1'], ['7: a = 1', '7: b = 2']],
			sent: ['7: a = 1', '7: b = 2', '7: c = 3'],
			results: [true, true],
		});
	}));

	test('sends nothing to a REPL restarted while the code waited', () => runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 1000 }, async () => {
		const { repl, commandService } = createRepl();
		repl.evaluating = true;
		const waiting = sendToJuliaRepl('d = 4', commandService);
		await timeout(1000);
		repl.session = 2;
		repl.evaluating = false;
		assert.deepStrictEqual({ result: await waiting, sent: repl.sent }, { result: false, sent: [] });
	}));

	test('sends the code when the end of the code before was missed and Julia is at rest', () => runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 1000 }, async () => {
		const { repl, commandService } = createRepl();
		repl.session = 3;
		await sendToJuliaRepl('e = 5', commandService);
		const result = await sendToJuliaRepl('f = 6', commandService);
		noteTerminalCommand(7, 'f = 6', 0, Date.now());
		assert.deepStrictEqual({ result, sent: repl.sent }, { result: true, sent: ['7: e = 5', '7: f = 6'] });
	}));
});
