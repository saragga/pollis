# MusicXML Files — Factsheet

**MusicXML** is a text format for written music: the notes of a score with their pitches and lengths, and everything printed around them, such as clefs, key and time signatures, beams, slurs, articulations, dynamics and lyrics ([Good (2001)](#ref-Goo2001b)). Its current version, MusicXML 4.0, is published by the Music Notation Community Group of the W3C, with an XML Schema that says which elements may appear where ([Music Notation Community Group (2021)](#ref-MNCG2021a)). The MusicXML Files panel reads, writes and checks MusicXML from Julia.

| Item | MusicXML Files panel |
|---|---|
| **Purpose** | Read the notes of a score in time, write a score, check a file against the MusicXML 4.0 schema |
| **Input** | A `.musicxml` or `.xml` score in partwise form |
| **Core packages** | [Hathor.jl](https://github.com/Trumpingtons/Hathor.jl), [DuckDB.jl](https://github.com/duckdb/DuckDB.jl) with the webbed extension, [EzXML.jl](https://github.com/JuliaIO/EzXML.jl) |
| **Tabs** | Read (Hathor.jl and DuckDB), Write (EzXML.jl), Check Schema (Hathor.jl) |
| **Output** | `score`, every element of the bars with its time, and `notes`, its notes; a `.musicxml` file; the list of schema errors |
| **Key choices** | The score, the XPath of each field read, the file a score is written to |

## When Is MusicXML the Right Format?

MusicXML is the format notation programs exchange scores in: MuseScore, Finale, Sibelius and Dorico all read and write MusicXML, and so do many programs of optical music recognition. A score exported as MusicXML keeps what the page shows, a slur from one note to another, a crescendo hairpin, a fingering, a second verse of lyrics, which MIDI, a format of sounding events, does not keep. MusicXML suits music analysis that needs the notation itself, and the exchange of editions between programs.

## What MusicXML Is Not

MusicXML is not a recording: a score holds no sound, only the instructions a performer reads. MusicXML is not a layout either, though a file may carry the positions a program chose for its notes, its system breaks and its page sizes; two programs may draw the same file differently. A large score is a large text file, so a whole symphony runs to megabytes, which a compressed `.mxl` file, a ZIP archive of the score, makes several times smaller.

## References

<a id="ref-Goo2001b"></a>Good, M. (2001). MusicXML for notation and analysis. In Hewlett, W. B. and Selfridge-Field, E. (eds.), *The Virtual Score: Representation, Retrieval, Restoration*, Computing in Musicology 12, 113–124. MIT Press. [esf.ccarh.org](https://esf.ccarh.org/CM_Archive11-15/V12_TheVirtualScore_2001/08_Good_MusicXML-Notation-Analysis_9780262316187_cai.pdf)

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

## See Also
- [Overview](overview.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
