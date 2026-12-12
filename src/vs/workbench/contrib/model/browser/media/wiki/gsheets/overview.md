# Read, Edit and Write Google Sheets: Overview

Read, Edit and Write Google Sheets moves tables between Julia and Google Sheets with PollisSpreadsheets.jl, which calls Google's Sheets API, version 4, with HTTP.jl: no other program and no Python. Its four tabs, **Write**, **Read**, **Formulas and Formats** and **Charts**, each run in a spreadsheet the code creates in your Google Drive, or in one of your own.

## What Does Read, Edit and Write Google Sheets Do?

Read, Edit and Write Google Sheets writes Julia tables into Google Sheets, reads sheets back into Julia as Tables.jl tables ([Quinn (2023)](#ref-Qui...2023a)), and leaves formulas, named ranges, formats, colour scales and charts in a spreadsheet. A spreadsheet in Google Sheets is not a file on your computer: it lives in Google Drive, opens in any browser and in the Google Sheets apps for phones and tablets, and several people can edit it at the same time. Julia reaches it over the internet, as the person who signed in, so it sees and changes exactly the spreadsheets that person can open. Each request goes to Google and back, so a call takes a fraction of a second rather than the instant of a file on disk.

## How Does Julia Sign In to Google Sheets?

Julia signs in with OAuth 2.0, the framework by which an application obtains limited access to a web service on a person's behalf ([Hardt (2012)](#ref-Har2012a)). `google_signin()` opens Google's sign-in page in the browser; you choose your account and allow access to your spreadsheets, and Google sends the browser back to a page Julia serves on your own computer, at `http://127.0.0.1`, with a one-time code. Julia exchanges the code for a refresh token, protected by Proof Key for Code Exchange, so that a code intercepted on its way back is of no use to anyone else ([Sakimura, Bradley and Agarwal (2015)](#ref-SBA2015a)). The refresh token stays in a file on your computer, and each run of the tabs signs in from it without the browser. The Authentication wiki shows how to make the client ID and secret this needs.

## How Does the Write Tab Put Julia Tables into a Spreadsheet?

The Write tab creates a spreadsheet with `create_gsheet` and writes tables with `write_gsheet`: one table into a sheet, or several pairs such as `"readings" => readings`, each into a sheet of its name, with a header row of the column names. A sheet that does not exist is added, and one too small for the table is made larger first, as Google refuses values beyond a sheet's grid. With `parse = true`, the default, values are read as if typed into Google Sheets, so text such as `=SUM(B2:B9)` becomes a formula and `1973-05-01` a date; `parse = false` keeps every value exactly as Julia gave it. Large tables go in parts of 5,000 rows.

## How Does the Read Tab Bring a Sheet into Julia?

The Read tab reads a whole sheet, or a range of it, with `read_gsheet`, which returns a NamedTuple of vectors, a Tables.jl table: the first row gives the column names, empty cells become `missing`, and each column takes the narrowest type of its values, `Int` for whole numbers, `Float64` for other numbers, `String` for text. Dates come as the text Google Sheets shows for them. `read_cells` reads a range as a matrix, and a single cell as a matrix of one, whose value `only` takes out. A spreadsheet is named by its ID or by its whole address in the browser, so one copied from the address bar works as it is.

## Why Can Formulas Be Read Back at Once?

Google Sheets computes a formula as soon as it is written, on Google's side, so a formula written from Julia has its value straight away, and `read_gsheet` or `read_cells` read that value. Files of Excel or LibreOffice Calc written from Julia hold formulas with no values until the program opens them. `read_cells(id, range; formulas = true)` gives the formulas themselves. The examples create spreadsheets with the locale `en_US`, the default of `create_gsheet`, so their formulas separate arguments with commas and their numbers have a decimal point, whatever the language of your Google account.

## How Are Cells Formatted from Julia?

`format_cells` sets bold or italic text, the colour of the text and of the cells, a number format such as `0.0`, the alignment and a border round a range; only the attributes given change, so formats can be laid on in several calls. `color_scale` adds a conditional format that colours each cell by its value, from one colour at the smallest to another at the largest, and Google Sheets keeps it up to date as values change. `freeze_rows` keeps a sheet's first rows, such as its header row, in view as the rest scrolls. Colours are six hexadecimal digits, such as `1F4E79`.

## How Are Charts and Sparklines Made from Julia?

`add_chart` adds one of Google's charts, drawn from ranges of the sheet, with its top left corner at the cell `anchor`: a scatter, line, column, bar or area chart from `x` and one or more ranges `y`, or a histogram of the values `y`, whose bins Google Sheets chooses unless `bucket` gives their width. With `header = true`, the first cell of each range names its series. A chart reads its cells live, so it changes when they do, and readers can edit it in Google Sheets. A sparkline, a small chart inside one cell, is the formula `=SPARKLINE(range)`, written with `write_cells`.

## How Do Several People Work on a Spreadsheet Written from Julia?

A spreadsheet written from Julia is shared from Google Sheets with its Share button, as any other: the people it is shared with edit it at the same time, in a browser on any system or in the Google Sheets apps. Julia is one more editor: `read_gsheet` reads what the others have changed, and `append_gsheet` adds rows under the last row of a sheet, whoever else is writing. PollisSpreadsheets.jl asks only for access to spreadsheets, not to Google Drive, so sharing, moving and deleting a spreadsheet are done in Google Sheets or Google Drive.

## References

<a id="ref-Har2012a"></a>Hardt, D. (2012). The OAuth 2.0 Authorization Framework. *RFC 6749*. [doi:10.17487/RFC6749](https://doi.org/10.17487/RFC6749)

<a id="ref-Qui...2023a"></a>Quinn, J. (2023). Tables.jl: an interface for tabular data. [github.com/JuliaData/Tables.jl](https://github.com/JuliaData/Tables.jl)

<a id="ref-SBA2015a"></a>Sakimura, N., Bradley, J. and Agarwal, N. (2015). Proof Key for Code Exchange by OAuth Public Clients. *RFC 7636*. [doi:10.17487/RFC7636](https://doi.org/10.17487/RFC7636)

## See Also
- [Factsheet](factsheet.md)
- [Authentication](authentication.md)
