# Overview

## What Fine-Tune a Recognition Model Does

Fine-Tune a Recognition Model, in Explore > Transcription, trains a recognition model further on pages transcribed by hand, so that it reads their hand, their abbreviations and their way of transcribing better. It works in six steps. Step 1, Training Data, takes the transcribed pages and draws their lines at random, or takes them as chosen by hand, into training, validation and held-out lines. Step 2, Base Model, chooses the model the training starts from and lists the characters of the training texts it cannot write. Step 3, Settings, chooses a preset or settings of one's own. Step 4, Training, runs the training in a Julia process of its own and follows it epoch by epoch. Step 5 tests the fine-tuned model on the held-out lines against the base model, and Step 6 saves it where the Transcribe a Document panel finds it. The code of every step runs in the Julia REPL with the package `Seshat.jl`, which reads and trains Kraken's recognition models in Julia, without Python.

## Why Fine-Tune a Recognition Model

A recognition model reads best the kind of writing it was trained on. A model trained on many manuscripts, such as CATMuS Medieval ([Pinche et al. (2026)](#ref-PCVCC...2026a)), trained on the CATMuS Medieval dataset ([Clérice et al. (2024)](#ref-CPVCC...2024a)), reads a new manuscript fairly well, but its errors gather on the letter forms, abbreviations and signs particular to that hand or scribe. A few pages of the same manuscript transcribed by hand are often enough to teach the model those, because the model already knows how to read; the training only adjusts its weights. Fine-tuning starts from the weights of a trained model, where training from scratch starts from random weights and needs far more lines. Kraken, the text recognition engine whose model files `Seshat.jl` reads, trains models this way with its command `ketos train` and the option `--load` ([Kiessling (2019)](#ref-Kie2019a)).

## Training, Validation and Held-Out Lines in Fine-Tune a Recognition Model

Step 1.2 puts the transcribed lines of the pages of Step 1.1 into three sets. Drawn at Random, the default, draws them from all the pages together, with the function `draw_lines` of `Seshat.jl`. Validation Lines (%), 10 by default, is the share read after each epoch, whose character error rate decides which epoch's model is kept: the training never learns from those lines, but it chooses by them. Held-Out Lines (%), 10 by default, is the share that takes no part in the training at all, so that Step 5 can measure the fine-tuned model on lines that neither trained nor chose it; with 0, Step 5 has nothing to test on. The other lines train the model. Only lines with a transcription and an outline are drawn. The Seed starts the draw: the same seed draws the same lines, so two base models or two settings can be compared on the same lines. Step 1.2 prints how many lines each set has and how many held-out lines come from each page, and writes the sets to `lines.json`.

## Choosing the Lines by Hand in Fine-Tune a Recognition Model

Chosen by Hand, in Step 1.2, names the sets with the function `choose_lines` of `Seshat.jl`. Validation, Held Out and Training each take pages and lines separated by commas: a page by its name without the extension, standing for all its transcribed lines; a line as the page's name, a colon and the line's number, as `UBL_Ms758_230r:5`; and lines 5 to 9 as `UBL_Ms758_230r:5-9`. Training left empty takes every transcribed line in no other set. A page or line that is not among the transcribed lines, or a line named in two sets, stops the step with an error that says which. Whole pages held out test the model on pages it was not trained on, where lines drawn at random test it on further lines of the pages it was trained on. With the example and the boxes left empty, folio 230r validates and folios 230v and 231r are held out.

## The Base Model and Its Characters in Fine-Tune a Recognition Model

Step 2.1 offers the recognition models that `Seshat.jl` ports to Julia, the Default Recognition Model (CATMuS Medieval 1.6.2), PP-OCRv6 [Medium] ([Kiessling (2026)](#ref-Kie2026a)), CATMuS-Print [Large] ([Gabay, Clérice and Reul (2023)](#ref-GCR2023a)) and PP-OCRv6_medium_rec, PaddlePaddle's recognition model of PP-OCRv6 for Chinese, Japanese and English ([Zhang et al. (2026)](#ref-ZWLZD...2026a)), then the models fine-tuned from them that PollisATR lists, then Load, for a model file on the computer. Step 2.2, optional, shows the base model's row of the table of models. Step 2.3 lists the characters of the training texts the base model has no label for: a model can only write the characters of its labels. Add a Label for Each gives the model a new output for each, Only Those of the Training Texts keeps only the characters the training texts use, and Stop ends the training with an error.

## Training in a Julia Process of Its Own

Step 4.1, Start, calls `start_training`, which writes the lines of Step 1.2, the base model and the settings to the folder `fine-tuning` beside the pages, with a short script, `train.jl`, and starts it in a new Julia process, with as many threads as the computer has cores. The Julia REPL stays free while the training runs, and closing the panel does not stop it. After each epoch, the training process writes `progress.json`, which the table of Step 4.2 follows by itself, and which `show_training` reads in the REPL, and, when the epoch is the best so far, its model, `best.safetensors`. What the process prints, the line of each epoch and any error, goes to `training.log`. Starting again removes the files of the earlier run and starts from the base model.

## Stopping a Training and the Best Model So Far

Step 4.3, Stop, calls `stop_training`, which interrupts the training process at its next step. The process marks the training stopped in `progress.json` and ends. Because each best epoch's model is written as soon as that epoch ends, the model of the best epoch so far stays in `best.safetensors`, and Steps 5 and 6 can test and save it as they would after a training that finished. A training also ends by itself: after its number of epochs, or, without one, once the validation has not improved for the number of epochs of Patience.

## Testing the Fine-Tuned Model on the Held-Out Lines

Step 5, with `compare_recognition_models`, reads the pages with held-out lines twice, with the base model and with the model of the best epoch, and measures both readings of the held-out lines against their transcription, with the character error rate (CER) and word error rate (WER). The table Error Rates by System shows the two side by side. The step then prints the 10 lines read better and the 10 read worse after the fine-tuning, those whose number of character errors changed most first, each with what the base model read, what the fine-tuned model read and the transcription. Step 5 runs only when it is run, and never starts the training again.

## Saving the Fine-Tuned Model and Using It in Transcription

Step 6 saves the model of the best epoch with `save_best_model` to the folder of models, `models/atr` of the Pollis Cabinet. The Model Name is the name Scripts and ATR Models and Transcribe a Document show, as Ibn Qutayba; the file takes it in lower case with hyphens, as `ibn-qutayba`: a model of Kraken's as a `.safetensors` file; a model fine-tuned from PP-OCRv6_medium_rec in PaddlePaddle's format, a folder of that name holding `model.safetensors`, `config.json` and `preprocessor_config.json`, which PaddleOCR's port to Transformers reads as well. The Model Code, when given, is a short code of the model's own, as IBNQ, which Scripts and ATR Models shows after its name and in its List of Scripts, a click on it opening the model's card; left empty, the model has no code. Step 6 adds its row to the table of recognition models of PollisATR, and copies the error rates of Step 5 beside the model, as `ibn-qutayba.test.systems.json`, which Scripts and ATR Models shows under Held-Out CER. Its metadata records the base model, the training pages and their languages, and the label of the training after the base model's label, as `catmus-medieval-1.6.2:fine-tuned`. Because it is fine-tuned from a model `Seshat.jl` ports to Julia, PollisATR marks it ported, and the Transcribe a Document panel offers it in Step 4.1, as Fine-Tune a Recognition Model offers it in Step 2.1, to be fine-tuned again. A model of the same name is never overwritten.

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-GCR2023a"></a>Gabay, S., Clérice, T. and Reul, C. (2023). OCR17: Ground Truth and Models for 17th c. French Prints (and hopefully more). *Journal of Data Mining and Digital Humanities*, 2023(Dataset). [doi:10.46298/jdmdh.6492](https://doi.org/10.46298/jdmdh.6492)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2026a"></a>Kiessling, B. (2026). PP-OCRv6 (medium) multilingual handwritten and printed text recognition model. Recognition model trained with Kraken, Apache-2.0. Zenodo. [doi:10.5281/zenodo.21788410](https://doi.org/10.5281/zenodo.21788410)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Recognition model trained with Kraken, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

<a id="ref-ZWLZD...2026a"></a>Zhang, Y., Wang, X., Lin, M., Zhang, Y., Deng, P., Sun, T., Gao, T., Zhang, Z., Liu, J., Zhou, C., Liu, H., Liang, S., Cui, C., Liu, Y., Yu, D. and Ma, Y. (2026). PP-OCRv6: From 1.5M to 34.5M Parameters, Surpassing Billion-Scale VLMs on OCR Tasks. arXiv. [doi:10.48550/arXiv.2606.13108](https://doi.org/10.48550/arXiv.2606.13108)

## See Also
- [Factsheet](factsheet.md)
- [Settings](settings.md)
- [Reading the Results](results.md)
