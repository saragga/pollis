# Decision Guide

The three tabs of the MIDI Files panel answer three needs: the notes of a file in time, a file made in Julia, and a written score turned into notes to play. Whether to work from MIDI at all, or from MusicXML, depends on whether the question is about how music was played or how it is written.

## Which Tab of the MIDI Files Panel Should I Use?

| I want to... | Tab |
|---|---|
| know when each note was played, for how long and how hard | **Read** |
| study the timing or the touch of a recorded performance | **Read**, then **Timing of the Performance** or **Velocities in Time** |
| make a file in Julia for a sequencer or a synthesiser | **Write** |
| hear a MusicXML score, or give it to a program that reads MIDI only | **From MusicXML** |
| set a score beside a performance of the same piece | **From MusicXML** for the score, **Read** for the performance |

## Should I Use MIDI or MusicXML?

| Question | MIDI | MusicXML |
|---|---|---|
| When was each note played, and how hard? | Kept, to the tick | Only as written durations and dynamics marks |
| How is each note written: its spelling, stem, beam, slur? | Not kept | Kept ([Good (2001)](#ref-Goo2001b)) |
| Which notes belong to which voice and stave? | Only by track or channel | Kept |
| Lyrics, fingerings, articulations | Lyrics as text events only | Kept |
| Size of a file | Small, binary | Larger, text |

A MIDI file is the better source for a performance; a MusicXML score ([Music Notation Community Group (2021)](#ref-MNCG2021a)) is the better source for the music as composed. Turning a score into MIDI keeps its notes and loses its notation; turning MIDI into a score needs a program to guess the notation from the times.

## References

<a id="ref-Goo2001b"></a>Good, M. (2001). MusicXML for notation and analysis. In Hewlett, W. B. and Selfridge-Field, E. (eds.), *The Virtual Score: Representation, Retrieval, Restoration*, Computing in Musicology 12, 113–124. MIT Press. [esf.ccarh.org](https://esf.ccarh.org/CM_Archive11-15/V12_TheVirtualScore_2001/08_Good_MusicXML-Notation-Analysis_9780262316187_cai.pdf)

<a id="ref-MNCG2021a"></a>Music Notation Community Group (2021). *MusicXML Version 4.0: Final Community Group Report*. W3C. [w3.org/2021/06/musicxml40](https://www.w3.org/2021/06/musicxml40/)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [From MusicXML](from-musicxml.md)
