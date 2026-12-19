# Zenodo Repository: Factsheet

The search fields, the columns, the filters and the details of the Zenodo Repository page, and the folders it saves files in, at a glance.

## What Fields Does the Search Form of Zenodo Repository Have?

| Field | What it takes |
|---|---|
| Search Zenodo | Words of the records' titles, descriptions, authors or key words, or a query in Zenodo's syntax; empty for the most recent records |
| Type | All Types, Dataset, Model, Software or Publication |
| Community | The id of a community of Zenodo, as `ocr_models`; empty for any |

Search, or Enter in a field, runs the search; a new Type runs it at once.

## What Columns Does Zenodo Repository Show?

| Column | What it gives |
|---|---|
| Title | The record's title |
| Type | Its resource type |
| Authors | Up to three surnames, else the first followed by et al.; the pointer on it gives all the names |
| Published | The day this version of the record was published |
| Licence | The licence of its files, as CC BY 4.0 |
| Access | Open, Restricted, Embargoed or Closed |
| Files | The number of its files |
| Size | The size of its files, all together |
| Downloads | How many times its files were downloaded |

The rows come in Zenodo's order at first; a heading sorts them. Filter by offers Type, Licence and Access.

## What the Details of a Record on Zenodo Repository Show

Expand, under the tick of a row of Zenodo Repository, shows the details of a record:

| Detail | What it gives |
|---|---|
| Authors | Every author, when there are several |
| DOI | The record's DOI, opened in Pollis's browser |
| Page | Its page on Zenodo |
| Version | Its version, as its authors name it |
| Key words | Its key words |
| Views | How many times its page was viewed |
| Description | Its description, as text |
| Files | Each file with its size |

## Where Zenodo Repository Saves the Files It Downloads

| Records | Folder |
|---|---|
| text recognition models: `.mlmodel` or `.safetensors` files with their metadata, each also kept in PollisATR | `models/atr/<model name>` in the Pollis Cabinet, as `models/atr/catmus-print-large`; with the record number after the name when two records picked have the same title |
| Any other record | `zenodo/<record number>` in the data folder of the Pollis Cabinet, or in a folder chosen when there is no Pollis Cabinet |

The pointer on the count of records, above the table, gives the address of the search on Zenodo's REST API.

## See Also
- [Overview](overview.md)
- [Text Recognition Models by Script Type: Factsheet](../atrModels/factsheet.md)
