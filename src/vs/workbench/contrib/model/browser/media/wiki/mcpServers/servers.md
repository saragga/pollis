# MCP Servers — The Servers Listed

## Which MCP Servers Pollis Lists

| Server | Runs | Sign-in | Gives an agent | Maker and license |
|---|---|---|---|---|
| FRED | Remote | Yes, a free FRED MCP Connector account, no API key | Economic time series from FRED, with their notes and observations | The provider |
| Data Commons | Remote | A free API key, given when the server is added | Public statistics of countries, regions and cities, with their sources | Google |
| Hugging Face | Remote | No account needed | Models, datasets and Spaces of the Hugging Face Hub | The provider |
| DuckDB | Local | None | SQL with DuckDB 2.0 on CSV, Parquet and JSON files and on DuckDB databases, in an in-memory database | MotherDuck, MIT |
| arXiv | Local | None | Searching and downloading papers | Community, Apache-2.0 |
| Zotero | Local | None | Reading a local Zotero library, with its BibTeX and full text, and changing it once allowed in Zotero | Community, MIT |
| Google Colab | Local | A Google account signed in to Colab in the browser | Adding and running cells of a Colab notebook open in the browser | Google, Apache-2.0 |

## How a Local MCP Server Runs With uv
A local MCP server runs on this computer, started by the agent with `uvx`, the tool of `uv` that runs a Python program in its own environment without installing it for the system. When `uv` is missing the page says **uv is not installed** and offers **Install uv**. A remote server needs none of this, as its provider runs it and the agent only needs its address, shown as the **Endpoint**.

## What the Local DuckDB, arXiv and Zotero Servers Require
The DuckDB server starts with `uvx mcp-server-motherduck` on an in-memory database (`:memory:`), can read and write, and returns at most 1,024 rows per result. The server asks for DuckDB 1.5.6, which cannot open a database written by DuckDB 2.0, the version Pollis uses; Pollis therefore writes `duckdb==2.0.1` in `~/.pollis/mcp/duckdb-overrides.txt` and runs it with `uvx --overrides`. A database file is opened with SQL's `ATTACH`, which writes to it unless `(READ_ONLY)` follows the path; a database that Pollis or another program has open for writing cannot be attached. The arXiv server keeps downloaded papers in `~/.arxiv-mcp-server`. The Zotero server needs Zotero 7 or later open, with "Allow other applications on this computer to communicate with Zotero" ticked in Zotero's Settings > Advanced, and runs with `ZOTERO_LOCAL=true`; it reads the library at once, and changes it, adding papers, annotations, collections and tags, only on Zotero 10 or later after `zotero-mcp authorize-local` is run once, or with a Zotero web API key.

## What the Data Commons and Google Colab Servers Require
The Data Commons server is run by Google at `https://api.datacommons.org/mcp` and answers only requests that carry a Data Commons API key in the header `X-API-Key`. The key is free, from [apikeys.datacommons.org](https://apikeys.datacommons.org), for the domain `api.datacommons.org`; the sign-in page describes how Pollis passes it to the agent. The Google Colab server runs on this computer with `uvx` from its GitHub repository and needs Python 3.13, which uv fetches. Its one tool opens a Colab notebook in the default browser; once the notebook connects, Colab adds the tools that edit and run its cells, so the agent must update its list of tools while it runs.

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [Sign-In and Tokens](sign-in.md)
