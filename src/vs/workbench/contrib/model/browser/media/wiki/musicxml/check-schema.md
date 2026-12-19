# Check Schema

The Check Schema tab of the MusicXML Files panel checks a file against the MusicXML 4.0 schema with `validate_music_xml` of Hathor.jl, and lists every place where the file breaks it, each with its line.

## What Does validate_music_xml Check?

`validate_music_xml(path)` checks the file against the XML Schema of MusicXML 4.0 ([Music Notation Community Group (2021)](#ref-MNCG2021a)), written in the W3C's XML Schema language ([Thompson, Beech, Maloney and Mendelsohn (2004)](#ref-TBMM2004a)). The schema says which elements may appear inside which, in what order and how many times, and which values each may take: a `step` is a letter from A to G, `fifths` a whole number, a `type` one of the note values. `validate_music_xml` uses Seshat.jl's `validate_xml`, the validator of libxml2, the library EzXML.jl reads XML with. A file that is not well-formed XML, such as one whose last bar was cut off, gives the parser's errors instead.

## Where Does the MusicXML Schema Come From?

The first call downloads the MusicXML 4.0 schema from the W3C's repository of MusicXML, at its tag v4.0, with the two schemas it imports, `xml.xsd` and `xlink.xsd`. Each file is checked by its SHA-256, and the imports are pointed to the local copies, so later checks need no network. The copies are kept in Hathor's folder of models, and `download_music_xml_schema()` gives the path of the schema.

## How Do I Read a Schema Error?

Each error gives the line of the file and libxml2's message. The three kinds met most often:

| Message | What it means |
|---|---|
| `[facet 'enumeration'] The value ... is not an element of the set` | A value outside the list the schema allows, such as a step named H |
| `This element is not expected. Expected is ...` | An element in the wrong place or order, such as a `voice` before a `pitch` |
| `... is not a valid value of the atomic type ...` | A value of the wrong kind, such as a word where a number is needed |

## References

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

<a id="ref-TBMM2004a"></a>Thompson, H. S., Beech, D., Maloney, M. and Mendelsohn, N. (2004). *XML Schema Part 1: Structures Second Edition*. W3C Recommendation, 28 October 2004. [w3.org/TR/2004/REC-xmlschema-1-20041028](https://www.w3.org/TR/2004/REC-xmlschema-1-20041028/)

## See Also
- [Read](read.md) · [Write](write.md) · [Decision Guide](decision-guide.md)
