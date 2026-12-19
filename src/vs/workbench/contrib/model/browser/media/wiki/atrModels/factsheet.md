# Text Recognition Models by Script Type: Factsheet

The columns, the filters and the details of the Text Recognition Models by Script Type page, and the folders and database it reads, at a glance.

## What Columns Does the Text Recognition Models by Script Type Page Show?

The headings of the columns stand under those of their groups: Model, Training and Accuracy. Source, in no group, stands alone.

| Group | Column | What it gives |
|---|---|---|
| Model | Name | The model's name, a link to the work that documents it when there is one; BLLA for the segmentation model Kraken runs by default; Tesseract Layout Analysis and Tesseract tessdata_best for Tesseract's two rows; the names carry no version of the engine, which the Engine column gives; PP-OCRv6 [Medium] for the recognition model Kraken runs by default |
| Model | Engine | The engine of automatic text recognition the model belongs to, with its newest version: Kraken 7.3 or Tesseract 5.5.5, NDLOCR-Lite, NDLkotenOCR-Lite, PaddleOCR or PyLaia, or Seshat.jl for a model fine-tuned by it |
| Model | Ported | Yes for a model `Seshat.jl` runs in Julia, its results checked against Kraken's: BLLA, CATMuS Medieval 1.6.2, PP-OCRv6 [Medium], CATMuS-Print [Large], BiblIA_01, BiblIAlong02, OpenITI Printed Arabic, and the models `Seshat.jl` fine-tuned from them; against ONNX Runtime's: NDLOCR-Lite and NDLkotenOCR-Lite's two models; against PaddleOCR's: PP-OCRv6_medium_det and PP-OCRv6_medium_rec; against PaddleOCR's and PaddleX's: PP-DocLayoutV4; against PyLaia's: Himanis, and NewsEye Austrian and CASIA-HWDB2, Teklia's PyLaia models of the same network, computed as Himanis is, and the character language models, which `Seshat.jl` reads from their ARPA files; No for the others, which Steps 3.1 and 4.1 of the Transcribe a Document panel load only with Load |
| Model | Task | Line Detection for a model that finds the lines of a page, Recognition for one that reads each line, Layout Analysis for one that finds the regions of a page, their kinds and reading order, as PP-DocLayoutV4 does, Character Language Model for the probability of each character after those before it, which the reading of a recognition model adds to the network's |
| Model | Recognition Model | For a character language model, the recognition model it goes with, as Himanis / HOME-Alcar for Himanis 6-Gram and HOME-Alcar 6-Gram; a dash for any other model |
| Model | Lines As | What a line detection model gives for each line: Baselines, Toplines or Boxes; a dash for a recognition model, a layout analysis model or a character language model |
| Model | Architecture | The kinds of layer of its network, as CNN + BiLSTM, CNN + LSTM for the models of tessdata_best or CNN + Transformer for PP-OCRv6; RT-DETR for PP-DocLayoutV4, a detector of objects whose queries are regions; Rules for Tesseract Layout Analysis; 6-Gram for a character language model of six-grams |
| Model | Fine-Tune | For a model fine-tuned by Seshat.jl, the label given to `fine_tune`, as `:my_fine_tune_01`; a dash for any other model |
| Model | Lexicon | Yes for a model that holds a list of words its reading prefers, as those of tessdata_best do; No for the models Kraken runs; a dash for a line detection or layout analysis model, which reads no text, and for a character language model, which holds no list of words |
| Model | Year | The year of its newest version; for Tesseract's two rows, of Tesseract 5.5.5, though Pollis runs 5.1.0 |
| Model | Programming Language | Python for the models Kraken runs, C++ for those Tesseract runs, Julia for a model fine-tuned by Seshat.jl and for NewsEye Austrian 6-Gram, which Seshat.jl estimated; a dash for Teklia's character language models, whose model cards do not name the software that estimated them |
| Model | Framework | PyTorch for the models Kraken runs, Seshat.jl for a model fine-tuned by it, Own for those of tessdata_best, which Tesseract trains with code of its own; a dash for Tesseract Layout Analysis, which has no network, and for Teklia's character language models |
| Model | Format | mlmodel, Kraken's Core ML format, safetensors, traineddata, Tesseract's, or ARPA, the text format of n-gram language models |
| Model | Weights | The number of its weights, in millions; for a character language model, of its n-grams, each with its probability |
| Model | Size | The size of its file; for Tesseract tessdata_best, the smallest and the largest of its models |
| Training | Corpus | The corpus of transcribed lines it was trained on, or, for a character language model, whose text it was estimated from |
| Training | Material | Manuscript or Print: what the model was trained on, when known |
| Training | Languages | The languages of the lines it was trained on, as text; for tessdata_best, how many languages its models read, a link to the page of Tesseract's documentation that lists them; for PP-OCRv6, how many, a link to its record and listed on the pointer |
| Training | Scripts | The scripts of the lines it was trained on, as Latin; for tessdata_best, how many scripts its models read, a link to the same page; for PP-OCRv6, how many, a link to its record and listed on the pointer |
| Training | Period | The centuries of its training documents, when known |
| Training | Character Set | The number of characters a recognition model can write: letters, signs and digits, or the characters of Chinese, Japanese or Korean; for tessdata_best, the fewest and the most among its models, 69 (Hebrew) to 4,603 (Han, Traditional); for a character language model, the characters it gives the probabilities of |
| Accuracy | Character | The share of characters read right on its validation lines, at the best point of its training; for PP-OCRv6, on its test set, as its record gives it; for a character language model, of its recognition model read with it, as its model card gives it, or, for NewsEye Austrian 6-Gram, as Seshat.jl measured it |
| Accuracy | Word | The share of words read right on the same lines |
| | Source | Zenodo, Kraken, Tesseract, tessdata_best, Hugging Face, GitHub, or Your Own File |

Tesseract Layout Analysis, rules never trained and with no file, shows a dash in Format, Weights and Size and in the columns of Training and Accuracy, its pointer saying why.

Filter by offers Engine, Task, Recognition Model, Lines As, Architecture, Lexicon, Year, Programming Language, Framework, Format, Corpus, Material, Scripts and Source. Search finds the models by their name, file, corpus and languages, so that Castilian, typed in Search, shows the models trained on Castilian lines. Expand, in the first column of a row, shows its details, and Restore Size closes them.

## What the Details of a Model on the Text Recognition Models by Script Type Page Show

Expand, in the first column of a row of the Text Recognition Models by Script Type page, shows the details of a model:

| Detail | What it gives |
|---|---|
| File | The path of the model's file |
| On this computer | Shown only when the file is not there: Downloaded When First Used, for a published model of Seshat.jl or for Tesseract tessdata_best before any of its models is downloaded; Not Downloaded, for PP-OCRv6, which Pollis does not run; or File Not Found |
| VGSL | Its VGSL specification, the layers of its network |
| Trained | When and on what the models of tessdata_best were trained; with what PP-OCRv6 was |
| Models on this computer | For Tesseract, the models of tessdata_best downloaded, as lat or script/Latin |
| Base model | The model it was fine-tuned from, when it was |
| Unicode normalization | The Unicode normalization of the text a recognition model writes |
| Sees the page in | Greyscale, Colour, or Black and White |
| Lines it reads, Lines and regions it finds | The kind of line a recognition model reads; the kinds of line and region a segmentation model finds |
| Checkpoints of its training, Last training loss | How often its training was measured, and its loss at the last measure |
| Authors, Licence | The authors and licence of its record on Zenodo, for a model Zenodo Repository downloaded; the licence where it was published, for a model `Seshat.jl` downloads that is not one of its artifacts, as BiblIA_01 (CC BY-SA 4.0) and BiblIAlong02 (CC BY-NC-SA 4.0, for non-commercial use only) |
| Downloaded | When Zenodo Repository saved it, or when its file was found |
| First loaded, Last loaded | When the Transcribe a Document panel first and last loaded it |
| Published at | The page where it is published |
| Papers | The works that document it, from PollisReferences, their authors cited as in the wikis |

What PollisATR does not keep, for a model the Transcribe a Document panel has not loaded, comes from the models Pollis knows, from the `metadata.json` a model is published with on Zenodo, and from the start of the model's file.

## The Folders and Database the Text Recognition Models by Script Type Page Reads

| Place | What it holds |
|---|---|
| `~/.pollis/atr/PollisATR.duckdb` | The database PollisATR, with the tables `recognition_models` and `segmentation_models`, one row for each model downloaded, loaded or found |
| `models/atr` in the Pollis Cabinet | The models Zenodo Repository and `Seshat.jl` downloaded, each in a folder named after it, as `catmus-print-large`; BLLA in `kiessling-2020` |
| `~/.julia/scratchspaces/c4158f39-fa67-4ebc-83e4-d9175d156aae/models` | The published models `Seshat.jl` downloads outside Pollis, read only when there is no Pollis Cabinet |

The pointer on the count of models, above the table, gives the path of PollisATR. The page reads all three again each time it has the focus, and keeps in PollisATR a model file of the two folders that it lacks.

## See Also
- [Overview](overview.md)
- [Transcription: Factsheet](../transcription/factsheet.md)
