# Overview

The MIDI Files panel has three tabs. Read and Write use MIDI.jl, the JuliaMusic package that reads and writes Standard MIDI Files and gives their notes as Julia values ([Datseris and Hobson (2019)](#ref-DH2019a)). From MusicXML uses Hathor.jl's `music_xml_midi`, which plays a MusicXML score into a MIDI file that MIDI.jl saves.

## Which Tab of the MIDI Files Panel Does What?

| Tab | Package | What the tab does |
|---|---|---|
| **Read** | MIDI.jl | Gives `midi`, the file with its tracks and tempos, and `notes`, every note of every track with its pitch, velocity, channel, onset and duration in crotchets, and start and length in seconds |
| **Write** | MIDI.jl | Builds a file of two tracks, the first with its name, time signature and tempo, the second with the notes, saves it and reads it back |
| **From MusicXML** | Hathor.jl, MIDI.jl | Turns a MusicXML score into a MIDI file, one track for each part, and saves it next to the score |

## How Does MIDI.jl Represent a File?

MIDI.jl reads a file into a `MIDIFile`, which holds its format, its ticks to the crotchet (`tpq`) and its tracks, each a `MIDITrack` of events in order, each event with the ticks since the one before it. `getnotes` pairs every note-on event with the note-off of the same key that follows it and gives a `Note`: its pitch, from 0 to 127, its velocity, its channel, and its position and duration in ticks from the start of the track. `metric_time` and `duration_metric_time` turn a note's ticks into milliseconds, following every tempo of the first track.

## What Does a Typical MIDI Workflow Look Like?

1. Read a file with the **Read** tab, and look at its notes with **Piano Roll**.
2. See how evenly it was played with **Timing of the Performance**, and how hard with **Velocities in Time**.
3. Save its notes with **Save Notes as CSV** for other programs.
4. Turn a score into MIDI with the **From MusicXML** tab, to hear it or to set it beside a performance of the same piece.

## References

<a id="ref-DH2019a"></a>Datseris, G. and Hobson, J. (2019). MIDI.jl: Simple and intuitive handling of MIDI data. *Journal of Open Source Software* 4(35), 1166. [doi:10.21105/joss.01166](https://doi.org/10.21105/joss.01166)

## See Also
- [Factsheet](factsheet.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
