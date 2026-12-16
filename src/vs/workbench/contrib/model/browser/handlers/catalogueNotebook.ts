/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Open as Notebook of a Catalogue page: a notebook of SQL cells, for the kernel DuckDB SQL (Pollis), that makes the
// page's whole table a table of DuckDB, its rows written into the notebook, then selects from it the rows the page
// shows, as its search, filters and sort choose them. The notebook needs no file: it holds its table.

import { localize } from '../../../../../nls.js';
import { INotebookCellText } from './timeArrowNotebook.js';

/** A column of the page's table: its id, label, hint and kind. */
export interface ICatalogueNotebookColumn {
	readonly id: string;
	readonly label: string;
	readonly hint: string;
	readonly kind: string;
}

/** A field Filter by knows, a column or a field of its own: its id and label. */
export interface ICatalogueNotebookFilter {
	readonly id: string;
	readonly label: string;
}

/**
 * A cell of a row: its text, number, tags and link, the value it sorts by when it is not the one it shows (`15.1 GB`
 * sorts by its bytes), and whether it is greyed, which sorts last; or null when the row has none in that column.
 */
export interface ICatalogueNotebookCell {
	readonly text: string;
	readonly number: number | null;
	readonly tags: readonly string[];
	readonly url: string;
	readonly sort: string | number | null;
	readonly muted: boolean;
}

/** A row of the page: its section, the words its search reads, its cells by column, and its values in each field of Filter by. */
export interface ICatalogueNotebookRow {
	readonly section: string;
	readonly search: string;
	readonly cells: Readonly<Record<string, ICatalogueNotebookCell | null>>;
	readonly values: Readonly<Record<string, readonly string[]>>;
}

/** What the page sends for its notebook: its introduction, its table, and how it shows it now. */
export interface ICatalogueNotebookRequest {
	readonly intro: string;
	readonly columns: readonly ICatalogueNotebookColumn[];
	readonly filters: readonly ICatalogueNotebookFilter[];
	readonly sections: readonly { readonly id: string; readonly label: string }[];
	readonly rows: readonly ICatalogueNotebookRow[];
	readonly search: string;
	readonly chosen: Readonly<Record<string, readonly string[]>>;
	readonly sortField: string;
	readonly sortDescending: boolean;
}

/** What a column of DuckDB holds: a number, a list of tags, or a text. */
type SqlKind = 'number' | 'list' | 'text';

/** A column of the table of DuckDB: its name, kind, its value in a row, and what it tells in the notebook's list of columns. */
interface ISqlColumn {
	readonly name: string;
	readonly kind: SqlKind;
	readonly value: (row: ICatalogueNotebookRow) => number | string | readonly string[] | null;
	readonly says?: string;
}

/** Words DuckDB keeps for itself, which a column's name cannot be without quotes. */
const RESERVED = new Set(['all', 'and', 'any', 'array', 'as', 'asc', 'case', 'cast', 'check', 'column', 'create', 'default', 'desc', 'distinct', 'do', 'else', 'end', 'except', 'false', 'for', 'from', 'grant', 'group', 'having', 'in', 'into', 'limit', 'not', 'null', 'offset', 'on', 'only', 'or', 'order', 'primary', 'references', 'select', 'table', 'then', 'to', 'true', 'union', 'unique', 'user', 'using', 'when', 'where', 'window', 'with']);

/** A name for DuckDB, in lower case with underscores (`modelZoo` is `model_zoo`), in double quotes when it must be. */
function sqlName(id: string): string {
	const name = id.replace(/(?<lower>[a-z0-9])(?<upper>[A-Z])/g, '$<lower>_$<upper>').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'column';
	return /^[a-z_][a-z0-9_]*$/.test(name) && !RESERVED.has(name) ? name : `"${name.replace(/"/g, '""')}"`;
}

/** A text as a string of SQL, its quotes doubled. */
function sqlString(text: string): string {
	return `'${text.replace(/'/g, '\'\'')}'`;
}

/** A value as SQL: NULL, a number, a string, or a list of strings. */
function sqlValue(value: number | string | readonly string[] | null, kind: SqlKind): string {
	if (kind === 'list') {
		return Array.isArray(value) && value.length ? `[${value.map(item => sqlString(String(item))).join(', ')}]` : '[]';
	}
	if (value === null || value === '') {
		return 'NULL';
	}
	return typeof value === 'number' ? (Number.isFinite(value) ? String(value) : 'NULL') : sqlString(String(value));
}

/** The type of a column of DuckDB. */
function sqlType(kind: SqlKind): string {
	return kind === 'number' ? 'DOUBLE' : kind === 'list' ? 'VARCHAR[]' : 'VARCHAR';
}

/** Whether two lists hold the same values, in any order. */
function sameValues(a: readonly string[], b: readonly string[]): boolean {
	const left = [...new Set(a)].sort();
	const right = [...new Set(b)].sort();
	return left.length === right.length && left.every((value, index) => value === right[index]);
}

/**
 * The columns of the table of DuckDB: a column for each of the page's, a number, a list of its tags or a text; a link
 * beside a column whose cells link somewhere; a list for each field of Filter by whose values its column does not
 * hold as they are; the words the search reads; and the section of each row, when the page has sections. Each field
 * of Filter by is told by the column that holds its values.
 */
function sqlColumns(request: ICatalogueNotebookRequest): { readonly columns: ISqlColumn[]; readonly shown: ISqlColumn[]; readonly byId: Map<string, ISqlColumn>; readonly orderOf: Map<string, ISqlColumn>; readonly filterColumn: Map<string, ISqlColumn>; readonly search: ISqlColumn; readonly section?: ISqlColumn } {
	const columns: ISqlColumn[] = [];
	// The column of DuckDB of each of the page's, by its id
	const byId = new Map<string, ISqlColumn>();
	const shown: ISqlColumn[] = [];
	const used = new Set<string>();
	// The column each of the page's sorts by, when it is not its own values
	const orderOf = new Map<string, ISqlColumn>();
	const unique = (id: string) => {
		let name = sqlName(id);
		for (let index = 2; used.has(name); index++) {
			name = sqlName(`${id}_${index}`);
		}
		used.add(name);
		return name;
	};
	for (const column of request.columns) {
		const cells = request.rows.map(row => row.cells[column.id]);
		// A number only when every cell has its number: a size written `15.1 GB` is a text, which sorts by its order
		const kind: SqlKind = cells.some(cell => cell && cell.number !== null) && cells.every(cell => !cell || cell.number !== null)
			? 'number'
			: cells.some(cell => cell && cell.tags.length) ? 'list' : 'text';
		const sqlColumn: ISqlColumn = {
			name: unique(column.id),
			kind,
			value: row => {
				const cell = row.cells[column.id];
				if (!cell) {
					return kind === 'list' ? [] : null;
				}
				return kind === 'number' ? cell.number : kind === 'list' ? (cell.tags.length ? cell.tags : cell.text ? [cell.text] : []) : cell.text;
			},
		};
		columns.push(sqlColumn);
		shown.push(sqlColumn);
		byId.set(column.id, sqlColumn);
		// What the page sorts the column by, as its sortValue: the cell's own order, nothing for a greyed cell, else its
		// number, or its text and tags in lower case
		if (cells.some(cell => cell && (cell.sort !== null || cell.muted))) {
			const orderValue = (cell: ICatalogueNotebookCell | null | undefined): string | number | null => {
				if (!cell) {
					return null;
				}
				if (cell.sort !== null) {
					return typeof cell.sort === 'string' ? cell.sort.toLowerCase() : cell.sort;
				}
				if (cell.muted) {
					return null;
				}
				return cell.number ?? ([cell.text, ...cell.tags].filter(part => part).join(' ').toLowerCase() || null);
			};
			// Orders that are numbers make a column of numbers, in which a cell without one comes last
			const orders = cells.flatMap(cell => cell && cell.sort !== null ? [cell.sort] : []);
			const numeric = orders.length > 0 && orders.every(sort => typeof sort === 'number');
			const value = (row: ICatalogueNotebookRow) => {
				const found = orderValue(row.cells[column.id]);
				return numeric && typeof found !== 'number' ? null : found;
			};
			const order: ISqlColumn = { name: unique(`${column.id}_order`), kind: numeric ? 'number' : 'text', value, says: localize('catalogueNotebook.orderColumn', "what {0} sorts by", column.label) };
			columns.push(order);
			orderOf.set(column.id, order);
		}
		if (cells.some(cell => cell?.url)) {
			const link: ISqlColumn = { name: unique(`${column.id}_link`), kind: 'text', value: row => row.cells[column.id]?.url || null };
			columns.push(link);
			shown.push(link);
		}
	}
	const filterColumn = new Map<string, ISqlColumn>();
	for (const filter of request.filters) {
		// A column whose values are those Filter by reads tells the field; else a list of them of its own
		const own = byId.get(filter.id);
		const holds = own && own.kind !== 'number' && request.rows.every(row => {
			const value = own.value(row);
			return sameValues(Array.isArray(value) ? value : value === null ? [] : [String(value)], row.values[filter.id] ?? []);
		});
		if (own && holds) {
			filterColumn.set(filter.id, own);
			continue;
		}
		const values: ISqlColumn = { name: unique(`${filter.id}_values`), kind: 'list', value: row => row.values[filter.id] ?? [] };
		columns.push(values);
		filterColumn.set(filter.id, values);
	}
	const search: ISqlColumn = { name: unique('search_text'), kind: 'text', value: row => row.search };
	columns.push(search);
	let section: ISqlColumn | undefined;
	if (request.sections.length) {
		section = { name: unique('section'), kind: 'text', value: row => request.sections.find(candidate => candidate.id === row.section)?.label ?? null };
		columns.splice(0, 0, section);
		shown.splice(0, 0, section);
	}
	return { columns, shown, byId, orderOf, filterColumn, search, section };
}

/** The condition that a field of Filter by holds one of the values chosen, on the column that tells it. */
function filterCondition(column: ISqlColumn, values: readonly string[]): string {
	const list = values.map(sqlString).join(', ');
	return column.kind === 'list' ? `list_has_any(${column.name}, [${list}])` : `${column.name} IN (${list})`;
}

/** How a column sorts: a number as it is, a text or a list in lower case. */
function sortExpression(column: ISqlColumn): string {
	return column.kind === 'number' ? column.name : column.kind === 'list' ? `lower(array_to_string(${column.name}, ' '))` : `lower(${column.name})`;
}

/**
 * The cells of the notebook of the Catalogue page `title`: its title and introduction, the columns of its table, the
 * table of DuckDB made from its rows, the SELECT of the rows the page shows, as its search, filters and sort choose
 * them. The page's panel data is not read: a page may share that of a panel whose introduction and references are another's.
 */
export function catalogueNotebookCells(title: string, request: ICatalogueNotebookRequest): INotebookCellText[] {
	const table = sqlName(title.replace(/[^A-Za-z0-9]+/g, '_'));
	const { columns, shown, byId, orderOf, filterColumn, search, section } = sqlColumns(request);
	// The page's own introduction: a page may share the data of a panel whose introduction is another
	const cells: INotebookCellText[] = [{ kind: 'markdown', source: request.intro ? `# ${title}\n\n${request.intro}` : `# ${title}` }];

	// The table: its columns, then its rows
	const named = shown.filter(column => column !== section).map(column => {
		const page = request.columns.find(candidate => byId.get(candidate.id) === column);
		return page ? `- \`${column.name}\`: ${page.label}${page.hint ? ` — ${page.hint}` : ''}` : `- \`${column.name}\`: ${localize('catalogueNotebook.link', "the link of the column before it")}`;
	});
	const extra = columns.filter(column => !shown.includes(column)).map(column => column.says ? `- \`${column.name}\`: ${column.says}` : column === search
		? `- \`${column.name}\`: ${localize('catalogueNotebook.searchColumn', "the words the page's search reads, in lower case")}`
		: `- \`${column.name}\`: ${localize('catalogueNotebook.valuesColumn', "the values Filter by knows the row by, in {0}", request.filters.find(filter => filterColumn.get(filter.id) === column)?.label ?? '')}`);
	cells.push({
		kind: 'markdown',
		source: `## ${localize('catalogueNotebook.table', "The Table")}\n\n${localize('catalogueNotebook.tableText', "The {0} rows of the page, as a table of DuckDB, `{1}`. Run the cells with the kernel DuckDB SQL (Pollis). Its columns:", request.rows.length, table.replace(/"/g, ''))}\n\n${[...(section ? [`- \`${section.name}\`: ${localize('catalogueNotebook.section', "the section of the table the row is in")}`] : []), ...named, ...extra].join('\n')}`,
	});
	const create = `CREATE OR REPLACE TABLE ${table} (\n${columns.map(column => `\t${column.name} ${sqlType(column.kind)}`).join(',\n')}\n);`;
	const insert = request.rows.length
		? `\n\nINSERT INTO ${table} VALUES\n${request.rows.map(row => `\t(${columns.map(column => sqlValue(column.value(row), column.kind)).join(', ')})`).join(',\n')};`
		: '';
	cells.push({ kind: 'code', source: create + insert });

	// The rows the page shows: its search, filters and sort
	const conditions: string[] = [];
	const said: string[] = [];
	const words = request.search.toLowerCase().split(/\s+/).filter(word => word);
	if (words.length) {
		conditions.push(...words.map(word => `contains(${search.name}, ${sqlString(word)})`));
		said.push(localize('catalogueNotebook.search', "the search “{0}”", words.join(' ')));
	}
	for (const filter of request.filters) {
		const chosen = request.chosen[filter.id] ?? [];
		const column = filterColumn.get(filter.id);
		if (chosen.length && column) {
			conditions.push(filterCondition(column, chosen));
			said.push(localize('catalogueNotebook.filter', "{0}: {1}", filter.label, chosen.join(', ')));
		}
	}
	const titleColumn = request.columns.find(column => column.kind === 'title') ?? request.columns[0];
	const titleSql = titleColumn ? byId.get(titleColumn.id) : undefined;
	const sortPage = request.columns.find(column => column.id === request.sortField);
	const sortSql = sortPage ? orderOf.get(sortPage.id) ?? byId.get(sortPage.id) : undefined;
	const order: string[] = [];
	if (section) {
		order.push(`list_position([${request.sections.map(item => sqlString(item.label)).join(', ')}], ${section.name}) NULLS LAST`);
	}
	if (sortSql) {
		order.push(`${sortExpression(sortSql)}${request.sortDescending ? ' DESC' : ''} NULLS LAST`);
		said.push(request.sortDescending
			? localize('catalogueNotebook.sortedDown', "sorted by {0}, from the last", sortPage?.label ?? '')
			: localize('catalogueNotebook.sorted', "sorted by {0}", sortPage?.label ?? ''));
	}
	if (titleSql && titleSql !== sortSql && sortPage?.id !== titleColumn?.id) {
		order.push(sortExpression(titleSql));
	}
	const select = [
		`SELECT ${shown.map(column => column.name).join(', ')}`,
		`FROM ${table}`,
		...(conditions.length ? [`WHERE ${conditions.join('\n\tAND ')}`] : []),
		...(order.length ? [`ORDER BY ${order.join(', ')}`] : []),
	].join('\n') + ';';
	cells.push({
		kind: 'markdown',
		source: `## ${localize('catalogueNotebook.shown', "The Rows the Page Shows")}\n\n${said.length
			? localize('catalogueNotebook.shownWith', "The rows as the page shows them: {0}.", said.join('; '))
			: localize('catalogueNotebook.shownAll', "All the rows, in the page's order.")}`,
	});
	cells.push({ kind: 'code', source: select });
	return cells;
}
