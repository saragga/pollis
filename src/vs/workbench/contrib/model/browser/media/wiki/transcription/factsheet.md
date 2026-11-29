# Factsheet

The Transcription panel reads manuscript pages with HistoricalATR.jl, a Julia package for automatic text recognition that reads the segmentation and recognition models of Kraken.

## The Recognition Model CATMuS Medieval 1.6.2

| Item | CATMuS Medieval 1.6.2 |
|---|---|
| **Authors** | Pinche, Clérice and 12 coauthors ([2026](#ref-PCVCC...2026a)) |
| **Published on** | Zenodo, [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839) |
| **Licence** | Creative Commons Attribution 4.0 (CC BY 4.0) |
| **Kind of model** | Kraken recognition model, a file of 16 MB (`catmus-medieval-1.6.0.mlmodel`) |
| **Languages of its training data** | Old and Middle French, Latin, Spanish and other languages of Spain, Italian |
| **Transcription** | Graphematic: abbreviations not expanded, each diacritic a character of its own (NFD) |
| **Input** | A line image in grey, scaled to 120 pixels high |
| **Network** | Four convolutions, three bidirectional LSTM layers of 200 units, 252 outputs |
| **Downloaded to** | HistoricalATR.jl's scratch space in the Julia depot, once, checked by its SHA-256 checksum |

## The Segmentation Model blla

| Item | blla |
|---|---|
| **Author** | Kiessling ([2020](#ref-Kie2020a)) |
| **Published with** | Kraken 7.2, in its repository on GitHub |
| **Licence** | Apache License 2.0 |
| **Kind of model** | Kraken segmentation model, a file of 5 MB (`blla.mlmodel`) |
| **Input** | A page image in colour, scaled to 1,800 pixels high |
| **Network** | Six convolutions, four bidirectional LSTM layers of 32 units, four output maps |
| **Output** | Baselines, the starts and ends of lines, and text regions |
| **Downloaded to** | HistoricalATR.jl's scratch space in the Julia depot, once, checked by its SHA-256 checksum |

## The CATMuS Medieval Dataset

The CATMuS Medieval model is trained on the CATMuS Medieval dataset, described by Clérice and 17 coauthors ([2024](#ref-CPVCC...2024a)). The dataset brings together the transcriptions of more than 200 manuscripts and incunabula in 10 languages, from the 8th to the 16th century, more than 160,000 lines of text and 5 million characters. Every transcription follows the same guidelines, so that the dataset can serve as a benchmark of automatic text recognition across centuries, languages, genres and scripts, and for other tasks such as the classification of scripts and the dating of manuscripts.

## The Files the Transcription Panel Reads and Writes

| File | Read or Written | Content |
|---|---|---|
| **Page image** (`.jpg`, `.jpeg` or `.png`) | Read | The page, taken in the Page step; left empty, the example, `bnf_fr_1728_f10.jpg`, downloaded to `data/examples` of the Pollis Workspace the first time |
| **Lines file** (`.alto.xml` or `.page.xml`) | Written | Next to the page image, by Step 2.2: the text lines blla finds, each with its baseline and outline, and the text regions, in ALTO or PAGE XML |
| **Lines file of one's own** (`.xml`) | Read | ALTO or PAGE XML: the image file name and the text lines, each with its baseline and boundary polygon; the image at the path it gives, relative to its folder |
| **Model file** (`.mlmodel` or `.safetensors`) | Read | A Kraken recognition model of the user's own; left empty, the example, `my_model.safetensors`, CATMuS Medieval saved by the Recognition Model step the first time |
| **Model summary** (`.model.json`) | Written | By the Recognition Model step, next to the model file, or `catmus_medieval.model.json` in the folder of the example: the model's layers, each with its output and number of weights, and its alphabet |
| **Results file** (`.transcription.json`) | Written | Next to the lines file, by the Transcribe step: the image and, for each line, its id, baseline, polygon, the text read and the lines file's own transcription |

## Key Functions of HistoricalATR.jl

| Function | Task |
|---|---|
| `read_image(path)` | The page image, read by Step 2.2 to find its lines |
| `load_segmenter(:blla)`, `load_segmenter(path)` | The blla segmentation model, downloaded the first time, or one of the user's own from its `.mlmodel` or `.safetensors` file |
| `segment(segmenter, image)` | The text lines and regions of a page image, in reading order |
| `write_alto(path, segmentation)`, `write_page_xml(path, segmentation)` | The lines file of Step 2.2, in ALTO or PAGE XML |
| `load_model(:catmus_medieval)` | The CATMuS Medieval model, downloaded the first time |
| `load_model(path)` | A Kraken recognition model from its `.mlmodel` or `.safetensors` file |
| `save_model(path, model)` | A recognition model saved as a `.safetensors` or `.mlmodel` file |
| `write_model_summary(path, model)` | The layers and alphabet of a recognition model, or the layers and kinds of object of a segmentation model, as JSON, for the windows of Steps 2.1 and 3 |
| `read_page(path)` | The image and text lines of an ALTO or PAGE file |
| `recognize(model, page)` | The text of each line, read on Julia's threads |
| `write_predictions(path, page, predictions)` | The results file of the Transcribe step |
| `cut_line(image, baseline, boundary)` | The image of one line, straightened along its baseline |

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Overview](overview.md)
- [Training Corpora](training-corpora.md)
