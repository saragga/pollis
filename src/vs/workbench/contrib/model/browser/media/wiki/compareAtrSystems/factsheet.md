# Factsheet

The files Compare Text Recognition Systems reads and writes, and the Julia functions it runs: Pollis's own, which run other systems, and those of `Seshat.jl`, which measure them.

## The Files Compare Text Recognition Systems Reads and Writes

| File | Read or Written | Content |
|---|---|---|
| **Another system's transcription** (`.xml` or `.txt`), or a folder of them | Read | By Step 2.1, which is optional: the same pages transcribed by another system, in ALTO or PAGE files or text files named after the page images |
| **Kraken's files** (folder `kraken-7.2`) | Written | By Step 2.1, in the folder of the pages, when Reference Implementation is Kraken 7.2: for each page, the lines BLLA found and CATMuS Medieval 1.6.2 read, both run by Kraken 7.2 (`.kraken.alto.xml`); when Step 7.3 of Transcribe a Document read the benchmark's lines, a copy of each file of the benchmark and what CATMuS Medieval 1.6.2, run by Kraken 7.2, read on its lines (`.kraken-benchmark.alto.xml`), all in ALTO |
| **Systems compared** (`transcription.systems.json`) | Written | By Step 4.1, in the folder of the pages: the character and word error rates of the systems compared, over the pages and over the lines of Step 3.1, with each of those lines and what every system read, shown in Error Rates by System and Line by Line |
| **Line images for the vision-language models** (folder `vision`) | Written | By Step 3.1, in the folder of the pages: the line images (`line-01.png`, ...), `lines.json` (the page and line of each, without its text), `instructions.txt` and `TASK.md` |
| **Readings of the vision-language models** (`readings.<model>.json`, `readings.json`) | Written | In the folder `vision`: by Step 3.2 for each local model, and by the coding agent of Step 3.3 |
| **The agent's instructions** (`agent-instructions.md`) | Written | In the folder `vision`, by Pollis when the coding agent of Step 3.3 starts: its first message and the skill Transcribe Lines, word for word, shown in The Agent's Instructions |

## Julia Functions of Pollis in Compare Text Recognition Systems

`Pollis.atr_systems()` loads the module `ATRSystems`, with the functions that run systems other than `Seshat.jl`: Kraken 7.2 in Python, and vision-language models on this computer or through a coding agent. `using .ATRSystems` then makes them available by name. They need `Seshat.jl`, loaded first.

| Function | What It Gives |
|---|---|
| `kraken_pages(images, folder; format, threads)` | BLLA and CATMuS Medieval 1.6.2, run by Kraken 7.2 in Python, on the page images, writing ALTO files; Kraken 7.2 runs in a Python environment of the user's own, found by `kraken_command`, for Step 2.1, on as many threads as Julia has unless `threads` says otherwise (Kraken's own default is 1) |
| `kraken_command()` | The `kraken` program of the user's own Python environment with Kraken 7.2 (`pip install kraken==7.2`): `ENV["POLLIS_KRAKEN"]`, else the one on the PATH; an error when there is none |
| `kraken_readings(files, folder; format)` | CATMuS Medieval 1.6.2, run by Kraken 7.2, on the lines of the benchmark's ALTO or PAGE files, for Step 2.1 |
| `line_instructions(description; transcription)` | The Instructions to the Model of Step 3.1 when the field is left empty, written from the document's description, as Step 1.1 of Transcribe a Document writes it, (language, script, period, material) and the benchmark's Kind of Transcription |
| `write_line_images(folder, pages; instructions, count)` | A sample of the lines of an authoritative transcription cut out as images, with the instructions every vision-language model receives, for Step 3.1 |
| `line_image_count(folder)`, `show_line_images(lines, folder)` | How many line images Step 3.1 wrote, an error when none; and how many, from how many pages, with the instructions, printed, for Steps 6.2 to 6.4 |
| `vision_read(url, folder)` | The line images of a folder read by a vision-language model behind an OpenAI-compatible API, such as a llama-server of Pollis, for Step 3.2 |
| `line_readings(folder, file)` | The readings of the line images of a folder by page and line, written by a coding agent or by `vision_read`, for Steps 3.2 and 3.3 |
| `show_line_readings(readings, lines, truth)` | The first line images, each with its reading and the benchmark's text, printed, for Steps 3.2 and 3.3 |

## Julia Functions of Seshat.jl in Compare Text Recognition Systems

| Function | What It Gives |
|---|---|
| `transcribed_pages(path)` | The lines of each page of another program's transcription, by the name of its image, for Step 2.1 |
| `page_readings(pages)`, `model_readings(model, pages; base_direction)` | A reading, the text of each line under its page's name: from pages or their ALTO or PAGE files, or read by another recognition model on the lines of the benchmark, for Step 2.1 |
| `add_reading!(readings, line_readings, name, reading)` | A reading added to those compared, in place of one of the same name, and line by line when it read the benchmark's lines, for Steps 2.1, 3.2 and 3.3 |
| `by_line(readings)` | A reading line by line, each line's text under its page's name and number, for Step 3.1 |
| `system_rates(readings, truth)`, `show_rates(rows)` | The character and word error rates of each reading against the benchmark, over the pages, or the lines of Step 3.1, it shares with it, and the table they make, for Step 4.1 |
| `compare_systems(path, systems, truth; line_systems, vision_systems, lines, line_truth)` | The error rates of every system, printed and written to the file of Step 4.1, with, for the lines of Step 3.1, each system's reading |

## See Also
- [Overview](overview.md)
- [Vision-Language Models](vision-language-models.md)
