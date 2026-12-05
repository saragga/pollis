# ATR Models: Overview

The ATR Models page, from Explore > Transcription > Browse ATR Models..., lists the models of automatic text recognition (ATR) on this computer and Tesseract's published models.

## What the ATR Models Page Lists

The ATR Models page lists two kinds of models of automatic text recognition. A segmentation model finds the lines of writing on a page, as the default segmentation model of Kraken, BLLA (baseline layout analysis), does ([Kiessling (2020)](#ref-Kie2020a)). A recognition model reads the text of each line, as CATMuS Medieval does ([Pinche et al. (2026)](#ref-PCVCC...2026a)). Both kinds are saved in the file format of Kraken ([Kiessling (2019)](#ref-Kie2019a)), a `.mlmodel` file, or as `.safetensors` weights, the two formats `Seshat.jl` reads.

The Segmentation and Recognition columns say which of the two a model is: a segmentation model has its network in Segmentation and a dash in Recognition, a recognition model the other way round. The Transcription panel uses one model of each kind: Step 2 the segmentation model, Step 3 the recognition model.

## Where the Models of the ATR Models Page Come From

The rows of the ATR Models page are those of PollisATR, the database of the models of automatic text recognition on this computer, with the published models of `Seshat.jl` not downloaded yet, CATMuS Medieval and the default segmentation model, marked Downloaded When First Used. A model enters PollisATR in three ways:

- **Downloaded**: Zenodo Repository saves a model of Kraken in `models/atr` of the Pollis Cabinet, in a folder named after it, where `Seshat.jl` also downloads its published models, and keeps it in PollisATR at once, with what can be read without loading it: its kind, network, name, languages, script, accuracy and alphabet, from the file and its `metadata.json`, and its authors, licence and page on Zenodo.
- **Loaded**: the Transcription panel keeps every model it loads, with what `Seshat.jl` reads in it, merged with what its download recorded.
- **Found**: a model file in `models/atr`, or, without a Pollis Cabinet, in the scratch space of `Seshat.jl`, that PollisATR lacks, as one copied there by hand, is kept in it when the ATR Models page reads the folders.

## Using a Model in the Transcription Panel

Steps 2.1 and 3.1 of the Transcription panel lead back here: Browse ATR Models..., beside the field of Load, opens this page, and Search Zenodo... opens Zenodo Repository.

A model marked File Not Found is one PollisATR keeps whose file has been moved or deleted since the Transcription panel loaded it.

## Finding More Models on Zenodo

Find More on Zenodo, at the end of the introduction of the ATR Models page, opens Zenodo Repository on Kraken's community of models, `ocr_models`, where the models of Kraken are published: recognition models for manuscripts and for printed books, in many languages and scripts, and segmentation models. Download Files in Zenodo Repository saves a record's `.mlmodel` files in `models/atr` of the Pollis Cabinet and keeps them in PollisATR, and the ATR Models page lists them the next time it has the focus.

A model trained on printed books, such as CATMuS-Print ([Gabay, Clérice and Reul (2023)](#ref-GCR2023a)), reads printed pages better than a model trained on manuscripts, such as CATMuS Medieval; the Material column says which a model was trained on, Manuscript or Print, when Pollis knows the model or its name says so.

## What the Segmentation and Recognition Columns Say

The Segmentation and Recognition columns of the ATR Models page name the kinds of layer of a model's network, read from its VGSL specification, the short notation in which Kraken's files describe their networks. CNN stands for convolutional layers, which find strokes and shapes in the image; LSTM and BiLSTM for long short-term memory layers, which read along the line one way or both ways; GRU and BiGRU for gated recurrent units, a lighter kind of recurrent layer. A recognition model of Kraken is usually CNN + BiLSTM: convolutions that turn the line image into a sequence of columns, then bidirectional LSTM layers that read the sequence, trained with connectionist temporal classification (CTC). The default segmentation model is also CNN + BiLSTM, its LSTM layers run across and down the page. The pointer on the network gives the whole specification. Rules, in the Segmentation column, is Tesseract's layout analysis, which finds the columns, blocks and lines of a page by rules with parameters, not by a neural network.

## Tesseract's Models on the ATR Models Page

Tesseract is an engine of optical character recognition that does both steps itself ([Smith (2007)](#ref-Smi2007a)): its layout analysis finds the lines, by rules, and an LSTM network reads each line. The layout analysis finds the tab-stops the page was set with, deduces its columns from them, and orders the regions for reading ([Smith (2009)](#ref-Smi2009a)). The name of a model of Tesseract opens the overview of the engine, Smith (2007). Its models are `.traineddata` files, and the ATR Models page lists Tesseract in one row for the 160 of tessdata_best, its most accurate models: 123 for a language each, such as English or Latin, and 37 for a script each, such as Latin or Cyrillic, which read the languages written in it. The Languages and Scripts columns give their numbers, 123 languages and 37 scripts, each a link to the page of Tesseract's documentation that lists them; Search finds Tesseract by any language or script among them. All were trained on 29 June 2017, for Tesseract 4, on lines rendered in many fonts from the texts of langdata_lstm, so their Material is Print. Their Segmentation is Rules, their Recognition CNN + LSTM, Character Set gives the fewest and the most characters a model can write, from 69 for Hebrew to 4,603 for Traditional Chinese, and Size the smallest and the largest file. The two files of tessdata_best that read no text, `osd.traineddata`, which finds the orientation and script of a page, and `equ.traineddata`, which finds equations, are left out.

The Transcription panel runs Tesseract through `Seshat.jl` and `Tesseract_jll`, and `Seshat.jl` downloads each model of tessdata_best the first time it reads with it, into `models/atr/tesseract` of the Pollis Cabinet. Until then Tesseract is marked Downloaded When First Used; afterwards its details list the Models on This Computer.

## The Lexicon of a Model

The Lexicon column of the ATR Models page says whether a model holds a list of words that its reading prefers. Every model of Tesseract holds one, the words of its language, and Tesseract takes words of one's own as well: a file of words, given with `--user-words`, adds to them, and a list of patterns, given with `--user-patterns`, describes words such as dates or shelf marks; a lexicon of one's own replaces the model's with the training tools `wordlist2dawg` and `combine_tessdata`. A lexicon of Tesseract is a list of whole words, so a dictionary with rules for the forms of words, such as those of Hunspell, must first be expanded into all its forms. A model of Kraken holds no lexicon: it reads each line character by character.

## The Fine-Tune, Programming Language and Framework of a Model

The Fine-Tune column of the ATR Models page gives, for a model fine-tuned by `Seshat.jl`, as the Transcription panel fine-tunes one, the label given to `fine_tune`, as `:my_fine_tune_01`. `Seshat.jl` keeps in the model's file a label made of the label of the model it was fine-tuned from, a colon and that label, and PollisATR records it once the Transcription panel loads the model. Any other model shows a dash, a model fine-tuned by Kraken's own tools too.

The Programming Language and Framework columns name the software that trained a model. Kraken trains its models in Python with PyTorch, and writes them as mlmodel or safetensors files; Tesseract trained its models of tessdata_best with its own tool, `lstmtraining`, in C++, with neural network code of its own, so its Framework is Own; `Seshat.jl` fine-tunes a model in Julia, with layers of its own computed with `NNlib.jl`. Pollis reads every one of them from Julia, whatever trained it: `Seshat.jl` computes Kraken's networks as Kraken does, and runs Tesseract through `Tesseract_jll`.

## The Year of a Model and the Version of Tesseract

The Year column of the ATR Models page gives the year of a model's newest version: 2026 for CATMuS Medieval, whose version 1.6.2 was published on 22 July 2026; 2024 for CATMuS-Print; 2026 for BLLA (Kiessling, 2020), Kraken's default segmentation model, whose newest version is of 21 September 2026, though the work that describes its method is of 2020. For Tesseract, whose models were trained in 2017, the Year is that of its newest version, 5.5.5, published on 26 November 2026.

Pollis runs an older version, Tesseract 5.1.0 of 1 March 2022, as `Tesseract_jll`, the build of Tesseract for Julia, has no later one. Both read the same models of tessdata_best. Tesseract 5.1.0 lacks what came after it: the fix of a regression of its layout analysis since 5.0.0 (in 5.3.3), the PAGE XML output and a better PDF output (5.4), the fixes of 28 security advisories against crafted images and model files (5.5.3 to 5.5.5), and the layout analysis of 5.5.5, which finds more text, inside scan borders, between leaders and at the edges of the image. The pointer on the Year of Tesseract says so.

## References

<a id="ref-GCR2023a"></a>Gabay, S., Clérice, T. and Reul, C. (2023). OCR17: Ground Truth and Models for 17th c. French Prints (and hopefully more). *Journal of Data Mining and Digital Humanities*, 2023(Dataset). [doi:10.46298/jdmdh.6492](https://doi.org/10.46298/jdmdh.6492)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

<a id="ref-Smi2007a"></a>Smith, R. (2007). An Overview of the Tesseract OCR Engine. In *Ninth International Conference on Document Analysis and Recognition (ICDAR 2007)*, 2, 629–633. IEEE. [doi:10.1109/ICDAR.2007.4376991](https://doi.org/10.1109/ICDAR.2007.4376991)

<a id="ref-Smi2009a"></a>Smith, R. W. (2009). Hybrid Page Layout Analysis via Tab-Stop Detection. In *2009 10th International Conference on Document Analysis and Recognition*, 241–245. IEEE. [doi:10.1109/ICDAR.2009.257](https://doi.org/10.1109/ICDAR.2009.257)

## See Also
- [Factsheet](factsheet.md)
- [Transcription: Overview](../transcription/overview.md)
- [Zenodo Repository: Overview](../zenodo/overview.md)
