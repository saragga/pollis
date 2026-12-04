# ATR Models: Factsheet

The columns, the filters and the details of the ATR Models page, and the folders and database it reads, at a glance.

## What Columns Does the ATR Models Page Show?

| Column | What it gives |
|---|---|
| Model | The model's name, as its file records it, else the name of its file |
| Kind | Segmentation, which finds the lines of a page, or Recognition, which reads each line |
| Material | Manuscript or Print: what the model was trained on, when known |
| Languages | The languages of the lines it was trained on, as its file records them |
| Script and Period | The script of its training documents and their centuries, when known |
| Trained On | The dataset it was trained on |
| Accuracy | The share of characters read right on its validation lines, at the best point of its training |
| Size | The size of its file |
| Source | Zenodo, Kraken, or Your Own File |
| On This Computer | Yes, Downloaded When First Used, or File Not Found |

Filter by offers Kind, Material, Languages, Trained On, Source and On This Computer.

## What the Details of a Model on the ATR Models Page Show

Expand, at the start of a row of the ATR Models page, shows the details of a model that PollisATR keeps or that `Seshat.jl` publishes:

| Detail | What it gives |
|---|---|
| File | The path of the model's file |
| Base model | The model it was fine-tuned from, when it was |
| Trained on | The dataset of its training |
| Weights | The number of its weights |
| Unicode normalization | The Unicode normalization of the text a recognition model reads |
| Word accuracy | The share of words read right on its validation lines |
| First loaded, Last loaded | When the Transcription panel first and last loaded it |
| Published at | The page where it is published, for a published model of `Seshat.jl` |
| Papers | The works its file cites, from PollisReferences |

## The Folders and Database the ATR Models Page Reads

| Place | What it holds |
|---|---|
| `~/.pollis/atr/PollisATR.duckdb` | The database PollisATR, with the tables `recognition_models` and `segmentation_models`, one row for each model the Transcription panel loaded |
| `~/.julia/scratchspaces/c4158f39-fa67-4ebc-83e4-d9175d156aae/models` | The published models `Seshat.jl` downloaded |
| `~/.pollis/atr/models` | The model files Zenodo Repository downloaded, each record in a folder of its own |

The pointer on the count of models, above the table, gives the path of PollisATR. The page reads all three again each time it has the focus.

## See Also
- [Overview](overview.md)
- [Transcription: Factsheet](../transcription/factsheet.md)
