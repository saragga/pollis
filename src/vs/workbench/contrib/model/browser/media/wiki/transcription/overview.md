# Overview

**Transcription** reads the text of a manuscript page with an automatic text recognition model. A segmentation model finds the text lines of the page image, or an ALTO or PAGE file gives them, a recognition model reads each line, in the Julia REPL, with HistoricalATR.jl, and the text read can be measured against a ground truth.

## What the Transcription Panel Does

The Transcription panel, in Explore > Transcription, reads a manuscript in seven steps grouped in four parts. **Datasets**: Document (Step 1) and Alphabet (Step 2). **Models**: Neural Network Architecture (Step 3) and Load Parameter Weights (Step 4). **Transcription**: Segmentation Phase (Step 5) and Recognition Phase (Step 6). **Validation**: Comparisons (Step 7). Each step has sub-steps, numbered 1.1, 1.2 and so on, each with its Julia code. Run, under a sub-step's code, runs it in the Julia REPL after the steps before it that have not run in the Julia REPL as they are now. With a folder of page images, every step runs on each page in turn, and the windows of the page image, the lines, the text read and the comparison have a page switcher in their bar, the arrows and the list of pages, which all follow. Every image and view of the panel is in a window that folds to its bar and can fill the panel.

## Datasets: the Document and Its Alphabet in the Transcription Panel

**Image Files** (Step 1.1) takes the page image, a JPEG or PNG file, or a folder of them, the pages of a manuscript in the order of their names (f9 before f10): its path written and taken with OK, or picked with Choose a Page... or Choose a Folder..., shown beside the field once taken. **Text Directionality** (Step 1.2) says how the text is written: Left to Right; Right to Left, as Arabic, Hebrew and Syriac are; Automatic, each line in the direction of its first strong character; or Top to Bottom, in columns, the first on the right. The direction of the lines guides the segmentation, and the direction of the characters the order of the text read. **Alphabet** (Step 2) lists the characters the transcription should have, each with its count, from a transcription (an ALTO, PAGE or text file, or a folder of them) or typed, in Unicode's normalization form NFD.

## Models: Architecture and Weights in the Transcription Panel

**Neural Network Architecture** (Step 3) reads the layers of the segmentation model (3.1) and of the recognition model (3.2) from their files, without their weights: the specification of each network in VGSL, the language Kraken describes networks in, a block to a layer, with what each layer computes and whether HistoricalATR.jl computes it. The segmentation model is Kraken's default segmentation model or one imported from a file; the recognition model is CATMuS Medieval 1.6.2 or one imported from a file, a `.mlmodel` or `.safetensors` file. Step 3.2 also checks the characters of the Alphabet step against the recognition model's alphabet: a character missing from it is never read. **Load Parameter Weights** (Step 4) builds each network in Julia with its weights; two windows under the code of 4.1 and 4.2 show the model's layers, one after the other and as a diagram, and its alphabet, or the kinds of object it finds, in a table.

## Transcription: Segmentation and Recognition in the Transcription Panel

**Segmentation Phase** (Step 5) runs the segmentation model on each page (5.1), saves its lines next to the image in an ALTO or PAGE file (5.2), and draws the outline and baseline of every line on the image (5.3). **Recognition Phase** (Step 6) takes the lines (6.1), those of Step 5 or those of a lines file of the user's own, in which case Step 5 is skipped; reads every line with the recognition model (6.2); tells the words in red ink from those in black and finds the words struck through in red (6.3, Rubrication Analysis), a word being red when at least the Red Share of its ink is red; saves the text read (6.4); and shows it beside the page image (6.5), its words in red ink in red and its struck words struck through, with any transcription already in the lines file under it.

## Validation: Comparing the Text Read with a Ground Truth

**Comparisons** (Step 7) measures the text read against a ground truth, a transcription made by hand, in ALTO, PAGE or text files, the pages matched by the names of their images. **Side by Side with the Ground Truth** (7.1) shows the text read on each page beside its ground truth, aligned character by character at the least number of edits, the characters that differ marked in either text. **Character and Word Error Rates** (7.2) gives both rates for each page and for the whole document. **Other Combinations** (7.3) puts the rates of the transcription beside those of the recognition model reading the lines of the ground truth, which leaves out the errors of segmentation, and, when given, those of another system's transcription of the same pages, such as Kraken's, eScriptorium's or Transkribus's.

## What the Character and Word Error Rates Measure

The character error rate (CER) is the number of characters to insert, delete or replace to turn the text read into the ground truth, its edit or Levenshtein distance, divided by the number of characters of the ground truth. The word error rate (WER) is the same count over words. Both texts are put in the same Unicode normalization form, NFD by default, their runs of whitespace made one space and their lines joined by a space, so that the rates do not depend on where the lines were cut. A rate can exceed 100% when the text read is much longer than the ground truth. The word error rate is usually higher than the character error rate, as one wrong character makes a whole word wrong. Error rates on the pages of a manuscript that a model was trained on say little of how it reads other manuscripts.

## Which Files the Transcription Panel Needs

The Transcription panel needs a page image, as JPEG or PNG, and the text lines of the page. The Segmentation Phase finds the lines with Kraken's default segmentation model, or a segmentation model of the user's own, and writes them next to the image, in a file named after the image with the ending `.alto.xml` or `.page.xml`; or the Recognition Phase reads them from a lines file of the user's own, an ALTO or PAGE XML file. A lines file names its page image and gives, for each text line, a baseline (the line the letters stand on, as points on the image) and a boundary polygon (the outline of the line), in reading order. Such files come from transcription platforms such as eScriptorium and Transkribus, from the segmenter of Kraken, and from datasets of manuscripts with their ground truth. A line without a baseline is left out, as Kraken leaves it out, and a line without a boundary polygon is read as empty.

## How Kraken's Default Segmentation Model Finds the Lines of a Page

Kraken's default segmentation model is the model Kraken finds text lines with unless it is given another ([Kiessling (2020)](#ref-Kie2020a)); its file is `blla.mlmodel`. It scales the page image to 1,800 pixels high and gives four maps of it: for each pixel, the probability that it lies on a baseline, at the start of a line, at the end of a line, or in a text region. Each baseline is traced along the thinned ridge of the baseline map, given its direction by the start and end maps, and simplified to a few points. The outline of a line is the band around its baseline, bounded above and below by the paths of least change in the image between it and the lines beside it. The text regions are the areas where the region map is above one half. The lines are put in reading order within each region, and the regions in turn. The `segment` function of HistoricalATR.jl takes each of these steps as Kraken 7.2 takes it, and finds the same lines, with the same baselines and outlines when its Julia environment has GEOS 3.13.1, the version of the geometry library that Kraken's Shapely 2.1 is built with. HistoricalATR.jl takes the GEOS of the environment it is installed in: with GEOS 3.15.0, on the 91 test pages of the ICDAR 2026 competition, the lines and baselines are still Kraken's, but only 2 of the 6,924 outlines are.

## How a Line Is Read from Its Image

Each line is cut out of the page along its boundary polygon, straightened along its baseline, scaled to the height the model expects and turned into a sequence of columns. The recognition model is a neural network of convolutions and bidirectional long short-term memory layers ([Hochreiter and Schmidhuber (1997)](#ref-HS1997a)) that gives, for each column, the probability of each character and of no character. The text is the most probable character of each column, with repeated characters merged and the empty ones dropped: the greedy decoding of connectionist temporal classification ([Graves, Fernández, Gomez and Schmidhuber (2006)](#ref-GFGS2006a)), the loss such models are trained with.

## How HistoricalATR.jl Relates to Kraken

Kraken is an automatic text recognition engine for historical and non-Latin documents, written in Python ([Kiessling (2019)](#ref-Kie2019a), [Kiessling (2025)](#ref-Kie2025a)). HistoricalATR.jl reads the model files that Kraken saves and reads each line as Kraken 7.2 reads it, in Julia: the same lines from ALTO and PAGE files, the same line images, cut pixel for pixel as Kraken cuts them, the same network and the same decoding. It needs neither Python nor PyTorch. The text it reads on a line is the text Kraken reads with the same model.

## What a Diplomatic Transcription Is

The text that CATMuS Medieval reads is graphematic, close to a diplomatic transcription: it keeps the letters and signs of the manuscript as they are written, abbreviations unexpanded, rather than an edition's normalised text. An abbreviation mark, such as a tilde or a superscript letter, is a character of its own, written after the letter it stands on (Unicode normalisation form NFD). The guidelines of the CATMuS project say how each sign is transcribed, so that transcriptions of different manuscripts and projects agree ([Clérice and 17 coauthors (2024)](#ref-CPVCC...2024a)).

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-GFGS2006a"></a>Graves, A., Fernández, S., Gomez, F. and Schmidhuber, J. (2006). Connectionist Temporal Classification: Labelling Unsegmented Sequence Data with Recurrent Neural Networks. In *Proceedings of the 23rd International Conference on Machine Learning*, 369–376. ACM Press. [doi:10.1145/1143844.1143891](https://doi.org/10.1145/1143844.1143891)

<a id="ref-HS1997a"></a>Hochreiter, S. and Schmidhuber, J. (1997). Long Short-Term Memory. *Neural Computation* 9(8), 1735–1780. [doi:10.1162/neco.1997.9.8.1735](https://doi.org/10.1162/neco.1997.9.8.1735)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-Kie2025a"></a>Kiessling, B. (2025). Version 5 of the Kraken ATR Engine for the Humanities. In *Document Analysis and Recognition – ICDAR 2025*, Lecture Notes in Computer Science, 443–458. Springer Nature Switzerland. [doi:10.1007/978-3-032-04624-6_26](https://doi.org/10.1007/978-3-032-04624-6_26)

## See Also
- [Beyond Kraken and CATMuS Medieval](beyond-kraken.md)
- [Factsheet](factsheet.md)
- [Training Corpora](training-corpora.md)
