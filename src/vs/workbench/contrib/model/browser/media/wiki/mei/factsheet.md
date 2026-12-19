# MEI Files — Factsheet

**MEI**, the format of the Music Encoding Initiative, is an XML format for written music: the notes of a score with their pitches and durations, the staves, layers and bars they stand in, and the marks around them, such as slurs, dynamics, lyrics and the editor's interventions ([Music Encoding Initiative (2025)](#ref-MEI2025a)). The Music Encoding Initiative is a community of scholars that builds the format as a framework, from which encodings of different kinds of notation are made ([Hankinson, Roland and Fujinaga (2011)](#ref-HRF2011a)). The MEI Files panel reads, writes and checks MEI from Julia.

| Item | MEI Files panel |
|---|---|
| **Purpose** | Read the notes of a score in time, write a score, check a file against the MEI 5.1 schema |
| **Input** | A `.mei` or `.xml` file of common music notation |
| **Core packages** | [Hathor.jl](https://github.com/Trumpingtons/Hathor.jl), [DuckDB.jl](https://github.com/duckdb/DuckDB.jl) with the webbed extension, [EzXML.jl](https://github.com/JuliaIO/EzXML.jl) |
| **Tabs** | Read (Hathor.jl and DuckDB), Write (EzXML.jl), Check Schema (Hathor.jl) |
| **Output** | `score`, every note, chord and rest with its time, and `notes`, its notes; an `.mei` file; the list of schema errors |
| **Key choices** | The file, the XPath of each field read, the file a score is written to |

## When Is MEI the Right Format?

MEI suits scholarly editions of music: it records not only what a score says but where a reading comes from, with markup for variant readings of several sources, an editor's corrections and additions, and the regions of a facsimile each symbol was read from ([Music Encoding Initiative (2025)](#ref-MEI2025a)). Large projects of historical musicology, among them digital editions of opera, are built on it ([Crawford and Lewis (2016)](#ref-CL2016a)). Besides common music notation, MEI encodes mensural notation and neumes, the notations of early music ([Roland, Hankinson and Pugin (2014)](#ref-RHP2014a)). Verovio, a library that engraves MEI, shows MEI scores in the browser.

## What MEI Is Not

MEI is not a recording: a score holds instructions for performers, not sound, though a file may say how long each note is played, in pulses. MEI is not the format notation programs exchange scores in either, which is MusicXML, of the MusicXML Files panel: MEI files come from editions, from converters of other formats, or are written by hand. The MEI Files panel places in time the durations of common music notation; the durations of mensural notation, which depend on the mensuration, it does not.

## References

<a id="ref-CL2016a"></a>Crawford, T. and Lewis, R. (2016). Review: Music Encoding Initiative. *Journal of the American Musicological Society* 69(1), 273–285. [doi:10.1525/jams.2016.69.1.273](https://doi.org/10.1525/jams.2016.69.1.273)

<a id="ref-HRF2011a"></a>Hankinson, A., Roland, P. and Fujinaga, I. (2011). The Music Encoding Initiative as a document-encoding framework. *Proceedings of the 12th International Society for Music Information Retrieval Conference (ISMIR 2011)*, 293–298. [doi:10.5281/zenodo.1417608](https://doi.org/10.5281/zenodo.1417608)

<a id="ref-MEI2025a"></a>Music Encoding Initiative (2025). *Music Encoding Initiative Guidelines, Version 5.1*. [music-encoding.org/guidelines/v5/content](https://music-encoding.org/guidelines/v5/content/)

<a id="ref-RHP2014a"></a>Roland, P., Hankinson, A. and Pugin, L. (2014). Early music and the Music Encoding Initiative. *Early Music* 42(4), 605–611. [doi:10.1093/em/cau098](https://doi.org/10.1093/em/cau098)

## See Also
- [Overview](overview.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
