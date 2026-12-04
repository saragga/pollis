/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

/** The command that opens Compose > MCP Servers; given a server's name, the page scrolls to it. */
export const MCP_SERVERS_COMMAND_ID = 'pollis.mcpServers';

/** Where uv, which runs the local servers, is installed from. */
export const UV_INSTALL_URL = 'https://docs.astral.sh/uv/getting-started/installation/';

/** An MCP server of the library: a remote one, with `url`, or a local one, with `command`. */
export interface IMcpServer {
	/** The name it is added under in each agent. */
	readonly name: string;
	readonly label: string;
	/** Who makes it, and its licence. */
	readonly provider: string;
	readonly description: string;
	/** Run by its provider: its endpoint, over Streamable HTTP. */
	readonly url?: string;
	/** Run on the user's computer: its command line and environment. */
	readonly command?: readonly string[];
	readonly env?: Readonly<Record<string, string>>;
	readonly tools: readonly string[];
	/** Whether the agent signs in to it (OAuth) when it is added. */
	readonly signIn: boolean;
	/** A remote server that takes an API key in a header: Pollis asks for the key when it is added and writes it into the agent's configuration. */
	readonly apiKey?: IMcpApiKey;
	/** Files a local server needs, by their path from the home folder, written when it is added; `~/` in its command stands for the home folder. */
	readonly files?: Readonly<Record<string, string>>;
	/** What using it takes: an account, a program. */
	readonly requires: string;
	/** Its page, with its source or terms. */
	readonly page: string;
}

/** The API key of a remote server, sent in a header of each request. */
export interface IMcpApiKey {
	/** The header that carries it. */
	readonly header: string;
	/** Where the key is obtained, named in the input that asks for it. */
	readonly from: string;
}

/** What a local server run with uvx takes. */
const UV_REQUIRES = localize('mcpServers.uvRequires', "uv, which runs the server and fetches Python when needed.");

/** The library, in the order the page and the Extensions pane list it. */
export const MCP_SERVERS: readonly IMcpServer[] = [
	{
		name: 'fred',
		label: 'FRED',
		provider: localize('mcpServers.fredProvider', "Federal Reserve Bank of St. Louis"),
		description: localize('mcpServers.fredDescription', "Economic time series from FRED, free: search them, read their notes and fetch their observations."),
		url: 'https://mcp.stlouisfed.org',
		tools: [
			localize('mcpServers.fredSearch', "Search for series"),
			localize('mcpServers.fredMetadata', "Metadata and methodology notes"),
			localize('mcpServers.fredObservations', "Observations, with date ranges and transformations"),
			localize('mcpServers.fredDownload', "CSV or JSON download links"),
			localize('mcpServers.fredGraphs', "FRED graphs of up to five series"),
		],
		signIn: true,
		requires: localize('mcpServers.fredRequires', "A free FRED MCP Connector account, separate from a FRED account, created when you first sign in. No FRED API key is needed."),
		page: 'https://fred.stlouisfed.org/help/data/connecting-fred-to-ai-services/FRED-MCP-Connector',
	},
	{
		name: 'datacommons',
		label: 'Data Commons',
		provider: localize('mcpServers.dataCommonsProvider', "Data Commons, by Google"),
		description: localize('mcpServers.dataCommonsDescription', "Public statistics of countries, regions and cities, gathered by Data Commons from statistical offices and international organisations: find the variables of a place and fetch their series."),
		url: 'https://api.datacommons.org/mcp',
		tools: [
			localize('mcpServers.dataCommonsSearch', "Search the variables and topics of a place, or of the places within it"),
			localize('mcpServers.dataCommonsMetadata', "Sources and dates of a variable"),
			localize('mcpServers.dataCommonsObservations', "Series of a place, of the places within it, or between two places"),
		],
		signIn: false,
		apiKey: { header: 'X-API-Key', from: 'apikeys.datacommons.org' },
		requires: localize('mcpServers.dataCommonsRequires', "A free Data Commons API key for the api.datacommons.org domain, from apikeys.datacommons.org. Pollis asks for it when you add the server and writes it into the agent's configuration."),
		page: 'https://docs.datacommons.org/mcp/',
	},
	{
		name: 'huggingface',
		label: 'Hugging Face',
		provider: localize('mcpServers.huggingFaceProvider', "Hugging Face, MIT"),
		description: localize('mcpServers.huggingFaceDescription', "The Hugging Face Hub: find models, datasets and Spaces, and read their details and files."),
		url: 'https://huggingface.co/mcp',
		tools: [
			localize('mcpServers.huggingFaceSearch', "Search models, datasets and Spaces"),
			localize('mcpServers.huggingFaceDetails', "Details of a model, dataset or Space"),
			localize('mcpServers.huggingFaceFiles', "Browse the files of the Hub's models, datasets, Spaces, collections and papers"),
		],
		signIn: false,
		requires: localize('mcpServers.huggingFaceRequires', "Nothing: it is used without an account."),
		page: 'https://github.com/huggingface/hf-mcp-server',
	},
	{
		name: 'duckdb',
		label: 'DuckDB',
		provider: localize('mcpServers.duckDbProvider', "MotherDuck, MIT"),
		description: localize('mcpServers.duckDbDescription', "SQL with DuckDB 2.0, the version Pollis uses, in an in-memory database on your computer: query CSV, Parquet and JSON files, and attach DuckDB databases, Pollis's own included. It can read and write files on your computer."),
		command: ['uvx', '--overrides', '~/.pollis/mcp/duckdb-overrides.txt', 'mcp-server-motherduck', '--db-path', ':memory:', '--read-write'],
		files: { '.pollis/mcp/duckdb-overrides.txt': 'duckdb==2.0.1\n' },
		tools: [
			localize('mcpServers.duckDbQuery', "Run SQL queries, up to 1,024 rows per result"),
			localize('mcpServers.duckDbList', "List the databases, tables and columns"),
		],
		signIn: false,
		requires: localize('mcpServers.duckDbRequires', "uv, which runs the server and fetches Python when needed. Pollis writes duckdb-overrides.txt in the .pollis/mcp folder of your home folder, so that the server runs on DuckDB 2.0."),
		page: 'https://github.com/motherduckdb/mcp-server-motherduck',
	},
	{
		name: 'arxiv',
		label: 'arXiv',
		provider: localize('mcpServers.arxivProvider', "Community server, Apache-2.0"),
		description: localize('mcpServers.arxivDescription', "Papers on arXiv: search them, download them and read them. Downloaded papers are kept in the .arxiv-mcp-server folder of your home folder."),
		command: ['uvx', 'arxiv-mcp-server'],
		tools: [
			localize('mcpServers.arxivSearch', "Search papers"),
			localize('mcpServers.arxivDownload', "Download a paper"),
			localize('mcpServers.arxivRead', "List and read the downloaded papers, whole or by section"),
		],
		signIn: false,
		requires: UV_REQUIRES,
		page: 'https://github.com/blazickjp/arxiv-mcp-server',
	},
	{
		name: 'zotero',
		label: 'Zotero',
		provider: localize('mcpServers.zoteroProvider', "Community server, MIT"),
		description: localize('mcpServers.zoteroDescription', "Your Zotero library: search it and read your references, their BibTeX and their full text. Once you allow it in Zotero, it can also add papers, annotate them and organise the library."),
		command: ['uvx', '--from', 'zotero-mcp-server', 'zotero-mcp'],
		env: { ZOTERO_LOCAL: 'true' },
		tools: [
			localize('mcpServers.zoteroSearch', "Search by title, author, tag, collection or full text"),
			localize('mcpServers.zoteroRead', "Metadata, BibTeX and full text of a reference"),
			localize('mcpServers.zoteroWrite', "Once allowed: add papers by DOI, URL, ISBN or BibTeX, annotate PDFs, manage collections and tags, merge duplicates"),
		],
		signIn: false,
		requires: localize('mcpServers.zoteroRequires', "uv, and Zotero 7 or later open on this computer, with \"Allow other applications on this computer to communicate with Zotero\" ticked in Zotero's Settings > Advanced. Changes to the library need Zotero 10 or later and zotero-mcp authorize-local run once, or a Zotero web API key."),
		page: 'https://github.com/54yyyu/zotero-mcp',
	},
	{
		name: 'colab',
		label: 'Google Colab',
		provider: localize('mcpServers.colabProvider', "Google, Apache-2.0"),
		description: localize('mcpServers.colabDescription', "A Colab notebook open in your browser, worked on by the agent: it adds and runs cells on Colab's runtime, GPUs included, and installs what they need."),
		command: ['uvx', 'git+https://github.com/googlecolab/colab-mcp'],
		tools: [
			localize('mcpServers.colabConnect', "Open a Colab notebook in your browser and connect to it"),
			localize('mcpServers.colabNotebook', "Once connected, Colab's own tools: add, edit and run cells, read their outputs"),
		],
		signIn: false,
		requires: localize('mcpServers.colabRequires', "uv, a Google account signed in to Colab in your default browser, and an agent that updates its tools while it runs, as Claude Code does."),
		page: 'https://github.com/googlecolab/colab-mcp',
	},
];

/** The server with `~/` in its command words turned into the home folder's path. */
export function withHome(server: IMcpServer, home: string): IMcpServer {
	return server.command ? { ...server, command: server.command.map(word => word.startsWith('~/') ? `${home}/${word.slice(2)}` : word) } : server;
}

/** A word of a command line, quoted for the shell when it has characters the shell would read. */
export function shellWord(word: string): string {
	return /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`;
}

/** The command line of a local server, with its environment, as shown on the page. */
export function commandLine(server: IMcpServer): string {
	const env = Object.entries(server.env ?? {}).map(([key, value]) => `${key}=${shellWord(value)}`);
	return [...env, ...(server.command ?? []).map(shellWord)].join(' ');
}
