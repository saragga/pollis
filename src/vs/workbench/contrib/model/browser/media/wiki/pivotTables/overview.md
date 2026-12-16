# Interactive Pivot Tables: Overview

Interactive Pivot Tables makes a page of a table on which a pivot table is built with the mouse: columns are dragged into its rows and its columns, the values of each column are filtered from a menu, and the aggregator and the view are chosen from menus. The page is written by PiTables.jl and opened in Pollis' browser.

## What Does Interactive Pivot Tables Make?

Interactive Pivot Tables writes one HTML page for a table: the data, the interface of [PivotTable.js (Kruchten, 2018)](#ref-Kru2018a), which aggregates in the browser, and [ECharts (Li et al., 2018)](#ref-LMSSZ...2018a), which draws the charts. The page holds its scripts, and links Pollis' copy of ECharts in place of its own; sent to someone who has neither Julia nor Pollis, it loads ECharts from jsDelivr, and `save_html(page, path; echarts = nothing)` writes a page that holds ECharts as well and works offline in any browser. The inputs of the page only set where the pivot table starts: after that, every change is made in the page, with no code. Running the code again writes the page again and reloads it in its tab of Pollis' browser.

## Which Examples Does Interactive Pivot Tables Give?

The four tabs of Interactive Pivot Tables are four tables of PollisDatasets, each with a starting layout, which choosing the tab sets in **Rows**, **Columns**, **Value**, **Aggregator** and **Renderer**:

| Tab | Rows | Columns | Value | Aggregator | Renderer |
|---|---|---|---|---|---|
| Titanic Passengers, [Harrell and Cason (2002)](#ref-HC2002a) | `pclass` | `sex` | `survived` | Average | Heatmap |
| Palmer Penguins, [Gorman, Williams and Fraser (2014)](#ref-GWF2014a) | `species` | `island` | `body_mass_g` | Average | Bar Chart |
| Grunfeld Investment, [Grunfeld (1958)](#ref-Gru1958a) | `firm` | `year` | `invest` | Sum | Line Chart |
| US State Capital, the US States Public Capital of [Munnell (1990)](#ref-Mun1990b) | `region` | `year` | `gsp` | Sum | Stacked Bar Chart |

The average of `survived`, a column of zeros and ones, is the share of passengers who survived. Any [Tables.jl (Quinn, 2023)](#ref-Qui2023c) table can take the place of the dataset in the code.

## How Is the Page of Interactive Pivot Tables Made and Opened?

The code puts the starting layout in `settings`, a named tuple of the arguments of `pivot_table` of PiTables.jl, which the Next Steps reuse, changing one or two of them. It calls `pivot_table` with the table and `settings`, then `save_html`, which writes the page to **Folder**, `reports/pivot-tables` of the open Pollis Cabinet by default, under the name of the dataset, as `titanic.html`. `Pollis.browse` then opens the page in Pollis' browser. A page saved with `save_html(page, path; inline = false)` links to one copy of the scripts in the folder `pitables_assets` beside it instead of holding them, which makes each page smaller.

## References

<a id="ref-GWF2014a"></a>Gorman, K. B., Williams, T. D. and Fraser, W. R. (2014). Ecological Sexual Dimorphism and Environmental Variability within a Community of Antarctic Penguins (Genus Pygoscelis). *PLoS ONE* 9(3), e90081. [doi:10.1371/journal.pone.0090081](https://doi.org/10.1371/journal.pone.0090081)

<a id="ref-Gru1958a"></a>Grunfeld, Y. (1958). The Determinants of Corporate Investment. PhD thesis, University of Chicago.

<a id="ref-HC2002a"></a>Harrell, F. E. and Cason, T. (2002). titanic3: Titanic Passenger Data. Vanderbilt University Department of Biostatistics. [hbiostat.org/data](https://hbiostat.org/data/)

<a id="ref-Kru2018a"></a>Kruchten, N. (2018). PivotTable.js: Open-source Javascript Pivot Table (aka Pivot Grid, Pivot Chart, Cross-Tab) implementation with drag'n'drop. [github.com/nicolaskruchten/pivottable](https://github.com/nicolaskruchten/pivottable)

<a id="ref-LMSSZ...2018a"></a>Li, D., Mei, H., Shen, Y., Su, S., Zhang, W., Wang, J., Zu, M. and Chen, W. (2018). ECharts: A Declarative Framework for Rapid Construction of Web-Based Visualization. *Visual Informatics* 2(2), 136–146. [doi:10.1016/j.visinf.2018.04.011](https://doi.org/10.1016/j.visinf.2018.04.011)

<a id="ref-Mun1990b"></a>Munnell, A. H. (1990). Why Has Productivity Growth Declined? Productivity and Public Investment. *New England Economic Review*, 3–22.

<a id="ref-Qui2023c"></a>Quinn, J. (2023). Tables.jl: an interface for tables in Julia. [github.com/JuliaData/Tables.jl](https://github.com/JuliaData/Tables.jl)

## See Also

- [Factsheet](factsheet.md) · [Pivot Tables](pivot-tables.md)
