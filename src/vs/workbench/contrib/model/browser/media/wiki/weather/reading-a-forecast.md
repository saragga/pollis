# Reading a Forecast

**A forecast on a grid** gives a number for a cell of the Earth, at a time in UTC. This page says how to read such numbers for a place.

## Is the Forecast for My Exact Place?

The forecast is for the grid point nearest the place. On a grid of 0.25 degrees two points are about 28 km apart from north to south, and less from east to west away from the equator. A value stands for the cell around its point, with the mean height of its ground: a town in a valley is often warmer than its cell, and a summit colder. Points Around the Place, in the Next Steps of the Weather Forecasts panel, prints the nine nearest points. When they differ much, as on a coast or in mountains, the forecast of one of them says less about the place.

## What Time Is a Weather Forecast In?

The times are in Coordinated Universal Time (UTC), for every place in the world. The start of a forecast is the time of its analysis, and the hours ahead are counted from it. A forecast is ready some hours after its start, as the observations must arrive and the model must run. The panel's `latest` looks for the newest forecast that already reaches the last hour asked for, so it can be older when more days are asked.

## How Is Precipitation Counted in a Forecast?

The files hold the precipitation fallen since the start of the forecast. The table of the Weather Forecasts panel has the difference from one time to the next, so each row is the amount in the hours before its time, and the rows add up to the total. Precipitation is rain and melted snow, in millimetres: one millimetre is one litre on each square metre. It is the mean over a cell, so a shower that floods one street can be a few millimetres in the forecast.

## Is Forecast Wind the Same as Gusts?

No. The wind speed of the panel is that 10 m above the ground at the time, averaged by the model over its cell and its step, and gusts are stronger. Speed is computed from two fields, the wind towards the east and the wind towards the north. The mean of the speeds of several members is not the speed of their mean wind, which is lower when the members disagree about the direction. Wind as Moving Lines draws the mean wind of the members on the ECMWF Ensemble tab.

## Why Do the Highest and Lowest of the Day Look Too Mild?

A table with a value every 6 hours has four times of the day, and the highest and lowest temperature usually fall between them. Fewer hours between times give values closer to the extremes of the day. Days in UTC also differ from local days, most of all far from Greenwich.

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
