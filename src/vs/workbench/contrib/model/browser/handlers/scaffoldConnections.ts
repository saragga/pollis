/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { localize } from '../../../../../nls.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IDatabaseConnectionsService, IDatabaseSchema, IDatabaseSession, IDatabaseTable } from '../../../databases/common/databaseConnections.js';
import { OPEN_SCHEMA_COMMAND_ID } from '../../../databases/common/databaseDrivers.js';
import { IModelInput, IScaffoldPanelData } from '../common/model.types.js';
import { panelSteps } from '../common/tomlPanelData.js';
import { isConnectionInput } from '../webviews/scaffoldConnections.js';

/** The choices of an input filled from a connection, as the page fills it (webviews/scaffoldConnections.ts). */
interface IConnectionChoice {
	readonly options: readonly { readonly value: string; readonly label: string; readonly detail?: string }[];
	/** The first, empty choice of a select: Choose a Library, Choose a Table, None. */
	readonly placeholder?: string;
	/** Why the input is empty, or what it waits for. */
	readonly status?: string;
	readonly error?: boolean;
}

/**
 * The inputs of a panel filled from a connection of the Databases view: on each `connectionInputs` message, with what the
 * page has chosen, and whenever the connections change, the choices of every one are sent to the page. A library listed
 * without its tables has them read in the Julia REPL once, as the Databases view reads them when it is opened.
 */
export function createConnectionInputsWiring(
	webview: { postMessage(message: unknown): void },
	disposables: DisposableStore,
	data: IScaffoldPanelData,
	databaseConnectionsService: IDatabaseConnectionsService,
	commandService: ICommandService,
): { readonly post: () => void; readonly handle: (message: { readonly values?: unknown }) => void } {
	const inputs = panelSteps(data).flatMap(step => step.inputs).filter(isConnectionInput);
	const byId = new Map(inputs.map(input => [input.id, input]));
	/** What the page has chosen in each input. */
	let values: Record<string, string> = {};
	/** The libraries whose tables have been asked for, by session and library. */
	const asked = new Set<string>();

	/** The session of the connection a library input names: a connection of the Databases view of that name, connected. */
	const sessionOf = (library: IModelInput | undefined): IDatabaseSession | undefined => {
		const name = library?.connection?.toLowerCase();
		return name ? databaseConnectionsService.getSessions().find(session => session.name.toLowerCase() === name) : undefined;
	};
	/** The library chosen in a library input, with its session. */
	const libraryOf = (input: IModelInput | undefined): { readonly session?: IDatabaseSession; readonly schema?: IDatabaseSchema; readonly library?: IModelInput } => {
		const session = sessionOf(input);
		return { session, schema: session?.schemas.find(schema => schema.name === values[input?.id ?? '']), library: input };
	};
	/** The table chosen in a table input, with its library. */
	const tableOf = (input: IModelInput | undefined): { readonly schema?: IDatabaseSchema; readonly table?: IDatabaseTable } => {
		const { schema } = libraryOf(byId.get(input?.of ?? ''));
		return { schema, table: schema?.tables.find(table => table.name === values[input?.id ?? '']) };
	};

	const choiceOf = (input: IModelInput): IConnectionChoice => {
		switch (input.kind) {
			case 'library': {
				const session = sessionOf(input);
				if (!session) {
					return { options: [], placeholder: localize('scaffoldConnections.chooseLibrary', "Choose a Library"), status: localize('scaffoldConnections.notConnected', "The libraries of {0} are listed once it is connected in the Julia REPL.", input.connection ?? '') };
				}
				return {
					options: session.schemas.map(schema => ({ value: schema.name, label: localize('scaffoldConnections.libraryTables', "{0} ({1} tables)", schema.name, schema.unread ? schema.tableCount ?? 0 : schema.tables.length) })),
					placeholder: localize('scaffoldConnections.chooseLibrary', "Choose a Library"),
					...(session.error ? { status: session.error, error: true } : {}),
				};
			}
			case 'table': {
				const { session, schema } = libraryOf(byId.get(input.of ?? ''));
				const placeholder = localize('scaffoldConnections.chooseTable', "Choose a Table");
				if (!session || !schema) {
					return { options: [], placeholder };
				}
				if (schema.unread) {
					const key = `${session.id}/${schema.name}`;
					if (!asked.has(key)) {
						asked.add(key);
						void commandService.executeCommand(OPEN_SCHEMA_COMMAND_ID, { id: session.id, schema: schema.name });
					}
					return { options: [], placeholder, status: localize('scaffoldConnections.reading', "Reading the tables of {0} in the Julia REPL...", schema.name) };
				}
				return { options: schema.tables.map(table => ({ value: table.name, label: table.name })), placeholder, ...(schema.error ? { status: schema.error, error: true } : {}) };
			}
			case 'columns':
			case 'column': {
				const { table } = tableOf(byId.get(input.of ?? ''));
				let pattern: RegExp | undefined;
				try {
					pattern = input.columnTypes ? new RegExp(input.columnTypes, 'i') : undefined;
				} catch {
					pattern = undefined;
				}
				const columns = (table?.columns ?? []).filter(column => !pattern || pattern.test(column.type));
				return {
					options: columns.map(column => ({ value: column.name, label: column.name, detail: column.type })),
					...(input.kind === 'column' ? { placeholder: localize('scaffoldConnections.none', "None") } : {}),
				};
			}
			default:
				return { options: [] };
		}
	};

	const post = (): void => {
		if (!inputs.length) {
			return;
		}
		const choices: Record<string, IConnectionChoice> = {};
		for (const input of inputs) {
			choices[input.id] = choiceOf(input);
		}
		webview.postMessage({ command: 'connectionChoices', choices });
	};
	if (inputs.length) {
		disposables.add(databaseConnectionsService.onDidChangeConnections(post));
	}

	return {
		post,
		handle: message => {
			const given = typeof message.values === 'object' && message.values !== null ? message.values as Record<string, unknown> : {};
			values = Object.fromEntries(inputs.map(input => [input.id, typeof given[input.id] === 'string' ? given[input.id] as string : '']));
			post();
		},
	};
}
