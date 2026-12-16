# Interactive Pivot Tables: Factsheet

The inputs, the arguments of PiTables.jl, the aggregators, the renderers and the files of Interactive Pivot Tables at a glance.

## Inputs of Interactive Pivot Tables

| Input | Default | Meaning |
|---|---|---|
| Tabs | Titanic Passengers | One of four tables of PollisDatasets; choosing one sets the inputs to its example |
| **Rows** | `pclass` | The column whose values make the rows of the pivot table |
| **Columns** | `sex` | The column whose values make the columns of the pivot table |
| **Aggregator** | Average | What each cell computes from its rows |
| **Value**, **Second Value** | `survived` | The columns the aggregator takes: shown only when it takes one or two |
| **Renderer** | Heatmap | The view the page opens with: a table or a chart |
| **Folder** | `reports/pivot-tables` of the open Pollis Cabinet, else `~/.pollis/reports/pivot-tables` | Where the page is written; **Choose...** picks another |

## Arguments of pivot_table in PiTables.jl

| Argument | Default | Meaning |
|---|---|---|
| `table` | | Any Tables.jl table |
| `rows`, `cols` | `String[]` | Columns of the rows and of the columns, as names |
| `vals` | `String[]` | The columns the aggregator takes, as many as it needs |
| `aggregator`, `renderer` | `"Count"`, `"Table"` | Names as the page's menus list them |
| `title`, `source` | `"Pivot Table"`, `""` | The heading of the page and the line under it |
| `hidden` | `String[]` | Columns left out of the page's lists, kept in its data |
| `inclusions`, `exclusions` | empty | Values of a column shown alone, or left out |
| `row_order`, `col_order` | `"key_a_to_z"` | Also `"value_a_to_z"` and `"value_z_to_a"`, by the totals |
| `totals` | `true` | Whether the table opens with its totals |
| `menu_limit` | `500` | The most values a filter menu lists |
| `missing_label` | `"missing"` | The text of a `missing` value |

`save_html(page, path; inline = true)` writes the page and returns `path`; `inline = false` links to the scripts in `pitables_assets` instead. In Pollis, the page links Pollis' copy of ECharts, given to Julia as `POLLIS_ECHARTS`, and loads ECharts from jsDelivr where that copy is not; `echarts = nothing` puts the package's copy in the page.

## Aggregators of Interactive Pivot Tables

| Aggregator | Columns it takes |
|---|---|
| Count, Count as Fraction of Total, of Rows, of Columns | None |
| Count Unique Values, List Unique Values, First, Last | One |
| Sum, Integer Sum, Average, Median, Minimum, Maximum | One |
| Sample Variance, Sample Standard Deviation | One |
| Sum as Fraction of Total, of Rows, of Columns | One |
| Sum over Sum, 80% Upper Bound, 80% Lower Bound | Two |

## Renderers of Interactive Pivot Tables

| Renderer | Drawn by | What it shows |
|---|---|---|
| Table, Table Barchart | PivotTable.js | The cells as numbers; Table Barchart adds a bar to each |
| Heatmap, Row Heatmap, Col Heatmap | PivotTable.js | The cells coloured by value, across the table, each row or each column |
| Bar Chart, Stacked Bar Chart, Horizontal Bar Chart, Horizontal Stacked Bar Chart | ECharts | A series for each row, a bar for each column |
| Line Chart, Area Chart | ECharts | A line for each row across the columns; Area Chart stacks them |
| Scatter Chart | ECharts | A bubble at each row and column, sized by the value |
| Multiple Pie Chart | ECharts | A pie for each row, a slice for each column |

## Files of Interactive Pivot Tables

| File in **Folder** | What it holds |
|---|---|
| `titanic.html`, `penguins.html`, `grunfeld.html`, `produc.html` | The page of each dataset, with its data and, by default, its scripts |
| `titanic-heatmap.html`, `-swapped`, `-average`, `-median`, `-groups`, `-shares`, `-sorted` | The pages of the Next Steps, named after the dataset |
| `linked/` | The page of Pages Sharing Scripts, with its `pitables_assets/` |
| `pitables_assets/` | With `inline = false`: jQuery, jQuery UI, PivotTable.js, ECharts (outside Pollis), PiTables' script and styles, and their licences |

## See Also

- [Overview](overview.md) · [Pivot Tables](pivot-tables.md)
