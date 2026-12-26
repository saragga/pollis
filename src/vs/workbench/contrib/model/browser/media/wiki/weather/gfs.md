# GFS

**The Global Forecast System (GFS)** is the global weather model of the United States' National Weather Service, run by its National Centers for Environmental Prediction ([National Centers for Environmental Information (2026)](#ref-NCEI2026a)). The GFS tab of the Weather Forecasts panel reads it at 0.25 degrees.

## How Often Is GFS Run, and How Far Ahead Does It Go?

GFS starts at 00, 06, 12 and 18 UTC, and each forecast goes 16 days ahead, 384 hours. Its files have every hour for the first 5 days and every 3 hours after that. All four starts of the day go equally far, unlike those of ECMWF's model of physics.

## What Kind of Model Is GFS?

GFS is a model of physics. It solves the equations of the atmosphere on the six faces of a cube fitted to the sphere, in finite volumes, which avoids the crowding of grid points at the poles. Its forecast starts from the analysis of the Global Data Assimilation System, which takes in the observations of the whole world. The fields the panel reads have been put on a regular grid of longitude and latitude.

## How Far Back Do Past GFS Forecasts Go?

The open copy at Amazon has the forecasts at 0.25 degrees with the addresses the panel uses since 23 March 2021. The National Centers for Environmental Information keep older ones, on coarser grids ([National Centers for Environmental Information (2026)](#ref-NCEI2026a)). A model changes over the years, so a study of its past errors mixes versions: note the dates of the changes, or use a reforecast, which runs one version over many past years.

## GFS Against the Forecasts of ECMWF

GFS and the ECMWF IFS answer the same questions from different analyses and different models, so their disagreement says something about how uncertain the weather is. Published comparisons usually find ECMWF's forecasts the more accurate on average over the world in the medium range; for one place, season and variable the order can differ. GFS Against ECMWF draws both from the same start.

## References

<a id="ref-NCEI2026a"></a>National Centers for Environmental Information (2026). Global Forecast System (GFS). [ncei.noaa.gov/products/weather-climate-models/global-forecast](https://www.ncei.noaa.gov/products/weather-climate-models/global-forecast)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
