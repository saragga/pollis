# Servers and Terms of Use

**Open weather data** still has terms: whom to credit, and how much to ask of a server. This page gives them for each source of the Weather Forecasts panel.

## Where Do the Forecast Files Come From?

| Server | What it has | When the panel uses it |
|---|---|---|
| NOAA's bucket at Amazon, `noaa-gfs-bdp-pds` | GFS, recent and past | Always for GFS |
| ECMWF's own, `data.ecmwf.int` | The last two or three days | First for ECMWF |
| ECMWF's bucket at Google, `ecmwf-open-data` | Recent and past forecasts | When ECMWF's own does not have the file |
| ECMWF's bucket at Amazon, `ecmwf-forecasts` | Recent and past forecasts | When neither of the others has the file |

A server that is busy answers so, and the Example Code asks it again after a pause that doubles each time, then tries the next.

## Do I Need an Account or a Key for GFS or ECMWF Forecasts?

No. The servers of the Weather Forecasts panel answer anyone. The panel sends no name and no address of its user, and the place chosen stays on the computer, as every field downloaded is of the whole world. One Next Step differs: A Past Forecast Against ERA5 sends the longitude and latitude to Open-Meteo, which answers for that place.

## How to Credit ECMWF, GFS and Open-Meteo

ECMWF's open data is under the Creative Commons Attribution 4.0 licence and ECMWF's terms of use: it can be used and shared, also for profit, with credit to ECMWF and a note of any change ([European Centre for Medium-Range Weather Forecasts (2026)](#ref-ECMWF2026a)). GFS is made by an agency of the United States' government and is open to all; credit it as NOAA's Global Forecast System ([National Centers for Environmental Information (2026)](#ref-NCEI2026a)). Open-Meteo's data is under the same Creative Commons licence, and its free service is for uses that are not commercial ([Zippenfenig (2024)](#ref-Zip2024a)).

## How Much Space Do the Forecast Files Take?

Each time of a forecast is one field of the world, below one megabyte, two fields for wind, and one for each member of the ensemble. Files stay in the Folder input until they are deleted, and are never downloaded twice. Files Kept, in the Next Steps, lists the forecasts in the folder with their size. Any of the files can be deleted: it is downloaded again if it is needed and its server still has it.

## References

<a id="ref-ECMWF2026a"></a>European Centre for Medium-Range Weather Forecasts (2026). Open data. [ecmwf.int/en/forecasts/datasets/open-data](https://www.ecmwf.int/en/forecasts/datasets/open-data)

<a id="ref-NCEI2026a"></a>National Centers for Environmental Information (2026). Global Forecast System (GFS). [ncei.noaa.gov/products/weather-climate-models/global-forecast](https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast)

<a id="ref-Zip2024a"></a>Zippenfenig, P. (2024). Open-Meteo.com Weather API. [doi:10.5281/zenodo.7970649](https://doi.org/10.5281/zenodo.7970649)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
