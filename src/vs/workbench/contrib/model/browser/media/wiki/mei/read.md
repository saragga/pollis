# Read

The Read tab of the MEI Files panel gives two tables of the same score: `score`, one row for every note, chord and rest of its layers, and `notes`, the rows of `score` that are notes. The file itself stays as it is.

## What Does mei_timeline Give?

`mei_timeline(path)` of Hathor.jl reads an MEI file and returns one row for every event of the layers of its scores, in the order of the file:

| Column | What it holds |
|---|---|
| `element` | The event's number from 1, counting as the XPath `MEI_EVENTS` does |
| `movement` | The number of its score, one for each movement (`mdiv`) |
| `measure`, `staff`, `layer` | The `@n` of its bar, stave and layer, as written |
| `kind` | The event's name: `note`, `chord`, `rest`, `space`, `mRest`, ... |
| `onset` | When the event happens, in crotchets from the start of its score, as an exact fraction |
| `duration` | How long it lasts, in crotchets: 0 for a grace note |

Each layer of a bar starts where the bar starts, and each event where the one before it ended. A tuplet scales the durations of its notes, so a triplet quaver lasts 1//3 of a crotchet; a file that gives a performed duration in pulses, `@dur.ppq`, with the pulses to a crotchet in `@ppq`, is timed by those. The readings of an editorial `app` or `choice` start together. The incipits of the header are left out.

## How Does the Read Tab Use DuckDB's webbed Extension?

DuckDB's `read_text` reads the file as one text, and the webbed extension's `xml_extract_text_each` ([Sterling (2026)](#ref-Ste2026a)) evaluates an XPath at each event that `MEI_EVENTS` finds, giving one value for each, in the order of the file, and NULL where the path finds nothing. Because the timeline counts the events in the same order, the fields and the timeline line up row by row, and the Read tab joins them with `(; timeline..., fields...)`. `MEI_EVENTS` names elements by `local-name()`, so the XPath finds them in MEI's namespace without declaring it. DuckDB runs inside the Julia process ([Raasveldt and Mühleisen (2019)](#ref-RM2019a)), through DuckDB.jl ([Raasveldt and Mühleisen (2026)](#ref-RM2026a)), and its results come back as Tables.jl tables ([Quinn (2023)](#ref-Qui2023c)).

## How Do I Read Another Field of an MEI Score?

Add one line to the SQL of the Read tab, with the XPath of the field relative to the event. An attribute is `@` and its name: `@stem.dir` for the direction of a stem, `@fermata`, `@grace`, `@xml:id`. A child element is named by `local-name()`, as `*[local-name()="verse"][@n="2"]/*[local-name()="syl"]` for a syllable of the second verse. A field of the bar or stave an event is in climbs with `ancestor::`, as `ancestor::*[local-name()="measure"][1]/@right` for the bar line that ends it. Control events, such as `dynam`, `hairpin` and `dir`, stand apart from the notes, so they are read with an XPath of their own, as **Dynamics in Time** does.

## References

<a id="ref-Qui2023c"></a>Quinn, J. (2023). Tables.jl: An interface for tables in Julia. [github.com/JuliaData/Tables.jl](https://github.com/JuliaData/Tables.jl)

<a id="ref-RM2019a"></a>Raasveldt, M. and Mühleisen, H. (2019). DuckDB: an embeddable analytical database. *Proceedings of the 2019 International Conference on Management of Data (SIGMOD)*, 1981–1984. [doi:10.1145/3299869.3320212](https://doi.org/10.1145/3299869.3320212)

<a id="ref-RM2026a"></a>Raasveldt, M. and Mühleisen, H. (2026). DuckDB.jl: The DuckDB Julia package. [github.com/duckdb/DuckDB.jl](https://github.com/duckdb/DuckDB.jl)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Write](write.md) · [Check Schema](check-schema.md) · [File Format](file-format.md)
