/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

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
	/**
	 * The command of Pollis each action runs, by the action's id, of a button of `actions` or of a cell: what a copy of the
	 * page saved by Save Panel As runs, with `{ ids, index }`, the ids of the rows and, for a cell of several images, the
	 * place of the one shown. Only commands allowed by allowCatalogueCommand (savedCatalogue.handler.ts) are run.
	 */
	readonly commands?: Readonly<Record<string, string>>;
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

/**
 * A catalogue page as Save Panel As saves it, in the `[catalogue]` of a panel's TOML: the page without its title and
 * introduction, which are its panel's, its rows per page, which the user chooses, and the search form and script of a
 * page whose rows come from a server; and the rows it showed then, with what was said of them, in `state`.
 */
export interface ISavedCatalogue extends Omit<ICataloguePage, 'title' | 'introHtml' | 'rows' | 'headHtml' | 'extraJs'> {
	readonly state: Omit<ICatalogueState, 'command' | 'error'>;
}
