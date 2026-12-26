# ECMWF Ensemble

**An ensemble forecast** is many forecasts of the same days, from slightly different starts, and with slightly different treatment of what the model cannot resolve. The ECMWF Ensemble tab of the Weather Forecasts panel reads up to 50 members of the ensemble of the European Centre for Medium-Range Weather Forecasts (ECMWF).

## How Are the Members of an Ensemble Made Different?

ECMWF changes the start of each member within the uncertainty of the analysis, in the patterns that grow fastest over the first days and in those of an ensemble of data assimilations, and adds random changes to the approximations of small processes as the model runs ([Leutbecher and Palmer (2008)](#ref-LP2008b)). The changes are built to be equally likely, so no member is better than another beforehand, and member 7 today has nothing to do with member 7 yesterday.

## What Do the Columns of the Ensemble Table Mean?

| Column | Meaning |
|---|---|
| `lowest`, `highest` | The smallest and the largest of the members |
| `low`, `high` | The 10% and 90% quantiles: the middle 80% of the members lie between them |
| `median` | Half of the members are below it and half above |

The values of a column at two times can come from different members, so a column is not itself a possible course of the weather. The members, which are, are in `result.values`, with a row for each time and a column for each member.

## How to Read the Spread of an Ensemble

Members close together say the start matters little, and the forecast can be trusted more; members far apart say it matters much. The spread usually grows with the days ahead. When the members fall into two groups, the weather has two likely courses, and neither the mean nor the median describes one. Over many forecasts, a good ensemble has a spread about as large as the error of its mean ([Leutbecher and Palmer (2008)](#ref-LP2008b)).

## How Is the Chance of an Event Computed From an Ensemble?

The chance is the share of the members in which the event happens. Chance of Passing a Value counts those above the Value to Pass input at each time. With few members the share moves in large steps: with 20 it can only be a multiple of 5%, and an event that no member shows can still happen. The share is that of the grid cell, not of a point in it. Services usually calibrate such chances on past forecasts before giving them out ([Gneiting, Balabdaoui and Raftery (2007)](#ref-GBR2007a)).

## References

<a id="ref-GBR2007a"></a>Gneiting, T., Balabdaoui, F. and Raftery, A. E. (2007). Probabilistic forecasts, calibration and sharpness. *Journal of the Royal Statistical Society: Series B*, 69(2), 243–268. [doi:10.1111/j.1467-9868.2007.00587.x](https://doi.org/10.1111/j.1467-9868.2007.00587.x)

<a id="ref-LP2008b"></a>Leutbecher, M. and Palmer, T. N. (2008). Ensemble forecasting. *Journal of Computational Physics*, 227(7), 3515–3539. [doi:10.1016/j.jcp.2007.02.014](https://doi.org/10.1016/j.jcp.2007.02.014)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md)
