# Checking a Forecast

**Forecast verification** compares forecasts with what happened. This page covers its measures and the comparison in the Next Steps of the Weather Forecasts panel.

## What Makes a Weather Forecast Good?

[Murphy (1993)](#ref-Mur1993a) separates three kinds of goodness: consistency, when the forecast says what the forecaster believes; quality, when it matches what happened; and value, when someone decides better because of it. The three need not move together: a forecast of high quality has no value for a decision it cannot change.

## Mean Error and Root Mean Square Error of a Forecast

| Measure | What it says | Good to know |
|---|---|---|
| Mean error | Whether the forecast is too high or too low on average | Opposite errors cancel, so zero does not mean accurate |
| Root mean square error | The typical size of the error | Large errors weigh most |
| Skill score | The error against that of a simple forecast | Zero is no better than the simple forecast, one is perfect |

The simple forecast is often the average of the season, or persistence, which repeats today's weather. [Wilks (2019)](#ref-Wil2019b) gives these measures and their properties. A single forecast at a single place says little: measures need many starts, over all seasons.

## Checking a Past Forecast Against ERA5

A Past Forecast Against ERA5 takes a forecast whose days are over, and sets it beside the ERA5 reanalysis at the place, read through Open-Meteo ([Hersbach et al. (2020)](#ref-HBBHH...2020a); [Open-Meteo (2026)](#ref-Ope2026b)). ERA5 follows about five days behind. When the forecast above is too recent, the action takes the forecast of 00 UTC with the same length that ended about ten days ago. ERA5 is an estimate on a grid of its own, about 31 km wide, not a thermometer: a station at the place is the better witness where there is one. ECMWF makes ERA5 with a version of its own model, which can favour its forecasts a little against those of others.

## How Is a Probability Forecast Checked?

A chance of 30% is not wrong when the event happens. It is judged over many cases: among all the times the forecast said 30%, the event should have happened in about 30% of them. [Gneiting, Balabdaoui and Raftery (2007)](#ref-GBR2007a) put the aim as the sharpest forecast that is still calibrated: ranges as narrow as possible that hold what happens as often as they claim. The raw members of an ensemble are often too close together for weather near the ground, so their range holds the outcome less often than it claims.

## References

<a id="ref-GBR2007a"></a>Gneiting, T., Balabdaoui, F. and Raftery, A. E. (2007). Probabilistic forecasts, calibration and sharpness. *Journal of the Royal Statistical Society: Series B*, 69(2), 243–268. [doi:10.1111/j.1467-9868.2007.00587.x](https://doi.org/10.1111/j.1467-9868.2007.00587.x)

<a id="ref-HBBHH...2020a"></a>Hersbach, H., Bell, B., Berrisford, P., Hirahara, S., Horányi, A. et al. (2020). The ERA5 global reanalysis. *Quarterly Journal of the Royal Meteorological Society*, 146(730), 1999–2049. [doi:10.1002/qj.3803](https://doi.org/10.1002/qj.3803)

<a id="ref-Mur1993a"></a>Murphy, A. H. (1993). What is a good forecast? An essay on the nature of goodness in weather forecasting. *Weather and Forecasting*, 8(2), 281–293. [doi:10.1175/1520-0434(1993)008<0281:WIAGFA>2.0.CO;2](https://doi.org/10.1175/1520-0434%281993%29008%3C0281:WIAGFA%3E2.0.CO;2)

<a id="ref-Ope2026b"></a>Open-Meteo (2026). Historical Weather API. [open-meteo.com/en/docs/historical-weather-api](https://open-meteo.com/en/docs/historical-weather-api)

<a id="ref-Wil2019b"></a>Wilks, D. S. (2019). *Statistical Methods in the Atmospheric Sciences*, 4th edition. Elsevier. [doi:10.1016/C2017-0-03921-6](https://doi.org/10.1016/C2017-0-03921-6)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
