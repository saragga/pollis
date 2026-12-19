# File Format

A Standard MIDI File is binary: a header chunk, then one chunk for each track, each a list of timed messages ([MIDI Manufacturers Association (1996b)](#ref-MMA1996b)). The messages themselves are those MIDI instruments send each other ([MIDI Manufacturers Association (1996a)](#ref-MMA1996a)).

## What Is in the Header of a MIDI File?

The header chunk starts with the four letters `MThd` and holds three numbers. The first is the format: 0 for a single track holding everything, 1 for several tracks played together, and 2 for several tracks each a sequence of its own, which few programs write. The second is the number of tracks. The third, the division, is most often the number of ticks to the crotchet, such as 480 or 960, the unit every time in the file is counted in; it can instead count frames of SMPTE timecode, for music written to film. In format 1, the first track usually holds the tempos and time signatures, and the other tracks the notes.

## How Are Times Kept in a MIDI Track?

A track chunk starts with `MTrk`, and each event in it is preceded by its delta time, the ticks since the event before it, so a track is read from its start. A delta time is a variable-length number: seven bits to a byte, every byte but the last with its top bit set, so that short gaps take one byte. Ticks become seconds through the tempo, given in microseconds to the crotchet: 500,000, a tempo of 120 crotchets a minute, when a file states none. A file played by hand has its notes at any tick, not only on the beats.

## Which Events Does a MIDI File Hold?

| Event | What it says |
|---|---|
| **Note on** | A key struck, its number from 0 to 127 (middle C is 60) and its velocity from 1 to 127; a velocity of 0 means note off |
| **Note off** | The key let go |
| **Program change** | The instrument a channel plays, one of 128 |
| **Control change** | A pedal, a wheel or a knob, such as the sustain pedal |
| **Set tempo** (meta event) | Microseconds to the crotchet from this tick |
| **Time signature** (meta event) | The beats of a bar and their note value, with the MIDI clocks of a metronome click |
| **Key signature** (meta event) | Sharps or flats, from -7 to 7, and major or minor |
| **Track name, text, lyric** (meta events) | Words attached to the track or to a moment of it |

Every channel event belongs to one of 16 channels, so one track can drive several instruments. Two keyboards may name key 60 C4 or C3: the number is fixed, the name is a convention.

## References

<a id="ref-MMA1996a"></a>MIDI Manufacturers Association (1996a). *MIDI 1.0 Detailed Specification*, document version 96.1. The MIDI Association. [midi.org/midi-1-0-detailed-specification](https://midi.org/midi-1-0-detailed-specification)

<a id="ref-MMA1996b"></a>MIDI Manufacturers Association (1996b). *Standard MIDI Files Specification*, Recommended Practice RP-001, version 1.0. The MIDI Association. [midi.org/standard-midi-files-specification](https://midi.org/standard-midi-files-specification)

## See Also
- [Factsheet](factsheet.md) · [Read](read.md) · [Write](write.md)
