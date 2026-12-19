# Training Corpora

The Training Corpora page, in Explore > Automatic Text Transcription > Browse Training Corpora..., lists corpora of manuscripts and printed books with their transcriptions made by hand, on which models of automatic text recognition are trained and tested. The Training Corpora of Scores page, in Explore > Automatic Score Transcription > Browse Training Corpora..., lists the corpora of scores with their encodings, by their Score Type, how they were Written (engraved by computer, printed or handwritten), what Each Image holds and their Encodings. Each corpus opens at its source, from which it is downloaded. Both lists are tables of PollisATR, `text_corpora` and `score_corpora`, which can be queried in SQL.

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
| **BiblIA** | Zenodo | Graphematic: the consonants and abbreviations as written, without vowel points | CC BY-NC-SA 4.0 |
| **PERO Layout Dataset** | Zenodo | Layout of the pages | CC BY 4.0 |
| **NDL Public Domain OCR Dataset** | GitHub | Diplomatic: old character forms and variants as printed | Public Domain Mark |
| **arabic_print_data** | GitHub | Each line's text in ALTO files; some pages for layout only | None stated |
| **OCR_GS_Data** | GitHub | Graphematic: the letters as printed, without vowel signs | CC BY-NC-SA 4.0 |
| **KITAB-Bench** | Hugging Face | Those of its 13 datasets of text recognition | MIT |
| **Belfort-line** | Hugging Face | As written, by volunteers | MIT |
| **CASIA-HWDB2-line** | Hugging Face | As written, in Simplified characters | MIT |
| **Esposalles-line** | Hugging Face | As written, its characters separated by spaces | MIT |
| **IAM-line** | Hugging Face | As written, a space before each mark of punctuation | MIT |
| **NewsEye-Austrian-line** | Hugging Face | As printed, in Fraktur | MIT |
| **NorHand-v1-line**, **-v2-line**, **-v3-line** | Hugging Face | As written | MIT |
| **PELLET-Casimir-Marius-line** | Hugging Face | As written | MIT |
| **POPP-line** | Hugging Face | As written, the census's abbreviations kept | MIT |
| **RIMES-2011-line** | Hugging Face | As written | MIT |
| **Bengali**, **Gujarati**, **Hindi**, **Sanskrit**, **Tamil** and **Telugu Wikisource** | Wikisource | As printed, the text of each page, validated by a second contributor | CC BY-SA 4.0 |
| **HTR-United** | GitHub | Those of its datasets, each under its own guidelines | CC0 1.0 |
| **langdata_lstm** | GitHub | Synthetic: texts rendered as lines, whose text is exact | Apache 2.0 |
| **ru-ocr-benchmark-hard** | Hugging Face | As printed, each character with its box on the page | Apache 2.0 |
| **PrIMuS** | University of Alicante | Music encoding: semantic and agnostic tokens, MEI | None stated |
| **Camera-PrIMuS** | University of Alicante | Music encoding, as PrIMuS, its images distorted as photographs | None stated |
| **GrandStaff** | University of Alicante | Music encoding: Humdrum `**kern` | None stated |
| **OLiMPiC** | LINDAT/CLARIAH-CZ | Music encoding: MusicXML and Linearized MusicXML | CC BY-SA 4.0 |
| **SEILS** and **GUATEMALA** | GitHub | Music encoding: Humdrum `**mens` | None stated |

## The Test Set of the ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition

The ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition (CMMHWR26) tests how well models of automatic transcription read manuscripts in languages they were and were not trained on, in three tasks ([Clérice and Kiessling (2026)](#ref-CK2026a)). Task 1 tests manuscripts in French, Latin and Spanish, three of the eight languages of the competition's training set: Latin and seven Romance languages, Castilian, Catalan, French, Galician, Italian, Navarrese and Venetian. Task 2 tests manuscripts in Occitan, a Romance language absent from the training set. Task 3 tests manuscripts in Czech, a language of another family, in hands like those of the training set. The test set was first published without its transcriptions, for the competition, and then with them, so that any model can be scored on it.

## McCATMuS, the CATMuS Corpus of Modern and Contemporary Documents

McCATMuS (CATMuS Modern and Contemporary) gathers more than 118,000 lines of documents from the 16th to the 21st century: handwritten, printed and typewritten, mostly in French, with Middle French, Spanish, German, English, Italian, Latin and Occitan. It joins earlier corpora of several projects, among them corpora of printed books of the 16th, 17th and 18th centuries, and brings their transcriptions to the CATMuS guidelines after the fact, so that they can be used together. Each line keeps its date, its language, its kind of writing (handwritten, printed or typewritten), its genre and the project it comes from, so that a model can be tested on one kind of writing or one century at a time. Its curator has also published on Zenodo a recognition model trained on it with Kraken, also named McCATMuS. It continues, for later documents and for print, what CATMuS Medieval does for manuscripts up to the 16th century.

## The TRIDIS Corpus of Documentary Manuscripts

TRIDIS (Tria Digita Scribunt) gathers about 4,000 pages of documentary manuscripts, such as registers, charters, proceedings and accounts, mainly from Spain, France and Germany, from the 12th to the 17th century, in Latin, French, Spanish, German and Dutch ([Torres Aguilar (2025)](#ref-Tor2025a)). It joins several older corpora, each under an open licence, and transcribes them semi-diplomatically: abbreviations are expanded, and punctuation and letter forms are normalised. Its test sets are chosen to be unlike its training pages, so that they measure how a model reads documents it has not met.

## Himanis and HOME-Alcar, Two Corpora of Medieval Charters

HIMANIS Guérin aligns 30,015 lines of 1,217 images of the registers of the French royal chancery with the text of Paul Guérin's edition of their acts about Poitou, published between 1881 and 1919 and corrected for its abbreviations in the HIMANIS project ([Stutzmann et al. (2021)](#ref-SHKMH2021a)). That project indexes the text of the chancery's registers of 1302 to 1483, kept at the Archives nationales ([Stutzmann, Moufflet and Hamel (2017)](#ref-SMH2017a)). HOME-Alcar (Aligned and Annotated Cartularies) ([Stutzmann, Torres Aguilar and Chaffenet (2021)](#ref-STC2021a)) aligns the scholarly editions of 17 cartularies of the 12th to the 14th century, books copying charters and legal acts, with their images, and marks their names of persons and places. Both transcribe as their editions print: abbreviations expanded, punctuation modern, and words the editor supplies in square brackets. Teklia trained its PyLaia model Himanis on both, and publishes their lines, scaled to 128 rows, as [Teklia/Himanis-line](https://huggingface.co/datasets/Teklia/Himanis-line) and [Teklia/HOME-Alcar-line](https://huggingface.co/datasets/Teklia/HOME-Alcar-line) on Hugging Face.

## BiblIA, a Corpus of Medieval Hebrew Manuscripts in Square Script

BiblIA holds 202 pages of 94 medieval Hebrew manuscripts in square script, in Ashkenazi and Sephardi hands and hands written in Italy, from the Bibliothèque nationale de France and the Vatican Library ([Stökl Ben Ezra et al. (2021)](#ref-SBJLK...2021a)). Most of its pages are of the Hebrew Bible and a few of rabbinic texts, in Hebrew and Aramaic. Its catalogue marks 19 pages for testing and the rest for training, and gives each page's hand, date and genre. Each line has its topline, as Hebrew letters hang from a ruled line, its outline and the transcription of the consonants of the main text, without vowel points, in ALTO files. Most transcriptions were made by aligning existing digital texts with the images and then corrected by hand. The article gives the accuracy of a general model, BiblIA_01, and of a model for each hand on the test pages. The data are on Zenodo under CC BY-NC-SA 4.0; the images of the Vatican Library are not in the download, but its catalogue links each to the library's IIIF server.

## Teklia's Line Datasets

Teklia publishes on Hugging Face the lines each of its PyLaia models was trained on, split into training, validation and test lines, each line scaled to 128 rows: documents of the 19th and 20th centuries in French (the minutes of the council of Belfort, [Tarride et al. (2023a)](#ref-TFBMK2023a) and [Tarride et al. (2023b)](#ref-TFBMK2023b); letters of the First World War; the census of Paris, [Constum et al. (2022)](#ref-CKPTC...2022a)), Norwegian (NorHand, three versions, [Beyer and Kåsen (2022)](#ref-BK2022b), [Beyer and Solberg (2023)](#ref-BS2023b) and [Beyer and Solberg (2024)](#ref-BS2024a)), German (Austrian newspapers printed in Fraktur, with no test set, [Muehlberger and Hackl (2019)](#ref-MH2019a)) and Catalan (the marriage licences of the Cathedral of Barcelona, [Romero et al. (2013)](#ref-RFSST...2013a)), and modern handwriting in English (IAM, [Marti and Bunke (2002)](#ref-MB2002a)), French (RIMES, [Grosicki et al. (2024)](#ref-GCGAP...2024a)) and Chinese (CASIA-HWDB2, [Liu et al. (2013)](#ref-LYWW2013a)). Each card names the corpus its lines come from. [Tarride et al. (2024)](#ref-TSGBA...2024a) describe twelve of these models and measure them with and without language models. The lines serve to train and test a model that reads lines, not one that finds them on a page, and a few keep conventions of their own: Esposalles's text is written as its characters separated by spaces, with `<space>` between words, and IAM's with a space before each mark of punctuation, which is undone before a model is fine-tuned or measured on them.

## The PERO Layout Dataset for Layout Analysis

The PERO layout dataset holds pages of historical documents with their layout, for training and testing layout analysis: the finding of text lines and regions on a page, which comes before line recognition ([Kodym and Hradiš (2021)](#ref-KH2021b)). It was published with the PERO layout analysis system, which predicts with each baseline the height of its line and the boundaries of the text blocks.

## The NDL Public Domain OCR Dataset of Japanese Books

The NDL Public Domain OCR Dataset, published by the National Diet Library of Japan in the repository pdmocrdataset-part1, holds 2,713 page images of Japanese books of the 1870s to the 1940s whose copyright has expired, grouped by decade and by subject ([National Diet Library (2022)](#ref-NDL2022a)). It was made in the financial year 2021 to train the library's own OCR. Each line has its text, its direction, vertical or horizontal, and the four corners of its region; regions not to be read are marked apart. Characters are not unified: old character forms (kyūjitai, as 氣 for 気) and variants are typed as they appear on the page, which a model must learn to read books printed before the reform of Japanese characters. The dataset comes in two formats: JSON files with the images at full size (4.8 GB), and PascalVOC files with the images at half their size (1.8 GB). Its lines are regions of four corners rather than baselines and boundary polygons, and its files are neither ALTO nor PAGE XML, so they are converted before the Transcribe a Document and Fine-Tune panels can read them. It is published under the Public Domain Mark.

## OpenITI's Corpora of Printed Books in Arabic Script

The Open Islamicate Texts Initiative (OpenITI) publishes two corpora of printed books in Arabic script on GitHub. arabic_print_data holds the data for training models of transcription and of layout of Arabic-script print ([Open Islamicate Texts Initiative (2022)](#ref-Ope2022b)): 3,829 pages in 26 folders of typefaces, among them Bulaq, Ottoman Naskh, Lotus Linotype and Nastaliq, in Arabic, Persian, Ottoman Turkish and Urdu, with synthetic lines in Tahoma, and 864 pages of 29 books for layout analysis. Each page has its lines and regions in an ALTO file, and lists name the files to train on. OCR_GS_Data holds line images with their transcriptions, checked twice by hand, under CC BY-NC-SA 4.0: seven books of classical Arabic, 7,140 lines, on which OpenITI's study of 2017 trained and tested a model for each book, reaching accuracies in the high nineties ([Romanov et al. (2017)](#ref-RMSK2017a)); the journal al-Abhath; three Persian books; and an Azeri Turkish book. Its transcriptions leave out vowel signs, and its test folders hold images without transcriptions.

## KITAB-Bench, Arabic Documents for Nine Tasks

KITAB-Bench gathers 8,809 samples of Arabic documents for nine tasks, from text recognition to the conversion of PDF pages to Markdown ([Heakl et al. (2025)](#ref-HSREA...2025a)). For text recognition it holds 3,760 images, each with its transcription, drawn from 13 datasets on Hugging Face, among them PATS, KHATT, Muharaf, Hindawi and EvArEST: printed, handwritten, scene and synthetic text, some images single lines and others whole pages. Its evaluation code on GitHub counts the character and word error rates of a model's text against these transcriptions, after leaving out vowel signs and tatweel and bringing together the forms of alef, teh marbuta and alef maksura. A model of line recognition reads a page image only after its lines have been found. KITAB-Bench has no leaderboard of its own: its results are the tables of its article.

## Wikisource's Validated Pages of Books in Indian Scripts

Wikisource transcribes scanned books page by page, with the ProofreadPage extension of MediaWiki. Each page has its scan beside the text typed from it, and a level of quality: a page is proofread when one contributor has checked its text against the scan, and validated when a second contributor has checked it again; a contributor cannot validate a page they proofread ([Wikisource, Help:Page Status](https://en.wikisource.org/wiki/Help:Page_status)). The Training Corpora page lists the validated pages of six Wikisources as corpora: Bengali (14,200 pages on 14 December 2026), Gujarati (27,789), Hindi (13,202), Sanskrit (13,795), Tamil (80,918) and Telugu (54,809), each in its wiki's category of validated pages. Their transcriptions follow the printed text. A page's running heads and page numbers are kept in its header and footer, apart from its text, and its text is that of the page, not of each line: the lines of a page are found on its scan and matched to its text before a model is trained or measured on them. Line breaks, and words broken at the end of a line, are kept on some pages and joined on others. The texts are under CC BY-SA 4.0.

## HTR-United, a Catalogue of Authoritative Transcriptions for Text Recognition

HTR-United is a shared catalogue of authoritative transcriptions for text recognition: line images paired with the text of each line, the data used to train and test text recognition models ([Chagué, Clérice and Romary (2021)](#ref-CCR2021a)). It is a list of descriptions only. The datasets themselves stay where their projects published them, mostly on GitHub or Zenodo, and each is downloaded from there. Each description gives the dataset's languages, its scripts by their ISO 15924 codes, whether it is handwritten, printed or both, its dates, its size in lines or pages, its format, such as ALTO or PAGE XML, its transcription guidelines and its licence. Projects add their datasets by sending a description to the catalogue's repository on GitHub, under CC0 1.0. On 10 December 2026 it listed 138 datasets, by script: Latin 119, Greek 12, Arabic 5, Fraktur 4, Devanagari 2, Syriac 2, Malayalam 1, Traditional Chinese 1 and Hebrew 1. A script it does not list may still have datasets published elsewhere: it lists none in the scripts of Japanese, of which the NDL Public Domain OCR Dataset is one.

## langdata_lstm, the Texts of Tesseract's Models

langdata_lstm holds the texts on which the models of Tesseract's tessdata_best were trained in 2017 ([Tesseract OCR (2018)](#ref-TO2018a)). It holds no page images: each training line was made by rendering a text in a font with Tesseract's text2image, so the text of every line is exact. Each language has a folder with its training text, the word list from which the lexicon of its model was built, its characters, its numbers and punctuation, and the list of fonts it was rendered in; a folder of scripts names the languages of each of the 37 script models. Its folders cover the 123 language models of tessdata_best, their vertical ones included, and four languages with no model: Akkadian, in cuneiform, Bihari, Kurdish and Tagalog. The line images were not published, and some of the fonts are commercial, so the training lines cannot be made again exactly; new lines can be rendered from the same texts in other fonts with Tesseract's tesstrain. Rendered lines are how Tesseract trains a model from random weights, before any fine-tuning on lines of real documents.

## ru-ocr-benchmark-hard, a Benchmark of Russian Print

ru-ocr-benchmark-hard, published by Metrika Labs on Hugging Face under the Apache 2.0 licence, is a benchmark for measuring automatic transcription of Russian, not a corpus to train on. It has two parts. The crops part holds 3,182 lines cut from their pages, each with its text, for measuring a recognition model apart from the finding of lines. The pages part holds 145 page images: 29 documents, each in five forms, the original and a scan, an image of low quality, one with print defects and one distorted. Each page has its text as one string and the box of every character on the page, so that a whole system, finding the lines and reading them, can be measured by where each character lies rather than by the order of the lines. Metrika Labs chose its examples to be hard, of varied fonts, image quality and content.

## The Training Lines of the Church Slavonic Models Generic Old Cyrillic and crnn-ctc-church-slavonic

Generic Old Cyrillic and crnn-ctc-church-slavonic, two recognition models of Church Slavonic manuscripts that `Seshat.jl` runs, were trained on lines that are not published, so the Training Corpora page has no entry for them. Generic Old Cyrillic, by Achim Rabus, Walker Riggs Thompson and Daniel Stökl Ben Ezra, was trained with Kraken on parts of three manuscripts: the Russian Church Slavonic Great Reading Menology (16th century), the Old Church Slavonic Codex Suprasliensis (11th century) and an 11th-century manuscript of the Catecheses of Cyril of Jerusalem. Its record on Zenodo says the lines were prepared in Transkribus and exported from it, which may have distorted some baselines and line outlines. crnn-ctc-church-slavonic, by Achim Rabus, was trained on 309,959 lines of 2,643 pages and validated on 20,679 lines of 205 pages, all exported from Transkribus: the lines of the Transkribus model of Church Slavonic handwriting that Elena Renje trained for the QuantiSlav project. Its model card lists the Codex Suprasliensis, the Catecheses of Cyril of Jerusalem, Methodius of Olympus's Symposion in a 17th-century copy, and large parts of the March and May volumes of the Great Reading Menology, with the Apostolos of its June volume. The Codex Suprasliensis is among the sources of both models, so its pages do not measure either model on hands it has not seen.

## PrIMuS and Camera-PrIMuS, Printed Staves of Modern Music

PrIMuS, the Printed Images of Music Staves, holds 87,678 incipits of real music, the first notes by which a work is identified, each on one stave, exported from the RISM dataset in Plaine & Easie code and engraved by Verovio in one of three fonts, Leipzig, Bravura and Gootville ([Calvo-Zaragoza and Rizo (2018a)](#ref-CR2018a)). Each incipit has five files: its Plaine & Easie code, its image, its MEI encoding and two sequences of tokens separated by tabs. The semantic encoding gives what each symbol means, as `note-Bb4_eighth`; the agnostic encoding gives each symbol's shape and its place on the stave, as `note.eighth-L4`, without musical meaning. A network of convolutional and recurrent layers trained with the Connectionist Temporal Classification (CTC) loss, the kind of model trained on lines of text, learns either sequence from the images of the staves. Camera-PrIMuS holds the same incipits, their images distorted with GraphicsMagick to resemble photographs of sheet music, with irregular lighting, rotations and blurring ([Calvo-Zaragoza and Rizo (2018b)](#ref-CR2018b)).

## GrandStaff and OLiMPiC, Printed Piano Music

Piano music is not easily written as one sequence of tokens, and both corpora of printed piano music encode their systems in sequences made for it. GrandStaff holds 53,882 printed piano scores of one system each, in modern stave notation, encoded in Humdrum `**kern` and in a form of it adapted for transcription ([Ríos-Vila et al. (2023)](#ref-RRIC2023a)). Its scores are original works of six composers from the Humdrum repository, its test set of 7,000, and augmentations of their encodings, its training set of 46,882; Camera GrandStaff has the same images distorted to resemble photocopies of low quality. OLiMPiC, the OpenScore Lieder Linearized MusicXML Piano Corpus, holds systems of the piano songs of the OpenScore Lieder corpus in MusicXML and in Linearized MusicXML, a sequence of tokens kept close to MusicXML, so that an end-to-end model is trained on it directly and its output is converted to MusicXML ([Mayer et al. (2024)](#ref-MSHP2024a)). Its development and test sets hold 1,438 and 1,493 systems, each with an image from IMSLP. OLiMPiC is published under CC BY-SA 4.0.

## SEILS and GUATEMALA, Staves in Mensural Notation

SEILS and GUATEMALA, two corpora of early music in mensural notation, share one repository on GitHub, each stave an image with its sequence of symbols, prepared for training an end-to-end model. SEILS, the Symbolically Encoded Il Lauro Secco, holds 1,136 staves of Il Lauro Secco, an anthology of Italian madrigals of the 16th century for five voices ([Parada-Cabaleiro et al. (2017)](#ref-PBBS2017a)), printed in white mensural notation, the most common notation of European printed music in the Renaissance; its editors encoded it in `**mens` and MEI, and made agnostic and semantic encodings for optical music recognition from the `**mens` files ([Parada-Cabaleiro, Batliner and Schuller (2019)](#ref-PBS2019a)). GUATEMALA holds 3,260 staves of the Guatemalan choirbook GCA-Gaha 1, a manuscript of 27 pieces, 12 masses and 15 short polyphonic pieces, to which a semi-automatic pipeline from page images to aligned symbolic scores was applied ([Thomae (2026)](#ref-Tho2026a)). Each stave is encoded in Humdrum `**mens`, one token to a line; for training, each token is split into smaller ones, the start of a ligature, the note's shape, its colouration, its pitch and its accidental, which makes the vocabulary smaller. In mensural notation a note's duration depends on the mensuration sign and on the notes around it, so the symbols read from a stave are interpreted before they become a score.

## Which Transcription Guidelines a Model Learns from Its Corpus

A model writes text as its training corpus was transcribed. Trained on CATMuS Medieval, whose transcriptions are graphematic, it keeps abbreviations as written, each mark of abbreviation a character of its own ([Clérice et al. (2024)](#ref-CPVCC...2024a)). Trained on TRIDIS, whose transcriptions are semi-diplomatic, it expands abbreviations and normalises letter forms. Corpora under different guidelines are therefore not simply added together: their transcriptions are first brought to the same guidelines, or the model is trained on them in stages, the corpus under the guidelines wanted coming last, as MEDUSA is trained ([Moins et al. (2026)](#ref-MHCCC...2026a)). A model is compared with another only on a test set transcribed under the guidelines both follow.

## Querying the Corpora, Models and Compositions in SQL or Julia

Under the table of the Training Corpora page, the Training Corpora of Scores page, the Music Recognition Models by Score Type page and the Famous Compositions page, the pane Query the Table holds the searches and filters most asked of that table, one tab each. Each tab is a query of the database PollisATR, in which the tables are `text_corpora`, `score_corpora`, `score_models` and `famous_compositions`. SQL, the first of its two languages, runs the query in the duckdb> terminal, where PollisATR is attached by its name. Julia runs the same query in the Julia REPL through DuckDB.jl: a session of DuckDB, made once, attaches the copy of PollisATR in `~/.pollis/databases` read-only, and each row is printed on a line. Editor opens the code in a new file, to change it before running it. The tab Medieval Sources reads four tables at once: the corpora of medieval manuscripts, the corpora of scores in mensural notation, and the famous documents and compositions of 500 to 1500, in one list.

## References

<a id="ref-BK2022b"></a>Beyer, Y. and Kåsen, A. (2022). NorHand / Dataset for Handwritten Text Recognition in Norwegian. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.6542056](https://doi.org/10.5281/zenodo.6542056)

<a id="ref-BS2023b"></a>Beyer, Y. and Solberg, P. E. (2023). NorHand v3 / Dataset for Handwritten Text Recognition in Norwegian. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.10255840](https://doi.org/10.5281/zenodo.10255840)

<a id="ref-BS2024a"></a>Beyer, Y. and Solberg, P. E. (2024). NorHand v2 / Dataset for Handwritten Text Recognition in Norwegian. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.10555698](https://doi.org/10.5281/zenodo.10555698)

<a id="ref-CR2018a"></a>Calvo-Zaragoza, J. and Rizo, D. (2018a). End-to-End Neural Optical Music Recognition of Monophonic Scores. *Applied Sciences* 8(4), 606. [doi:10.3390/app8040606](https://doi.org/10.3390/app8040606)

<a id="ref-CR2018b"></a>Calvo-Zaragoza, J. and Rizo, D. (2018b). Camera-PrIMuS: Neural End-to-End Optical Music Recognition on Realistic Monophonic Scores. In *Proceedings of the 19th International Society for Music Information Retrieval Conference*, Paris, 248–255. [doi:10.5281/zenodo.1492394](https://doi.org/10.5281/zenodo.1492394)

<a id="ref-CCR2021a"></a>Chagué, A., Clérice, T. and Romary, L. (2021). HTR-United : Mutualisons la vérité de terrain ! In *DHNord2021 - Publier, partager, réutiliser les données de la recherche : les data papers et leurs enjeux*, Lille. [hal-03398740](https://hal.science/hal-03398740)

<a id="ref-CK2026a"></a>Clérice, T. and Kiessling, B. (2026). ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition. Test set with its transcriptions, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.19884972](https://doi.org/10.5281/zenodo.19884972)

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-CKPTC...2022a"></a>Constum, T., Kempf, N., Paquet, T., Tranouez, P., Chatelain, C., Brée, S. and Merveille, F. (2022). Recognition and Information Extraction in Historical Handwritten Tables: Toward Understanding Early 20th Century Paris Census. In *Document Analysis Systems*, Lecture Notes in Computer Science, 143–157. Springer International Publishing. [doi:10.1007/978-3-031-06555-2_10](https://doi.org/10.1007/978-3-031-06555-2_10)

<a id="ref-GCGAP...2024a"></a>Grosicki, E., Carré, M., Geoffrois, E., Augustin, E., Preteux, F. and Messina, R. (2024). RIMES, complete. Dataset, CC BY-NC 4.0. Zenodo. [doi:10.5281/zenodo.10812725](https://doi.org/10.5281/zenodo.10812725)

<a id="ref-HSREA...2025a"></a>Heakl, A., Sohail, M. A., Ranjan, M., Elbadry, R., Ahmad, G. S., El-Geish, M., Maher, O., Shen, Z., Khan, F. S. and Khan, S. (2025). KITAB-Bench: A Comprehensive Multi-Domain Benchmark for Arabic OCR and Document Understanding. In *Findings of the Association for Computational Linguistics: ACL 2025*, 22006–22024. Association for Computational Linguistics. [doi:10.18653/v1/2025.findings-acl.1135](https://doi.org/10.18653/v1/2025.findings-acl.1135)

<a id="ref-KH2021b"></a>Kodym, O. and Hradiš, M. (2021). PERO layout dataset. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.19184850](https://doi.org/10.5281/zenodo.19184850)

<a id="ref-LYWW2013a"></a>Liu, C.-L., Yin, F., Wang, D.-H. and Wang, Q.-F. (2013). Online and offline handwritten Chinese character recognition: Benchmarking on new databases. *Pattern Recognition* 46(1), 155–162. [doi:10.1016/j.patcog.2012.06.021](https://doi.org/10.1016/j.patcog.2012.06.021)

<a id="ref-MB2002a"></a>Marti, U.-V. and Bunke, H. (2002). The IAM-database: an English sentence database for offline handwriting recognition. *International Journal on Document Analysis and Recognition* 5(1), 39–46. [doi:10.1007/s100320200071](https://doi.org/10.1007/s100320200071)

<a id="ref-MSHP2024a"></a>Mayer, J., Straka, M., Hajič, J. and Pecina, P. (2024). Practical End-to-End Optical Music Recognition for Pianoform Music. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 55–73. Springer Nature Switzerland. [doi:10.1007/978-3-031-70552-6_4](https://doi.org/10.1007/978-3-031-70552-6_4)

<a id="ref-MHCCC...2026a"></a>Moins, T., Hensley, B., Cafiero, F., Camps, J.-B., Conte, L., Guidi, É., Kapitan, K. A., Macedo, C., Peratello, P., Vermaas, C. and Vidal-Gorène, C. (2026). MEDUSA: A Curriculum-Based Vision-Language Framework for Multilingual Medieval Handwritten Text Recognition. In *8th International Workshop on Historical Document Imaging and Processing (HIP’26)*, Wien. [hal-05744493](https://enc.hal.science/hal-05744493)

<a id="ref-MH2019a"></a>Muehlberger, G. and Hackl, G. (2019). NewsEye / READ OCR training dataset from Austrian Newspapers (19th C.). Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.3387369](https://doi.org/10.5281/zenodo.3387369)

<a id="ref-NDL2022a"></a>National Diet Library (2022). Public Domain OCR Training Dataset (FY2021 Project of OCR Text Conversion of Digitised Materials). Dataset, Public Domain Mark. [github.com/ndl-lab/pdmocrdataset-part1](https://github.com/ndl-lab/pdmocrdataset-part1)

<a id="ref-Ope2022b"></a>Open Islamicate Texts Initiative (2022). Arabic Print Data. Dataset. GitHub. [github.com/OpenITI/arabic_print_data](https://github.com/OpenITI/arabic_print_data)

<a id="ref-PBBS2017a"></a>Parada-Cabaleiro, E., Batliner, A., Baird, A. and Schuller, B. (2017). The SEILS Dataset: Symbolically Encoded Scores in Modern-Early Notation for Computational Musicology. In *Proceedings of the 18th International Society for Music Information Retrieval Conference*, Suzhou, 575–581. [doi:10.5281/zenodo.1415163](https://doi.org/10.5281/zenodo.1415163)

<a id="ref-PBS2019a"></a>Parada-Cabaleiro, E., Batliner, A. and Schuller, B. (2019). A Diplomatic Edition of Il Lauro Secco: Ground Truth for OMR of White Mensural Notation. In *Proceedings of the 20th International Society for Music Information Retrieval Conference*, Delft, 557–564. [doi:10.5281/zenodo.3527867](https://doi.org/10.5281/zenodo.3527867)

<a id="ref-RRIC2023a"></a>Ríos-Vila, A., Rizo, D., Iñesta, J. M. and Calvo-Zaragoza, J. (2023). End-to-end optical music recognition for pianoform sheet music. *International Journal on Document Analysis and Recognition (IJDAR)* 26(3), 347–362. [doi:10.1007/s10032-023-00432-z](https://doi.org/10.1007/s10032-023-00432-z)

<a id="ref-RMSK2017a"></a>Romanov, M., Miller, M. T., Savant, S. B. and Kiessling, B. (2017). Important New Developments in Arabographic Optical Character Recognition (OCR). arXiv:1703.09550. [doi:10.48550/arXiv.1703.09550](https://doi.org/10.48550/arXiv.1703.09550)

<a id="ref-RFSST...2013a"></a>Romero, V., Fornés, A., Serrano, N., Sánchez, J. A., Toselli, A. H., Frinken, V., Vidal, E. and Lladós, J. (2013). The ESPOSALLES database: An ancient marriage license corpus for off-line handwriting recognition. *Pattern Recognition* 46(6), 1658–1669. [doi:10.1016/j.patcog.2012.11.024](https://doi.org/10.1016/j.patcog.2012.11.024)

<a id="ref-SBJLK...2021a"></a>Stökl Ben Ezra, D., Brown-DeVost, B., Jablonski, P., Lapin, H., Kiessling, B. and Lolli, E. (2021). BiblIA - a General Model for Medieval Hebrew Manuscripts and an Open Annotated Dataset. In *The 6th International Workshop on Historical Document Imaging and Processing*, 61–66. ACM. [doi:10.1145/3476887.3476896](https://doi.org/10.1145/3476887.3476896)

<a id="ref-SHKMH2021a"></a>Stutzmann, D., Hamel, S., Kernier, I. de, Mühlberger, G. and Hackl, G. (2021). HIMANIS Guérin. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.5535306](https://doi.org/10.5281/zenodo.5535306)

<a id="ref-SMH2017a"></a>Stutzmann, D., Moufflet, J.-F. and Hamel, S. (2017). La recherche en plein texte dans les sources manuscrites médiévales : enjeux et perspectives du projet HIMANIS pour l’édition électronique. *Médiévales* 73, 67–96. [doi:10.4000/medievales.8198](https://doi.org/10.4000/medievales.8198)

<a id="ref-STC2021a"></a>Stutzmann, D., Torres Aguilar, S. and Chaffenet, P. (2021). HOME-Alcar: Aligned and Annotated Cartularies. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.5600884](https://doi.org/10.5281/zenodo.5600884)

<a id="ref-TFBMK2023a"></a>Tarride, S., Faine, T., Boillet, M., Mouchère, H. and Kermorvant, C. (2023a). Handwritten Text Recognition from Crowdsourced Annotations. In *Proceedings of the 7th International Workshop on Historical Document Imaging and Processing*, 1–6. ACM. [doi:10.1145/3604951.3605517](https://doi.org/10.1145/3604951.3605517)

<a id="ref-TFBMK2023b"></a>Tarride, S., Faine, T., Boillet, M., Mouchère, H. and Kermorvant, C. (2023b). The Belfort dataset: Handwritten Text Recognition from Crowdsourced Annotations. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.8041668](https://doi.org/10.5281/zenodo.8041668)

<a id="ref-TSGBA...2024a"></a>Tarride, S., Schneider, Y., Generali-Lince, M., Boillet, M., Abadie, B. and Kermorvant, C. (2024). Improving Automatic Text Recognition with Language Models in the PyLaia Open-Source Library. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 387–404. Springer Nature Switzerland. [doi:10.1007/978-3-031-70549-6_23](https://doi.org/10.1007/978-3-031-70549-6_23)

<a id="ref-TO2018a"></a>Tesseract OCR (2018). langdata_lstm: Data Used for LSTM Model Training. Dataset, Apache License 2.0. GitHub. [github.com/tesseract-ocr/langdata_lstm](https://github.com/tesseract-ocr/langdata_lstm)

<a id="ref-Tho2026a"></a>Thomae, M. E. (2026). Semi-Automatic Pipeline for the Transcription of Mensural Polyphony into Symbolic Interpreted Scores. *Transactions of the International Society for Music Information Retrieval* 9(1), 293–308. [doi:10.5334/tismir.292](https://doi.org/10.5334/tismir.292)

<a id="ref-Tor2025a"></a>Torres Aguilar, S. (2025). TRIDIS: A Comprehensive Medieval and Early Modern Corpus for HTR and NER. arXiv:2503.22714. [doi:10.48550/arXiv.2503.22714](https://doi.org/10.48550/arXiv.2503.22714)

## See Also
- [Beyond CATMuS Medieval](beyond-catmus.md)
- [Overview](overview.md)
- [Factsheet](factsheet.md)
