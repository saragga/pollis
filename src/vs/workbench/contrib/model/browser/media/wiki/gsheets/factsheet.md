# Read, Edit and Write Google Sheets: Factsheet

The functions and keywords of Read, Edit and Write Google Sheets at a glance, with PollisSpreadsheets.jl, and the limits Google sets on the Sheets API.

## Functions of the Write and Read Tabs

| Function | Keywords | What it does |
|---|---|---|
| `create_gsheet(title)` | `sheets`, `locale = "en_US"` | A new spreadsheet in your Google Drive; returns its ID |
| `gsheet_url(id)` | | The address of a spreadsheet in the browser |
| `write_gsheet(id, table)` | `sheet`, `cell = "A1"`, `header = true`, `parse = true` | A table with its header row, into a sheet added or made larger as needed; returns the range written |
| `write_gsheet(id, "Sheet" => table, ...)` | `parse` | Each table into the sheet of its name |
| `append_gsheet(id, table)` | `sheet`, `header = false`, `parse` | Rows added under the last row of a sheet's table |
| `write_cells(id, range, values)` | `parse` | A value, a vector (as a column) or a matrix, from the first cell of a range on |
| `read_gsheet(id)` | `sheet`, `range`, `header = true` | A sheet, or a range of it, as a NamedTuple of vectors; empty cells as `missing` |
| `read_cells(id, range)` | `formulas = false` | A range as a matrix; with `formulas = true`, the formulas in place of their values |
| `gsheet_info(id)` | | The title, address, sheets (rows, columns, frozen rows) and named ranges |

## Functions of the Formulas and Formats Tab

| Function | Keywords | What it does |
|---|---|---|
| `add_named_range(id, name, range)` | | A name for a range, for formulas to use |
| `format_cells(id, range)` | `bold`, `italic`, `color`, `background`, `number_format`, `number_type`, `align`, `border` | The text, fill, number format, alignment and border of a range |
| `color_scale(id, range)` | `low`, `mid`, `high` | Each cell coloured by its value, from the smallest to the largest |
| `freeze_rows(id, sheet)` | `rows = 1`, `columns = 0` | The first rows and columns kept in view |

## Functions of the Charts Tab

| Function | Keywords | What it does |
|---|---|---|
| `add_chart(id; type, y, anchor)` | `x`, `title`, `xtitle`, `ytitle`, `header = true`, `bucket` | A chart of Google Sheets drawn from ranges; returns its ID |
| `write_cells(id, cell, "=SPARKLINE(range)")` | | A small chart in one cell |

## Kinds of Chart

| `type` | Chart | Ranges |
|---|---|---|
| `:scatter` | Points | `x` and one or more `y` |
| `:line` | Lines | `x` and one or more `y` |
| `:column` | Vertical bars | `x` (the categories) and one or more `y` |
| `:bar` | Horizontal bars | `x` (the categories) and one or more `y` |
| `:area` | Filled lines | `x` and one or more `y` |
| `:histogram` | Bins of values | `y`; `bucket` the width of a bin |

## Ranges in A1 Notation

| Range | Cells |
|---|---|
| `readings!A1:C10` | Columns A to C, rows 1 to 10, of the sheet readings |
| `'air quality'!B2` | One cell of a sheet whose name has a space, in single quotes |
| `readings!D:D` | The whole column D |
| `readings` | The whole sheet |
| `B2:C5` | Rows 2 to 5 of columns B and C of the first sheet |

A spreadsheet is named by its ID, the part of its address between `/d/` and `/edit`, or by the whole address.

## Sign-In Functions

| Function | Keywords | What it does |
|---|---|---|
| `google_signin()` | `client_id`, `client_secret`, `force = false`, `timeout = 300` | Signs in, in the browser the first time; later from the sign-in kept on your computer |
| `google_signout()` | | Withdraws the sign-in at Google and deletes its file |

## Limits of the Sheets API

Google sets quotas on the requests of each project and of each user of a project per minute; a call over a quota gives an error with status 429, and can be run again a minute later. Each function of the panel makes one or a few requests, and `write_gsheet` one more for each 5,000 rows. A spreadsheet holds at most 10 million cells across its sheets. Quotas are shown, and can be raised, on the Quotas page of the Google Sheets API in the Google Cloud console.

## See Also
- [Overview](overview.md)
- [Authentication](authentication.md)
