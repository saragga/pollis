# ATR Models: Factsheet

The columns, the filters and the details of the ATR Models page, and the folders and database it reads, at a glance.

## What Columns Does the ATR Models Page Show?

The headings of the columns stand under those of their groups: Model, Training and Accuracy. Source, in no group, stands alone.

| Group | Column | What it gives |
|---|---|---|
| Model | Name | The model's name, a link to the work that documents it when there is one; BLLA (Kiessling, 2020) for Kraken's default segmentation model |
| Model | Fine-Tune | For a model fine-tuned by Seshat.jl, the label given to `fine_tune`, as `:my_fine_tune_01`; a dash for any other model |
| Model | Segmentation | How it finds the lines of a page: the network of a segmentation model, as CNN + BiLSTM; Rules for Tesseract's layout analysis; a dash for a recognition model |
| Model | Recognition | How it reads each line: the network of a recognition model, as CNN + BiLSTM or, for Tesseract, CNN + LSTM; a dash for a segmentation model |
| Model | Lexicon | Yes for a model that holds a list of words its reading prefers, as Tesseract's do; No for Kraken's |
| Model | Year | The year of its newest version; for Tesseract, of Tesseract 5.5.5, though Pollis runs 5.1.0 |
| Model | Programming Language | Python for Kraken's models, C++ for Tesseract's, Julia for a model fine-tuned by Seshat.jl |
| Model | Framework | PyTorch for Kraken's models, Seshat.jl for a model fine-tuned by it, Own for Tesseract's, which Tesseract trains with code of its own |
| Model | Format | mlmodel, Kraken's Core ML format, safetensors, or traineddata, Tesseract's |
| Model | Weights | The number of its weights, in millions |
| Model | Size | The size of its file; for Tesseract, the smallest and the largest of its models |
| Training | Corpus | The corpus of transcribed lines it was trained on |
| Training | Material | Manuscript or Print: what the model was trained on, when known |
| Training | Languages | The languages of the lines it was trained on, as text; for Tesseract, how many languages its models read, a link to the page of Tesseract's documentation that lists them |
| Training | Scripts | The scripts of the lines it was trained on, as Latin; for Tesseract, how many scripts its models read, a link to the same page |
| Training | Period | The centuries of its training documents, when known |
| Training | Character Set | The number of characters a recognition model can write: letters, signs and digits, or the characters of Chinese, Japanese or Korean; for Tesseract, the fewest and the most among its models |
| Accuracy | Character | The share of characters read right on its validation lines, at the best point of its training |
| Accuracy | Word | The share of words read right on the same lines |
| | Source | Zenodo, Kraken, tessdata_best, or Your Own File |

Filter by offers Segmentation, Recognition, Lexicon, Year, Programming Language, Framework, Format, Corpus, Material, Scripts and Source. Search finds the models by their name, file, corpus and languages, so that Castilian, typed in Search, shows the models trained on Castilian lines. The tick boxes of the rows stand under the heading Select. Expand, under the tick of a row, shows its details, and Restore Size closes them.

## What the Details of a Model on the ATR Models Page Show

Expand, under the tick of a row of the ATR Models page, shows the details of a model:

| Detail | What it gives |
|---|---|
| File | The path of the model's file |
| On this computer | Shown only when the file is not there: Downloaded When First Used, for a published model of Seshat.jl or for Tesseract before any of its models is downloaded; or File Not Found |
| VGSL | Its VGSL specification, the layers of its network |
| Trained | When and on what Tesseract's models were trained |
| Models on this computer | For Tesseract, the models of tessdata_best downloaded, as lat or script/Latin |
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
| `models/atr` in the Pollis Cabinet | The models Zenodo Repository and `Seshat.jl` downloaded, each in a folder named after it, as `catmus-print-large`; BLLA (Kiessling, 2020) in `kiessling-2020` |
| `~/.julia/scratchspaces/c4158f39-fa67-4ebc-83e4-d9175d156aae/models` | The published models `Seshat.jl` downloads outside Pollis, read only when there is no Pollis Cabinet |

The pointer on the count of models, above the table, gives the path of PollisATR. The page reads all three again each time it has the focus, and keeps in PollisATR a model file of the two folders that it lacks.

## See Also
- [Overview](overview.md)
- [Transcription: Factsheet](../transcription/factsheet.md)
