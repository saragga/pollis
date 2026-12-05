# ATR Models: Overview

The ATR Models page, from Explore > Transcription > Browse ATR Models..., lists the models of automatic text recognition (ATR) on this computer, and opens the Transcription panel with the models picked.

## What the ATR Models Page Lists

The ATR Models page lists two kinds of models of automatic text recognition. A segmentation model finds the lines of writing on a page, as the default segmentation model of Kraken does ([Kiessling (2020)](#ref-Kie2020a)). A recognition model reads the text of each line, as CATMuS Medieval does ([Pinche et al. (2026)](#ref-PCVCC...2026a)). Both kinds are saved in the file format of Kraken ([Kiessling (2019)](#ref-Kie2019a)), a `.mlmodel` file, or as `.safetensors` weights, the two formats `Seshat.jl` reads.

The Kind column says which of the two a model is, and Filter by > Kind shows only one kind. The Transcription panel uses one model of each kind: Step 2 the segmentation model, Step 3 the recognition model.

## Where the Models of the ATR Models Page Come From

The rows of the ATR Models page are those of PollisATR, the database of the models of automatic text recognition on this computer, with the published models of `Seshat.jl` not downloaded yet, CATMuS Medieval and the default segmentation model, marked Downloaded When First Used. A model enters PollisATR in three ways:

- **Downloaded**: Zenodo Repository saves a model of Kraken in `models/atr` of the Pollis Cabinet, in a folder named after it, where `Seshat.jl` also downloads its published models, and keeps it in PollisATR at once, with what can be read without loading it: its kind, network, name, languages, script, accuracy and alphabet, from the file and its `metadata.json`, and its authors, licence and page on Zenodo.
- **Loaded**: the Transcription panel keeps every model it loads, with what `Seshat.jl` reads in it, merged with what its download recorded.
- **Found**: a model file in `models/atr` or in the scratch space of `Seshat.jl` that PollisATR lacks, as one copied there by hand, is kept in it when the ATR Models page reads the folders.

## Using a Model in the Transcription Panel

Use in Transcription sets the models ticked in the Transcription panel, at most one recognition model and one segmentation model: in the panel open, else in a new one. A published model of `Seshat.jl` is chosen as the panel's Default Recognition Model, or as Kiessling (2020) for segmentation. Any other model is chosen by Load, with the path of its file written in the field beside it.

Steps 2.1 and 3.1 of the Transcription panel lead back here: Browse ATR Models..., beside the field of Load, opens this page, and Search Zenodo... opens Zenodo Repository.

Open Folder shows the files of the models ticked in their folder. A model marked File Not Found is one PollisATR keeps whose file has been moved or deleted since the Transcription panel loaded it.

## Finding More Models on Zenodo

Find More on Zenodo, at the end of the introduction of the ATR Models page, opens Zenodo Repository on Kraken's community of models, `ocr_models`, where the models of Kraken are published: recognition models for manuscripts and for printed books, in many languages and scripts, and segmentation models. Download Files in Zenodo Repository saves a record's `.mlmodel` files in `models/atr` of the Pollis Cabinet and keeps them in PollisATR, and the ATR Models page lists them the next time it has the focus.

A model trained on printed books, such as CATMuS-Print ([Gabay, Clérice and Reul (2023)](#ref-GCR2023a)), reads printed pages better than a model trained on manuscripts, such as CATMuS Medieval; the Material column says which a model was trained on, Manuscript or Print, when Pollis knows the model or its name says so.

## What the Family of a Model Says

The Family column of the ATR Models page names the kinds of layer of a model's network, read from its VGSL specification, the short notation in which Kraken's files describe their networks. CNN stands for convolutional layers, which find strokes and shapes in the image; LSTM and BiLSTM for long short-term memory layers, which read along the line one way or both ways; GRU and BiGRU for gated recurrent units, a lighter kind of recurrent layer. A recognition model of Kraken is usually CNN + BiLSTM: convolutions that turn the line image into a sequence of columns, then bidirectional LSTM layers that read the sequence, trained with connectionist temporal classification (CTC). The default segmentation model is also CNN + BiLSTM, its LSTM layers run across and down the page. The pointer on the Family gives the whole specification.

## References

<a id="ref-GCR2023a"></a>Gabay, S., Clérice, T. and Reul, C. (2023). OCR17: Ground Truth and Models for 17th c. French Prints (and hopefully more). *Journal of Data Mining and Digital Humanities*, 2023(Dataset). [doi:10.46298/jdmdh.6492](https://doi.org/10.46298/jdmdh.6492)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Factsheet](factsheet.md)
- [Transcription: Overview](../transcription/overview.md)
- [Zenodo Repository: Overview](../zenodo/overview.md)
