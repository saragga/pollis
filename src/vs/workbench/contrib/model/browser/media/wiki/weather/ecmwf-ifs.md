# ECMWF IFS

**The Integrated Forecasting System (IFS)** is the model of physics of the European Centre for Medium-Range Weather Forecasts (ECMWF), an organisation of European states whose forecasts serve the national weather services. The ECMWF IFS tab of the Weather Forecasts panel reads its single forecast at 0.25 degrees.

## How Often Is the ECMWF IFS Run, and How Far Ahead Does It Go?

The IFS starts four times a day. From 00 and 12 UTC its open forecast goes 15 days ahead, and from 06 and 18 UTC 6 days. The files have every 3 hours up to 144 hours, and every 6 hours after that. The panel skips the hours the files do not have. When more than 6 days are asked, `latest` finds a start of 00 or 12 UTC.

## What Part of the ECMWF Forecast Is Open?

ECMWF gives a subset of its real-time forecasts to everyone, from the IFS and the AIFS ([European Centre for Medium-Range Weather Forecasts (2026)](#ref-ECMWF2026a)). The files the panel reads are on a grid of 0.25 degrees, coarser than that of the model, and hold the variables near the ground and on a number of levels of pressure. The Example Code reads any variable near the ground: add a line to `variables` with ECMWF's short name, such as `skt`, the temperature of the skin of the ground, and its unit.

## What Kind of Model Is the ECMWF IFS?

The IFS solves the equations of the atmosphere with waves on the sphere for some of the terms and grid points for the others, coupled to models of the ocean, waves, sea ice and land. Its start comes from four-dimensional variational data assimilation, which seeks the state that best fits the observations over a window of hours, through the model itself. [Bauer, Thorpe and Brunet (2015)](#ref-BTB2015a) describe these methods and what each brought to the accuracy of forecasts.

## References

<a id="ref-BTB2015a"></a>Bauer, P., Thorpe, A. and Brunet, G. (2015). The quiet revolution of numerical weather prediction. *Nature*, 525(7567), 47–55. [doi:10.1038/nature14956](https://doi.org/10.1038/nature14956)

<a id="ref-ECMWF2026a"></a>European Centre for Medium-Range Weather Forecasts (2026). Open data. [ecmwf.int/en/forecasts/datasets/open-data](https://www.ecmwf.int/en/forecasts/datasets/open-data)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
