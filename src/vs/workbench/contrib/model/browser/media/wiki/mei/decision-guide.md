# Decision Guide

The three tabs of the MEI Files panel answer three different needs: the notes of a score in time, a score made in Julia, and whether a file follows the MEI 5.1 schema.

## Which Tab of the MEI Files Panel Should I Use?

| I want to... | Tab |
|---|---|
| know when each note sounds, with its pitch, stave and layer | **Read** |
| find the accidentals, ties, slurs, articulations or syllables of a score | **Read**, with an XPath for each |
| find the dynamics, hairpins or tempo marks of a score | **Dynamics in Time** in Next Steps, which reads control events |
| make a score in Julia for Verovio or another program that reads MEI | **Write** |
| check a file from an edition or a converter before analysing it | **Check Schema** |

## Should a Score Be Encoded in MEI or in MusicXML?

The two formats overlap for common music notation and differ in what they are for. MusicXML is the format notation programs exchange scores in, and holds what a page shows. MEI is built for editions: it keeps the readings of several sources, an editor's interventions, a link from each symbol to the region of a facsimile it was read from, and notations MusicXML does not have, such as mensural notation and neumes ([Roland, Hankinson and Pugin (2014)](#ref-RHP2014a)). A score bound for a notation program is better as MusicXML, with the MusicXML Files panel; an edition, or a score of early music, as MEI.

## Should the Fields of a Score Be Read with DuckDB or with EzXML?

The Read tab reads each field with an XPath in DuckDB's webbed extension ([Sterling (2026)](#ref-Ste2026a)), so a new question about a score is one more line of SQL, which runs as it is in the DuckDB REPL too. webbed evaluates each XPath at every event, so the time grows with the length of the score and the number of fields read. For many long files, or a field read again and again, a walk over the document with EzXML.jl ([Sato (2026)](#ref-Sat2026a)) parses the file once, at the cost of Julia code for each new field.

## What Does the MEI Schema Not Check?

A file that follows the schema can still be wrong as music. The grammar checks which elements may appear inside which and which values attributes take; it does not check that the layers of a bar add up to its metre, that a `@startid` names a note of the file, or that a tie that starts also ends. **Bar Lengths** in Next Steps shows the bars whose length differs from the rest of their score. A file of an earlier version of MEI, named by its `@meiversion`, may use what 5.1 no longer allows.

## References

<a id="ref-RHP2014a"></a>Roland, P., Hankinson, A. and Pugin, L. (2014). Early music and the Music Encoding Initiative. *Early Music* 42(4), 605–611. [doi:10.1093/em/cau098](https://doi.org/10.1093/em/cau098)

<a id="ref-Sat2026a"></a>Sato, K. (2026). EzXML.jl: XML/HTML handling tools for primates. [github.com/JuliaIO/EzXML.jl](https://github.com/JuliaIO/EzXML.jl)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [File Format](file-format.md)
