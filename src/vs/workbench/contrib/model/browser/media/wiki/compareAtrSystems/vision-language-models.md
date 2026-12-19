# Vision-Language Models

A vision-language model reads a line of writing from its image and a written instruction, without having been trained on the document's script. Compare Text Recognition Systems measures such models on a sample of the benchmark's lines, beside the systems trained for text recognition.

## What a Vision-Language Model Is Given in Compare Text Recognition Systems

`write_line_images` draws a sample of the lines of the transcription benchmark at random and cuts each out of its page as an image, the rectangle around its outline. Beside the images it writes `lines.json`, the page and line of each without its text; `instructions.txt`, the one text every model receives with each image; and `TASK.md`, the same for a coding agent. `vision_read` sends each image with the instructions, and nothing else, to a model behind an OpenAI-compatible API, such as a llama-server that runs a model on this computer. A coding agent reads the images itself and writes `readings.json`. `line_readings` reads either back, line by line, so that the readings are measured with `error_rates` of `Seshat.jl`. The rectangle around a line may also hold parts of the lines above and below it.

## Three Frontier Models on the Leipzig Example

On the example of Transcribe a Document, Leipzig, Universitätsbibliothek, Ms 758, 40 lines were drawn (seed 1) from the 223 lines of folios 228r to 230v, and read on 3 December 2026 by three Claude models through Claude Code 2.1.332, each in its own folder, allowed only to read and write files, at the effort of the Claude Code settings: high for Opus 5.5, medium for the others. The instructions were: "This image is one line of writing from a medieval Latin manuscript. Transcribe it diplomatically: write the letters as they stand, keep each abbreviation with its sign as written, and neither expand nor correct anything. Answer with the text of the line only, in plain text, without LaTeX or other markup." CATMuS Medieval 1.6.2 read the same lines from the outlines of the authoritative transcription. The table gives each reading's character error rate (CER) and word error rate (WER) on those lines. The model ids and the tokens, time and cost are those Claude Code reported.

| Reading | Claude Code | Effort | CER | WER | Tokens In | Tokens Out | Time (s) | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| CATMuS Medieval 1.6.2 | – | – | 1.8% | 10.2% | – | – | – | – |
| Fable 5.2 (`claude-fable-5-2`) | 2.1.332 | medium | 5.5% | 24.4% | 436,057 | 10,990 | 116.9 | 1.549 |
| Sonnet 5.5 (`claude-sonnet-5-5`) | 2.1.332 | medium | 7.6% | 38.0% | 473,199 | 12,731 | 104.6 | 0.421 |
| Opus 5.5 (`claude-opus-5-5`) | 2.1.332 | high | 9.8% | 40.1% | 1,020,575 | 18,561 | 203.8 | 1.131 |

Tokens In counts new input, cache written and cache read together: Fable 5.2 20, 64,696 and 371,341; Sonnet 5.5 22, 63,199 and 409,978; Opus 5.5 46, 71,237 and 949,292. Opus 5.5 ran at a higher effort than the other two, so the three differ in more than the model.

## CATMuS Medieval's Rates on the Leipzig Example

The pages of the Leipzig example come from CREMMA Medieval LAT, and CREMMA Medieval LAT is part of the training data of CATMuS Medieval. The model has most likely seen these very lines, with their transcriptions, while it was trained: its character error rate of 1.8% and word error rate of 10.2% measure how well it remembers its training data, not how well it reads an unseen manuscript, and cannot be set beside the rates of the vision-language models. On the unseen test pages of the ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition ([Clérice and Kiessling (2026)](#ref-CK2026a)), CATMuS Medieval 1.6 had character error rates of 9.30%, 7.92% and 25.92% on its three tasks.

## Where the Errors of the Vision-Language Models Come From

Much of the error rates of the vision-language models on the Leipzig example comes from the characters they chose, not from what they read. The authoritative transcription follows the CATMuS guidelines, with a tilde for the general sign of abbreviation (scẽ), where the models wrote a macron (scē), and a round s where Opus 5.5 kept the long s (ſancta).

## What the Coding Agent Is Given: the Skill Transcribe Lines

Frontier Vision-Language Models (Step 3.3) starts the coding agent of Compose > Coding Agents, on the model of the Strong tier of Model Routing, in the folder `vision`. Besides its own system prompt, the agent is given its first message, "Read the skill <the skill's file> and follow its instructions in this folder, <the folder>.", and the skill Transcribe Lines of the Pollis Agents plugin, which sends it to the folder's `TASK.md`: the Instructions to the Model and the list of the line images. The skill tells the agent to read each image itself, with no OCR, script or other model; to follow the instructions of `TASK.md` and nothing else; to stay in its folder and not look for a transcription of the document; to write one line of text for each image, `""` for a line it cannot read, never skipping an image; and to write `readings.json`, checked by reading it back. The Agent's Instructions shows both, word for word, once the agent has started.

## References

<a id="ref-CK2026a"></a>Clérice, T. and Kiessling, B. (2026). ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition. Test set with its transcriptions, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.19884972](https://doi.org/10.5281/zenodo.19884972)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
