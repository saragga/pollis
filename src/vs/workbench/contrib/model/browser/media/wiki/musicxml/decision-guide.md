# Decision Guide

The three tabs of the MusicXML Files panel answer three different needs: the notes of a score in time, a score made in Julia, and whether a file follows the MusicXML 4.0 schema.

## Which Tab of the MusicXML Files Panel Should I Use?

| I want to... | Tab |
|---|---|
| know when each note sounds, with its pitch, voice and stave | **Read** |
| find the beams, slurs, articulations, dynamics or lyrics of a score | **Read**, with an XPath for each |
| make a score in Julia for a notation program | **Write** |
| check a score from another program before analysing it | **Check Schema** |
| check a score I have written | **Write** checks it as it saves it; **Check Schema** for a file already saved |

## Should the Fields of a Score Be Read with DuckDB or with EzXML?

The Read tab reads each field with an XPath in DuckDB's webbed extension ([Sterling (2026)](#ref-Ste2026a)), so a new question about a score is one more line of SQL, which runs as it is in the DuckDB REPL too. webbed evaluates each XPath at every element of the bars, so the time grows with the length of the score and the number of fields read. For many long scores, or for fields read again and again, a walk over the document with EzXML.jl ([Sato (2026)](#ref-Sat2026a)), which parses the file once and reads each element's children directly, is faster, at the cost of Julia code for each new field.

## What Does the MusicXML Schema Not Check?

A file that follows the schema can still be wrong as music. The schema checks which elements may appear where and which values they may take; it does not check that the voices of a bar add up to the time signature, that every tie that starts also stops, or that a slur's number is closed. **Bar Lengths** in Next Steps shows the bars whose length differs from the rest of their part. A file written for a later version of MusicXML may also use elements the 4.0 schema does not have, which Check Schema then reports as not expected.

## References

<a id="ref-Sat2026a"></a>Sato, K. (2026). EzXML.jl: XML/HTML handling tools for primates. [github.com/JuliaIO/EzXML.jl](https://github.com/JuliaIO/EzXML.jl)

<a id="ref-Ste2026a"></a>Sterling, T. (2026). duckdb_webbed: XML and HTML processing extension for DuckDB. [github.com/teaguesterling/duckdb_webbed](https://github.com/teaguesterling/duckdb_webbed)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [File Format](file-format.md)
