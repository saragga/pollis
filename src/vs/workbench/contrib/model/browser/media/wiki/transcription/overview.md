# Overview

**Transcription** reads the text of a manuscript page with an automatic text recognition model. The page image comes with its layout, an ALTO or PAGE file that gives the baseline and outline of each line of text, or alone, and then blla, the segmentation model of Kraken, finds its lines. The model reads each line, in the Julia REPL, with HistoricalATR.jl.

## What the Transcription Panel Does

The Transcription panel, in Explore > Transcription, reads a manuscript page in five steps; Lines, Recognition Model: Layers, Weights and Alphabet, and Transcribe have Julia code. Run, under a step's code, runs it in the Julia REPL after the steps before it that have not run in the Julia REPL as they are now. **Page** takes the page image, a JPEG or PNG file: its path written and taken with OK, or the file picked with Choose a Page..., shown beside the field once taken, in a window that folds to its bar and can fill the panel, as every image and view of the panel can. **Lines** has four sub-steps: **Settings** (2.1) chooses the writing mode, left to right or right to left, as Hebrew, Syriac and Arabic are written, the segmentation model, its layers and weights, blla or one imported from a file, and the format of the lines file, ALTO or PAGE, and two windows under its code show the segmentation model's layers and the kinds of object it finds; **Run the Segmentation Model** (2.2) finds the text lines of the page image and writes them next to the image; **Import a Baseline Layout File** (2.3) reads them from a lines file of the user's own instead; and **Display the Superimposed Baseline Layout** (2.4) draws the outline and baseline of every line on the image, from the lines of whichever of 2.2 and 2.3 ran last. **Recognition Model: Layers, Weights and Alphabet** loads the recognition model's data, its layers, weights and alphabet: CATMuS Medieval 1.6.2, downloaded once, or an alternative pre-trained model from its file; under the code, two windows side by side show the model's layers, one after the other and as a diagram, and its alphabet in a table. **Transcribe** reads every line and writes the text read to a results file next to the lines file. **Display Transcribed Text** shows the text read on each line beside the page image, with the transcription already in the lines file under it, so the two can be compared line by line.

## Which Files the Transcription Panel Needs

The Transcription panel needs a page image, as JPEG or PNG, and the text lines of the page. The Lines step either finds the lines with blla, or a segmentation model of the user's own, and writes them next to the image, in a file named after the image with the ending `.alto.xml` or `.page.xml`, or reads them from a lines file of the user's own, an ALTO or PAGE XML file. A lines file names its page image and gives, for each text line, a baseline (the line the letters stand on, as points on the image) and a boundary polygon (the outline of the line), in reading order. Such files come from transcription platforms such as eScriptorium and Transkribus, from the segmenter of Kraken, and from datasets of manuscripts with their ground truth. A line without a baseline is left out, as Kraken leaves it out, and a line without a boundary polygon is read as empty.

## How blla Finds the Lines of a Page

blla is the default segmentation model of Kraken ([Kiessling (2020)](#ref-Kie2020a)). It scales the page image to 1,800 pixels high and gives four maps of it: for each pixel, the probability that it lies on a baseline, at the start of a line, at the end of a line, or in a text region. Each baseline is traced along the thinned ridge of the baseline map, given its direction by the start and end maps, and simplified to a few points. The outline of a line is the band around its baseline, bounded above and below by the paths of least change in the image between it and the lines beside it. The text regions are the areas where the region map is above one half. The lines are put in reading order within each region, and the regions in turn. The `segment` function of HistoricalATR.jl takes each of these steps as Kraken 7.2 takes it, and finds the same lines, with the same baselines and outlines when its Julia environment has GEOS 3.13.1, the version of the geometry library that Kraken's Shapely 2.1 is built with. HistoricalATR.jl takes the GEOS of the environment it is installed in: with GEOS 3.15.0, on the 91 test pages of the ICDAR 2026 competition, the lines and baselines are still Kraken's, but only 2 of the 6,924 outlines are.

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
- [Factsheet](factsheet.md)
- [Training Corpora](training-corpora.md)
