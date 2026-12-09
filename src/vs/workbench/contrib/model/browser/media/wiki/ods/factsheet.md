# Write and Import LibreOffice Calc Spreadsheets: Factsheet

The files, functions and keywords of Write and Import LibreOffice Calc Spreadsheets at a glance, with OpenDocumentSpreadsheets.jl ([Gebbels (2026)](#ref-Geb2026a)).

## Functions of the Write and Import Tabs

| Function | What it does |
|---|---|
| `writetable(path, "Sheet" => table, ...)` | A new spreadsheet, one sheet for each table, each with a header row |
| `streamods(f, path)` | A new spreadsheet written row by row, with `addsheet!` and `writerow!`, in bounded memory |
| `newods(name)`, `writeods(path, ods)` | An empty spreadsheet, filled cell by cell, then saved; `writeods` also saves under another name or kind |
| `readtable(path, sheet)` | A sheet's rows under its header, as a table; empty cells as `missing` |
| `readods(path)`, `sheetnames(ods)` | The whole spreadsheet, and the names of its sheets |
| `sheet["A1:D3"]` | A range of cells as a matrix |
| `readdata(path, "Sheet.B2")` | One cell or range, read without keeping the file in memory |
| `openods(path; mode = "rw")` | An existing spreadsheet opened for editing, saved with everything not changed kept as it was |

## Functions of the Formulas and Formats Tab

| Function | Keywords | What it does |
|---|---|---|
| `setFormula(sheet, ref; val)` | `array` | A formula in LibreOffice Calc's notation, computed when LibreOffice Calc opens the file |
| `addDefinedName(ods, name, value)` | `absolute` | A named range, constant or formula |
| `setFont(sheet, ref)` | `bold`, `italic`, `size`, `color`, `name` | The font of cells |
| `setFill(sheet, ref)` | `pattern = "solid"`, `fgColor` | The background of cells |
| `setFormat(sheet, ref; format)` | a name or a format code | The number format of cells |
| `setBorder(sheet, ref)` | `allsides`, `outside`, `left`, `right`, `top`, `bottom` | The borders of cells or of a range |
| `mergeCells(sheet, ref)` | | A range merged into one cell |
| `setConditionalFormat(sheet, ref, type)` | `:cellIs`, `:top10`, `:dataBar`, `:colorScale`, `:iconSet`, ... | A conditional format |

## Functions of the Charts Tab

| Function | What it does |
|---|---|
| `addChart(sheet, kind; anchor, title, xtitle, ytitle)` | An empty chart over a range of cells |
| `addSeries(chart, values; categories, name, color)` | A series of the chart, from references to cells |
| `addSeriesTrendline(chart, i, kind)` | A trend line on series `i`: `:linear`, `:log`, `:exp`, `:power`, `:poly` or `:movingAvg` |
| `addSparklines(sheet, location, data; type)` | Sparklines, small charts each in one cell: `:line`, `:column` or `:winloss` |

`addChart`, `addSeries` and `addSeriesTrendline` come from the submodule `OpenDocumentSpreadsheets.Charts`.

## Kinds of Chart

| Group | Kinds |
|---|---|
| Columns and bars | `:column`, `:bar`, `:stackedColumn`, `:stackedBar`, `:percentStackedColumn`, `:percentStackedBar` |
| Lines and areas | `:line`, `:lineMarkers`, `:stackedLine`, `:area`, `:stackedArea`, `:percentStackedArea` |
| Parts of a whole | `:pie`, `:doughnut`, `:pieOfPie`, `:barOfPie` |
| Points | `:scatter`, `:bubble` |
| Others | `:radar`, `:filledRadar`, `:combo`, `:histogram` |
| Stock | `:stock`, `:stockOHLC`, `:stockVolume`, `:stockVolumeOHLC` |

## What LibreOffice Calc Computes on Opening

| In the file written from Julia | What LibreOffice Calc does |
|---|---|
| A formula | Computes its value, and saves it with the file |
| A conditional format | Formats the cells whose values meet its rule |
| A chart or sparkline | Draws it from the cells its series refer to |
| A histogram | Draws its bins from the values |

## References

<a id="ref-Geb2026a"></a>Gebbels, T. (2026). OpenDocumentSpreadsheets.jl: read and write OpenDocument Spreadsheet files in pure Julia. [github.com/TimG1964/OpenDocumentSpreadsheets.jl](https://github.com/TimG1964/OpenDocumentSpreadsheets.jl)

## See Also
- [Overview](overview.md)
