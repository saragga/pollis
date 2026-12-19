# Write

The Write tab of the MIDI Files panel builds a MIDI file with MIDI.jl ([Datseris and Hobson (2019)](#ref-DH2019a)), a track at a time, saves it with `writeMIDIFile` and reads it back as any other program would.

## How Does the Write Tab Build a File?

The tab makes a file of format 1 with two tracks. The first, the conductor track, holds the name of the piece (`addtrackname!`), a time signature event and a set tempo event, all at tick 0. The second holds the notes: each a `Note`, made from its name (`"C4"`), its position and duration in ticks and its velocity, and added with `addnotes!`, which writes a note-on and a note-off event for each and turns their ticks into delta times. `MIDIFile(1, ticks, tracks)` puts the tracks together with the ticks to the crotchet.

## How Do I Choose the Ticks, the Tempo and the Time Signature?

| Setting | What to give |
|---|---|
| Ticks to the crotchet | Enough for the shortest note and every tuplet: 960 divides into halves, thirds, fifths and their halves; 480 is the other common value |
| Tempo | Microseconds to the crotchet: 60,000,000 divided by the crotchets a minute |
| Time signature | The beats and their note value, with 24 MIDI clocks to the click and 8 demisemiquavers to the crotchet for a click on every crotchet |

The tempo and time signature change the way a program plays and draws the file, not its notes ([MIDI Manufacturers Association (1996b)](#ref-MMA1996b)).

## How Do I Write Chords, Instruments and Other Channels?

A chord is several notes with the same position. Another instrument is another track, or the same track on another channel: give each `Note` its `channel`, from 0 to 15 in MIDI.jl, and add at tick 0 a `MIDI.ProgramChangeEvent` for that channel with the program of the instrument, from 0 to 127. A pedal is a `MIDI.ControlChangeEvent`, the sustain pedal being controller 64 ([MIDI Manufacturers Association (1996a)](#ref-MMA1996a)), added with `addevent!` at its tick.

## References

<a id="ref-DH2019a"></a>Datseris, G. and Hobson, J. (2019). MIDI.jl: Simple and intuitive handling of MIDI data. *Journal of Open Source Software* 4(35), 1166. [doi:10.21105/joss.01166](https://doi.org/10.21105/joss.01166)

<a id="ref-MMA1996a"></a>MIDI Manufacturers Association (1996a). *MIDI 1.0 Detailed Specification*, document version 96.1. The MIDI Association. [midi.org/midi-1-0-detailed-specification](https://midi.org/midi-1-0-detailed-specification)

<a id="ref-MMA1996b"></a>MIDI Manufacturers Association (1996b). *Standard MIDI Files Specification*, Recommended Practice RP-001, version 1.0. The MIDI Association. [midi.org/standard-midi-files-specification](https://midi.org/standard-midi-files-specification)

## See Also
- [Read](read.md) · [From MusicXML](from-musicxml.md) · [File Format](file-format.md)
