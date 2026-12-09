# Write and Import LibreOffice Calc Spreadsheets: Overview

Write and Import LibreOffice Calc Spreadsheets writes Julia tables to the spreadsheet files of LibreOffice Calc and imports their sheets back into Julia, with OpenDocumentSpreadsheets.jl ([Gebbels (2026)](#ref-Geb2026a)), a package written in Julia alone: LibreOffice need not be installed. Its four tabs are **Write**, **Import**, **Formulas and Formats** and **Charts**. The files follow the OpenDocument Format, the open standard of office documents ([Organization for the Advancement of Structured Information Standards (2025)](#ref-OASIS2025a)), which Excel and Google Sheets also open.

## Which Files Does OpenDocumentSpreadsheets.jl Write and Import?

OpenDocumentSpreadsheets.jl reads and writes three kinds of OpenDocument spreadsheet, and takes the kind from the file's extension:

| Extension | Kind of file | Use |
|---|---|---|
| `.ods` | A zipped spreadsheet, LibreOffice Calc's own format | Sharing results with readers of LibreOffice Calc, Excel or Google Sheets |
| `.fods` | A flat spreadsheet: one XML file, pictures and charts inside it | Keeping a spreadsheet in version control, where changes show line by line |
| `.ots` | A template | A header, formats and formulas that LibreOffice Calc opens as a new, untitled spreadsheet |

`writeods` saves a spreadsheet read in one kind as another: an `.ods` file as `.fods`, and back. New files are written in version 1.4 of the OpenDocument Format, or 1.3 with `version = "1.3"`.

## How Does the Write Tab Save Julia Tables as a Spreadsheet?

The **Write** tab calls `writetable` with one pair for each sheet, a name and a table: `writetable(path, "readings" => readings, "months" => summary)`. Any table of the Tables.jl interface ([Quinn (2023)](#ref-Qui...2023a)) will do, and each sheet starts with a header row of the column names. An existing file is replaced only with `overwrite = true`. For a table too large to hold in memory, `streamods` writes rows as they are made, with `writerow!` and `writerows!`, and `writetable(...; streaming = true)` streams a table. `newods` starts an empty spreadsheet whose cells are written one by one, as `sheet["A1"] = "month"`, then saved with `writeods`.

## How Does the Import Tab Read a Sheet into Julia?

The **Import** tab reads a sheet in three ways. `readtable(path, "readings")` reads the block of rows under a header row as a table, each column given the narrowest type of its values and empty cells read as `missing`; `Tables.columntable` or any other Tables.jl sink takes it from there. `readods(path)` opens the whole spreadsheet: `sheetnames` lists its sheets, and `sheet["A1:D3"]` gives a range as a matrix. `readdata(path, "readings.D2")` reads one cell or range without keeping the file in memory. A sheet too large to hold is read row by row with `openods(path; enable_cache = false)` and `eachtablerow`. A formula cell gives the value LibreOffice Calc last computed and saved with the file.

## Why Do Formulas Have No Values until LibreOffice Calc Opens the File?

The **Formulas and Formats** tab writes formulas with `setFormula`, in LibreOffice Calc's notation, `"=AVERAGEIF(Month,A2,Temperature)"`, and names ranges with `addDefinedName`, so that the formulas read `Month` rather than `readings.E2:E154`. OpenDocumentSpreadsheets.jl stores each formula as text in the OpenFormula language of the standard and leaves the cell's value empty: it does not compute formulas. LibreOffice Calc computes them when it opens the file, and saves their values with it. Imported into Julia before that, a formula cell has no value. With `array = true`, one formula fills a whole range with its results, as Ctrl+Shift+Enter enters it in LibreOffice Calc.

## How Are Cells Formatted from Julia?

The **Formulas and Formats** tab formats cells as LibreOffice Calc's Format > Cells does. `setFont` sets bold, italic, size, colour and font name; `setFill` a background, given as `pattern = "solid"` with the colour as `fgColor`; `setFormat` a number format, by name (`"Percentage"`) or by code (`"#,##0.00"`, `"d mmm yyyy"`); `setBorder` the borders of each cell or, with `outside`, of a range as a whole; and `mergeCells` merges a range. `setConditionalFormat` adds LibreOffice's conditional formats: highlight rules such as `:cellIs` and `:top10`, data bars (`:dataBar`), colour scales and icon sets. Each function takes a cell, a range, whole rows or columns, or a named range.

## How Are Charts and Sparklines Made from Julia?

The **Charts** tab draws LibreOffice's own charts, which LibreOffice Calc shows and lets readers edit. `addChart(sheet, :scatter; anchor = "H2:P20", title, xtitle, ytitle)` places an empty chart over a range of cells, and `addSeries` adds each series from references to cells, with its categories or x values, its name and colour. The kinds include columns, bars, lines, areas, pies, doughnuts, scatter and bubble charts, radar charts, stock charts and histograms (`:histogram`, whose bins LibreOffice Calc draws from the values). `addSeriesTrendline` adds a trend line, with its equation and R squared shown. `addSparklines` draws sparklines, small charts each in one cell, of a row or column of data. The functions of charts are in the submodule `OpenDocumentSpreadsheets.Charts`, loaded with `using OpenDocumentSpreadsheets.Charts`.

## What Does Editing a Spreadsheet in Place Keep?

`openods(path; mode = "rw")` opens an existing spreadsheet for editing, and the do-block form saves it when the block ends. Saving patches the file: everything OpenDocumentSpreadsheets.jl does not change, such as macros, pictures, styles and charts made in LibreOffice Calc, is kept exactly as it was. Rows and columns inserted or deleted with `insertRows`, `deleteRows`, `insertColumns` and `deleteColumns` move the references of formulas, named ranges and charts with them, as in LibreOffice Calc. `writeods` saves the edited spreadsheet under another name and leaves the original unchanged.

## Which Functions of OpenDocumentSpreadsheets.jl Must Be Imported by Name?

OpenDocumentSpreadsheets.jl declares some of its functions public without exporting them, among them `get_dimension`, `getcell`, `getFormula`, `getDefinedNames`, `getDocumentProperties` and `getConditionalFormats`. On Julia 1.11 and later, `using OpenDocumentSpreadsheets` leaves them undefined, and a call gives `UndefVarError`. They are imported by name, `using OpenDocumentSpreadsheets: get_dimension, getDefinedNames`, or called with the package's name, `OpenDocumentSpreadsheets.getFormula(sheet, "B2")`. The functions of the panel's four tabs are all exported.

## References

<a id="ref-Geb2026a"></a>Gebbels, T. (2026). OpenDocumentSpreadsheets.jl: read and write OpenDocument Spreadsheet files in pure Julia. [github.com/TimG1964/OpenDocumentSpreadsheets.jl](https://github.com/TimG1964/OpenDocumentSpreadsheets.jl)

<a id="ref-OASIS2025a"></a>Organization for the Advancement of Structured Information Standards (2025). Open Document Format for Office Applications (OpenDocument) Version 1.4. OASIS Standard. [docs.oasis-open.org/office/OpenDocument/v1.4](https://docs.oasis-open.org/office/OpenDocument/v1.4/OpenDocument-v1.4-part1-introduction.html)

<a id="ref-Qui...2023a"></a>Quinn, J. (2023). Tables.jl: an interface for tabular data. [github.com/JuliaData/Tables.jl](https://github.com/JuliaData/Tables.jl)

## See Also
- [Factsheet](factsheet.md)
