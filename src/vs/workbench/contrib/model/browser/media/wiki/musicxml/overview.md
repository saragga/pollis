# Overview

The MusicXML Files panel has three tabs. Read places every element of a score in time with Hathor.jl and reads what the file says of each element with DuckDB, the analytical database that runs inside the Julia process ([Raasveldt and Mühleisen (2019)](#ref-RM2019a)), and its webbed extension for XML ([Sterling (2026)](#ref-Ste2026a)). Write builds a score with EzXML.jl, and Check Schema checks a file against the MusicXML 4.0 schema with Hathor.jl.

## Which Tab of the MusicXML Files Panel Does What?

| Tab | Package | What the tab does |
|---|---|---|
| **Read** | Hathor.jl, DuckDB.jl | Gives `score`, every element of the bars with its onset and duration in crotchets and its voice, stave, pitch, type, beam, slur, tie, articulation, dynamic and lyric, and `notes`, its rows that are notes |
| **Write** | EzXML.jl | Builds a score element by element and saves it as a `.musicxml` file, checked against the schema |
| **Check Schema** | Hathor.jl | Lists the places where a file breaks the MusicXML 4.0 schema, each with its line |

## Why Does the MusicXML Files Panel Keep the Score as a File?

A MusicXML score holds far more than any table of notes can: slurs that join notes across bars, hairpins, fingerings, several verses of lyrics, the positions of every symbol on the page. The Read tab copies nothing out of the file except what is asked for. `music_xml_timeline` computes only what the file does not state, the time of each element, which a running sum over the whole file gives; everything else is read from the file by an XPath, one column for each, so a new question about a score is one more line of SQL.

## What Does a Typical MusicXML Workflow Look Like?

1. Check a score from another program with the **Check Schema** tab before relying on it.
2. Read its notes in time with the **Read** tab, and look at them with **Piano Roll** or **Bar Lengths**.
3. Find its dynamics with **Dynamics in Time**, or save its notes with **Save Notes as CSV**.
4. Make a score of your own with the **Write** tab, and open it in a notation program.

## References

<a id="ref-RM2019a"></a>Raasveldt, M. and Mühleisen, H. (2019). DuckDB: an embeddable analytical database. *Proceedings of the 2019 International Conference on Management of Data (SIGMOD)*, 1981–1984. [doi:10.1145/3299869.3320212](https://doi.org/10.1145/3299869.3320212)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Factsheet](factsheet.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
