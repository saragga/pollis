# Write

The Write tab of the MEI Files panel builds a score with EzXML.jl ([Sato (2026)](#ref-Sat2026a)), one element at a time, and saves it as an `.mei` file that Verovio and other programs that read MEI open. Its last line checks the file against the MEI 5.1 schema.

## How Does the Write Tab Build an MEI Score?

The tab makes an XML document whose root is `mei`, in MEI's namespace and with `meiversion` 5.1. Its header, `meiHead`, holds a `fileDesc` with the title in a `titleStmt` and a `pubStmt`, the least the schema asks of a header. The music follows as `music`, `body`, `mdiv` and `score`. The score's `scoreDef` gives the metre in `@meter.count` and `@meter.unit`, the key signature in `@keysig`, `0` for none, `1s` for one sharp, `2f` for two flats, and holds a `staffGrp` with one `staffDef` for each stave: its number in `@n`, its lines, and its clef in `@clef.shape` and `@clef.line`, G on 2 for a treble clef and F on 4 for a bass clef. A `section` holds the bars.

## How Are Bars, Staves and Layers Written in MEI?

Each bar is a `measure` with its number, holding a `staff` for each stave with the `@n` of its `staffDef`, and each staff a `layer` for each voice on it. The notes of a layer follow one another, each with `@pname`, `@oct` and `@dur`. A second voice on the same stave is a second `layer` in the same staff, starting again at the start of the bar, where MusicXML would move back in time. A chord is a `chord` element with the duration, holding its notes; a beamed group is a `beam` element around its notes, and a triplet a `tuplet` with `@num` 3 and `@numbase` 2.

## Which Attributes Does MEI Name with a Dot?

Many attributes of MEI join two words with a dot, as `meter.count`, `clef.shape` and `accid.ges`. Julia's keyword arguments cannot hold a dot, so the Write tab's `add` takes the attributes of an element as pairs, `"meter.count" => 4`, and sets each on the element by its name. An element's text, as a title, is given apart, with `text =`.

## References

<a id="ref-Sat2026a"></a>Sato, K. (2026). EzXML.jl: XML/HTML handling tools for primates. [github.com/JuliaIO/EzXML.jl](https://github.com/JuliaIO/EzXML.jl)

## See Also
- [Read](read.md) · [Check Schema](check-schema.md) · [File Format](file-format.md)
