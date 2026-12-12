# Training Corpora

The Training Corpora page, in Explore > Transcription > Browse Training Corpora..., lists corpora of manuscripts and printed books with their transcriptions made by hand, on which models of automatic transcription are trained and tested. Each corpus opens at its source, from which it is downloaded.

## What a Training Corpus for Automatic Transcription Holds

A training corpus for automatic transcription, an authoritative transcription, holds page images with their layout and the text of each line, transcribed by hand. The layout gives each text line as a baseline and a boundary polygon, usually in ALTO or PAGE XML files beside the images. A recognition model learns from the line images cut out along those shapes and the text of each line; a layout model learns from the pages and their baselines and regions. A corpus is useful for training when all its lines are transcribed under the same guidelines, so that the same sign is always written down in the same way.

## The Corpora on the Training Corpora Page

| Corpus | Source | Transcription | Licence |
|---|---|---|---|
| **CATMuS Medieval** | Hugging Face | Graphematic, under the CATMuS guidelines | CC BY 4.0 |
| **McCATMuS** | Zenodo | Graphematic, brought to the CATMuS guidelines after the fact | CC BY 4.0 |
| **ICDAR 2026 Competition Test Set** | Zenodo | Graphematic, under the CATMuS guidelines | CC BY 4.0 |
| **TRIDIS** | Hugging Face | Semi-diplomatic: abbreviations expanded | MIT |
| **Himanis** | Zenodo | Semi-diplomatic: the text of a printed edition, abbreviations expanded | CC BY 4.0 |
| **HOME-Alcar** | Zenodo | Semi-diplomatic: the text of scholarly editions, abbreviations expanded | CC BY 4.0 |
| **PERO Layout Dataset** | Zenodo | Layout of the pages | CC BY 4.0 |
| **NDL Public Domain OCR Dataset** | GitHub | Diplomatic: old character forms and variants as printed | Public Domain Mark |
| **Belfort-line** | Hugging Face | As written, by volunteers | MIT |
| **CASIA-HWDB2-line** | Hugging Face | As written, in Simplified characters | MIT |
| **Esposalles-line** | Hugging Face | As written, its characters separated by spaces | MIT |
| **IAM-line** | Hugging Face | As written, a space before each mark of punctuation | MIT |
| **NewsEye-Austrian-line** | Hugging Face | As printed, in Fraktur | MIT |
| **NorHand-v1-line**, **-v2-line**, **-v3-line** | Hugging Face | As written | MIT |
| **PELLET-Casimir-Marius-line** | Hugging Face | As written | MIT |
| **POPP-line** | Hugging Face | As written, the census's abbreviations kept | MIT |
| **RIMES-2011-line** | Hugging Face | As written | MIT |
| **HTR-United** | GitHub | Those of its datasets, each under its own guidelines | CC0 1.0 |
| **langdata_lstm** | GitHub | Synthetic: texts rendered as lines, whose text is exact | Apache 2.0 |

## The Test Set of the ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition

The ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition (CMMHWR26) tests how well models of automatic transcription read manuscripts in languages they were and were not trained on, in three tasks ([Clérice and Kiessling (2026)](#ref-CK2026a)). Task 1 tests manuscripts in French, Latin and Spanish, three of the eight languages of the competition's training set: Latin and seven Romance languages, Castilian, Catalan, French, Galician, Italian, Navarrese and Venetian. Task 2 tests manuscripts in Occitan, a Romance language absent from the training set. Task 3 tests manuscripts in Czech, a language of another family, in hands like those of the training set. The test set was first published without its transcriptions, for the competition, and then with them, so that any model can be scored on it.

## McCATMuS, the CATMuS Corpus of Modern and Contemporary Documents

McCATMuS (CATMuS Modern and Contemporary) gathers more than 118,000 lines of documents from the 16th to the 21st century: handwritten, printed and typewritten, mostly in French, with Middle French, Spanish, German, English, Italian, Latin and Occitan. It joins earlier corpora of several projects, among them corpora of printed books of the 16th, 17th and 18th centuries, and brings their transcriptions to the CATMuS guidelines after the fact, so that they can be used together. Each line keeps its date, its language, its kind of writing (handwritten, printed or typewritten), its genre and the project it comes from, so that a model can be tested on one kind of writing or one century at a time. Its curator has also published on Zenodo a recognition model trained on it with Kraken, also named McCATMuS. It continues, for later documents and for print, what CATMuS Medieval does for manuscripts up to the 16th century.

## The TRIDIS Corpus of Documentary Manuscripts

TRIDIS (Tria Digita Scribunt) gathers about 4,000 pages of documentary manuscripts, such as registers, charters, proceedings and accounts, mainly from Spain, France and Germany, from the 12th to the 17th century, in Latin, French, Spanish, German and Dutch ([Torres Aguilar (2025)](#ref-Tor2025a)). It joins several older corpora, each under an open licence, and transcribes them semi-diplomatically: abbreviations are expanded, and punctuation and letter forms are normalised. Its test sets are chosen to be unlike its training pages, so that they measure how a model reads documents it has not met.

## Himanis and HOME-Alcar, Two Corpora of Medieval Charters

[HIMANIS Guérin](https://doi.org/10.5281/zenodo.5535306) aligns 30,015 lines of 1,217 images of the registers of the French royal chancery with the text of Paul Guérin's edition of their acts about Poitou, published between 1881 and 1919 and corrected for its abbreviations in the HIMANIS project. [HOME-Alcar](https://doi.org/10.5281/zenodo.5600884) (Aligned and Annotated Cartularies) aligns the scholarly editions of 17 cartularies of the 12th to the 14th century, books copying charters and legal acts, with their images, and marks their names of persons and places. Both transcribe as their editions print: abbreviations expanded, punctuation modern, and words the editor supplies in square brackets. Teklia trained its PyLaia model Himanis on both, and publishes their lines, scaled to 128 rows, as [Teklia/Himanis-line](https://huggingface.co/datasets/Teklia/Himanis-line) and [Teklia/HOME-Alcar-line](https://huggingface.co/datasets/Teklia/HOME-Alcar-line) on Hugging Face.

## Teklia's Line Datasets

Teklia publishes on Hugging Face the lines each of its PyLaia models was trained on, split into training, validation and test lines, each line scaled to 128 rows: documents of the 19th and 20th centuries in French (the minutes of the council of Belfort, letters of the First World War, the census of Paris), Norwegian (NorHand, three versions), German (Austrian newspapers printed in Fraktur, with no test set) and Catalan (the marriage licences of the Cathedral of Barcelona), and modern handwriting in English (IAM), French (RIMES) and Chinese (CASIA-HWDB2). Each card names the corpus its lines come from. The lines serve to train and test a model that reads lines, not one that finds them on a page, and a few keep conventions of their own: Esposalles's text is written as its characters separated by spaces, with `<space>` between words, and IAM's with a space before each mark of punctuation, which is undone before a model is fine-tuned or measured on them.

## The PERO Layout Dataset for Layout Analysis

The PERO layout dataset holds pages of historical documents with their layout, for training and testing layout analysis: the finding of text lines and regions on a page, which comes before line recognition ([Kodym and Hradiš (2021)](#ref-KH2021b)). It was published with the PERO layout analysis system, which predicts with each baseline the height of its line and the boundaries of the text blocks.

## The NDL Public Domain OCR Dataset of Japanese Books

The NDL Public Domain OCR Dataset, published by the National Diet Library of Japan in the repository pdmocrdataset-part1, holds 2,713 page images of Japanese books of the 1870s to the 1940s whose copyright has expired, grouped by decade and by subject ([National Diet Library (2022)](#ref-NDL2022a)). It was made in the financial year 2021 to train the library's own OCR. Each line has its text, its direction, vertical or horizontal, and the four corners of its region; regions not to be read are marked apart. Characters are not unified: old character forms (kyūjitai, as 氣 for 気) and variants are typed as they appear on the page, which a model must learn to read books printed before the reform of Japanese characters. The dataset comes in two formats: JSON files with the images at full size (4.8 GB), and PascalVOC files with the images at half their size (1.8 GB). Its lines are regions of four corners rather than baselines and boundary polygons, and its files are neither ALTO nor PAGE XML, so they are converted before the Transcribe a Document and Fine-Tune panels can read them. It is published under the Public Domain Mark.

## HTR-United, a Catalogue of Authoritative Transcriptions for Text Recognition

HTR-United is a shared catalogue of authoritative transcriptions for text recognition: line images paired with the text of each line, the data used to train and test ATR models ([Chagué, Clérice and Romary (2021)](#ref-CCR2021a)). It is a list of descriptions only. The datasets themselves stay where their projects published them, mostly on GitHub or Zenodo, and each is downloaded from there. Each description gives the dataset's languages, its scripts by their ISO 15924 codes, whether it is handwritten, printed or both, its dates, its size in lines or pages, its format, such as ALTO or PAGE XML, its transcription guidelines and its licence. Projects add their datasets by sending a description to the catalogue's repository on GitHub, under CC0 1.0. On 10 December 2026 it listed 138 datasets, by script: Latin 119, Greek 12, Arabic 5, Fraktur 4, Devanagari 2, Syriac 2, Malayalam 1, Traditional Chinese 1 and Hebrew 1. A script it does not list may still have datasets published elsewhere: it lists none in the scripts of Japanese, of which the NDL Public Domain OCR Dataset is one.

## langdata_lstm, the Texts of Tesseract's Models

langdata_lstm holds the texts on which the models of Tesseract's tessdata_best were trained in 2017 ([Tesseract OCR (2018)](#ref-TO2018a)). It holds no page images: each training line was made by rendering a text in a font with Tesseract's text2image, so the text of every line is exact. Each language has a folder with its training text, the word list from which the lexicon of its model was built, its characters, its numbers and punctuation, and the list of fonts it was rendered in; a folder of scripts names the languages of each of the 37 script models. Its folders cover the 123 language models of tessdata_best, their vertical ones included, and four languages with no model: Akkadian, in cuneiform, Bihari, Kurdish and Tagalog. The line images were not published, and some of the fonts are commercial, so the training lines cannot be made again exactly; new lines can be rendered from the same texts in other fonts with Tesseract's tesstrain. Rendered lines are how Tesseract trains a model from random weights, before any fine-tuning on lines of real documents.

## Which Transcription Guidelines a Model Learns from Its Corpus

A model writes text as its training corpus was transcribed. Trained on CATMuS Medieval, whose transcriptions are graphematic, it keeps abbreviations as written, each mark of abbreviation a character of its own ([Clérice et al. (2024)](#ref-CPVCC...2024a)). Trained on TRIDIS, whose transcriptions are semi-diplomatic, it expands abbreviations and normalises letter forms. Corpora under different guidelines are therefore not simply added together: their transcriptions are first brought to the same guidelines, or the model is trained on them in stages, the corpus under the guidelines wanted coming last, as MEDUSA is trained ([Moins et al. (2026)](#ref-MHCCC...2026a)). A model is compared with another only on a test set transcribed under the guidelines both follow.

## References

<a id="ref-CCR2021a"></a>Chagué, A., Clérice, T. and Romary, L. (2021). HTR-United : Mutualisons la vérité de terrain ! In *DHNord2021 - Publier, partager, réutiliser les données de la recherche : les data papers et leurs enjeux*, Lille. [hal-03398740](https://hal.science/hal-03398740)

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-CK2026a"></a>Clérice, T. and Kiessling, B. (2026). ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition. Test set with its transcriptions, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.19884972](https://doi.org/10.5281/zenodo.19884972)

<a id="ref-KH2021b"></a>Kodym, O. and Hradiš, M. (2021). PERO layout dataset. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.19184850](https://doi.org/10.5281/zenodo.19184850)

<a id="ref-MHCCC...2026a"></a>Moins, T., Hensley, B., Cafiero, F., Camps, J.-B., Conte, L., Guidi, É., Kapitan, K. A., Macedo, C., Peratello, P., Vermaas, C. and Vidal-Gorène, C. (2026). MEDUSA: A Curriculum-Based Vision-Language Framework for Multilingual Medieval Handwritten Text Recognition. In *8th International Workshop on Historical Document Imaging and Processing (HIP’26)*, Wien. [hal-05744493](https://enc.hal.science/hal-05744493)

<a id="ref-NDL2022a"></a>National Diet Library (2022). Public Domain OCR Training Dataset (FY2021 Project of OCR Text Conversion of Digitised Materials). Dataset, Public Domain Mark. [github.com/ndl-lab/pdmocrdataset-part1](https://github.com/ndl-lab/pdmocrdataset-part1)

<a id="ref-TO2018a"></a>Tesseract OCR (2018). langdata_lstm: Data Used for LSTM Model Training. Dataset, Apache License 2.0. GitHub. [github.com/tesseract-ocr/langdata_lstm](https://github.com/tesseract-ocr/langdata_lstm)

<a id="ref-Tor2025a"></a>Torres Aguilar, S. (2025). TRIDIS: A Comprehensive Medieval and Early Modern Corpus for HTR and NER. arXiv:2503.22714. [doi:10.48550/arXiv.2503.22714](https://doi.org/10.48550/arXiv.2503.22714)

## See Also
- [Beyond CATMuS Medieval](beyond-catmus.md)
- [Overview](overview.md)
- [Factsheet](factsheet.md)
