# Read

The Read tab of the MusicXML Files panel gives two tables of the same score: `score`, one row for every element of the bars, and `notes`, the rows of `score` that are notes. The score itself stays the file it is.

## What Does music_xml_timeline Give?

`music_xml_timeline(path)` of Hathor.jl reads a partwise MusicXML score, plain or compressed, and returns one row for every child of every bar, in the order of the file:

| Column | What it holds |
|---|---|
| `element` | The element's number from 1, counting as the XPath `//part/measure/*` does |
| `part`, `measure` | The part's id and the bar's number as printed |
| `kind` | The element's name: `note`, `backup`, `forward`, `direction`, `attributes`, `barline`, ... |
| `onset` | When the element happens, in crotchets from the start of the part, as an exact fraction |
| `duration` | A note's length in crotchets (0 for a grace note), the time a `backup` or `forward` moves, 0 otherwise |

The onsets are exact fractions, so a triplet quaver lasts 1//3 of a crotchet and three of them end exactly on the beat.

## How Does the Read Tab Use DuckDB's webbed Extension?

DuckDB's `read_text` reads the score as one text, and the webbed extension's `xml_extract_text_each` ([Sterling (2026)](#ref-Ste2026a)) evaluates an XPath at each element of `//part/measure/*`, giving one value for each element, in the order of the file, and NULL where the path finds nothing. Because the timeline counts the elements in the same order, the fields and the timeline line up row by row, and the Read tab joins them with `(; timeline..., fields...)`. DuckDB runs inside the Julia process ([Raasveldt and Mühleisen (2019)](#ref-RM2019a)), through DuckDB.jl ([Raasveldt and Mühleisen (2026)](#ref-RM2026a)), and its results come back as Tables.jl tables ([Quinn (2023)](#ref-Qui2023c)).

## How Do I Read Another Field of a Score?

Add one line to the SQL of the Read tab, with the XPath of the field relative to an element of the bar. A fingering is `notations/technical/fingering`, a notehead `notehead`, a stem's direction `stem`, a second verse of lyrics `lyric[@number=2]/text`, a direction's words `direction-type/words`, and a tempo mark `sound/@tempo`. An XPath that names an attribute gives its value, and `local-name(...)` gives the name of an element, as the Read tab does for articulations and dynamics. A relative path gives the first match only, so a note with two slurs shows the first; to read them all, start the XPath from the slurs themselves.

## References

<a id="ref-Qui2023c"></a>Quinn, J. (2023). Tables.jl: An interface for tables in Julia. [github.com/JuliaData/Tables.jl](https://github.com/JuliaData/Tables.jl)

<a id="ref-RM2019a"></a>Raasveldt, M. and Mühleisen, H. (2019). DuckDB: an embeddable analytical database. *Proceedings of the 2019 International Conference on Management of Data (SIGMOD)*, 1981–1984. [doi:10.1145/3299869.3320212](https://doi.org/10.1145/3299869.3320212)

<a id="ref-RM2026a"></a>Raasveldt, M. and Mühleisen, H. (2026). DuckDB.jl: The DuckDB Julia package. [github.com/duckdb/DuckDB.jl](https://github.com/duckdb/DuckDB.jl)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Write](write.md) · [Check Schema](check-schema.md) · [File Format](file-format.md)
