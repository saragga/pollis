/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { collapsiblePaneCss } from '../../../compose/browser/compareShared.js';
import { htmlEsc, openAsNotebookHtml } from './scaffoldParts.js';
import { FEWEST_ROWS, rowsChoiceCss, rowsChoiceScript, sortHeadingsCss, sortHeadingsScript, sortHint, stickyHeadCss, stickyHeadScript } from './webviewPager.js';
import { buildWebviewHtml, codeHeadHtml, codeRunTitle, ONE_BLUE_BUTTON_JS, queryRunTitle } from './webviewScaffold.js';

/*
 * The Catalogue style of the scaffold: a page whose middle is a table of things to browse, filter and pick from, as
 * Model Zoo lists the models of PollisCompetitions.jl. Search finds rows by their words; Filter by shows the values of a
 * column, to tick those to keep, and a value in a cell filters by it when clicked; a heading sorts the rows; Expand
 * shows a row's details under it; the pager shows them some rows at a time. With `groups`, a line of headings over
 * those of the columns names each group of them. With `actions`, a tick box picks each row, under the heading Select,
 * and a row of buttons acts on those picked; with `ticks`, the tick boxes are there without buttons. Expand is in the first column, under the tick when there is one, so that
 * a table wider than the page keeps it in sight, as Manage Competition Datasets does. The page's handler reads its data and sends it as rows of cells
 * (`ICatalogueState`); the page draws them, the same on every catalogue. With `overview`, a second table comes first,
 * as Text Recognition Models by Script Type has its scripts over its models: each in a pane that closes, rows of the overview under headings and
 * under other rows, which they are shown under once those are opened, and a cell that shows the rows of the table with
 * a value when clicked. With `sections` in the state, the rows of the table come in sections, each under a heading
 * across the table that closes it, as Text Recognition Models by Script Type puts the models the user fine-tuned first: Search, Filter by and the
 * sort work within each, and a section with no row left is not shown.
 */

/** A column of a catalogue, in the order of the table. */
export interface ICatalogueColumn {
	readonly id: string;
	readonly label: string;
	/** Said when the pointer is on its heading. */
	readonly hint: string;
	/** `title`: the row's name, in bold, which ties of the sort are ordered by; `number`: on the right. */
	readonly kind?: 'title' | 'number';
	/** Offered by Filter by: the values of its tags, or its text when it has none. */
	readonly filter?: boolean;
	/** The id of the group of `groups` it is in, whose heading spans the columns of the group next to each other. */
	readonly group?: string;
}

/** A group of columns of a catalogue, its heading over theirs. */
export interface ICatalogueColumnGroup {
	readonly id: string;
	readonly label: string;
	/** Said when the pointer is on its heading. */
	readonly hint: string;
}

/** A value of a cell that filters by itself when clicked. */
export interface ICatalogueTag {
	readonly value: string;
	/** The filter it adds, when not that of its column: one of the catalogue's `filters`. */
	readonly field?: string;
	/** The name of a package or path, in yellow. */
	readonly yellow?: boolean;
}

/** A cell of a row: its text, then its tags; or a number. */
export interface ICatalogueCell {
	readonly text?: string;
	/** Its text in yellow, a package's name. */
	readonly yellow?: boolean;
	/** Its text greyed, as "Not Yet": the rows with it come last in either order, and so does its value in Filter by. */
	readonly muted?: boolean;
	readonly tags?: readonly ICatalogueTag[];
	readonly number?: number;
	/** Said when the pointer is on the cell. */
	readonly hint?: string;
	/** What it sorts by, when not its text or number. */
	readonly sort?: string | number;
	/** A page its text links to, as the paper that documents a model, opened in Pollis's browser. */
	readonly url?: string;
	/** In the overview: the rows of the table with this value of the filter `field`, shown there when the cell is clicked. */
	readonly filter?: { readonly field: string; readonly value: string };
	/**
	 * A small image, by its address, as a page of a document, shown before its text; with `url`, it opens that page when
	 * clicked. The page's `imgSrc` must allow its address.
	 */
	readonly image?: string;
	/**
	 * The small images of several pages, `image` the one shown first: arrows under it go from one to the next, with
	 * the place of the one shown between them; with `action`, its message gives that place in `images` (`index`).
	 */
	readonly images?: readonly string[];
	/** In place of `url`: the action the page does when the cell, its image or its text, is clicked, an `action` message with the row's id. */
	readonly action?: string;
	/** A line under its text, smaller and greyed: the model a fine-tuned model comes from, say. */
	readonly subText?: string;
	/** In the title column, a short code after its text, in yellow, which opens the row's card. */
	readonly code?: string;
	/** Labels that each open the card of a row of the table, as the codes of the models of a script in the overview. */
	readonly labels?: readonly ICatalogueCardLabel[];
}

/** A label of a cell that opens the card of a row of the table: a model's code, say. */
export interface ICatalogueCardLabel {
	readonly text: string;
	/** The id of the row whose card it opens. */
	readonly row: string;
	/** Said when the pointer is on it: the row's full name, say. */
	readonly hint?: string;
	/** Filled rather than outlined: a model Seshat.jl runs in Julia, say. */
	readonly filled?: boolean;
}

/** A part of a row's card, under its heading: a paragraph, then rows, each its label and its text, as a table of figures. */
export interface ICatalogueCardSection {
	readonly heading: string;
	readonly text?: string;
	readonly rows?: readonly { readonly label: string; readonly text: string }[];
}

/**
 * The card of a row, opened over the page by the code of its title cell or a label that names it: its title and code,
 * its lines, its key points and its sections of text, then the cells of its row and its details.
 */
export interface ICatalogueCard {
	/** Lines under its title, as the name a package loads a model by. */
	readonly lines?: readonly ICatalogueDetailLine[];
	readonly keyPoints?: readonly string[];
	readonly sections?: readonly ICatalogueCardSection[];
}

/** A line of a row's details: what it is (greyed), its text, and a link after it. */
export interface ICatalogueDetailLine {
	readonly label?: string;
	readonly text: string;
	readonly url?: string;
	readonly urlText?: string;
}

/** A part of a row's details, under its heading. */
export interface ICatalogueDetailSection {
	readonly heading: string;
	readonly lines: readonly ICatalogueDetailLine[];
}

/** A row of a catalogue, its cells by the ids of the columns. */
export interface ICatalogueRow {
	readonly id: string;
	readonly cells: Readonly<Record<string, ICatalogueCell>>;
	/** The words Search finds the row by; by default the text of its title column. */
	readonly search?: string;
	/** Shown under the row by Expand; a catalogue without them has no Expand. */
	readonly details?: readonly ICatalogueDetailSection[];
	/**
	 * Its values for Filter by, by the id of a filter, in place of those of its cells: the scripts of a model whose cell
	 * gives only their number, say.
	 */
	readonly values?: Readonly<Record<string, readonly string[]>>;
	/** The id of the section of the state's `sections` it is shown in; a row in none comes after them all. */
	readonly section?: string;
	/** Its card, opened over the page by the code of its title cell or a label that names it. */
	readonly card?: ICatalogueCard;
}

/** A section of the rows of a catalogue, under its heading across the table, which closes it and opens it again. */
export interface ICatalogueSection {
	readonly id: string;
	readonly label: string;
	/** Said when the pointer is on its heading. */
	readonly hint: string;
}

/**
 * A row of the overview: a heading across the table, or a row of cells, by the ids of the overview's columns. With
 * `parent`, a heading's or a row's id, it is shown under that row once it is opened, indented one step further; a
 * heading or a row with rows under it opens and closes them.
 */
export interface ICatalogueOverviewRow {
	readonly id: string;
	readonly heading?: string;
	readonly hint?: string;
	readonly cells?: Readonly<Record<string, ICatalogueCell>>;
	readonly parent?: string;
	/** Opened when the overview is first drawn, for a row with rows under it; closed otherwise. */
	readonly open?: boolean;
}

/** The overview of a catalogue, the table before its own: the heading of its pane, and its columns. */
export interface ICatalogueOverview {
	readonly heading: string;
	readonly columns: readonly ICatalogueColumn[];
	/** Said on a cell that shows rows of the table, when it has no hint of its own. */
	readonly filterHint: string;
	/** Said on the button that opens a row to show the rows under it, and that closes it. */
	readonly openHint: string;
	readonly closeHint: string;
}

/** A button of the row that acts on the rows picked. */
export interface ICatalogueAction {
	readonly id: string;
	readonly label: string;
	readonly hint: string;
}

/** What the page's handler sends: the rows, or why it could not read them. */
export interface ICatalogueState {
	readonly command: 'state';
	readonly rows?: readonly ICatalogueRow[];
	/** Said after the count of the rows shown, of all the rows. */
	readonly summary?: string;
	/** Said when the pointer is on the count: the version of the data, say. */
	readonly countHint?: string;
	readonly error?: string;
	/** The rows of the overview, for a catalogue that has one. */
	readonly overview?: readonly ICatalogueOverviewRow[];
	/** Said under the overview's table: what the abbreviations in it stand for, say. */
	readonly overviewLegend?: string;
	/** The sections of the rows, in their order, which the rows name in their `section`. */
	readonly sections?: readonly ICatalogueSection[];
}

/**
 * What a catalogue sends its handler: `ready` once loaded, when the handler sends its state; `rows`, the rows per page
 * chosen, to keep (`storeRows` of webviewPager.ts); `link`, a link clicked, to open; `action`, a button of `actions`
 * pressed, with the ids of the rows picked, or a cell's action, with its row's id and, for a cell of several images, the
 * place of the one shown (`index`).
 */
export type CatalogueMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'rows'; readonly rows: number }
	| { readonly command: 'link'; readonly url: string }
	| { readonly command: 'action'; readonly action: string; readonly ids: readonly string[]; readonly index?: number };

/** A query of Query the Table, under a catalogue's table: its tab, of at most 20 characters, what it finds, and its SQL. */
export interface ICatalogueQuery {
	readonly id: string;
	readonly label: string;
	readonly desc: string;
	readonly sql: string;
}

/**
 * Query the Table, a pane under a catalogue's table: a code box with a tab for each of the searches and filters most
 * asked of the table, each a query of the database the table is a table of, in SQL, run in the duckdb> terminal, or in
 * Julia, which attaches the database's copy read-only in a session of DuckDB.jl and prints its rows in the Julia REPL.
 */
export interface ICatalogueQueries {
	/** The database, by the name the duckdb> terminal attaches it by, as PollisATR. */
	readonly database: string;
	/** The copy of it the duckdb> terminal reads, from the home folder, which the Julia code attaches. */
	readonly file: string;
	readonly queries: readonly ICatalogueQuery[];
}

/**
 * The Julia code of a query of Query the Table: a session of DuckDB.jl, made once, with `database` attached read-only
 * from `file`, as the duckdb> terminal has it, and the query's rows printed one a line, a list's values joined by commas
 * and a missing value as a dash.
 */
function catalogueJuliaCode(database: string, file: string, sql: string): string {
	const session = database.toLowerCase();
	return `using DuckDB

if !isdefined(Main, :${session})  # connect once: a session of DuckDB with ${database} attached, read-only, as the duckdb> terminal has it
	${session} = DBInterface.connect(DuckDB.DB, ":memory:")
	DBInterface.execute(${session}, "ATTACH '$(expanduser("${file}"))' AS ${database} (READ_ONLY)")
end

sql = raw"""
${sql}
"""
for row in DBInterface.execute(${session}, sql)  # one line a row; a list's values joined by commas, a missing value a dash
	println(join((ismissing(value) ? "-" : value isa AbstractVector ? join(skipmissing(value), ", ") : string(value) for value in values(row)), " | "))
end`;
}

/** `value` as a literal of a page's script, with no `<` to end the script early. */
function scriptLiteral(value: object): string {
	return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** The pane Query the Table, and its script; none without queries. */
function catalogueQueriesParts(queries: ICatalogueQueries | undefined): { readonly html: string; readonly js: string } {
	if (!queries?.queries.length) {
		return { html: '', js: '' };
	}
	const text = {
		heading: localize('catalogue.queryTable', "Query the Table"),
		intro: localize('catalogue.queryTableIntro', "The table is the table {0} of {1}, which these queries search and filter: in SQL, run in the duckdb> terminal, where {1} is attached by its name, or in Julia, through DuckDB.jl, in the Julia REPL. A tab picks a query; Editor opens it in a new file, to change it before running it.", '{0}', queries.database),
		language: localize('catalogue.queryLanguage', "Language of the Query"),
		sqlHint: localize('catalogue.querySqlHint', "The query in SQL, for the duckdb> terminal"),
		juliaHint: localize('catalogue.queryJuliaHint', "The query in Julia, through DuckDB.jl, for the Julia REPL"),
		editor: localize('catalogue.queryEditor', "Editor"),
		editorHint: localize('catalogue.queryEditorHint', "Open the code in a new file of the editor, to change it before running it"),
		runSql: queryRunTitle(),
		runJulia: codeRunTitle(),
	};
	const items = queries.queries.map(query => ({ id: query.id, label: query.label, desc: query.desc, sql: query.sql, julia: catalogueJuliaCode(queries.database, queries.file, query.sql) }));
	const tables = [...new Set(queries.queries.flatMap(query => [...query.sql.matchAll(new RegExp(`${queries.database}\\.(?<table>\\w+)`, 'g'))].map(match => match.groups?.table ?? '')))].filter(table => table);
	const html = `
	<div class="illus-section catalogueQueries" id="querySection">
		<button class="illus-toggle" data-pane="querySection"><span class="illus-chevron">${CHEVRON_SVG}</span>${htmlEsc(text.heading)}</button>
		<div class="illus-body">
			<p class="pane-intro" id="queryIntro"></p>
			<div class="queryTabs">
				<div class="model-toggle" id="queryTabs">${items.map((item, index) => `<button class="toggle-btn${index ? '' : ' active'}" data-query="${htmlEsc(item.id)}">${htmlEsc(item.label)}</button>`).join('')}</div>
				<span class="queryLanguages" role="group" aria-label="${htmlEsc(text.language)}"><button class="code-action-btn" data-query-language="sql" aria-pressed="true" title="${htmlEsc(text.sqlHint)}">SQL</button><button class="code-action-btn" data-query-language="julia" aria-pressed="false" title="${htmlEsc(text.juliaHint)}">Julia</button></span>
			</div>
			<p class="queryDesc" id="queryDesc"></p>
			<div class="code-preview-wrapper" id="queryBox">
				${codeHeadHtml('', 'id="queryRun"', text.runSql)}
				<div class="code-preview" id="code-preview"></div>
				<div class="code-btn-bar code-btn-bar-bottom code-btn-bar-split">
					<span class="code-btn-group"></span>
					<span class="code-btn-group"><button class="code-action-btn" id="queryEditor" title="${htmlEsc(text.editorHint)}">${htmlEsc(text.editor)}</button></span>
				</div>
			</div>
		</div>
	</div>`;
	const js = `
	(function() {
		const QUERIES = ${scriptLiteral(items)};
		const QUERY_TEXT = ${scriptLiteral({ ...text, tables })};
		let query = QUERIES[0];
		let language = 'sql';
		const box = document.getElementById('code-preview');
		const run = document.getElementById('queryRun');
		const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
		const code = () => language === 'sql' ? query.sql : query.julia;
		// The tables the queries read, named in the introduction
		document.getElementById('queryIntro').textContent = QUERY_TEXT.intro.replace('{0}', QUERY_TEXT.tables.join(', '));
		function show() {
			document.querySelectorAll('#queryTabs [data-query]').forEach(tab => tab.classList.toggle('active', tab.dataset.query === query.id));
			document.querySelectorAll('[data-query-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.queryLanguage === language)));
			document.getElementById('queryDesc').textContent = query.desc;
			document.querySelector('#queryBox .code-title-text').textContent = query.label;
			const runTitle = language === 'sql' ? QUERY_TEXT.runSql : QUERY_TEXT.runJulia;
			run.title = runTitle;
			run.setAttribute('aria-label', runTitle);
			run.dataset.runTitle = runTitle;
			box.dataset.language = language;
			// Plain lines at once, then the same in the theme's colours, which the page's handler sends back
			box.innerHTML = code().split('\\n').map(line => line ? '<div class="code-line">' + escape(line) + '</div>' : '<div class="code-blank"></div>').join('');
			vscode.postMessage({ command: 'colorize', code: code(), target: 'catalogueQuery', language: language });
		}
		document.getElementById('queryTabs').addEventListener('click', event => {
			const tab = event.target.closest('[data-query]');
			const picked = tab && QUERIES.find(item => item.id === tab.dataset.query);
			if (picked) { query = picked; show(); }
		});
		document.querySelectorAll('[data-query-language]').forEach(button => button.addEventListener('click', () => { language = button.dataset.queryLanguage; show(); }));
		run.addEventListener('click', () => vscode.postMessage(language === 'sql'
			? { command: 'runCode', language: 'sql', target: 'duckdbRepl', code: code() }
			: { command: 'runCatalogueQuery', target: 'juliaRepl', code: code() }));
		document.getElementById('queryEditor').addEventListener('click', () => vscode.postMessage(language === 'sql'
			? { command: 'runCode', language: 'sql', target: 'newFile', code: code() }
			: { command: 'runCatalogueQuery', target: 'newFile', code: code() }));
		show();
	})();`;
	return { html, js };
}

/** A catalogue page: its texts, columns and buttons, made with `localize` by the page. */
export interface ICataloguePage {
	readonly title: string;
	readonly introHtml: string;
	readonly omitPoweredBy?: boolean;
	/** The page's CSS, starting with `compareCss` of compareShared.ts for the buttons of `actions`. */
	readonly extraCss: string;
	readonly columns: readonly ICatalogueColumn[];
	/** The groups of the columns, whose headings make a line over those of the columns; a column in none spans both lines. */
	readonly groups?: readonly ICatalogueColumnGroup[];
	/** Further filters of Filter by, after those of the columns, which tags of the cells name in their `field`. */
	readonly filters?: readonly { readonly id: string; readonly label: string; readonly hint: string }[];
	/** The column sorted by at first; by default the title column. */
	readonly sortColumn?: string;
	/** The rows per page at first, as the user last chose them. */
	readonly rows: number;
	readonly actions?: readonly ICatalogueAction[];
	/** Whether each row has a tick box, under the heading Select, without `actions`; with them, it always has. */
	readonly ticks?: boolean;
	/**
	 * HTML above Search and Filter by, in the band that stays at the top, as the search form of a catalogue whose rows
	 * come from a server, as Zenodo Repository's; its script, `extraJs`, posts what the page's handler reads.
	 */
	readonly headHtml?: string;
	/** The page's own script, after the catalogue's, where its functions and `TEXT` are known. */
	readonly extraJs?: string;
	/** Leave out Search, for a catalogue whose `headHtml` searches its server in its place. */
	readonly omitSearch?: boolean;
	/** Where the images of the cells (`image`) may come from, as the page's Content-Security-Policy names them: `https:`, say. */
	readonly imgSrc?: string;
	/**
	 * A table before the catalogue's own, each in a pane that closes, this one under `tableHeading`; the panes take the
	 * style of `.illus-section` from `compareCss`, which `extraCss` starts with.
	 */
	readonly overview?: ICatalogueOverview;
	readonly tableHeading?: string;
	/** The heading of a row's cells on its card: "In the List of Models", say; by default "In the Table". */
	readonly cardRowHeading?: string;
	/** Query the Table, under the table: queries of the database it is a table of, in SQL and in Julia. */
	readonly queries?: ICatalogueQueries;
	readonly text: {
		/** "{0} of {1} models". */
		readonly count: string;
		readonly searchHint: string;
		readonly noMatch: string;
		readonly loading: string;
		/** "The Model Catalog could not be read: {0}". */
		readonly unreadable: string;
	};
}

/** The style of a catalogue, with that of its panes, the overview's and the table's, when it has an overview. */
const CATALOGUE_CSS = `${collapsiblePaneCss}
		.catalogueQueries { margin-top: 24px; }
		.queryTabs { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
		.queryLanguages { display: inline-flex; gap: 4px; margin-bottom: 4px; }
		.queryLanguages button[aria-pressed="true"] { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); border-color: var(--vscode-focusBorder); }
		.queryDesc { margin: 10px 0 8px; font-size: 12px; line-height: 1.5; color: var(--vscode-descriptionForeground); }
		.catalogue button.link, .pager button.link { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; text-align: inherit; }
		.catalogue button.link:hover, .pager button.link:hover { text-decoration: underline; }
		.pager { display: flex; justify-content: center; align-items: center; gap: 16px; padding: 12px 8px; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.pager button.link:disabled { color: var(--vscode-disabledForeground); cursor: default; text-decoration: none; }
		.catalogue .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
		.catalogue .controls .count { margin-left: auto; color: var(--vscode-descriptionForeground); font-size: 12px; text-align: right; }
		.catalogue input:not([type=checkbox]), .catalogue select { font-family: var(--vscode-font-family); font-size: 12px; padding: 4px 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
		.catalogue select { color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border-color: var(--vscode-dropdown-border, var(--vscode-widget-border)); }
		.catalogue input#search { width: 200px; }
		.catalogue .controls label { font-size: 12px; white-space: nowrap; }
		/* The values of the column chosen in Filter by, each a tick with the number of rows that have it */
		.catalogue .filterValues { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px 12px; margin-top: 8px; padding: 6px 8px; border: 1px solid var(--vscode-widget-border); border-radius: 3px; }
		.catalogue .filterValues[hidden] { display: none; }
		.catalogue .filterValues label { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; white-space: nowrap; cursor: pointer; }
		.catalogue .filterValues .value { overflow: hidden; text-overflow: ellipsis; }
		.catalogue .filterValues .number { color: var(--vscode-descriptionForeground); }
		.catalogue .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
		.catalogue .chips:empty { display: none; }
		.catalogue button.chip { font: inherit; font-size: 11px; cursor: pointer; padding: 1px 8px; border-radius: 10px; border: 1px solid var(--vscode-focusBorder); background: none; color: var(--vscode-foreground); }
		/* The buttons that act on the rows picked, and how many are picked */
		.catalogue .actionsBar { margin-top: 8px; flex-wrap: wrap; }
		.catalogue .actionsBar .picked { font-size: 12px; color: var(--vscode-descriptionForeground); }
		.catalogue .problems { margin: 8px 0; padding: 8px 12px; border-left: 3px solid var(--vscode-editorWarning-foreground); font-size: 12px; }
		.catalogue table { width: 100%; border-collapse: collapse; margin-top: 4px; }
		.catalogue th { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); text-align: left; padding: 6px 8px; vertical-align: bottom; }
		.catalogue td { vertical-align: top; padding: 6px 8px; border-bottom: 1px solid var(--vscode-widget-border); line-height: 1.4; font-size: 12px; }
		.catalogue tr.catalogueRow:hover td, .catalogue tr.catalogueRow.opened td { background: var(--vscode-list-hoverBackground); }
		.catalogue tr.catalogueRow.picked td { background: var(--vscode-list-inactiveSelectionBackground); }
		.catalogue td.tickCell, .catalogue th.tickCell, .catalogue td.expandCell, .catalogue th.expandCell { width: 1%; text-align: center; }
		/* The heading of a group of columns, over theirs, and a line under it as wide as they are */
		.catalogue th.groupHeading { text-align: center; padding-bottom: 2px; box-shadow: none; }
		.catalogue th.groupHeading span { display: block; padding-bottom: 2px; border-bottom: 1px solid var(--vscode-widget-border); }
		.catalogue td.titleCell { min-width: 200px; font-size: 13px; font-weight: 600; }
		.catalogue td.number, .catalogue th.number { text-align: right; }
		.catalogue .muted { color: var(--vscode-descriptionForeground); }
		.catalogue .yellow { color: #e8a33d; }
		body.vscode-light .catalogue .yellow { color: #a8650d; }
		/* Expand and Restore Size, in the first column of a row, under the tick when there is one */
		.catalogue button.expand { display: block; margin: 2px auto 0 auto; padding: 2px; line-height: 0; cursor: pointer; background: none; border: none; border-radius: 3px; color: var(--vscode-icon-foreground, var(--vscode-foreground)); }
		.catalogue button.expand:hover { background: var(--vscode-toolbar-hoverBackground); }
		.catalogue button.expand svg { width: 14px; height: 14px; }
		.catalogue button.tag { font: inherit; font-size: 11px; cursor: pointer; margin: 0 4px 2px 0; padding: 0 6px; border-radius: 3px; background: none; color: var(--vscode-descriptionForeground); border: 1px solid var(--vscode-widget-border); }
		.catalogue button.tag:hover { border-color: var(--vscode-focusBorder); color: var(--vscode-foreground); }
		.catalogue .cellText + button.tag { margin-left: 6px; }
		/* A small image of a cell, as a page of a document, which may open its page */
		.catalogue img.cellImage { display: block; margin: 0 auto; max-width: 72px; max-height: 96px; border: 1px solid var(--vscode-widget-border); background: var(--vscode-editor-background); }
		.catalogue button.imageLink { padding: 0; border: none; background: none; cursor: pointer; line-height: 0; }
		.catalogue button.imageLink:hover img.cellImage { border-color: var(--vscode-focusBorder); }
		/* The arrows under a cell's image that go from one page's image to the next, its place between them */
		.catalogue .imageTurn { display: flex; align-items: center; justify-content: center; gap: 2px; margin-top: 3px; font-size: 11px; color: var(--vscode-descriptionForeground); white-space: nowrap; }
		.catalogue .imageTurn button { font: inherit; font-size: 12px; padding: 0 4px; border: none; border-radius: 3px; background: none; cursor: pointer; color: var(--vscode-icon-foreground, var(--vscode-foreground)); }
		.catalogue .imageTurn button:hover:not(:disabled) { background: var(--vscode-toolbar-hoverBackground); }
		.catalogue .imageTurn button:disabled { opacity: 0.35; cursor: default; }
		/* The details of the row expanded, under it */
		.catalogue tr.detailsRow > td { padding: 4px 16px 16px 16px; background: var(--vscode-editor-background); }
		.catalogue .details h3 { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); margin: 14px 0 4px 0; }
		.catalogue .details .detailLine { margin-bottom: 4px; }
		/* The overview: headings of its groups of rows, the rows under a row once it is opened, and the button that opens it */
		.catalogue table.overview { margin-top: 0; }
		.catalogue .overviewLegend { font-size: 12px; color: var(--vscode-descriptionForeground); margin: 12px 0 0 0; }
		.catalogue tr.overviewHeading td { font-weight: 600; font-size: 12px; padding-top: 14px; }
		.catalogue tr.overviewHeading.sub td { color: var(--vscode-descriptionForeground); }
		.catalogue tr.overviewRow td.titleCell { font-size: 12px; }
		.catalogue tr.overviewRow.child td.titleCell { font-weight: normal; }
		.catalogue button.open { margin: 0 4px 0 -22px; padding: 0 2px; line-height: 0; vertical-align: middle; cursor: pointer; background: none; border: none; color: var(--vscode-icon-foreground, var(--vscode-foreground)); }
		.catalogue button.open svg { width: 14px; height: 14px; transition: transform 0.15s; }
		.catalogue button.open[aria-expanded="false"] svg { transform: rotate(-90deg); }
		/* The heading of a section of the rows, across the table, which closes it, with the number of its rows */
		.catalogue tr.sectionHeading td { padding: 16px 8px 6px 8px; text-align: left; }
		.catalogue button.sectionToggle { display: inline-flex; align-items: center; gap: 6px; padding: 0; border: none; background: none; cursor: pointer; font: inherit; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-foreground); }
		.catalogue button.sectionToggle svg { width: 14px; height: 14px; transition: transform 0.15s; }
		.catalogue button.sectionToggle[aria-expanded="false"] svg { transform: rotate(-90deg); }
		.catalogue button.sectionToggle .sectionCount { font-weight: normal; color: var(--vscode-descriptionForeground); }
		/* A line under a cell's text */
		.catalogue .subText { display: block; margin-top: 2px; font-size: 11px; font-weight: normal; color: var(--vscode-descriptionForeground); }
		/* The code after a row's name, which opens its card, and the labels that open the cards of rows, filled or outlined */
		.catalogue button.cardCode { font-family: var(--vscode-editor-font-family); font-size: 11px; font-weight: 600; margin-left: 6px; padding: 0; border: none; background: none; cursor: pointer; }
		.catalogue button.cardCode:hover { text-decoration: underline; }
		.catalogue .cardLabels { display: flex; flex-wrap: wrap; gap: 4px; }
		.catalogue button.cardLabel { font-family: var(--vscode-editor-font-family); font-size: 11px; line-height: 16px; padding: 0 5px; border-radius: 3px; cursor: pointer; border: 1px solid #e8a33d; background: none; color: #e8a33d; }
		.catalogue button.cardLabel.filled { background: #e8a33d; color: var(--vscode-editor-background); }
		body.vscode-light .catalogue button.cardLabel { border-color: #a8650d; color: #a8650d; }
		body.vscode-light .catalogue button.cardLabel.filled { background: #a8650d; color: #ffffff; }
		.catalogue button.cardLabel:hover { outline: 1px solid var(--vscode-focusBorder); }
		/* A row's card, over the page: its title and code, key points, sections, then the cells of its row */
		.catalogue .cardLayer { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-start; justify-content: center; padding: 6vh 16px; background: rgba(0, 0, 0, 0.45); }
		.catalogue .cardLayer[hidden] { display: none; }
		.catalogue .cardBox { width: min(760px, 100%); max-height: 88vh; overflow: auto; box-sizing: border-box; padding: 18px 22px; border-radius: 6px; border: 1px solid var(--vscode-widget-border); background: var(--vscode-editor-background); box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35); font-size: 13px; line-height: 1.5; }
		.catalogue .cardHead { display: flex; align-items: baseline; gap: 10px; }
		.catalogue .cardHead h2 { margin: 0; font-size: 18px; font-weight: 600; color: var(--vscode-foreground); }
		.catalogue .cardHead .cardCode { font-family: var(--vscode-editor-font-family); font-size: 13px; font-weight: 600; }
		.catalogue button.cardClose { margin-left: auto; padding: 0 6px; font-size: 18px; line-height: 1; border: none; border-radius: 3px; background: none; cursor: pointer; color: var(--vscode-icon-foreground, var(--vscode-foreground)); }
		.catalogue button.cardClose:hover { background: var(--vscode-toolbar-hoverBackground); }
		.catalogue .cardBox h3 { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); margin: 16px 0 4px 0; }
		.catalogue .cardBox ul { margin: 4px 0; padding-left: 20px; }
		.catalogue .cardBox p { margin: 4px 0; }
		.catalogue .cardBox .detailLine { margin-bottom: 4px; font-size: 12px; }
		.catalogue .cardFields { display: grid; grid-template-columns: max-content 1fr; gap: 3px 14px; margin: 4px 0; font-size: 12px; }
		.catalogue .cardFields dt { color: var(--vscode-descriptionForeground); }
		.catalogue .cardFields dd { margin: 0; }
		/* The table's pane: its body is not .illus-body, whose overflow would keep its headings from staying at the top */
		.illus-section.collapsed .catalogueBody { display: none; }
`;

/**
 * The script of Open as Notebook on a catalogue: its introduction, the whole table, each row with its cells (their
 * values, and what they sort by), the words its search reads, its section and its values in each field of Filter by,
 * then how the page shows it now: its search, the values chosen in Filter by, and its sort.
 */
const CATALOGUE_NOTEBOOK_JS = `
	const notebookLink = document.getElementById('open-as-notebook');
	if (notebookLink) {
		notebookLink.addEventListener('click', () => {
			if (!catalogue) { return; }
			const intro = document.querySelector('p.subtitle');
			vscode.postMessage({
				command: 'openCatalogueAsNotebook',
				intro: intro ? intro.textContent.trim() : '',
				columns: COLUMNS.map(column => ({ id: column.id, label: column.label, hint: column.hint || '', kind: column.kind || '' })),
				filters: FILTERS.map(filter => ({ id: filter.id, label: filter.label })),
				sections: sections.map(section => ({ id: section.id, label: section.label })),
				rows: catalogue.map(row => ({
					section: row.section || '',
					search: (row.search || titleOf(row)).toLowerCase(),
					cells: Object.fromEntries(COLUMNS.map(column => {
						const cell = row.cells[column.id];
						return [column.id, cell ? { text: cell.text || '', number: typeof cell.number === 'number' ? cell.number : null, tags: (cell.tags || []).map(tag => tag.value), url: cell.url || '', sort: cell.sort === undefined ? null : cell.sort, muted: !!cell.muted } : null];
					})),
					values: Object.fromEntries(FILTERS.map(filter => [filter.id, valuesOf(row, filter.id)])),
				})),
				search: search,
				chosen: filters,
				sortField: sortField,
				sortDescending: sortDescending,
			});
		});
	}
`;

/** The script of a catalogue, after `TABLE` and `TEXT`, which hold its columns and texts. */
const CATALOGUE_JS = `
	// Expand and Restore Size: corners pointing out, and in
	const EXPAND_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>';
	const RESTORE_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/></svg>';
	const COLUMNS = TABLE.columns;
	const GROUPS = TABLE.groups;
	const FILTERS = [...COLUMNS.filter(column => column.filter), ...TABLE.filters];
	const TITLE = (COLUMNS.find(column => column.kind === 'title') || COLUMNS[0]).id;
	const ACTIONS = TABLE.actions;
	const TICKS = TABLE.ticks;

	let catalogue;
	let filters = {};
	let filterField = '';
	let search = '';
	let sortField = TABLE.sortColumn || TITLE;
	let sortDescending = false;
	let page = 0;
	let rows = TABLE.rows;
	let opened = '';
	let stuck = false;
	let picked = new Set();
	let shownRows = [];
	// The sections of the rows, as the state gives them, and those closed
	let sections = [];
	const closedSections = new Set();
	// For each cell of several images, by its row and column: its images, and the place of the one shown
	const cellImages = new Map();
	const shownImages = new Map();
	const filterSelect = document.getElementById('filterField');

	function element(tag, className, content) {
		const node = document.createElement(tag);
		if (className) { node.className = className; }
		if (content !== undefined) { node.textContent = String(content); }
		return node;
	}
	function format(template, ...values) {
		return values.reduce((result, value, index) => result.split('{' + index + '}').join(String(value)), template);
	}
	function filterOf(name) {
		return FILTERS.find(candidate => candidate.id === name);
	}
	function titleOf(row) {
		return (row.cells[TITLE] && row.cells[TITLE].text) || '';
	}
	// The values of a row that Filter by and the tags of its cells know it by; those of greyed cells come last
	const mutedValues = new Set();
	function valuesOf(row, field) {
		const own = row.values && row.values[field];
		const values = own ? [...own] : [];
		for (const column of COLUMNS) {
			const cell = row.cells[column.id];
			if (!cell) { continue; }
			const tags = cell.tags || [];
			for (const tag of tags) {
				if ((tag.field || column.id) === field) { values.push(tag.value); }
			}
			if (column.id === field && column.filter && cell.text && !tags.length && !own) {
				values.push(cell.text);
				if (cell.muted) { mutedValues.add(cell.text); }
			}
		}
		return values;
	}
	function valuesOfColumn(field) {
		const values = [...new Set(catalogue.flatMap(row => valuesOf(row, field)))].sort((a, b) => a.localeCompare(b));
		return [...values.filter(value => !mutedValues.has(value)), ...values.filter(value => mutedValues.has(value))];
	}
	function matches(row) {
		const words = (row.search || titleOf(row)).toLowerCase();
		if (search && !search.split(' ').filter(word => word).every(word => words.includes(word))) {
			return false;
		}
		return Object.entries(filters).every(([field, chosen]) => !chosen.length || valuesOf(row, field).some(value => chosen.includes(value)));
	}
	function sortValue(row, name) {
		const cell = row.cells[name];
		if (!cell) { return undefined; }
		if (cell.sort !== undefined) { return typeof cell.sort === 'string' ? cell.sort.toLowerCase() : cell.sort; }
		if (cell.muted) { return undefined; }
		if (typeof cell.number === 'number') { return cell.number; }
		const text = [cell.text, ...(cell.tags || []).map(tag => tag.value)].filter(part => part).join(' ').toLowerCase();
		return text || undefined;
	}
	// The rows without the value come last, in either order
	function compare(a, b) {
		const x = sortValue(a, sortField);
		const y = sortValue(b, sortField);
		if (x === undefined || y === undefined) {
			return x === y ? titleOf(a).localeCompare(titleOf(b)) : x === undefined ? 1 : -1;
		}
		const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
		return (sortDescending ? -order : order) || titleOf(a).localeCompare(titleOf(b));
	}

	// The place of a row's section, those in none after them all
	function sectionIndex(row) {
		const index = sections.findIndex(section => section.id === row.section);
		return index < 0 ? sections.length : index;
	}
	// The rows shown, in order, each section's heading before its rows, with their number; the rows of a closed section
	// left out, its heading kept
	function entriesOf(rows) {
		if (!sections.length) {
			return rows.map(row => ({ row }));
		}
		const entries = [];
		let current;
		for (const row of rows) {
			const section = sections.find(candidate => candidate.id === row.section);
			if (section && section !== current) {
				entries.push({ section, count: rows.filter(other => other.section === section.id).length });
			}
			current = section;
			if (!section || !closedSections.has(section.id)) {
				entries.push({ row });
			}
		}
		return entries;
	}
	function sectionElement(entry, span) {
		const tr = element('tr', 'sectionHeading');
		const td = tr.appendChild(element('td'));
		td.colSpan = span;
		const closed = closedSections.has(entry.section.id);
		const toggle = td.appendChild(element('button', 'sectionToggle'));
		toggle.dataset.section = entry.section.id;
		toggle.title = entry.section.hint;
		toggle.setAttribute('aria-expanded', String(!closed));
		toggle.innerHTML = CHEVRON;
		toggle.appendChild(element('span', '', entry.section.label));
		toggle.appendChild(element('span', 'sectionCount', entry.count));
		return tr;
	}

	function tag(field, value, yellow) {
		const button = element('button', 'tag' + (yellow ? ' yellow' : ''), value);
		button.dataset.field = field;
		button.dataset.value = value;
		button.title = TEXT.addFilter;
		return button;
	}
	function link(url, label) {
		const button = element('button', 'link', label);
		button.dataset.url = url;
		button.title = url;
		return button;
	}
	function hasDetails() {
		return catalogue.some(row => row.details && row.details.length);
	}
	function tickBox(id, checked, label) {
		const tick = element('input');
		tick.type = 'checkbox';
		tick.checked = checked;
		tick.setAttribute('aria-label', label);
		if (id) { tick.dataset.pick = id; }
		return tick;
	}

	// The headings: with groups, a line of the groups' headings over those of the columns, where the headings of Select
	// (or of Expand alone, without ticks) and of the columns in no group span both lines
	function drawHead() {
		const head = document.getElementById('head');
		head.textContent = '';
		const grouped = COLUMNS.some(column => column.group && GROUPS.some(group => group.id === column.group));
		const top = head.appendChild(element('tr'));
		const bottom = grouped ? head.appendChild(element('tr')) : top;
		const spanning = node => {
			if (grouped) { node.rowSpan = 2; }
			return node;
		};
		// Select, the name of the column of the ticks and of Expand under them; without ticks, a column of Expand alone
		if (TICKS) {
			top.appendChild(spanning(element('th', 'tickCell', TEXT.select)));
		} else if (hasDetails()) {
			top.appendChild(spanning(element('th', 'expandCell')));
		}
		COLUMNS.forEach((declared, index) => {
			const group = declared.group && GROUPS.find(candidate => candidate.id === declared.group);
			const heading = element('th', 'sortable' + (declared.kind === 'number' ? ' number' : ''));
			heading.dataset.sort = declared.id;
			heading.title = declared.hint + '. ' + TEXT.sortHint;
			setSortArrow(heading, declared.label, declared.id === sortField, sortDescending);
			if (!group) {
				top.appendChild(spanning(heading));
				return;
			}
			if (index === 0 || COLUMNS[index - 1].group !== declared.group) {
				let span = 1;
				while (index + span < COLUMNS.length && COLUMNS[index + span].group === declared.group) { span++; }
				const groupHeading = top.appendChild(element('th', 'groupHeading'));
				groupHeading.colSpan = span;
				groupHeading.title = group.hint;
				groupHeading.appendChild(element('span', '', group.label));
			}
			bottom.appendChild(heading);
		});
	}
	function expandButton(row) {
		const expand = element('button', 'expand');
		if (!row.details || !row.details.length) { expand.hidden = true; }
		expand.dataset.expand = row.id;
		expand.innerHTML = row.id === opened ? RESTORE_ICON : EXPAND_ICON;
		expand.title = row.id === opened ? TEXT.restore : TEXT.expand;
		expand.setAttribute('aria-label', expand.title);
		expand.setAttribute('aria-expanded', String(row.id === opened));
		return expand;
	}
	// The arrows under a cell's image, with the place of the one shown between them
	function imageTurn(key, count, index) {
		const bar = element('div', 'imageTurn');
		const back = bar.appendChild(element('button', '', '\u2190'));
		back.dataset.imageStep = '-1';
		back.dataset.imageKey = key;
		back.title = TEXT.previousImage;
		back.disabled = index === 0;
		bar.appendChild(element('span', 'imageCount', format(TEXT.imageOf, index + 1, count)));
		const forward = bar.appendChild(element('button', '', '\u2192'));
		forward.dataset.imageStep = '1';
		forward.dataset.imageKey = key;
		forward.title = TEXT.nextImage;
		forward.disabled = index === count - 1;
		return bar;
	}
	function cellElement(column, cell, rowId) {
		const td = element('td', column.kind === 'title' ? 'titleCell' : column.kind === 'number' ? 'number' : '');
		if (!cell) { return td; }
		if (cell.hint) { td.title = cell.hint; }
		if (typeof cell.number === 'number') {
			td.textContent = String(cell.number);
			return td;
		}
		if (cell.image) {
			const image = element('img', 'cellImage');
			image.loading = 'lazy';
			image.alt = cell.text || '';
			const images = cell.images && cell.images.length > 1 && rowId ? cell.images : null;
			const key = rowId + '|' + column.id;
			if (images) {
				cellImages.set(key, images);
				if (!shownImages.has(key)) { shownImages.set(key, Math.max(0, images.indexOf(cell.image))); }
			}
			image.src = images ? images[shownImages.get(key)] : cell.image;
			if (cell.action && rowId) {
				const button = td.appendChild(element('button', 'link imageLink'));
				button.dataset.cellAction = cell.action;
				button.dataset.row = rowId;
				if (images) { button.dataset.imageKey = key; }
				button.appendChild(image);
			} else if (cell.url) {
				const linked = td.appendChild(link(cell.url, ''));
				linked.classList.add('imageLink');
				linked.appendChild(image);
			} else {
				td.appendChild(image);
			}
			if (images) { td.appendChild(imageTurn(key, images.length, shownImages.get(key))); }
			return td;
		}
		if (cell.text && cell.action && rowId) {
			const button = td.appendChild(element('button', 'link cellText', cell.text));
			button.dataset.cellAction = cell.action;
			button.dataset.row = rowId;
		} else if (cell.text && cell.url) {
			const linked = td.appendChild(link(cell.url, cell.text));
			linked.classList.add('cellText');
		} else if (cell.text) {
			td.appendChild(element('span', 'cellText' + (cell.muted ? ' muted' : cell.yellow ? ' yellow' : ''), cell.text));
		}
		// The code of the row, after its name, which opens its card
		if (cell.code && rowId) {
			const code = td.appendChild(element('button', 'cardCode yellow', cell.code));
			code.dataset.card = rowId;
			code.title = TEXT.openCard;
		}
		if (cell.subText) {
			td.appendChild(element('span', 'subText', cell.subText));
		}
		for (const value of cell.tags || []) {
			td.appendChild(tag(value.field || column.id, value.value, value.yellow));
		}
		// Labels that each open the card of a row of the table
		if (cell.labels && cell.labels.length) {
			const labels = td.appendChild(element('span', 'cardLabels'));
			for (const label of cell.labels) {
				const button = labels.appendChild(element('button', 'cardLabel' + (label.filled ? ' filled' : ''), label.text));
				button.dataset.card = label.row;
				button.title = label.hint || TEXT.openCard;
			}
		}
		return td;
	}
	function rowElement(row, withDetails) {
		const tr = element('tr', 'catalogueRow' + (row.id === opened ? ' opened' : '') + (picked.has(row.id) ? ' picked' : ''));
		// The tick, and Expand under it; without ticks, Expand alone
		if (TICKS || withDetails) {
			const first = tr.appendChild(element('td', TICKS ? 'tickCell' : 'expandCell'));
			if (TICKS) {
				first.appendChild(tickBox(row.id, picked.has(row.id), titleOf(row)));
			}
			if (withDetails) {
				first.appendChild(expandButton(row));
			}
		}
		for (const column of COLUMNS) {
			tr.appendChild(cellElement(column, row.cells[column.id], row.id));
		}
		return tr;
	}
	// The row's details, under it: each part under its heading, a line its label, its text and its link
	function detailsRow(row, span) {
		const tr = element('tr', 'detailsRow');
		const cell = tr.appendChild(element('td'));
		cell.colSpan = span;
		const details = cell.appendChild(element('div', 'details'));
		for (const section of row.details || []) {
			details.appendChild(element('h3', '', section.heading));
			detailLines(details, section.lines);
		}
		return tr;
	}
	// Lines of details, each its label, its text and its link
	function detailLines(container, lines) {
		for (const line of lines) {
			const node = container.appendChild(element('div', 'detailLine'));
			if (line.label) { node.appendChild(element('span', 'muted', line.label + ': ')); }
			node.append(line.text);
			if (line.url) {
				node.append(' ');
				node.appendChild(link(line.url, line.urlText || line.url));
			}
		}
	}

	// A row's card, over the page: its title and code, its lines, key points and sections, then the cells of its row,
	// each with its column's label, and its details; Escape, the close button or a click beside it closes it
	const cardLayer = document.getElementById('cardLayer');
	let cardOpener = null;
	function cardCellText(cell) {
		if (!cell) { return ''; }
		if (typeof cell.number === 'number') { return String(cell.number); }
		return [cell.text, ...(cell.tags || []).map(value => value.value)].filter(part => part).join(', ');
	}
	function openCard(id, opener) {
		const row = (catalogue || []).find(item => item.id === id);
		if (!row || !row.card) {
			return;
		}
		cardOpener = opener || null;
		const box = document.getElementById('cardBox');
		box.textContent = '';
		const title = row.cells[TITLE] || {};
		const head = box.appendChild(element('div', 'cardHead'));
		head.appendChild(element('h2', '', title.text || '')).id = 'cardTitle';
		if (title.code) { head.appendChild(element('span', 'cardCode yellow', title.code)); }
		const close = head.appendChild(element('button', 'cardClose', TEXT.times));
		close.dataset.closeCard = 'true';
		close.title = TEXT.closeCard;
		close.setAttribute('aria-label', TEXT.closeCard);
		if (title.subText) { box.appendChild(element('div', 'subText', title.subText)); }
		detailLines(box, row.card.lines || []);
		if (row.card.keyPoints && row.card.keyPoints.length) {
			box.appendChild(element('h3', '', TEXT.keyPoints));
			const list = box.appendChild(element('ul'));
			for (const point of row.card.keyPoints) { list.appendChild(element('li', '', point)); }
		}
		for (const section of row.card.sections || []) {
			box.appendChild(element('h3', '', section.heading));
			if (section.text) { box.appendChild(element('p', '', section.text)); }
			if (section.rows && section.rows.length) {
				const list = box.appendChild(element('dl', 'cardFields'));
				for (const line of section.rows) {
					list.appendChild(element('dt', '', line.label));
					list.appendChild(element('dd', '', line.text));
				}
			}
		}
		const fields = COLUMNS.filter(column => column.id !== TITLE && cardCellText(row.cells[column.id]));
		if (fields.length) {
			box.appendChild(element('h3', '', TABLE.cardRowHeading));
			const list = box.appendChild(element('dl', 'cardFields'));
			for (const column of fields) {
				const cell = row.cells[column.id];
				list.appendChild(element('dt', '', column.label)).title = column.hint;
				const value = list.appendChild(element('dd', cell.muted ? 'muted' : cell.yellow ? 'yellow' : '', cardCellText(cell)));
				if (cell.hint) { value.title = cell.hint; }
			}
		}
		for (const section of row.details || []) {
			box.appendChild(element('h3', '', section.heading));
			detailLines(box, section.lines);
		}
		cardLayer.hidden = false;
		box.scrollTop = 0;
		close.focus();
	}
	function closeCard() {
		cardLayer.hidden = true;
		if (cardOpener && document.body.contains(cardOpener)) { cardOpener.focus(); }
		cardOpener = null;
	}
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape' && !cardLayer.hidden) {
			closeCard();
		}
	});

	// The overview: its headings of groups across the table, its rows, and the rows under a row once it is opened; a
	// row with rows under it has a chevron before its name
	const OVERVIEW = TABLE.overview;
	const CHEVRON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.976 10.072l-4.054-4.014-.92.92 4.49 4.45.978.01 4.525-4.46-.918-.92-4.101 4.014z"/></svg>';
	let overview = [];
	const openedRows = new Set();
	// The rows seen already, so that a row opened at first is not opened again when the rows come again
	const seenRows = new Set();
	function overviewCell(column, cell) {
		if (!cell || !cell.filter) {
			return cellElement(column, cell);
		}
		const td = element('td', column.kind === 'number' ? 'number' : '');
		const button = td.appendChild(element('button', 'link', cell.text !== undefined ? cell.text : cell.number));
		button.dataset.showField = cell.filter.field;
		button.dataset.showValue = cell.filter.value;
		button.title = cell.hint || OVERVIEW.filterHint;
		return td;
	}
	// The chevron that opens or closes the rows under a row, at the start of its first cell
	function openButton(id) {
		const opened = openedRows.has(id);
		const open = element('button', 'open');
		open.innerHTML = CHEVRON;
		open.dataset.open = id;
		open.title = opened ? OVERVIEW.closeHint : OVERVIEW.openHint;
		open.setAttribute('aria-label', open.title);
		open.setAttribute('aria-expanded', String(opened));
		return open;
	}
	function drawOverview() {
		const body = document.getElementById('overviewRows');
		if (!OVERVIEW || !body) {
			return;
		}
		const head = document.getElementById('overviewHead');
		head.textContent = '';
		const top = head.appendChild(element('tr'));
		for (const column of OVERVIEW.columns) {
			top.appendChild(element('th', column.kind === 'number' ? 'number' : '', column.label)).title = column.hint;
		}
		const byId = new Map(overview.map(row => [row.id, row]));
		const parents = new Set(overview.filter(row => row.parent).map(row => row.parent));
		for (const row of overview) {
			if (!seenRows.has(row.id)) {
				seenRows.add(row.id);
				if (row.open) { openedRows.add(row.id); }
			}
		}
		// A row is shown when every row above it is opened, indented a step for each
		function ancestors(row) {
			const above = [];
			for (let parent = row.parent; parent && byId.has(parent); parent = byId.get(parent).parent) { above.push(parent); }
			return above;
		}
		body.textContent = '';
		for (const row of overview) {
			const above = ancestors(row);
			if (!above.every(id => openedRows.has(id))) {
				continue;
			}
			const indent = (parents.has(row.id) || row.heading === undefined ? 28 : 8) + 20 * above.length + 'px';
			if (row.heading !== undefined) {
				const heading = body.appendChild(element('tr', 'overviewHeading' + (above.length ? ' sub' : ''))).appendChild(element('td', '', row.heading));
				heading.colSpan = OVERVIEW.columns.length;
				heading.style.paddingLeft = indent;
				if (row.hint) { heading.title = row.hint; }
				if (parents.has(row.id)) { heading.insertBefore(openButton(row.id), heading.firstChild); }
				continue;
			}
			// Bold unless it is under a row of cells, as a script family under its script
			const underRow = !!row.parent && byId.has(row.parent) && byId.get(row.parent).heading === undefined;
			const tr = body.appendChild(element('tr', 'overviewRow' + (underRow ? ' child' : '')));
			OVERVIEW.columns.forEach((column, index) => {
				const td = tr.appendChild(overviewCell(column, row.cells && row.cells[column.id]));
				if (index === 0) {
					td.style.paddingLeft = indent;
					if (parents.has(row.id)) { td.insertBefore(openButton(row.id), td.firstChild); }
				}
			});
		}
	}

	// Filter by: None, a separator, then each filter, made when the rows come
	function buildFilters() {
		filterSelect.textContent = '';
		filterSelect.appendChild(element('option', '', TEXT.none)).value = '';
		filterSelect.appendChild(element('hr'));
		for (const declared of FILTERS) {
			const option = filterSelect.appendChild(element('option', '', declared.label));
			option.value = declared.id;
			option.title = declared.hint;
		}
		filterSelect.value = filterField;
	}
	// The filters with the number of their values ticked, and the values of the one chosen, each with the number of
	// rows that have it; then a chip for each value ticked, of any filter
	function drawFilters() {
		for (const option of filterSelect.options) {
			if (option.value) {
				const chosen = filters[option.value] || [];
				option.textContent = filterOf(option.value).label + (chosen.length ? ' (' + chosen.length + ')' : '');
			}
		}
		const values = document.getElementById('filterValues');
		values.textContent = '';
		values.hidden = !filterField;
		if (filterField) {
			const chosen = filters[filterField] || [];
			for (const value of valuesOfColumn(filterField)) {
				const count = catalogue.filter(row => valuesOf(row, filterField).includes(value)).length;
				const option = values.appendChild(element('label'));
				const tick = option.appendChild(element('input'));
				tick.type = 'checkbox';
				tick.dataset.field = filterField;
				tick.dataset.value = value;
				tick.checked = chosen.includes(value);
				// Every value in a cell of the same width: one too long for it is cut, whole in its pointer
				option.appendChild(element('span', 'value', value));
				option.title = value;
				option.appendChild(element('span', 'number', count));
			}
		}
		const chips = document.getElementById('chips');
		chips.textContent = '';
		for (const [field, chosen] of Object.entries(filters)) {
			for (const value of chosen) {
				const chip = chips.appendChild(element('button', 'chip', filterOf(field).label + ': ' + value + ' ' + TEXT.times));
				chip.dataset.field = field;
				chip.dataset.value = value;
				chip.title = TEXT.removeFilter;
			}
		}
		document.getElementById('clearFilters').hidden = !Object.keys(filters).length;
	}
	function setFilter(field, value, on) {
		const chosen = (filters[field] || []).filter(other => other !== value);
		if (on) {
			chosen.push(value);
		}
		if (chosen.length) {
			filters[field] = chosen;
		} else {
			delete filters[field];
		}
		page = 0;
		render();
	}

	function fillPager(shown, pages) {
		const pager = document.getElementById('pager');
		pager.textContent = '';
		pager.hidden = shown <= TABLE.fewestRows;
		if (pages > 1) {
			const turn = (label, to) => {
				const button = element('button', 'link', label);
				button.disabled = to < 0 || to >= pages;
				button.addEventListener('click', () => { page = to; render(); });
				return button;
			};
			pager.append(turn(TEXT.previous, page - 1), element('span', '', format(TEXT.page, page + 1, pages)), turn(TEXT.next, page + 1));
		}
		pager.append(rowsChoice(rows, chosen => {
			page = firstPageAfter(page, rows, chosen);
			rows = chosen;
			vscode.postMessage({ command: 'rows', rows });
			render();
		}));
	}
	// How many rows are picked, beside the buttons that act on them
	function drawPicked(note) {
		const status = document.getElementById('picked');
		if (status) { status.textContent = note || (picked.size ? format(TEXT.picked, picked.size) : TEXT.pickFirst); }
	}

	function render() {
		if (!catalogue) {
			return;
		}
		drawFilters();
		shownRows = catalogue.filter(matches).sort((a, b) => sectionIndex(a) - sectionIndex(b) || compare(a, b));
		drawHead();
		const withDetails = hasDetails();
		const span = COLUMNS.length + (withDetails || TICKS ? 1 : 0);
		const entries = entriesOf(shownRows);
		const size = rowsPerPage(rows, entries.length);
		const pages = Math.max(1, Math.ceil(entries.length / size));
		page = Math.min(page, pages - 1);
		const body = document.getElementById('rows');
		body.textContent = '';
		const onPage = entries.slice(page * size, (page + 1) * size);
		// A page that starts within a section starts with its heading again
		const first = onPage[0];
		if (first && first.row) {
			const heading = entries.slice(0, page * size).reverse().find(entry => entry.section);
			if (heading && heading.section.id === first.row.section) { onPage.unshift(heading); }
		}
		for (const entry of onPage) {
			if (entry.section) {
				body.appendChild(sectionElement(entry, span));
				continue;
			}
			body.appendChild(rowElement(entry.row, withDetails));
			if (entry.row.id === opened) {
				body.appendChild(detailsRow(entry.row, span));
			}
		}
		fillPager(shownRows.length, pages);
		document.getElementById('count').textContent = format(TABLE.count, shownRows.length, catalogue.length) + (TABLE.summary ? ' ' + TEXT.dot + ' ' + TABLE.summary : '');
		document.getElementById('table').hidden = !shownRows.length;
		const note = document.getElementById('note');
		note.hidden = !!shownRows.length;
		note.textContent = TABLE.noMatch;
		drawPicked();
	}

	filterSelect.addEventListener('change', () => {
		filterField = filterSelect.value;
		render();
	});
	document.getElementById('search')?.addEventListener('input', event => {
		search = event.target.value.trim().toLowerCase();
		page = 0;
		render();
	});
	document.getElementById('filterValues').addEventListener('change', event => {
		const box = event.target;
		if (box.dataset && box.dataset.field) {
			setFilter(box.dataset.field, box.dataset.value, box.checked);
		}
	});
	// A row's tick picks it
	document.getElementById('table').addEventListener('change', event => {
		const box = event.target;
		if (box.dataset && box.dataset.pick) {
			if (box.checked) { picked.add(box.dataset.pick); } else { picked.delete(box.dataset.pick); }
			render();
		}
	});
	document.getElementById('head').addEventListener('click', event => {
		const heading = event.target.closest('th.sortable');
		if (!heading) {
			return;
		}
		if (heading.dataset.sort === sortField) {
			sortDescending = !sortDescending;
		} else {
			sortField = heading.dataset.sort;
			sortDescending = false;
		}
		render();
	});
	document.addEventListener('click', event => {
		const target = event.target;
		// A row's code or a label that names it opens its card; its close button, or a click beside it, closes it
		const cardButton = target.closest('button[data-card]');
		if (cardButton) {
			openCard(cardButton.dataset.card, cardButton);
			return;
		}
		if (target === cardLayer || target.closest('button[data-close-card]')) {
			closeCard();
			return;
		}
		// A pane's heading closes it, or opens it again
		const pane = target.closest('button[data-pane]');
		if (pane) {
			document.getElementById(pane.dataset.pane).classList.toggle('collapsed');
			return;
		}
		// A row of the overview opened, to show the rows under it, or closed
		const open = target.closest('button[data-open]');
		if (open) {
			if (openedRows.has(open.dataset.open)) { openedRows.delete(open.dataset.open); } else { openedRows.add(open.dataset.open); }
			drawOverview();
			return;
		}
		// A cell of the overview: the rows of the table with its value, that filter alone, the table's pane opened
		const show = target.closest('button[data-show-field]');
		if (show) {
			filters = { [show.dataset.showField]: [show.dataset.showValue] };
			filterField = show.dataset.showField;
			filterSelect.value = filterField;
			page = 0;
			render();
			const section = document.getElementById('tableSection');
			section.classList.remove('collapsed');
			section.scrollIntoView({ block: 'start' });
			return;
		}
		// A section's heading closes its rows, or opens them again
		const sectionToggle = target.closest('button[data-section]');
		if (sectionToggle) {
			const id = sectionToggle.dataset.section;
			if (closedSections.has(id)) { closedSections.delete(id); } else { closedSections.add(id); }
			render();
			return;
		}
		const expand = target.closest('button[data-expand]');
		if (expand) {
			opened = opened === expand.dataset.expand ? '' : expand.dataset.expand;
			render();
			return;
		}
		// An arrow under a cell's image: the image of the page before or after it, in place
		const step = target.closest('button[data-image-step]');
		if (step) {
			const key = step.dataset.imageKey;
			const images = cellImages.get(key);
			const index = Math.min(images.length - 1, Math.max(0, shownImages.get(key) + Number(step.dataset.imageStep)));
			shownImages.set(key, index);
			const cell = step.closest('td');
			cell.querySelector('img.cellImage').src = images[index];
			cell.querySelector('.imageCount').textContent = format(TEXT.imageOf, index + 1, images.length);
			const turns = cell.querySelectorAll('button[data-image-step]');
			turns[0].disabled = index === 0;
			turns[1].disabled = index === images.length - 1;
			return;
		}
		// A cell whose click the page acts on, for its row alone, with the place of the image it shows
		const cellAction = target.closest('button[data-cell-action]');
		if (cellAction) {
			const imageKey = cellAction.dataset.imageKey;
			vscode.postMessage({ command: 'action', action: cellAction.dataset.cellAction, ids: [cellAction.dataset.row], ...(imageKey ? { index: shownImages.get(imageKey) } : {}) });
			return;
		}
		const action = target.closest('button[data-action]');
		if (action) {
			// Nothing picked: the button says why it did nothing, rather than being disabled
			if (!picked.size) {
				drawPicked(TEXT.pickFirst);
				return;
			}
			vscode.postMessage({ command: 'action', action: action.dataset.action, ids: [...picked] });
			return;
		}
		const tagButton = target.closest('button.tag');
		const chip = target.closest('button.chip');
		const linkButton = target.closest('button[data-url]');
		if (tagButton) {
			setFilter(tagButton.dataset.field, tagButton.dataset.value, true);
		} else if (chip) {
			setFilter(chip.dataset.field, chip.dataset.value, false);
		} else if (linkButton) {
			vscode.postMessage({ command: 'link', url: linkButton.dataset.url });
		} else if (target.id === 'clearFilters') {
			filters = {};
			page = 0;
			render();
		}
	});
	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command !== 'state') {
			return;
		}
		const problems = document.getElementById('problems');
		problems.hidden = !message.error;
		if (message.error) {
			problems.textContent = format(TABLE.unreadable, message.error);
			document.getElementById('count').textContent = '';
			return;
		}
		catalogue = message.rows || [];
		sections = message.sections || [];
		overview = message.overview || [];
		drawOverview();
		const legend = document.getElementById('overviewLegend');
		if (legend) {
			legend.textContent = message.overviewLegend || '';
			legend.hidden = !message.overviewLegend;
		}
		TABLE.summary = message.summary || '';
		document.getElementById('count').title = message.countHint || '';
		// Rows no longer there are no longer picked
		const ids = new Set(catalogue.map(row => row.id));
		picked = new Set([...picked].filter(id => ids.has(id)));
		mutedValues.clear();
		buildFilters();
		render();
		if (!stuck) {
			stuck = true;
			stickBand(document.getElementById('band'), document.getElementById('table'));
		}
	});
	vscode.postMessage({ command: 'ready' });
`;

/** The chevron of a pane's heading, pointing down while the pane is open. */
const CHEVRON_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M7.976 10.072l-4.054-4.014-.92.92 4.49 4.45.978.01 4.525-4.46-.918-.92-4.101 4.014z"/></svg>';

/** The HTML of a catalogue page, drawn by the scaffold from `page`; its rows come from the handler's `state` message. */
export function buildCatalogueHtml(page: ICataloguePage): string {
	const text = {
		search: localize('catalogue.search', "Search:"),
		filterBy: localize('catalogue.filterBy', "Filter by:"),
		none: localize('catalogue.none', "None"),
		clearFilters: localize('catalogue.clearFilters', "Clear Filters"),
		addFilter: localize('catalogue.addFilter', "Show only the rows with this value"),
		removeFilter: localize('catalogue.removeFilter', "Remove this filter"),
		expand: localize('catalogue.expand', "Expand"),
		restore: localize('catalogue.restore', "Restore Size"),
		previous: localize('catalogue.previous', "Previous"),
		next: localize('catalogue.next', "Next"),
		page: localize('catalogue.page', "Page {0} of {1}"),
		previousImage: localize('catalogue.previousImage', "Previous Page"),
		nextImage: localize('catalogue.nextImage', "Next Page"),
		imageOf: localize('catalogue.imageOf', "{0} of {1}"),
		select: localize('catalogue.select', "Select"),
		picked: localize('catalogue.picked', "{0} picked"),
		pickFirst: localize('catalogue.pickFirst', "Tick the rows to act on first."),
		openCard: localize('catalogue.openCard', "Open Its Card"),
		closeCard: localize('catalogue.closeCard', "Close"),
		keyPoints: localize('catalogue.keyPoints', "Key Points"),
		sortHint: sortHint(),
		times: '×',
		dot: '·',
	};
	const table = {
		columns: page.columns,
		groups: page.groups ?? [],
		filters: page.filters ?? [],
		actions: page.actions ?? [],
		ticks: !!page.actions?.length || !!page.ticks,
		sortColumn: page.sortColumn ?? '',
		rows: page.rows,
		fewestRows: FEWEST_ROWS,
		count: page.text.count,
		noMatch: page.text.noMatch,
		unreadable: page.text.unreadable,
		summary: '',
		overview: page.overview ?? null,
		cardRowHeading: page.cardRowHeading ?? localize('catalogue.cardRowHeading', "In the Table"),
	};
	const queryParts = catalogueQueriesParts(page.queries);
	const actionsHtml = page.actions?.length
		? `\n\t\t<div class="row bar actionsBar">${page.actions.map((action, index) => `<button class="action${index === 0 ? ' current' : ''}" data-action="${htmlEsc(action.id)}" title="${htmlEsc(action.hint)}">${htmlEsc(action.label)}</button>`).join('')}<span class="picked" id="picked"></span></div>`
		: '';
	return buildWebviewHtml({
		title: page.title,
		omitPoweredBy: page.omitPoweredBy,
		omitNextSteps: true,
		imgSrc: page.imgSrc,
		introHtml: page.introHtml,
		panelLinkHtml: openAsNotebookHtml('catalogue'),
		extraCss: `${page.extraCss}
${rowsChoiceCss}
${stickyHeadCss}
${sortHeadingsCss}
${CATALOGUE_CSS}`,
		bodyHtml: `
<div class="catalogue">${page.overview ? `
	<div class="illus-section" id="overviewSection">
		<button class="illus-toggle" data-pane="overviewSection"><span class="illus-chevron">${CHEVRON_SVG}</span>${htmlEsc(page.overview.heading)}</button>
		<div class="illus-body">
			<table class="overview">
				<thead id="overviewHead"></thead>
				<tbody id="overviewRows"></tbody>
			</table>
			<p class="overviewLegend" id="overviewLegend" hidden></p>
		</div>
	</div>
	<div class="illus-section" id="tableSection">
		<button class="illus-toggle" data-pane="tableSection"><span class="illus-chevron">${CHEVRON_SVG}</span>${htmlEsc(page.tableHeading ?? '')}</button>
		<div class="catalogueBody">` : ''}
	<div class="problems" id="problems" hidden></div>
	<div class="stickyBand" id="band">
${page.headHtml ?? ''}
		<div class="controls">${page.omitSearch ? '' : `
			<label>${htmlEsc(text.search)} <input type="search" id="search" title="${htmlEsc(page.text.searchHint)}"></label>`}
			<label>${htmlEsc(text.filterBy)} <select id="filterField"></select></label>
			<button class="link" id="clearFilters" hidden>${htmlEsc(text.clearFilters)}</button>
			<span class="count" id="count">${htmlEsc(page.text.loading)}</span>
		</div>
		<div class="filterValues" id="filterValues" hidden></div>
		<div class="chips" id="chips"></div>${actionsHtml}
	</div>
	<table class="stickyHead" id="table" hidden>
		<thead id="head"></thead>
		<tbody id="rows"></tbody>
	</table>
	<p class="hint" id="note" hidden></p>
	<div class="pager" id="pager" hidden></div>${page.overview ? `
		</div>
	</div>` : ''}
	<div class="cardLayer" id="cardLayer" hidden><div class="cardBox" id="cardBox" role="dialog" aria-modal="true" aria-labelledby="cardTitle"></div></div>
</div>${queryParts.html}
`,
		pageScriptJs: `
	const TEXT = ${scriptLiteral(text)};
	const TABLE = ${scriptLiteral(table)};
	${rowsChoiceScript()}
	${stickyHeadScript()}
	${sortHeadingsScript()}
	${page.actions?.length ? ONE_BLUE_BUTTON_JS : ''}
	${CATALOGUE_JS}
	${CATALOGUE_NOTEBOOK_JS}
	${page.extraJs ?? ''}
	${queryParts.js}`,
	});
}
