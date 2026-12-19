# MEI File Format

An MEI file is an XML document in the namespace `http://www.music-encoding.org/ns/mei`, whose elements follow the MEI schema ([Music Encoding Initiative (2025)](#ref-MEI2025a)). MEI is defined as a framework of modules, from which schemas for different notations and projects are generated ([Hankinson, Roland and Fujinaga (2011)](#ref-HRF2011a)).

## How Is an MEI File Organised?

The root element `mei`, with its `meiversion`, holds a header, `meiHead`, and the music, `music`. The header describes the file and the work: its title, the people who encoded it, its sources, and often an incipit of the work, a short `score` of its first bars. The music holds a `body` of one or more `mdiv` elements, one for each movement, each with a `score`. A score starts with a `scoreDef`, which gives the metre, the key signature and a `staffDef` for each stave, and continues with `section` elements of bars. Each bar is a `measure`, with its number in `@n`; a measure holds one `staff` for each stave, and a staff holds one or more `layer` elements, the voices written on it. Notes, chords and rests stand in the layers. A file may also hold `parts`, the same music part by part.

## How Does MEI Write a Note?

A `note` has its pitch name in `@pname`, a letter from `c` to `b` in lower case, and its octave in `@oct`, where octave 4 holds middle C. Its written accidental is `@accid`, `s` for a sharp, `f` for a flat and `n` for a natural, and its sounding accidental, the one the key signature or an earlier note in the bar implies, is `@accid.ges`; either may be written as a child `accid` element instead. Its duration is `@dur`, `4` for a crotchet, `2` for a minim, `8` for a quaver, with `@dots`. Notes of one chord stand inside a `chord`, which carries their duration. A rest is a `rest`, and a rest of a whole bar an `mRest`.

## What Are Control Events in MEI?

Marks that are not notes, such as slurs, ties, dynamics, hairpins, tempo marks and directions, are control events: `slur`, `tie`, `dynam`, `hairpin`, `tempo` and `dir` elements, placed in the `measure` after its staves rather than in a layer. Each says where it stands with `@staff` and either `@startid`, the `xml:id` of the note it starts on, or `@tstamp`, the beat of the bar, counted from 1 in the unit of the metre. Simple cases can be written on the notes themselves, as `@tie` and `@slur` with `i` for initial, `m` for medial and `t` for terminal.

## How Does MEI Record Editorial Decisions?

The readings of different sources of a passage stand in an `app`, as a `lem`, the reading the editor chose, and `rdg` elements, the other readings, each naming its source. A `choice` holds alternatives the editor offers, such as `sic` and `corr`, an error and its correction, or `orig` and `reg`, original and regularised spellings. `supplied`, `unclear`, `add` and `del` mark what the editor added, what is hard to read, and what a source added or crossed out ([Music Encoding Initiative (2025)](#ref-MEI2025a)).

## References

<a id="ref-HRF2011a"></a>Hankinson, A., Roland, P. and Fujinaga, I. (2011). The Music Encoding Initiative as a document-encoding framework. *Proceedings of the 12th International Society for Music Information Retrieval Conference (ISMIR 2011)*, 293–298. [doi:10.5281/zenodo.1417608](https://doi.org/10.5281/zenodo.1417608)

<a id="ref-MEI2025a"></a>Music Encoding Initiative (2025). *Music Encoding Initiative Guidelines, Version 5.1*. [music-encoding.org/guidelines/v5/content](https://music-encoding.org/guidelines/v5/content/)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [Decision Guide](decision-guide.md)
