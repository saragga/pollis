# Decision Guide

**Choosing a forecast** depends on the question: a number, a range, a map, or how good the forecasts are. This page goes from the question to the tab of the Weather Forecasts panel.

## Which Weather Forecast Should I Use?

| Question | Tab | Why |
|---|---|---|
| What will the temperature be tomorrow? | ECMWF IFS or GFS | One value every 3 hours |
| How sure is the forecast for next week? | ECMWF Ensemble | The spread of its members is the answer |
| What is the chance of more than some amount of rain? | ECMWF Ensemble | Chance of Passing a Value counts the members |
| Do the centres agree? | Any of the first three | GFS Against ECMWF draws the three together |
| What did the forecast say on a day of 2022? | GFS | Its open archive goes back to March 2021 |
| How does machine learning compare with physics? | ECMWF AIFS | The same start and grid as the IFS |

## How Many Days Ahead Can I Trust a Weather Forecast?

There is no single number of days. Pressure and temperature stay useful longer than precipitation and cloud, large systems longer than local ones, and some situations are easier than others. The ensemble answers for the day at hand: while its members stay close together the forecast can be read as a number, and once they spread as wide as the season's usual weather, it says no more than the season does. The Forecast of the Day Before gives a quick sign: a forecast that changes much from one day to the next is not settled.

## When Does Another Weather Source Suit Better?

| Need | Better source |
|---|---|
| Weather of past years, for a statistical model | A reanalysis, such as ERA5 ([Hersbach et al. (2020)](#ref-HBBHH...2020a)) |
| Rain in the next two hours | Radar and nowcasting from the national weather service |
| Valleys, coasts and cities in detail | A regional model of the national weather service, on a grid of a few km |
| Warnings of dangerous weather | The national weather service, whose warnings are official |
| The usual weather of a month | Climate normals |

A forecast in a research model should be the one that could have been known at the time. The Forecast Made On input reads past forecasts as they were made, which a reanalysis is not.

## References

<a id="ref-HBBHH...2020a"></a>Hersbach, H., Bell, B., Berrisford, P., Hirahara, S., Horányi, A. et al. (2020). The ERA5 global reanalysis. *Quarterly Journal of the Royal Meteorological Society*, 146(730), 1999–2049. [doi:10.1002/qj.3803](https://doi.org/10.1002/qj.3803)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
