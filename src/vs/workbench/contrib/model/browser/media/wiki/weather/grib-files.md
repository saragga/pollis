# GRIB Files

**GRIB** is the format of the World Meteorological Organization for fields on a grid, and the one in which weather services exchange their forecasts. The Weather Forecasts panel reads its second edition, GRIB2, with GRIBDatasets.jl ([JuliaGeo contributors (2026)](#ref-JGC2026a)).

## What Is in a GRIB File?

A GRIB file is a row of messages, one after another. Each message is one field, such as the temperature 2 m above the ground at one time, and says by itself what it holds: the variable, its unit, the level, the start of the forecast, the hours ahead, the grid and how the numbers are packed. Files can therefore be joined by writing one after the other, or cut between messages, and stay valid. A message starts with the letters `GRIB` and ends with `7777`.

## How Does GRIB Make Weather Fields Small?

A message keeps each value as a whole number of a few bits, with a reference and a scale that turn it back into the variable: the values are rounded, by less than the forecast's own error. The whole numbers are then compressed. GFS writes the differences between neighbouring points, and ECMWF uses the compression of the Consultative Committee for Space Data Systems, known as CCSDS. The library ecCodes, which GRIBDatasets.jl uses through GRIB.jl, reads both.

## How to Download One Variable From a Large GRIB File

Both services put an index beside each file: a text with a line for each message, its variable, level and time, and the byte where it starts. A program reads the index, finds the line of the variable, and asks the server for those bytes alone, with the `Range` header of the web's protocol. A field of the world is less than one megabyte, where the whole file is hundreds. The function `parts` in the Example Code of the Weather Forecasts panel reads the index, and `ask` requests the bytes.

| Service | Ending of the index | Line of the index | Where the message ends |
|---|---|---|---|
| GFS | `.idx` | Fields between colons, with the first byte | One byte before the next line's first |
| ECMWF | `.index` | JSON, with `_offset` and `_length` | `_offset` plus `_length` |

## Why Does the Same Variable Have Different Names and Units?

Each service follows its own habits within the format. Precipitation is `APCP` in the index of GFS, and `tp` in that of ECMWF, in metres from the IFS and in kilograms per square metre, which are millimetres, from the AIFS. Cloud cover is a percentage in GFS and the AIFS, and a share from 0 to 1 in the IFS. The message always gives the unit, in the attribute `units` of GRIBDatasets.jl, and the function `read_fields` in the Example Code turns each into the unit of the table. The longitudes run from 0 to 360 in GFS and from -180 to 180 in ECMWF's fields as GRIBDatasets.jl reads them.

## References

<a id="ref-JGC2026a"></a>JuliaGeo contributors (2026). GRIBDatasets.jl: a high level interface to GRIB encoded files. [github.com/JuliaGeo/GRIBDatasets.jl](https://github.com/JuliaGeo/GRIBDatasets.jl)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [Reading a Forecast](reading-a-forecast.md) · [Checking a Forecast](checking-a-forecast.md) · [Servers and Terms of Use](servers-and-terms.md) · [Decision Guide](decision-guide.md) · [GFS](gfs.md) · [ECMWF IFS](ecmwf-ifs.md) · [ECMWF AIFS](ecmwf-aifs.md) · [ECMWF Ensemble](ecmwf-ensemble.md)
