/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The DuckDB of the DuckDB SQL (Pollis) notebook kernel, in a utility process of its own (see
// ../electron-browser/duckdbNotebook.contribution.ts), on the engine of the duckdb> terminal (@duckdb/node-api).

import { DuckDBConnection, DuckDBInstance } from '@duckdb/node-api';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { Server as ChildProcessServer } from '../../../../base/parts/ipc/node/ipc.cp.js';
import { Server as UtilityProcessServer } from '../../../../base/parts/ipc/node/ipc.mp.js';
import { isUtilityProcess } from '../../../../base/parts/sandbox/node/electronTypes.js';
import { IShellState } from '../common/duckdbShellState.js';
import { DUCKDB_NOTEBOOK_CHANNEL, DUCKDB_NOTEBOOK_SHOWN_ROWS, DuckDBNotebookResult, IDuckDBNotebookEngine, IDuckDBNotebookMadeTable, IDuckDBNotebookRun } from '../common/duckdbNotebook.js';
import { ShellState } from './duckdbShellState.js';
import { CHANGES, DUCKDB_OPTIONS, SharedSessionAttachment, logQuery, preparePollisConnection, QUIET, readShownRows, trimQueryLog, withHint } from './duckdbPollis.js';

interface INotebookConnection {
	readonly instance: DuckDBInstance;
	readonly connection: DuckDBConnection;
	readonly problems: string[];
	/** The Shared Session of the window, made with the connection, for the window of its first cell. */
	readonly shared: SharedSessionAttachment;
	/** What the notebook's database holds, for the SQL Workspace. */
	readonly state: ShellState;
}

class DuckDBNotebookEngine implements IDuckDBNotebookEngine {

	/** The connection of each notebook, by its URI: one instance each, so that their in-memory databases are apart. */
	private readonly connections = new Map<string, Promise<INotebookConnection>>();

	private connect(notebook: string, window: string | undefined): { readonly opened: Promise<INotebookConnection>; readonly isNew: boolean } {
		const existing = this.connections.get(notebook);
		if (existing) {
			return { opened: existing, isNew: false };
		}
		const opened = (async () => {
			const instance = await DuckDBInstance.create(':memory:', DUCKDB_OPTIONS);
			const connection = await instance.connect();
			const problems = await preparePollisConnection(connection);
			const state = new ShellState(connection, '', notebook);
			// Read before the first cell, so that what the cell makes is told apart
			await state.read();
			return { instance, connection, problems, shared: new SharedSessionAttachment(connection, window), state };
		})();
		this.connections.set(notebook, opened);
		// A connection that could not be made is tried again at the next cell
		opened.catch(() => this.connections.delete(notebook));
		return { opened, isNew: true };
	}

	async run(notebook: string, sql: string, file: string | undefined, window: string | undefined): Promise<IDuckDBNotebookRun> {
		const begun = Date.now();
		const results: DuckDBNotebookResult[] = [];
		let problems: string[] | undefined;
		let error: string | undefined;
		try {
			const { opened, isNew } = this.connect(notebook, window);
			const { connection, problems: found, shared } = await opened;
			// The Julia REPL may have started, restarted or stopped since the last cell
			const attached = await shared.sync();
			const noted = [...(isNew ? found : []), ...(attached ? [attached] : [])];
			if (noted.length) {
				problems = noted;
			}
			const statements = await connection.extractStatements(sql);
			for (let index = 0; index < statements.count; index++) {
				const started = Date.now();
				const prepared = await statements.prepare(index);
				try {
					const result = await prepared.stream();
					if (QUIET.has(result.statementType)) {
						results.push({ kind: 'done', ms: Date.now() - started });
						continue;
					}
					if (CHANGES.has(result.statementType)) {
						results.push({ kind: 'changed', rows: Number(result.rowsChanged), ms: Date.now() - started });
						continue;
					}
					const shown = await readShownRows(result, DUCKDB_NOTEBOOK_SHOWN_ROWS);
					results.push({ kind: 'rows', ...shown, ms: Date.now() - started });
				} finally {
					prepared.destroySync();
				}
			}
		} catch (err) {
			error = withHint((err as Error).message);
		}
		const last = results.findLast(result => result.kind !== 'done');
		logQuery({ sql: sql.trim(), time: new Date(begun).toISOString(), ms: Date.now() - begun, rows: last?.kind === 'rows' ? last.count : last?.kind === 'changed' ? last.rows : undefined, error, database: file, source: 'notebook' });
		const state = await this.stateOf(notebook);
		return { results, error, problems, state, madeTables: await this.madeTables(notebook, state) };
	}

	/** The rows of the tables the cell made, read from the notebook's database; a view is a query, left unread. */
	private async madeTables(notebook: string, state: IShellState | undefined): Promise<IDuckDBNotebookMadeTable[]> {
		const made = state?.objects.filter(object => object.changed === 'new' && object.kind === 'table') ?? [];
		const opened = this.connections.get(notebook);
		if (!made.length || !opened) {
			return [];
		}
		const { connection } = await opened;
		const quote = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;
		const tables: IDuckDBNotebookMadeTable[] = [];
		for (const { schema, name, temporary } of made) {
			const started = Date.now();
			try {
				const result = await connection.stream(`SELECT * FROM ${[...(temporary ? ['temp'] : []), schema, name].map(quote).join('.')}`);
				tables.push({ schema, name, temporary, rows: { kind: 'rows', ...await readShownRows(result, DUCKDB_NOTEBOOK_SHOWN_ROWS), ms: Date.now() - started } });
			} catch {
				// Dropped again by a later statement of the cell
			}
		}
		return tables;
	}

	/** What the database of `notebook` holds; undefined when it could not be opened or was closed meanwhile. */
	private async stateOf(notebook: string): Promise<IShellState | undefined> {
		try {
			return await (await this.connections.get(notebook))?.state.read();
		} catch {
			return undefined;
		}
	}

	async interrupt(notebook: string): Promise<void> {
		const opened = this.connections.get(notebook);
		if (opened) {
			(await opened).connection.interrupt();
		}
	}

	async close(notebook: string): Promise<void> {
		const opened = this.connections.get(notebook);
		this.connections.delete(notebook);
		if (opened) {
			try {
				const { instance, connection } = await opened;
				connection.closeSync();
				instance.closeSync();
			} catch {
				// Never opened
			}
		}
	}
}

trimQueryLog();
const server = isUtilityProcess(process) ? new UtilityProcessServer() : new ChildProcessServer(DUCKDB_NOTEBOOK_CHANNEL);
server.registerChannel(DUCKDB_NOTEBOOK_CHANNEL, ProxyChannel.fromService(new DuckDBNotebookEngine(), new DisposableStore()));
