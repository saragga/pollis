# MusicXML File Format

A MusicXML file is an XML document whose elements follow the MusicXML schema ([Music Notation Community Group (2021)](#ref-MNCG2021a)). Its design, a part made of bars made of notes, follows how musicians read a score ([Good (2001)](#ref-Goo2001b)).

## How Is a MusicXML Score Organised?

Nearly every program writes MusicXML in partwise form: the root element `score-partwise` holds a `part-list`, which names each part with a `score-part` and its id, such as `P1`, and then one `part` element for each part, holding that part's bars from first to last. Each bar is a `measure` element, MusicXML's name for a bar, with its number as printed, which is a text: an upbeat is often numbered `0`. The other form, `score-timewise`, holds the bars first and the parts inside each; the MusicXML distribution includes stylesheets that turn one form into the other. A piano part writes both of its staves in the same part, each note saying its stave with a `staff` element.

## How Does MusicXML Place Notes in Time?

MusicXML gives no note a start time. The `divisions` element of a part's `attributes` says how many units a crotchet lasts, and each note gives its `duration` in those units. Notes follow one another: each moves the time on by its duration. A note with a `chord` element sounds with the note before it and does not move the time. A `backup` element moves the time back, so that a second voice or a second stave can be written over the same beats, and a `forward` element moves it on over a silence that is not written as a rest. Each bar starts where the bar before it ended. The time of a note is therefore a running sum over the part, which `music_xml_timeline` of the Read tab computes.

## How Does MusicXML Write a Pitch?

A `pitch` element has a `step`, a letter from C to B, an `octave`, where octave 4 holds middle C, and an optional `alter`, in semitones: `1` for a sharp, `-1` for a flat, and decimals for microtones. The `alter` says what the note sounds; whether an accidental is printed is said apart, by an `accidental` element, because the key signature and the notes before it in the bar decide what a reader needs to see. A rest is a note with a `rest` element in place of the pitch, and a note of unpitched percussion has an `unpitched` element.

## What Is a Compressed .mxl File?

A `.mxl` file is a ZIP archive holding the score and a file `META-INF/container.xml`, which names the score's file inside the archive. Compressed, a score takes several times less space, which matters for orchestral scores. A `.mxl` file must be unzipped before an XPath query can read it as text; `music_xml_timeline` opens it as it is.

## References

<a id="ref-Goo2001b"></a>Good, M. (2001). MusicXML for notation and analysis. In Hewlett, W. B. and Selfridge-Field, E. (eds.), *The Virtual Score: Representation, Retrieval, Restoration*, Computing in Musicology 12, 113–124. MIT Press. [esf.ccarh.org](https://esf.ccarh.org/CM_Archive11-15/V12_TheVirtualScore_2001/08_Good_MusicXML-Notation-Analysis_9780262316187_cai.pdf)

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [Decision Guide](decision-guide.md)
