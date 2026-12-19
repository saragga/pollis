# Overview

## What Fine-Tune a Line Detection Model Does

Fine-Tune a Line Detection Model, in Explore > Automatic Text Transcription, trains a line detection model, the segmentation model that finds the lines of a page, further on pages whose lines and regions were drawn by hand, so that it finds the lines of their hand better. The Default Segmentation Model, BLLA, finds the regions of a page in the same network as its lines, so its regions are trained along with them; a layout analysis model, such as PP-DocLayoutV4, which finds only the regions of a page and their reading order, is not trained here. It works in six steps. Step 1, Training Data, takes the pages with their layout and sets whole pages apart, drawn at random or chosen by hand, for training, validation and the test. Step 2, Base Model, chooses the model the training starts from and how the kinds of lines and regions of the pages are put in its classes. Step 3, Settings, chooses a preset or settings of one's own. Step 4, Training, runs the training in a Julia process of its own and follows it epoch by epoch. Step 5 tests the fine-tuned model on the held-out pages against the base model, and Step 6 saves it where the Transcribe a Document panel finds it. The code of every step runs in the Julia REPL with the package `Seshat.jl`, which reads and trains Kraken's segmentation models in Julia, without Python.

## Why Fine-Tune a Line Detection Model

A segmentation model finds the lines of a page as a map of where each baseline lies, where each line starts and ends, and where each region is. The Default Segmentation Model, Kraken's BLLA ([Kiessling (2020)](#ref-Kie2020a)), was trained on many kinds of pages and finds the lines of most of them, but a manuscript with narrow line spacing, glosses between the lines, wide margins or decorated initials can lead it to join lines, split them, or miss their ends. A few pages of the manuscript with their lines drawn by hand teach the model that layout. A line found whole and with its full outline is a better image for the recognition model, so a better line detection model can also lower the error rates of the transcription. Kraken trains segmentation models this way with its command `ketos segtrain` and the option `-i` ([Kiessling (2019)](#ref-Kie2019a)).

## Training, Validation and Held-Out Pages in Fine-Tune a Line Detection Model

A line detection model learns from whole pages, one page at each step of the training, so Step 1.2 sets whole pages apart, with the function `choose_pages` of `Seshat.jl`. Drawn at Random, the default, draws Validation Pages, 1 by default, and Held-Out Pages, 2 by default, with the Seed, and trains on the others. The validation pages are measured after each epoch, and the epoch with the highest mean IU on them is the model kept: the training never learns from them, but it chooses by them. The held-out pages take no part in the training at all, so that Step 5 can measure the fine-tuned model on pages that neither trained nor chose it; with 0, Step 5 has nothing to test on. Chosen by Hand names the pages of each set, by their names without the extension, separated by commas; Training left empty takes every page in no other set. Step 1.2 prints the pages of each set and writes them to `pages.json`.

## Kinds of Lines and Regions in Fine-Tune a Line Detection Model

Each line and region of an ALTO or PAGE file can have a kind, such as a heading line or a margin zone, and a segmentation model has a class, an output map, for each kind it finds. The Default Segmentation Model has one kind of line, `default`, and one kind of region, `text`. Step 2.3 lists the kinds of the pages, with how many of each. Into the Model's Classes, the default, trains every kind of line as the model's kind of line when it has one only, and every kind of region likewise, as Kraken does with a class mapping that puts several kinds in one class, so that the model keeps finding what Transcribe a Document expects of it. Kept as They Are trains each kind as itself. Kinds Without a Class then decides what happens to a kind the model has no class for: Add a Class for Each gives it a new output map, Only Those of the Pages removes the model's other classes, and Stop ends the training with an error.

## Training a Line Detection Model in a Julia Process of Its Own

Step 4.1, Start, calls `start_training`, which writes the pages of Step 1.2, the base model, the kinds and the settings to the folder `layout-fine-tuning` beside the pages, with a short script, `train.jl`, and starts it in a new Julia process, with as many threads as the computer has cores. The Julia REPL stays free while the training runs, and closing the panel does not stop it. After each epoch, the training process writes `progress.json`, which the table of Step 4.2 follows by itself, and, when the epoch is the best so far, its model, `best.safetensors`. What the process prints goes to `training.log`. Step 4.2 prints the end of `training.log` with `show_training`, and Step 4.3, Stop, interrupts the training at its next page with `stop_training`; the model of the best epoch so far stays in `best.safetensors`, and Steps 5 and 6 can test and save it. Starting again removes the files of the earlier run and starts from the base model.

## Testing the Fine-Tuned Line Detection Model on the Held-Out Pages

Step 5 measures the base model and the model of the best epoch on the held-out pages, with the function `compare_layout_models` of `Seshat.jl`, in two ways. It first gives Kraken's validation metrics of each, against the lines and regions drawn by hand: the mean IU, the pixel accuracy, and the precision, recall and F1 of the baselines found. It then finds the lines of each page with each model, reads them with the same recognition model, chosen under Recognition Model, and measures both readings against the transcription of the pages, with the character error rate (CER) and word error rate (WER), shown side by side in Error Rates by System. A page whose transcription leaves lines empty is left out of the error rates. Last, it prints how many of the transcribed lines each model finds. The results are written to `test.json`.

## Saving the Fine-Tuned Line Detection Model and Using It in Transcription

Step 6 saves the model of the best epoch with `save_best_model` in the folder of models, `models/atr` of the Pollis Cabinet, under the Model Name given in lower case with hyphens, the name Text Recognition Models by Script Type and Transcribe a Document show, as a `.safetensors` file that Kraken also reads, and adds its row to the table of segmentation models of PollisATR, with the Model Code when one is given, a short code of the model's own that Text Recognition Models by Script Type shows after its name. Its metadata records the base model, the training pages and their languages, the classes the model finds, the validation metrics of each epoch, and the label of the training after the base model's label, as `default-segmentation:fine-tuned`. Because it is fine-tuned from a model `Seshat.jl` ports to Julia, PollisATR marks it ported, and the Transcribe a Document panel offers it in Step 3.1, as Fine-Tune a Line Detection Model offers it in Step 2.1, to be fine-tuned again. A model of the same name is never overwritten.

## Fine-Tuning a Line Detection Model in One Call

The function `fine_tune_layout` of `Seshat.jl` runs the steps of the page in one call in the Julia REPL, as `fine_tune` runs those of Fine-Tune a Recognition Model: `fine_tune_layout("path/to/pages")`, or `fine_tune_layout(:leipzig_ms758)` for the example. Its keywords are those of the page: `validation`, `held_out`, `seed` or `sets` for the pages; `model` for the base model; `merge` and `resize` for the kinds; `preset`, `epochs` and `lag` for the length of the training; and `recognition` for the model that reads the lines in the test. It writes its files to the folder `layout-fine-tuning`, saves the model of the best epoch as `model.safetensors`, and returns the fine-tuned model, the report of the epochs and the test.

## References

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

## See Also
- [Factsheet](factsheet.md)
- [Settings](settings.md)
- [Reading the Results](results.md)
