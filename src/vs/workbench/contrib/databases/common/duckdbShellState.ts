/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// What a duckdb> shell holds, as it writes it after each command (node/duckdbShellState.ts) for the DuckDB REPL and
// Extensions views of the Databases pane (browser/duckdbReplView.ts).

/** The folder of the shells' states, under the home folder: a file PID.json for each shell running. */
export const DUCKDB_SHELLS_FOLDER = ['.pollis', 'duckdb', 'shells'] as const;

/** A column of a table or view. */
export interface IShellColumn {
	readonly name: string;
	readonly type: string;
}

/** A table or view of the shell's database or of TEMP, or of a database the user attached. */
export interface IShellObject {
	readonly schema: string;
	readonly name: string;
	readonly kind: 'table' | 'view';
	readonly temporary?: boolean;
	/** DuckDB's estimate of the rows of a table; none for a view. */
	readonly rows?: number;
	/** Known for the shell's own tables and views. */
	readonly columns?: readonly IShellColumn[];
	/** Made or changed by the last command. */
	readonly changed?: 'new' | 'changed';
}

/** A database the user attached to the shell; Pollis' own and the Shared Session are listed elsewhere in the pane. */
export interface IShellDatabase {
	readonly name: string;
	readonly path?: string;
	readonly readonly: boolean;
	readonly objects: readonly IShellObject[];
}

/** A DuckDB extension installed, loaded or not. */
export interface IShellExtension {
	readonly name: string;
	readonly loaded: boolean;
	readonly version?: string;
	readonly description?: string;
	/** Where it was loaded from or installed to. */
	readonly path?: string;
}

/** What a shell, or the DuckDB of a notebook, holds. */
export interface IShellState {
	readonly pid: number;
	/** The URI of the notebook whose SQL cells use this database; none for an SQL> terminal. */
	readonly notebook?: string;
	/** The kernel of `notebook`: DuckDB SQL (Pollis), or a Julia, whose process holds the database. */
	readonly kernel?: 'duckdb' | 'julia';
	/** The database file the shell opened; empty for an in-memory database. */
	readonly file: string;
	readonly updated: string;
	readonly objects: readonly IShellObject[];
	readonly variables: readonly { readonly name: string; readonly type: string; readonly value: string }[];
	readonly macros: readonly { readonly schema: string; readonly name: string; readonly parameters: readonly string[]; readonly table: boolean }[];
	readonly databases: readonly IShellDatabase[];
	/** Those of an SQL> terminal; empty for a notebook, which the DuckDB Extensions view does not list. */
	readonly extensions: readonly IShellExtension[];
}
