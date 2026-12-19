# Overview

The MEI Files panel has three tabs. Read places every note, chord and rest of a score in time with Hathor.jl and reads what the file says of each with DuckDB, the analytical database that runs inside the Julia process ([Raasveldt and Mühleisen (2019)](#ref-RM2019a)), and its webbed extension for XML ([Sterling (2026)](#ref-Ste2026a)). Write builds a score with EzXML.jl, and Check Schema checks a file against the MEI 5.1 schema with Hathor.jl.

## Which Tab of the MEI Files Panel Does What?

| Tab | Package | What the tab does |
|---|---|---|
| **Read** | Hathor.jl, DuckDB.jl | Gives `score`, every note, chord and rest with its score, bar, stave, layer, onset and duration in crotchets, pitch name, octave, accidentals, tie, slur, articulation and syllable, and `notes`, its rows that are notes |
| **Write** | EzXML.jl | Builds a score element by element and saves it as an `.mei` file, checked against the schema |
| **Check Schema** | Hathor.jl | Lists the places where a file breaks the MEI 5.1 schema, each with its line |

## Why Does the MEI Files Panel Keep the Score as a File?

An MEI file holds far more than a table of notes: the readings of several sources side by side, an editor's corrections, slurs and hairpins that span bars, the regions of a facsimile, a header describing the work and its sources. The Read tab copies nothing out of the file but what is asked for. `mei_timeline` computes only what the file does not state, the time of each event, which a running sum over each layer of each bar gives; everything else is read from the file by an XPath, one column for each, so a new question about a score is one more line of SQL.

## What Does a Typical MEI Workflow Look Like?

1. Check a file from an edition or a converter with the **Check Schema** tab before relying on it.
2. Read its notes in time with the **Read** tab, and look at them with **Piano Roll** or **Bar Lengths**.
3. Find its dynamics with **Dynamics in Time**, or save its notes with **Save Notes as CSV**.
4. Make a score of your own with the **Write** tab, and open it in Verovio or any program that reads MEI.

## References

<a id="ref-RM2019a"></a>Raasveldt, M. and Mühleisen, H. (2019). DuckDB: an embeddable analytical database. *Proceedings of the 2019 International Conference on Management of Data (SIGMOD)*, 1981–1984. [doi:10.1145/3299869.3320212](https://doi.org/10.1145/3299869.3320212)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Factsheet](factsheet.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
