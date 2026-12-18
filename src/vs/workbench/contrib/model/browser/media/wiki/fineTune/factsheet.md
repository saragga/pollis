# Factsheet

Fine-Tune a Recognition Model trains recognition models with `Seshat.jl`, a Julia package for automatic text recognition that reads, runs and trains models in the file format of Kraken, a text recognition engine written in Python ([Kiessling (2019)](#ref-Kie2019a); [Kiessling (2025)](#ref-Kie2025a)).

## The Base Models of Fine-Tune a Recognition Model

| Base model | Network | Kraken's defaults for training it |
|---|---|---|
| **Default Recognition Model**, CATMuS Medieval 1.6.2 ([Pinche et al. (2026)](#ref-PCVCC...2026a)) | Four convolutions, three bidirectional LSTM layers, a line image in grey 120 pixels high | AdamW, a learning rate of 0.001, constant, until the validation has not improved for 10 epochs |
| **PP-OCRv6 [Medium]** ([Kiessling (2026)](#ref-Kie2026a)) | A convolutional backbone and a neck of Transformer blocks, a line image in colour 96 pixels high | AdamW+Muon, a learning rate of 0.0005, 1,000 warmup steps and a cosine schedule, 100 epochs in batches of 64 lines |
| **CATMuS-Print [Large]** ([Gabay, Clérice and Reul (2023)](#ref-GCR2023a)) | Convolutions and bidirectional LSTM layers, a line image in grey 120 pixels high | AdamW, a learning rate of 0.001, constant, until the validation has not improved for 10 epochs |
| **PP-OCRv6_medium_rec** ([Zhang et al. (2026)](#ref-ZWLZD...2026a)) | The network of PP-OCRv6 [Medium], a line image in colour 48 pixels high, 18,709 characters | Those of PP-OCRv6 [Medium] |
| **TRIDIS v2** ([Torres Aguilar (2024)](#ref-Tor2024a)), **TrOCR Medieval Base**, **ru-trocr-1700s**, **cyrillic-htr-model** | TrOCR ([Li et al. (2023)](#ref-LLCCL...2023a)): a Vision Transformer encoder of the line image, 384 by 384 pixels, and a Transformer decoder that writes pieces of words | Those of transformers' Trainer: AdamW, a learning rate of 5e-5 falling linearly, 10 epochs at most in batches of 8 lines |
| **cyrillic-large-handwritten** | A DINOv2 encoder and a RoBERTa decoder, trained as a TrOCR model | Those of transformers' Trainer |
| **PaddleOCR-VL-1.8** ([Cui et al. (2026)](#ref-CLZWZ...2026a)) | A vision-language model of 0.9 billion weights: a vision encoder of the image at its own size, a projector, and a decoder that writes tokens | PaddleFormers' with LoRA: AdamW, a learning rate of 5e-4 falling along a cosine to 5e-5, adapters of rank 8, 10 epochs at most in batches of 8 lines |
| **Load** | A `.safetensors` or `.mlmodel` recognition model in Kraken's format, or a TrOCR or PaddleOCR-VL model's folder, by its `config.json` | Those of its kind of network |

## The Files of a Training Run in Fine-Tune a Recognition Model

| File | Written by | Content |
|---|---|---|
| **Transcribed pages** (`.xml`), or a folder of them | Read by Step 1.1 | ALTO or PAGE files, each giving the lines of a page with their outlines and text; the page image beside the file or in the folder above |
| **Wikisource pages** | Step 1.1, with Pages set to Wikisource | In the Folder of Step 1.1: each page's scan, its ALTO file, and `wikisource.toml`, the record of each page's wiki, title, revision, level of proofreading and scanned file, and of the lines kept and left out |
| **Folder** `fine-tuning` | Step 1.1 | Beside the transcribed pages, or in the Folder of the Wikisource pages: the files of the run below |
| `base.weights.json` | Step 2.2 | The base model's tensors and its row of the table of models |
| `lines.json` | Step 1.2 | The seed (none for lines chosen by hand), and each line of the sets: its page, its number on the page and its set (training, validation or held out) |
| `training.jls` | Step 4.1 | The base model's file, the training and validation lines and the settings, for the training process |
| `train.jl` | Step 4.1 | The script the training process runs |
| `training.log` | The training process | What it prints: a line for each epoch, and any error |
| `progress.json` | The training process, after each epoch | The state (training, finished, stopped or failed), each epoch's loss, error rates, learning rate and seconds, the best epoch, the lines trained and validated on, those left out, and the characters added and removed |
| `best.safetensors` | The training process, after each best epoch | The model of the best epoch so far |
| `test.systems.json` | Step 5 | The error rates of the base and fine-tuned models on the held-out lines |
| `tuned.weights.json` | Step 6 | The saved model's tensors and its row of the table of models |
| **Saved model** (`.safetensors`) | Step 6 | In `models/atr` of the Pollis Cabinet, under the Model Name in lower case with hyphens, with its error rates on the held-out lines beside it (`.test.systems.json`); for a model fine-tuned from PP-OCRv6_medium_rec, a folder of that name with `model.safetensors`, `config.json` and `preprocessor_config.json` |

## The Example Pages of Fine-Tune a Recognition Model

Left empty, Transcribed Pages takes the example: seven pages, folios 228r to 231r, of Leipzig, Universitätsbibliothek, Ms 758, Latin sermons of the 14th century, with their transcription made in eScriptorium by the CREMMA project, from the CREMMA Medieval LAT corpus (CC BY 4.0). The images and the transcription are downloaded to `data/examples/leipzig_ms758` of the Pollis Cabinet the first time, as for the Transcribe a Document panel. Step 1.2 draws the lines of the seven pages together, or, with Chosen by Hand and the boxes left empty, sets folio 230r for validation and folios 230v and 231r apart for the test.

## The Wikisource Example of Fine-Tune a Recognition Model

With Pages set to Wikisource and the boxes left empty, Step 1.1 takes pages 30 to 39 of the scan of Mary Shelley's *Frankenstein, or the Modern Prometheus*, in its revised edition of 1831, on the English Wikisource, those proofread or validated, aligned with CATMuS-Print [Large], into `data/manuscripts/wikisource` of the Pollis Cabinet.

## Key Functions of Seshat.jl in Fine-Tune a Recognition Model

| Function | Task |
|---|---|
| `example_document(:leipzig_ms758, folder)` | The example's pages and transcription, downloaded the first time |
| `line_pages(path)` | The ALTO or PAGE files of a folder, in page order, and the folder `fine-tuning` beside them, for Step 1.1 |
| `proofread_pages(host, index; levels)` | The pages of a book on a Wikisource, in the book's order, those of the levels of proofreading given, each with its revision, text and scan, for Step 1.1 |
| `align_wikisource(segmenter, model, pages, folder)` | Each page's scan downloaded, its lines found and given their part of the page's text, in ALTO files, with `wikisource.toml`, for Step 1.1 |
| `draw_lines(pages; validation, held_out, seed, output)`, `choose_lines(pages; validation, held_out, training, output)` | The transcribed lines drawn at random or chosen by hand, the names as typed, each set written to `lines.json`, for Step 1.2 |
| `model_path(name)`, `load_base_recogniser(path; name)` | The file of a published model, downloaded the first time, and the recognition model read from a file, any other kind of model refused, for Step 2.1 |
| `write_model_summary(path, model; name, source)` | A model's tensors and its row of the table of models, for Steps 2.2 and 6 |
| `missing_characters(model, pages)` | The characters of the training texts the model has no label for, for Step 2.3 |
| `start_training(folder, base, lines; validation, ...)` | The training of Step 4.1, in a Julia process of its own: `fine_tune` with `training_progress(folder)`, which writes `progress.json` after each epoch and `best.safetensors` after each best one, a folder `best` for a TrOCR or PaddleOCR-VL model, and `best-adapter` for one trained with LoRA; the settings kept to those of the kind of model by `training_keywords` |
| `fine_tune(model, lines; lora, lora_alpha, lora_targets, encoder, ...)` | The training of Step 4.1, with low-rank adapters (LoRA, [Hu et al. (2022)](#ref-HSWAL...2022a)) of rank `lora` or without (Step 3.5), and of a TrOCR or PaddleOCR-VL model its encoder with its decoder or not (Step 3.4) |
| `save_adapter(folder, lora)`, `load_adapter(model, folder)` | A model's LoRA adapter saved as peft saves one, and an adapter merged into its base model again, of a TrOCR or PaddleOCR-VL model one of peft's too |
| `show_training(folder)`, `stop_training(folder)` | The last lines the training has printed, and the training stopped at its next step, for Steps 4.2 and 4.3 |
| `compare_recognition_models(base, tuned, held_out; names, output)` | The two models on the held-out lines, for Step 5: their error rates, printed and written for Error Rates by System, and the lines read better and worse |
| `best_model_path(run_folder)`, `save_best_model(run_folder, folder, name)` | The model of the best epoch, for Step 5, and saved for Step 6, as `name.safetensors`, for PaddlePaddle's `name/model.safetensors`, and for a TrOCR or PaddleOCR-VL model the folder `name`; a name taken is refused |

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-GCR2023a"></a>Gabay, S., Clérice, T. and Reul, C. (2023). OCR17: Ground Truth and Models for 17th c. French Prints (and hopefully more). *Journal of Data Mining and Digital Humanities*, 2023(Dataset). [doi:10.46298/jdmdh.6492](https://doi.org/10.46298/jdmdh.6492)

<a id="ref-HSWAL...2022a"></a>Hu, E. J., Shen, Y., Wallis, P., Allen-Zhu, Z., Li, Y., Wang, S., Wang, L. and Chen, W. (2022). LoRA: Low-Rank Adaptation of Large Language Models. *International Conference on Learning Representations*. [doi:10.48550/arXiv.2106.09685](https://doi.org/10.48550/arXiv.2106.09685)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2025a"></a>Kiessling, B. (2025). Version 5 of the Kraken ATR Engine for the Humanities. In *Document Analysis and Recognition – ICDAR 2025*, Lecture Notes in Computer Science, 443–458. Springer Nature Switzerland. [doi:10.1007/978-3-032-04624-6_26](https://doi.org/10.1007/978-3-032-04624-6_26)

<a id="ref-Kie2026a"></a>Kiessling, B. (2026). PP-OCRv6 (medium) multilingual handwritten and printed text recognition model. Recognition model trained with Kraken, Apache-2.0. Zenodo. [doi:10.5281/zenodo.21788410](https://doi.org/10.5281/zenodo.21788410)

<a id="ref-LLCCL...2023a"></a>Li, M., Lv, T., Chen, J., Cui, L., Lu, Y., Florencio, D., Zhang, C., Li, Z. and Wei, F. (2023). TrOCR: Transformer-Based Optical Character Recognition with Pre-trained Models. In *Proceedings of the AAAI Conference on Artificial Intelligence*, vol. 37, no. 11, 13094–13102. Association for the Advancement of Artificial Intelligence (AAAI). [doi:10.1609/aaai.v37i11.26538](https://doi.org/10.1609/aaai.v37i11.26538)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Recognition model trained with Kraken, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

<a id="ref-Tor2024a"></a>Torres Aguilar, S. (2024). Handwritten Text Recognition for Historical Documents using Visual Language Models and GANs. Preprint, HAL. [hal-04716654](https://hal.science/hal-04716654)

<a id="ref-ZWLZD...2026a"></a>Zhang, Y., Wang, X., Lin, M., Zhang, Y., Deng, P., Sun, T., Gao, T., Zhang, Z., Liu, J., Zhou, C., Liu, H., Liang, S., Cui, C., Liu, Y., Yu, D. and Ma, Y. (2026). PP-OCRv6: From 1.5M to 34.5M Parameters, Surpassing Billion-Scale VLMs on OCR Tasks. arXiv. [doi:10.48550/arXiv.2606.13108](https://doi.org/10.48550/arXiv.2606.13108)

## See Also
- [Overview](overview.md)
- [Settings](settings.md)
- [Reading the Results](results.md)
