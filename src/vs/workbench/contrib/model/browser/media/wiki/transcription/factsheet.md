# Factsheet

The Transcription panel reads manuscript pages with Seshat.jl, a Julia package for automatic text recognition. Its models are saved in the file format of Kraken, a text recognition engine written in Python ([Kiessling (2019)](#ref-Kie2019a)), whose models Seshat.jl reads and runs in Julia, without Python.

## The Recognition Model CATMuS Medieval 1.6.2

| Item | CATMuS Medieval 1.6.2 |
|---|---|
| **Authors** | Pinche et al. ([2026](#ref-PCVCC...2026a)) |
| **Published on** | Zenodo, [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839) |
| **Licence** | Creative Commons Attribution 4.0 (CC BY 4.0) |
| **Kind of model** | Recognition model, a file of 16 MB (`catmus-medieval-1.6.0.mlmodel`) |
| **Languages of its training data** | Old and Middle French, Latin, Spanish and other languages of Spain, Italian |
| **Transcription** | Graphematic: abbreviations not expanded, each diacritic a character of its own (NFD) |
| **Input** | A line image in grey, scaled to 120 pixels high |
| **Network** | Four convolutions, three bidirectional LSTM layers of 200 units, 252 outputs |
| **Downloaded to** | Seshat.jl's scratch space in the Julia depot, once, checked by its SHA-256 checksum |

## Default Segmentation Model

| Item | Default segmentation model |
|---|---|
| **Author** | Kiessling ([2020](#ref-Kie2020a)) |
| **Published with** | Kraken 7.2, in its repository on GitHub |
| **Licence** | Apache License 2.0 |
| **Kind of model** | Segmentation model, a file of 5 MB (`blla.mlmodel`) |
| **Input** | A page image in colour, scaled to 1,800 pixels high |
| **Network** | Six convolutions, four bidirectional LSTM layers of 32 units, four output maps |
| **Output** | Baselines, the starts and ends of lines, and text regions |
| **Downloaded to** | Seshat.jl's scratch space in the Julia depot, once, checked by its SHA-256 checksum |

## The CATMuS Medieval Dataset

The CATMuS Medieval model is trained on the CATMuS Medieval dataset, described by Clérice et al. ([2024](#ref-CPVCC...2024a)). The dataset brings together the transcriptions of more than 200 manuscripts and incunabula in 10 languages, from the 8th to the 16th century, more than 160,000 lines of text and 5 million characters. Every transcription follows the same guidelines, so that the dataset can serve as a benchmark of automatic text recognition across centuries, languages, genres and scripts, and for other tasks such as the classification of scripts and the dating of manuscripts.

## The Files the Transcription Panel Reads and Writes

| File | Read or Written | Content |
|---|---|---|
| **Page image** (`.jpg`, `.jpeg` or `.png`), or a folder of them | Read | The page, or the pages of a manuscript in the order of their names, taken in Step 1.1; left empty, the example, folios 228r to 231r of Leipzig, Universitätsbibliothek, Ms 758, Latin sermons of the 14th century, from the CREMMA Medieval LAT corpus (CC BY 4.0), downloaded to `data/examples/leipzig_ms758` of the Pollis Cabinet the first time |
| **Transcription for the document alphabet** (`.xml` or `.txt`), or a folder of them | Read | By Step 2, which is optional: the text of the lines of an ALTO or PAGE file, or a text file; left empty, the example's ground truth |
| **Model files** (`.mlmodel` or `.safetensors`) | Read | By Steps 3 and 4: a segmentation or recognition model of the user's own; left empty, the step stops with an error asking for one |
| **Model summaries** (`.model.json`) | Written | By Steps 4.2 and 4.4, `segmentation.model.json` and `recognition.model.json` in the folder of the pages: the file its weights were loaded from, the checks, the model's layers, each with its output and number of weights, and its alphabet or the kinds of object it finds |
| **Lines file** (`.alto.xml` or `.page.xml`) | Written | Next to the page image, by Step 5.2: the text lines the segmentation model finds, each with its baseline and outline, and the text regions, in ALTO or PAGE XML |
| **Lines file of one's own** (`.xml`), or a folder of them | Read | By Step 6.1, in ALTO or PAGE XML: the image file name and the text lines, each with its baseline and boundary polygon; the image at the path it gives, relative to its folder, or of that name in its folder or the folder above; left empty, the example's ground truth, in `data/examples/leipzig_ms758/ground_truth` |
| **Results file** (`.transcription.json`) | Written | Next to the lines file, by Step 6.4: the image and, for each line, its id, baseline, polygon, the text read, the lines file's own transcription, and the text read in runs of one colour of ink: red, black, or black struck through in red |
| **Text file** (`.transcription.xml`) | Written | Next to the lines file, by Step 6.4: the lines file, ALTO or PAGE, with the text read word by word, each word, space and character with its outline and confidence, the words in red ink and those struck through in red styled as such |
| **Document text** (`.transcription.txt`) | Written | By Step 6.4, next to the page image or the folder: the text read on every page, page after page, each under its image's name, one line of the page to a line |
| **LaTeX file** (`.transcription.tex`) | Written | By Step 6.4, next to the page image or the folder, for XeLaTeX or Tectonic: a section for each page, a line of the page to a line, the words in red ink in red and those struck through in red struck through in red, in Junicode and Pollis Medieval Supplement from the fonts of Pollis's documents when they are there |
| **Ground truth** (`.xml` or `.txt`), or a folder of them | Read | By Step 7: ALTO or PAGE files with the transcription of each line, or text files named after the page images; left empty, the example's ground truth, made in eScriptorium by the CREMMA project |
| **Comparison file** (`transcription.comparison.json`) | Written | By Step 7.1, in the folder of the pages: for each page, the text read and its ground truth in runs that match the other text or not, with its character and word error rates, and the rates of all the pages |
| **Another system's transcription** (`.xml` or `.txt`), or a folder of them | Read | By Step 7.4, which is optional: the same pages transcribed by another system, in ALTO or PAGE files or text files named after the page images |

## Key Functions of Seshat.jl

| Function | Task |
|---|---|
| `page_files(path)` | The pages of a document: the file, or the images of a folder in the order of their names, digits taken as numbers |
| `model_path(:default_segmentation)`, `model_path(:catmus_medieval)` | The file of a published model, downloaded the first time and checked by its SHA-256 checksum |
| `model_specification(path)` | The architecture of a model read from its file without its weights: its task, its VGSL specification, each layer with what it computes and whether Seshat.jl computes it, and its alphabet or the kinds of object it finds, for Step 3 |
| `write_vgsl_summary(path, vgsl)` | The layers of the network a VGSL specification describes, built without weights, each with its number of weights and the shape of its output, for the windows of Step 3 |
| `load_segmenter(path)` | A segmentation model from its `.mlmodel` or `.safetensors` file, with its weights, for Step 4.1 |
| `load_model(path)` | A recognition model from its `.mlmodel` or `.safetensors` file, with its weights, for Step 4.3 |
| `save_model(path, model)` | A recognition model saved as a `.safetensors` or `.mlmodel` file |
| `write_model_summary(path, model; source)` | The layers and alphabet of a recognition model, or the layers and kinds of object of a segmentation model, with the model's row of Weights Metadata, as JSON, for the windows of Step 4 |
| `model_record(model; source)` | A model as one row: its label, the languages and lines it was trained on, its references, its accuracy in training and each setting of its training, every entry of its metadata even when empty, as Step 4 keeps it in PollisATR |
| `read_image(path)` | The page image, read by Step 5.1 to find its lines |
| `segment(segmenter, image; text_direction)` | The text lines and regions of a page image, in reading order |
| `write_alto(path, segmentation)`, `write_page_xml(path, segmentation)` | The lines file of Step 5.2, in ALTO or PAGE XML |
| `read_page(path)` | The image and text lines of an ALTO or PAGE file |
| `recognize(model, page; base_direction, colours = false)` | The text of each line, read on Julia's threads, for Step 6.2 |
| `ink_colours(model, page, predictions; red_share)` | The colour of the ink of each word read, red, black, or black struck through in red, measured on the page image in colour without reading the lines again, for Step 6.3 |
| `write_predictions(path, page, predictions)` | The results file of Step 6.4 |
| `write_texts(source, destination, predictions)` | The text file of Step 6.4: the lines file `source` with the text read, word by word |
| `write_tex(path, pages, predictions)` | The LaTeX file of Step 6.4 |
| `transcribed_pages(path)` | The lines of each page of a ground truth, or of another program's transcription, by the name of its image, for Steps 7.1 and 7.4 |
| `compare_pages(pages, predictions, truth)` | The pages read beside their ground truth, and the pages left out because their ground truth leaves lines empty, for Step 7.1 |
| `write_comparison(path, pages; left_out)` | The comparison file of Step 7.1 |
| `error_rates(read, truth)` | The character and word error rates of a text read against its ground truth, with the counts they come from, for Steps 7.2 to 7.4 |

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Beyond CATMuS Medieval](beyond-catmus.md)
- [Overview](overview.md)
- [Training Corpora](training-corpora.md)
