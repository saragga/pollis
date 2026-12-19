# Write

The Write tab of the MusicXML Files panel builds a score with EzXML.jl ([Sato (2026)](#ref-Sat2026a)), one element at a time, and saves it as a `.musicxml` file that notation programs open. Its last line checks the file against the MusicXML 4.0 schema.

## How Does the Write Tab Build a Score?

The tab makes an XML document whose root is `score-partwise`, gives it a `work-title`, a `part-list` naming one part, and the part's bars. The first bar carries an `attributes` element: `divisions`, the units of a crotchet, then the `key`, whose `fifths` counts sharps above 0 and flats below, the `time`, with its `beats` and `beat-type`, and the `clef`, a sign on a line, G on 2 for a treble clef and F on 4 for a bass clef. Each note has a `pitch`, a `duration` in divisions and a `type`, the note value printed, from `whole` (a semibreve) through `half` (a minim), `quarter` (a crotchet), `eighth` (a quaver) and `16th` (a semiquaver) onwards.

## In What Order Must the Elements of a Note Come?

The MusicXML schema fixes the order of the children of most elements ([Music Notation Community Group (2021)](#ref-MNCG2021a)), and a file whose elements come in another order breaks the schema, even when every element is right. A note's children come in this order: `grace` or `cue`, `chord`, then `pitch`, `rest` or `unpitched`, `duration`, `tie`, `voice`, `type`, `dot`, `accidental`, `time-modification`, `stem`, `notehead`, `staff`, `beam` and `notations`. The children of `attributes` come as `divisions`, `key`, `time`, `staves`, then `clef`. The Write tab adds each element in that order.

## How Do I Write Chords, Voices and Staves?

A chord is several notes with the same duration, every note after the first carrying a `chord` element, which tells readers that it starts with the note before it. A second voice in the same bar is written after the first: a `backup` element, whose `duration` is the length of the first voice, brings the time back to the start of the bar, and the notes of the second voice follow, each with its `voice`. A piano part has `staves` set to 2 in its attributes, one `clef` for each stave, numbered with the attribute `number`, and a `staff` element on every note.

## References

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

<a id="ref-Sat2026a"></a>Sato, K. (2026). EzXML.jl: XML/HTML handling tools for primates. [github.com/JuliaIO/EzXML.jl](https://github.com/JuliaIO/EzXML.jl)

## See Also
- [Read](read.md) · [Check Schema](check-schema.md) · [File Format](file-format.md)
