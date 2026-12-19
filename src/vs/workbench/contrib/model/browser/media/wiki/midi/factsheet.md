# MIDI Files — Factsheet

**MIDI** (Musical Instrument Digital Interface) is the language electronic instruments, sequencers and computers use to tell each other which key was pressed, how hard, and when it was let go ([MIDI Manufacturers Association (1996a)](#ref-MMA1996a)). A **Standard MIDI File** (`.mid`) keeps such messages with the time of each, in tracks, so that a performance or a piece can be stored and played again ([MIDI Manufacturers Association (1996b)](#ref-MMA1996b)). The MIDI Files panel reads and writes MIDI files from Julia with MIDI.jl ([Datseris and Hobson (2019)](#ref-DH2019a)), and turns MusicXML scores into MIDI with Hathor.jl.

| Item | MIDI Files panel |
|---|---|
| **Purpose** | Read the notes of a MIDI file in time, write a MIDI file, turn a MusicXML score into one |
| **Input** | A `.mid` or `.midi` file; for From MusicXML, a `.musicxml`, `.xml` or `.mxl` score |
| **Core packages** | [MIDI.jl](https://github.com/JuliaMusic/MIDI.jl), [Hathor.jl](https://github.com/Trumpingtons/Hathor.jl) |
| **Tabs** | Read (MIDI.jl), Write (MIDI.jl), From MusicXML (Hathor.jl and MIDI.jl) |
| **Output** | `notes`, one row for each note with its track, pitch, velocity, channel and times; a `.mid` file |
| **Key choices** | The file, the ticks to the crotchet and the tempo of a file written, the score turned into MIDI |

## When Is MIDI the Right Format?

MIDI is the format of music as it is played: each note is a key struck at a moment with a force, and released at another, so a MIDI file recorded from a keyboard keeps the timing and touch of the player to the millisecond. Nearly every sequencer, synthesiser, digital piano and notation program reads and writes it, and its files are small, a few kilobytes for a piece of several minutes. MIDI suits the study of performances, the playback of a piece by any instrument, and the exchange of notes between music programs.

## What MIDI Is Not

A MIDI file holds no sound: an instrument or a program makes the sound from its messages, so the same file sounds different on two synthesisers. A MIDI file is not a score either. It keeps no stems, beams, slurs, clefs or note spellings, so an F sharp and a G flat are the same key, and a crotchet played short cannot be told from a quaver; a notation program reading a MIDI file has to guess the written notes from the times.

## References

<a id="ref-DH2019a"></a>Datseris, G. and Hobson, J. (2019). MIDI.jl: Simple and intuitive handling of MIDI data. *Journal of Open Source Software* 4(35), 1166. [doi:10.21105/joss.01166](https://doi.org/10.21105/joss.01166)

<a id="ref-MMA1996a"></a>MIDI Manufacturers Association (1996a). *MIDI 1.0 Detailed Specification*, document version 96.1. The MIDI Association. [midi.org/midi-1-0-detailed-specification](https://midi.org/midi-1-0-detailed-specification)

<a id="ref-MMA1996b"></a>MIDI Manufacturers Association (1996b). *Standard MIDI Files Specification*, Recommended Practice RP-001, version 1.0. The MIDI Association. [midi.org/standard-midi-files-specification](https://midi.org/standard-midi-files-specification)

## See Also
- [Overview](overview.md) · [File Format](file-format.md) · [Decision Guide](decision-guide.md)
