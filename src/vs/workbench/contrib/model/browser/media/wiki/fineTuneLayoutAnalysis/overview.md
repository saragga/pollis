# Overview

## What Fine-Tune a Layout Analysis Model Does

Fine-Tune a Layout Analysis Model, in Explore > Transcription, trains a layout analysis model further on pages whose regions were drawn by hand, each of a kind, in their reading order, so that it finds the regions of such pages better. The model is PP-DocLayoutV4, the layout analysis model of PaddleOCR-VL-1.8 ([Cui et al. (2026)](#ref-CLZWZ...2026a)), which finds the regions of a page among 25 kinds, each a box of four corners, and the order to read them in. The page works in six steps. Step 1, Training Data, takes the pages with their regions and sets whole pages apart for training, validation and the test. Step 2, Base Model, chooses the model the training starts from and how the kinds of region of the pages are put in its kinds. Step 3, Settings, sets the length of the training and the label of the model. Step 4, Training, runs the training in a Julia process of its own and follows it epoch by epoch. Step 5 tests the fine-tuned model on the held-out pages against the base model, and Step 6 saves it. The code of every step runs in the Julia REPL with the package `Seshat.jl`, which runs and trains PP-DocLayoutV4 in Julia, without Python.

## Why Fine-Tune a Layout Analysis Model

PP-DocLayoutV4 finds the kinds of region it was trained to find, on the kinds of page it was trained on. A page whose layout differs from those, such as a commentary set around the text, catchwords at the foot of the page or numbers in the margin, can lead it to miss regions, join them, give them the wrong kind, or read them in the wrong order, and a kind of region the pages have, such as the catchword, may be none of its 25. A few pages of the same book or collection, with their regions drawn by hand, teach the model that layout. The regions found decide what is read and in what order: a model that finds the columns, notes and titles of a page well gives the recognition model whole blocks of writing, and the transcription its order.

## Pages with Their Regions in Fine-Tune a Layout Analysis Model

Step 1.1 reads ALTO or PAGE files, each beside or one folder below its page image, with the function `layout_pages` of `Seshat.jl`. Each region with an outline is read with its kind: in ALTO, the label of the tag the region refers to; in PAGE, the region's `type`, or the `structure` of its `custom` attribute; an ALTO block of no kind is `text`. Its outline becomes the quadrilateral of least area around it, its corners from the top left clockwise, as the model predicts a region. The reading order is that of a PAGE file's `ReadingOrder`, a region it leaves out being outside the order; without one, as in ALTO, it is the order of the regions in the file. The lines of the pages are not used. The run keeps its files in the folder `doclayout-fine-tuning` beside the pages.

## Training, Validation and Held-Out Pages in Fine-Tune a Layout Analysis Model

A layout analysis model learns from whole pages, so Step 1.2 sets whole pages apart, with the function `choose_pages` of `Seshat.jl`. Drawn at Random, the default, draws Validation Pages, 1 by default, and Held-Out Pages, 2 by default, with the Seed, and trains on the others. The validation pages are measured after each epoch, and the epoch with the highest mean average precision on them is the model kept: the training never learns from them, but it chooses by them. The held-out pages take no part in the training at all, so that Step 5 can measure the fine-tuned model on pages that neither trained nor chose it; with 0, Step 5 has nothing to test on. Chosen by Hand names the pages of each set, by their names without the extension, separated by commas. Step 1.2 prints the pages of each set and writes them to `pages.json`.

## Kinds of Region in Fine-Tune a Layout Analysis Model

PP-DocLayoutV4 finds 25 kinds of region, among them `text`, `paragraph_title`, `doc_title`, `header`, `footer`, `number`, `footnote`, `aside_text`, `image`, `table` and `content`. A kind of the pages with the name of one of the model's is trained as that kind. Kinds, in Step 2.3, puts the other kinds of the pages in the model's, one pair to a line or separated by commas, as `MainZone = text` or `Page Number = number`, read by the function `parse_kinds`. A kind left is handled by Kinds the Model Lacks: Add a Kind for Each gives the model a new kind for it, an output added to each of its heads of kinds, its weights drawn at random and its bias set so that it starts rare, as PaddleDetection starts a head of kinds; Stop ends the training with an error. Step 2.3 prints each kind of the pages, how many regions it has, and what it is trained as, with `show_region_kinds`.

## Training a Layout Analysis Model in a Julia Process of Its Own

Step 4.1, Start, calls `start_training`, which writes the pages of Step 1.2, the base model, the kinds and the settings to the folder `doclayout-fine-tuning`, with a short script, `train.jl`, and starts it in a new Julia process. The Julia REPL stays free while the training runs, and closing the panel does not stop it. The training first reads every training and validation page through the backbone and encoder of the model, which are not trained, and keeps what the decoder reads of each page on disk in a temporary folder, 6.4 MiB a page, removed when the training ends. After each epoch, the training process writes `progress.json`, which the table of Step 4.2 follows by itself, and, when the epoch is the best so far, its model, the folder `best`. Step 4.3, Stop, interrupts the training at its next batch with `stop_training`; the model of the best epoch so far stays in `best`.

## Testing the Fine-Tuned Layout Analysis Model on the Held-Out Pages

Step 5 measures the base model and the model of the best epoch on the held-out pages, with the function `compare_doclayout_models` of `Seshat.jl`, in two ways. It first gives the mean average precision of the regions each model finds, as the COCO benchmark measures the boxes of a detector ([Lin et al. (2014)](#ref-LMBHP...2014a)): over all kinds, at overlaps of 0.50 to 0.95 and at 0.50, and for each kind of the pages. It then gives how far the order of the regions each model finds is from the pages' reading order, the kinds the model keeps out of its reading order, such as headers, footnotes and images, left out. The kinds of the held-out pages are put in the model's as in Step 2.3. The pages are measured one at a time, and the results of the pages measured so far are written to `test.txt` and `test.json` in the folder of the run after each page, so that a test stopped before its end keeps them; at the end, the results are shown under the step.

## Saving the Fine-Tuned Layout Analysis Model

Step 6 saves the model of the best epoch with `save_best_model` in the folder of models, `models/atr` of the Pollis Cabinet, under the Model Name given in lower case with hyphens, as a folder in the form PaddlePaddle publishes PP-DocLayoutV4: its weights, `model.safetensors`, and its configuration, `config.json`, with its kinds. The heads of kinds and reading order of the decoder's five other layers are kept in it, so that the model can be fine-tuned again. Step 6 adds the model's row to the table of segmentation models of PollisATR, with the Model Code when one is given. Its metadata records the base model, the folder of the training pages, their languages, and the label of the training after the base model's label, as `pp-doclayoutv4:fine-tuned`. Step 2.1 of this page then offers the model, to be fine-tuned again, and so do the Layout Phases of Transcribe a Document and Parse a Document. A model of the same name is never overwritten.

## Fine-Tuning a Layout Analysis Model in One Call

The function `fine_tune_doclayout` of `Seshat.jl` runs the steps of the page in one call in the Julia REPL, as `fine_tune_layout` runs those of Fine-Tune a Line Detection Model: `fine_tune_doclayout("path/to/pages"; kinds = Dict("Main" => "text"), new_kinds = :add)`. Its keywords are those of the page: `validation`, `held_out`, `seed` or `sets` for the pages; `model` for the base model; `kinds` and `new_kinds` for the kinds of region; `epochs` and `lag` for the length of the training; and those of `fine_tune`, such as `learning_rate`, `batch_size`, `label` and `languages`. It writes its files to the folder `doclayout-fine-tuning`, saves the model of the best epoch to the folder `model` there, and returns the fine-tuned model, the report of the epochs and the test.

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-LMBHP...2014a"></a>Lin, T.-Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., Dollár, P. and Zitnick, C. L. (2014). Microsoft COCO: Common Objects in Context. In *Computer Vision – ECCV 2014*, Lecture Notes in Computer Science 8693, 740–755. Springer International Publishing. [doi:10.1007/978-3-319-10602-1_48](https://doi.org/10.1007/978-3-319-10602-1_48)

## See Also
- [Factsheet](factsheet.md)
- [Reading the Results](results.md)
