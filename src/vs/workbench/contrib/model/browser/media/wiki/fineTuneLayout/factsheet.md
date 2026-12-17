# Factsheet

Fine-Tune a Line Detection Model trains segmentation models with `Seshat.jl`, a Julia package for automatic text recognition that reads, runs and trains models in the file format of Kraken, a text recognition engine written in Python ([Kiessling (2019)](#ref-Kie2019a); [Kiessling (2025)](#ref-Kie2025a)).

## The Base Models of Fine-Tune a Line Detection Model

| Base model | Network | Classes |
|---|---|---|
| **Default Segmentation Model**, Kraken's BLLA ([Kiessling (2020)](#ref-Kie2020a)) | Convolutions, then LSTM layers across the rows and the columns of the page, a page image in colour 1,800 pixels high | One kind of line, `default`; one kind of region, `text`; and the start and end of each line |
| **Fine-tuned models** | The network of the model they were fine-tuned from, with a class added for each kind added | Those of the model they were fine-tuned from, and those added |
| **Load** | A `.safetensors` or `.mlmodel` segmentation model in Kraken's format | Its own |

## The Training of a Line Detection Model in Seshat.jl

| Part | As Kraken's `ketos segtrain` |
|---|---|
| **What the model learns to give** | A map for each class: each baseline drawn 8 pixels wide (Line Width), the first and last pixels of each line as its start and end, and each region filled |
| **Loss** | The mean binary cross-entropy of the maps, plus half their soft Dice loss |
| **Steps** | One page at each step, in an order drawn anew each epoch, the gradient clipped to a norm of 1 |
| **Optimiser** | AdamW ([Loshchilov and Hutter (2019)](#ref-LH2019a)), a learning rate of 0.0002 and a weight decay of 0.00001 |
| **Best epoch** | The highest mean IU on the validation pages |
| **Model saved** | A `.safetensors` file, with Kraken's metadata, that Kraken reads |

## The Files of a Training Run in Fine-Tune a Line Detection Model

| File | Written by | Content |
|---|---|---|
| **Pages with their layout** (`.xml`), or a folder of them | Read by Step 1.1 | ALTO or PAGE files, each giving the lines of a page with their baselines and outlines, and its regions, each with its kind; the page image beside the file or in the folder above |
| **Folder** `layout-fine-tuning` | Step 1.1 | Beside the pages: the files of the run below |
| `pages.json` | Step 1.2 | The seed (none for pages chosen by hand), and each page with its set (training, validation or held out) |
| `base.weights.json` | Step 2.2 | The base model's tensors and its row of the table of models |
| `training.jls` | Step 4.1 | The base model's file, the training and validation pages, the kinds and the settings, for the training process |
| `train.jl` | Step 4.1 | The script the training process runs |
| `training.log` | The training process | What it prints: a line for each epoch, and any error |
| `progress.json` | The training process, after each epoch | The state (training, finished, stopped or failed), each epoch's loss, validation metrics, learning rate and seconds, the best epoch, the pages trained and validated on, the classes, and the classes added and removed |
| `best.safetensors` | The training process, after each best epoch | The model of the best epoch so far |
| `test.systems.json` | Step 5 | The error rates of the transcriptions of the lines each model finds on the held-out pages |
| `test.json` | Step 5 | The validation metrics of both models on the held-out pages, their error rates page by page, and the pages left out |
| `tuned.weights.json` | Step 6 | The saved model's tensors and its row of the table of models |
| **Saved model** (`.safetensors`) | Step 6 | In `models/atr` of the Pollis Cabinet, under the Model Name in lower case with hyphens |

## The Example Pages of Fine-Tune a Line Detection Model

Left empty, Pages with Their Layout takes the example: seven pages, folios 228r to 231r, of Leipzig, Universitätsbibliothek, Ms 758, Latin sermons of the 14th century, with their lines, regions and transcription made in eScriptorium by the CREMMA project, from the CREMMA Medieval LAT corpus (CC BY 4.0). The images and the files are downloaded to `data/examples/leipzig_ms758` of the Pollis Cabinet the first time, as for the Transcribe a Document panel. With Chosen by Hand and the boxes left empty, Step 1.2 sets folio 228v for validation and folios 229v and 231r apart for the test.

## Key Functions of Seshat.jl in Fine-Tune a Line Detection Model

| Function | Task |
|---|---|
| `example_document(:leipzig_ms758, folder)` | The example's pages and their files, downloaded the first time |
| `layout_pages(path)` | The ALTO or PAGE files of a folder, in page order, the lines and regions of each with their kinds (`read_layout`), and the folder of the run, for Step 1.1 |
| `choose_pages(pages; validation, held_out, seed, sets, output)` | The pages set apart for training, validation and the test, page names as typed, written to `pages.json`, for Step 1.2 |
| `model_path(name)`, `load_base_segmenter(path; name)` | The file of a published model, downloaded the first time, and the base model read from a file, refused unless it is a segmentation model, with its label |
| `model_record(model; source)`, `write_model_summary(path, model; name, source)` | A model's row of the table of models, and its tensors with that row, for Steps 2.1, 2.2 and 6 |
| `model_merge(model, layouts)`, `show_kinds(layouts; merge)` | Every kind of the pages put in the model's one class of each, and the kinds printed with their counts and classes, for Step 2.3 |
| `fine_tune(model, pages; validation, merge, resize, on_epoch, lora, lora_alpha, lora_targets, ...)` | The training: the model of the best epoch, and a report of the epochs; with `lora`, a rank, the model trained with low-rank adapters (Step 3.3) |
| `save_adapter(folder, lora)`, `load_adapter(model, folder)` | A model's LoRA adapter saved, and an adapter merged into its base model again |
| `start_training(folder, base, pages; validation, ...)`, `show_training(folder)`, `stop_training(folder)` | The training in a Julia process of its own, its log, and its stop, for Steps 4.1 to 4.3 |
| `training_progress(folder)` | A function for `on_epoch` that writes `progress.json` after each epoch and `best.safetensors` after each best one |
| `compare_layout_models(base, tuned, pages; merge, recognition, output, names)` | The two models measured on the held-out pages, for Step 5 |
| `save_best_model(folder, models, name)` | The model of the best epoch saved under a name, for Step 6 |
| `fine_tune_layout(source; ...)` | All the steps in one call |

## References

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-Kie2025a"></a>Kiessling, B. (2025). Version 5 of the Kraken ATR Engine for the Humanities. In *Document Analysis and Recognition – ICDAR 2025*, Lecture Notes in Computer Science, 443–458. Springer Nature Switzerland. [doi:10.1007/978-3-032-04624-6_26](https://doi.org/10.1007/978-3-032-04624-6_26)

<a id="ref-LH2019a"></a>Loshchilov, I. and Hutter, F. (2019). Decoupled Weight Decay Regularization. *International Conference on Learning Representations*. [doi:10.48550/arXiv.1711.05101](https://doi.org/10.48550/arXiv.1711.05101)

## See Also
- [Overview](overview.md)
- [Settings](settings.md)
- [Reading the Results](results.md)
