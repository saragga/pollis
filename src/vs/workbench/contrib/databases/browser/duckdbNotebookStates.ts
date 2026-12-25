/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { IShellState } from '../common/duckdbShellState.js';

export const IDuckDBNotebookStatesService = createDecorator<IDuckDBNotebookStatesService>('duckdbNotebookStatesService');

/** The kernels that run SQL cells: DuckDB SQL (Pollis), and Julia, on the DuckDB of the notebook's Julia. */
type NotebookKernel = NonNullable<IShellState['kernel']>;

/**
 * What the DuckDB of each notebook of this window holds, after its last SQL cell: written by the DuckDB SQL (Pollis)
 * kernel and by the Julia kernels, and listed by the SQL Workspace view beside the SQL> terminals. A notebook that
 * changed kernel has a database in each while both run.
 */
export interface IDuckDBNotebookStatesService {
	readonly _serviceBrand: undefined;
	readonly onDidChange: Event<void>;
	/** The states, in the order the notebooks first ran a cell. */
	readonly states: readonly IShellState[];
	/** Keeps the state of `notebook`, its URI, in `kernel`; undefined once its database is closed. */
	set(kernel: NotebookKernel, notebook: string, state: IShellState | undefined): void;
	/** Forgets the states of `kernel`, when its process has ended. */
	clear(kernel: NotebookKernel): void;
}

class DuckDBNotebookStatesService extends Disposable implements IDuckDBNotebookStatesService {

	declare readonly _serviceBrand: undefined;

	private readonly onDidChangeEmitter = this._register(new Emitter<void>());
	readonly onDidChange = this.onDidChangeEmitter.event;
	/** The states, by kernel and notebook. */
	private readonly byKey = new Map<string, IShellState>();

	get states(): readonly IShellState[] {
		return [...this.byKey.values()];
	}

	set(kernel: NotebookKernel, notebook: string, state: IShellState | undefined): void {
		const key = `${kernel}:${notebook}`;
		if (state) {
			this.byKey.set(key, { ...state, notebook, kernel });
		} else if (!this.byKey.delete(key)) {
			return;
		}
		this.onDidChangeEmitter.fire();
	}

	clear(kernel: NotebookKernel): void {
		const keys = [...this.byKey].filter(([, state]) => state.kernel === kernel).map(([key]) => key);
		if (keys.length) {
			keys.forEach(key => this.byKey.delete(key));
			this.onDidChangeEmitter.fire();
		}
	}
}

/**
 * Run by the Julia extension (notebookKernel.ts) after a cell that ran SQL, with what the DuckDB of the notebook's Julia
 * holds, as JSON (PollisDB.notebook_state); without it when that Julia ends, and with no notebook when the extension
 * starts, as the kernels of its last run are gone.
 */
CommandsRegistry.registerCommand('_pollis.databases.juliaNotebookState', (accessor, notebook?: string, state?: string) => {
	const statesService = accessor.get(IDuckDBNotebookStatesService);
	if (notebook) {
		statesService.set('julia', notebook, state ? JSON.parse(state) as IShellState : undefined);
	} else {
		statesService.clear('julia');
	}
});

registerSingleton(IDuckDBNotebookStatesService, DuckDBNotebookStatesService, InstantiationType.Delayed);
