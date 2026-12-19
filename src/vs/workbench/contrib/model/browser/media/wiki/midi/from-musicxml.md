# From MusicXML

The From MusicXML tab of the MIDI Files panel turns a MusicXML score into a MIDI file with `music_xml_midi` of Hathor.jl, and saves it with MIDI.jl's `writeMIDIFile` ([Datseris and Hobson (2019)](#ref-DH2019a)) next to the score.

## What Does music_xml_midi Write?

`music_xml_midi(path)` gives a MIDI file of format 1. Its first track holds the score's title, its time signatures, its key signatures and its tempos; each part of the score follows in a track of its own, named as the part, with its notes. Each note starts at its onset and lasts its duration as Hathor's `music_xml_timeline` places them, in 960 ticks to the crotchet unless `ticks` says otherwise, so a chord, a second voice after a `backup` and a triplet all keep their times. Its pitch is its step, alter and octave, middle C being 60, and notes tied together become one note, from the start of the first to the end of the last.

## How Loud, How Fast and on Which Instrument?

| What | Where `music_xml_midi` takes it from |
|---|---|
| Velocity | The note's own `dynamics` attribute, or else the last `sound` element of its part with `dynamics`; both are a percentage of forte, whose velocity is 90 ([Music Notation Community Group (2021)](#ref-MNCG2021a)) |
| Tempo | The `tempo` of each `sound` element, in crotchets a minute; 120 when the score has none, and a tempo of 0, which asks the player for one, left out |
| Sustain pedal | The `damper-pedal` of each `sound` element: `yes` puts MIDI controller 64 down, `no` lets it up, a number is the percentage it is down |
| Channel and instrument | The part's `midi-instrument` in the part list: its `midi-channel` and `midi-program`; otherwise the next channel free, leaving out channel 10 |

A dynamics or pedal mark printed without a `sound` element changes nothing, as MusicXML leaves its effect to the program that plays it; `velocity` sets the velocity of notes before any dynamics.

## What Does music_xml_midi Leave Out?

MIDI keeps notes in time and nothing of their notation ([Good (2001)](#ref-Goo2001b)), so slurs, beams, stems, clefs and spellings are not written. Grace notes are left out, as MusicXML gives them no duration, and so are unpitched notes, such as those of a drum part. Repeats are not played: the bars come once, in the order of the file. A fraction of a semitone in an alter is rounded to the nearest key.

## References

<a id="ref-DH2019a"></a>Datseris, G. and Hobson, J. (2019). MIDI.jl: Simple and intuitive handling of MIDI data. *Journal of Open Source Software* 4(35), 1166. [doi:10.21105/joss.01166](https://doi.org/10.21105/joss.01166)

<a id="ref-Goo2001b"></a>Good, M. (2001). MusicXML for notation and analysis. In Hewlett, W. B. and Selfridge-Field, E. (eds.), *The Virtual Score: Representation, Retrieval, Restoration*, Computing in Musicology 12, 113–124. MIT Press. [esf.ccarh.org](https://esf.ccarh.org/CM_Archive11-15/V12_TheVirtualScore_2001/08_Good_MusicXML-Notation-Analysis_9780262316187_cai.pdf)

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

## See Also
- [Read](read.md) · [Decision Guide](decision-guide.md) · [File Format](file-format.md)
