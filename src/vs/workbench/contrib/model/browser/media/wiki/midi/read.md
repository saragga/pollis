# Read

The Read tab of the MIDI Files panel reads a MIDI file with MIDI.jl ([Datseris and Hobson (2019)](#ref-DH2019a)) and gives `midi`, the file itself, and `notes`, one row for every note of every track.

## What Does the Read Tab Give?

`notes` is a Tables.jl table, a named tuple of columns of equal length:

| Column | What it holds |
|---|---|
| `track`, `name` | The track's number and its name, from its track name event |
| `pitch`, `note` | The key's number, 60 for middle C, and its name, as `C4` |
| `velocity` | How hard the key was struck, from 1 to 127 |
| `channel` | The channel, from 1 to 16, as programs number them |
| `onset`, `duration` | When the note starts and how long it lasts, in crotchets, as exact fractions of the file's ticks |
| `time`, `held` | When the note starts and how long it is held, in seconds, following every tempo of the file |

The rows come track by track, each track's notes in the order they start.

## How Does MIDI.jl Find the Notes of a Track?

A MIDI file stores no notes, only events: a key struck (note on) and, later, the same key let go (note off, or a note on of velocity 0). MIDI.jl's `getnotes` walks a track from its start, adds up the delta times, and for each note on finds the first note off of the same key after it; the ticks between them are the note's duration. A key struck twice before its first note off gives two notes that both end at that note off. The sustain pedal is an event of its own, a control change, and does not lengthen the notes `getnotes` gives.

## How Are Ticks Turned into Seconds?

The ticks of a file become seconds through its tempos, the set tempo events of the first track, each in microseconds to the crotchet ([MIDI Manufacturers Association (1996b)](#ref-MMA1996b)). MIDI.jl's `tempochanges` lists them as the tick and the crotchets a minute of each, and `metric_time` adds up, tempo by tempo, the milliseconds before a note; the Read tab divides by 1,000. A file that changes tempo often, as one recorded with a click following the player, gives notes whose crotchets and seconds do not keep the same ratio.

## References

<a id="ref-DH2019a"></a>Datseris, G. and Hobson, J. (2019). MIDI.jl: Simple and intuitive handling of MIDI data. *Journal of Open Source Software* 4(35), 1166. [doi:10.21105/joss.01166](https://doi.org/10.21105/joss.01166)

<a id="ref-MMA1996b"></a>MIDI Manufacturers Association (1996b). *Standard MIDI Files Specification*, Recommended Practice RP-001, version 1.0. The MIDI Association. [midi.org/standard-midi-files-specification](https://midi.org/standard-midi-files-specification)

## See Also
- [Write](write.md) · [From MusicXML](from-musicxml.md) · [File Format](file-format.md)
