# Interactive Pivot Tables: Pivot Tables

What a pivot table computes, how its page is used, and what the page holds.

## What Is a Pivot Table?

A pivot table summarises a table by the values of some of its columns. The values of the columns put in **Rows** make its rows, those of the columns put in **Columns** make its columns, and each cell holds one number computed by the aggregator from the rows of the table that have that row's and that column's values: their count, or the sum or average of a column in **Value**. The totals of a row, of a column and of the whole table are computed the same way from all the rows they cover. [Gray et al. (1997)](#ref-GCBLR...1997a) describe the cross-tabulation, the sub-totals and the roll-up of such tables as views of one operation, the data cube, which aggregates over every combination of the chosen columns, and show how its `CUBE` and `ROLLUP` operators fit in SQL.

## How Is the Pivot Table Changed in Its Page?

In the page of Interactive Pivot Tables, the columns of the table are listed at the top. A column dragged into the area at the left becomes a row of the pivot table, and one dragged into the area at the top becomes a column; dragged back, it leaves. Several columns can be put in each, which nests their values. The triangle beside a column's name opens its values, with their counts, to tick those kept. The menus at the top left choose the aggregator, the columns it takes and the renderer, and the arrows beside them sort the rows and the columns by name or by their totals. **Totals**, beside the title, shows or hides the totals of the table.

## What Do the Aggregators of a Pivot Table Compute?

Each aggregator of [PivotTable.js (Kruchten, 2018)](#ref-Kru2018a) computes a cell from the rows it covers. Count needs no column. Sum, Average, Median, Minimum, Maximum, Sample Variance and Sample Standard Deviation take one column and skip values that are not numbers, among them those shown as `missing`. Count Unique Values and List Unique Values count or list the distinct values of a column. The fractions divide each cell by the total of the whole table, of its row or of its column. Sum over Sum divides the sum of one column by the sum of another, as a rate, and 80% Upper Bound and 80% Lower Bound give the ends of an 80% interval for that ratio.

## What Does the Page of a Pivot Table Hold?

The page holds every row of the table, written as data in the page, and the browser aggregates them again at each change, which is why the page needs neither Julia nor a server. Numbers stay numbers, and other values become text: dates as `yyyy-mm-dd`, `true` and `false` as words. A table of many rows makes a larger page and slower changes, as every change goes through all the rows. The charts are drawn by [ECharts (Li et al., 2018)](#ref-LMSSZ...2018a) from the cells of the pivot table, a series for each row and a point for each column, and are drawn again at each change.

## References

<a id="ref-GCBLR...1997a"></a>Gray, J., Chaudhuri, S., Bosworth, A., Layman, A., Reichart, D., Venkatrao, M., Pellow, F. and Pirahesh, H. (1997). Data Cube: A Relational Aggregation Operator Generalizing Group-By, Cross-Tab, and Sub-Totals. *Data Mining and Knowledge Discovery* 1(1), 29–53. [doi:10.1023/A:1009726021843](https://doi.org/10.1023/A:1009726021843)

<a id="ref-Kru2018a"></a>Kruchten, N. (2018). PivotTable.js: Open-source Javascript Pivot Table (aka Pivot Grid, Pivot Chart, Cross-Tab) implementation with drag'n'drop. [github.com/nicolaskruchten/pivottable](https://github.com/nicolaskruchten/pivottable)

<a id="ref-LMSSZ...2018a"></a>Li, D., Mei, H., Shen, Y., Su, S., Zhang, W., Wang, J., Zu, M. and Chen, W. (2018). ECharts: A Declarative Framework for Rapid Construction of Web-Based Visualization. *Visual Informatics* 2(2), 136–146. [doi:10.1016/j.visinf.2018.04.011](https://doi.org/10.1016/j.visinf.2018.04.011)

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md)
