# Factsheet

The Transcription panel reads manuscript pages with Seshat.jl, a Julia package for automatic text recognition. Its models are saved in the file format of Kraken, a text recognition engine written in Python ([Kiessling (2019)](#ref-Kie2019a)), whose models Seshat.jl reads and runs in Julia, without Python.

## The Recognition Model CATMuS Medieval 1.6.2

| Item | CATMuS Medieval 1.6.2 |
|---|---|
| **Authors** | Pinche et al. ([2026](#ref-PCVCC...2026a)) |
| **Published on** | Zenodo, [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839) |
| **Licence** | Creative Commons Attribution 4.0 (CC BY 4.0) |
| **Kind of model** | Recognition model, a file of 16 MB (`catmus-medieval-1.6.0.mlmodel`) |
| **Languages of its training data** | Latin, Old French, Middle French, Italian, Castilian, Catalan, Navarrese |
| **Transcription** | Graphematic: abbreviations not expanded, each diacritic a character of its own (NFD) |
| **Input** | A line image in grey, scaled to 120 pixels high |
| **Network** | Four convolutions, three bidirectional LSTM layers of 200 units, 252 outputs |
| **Downloaded to** | A folder named after it in `models/atr` of the Pollis Cabinet, once, checked by its SHA-256 checksum |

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
| **Downloaded to** | A folder named after it in `models/atr` of the Pollis Cabinet, once, checked by its SHA-256 checksum |

## Layout Analysis Model PP-DocLayoutV4

| Item | PP-DocLayoutV4 |
|---|---|
| **Authors** | Cui et al. ([2026](#ref-CLZWZ...2026a)), the layout model of PaddleOCR-VL-1.8 |
| **Published on** | Hugging Face, as safetensors files with the names of its port to Transformers |
| **Licence** | Apache License 2.0 |
| **Kind of model** | Layout analysis model, a folder of 138 MB (`model.safetensors`, `config.json`, `preprocessor_config.json`) |
| **Input** | A page image in colour, scaled to 800 by 800 pixels |
| **Network** | An RT-DETR ([Zhao et al. (2024)](#ref-ZLXWW...2024a)): HGNetV2, a hybrid encoder, and six decoder layers of deformable attention ([Zhu et al. (2021)](#ref-ZSLLW...2021a)) with 300 queries, 34.4 million weights |
| **Output** | Regions of 25 kinds, each a box of four corners, their reading order, and the page's roll, shear and perspective |
| **Used in** | Step 2, the Layout Phase, optional, left out by default |
| **Downloaded to** | A folder named `pp-doclayoutv4` in `models/atr` of the Pollis Cabinet, once |

## The CATMuS Medieval Dataset

The CATMuS Medieval model is trained on the CATMuS Medieval dataset, described by Clérice et al. ([2024](#ref-CPVCC...2024a)). The dataset brings together the transcriptions of more than 200 manuscripts and incunabula in 10 languages, from the 8th to the 16th century, more than 160,000 lines of text and 5 million characters. Every transcription follows the same guidelines, so that the dataset can serve as a benchmark of automatic text recognition across centuries, languages, genres and scripts, and for other tasks such as the classification of scripts and the dating of manuscripts.

## The Files the Transcription Panel Reads and Writes

| File | Read or Written | Content |
|---|---|---|
| **Page image** (`.jpg`, `.jpeg` or `.png`), or a folder of them | Read | The page, or the pages of a manuscript in the order of their names, taken in Step 1.1; left empty, the example, folios 228r to 231r of Leipzig, Universitätsbibliothek, Ms 758, Latin sermons of the 14th century, from the CREMMA Medieval LAT corpus (CC BY 4.0), downloaded to `data/examples/leipzig_ms758` of the Pollis Cabinet the first time |
| **Transcription Benchmark** (`.xml` or `.txt`), or a folder of them | Read | By Step 1.2, shown when the choice at the top of Step 1 says the pages have one: ALTO or PAGE files with the transcription of each line, or text files named after the page images; left empty, the example's authoritative transcription, made in eScriptorium by the CREMMA project, used only with the example's pages. Step 1.3 counts its characters, Step 4.7 can read its lines, Steps 5 and 6 measure the text read against it |
| **Description** (`document.toml`) | Written | Beside the pages, by Step 1.1: the source of the images, with the shelfmark and folios, the link to the source, the licence of the images, the language, script, period, material and direction of writing, and the page files; with a benchmark, Step 1.2 adds who made it, where it was published, the article that describes it, its kind of transcription, its licence, its files and their format (ALTO XML, PAGE XML or plain text)
| **Model files** (`.safetensors` or `.mlmodel`) | Read | By Steps 3.1, 3.4, 4.1 and 4.4: a segmentation or recognition model of the user's own; left empty, the step stops with an error asking for one |
| **Rules files** (`.rules.json`) | Written | By Steps 2.2, 3.3 and 4.3, `layout.rules.json`, `segmentation.rules.json` and `recognition.rules.json` in the folder of the pages: the height and colours of the model's input, and its character set or the kinds of object or region it finds |
| **Weights files** (`.weights.json`) | Written | By Steps 2.3, 3.4 and 4.4, `layout.weights.json`, `segmentation.weights.json` and `recognition.weights.json` in the folder of the pages: the model's tensors, each with its name, shape, type and count, and its row of the Model Metadata Table |
| **Model summaries** (`.model.json`) | Written | By Steps 2.5, 3.6 and 4.6, `layout.model.json`, `segmentation.model.json` and `recognition.model.json` in the folder of the pages: the file its weights were loaded from, the checks, the model's layers, each with its output and number of weights, and its character set or the kinds of object it finds |
| **Regions drawn** (folder `.regions`) | Written | By Step 2.7, in the hidden folder `.regions` of the pages, one ALTO file to a page: the regions PP-DocLayoutV4 found, in reading order, each with its kind and outline, and no line, to draw them on the page |
| **Lines file** (`.alto.xml`, `.page.xml`) | Written | Next to the page image, in the folder of the document, by Step 3.8, one in each format ticked, ALTO alone by default, none when no format is ticked: the text lines the segmentation model finds, each with its baseline and outline, and the text regions, or the regions of Step 2 with their kinds, in ALTO or PAGE XML |
| **Lines drawn** (folder `.lines`) | Written | By Step 3.8 when no format is ticked, in the hidden folder `.lines` of the pages: a copy of the lines of each page in ALTO (`.alto.xml`), only to draw them on the page image, not a lines file |
| **Lines file of one's own** (`.xml`), or a folder of them | Read | By Step 4.7, in ALTO or PAGE XML: the image file name and the text lines, each with its baseline and boundary polygon; the image at the path it gives, relative to its folder, or of that name in its folder or the folder above; left empty, the example's authoritative transcription, in `data/examples/leipzig_ms758/ground_truth` |
| **Results file** (`.transcription.json`) | Written | By Step 4.10, next to the page image for the lines of Step 3, next to the lines file for those of the benchmark or of a lines file of one's own: the image and, for each line, its id, baseline, polygon, the text read, the lines file's own transcription, and the text read in runs of one colour of ink: red, black, or black struck through in red |
| **ALTO and PAGE XML files** (`.alto.xml`, `.page.xml`) | Written | By Step 4.10 when ALTO XML or PAGE XML is ticked, in the folder `transcription` of the pages, a file of each format to a page, named after its image: the text lines with the text read word by word, each word, space and character with its outline and confidence, the words in red ink and those struck through in red styled as such; the lines file, when of the same format, kept whole with its regions |
| **hOCR file** (`.hocr.html`) | Written | By Step 4.10 when hOCR is ticked, in the folder `transcription` of the pages: every page in hOCR, the HTML that Kraken writes, each line with its box and baseline, each word with its box and confidence from 0 to 100, the words in red ink red and those struck through in red struck through |
| **Document text** (`.txt`) | Written | By Step 4.10 when Plain Text is ticked, in the folder `transcription` of the pages: the text read on every page, page after page, each under its image's name, one line of the page to a line |
| **LaTeX file** (`.tex`) | Written | By Step 4.10 when LaTeX is ticked, in the folder `transcription` of the pages, for XeLaTeX or Tectonic: a section for each page, a line of the page to a line, the words in red ink in red and those struck through in red struck through in red, in Junicode and Pollis Medieval Supplement from the fonts of Pollis's documents when they are there |
| **Document description** (`.description.json`) | Written | By Step 4.10 when Description of the Document is ticked, in the folder `transcription` of the pages: the source and licence of the pages, their language, script and period, the reference of the benchmark, the lines read and the recognition model |
| **Comparison file** (`transcription.comparison.json`) | Written | By Step 5.1, in the folder of the pages: for each page, the text read and its authoritative transcription in runs that match the other text or not, with its character and word error rates, and the rates of all the pages |
| **Another system's transcription** (`.xml` or `.txt`), or a folder of them | Read | By Step 6.1, which is optional: the same pages transcribed by another system, in ALTO or PAGE files or text files named after the page images |
| **Kraken's files** (folder `kraken-7.2`) | Written | By Step 6.1, in the folder of the pages, when Reference Implementation is Kraken 7.2: for each page, the lines BLLA found and CATMuS Medieval 1.6.2 read, both run by Kraken 7.2 (`.kraken.alto.xml`); when Step 4.7 read the benchmark's lines, a copy of each file of the benchmark and what CATMuS Medieval 1.6.2, run by Kraken 7.2, read on its lines (`.kraken-benchmark.alto.xml`), all in ALTO |
| **Systems compared** (`transcription.systems.json`) | Written | By Step 6.5, in the folder of the pages: the character and word error rates of the systems compared, over the pages and over the lines of Step 6.2, with each of those lines and what every system read, shown in Error Rates by System and Line by Line |
| **Line images for the vision-language models** (folder `vision`) | Written | By Step 6.2, in the folder of the pages: the line images (`line-01.png`, ...), `lines.json` (the page and line of each, without its text), `instructions.txt` and `TASK.md` |
| **Readings of the vision-language models** (`readings.<model>.json`, `readings.json`) | Written | In the folder `vision`: by Step 6.3 for each local model, and by the coding agent of Step 6.4 |
| **The agent's instructions** (`agent-instructions.md`) | Written | In the folder `vision`, by Pollis when the coding agent of Step 6.4 starts: its first message and the skill Transcribe Lines, word for word, shown in The Agent's Instructions |

## Key Functions of Seshat.jl

| Function | Task |
|---|---|
| `page_files(path)` | The pages of a document: the file, or the images of a folder in the order of their names, digits taken as numbers |
| `pages_folder(path)`, `document_path(path)` | The folder of the pages, where the files of the document are written, and the name the files of the whole document start with, for Steps 1.1 and 4.10 |
| `mirror_pages(images, folder)` | Each page turned over, left and right swapped, for mirror writing, for Step 1.1 |
| `writing_direction(choice)` | The order of the lines on a page and the direction of the characters of a line, from the Text Directionality chosen, for Step 1.1 |
| `licence_name(choice; other)`, `transcription_kind(choice)` | The name of the licence chosen, for the pages (Step 1.1) and the benchmark (Step 1.2), and the benchmark's kind of transcription, with what it keeps of the text |
| `write_description(path, description)` | The description of the document, as TOML (`document.toml`, Steps 1.1 and 1.2) or JSON (`.description.json`, Step 4.10) |
| `transcription_format(path)` | The format of the files of the benchmark, ALTO XML, PAGE XML or plain text, read from them, for Step 1.2 |
| `model_path(:default_segmentation)`, `model_path(:catmus_medieval)` | The file of a published model, downloaded the first time and checked by its SHA-256 checksum |
| `model_specification(path)` | The architecture of a model read from its file without its weights: its task, its VGSL specification, each layer with what it computes and whether Seshat.jl computes it, and its character set or the kinds of object it finds, for Steps 3.1 to 3.3 and 4.1 to 4.3 |
| `show_layers(specification)`, `written_vgsl(text, specification)` | A model's VGSL specification and each of its layers, printed, and the VGSL code of the field, or the model's own when the field is empty, for Steps 3.2 and 4.2 |
| `show_rules(specification)` | The height and colours of a model's input, and the maps or labels of its output, printed, for Steps 3.3 and 4.3 |
| `write_vgsl_summary(path, vgsl, specification; name)` | The layers of the network a VGSL specification describes, built without weights, each with its number of weights and the shape of its output, for the windows of Steps 3.2 and 4.2 |
| `load_segmenter(path)` | A segmentation model from its `.mlmodel` or `.safetensors` file, with its weights, for Step 3.4 |
| `load_model(path)` | A recognition model from its `.mlmodel` or `.safetensors` file, with its weights, for Step 4.4 |
| `save_model(path, model)` | A recognition model saved as a `.safetensors` or `.mlmodel` file |
| `write_model_summary(path, model; source)` | The layers and character set of a recognition model, or the layers and kinds of object of a segmentation model, with its tensors and its row of the Model Metadata Table, as JSON, for the windows of Steps 3.4 to 3.6 and 4.4 to 4.6 |
| `show_tensors(tensors)`, `show_record(record)` | A model's tensors, and the main entries of its row of the Model Metadata Table, printed, for Steps 3.4, 3.5, 4.4 and 4.5 |
| `weight_tensors(model)` | The tensors of a model's weights, each with its name as Kraken names it, its shape in PyTorch's order, its type (F32) and its count of numbers, for Steps 3.4 and 4.4 |
| `write_rules_summary(path, file)` | What a model takes and gives, read from its file without its weights: the height and colours of its input, and its character set or the kinds of object it finds, for Steps 3.3 and 4.3 |
| `model_record(model; source)` | A model as one row: its label, the languages and lines it was trained on, its references, its accuracy in training and each setting of its training, every entry of its metadata even when empty, as Steps 3.5 and 4.5 keep it in PollisATR |
| `read_image(path)` | The page image, read by Step 3.7 to find its lines |
| `segment(segmenter, image; text_direction)` | The text lines and regions of a page image, in reading order |
| `analyse_pages(model, files, images; settings...)` | The regions PP-DocLayoutV4 finds on each page, in reading order, by `analyse_layout`, for Step 2.6 |
| `write_regions(files, regions, images)` | The regions of each page alone, in ALTO in the hidden folder `.regions`, to draw them, for Step 2.7 |
| `segment_pages(segmenter, files, images; text_direction, regions, by_region)` | The lines found on each page, by `segment`, for Step 3.7; with `regions`, put in the reading order of the regions (`order_lines`), or with `by_region = true` found region by region (`segment_regions`) |
| `write_lines(files, segmentations; format)` | The lines file of each page, by `write_alto` or `write_page_xml`, in ALTO or PAGE XML, for Step 3.8 |
| `write_alto(path, segmentation)`, `write_page_xml(path, segmentation)` | A lines file, in ALTO or PAGE XML |
| `read_page(path)`, `read_pages(files)` | The image and text lines of an ALTO or PAGE file, or of each of several, for Step 4.7 |
| `layout_files(path)` | The ALTO and PAGE files of a benchmark, which give its lines, for Steps 4.7 and 5.2 |
| `recognise(model, page; base_direction, colours = false)`, `recognise_pages(model, pages; base_direction)` | The text of each line of a page, or of each page, read on Julia's threads, for Step 4.8 |
| `ink_colours(model, pages, predictions; red_share)` | The colour of the ink of each word read, red, black, or black struck through in red, measured on the page image in colour without reading the lines again, for Step 4.9 |
| `write_transcription(folder, name, pages, predictions; files, formats)` | The files of the folder `transcription` of Step 4.10, in the `formats` ticked (`:alto`, `:page`, `:hocr`, `:txt`, `:tex`, all by default), each path printed |
| `write_plain_text(path, pages, predictions)`, `show_transcription(pages, predictions)` | The text read on all the pages, written to the plain text file of Step 4.10, or printed by The Text Read |
| `write_predictions(path, page, predictions)` | The results file of a page |
| `write_texts(source, destination, predictions)`, `write_hocr(path, pages, predictions)` | A lines file `source` with the text read, word by word; the hOCR file of Step 4.10 |
| `write_tex(path, pages, predictions)` | The LaTeX file of Step 4.10 |
| `transcribed_pages(path)` | The lines of each page of an authoritative transcription, or of another program's transcription, by the name of its image, for Steps 1.2 and 6.1 |
| `compare_pages(pages, predictions, truth)` | The pages read beside their authoritative transcription, and the pages left out because their authoritative transcription leaves lines empty, for Step 5.1 |
| `write_comparison(path, pages; left_out)`, `show_left_out(left_out)` | The comparison file of Step 5.1, and the pages left out, printed |
| `show_error_rates(compared)` | The character and word error rates of each page compared and of all of them, printed, for Step 5.2 |
| `compared_readings(compared)`, `ground_truth_pages(files; stems)` | The pages compared as two readings, the text read and the benchmark, and the pages of the benchmark whose lines can be read again, for Step 5.2 |
| `error_rates(read, truth)` | The character and word error rates of a text read against its authoritative transcription, with the counts they come from, for Steps 5.2, 5.3 and 6.5 |
| `page_stem(name)` | The name of a page image without its folder and extension, under which a page, its benchmark and every reading of it are matched, for Steps 5.2 to 6.5 |
| `page_readings(pages)`, `model_readings(model, pages; base_direction)` | A reading, the text of each line under its page's name: from pages or their ALTO or PAGE files, or read by a recognition model on the lines of the pages given, for Steps 5.3 and 6.1 |
| `add_reading!(readings, line_readings, name, reading)` | A reading added to those compared, in place of one of the same name, and line by line when it read the benchmark's lines, for Steps 5.3 and 6.1 to 6.4 |
| `by_line(readings)` | A reading line by line, each line's text under its page's name and number, for Steps 5.3, 6.1 and 6.5 |
| `system_rates(readings, truth)`, `show_rates(rows)` | The character and word error rates of each reading against the benchmark, over the pages, or the lines of Step 6.2, it shares with it, and the table they make, for Steps 5.3 and 6.5 |
| `compare_systems(path, systems, truth; line_systems, vision_systems, lines, line_truth)` | The error rates of every system, printed and written to the file of Step 6.5, with, for the lines of Step 6.2, each system's reading |
| `kraken_pages(images, folder; format, threads)` | BLLA and CATMuS Medieval 1.6.2, run by Kraken 7.2 in Python, on the page images, writing ALTO files in the panel; Kraken 7.2 runs in a Python environment of the user's own, found by `kraken_command`, for Step 6.1, on as many threads as Julia has unless `threads` says otherwise (Kraken's own default is 1) |
| `kraken_command()` | The `kraken` program of the user's own Python environment with Kraken 7.2 (`pip install kraken==7.2`): `ENV["SESHAT_KRAKEN"]`, else the one on the PATH; an error when there is none |
| `kraken_readings(files, folder; format)` | CATMuS Medieval 1.6.2, run by Kraken 7.2, on the lines of the benchmark's ALTO or PAGE files, for Step 6.1 |
| `line_scores(found, truth; threshold)` | The lines found against the lines of an authoritative transcription, matched by the intersection over union of their outlines: matched, missed, extra, split and merged, precision, recall and F1, for Step 5.4 |
| `confusions(compared)` | Each character of an authoritative transcription read as another, missed, or read where there is none, with how many times, the most frequent first, for Step 5.5 |
| `line_instructions(description; transcription)` | The Instructions to the Model of Step 6.2 when the field is left empty, written from the document's description (language, script, period, material) and the benchmark's Kind of Transcription |
| `write_line_images(folder, pages; instructions, count)` | A sample of the lines of an authoritative transcription cut out as images, with the instructions every vision-language model receives, for Step 6.2 |
| `line_image_count(folder)`, `show_line_images(lines, folder)` | How many line images Step 6.2 wrote, an error when none; and how many, from how many pages, with the instructions, printed, for Steps 6.2 to 6.4 |
| `vision_read(url, folder)` | The line images of a folder read by a vision-language model behind an OpenAI-compatible API, such as a llama-server of Pollis, for Step 6.3 |
| `line_readings(folder, file)` | The readings of the line images of a folder by page and line, written by a coding agent or by `vision_read`, for Steps 6.3 and 6.4 |
| `show_line_readings(readings, lines, truth)` | The first line images, each with its reading and the benchmark's text, printed, for Steps 6.3 and 6.4 |

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Recognition model trained with Kraken, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

<a id="ref-ZLXWW...2024a"></a>Zhao, Y., Lv, W., Xu, S., Wei, J., Wang, G., Dang, Q., Liu, Y. and Chen, J. (2024). DETRs Beat YOLOs on Real-time Object Detection. In *2024 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 16965–16974. IEEE. [doi:10.1109/CVPR52733.2024.01605](https://doi.org/10.1109/CVPR52733.2024.01605)

<a id="ref-ZSLLW...2021a"></a>Zhu, X., Su, W., Lu, L., Li, B., Wang, X. and Dai, J. (2021). Deformable DETR: Deformable Transformers for End-to-End Object Detection. In *International Conference on Learning Representations (ICLR)*. [doi:10.48550/arXiv.2010.04159](https://doi.org/10.48550/arXiv.2010.04159)

## See Also
- [Beyond CATMuS Medieval](beyond-catmus.md)
- [Overview](overview.md)
- [Training Corpora](training-corpora.md)
