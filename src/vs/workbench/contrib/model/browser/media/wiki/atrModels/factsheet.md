# ATR Models: Factsheet

The columns, the filters and the details of the ATR Models page, and the folders and database it reads, at a glance.

## What Columns Does the ATR Models Page Show?

The headings of the columns stand under those of their groups: Model, Training and Accuracy. Source, in no group, stands alone.

| Group | Column | What it gives |
|---|---|---|
| Model | Name | The model's name, a link to the work that documents it when there is one; Kiessling (2020) for Kraken's default segmentation model |
| Model | Kind | Segmentation, which finds the lines of a page, or Recognition, which reads each line |
| Model | Family | The kinds of layer of its network, as CNN + BiLSTM, read from its VGSL specification |
| Model | Format | mlmodel, Kraken's Core ML format, or safetensors |
| Model | Weights | The number of its weights, in millions |
| Model | Size | The size of its file |
| Training | Corpus | The corpus of transcribed lines it was trained on |
| Training | Material | Manuscript or Print: what the model was trained on, when known |
| Training | Languages | The languages of the lines it was trained on, as text |
| Training | Period | The centuries of its training documents, when known |
| Training | Alphabet | The number of characters a recognition model can write |
| Accuracy | Character | The share of characters read right on its validation lines, at the best point of its training |
| Accuracy | Word | The share of words read right on the same lines |
| | Source | Zenodo, Kraken, or Your Own File |

Filter by offers Kind, Family, Format, Corpus, Material and Source. Search finds the models by their name, file, corpus and languages, so that Castilian, typed in Search, shows the models trained on Castilian lines. The tick boxes of the rows, under the heading Select, pick the models for Use in Transcription and Open Folder. Expand, at the end of a row, shows its details.

## What the Details of a Model on the ATR Models Page Show

Expand, at the end of a row of the ATR Models page, shows the details of a model:

| Detail | What it gives |
|---|---|
| File | The path of the model's file |
| On this computer | Shown only when the file is not there: Downloaded When First Used, for a published model of Seshat.jl, or File Not Found |
| VGSL | Its VGSL specification, the layers of its network |
| Base model | The model it was fine-tuned from, when it was |
| Unicode normalization | The Unicode normalization of the text a recognition model writes |
| Sees the page in | Greyscale, Colour, or Black and White |
| Lines it reads, Lines and regions it finds | The kind of line a recognition model reads; the kinds of line and region a segmentation model finds |
| Checkpoints of its training, Last training loss | How often its training was measured, and its loss at the last measure |
| Authors, Licence | The authors and licence of its record on Zenodo, for a model Zenodo Repository downloaded |
| Downloaded | When Zenodo Repository saved it, or when its file was found |
| First loaded, Last loaded | When the Transcription panel first and last loaded it |
| Published at | The page where it is published |
| Papers | The works that document it, from PollisReferences, their authors cited as in the wikis |

What PollisATR does not keep, for a model the Transcription panel has not loaded, comes from the models Pollis knows, from the `metadata.json` Kraken's models are published with, and from the start of the model's file.

## The Folders and Database the ATR Models Page Reads

| Place | What it holds |
|---|---|
| `~/.pollis/atr/PollisATR.duckdb` | The database PollisATR, with the tables `recognition_models` and `segmentation_models`, one row for each model downloaded, loaded or found |
| `models/atr` in the Pollis Cabinet | The models Zenodo Repository and `Seshat.jl` downloaded, each in a folder named after it, as `catmus-print-large` or `kiessling-2020` |
| `~/.julia/scratchspaces/c4158f39-fa67-4ebc-83e4-d9175d156aae/models` | The published models `Seshat.jl` downloaded outside Pollis, or before it downloaded them into the Pollis Cabinet |

The pointer on the count of models, above the table, gives the path of PollisATR. The page reads all three again each time it has the focus, and keeps in PollisATR a model file of the two folders that it lacks.

## See Also
- [Overview](overview.md)
- [Transcription: Factsheet](../transcription/factsheet.md)
