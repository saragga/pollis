/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// What the duckdb> shell holds, for the DuckDB REPL and Extensions views of the Databases pane: its tables and views,
// with their columns and rows, those the last command made or changed marked; its variables (SET VARIABLE) and
// macros; the databases the user attached, with their tables; and the extensions installed, loaded or not. Written
// after each command to ~/.pollis/duckdb/shells/PID.json, removed when the shell ends. Read on the shell's own
// connection, as TEMP tables, variables and macros are its own. The databases of Pollis and the Shared Session, which
// the pane lists in its other views, are left out.

import { DuckDBConnection } from '@duckdb/node-api';
import * as fs from 'fs';
import * as os from 'os';
import { join } from '../../../../base/common/path.js';
import { DUCKDB_SHELLS_FOLDER, IShellColumn, IShellDatabase, IShellObject, IShellState } from '../common/duckdbShellState.js';
import { POLLIS_HOME, SHARED_DATABASE, sqlString } from './duckdbPollis.js';

/** The longest value of a variable written. */
const VALUE_LENGTH = 200;

/** The rows of `sql` as objects, by the names of their columns; none when it fails. */
async function rows(connection: DuckDBConnection, sql: string): Promise<Record<string, unknown>[]> {
	try {
		const reader = await connection.runAndReadAll(sql);
		return reader.getRowObjectsJS() as Record<string, unknown>[];
	} catch {
		return [];
	}
}

/** A number DuckDB gives, or undefined for NULL. */
function count(value: unknown): number | undefined {
	return value === null || value === undefined ? undefined : Number(value);
}

/** The state of one duckdb> shell, written after each of its commands, or of the DuckDB of one notebook, read after each of its cells. */
export class ShellState {

	private readonly path = join(os.homedir(), ...DUCKDB_SHELLS_FOLDER, `${process.pid}.json`);
	private last: IShellState | undefined;

	constructor(
		private readonly connection: DuckDBConnection,
		private readonly file: string,
		private readonly notebook?: string,
	) { }

	/** Reads what the shell holds and writes it. Never throws. */
	async update(): Promise<void> {
		try {
			const state = await this.read();
			fs.mkdirSync(join(this.path, '..'), { recursive: true });
			const temporary = `${this.path}.tmp`;
			fs.writeFileSync(temporary, JSON.stringify(state));
			fs.renameSync(temporary, this.path);
		} catch {
			// The pane keeps what it was last given
		}
	}

	/** Removes the state, when the shell ends. */
	remove(): void {
		try {
			fs.rmSync(this.path, { force: true });
		} catch {
			// Already gone
		}
	}

	/** Reads what the shell holds, what changed since the last time marked. */
	async read(): Promise<IShellState> {
		const own = `database_name IN (current_database(), 'temp')`;
		// One after another, as a connection runs one query at a time
		const tables = await rows(this.connection, `SELECT database_name, schema_name, table_name AS name, estimated_size FROM duckdb_tables() WHERE ${own} ORDER BY table_name`);
		const views = await rows(this.connection, `SELECT database_name, schema_name, view_name AS name FROM duckdb_views() WHERE ${own} AND NOT internal ORDER BY view_name`);
		const columns = await rows(this.connection, `SELECT database_name, schema_name, table_name, column_name, data_type FROM duckdb_columns() WHERE ${own} ORDER BY column_index`);
		const variables = await rows(this.connection, `SELECT name, CAST(type AS VARCHAR) AS type, CAST(value AS VARCHAR) AS value FROM duckdb_variables() ORDER BY name`);
		const macros = await rows(this.connection, `SELECT DISTINCT schema_name, function_name, function_type, parameters FROM duckdb_functions() WHERE ${own} AND function_type IN ('macro', 'table_macro') AND NOT internal ORDER BY function_name`);
		// The databases the user attached: not Pollis' own, in ~/.pollis, nor the Shared Session
		const databases = (await rows(this.connection, `SELECT database_name, path, readonly FROM duckdb_databases() WHERE NOT internal AND database_name NOT IN (current_database(), 'temp', ${sqlString(SHARED_DATABASE)}) ORDER BY database_name`))
			.filter(database => !String(database.path ?? '').startsWith(POLLIS_HOME));
		const extensions = this.notebook ? [] : await rows(this.connection, `SELECT extension_name, loaded, extension_version, description, install_path FROM duckdb_extensions() WHERE loaded OR installed ORDER BY NOT loaded, extension_name`);

		const columnsOf = (database: unknown, schema: unknown, name: unknown): IShellColumn[] => columns
			.filter(column => column.database_name === database && column.schema_name === schema && column.table_name === name)
			.map(column => ({ name: String(column.column_name), type: String(column.data_type) }));
		const objects: IShellObject[] = [
			...tables.map(table => ({ table, kind: 'table' as const })),
			...views.map(table => ({ table, kind: 'view' as const })),
		].map(({ table, kind }) => {
			const object: IShellObject = {
				schema: String(table.schema_name),
				name: String(table.name),
				kind,
				temporary: table.database_name === 'temp',
				rows: kind === 'table' ? count(table.estimated_size) : undefined,
				columns: columnsOf(table.database_name, table.schema_name, table.name),
			};
			return { ...object, changed: this.changeOf(object) };
		});
		return this.last = {
			pid: process.pid,
			notebook: this.notebook,
			file: this.file,
			updated: new Date().toISOString(),
			objects,
			variables: variables.map(variable => {
				const value = String(variable.value ?? 'NULL');
				return { name: String(variable.name), type: String(variable.type), value: value.length > VALUE_LENGTH ? `${value.slice(0, VALUE_LENGTH)}…` : value };
			}),
			macros: macros.map(macro => ({
				schema: String(macro.schema_name),
				name: String(macro.function_name),
				parameters: Array.isArray(macro.parameters) ? macro.parameters.map(String) : [],
				table: macro.function_type === 'table_macro',
			})),
			databases: await this.attached(databases),
			extensions: extensions.map(extension => ({
				name: String(extension.extension_name),
				loaded: !!extension.loaded,
				version: extension.extension_version ? String(extension.extension_version) : undefined,
				description: extension.description ? String(extension.description) : undefined,
				path: extension.install_path ? String(extension.install_path) : undefined,
			})),
		};
	}

	/** Whether the last command made or changed `object`: new when the state before lacks it, changed when its columns or rows differ. */
	private changeOf(object: IShellObject): 'new' | 'changed' | undefined {
		if (!this.last) {
			return undefined;
		}
		const before = this.last.objects.find(other => other.schema === object.schema && other.name === object.name && !!other.temporary === !!object.temporary);
		if (!before) {
			return 'new';
		}
		const signature = (list: readonly IShellColumn[] | undefined) => (list ?? []).map(column => `${column.name} ${column.type}`).join(',');
		return before.rows !== object.rows || signature(before.columns) !== signature(object.columns) ? 'changed' : undefined;
	}

	/** The databases `databases` with their tables and views. */
	private async attached(databases: readonly Record<string, unknown>[]): Promise<IShellDatabase[]> {
		if (!databases.length) {
			return [];
		}
		const list = databases.map(database => sqlString(String(database.database_name))).join(', ');
		const objects = await rows(this.connection, `SELECT database_name, schema_name, table_name AS name, 'table' AS kind, estimated_size FROM duckdb_tables() WHERE database_name IN (${list}) UNION ALL SELECT database_name, schema_name, view_name, 'view', NULL FROM duckdb_views() WHERE database_name IN (${list}) AND NOT internal ORDER BY ALL`);
		return databases.map(database => ({
			name: String(database.database_name),
			path: database.path ? String(database.path) : undefined,
			readonly: !!database.readonly,
			objects: objects.filter(object => object.database_name === database.database_name).map(object => ({
				schema: String(object.schema_name),
				name: String(object.name),
				kind: object.kind === 'view' ? 'view' : 'table',
				rows: count(object.estimated_size),
			})),
		}));
	}
}
