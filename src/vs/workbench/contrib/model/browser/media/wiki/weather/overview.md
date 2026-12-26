# Overview

**Numerical weather prediction** computes the weather to come from the weather now. This page says how the forecasts of the Weather Forecasts panel are made, and why they lose their skill with the days.

## How Is a Weather Forecast Made?

A forecast starts from an analysis, the best estimate of the state of the whole atmosphere at one time. Data assimilation makes it, by joining a short earlier forecast with the observations of satellites, aircraft, ships, balloons and ground stations. A model then moves that state forward in steps of minutes, by the laws of motion, heat and water on a grid that covers the Earth, and what is smaller than the grid, such as a single cloud, enters through approximations. [Bauer, Thorpe and Brunet (2015)](#ref-BTB2015a) call the progress of these methods a quiet revolution: the skill of forecasts 3 to 10 days ahead has grown by about a day a decade.

## Why Do Weather Forecasts Get Worse With the Days Ahead?

The atmosphere is chaotic: two states that differ by less than any instrument can see grow apart until, after about two weeks, they are no more alike than two days of the same season taken at random. An analysis is never exact, and a model never complete, so every forecast has an error that grows. How fast it grows depends on the day: a settled high is easier to forecast than a storm that is forming. Ensemble forecasts measure this growth, by starting many forecasts from slightly different states ([Leutbecher and Palmer (2008)](#ref-LP2008b)).

## Forecasts by Physics and Forecasts by Machine Learning

A model of physics solves the equations of the atmosphere. A machine-learning model learns, from decades of past weather, how the state at one time leads to the state some hours later, and repeats that step ([Lang et al. (2024)](#ref-LACDP...2024a)). A machine-learning forecast takes minutes on one graphics processor, where a model of physics takes a large part of a supercomputer. It still starts from an analysis that a model of physics helped to make, and it was trained on a reanalysis such as ERA5 ([Hersbach et al. (2020)](#ref-HBBHH...2020a)). WeatherBench 2 sets the two kinds side by side on the same measures ([Rasp et al. (2024)](#ref-RHMLB...2024a)).

## What Is the Difference Between a Forecast, an Analysis and a Reanalysis?

| Term | What it is | Example |
|---|---|---|
| Analysis | The estimated state of the atmosphere at a time, made as that time passes | The start of every forecast |
| Forecast | The states computed from an analysis for later times | GFS, ECMWF IFS |
| Reanalysis | The analyses of past decades, made again with one unchanging system | ERA5 |

A reanalysis serves questions about past weather and climate, and a forecast questions about the days to come.

## References

<a id="ref-BTB2015a"></a>Bauer, P., Thorpe, A. and Brunet, G. (2015). The quiet revolution of numerical weather prediction. *Nature*, 525(7567), 47–55. [doi:10.1038/nature14956](https://doi.org/10.1038/nature14956)

<a id="ref-HBBHH...2020a"></a>Hersbach, H., Bell, B., Berrisford, P., Hirahara, S., Horányi, A. et al. (2020). The ERA5 global reanalysis. *Quarterly Journal of the Royal Meteorological Society*, 146(730), 1999–2049. [doi:10.1002/qj.3803](https://doi.org/10.1002/qj.3803)

<a id="ref-LACDP...2024a"></a>Lang, S., Alexe, M., Chantry, M., Dramsch, J., Pinault, F. et al. (2024). AIFS: ECMWF's data-driven forecasting system. arXiv:2406.01465. [doi:10.48550/arXiv.2406.01465](https://doi.org/10.48550/arXiv.2406.01465)

<a id="ref-LP2008b"></a>Leutbecher, M. and Palmer, T. N. (2008). Ensemble forecasting. *Journal of Computational Physics*, 227(7), 3515–3539. [doi:10.1016/j.jcp.2007.02.014](https://doi.org/10.1016/j.jcp.2007.02.014)

<a id="ref-RHMLB...2024a"></a>Rasp, S., Hoyer, S., Merose, A., Langmore, I., Battaglia, P. et al. (2024). WeatherBench 2: a benchmark for the next generation of data-driven global weather models. *Journal of Advances in Modeling Earth Systems*, 16(6), e2023MS004019. [doi:10.1029/2023MS004019](https://doi.org/10.1029/2023MS004019)

## See Also
- [Factsheet](factsheet.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
