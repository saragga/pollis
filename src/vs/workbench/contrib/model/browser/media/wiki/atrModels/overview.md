# ATR Models: Overview

The ATR Models page, from Explore > Transcription > Browse ATR Models..., lists the models of automatic text recognition (ATR) on this computer, and opens the Transcription panel with the models picked.

## What the ATR Models Page Lists

The ATR Models page lists two kinds of models of automatic text recognition. A segmentation model finds the lines of writing on a page, as the default segmentation model of Kraken does ([Kiessling (2020)](#ref-Kie2020a)). A recognition model reads the text of each line, as CATMuS Medieval does ([Pinche et al. (2026)](#ref-PCVCC...2026a)). Both kinds are saved in the file format of Kraken ([Kiessling (2019)](#ref-Kie2019a)), a `.mlmodel` file, or as `.safetensors` weights, the two formats `Seshat.jl` reads.

The Kind column says which of the two a model is, and Filter by > Kind shows only one kind. The Transcription panel uses one model of each kind: Step 2 the segmentation model, Step 3 the recognition model.

## Where the Models of the ATR Models Page Come From

The ATR Models page gathers its rows from four places:

- **PollisATR**, the database where the Transcription panel keeps every model it loads, with what the model's file records: its name, languages, training data, papers and accuracy.
- **The folder of models of `Seshat.jl`**, where `Seshat.jl` downloads its published models the first time they are used.
- **`~/.pollis/atr/models`**, where Zenodo Repository saves the model files it downloads, each record in a folder of its own.
- **The published models of `Seshat.jl`** not downloaded yet, CATMuS Medieval and the default segmentation model, marked Downloaded When First Used.

A model file that PollisATR does not keep yet has its kind read from its name, until the Transcription panel loads it; the pointer on its Kind says so.

## Using a Model in the Transcription Panel

Use in Transcription opens the Transcription panel with the models ticked, at most one recognition model and one segmentation model. A published model of `Seshat.jl` is chosen as the panel's Default Recognition Model or Default Segmentation Model. Any other model is chosen by Import, with the path of its file written in the field beside it.

Open Folder shows the files of the models ticked in their folder. A model marked File Not Found is one PollisATR keeps whose file has been moved or deleted since the Transcription panel loaded it.

## Finding More Models on Zenodo

Find More on Zenodo, at the end of the introduction of the ATR Models page, opens Zenodo Repository on Kraken's community of models, `ocr_models`, where the models of Kraken are published: recognition models for manuscripts and for printed books, in many languages and scripts, and segmentation models. Download Files in Zenodo Repository saves a record's `.mlmodel` files in `~/.pollis/atr/models`, and the ATR Models page lists them the next time it has the focus.

A model trained on printed books, such as those of the CATMuS Print family, reads printed pages better than a model trained on manuscripts; the Material column says which a model was trained on when its name or Seshat.jl records it.

## References

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Factsheet](factsheet.md)
- [Transcription: Overview](../transcription/overview.md)
- [Zenodo Repository: Overview](../zenodo/overview.md)
