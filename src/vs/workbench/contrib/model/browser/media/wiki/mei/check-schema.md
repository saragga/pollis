# Check Schema

The Check Schema tab of the MEI Files panel checks a file against the MEI 5.1 schema with `validate_mei` of Hathor.jl, and lists every place where the file breaks it, each with its line.

## What Does validate_mei Check?

`validate_mei(path)` checks the file against the schema of MEI 5.1 ([Music Encoding Initiative (2025)](#ref-MEI2025a)), written in RELAX NG, a language for the grammar of XML documents ([Clark and Murata (2001)](#ref-CM2001a)). The grammar says which elements may appear inside which, in what order, and which values each attribute may take: a `@pname` is a letter from `a` to `g`, a `@dur` one of the durations MEI has, a `@meter.unit` a number. `validate_mei` uses the RELAX NG validator of libxml2, the library EzXML.jl reads XML with. A file that is not well-formed XML, such as one whose last bar was cut off, gives the parser's errors instead.

## Which MEI Schema Does validate_mei Use?

The first call downloads `mei-all.rng`, the schema with every module of MEI 5.1, common music notation, mensural notation, neumes and tablature among them, from the Music Encoding Initiative's repository of schemas at a fixed commit. The file is checked by its SHA-256 and kept in Hathor's folder of models, so later checks need no network; `download_mei_schema()` gives its path. MEI is defined as a framework, from which schemas of fewer modules are generated for particular uses, such as `mei-CMN.rng` for common music notation alone ([Hankinson, Roland and Fujinaga (2011)](#ref-HRF2011a)).

## How Do I Read an MEI Schema Error?

Each error gives the line of the file and libxml2's message. A single mistake often gives several messages, as the validator tries the other elements that could have stood there. The messages met most often:

| Message | What it means |
|---|---|
| `Invalid attribute ... for element ...` | An attribute the element may not have, or a value it may not take, such as a pitch name h |
| `Did not expect element ... there` | An element in the wrong place, such as a `note` straight inside a `measure` |
| `Element ... has extra content` | An element holding something its grammar does not allow |
| `Expecting element ..., got ...` | The element the grammar asked for at that place, and the one the file has |

The schema also holds rules in Schematron, which check what a grammar cannot, such as whether a reference names an element of the file; `validate_mei` does not check them.

## References

<a id="ref-CM2001a"></a>Clark, J. and Murata, M. (2001). *RELAX NG Specification*. OASIS Committee Specification, 3 December 2001. [relaxng.org/spec-20011203.html](https://relaxng.org/spec-20011203.html)

<a id="ref-HRF2011a"></a>Hankinson, A., Roland, P. and Fujinaga, I. (2011). The Music Encoding Initiative as a document-encoding framework. *Proceedings of the 12th International Society for Music Information Retrieval Conference (ISMIR 2011)*, 293–298. [doi:10.5281/zenodo.1417608](https://doi.org/10.5281/zenodo.1417608)

<a id="ref-MEI2025a"></a>Music Encoding Initiative (2025). *Music Encoding Initiative Guidelines, Version 5.1*. [music-encoding.org/guidelines/v5/content](https://music-encoding.org/guidelines/v5/content/)

## See Also
- [Read](read.md) · [Write](write.md) · [Decision Guide](decision-guide.md)
