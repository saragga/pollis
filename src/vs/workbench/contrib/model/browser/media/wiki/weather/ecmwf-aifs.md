# ECMWF AIFS

**The Artificial Intelligence Forecasting System (AIFS)** is the machine-learning weather model of the European Centre for Medium-Range Weather Forecasts (ECMWF) ([Lang et al. (2024)](#ref-LACDP...2024a)). The ECMWF AIFS tab of the Weather Forecasts panel reads its single forecast, in operation since February 2025.

## How Does the ECMWF AIFS Make a Forecast?

The AIFS takes the state of the atmosphere now and 6 hours before, and gives the state 6 hours later; it then takes its own answer as the start of the next step, up to 15 days. Its encoder and decoder are graph neural networks, which bring the fields to a coarser grid and back, and between them a transformer with a sliding window relates each part of the globe to those near it ([Lang et al. (2024)](#ref-LACDP...2024a)). The start is the analysis of ECMWF's model of physics.

## What Was the ECMWF AIFS Trained On?

The AIFS learned from ERA5, ECMWF's reanalysis of past weather, and was then adjusted on the analyses of the forecasts in operation ([Lang et al. (2024)](#ref-LACDP...2024a); [Hersbach et al. (2020)](#ref-HBBHH...2020a)). Version 1.1.0 changed the training to keep the variables physically consistent, precipitation among them ([Moldovan et al. (2026)](#ref-MPPLB...2026a)). A past forecast of the AIFS from years it was trained on would be no test of it; the forecasts of the open archive were made in real time, before the weather they forecast.

## How Does a Machine-Learning Forecast Differ From One of Physics?

A model trained to make the mean square error small learns to be cautious: where the weather could go two ways, the value between them has the smallest expected error. Its fields grow smoother with the days ahead, and extremes weaker, even where its average error is lower than that of physics. A strong storm or a record temperature some days ahead is therefore better read beside the IFS and the ensemble. The step of 6 hours also means that nothing between two steps is in the forecast.

## References

<a id="ref-HBBHH...2020a"></a>Hersbach, H., Bell, B., Berrisford, P., Hirahara, S., Horányi, A. et al. (2020). The ERA5 global reanalysis. *Quarterly Journal of the Royal Meteorological Society*, 146(730), 1999–2049. [doi:10.1002/qj.3803](https://doi.org/10.1002/qj.3803)

<a id="ref-LACDP...2024a"></a>Lang, S., Alexe, M., Chantry, M., Dramsch, J., Pinault, F. et al. (2024). AIFS: ECMWF's data-driven forecasting system. arXiv:2406.01465. [doi:10.48550/arXiv.2406.01465](https://doi.org/10.48550/arXiv.2406.01465)

<a id="ref-MPPLB...2026a"></a>Moldovan, G., Pinnington, E., Prieto Nemesio, A., Lang, S., Ben Bouallègue, Z. et al. (2026). AIFS Single 1.1.0: an update to ECMWF's machine-learned weather forecast model AIFS. *Geoscientific Model Development*, 19(10), 4703–4724. [doi:10.5194/gmd-19-4703-2026](https://doi.org/10.5194/gmd-19-4703-2026)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [GRIB Files](grib-files.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
