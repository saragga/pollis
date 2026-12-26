# Weather Forecasts — Factsheet

**Weather forecasts** of the whole world are made four times a day by a few centres, and two of them give theirs to everyone: the United States' National Weather Service, with the Global Forecast System (GFS) ([National Centers for Environmental Information (2026)](#ref-NCEI2026a)), and the European Centre for Medium-Range Weather Forecasts (ECMWF) ([European Centre for Medium-Range Weather Forecasts (2026)](#ref-ECMWF2026a)). The Weather Forecasts panel, in Explore, Online Data Sources, reads both, for any place, with no account and no key.

| Item | Weather Forecasts panel |
|---|---|
| **Purpose** | The forecast at a place as a table, and maps of it over a region or the world |
| **Input** | A longitude and latitude, a variable, the start of the forecast and the days ahead |
| **Core packages** | [GRIBDatasets.jl](https://github.com/JuliaGeo/GRIBDatasets.jl), [Tables.jl](https://github.com/JuliaData/Tables.jl) |
| **Tabs** | GFS, ECMWF IFS, ECMWF AIFS, ECMWF Ensemble |
| **Output** | A Tables.jl table with the time in UTC and the value, or the range of the members for the ensemble |
| **Files** | GRIB fields of the whole world, kept in the Folder input, each downloaded once |

## The Four Forecasts Side by Side

| Forecast | Made by | Kind | Furthest | Times | Past forecasts since |
|---|---|---|---|---|---|
| GFS | United States | Physics | 16 days | Every hour to 5 days, then every 3 | 23 March 2021 |
| ECMWF IFS | ECMWF | Physics | 15 days from 00 and 12 UTC, 6 days from 06 and 18 | Every 3 hours to 6 days, then every 6 | 1 March 2024 |
| ECMWF AIFS | ECMWF | Machine learning | 15 days | Every 6 hours | 26 February 2025 |
| ECMWF Ensemble | ECMWF | Physics, 50 members | 15 days from 00 and 12 UTC, 6 days from 06 and 18 | Every 3 hours to 6 days, then every 6 | 1 March 2024 |

All four are read on a grid of 0.25 degrees, 1,440 longitudes by 721 latitudes.

## Variables and Units of the Weather Forecasts Panel

| Variable | Height | Unit in the table | Value |
|---|---|---|---|
| Temperature | 2 m | °C | At the time |
| Precipitation | Ground | mm | Total since the time before |
| Wind Speed | 10 m | m/s | At the time |
| Pressure at Sea Level | Sea level | hPa | At the time |
| Cloud Cover | Whole sky | % | At the time |
| Dew Point | 2 m | °C | At the time |

Among past forecasts, ECMWF IFS and ECMWF Ensemble have the dew point since 6 March 2024 and the cloud cover since 21 November 2025.

## What the Next Steps of the Weather Forecasts Panel Do

| Group | Action | What it shows |
|---|---|---|
| Visualise | Forecast Over Time | The variable at the place at each time |
| Visualise | Range Over Time | The median and the bands of the ensemble |
| Visualise | Map of the Region | A cell for each grid point around the place |
| Visualise | World on a Globe | The variable over the whole world |
| Visualise | Wind as Moving Lines | The wind around the place |
| Diagnose | Points Around the Place | The nine nearest grid points |
| Diagnose | Files Kept | The forecasts in the folder and their size |
| Compare | GFS Against ECMWF | GFS, IFS and AIFS from one start |
| Compare | The Forecast of the Day Before | How much the forecast changed in a day |
| Compare | A Past Forecast Against ERA5 | The error of a forecast at each day ahead |
| Interpret | Day by Day | The lowest, mean and highest of each day, or its total |
| Interpret | Chance of Passing a Value | The share of the members above a value |
| Export | Save as CSV | The table as a file |

## References

<a id="ref-ECMWF2026a"></a>European Centre for Medium-Range Weather Forecasts (2026). Open data. [ecmwf.int/en/forecasts/datasets/open-data](https://www.ecmwf.int/en/forecasts/datasets/open-data)

<a id="ref-NCEI2026a"></a>National Centers for Environmental Information (2026). Global Forecast System (GFS). [ncei.noaa.gov/products/weather-climate-models/global-forecast](https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast)

## See Also
- [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
