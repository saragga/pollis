# ATR Benchmarks

The ATR Benchmarks page, in Explore > Transcription > Browse ATR Benchmarks..., lists the benchmarks on which models of automatic text recognition (ATR) are scored, for line detection, recognition, document parsing and map text, and the leaderboards that rank models on them. Pollis keeps them in three tables of the PollisATR database: benchmarks, leaderboards and metrics.

## What an ATR Benchmark Measures

An ATR benchmark is a test set of page images, each with an authoritative transcription or marks made by hand, and a way of scoring a model's output against them. A line detection benchmark marks the baseline of each line, the line its letters stand on, and scores the baselines a model finds. A recognition benchmark gives the text of each line or page and scores the text a model reads, by its character and word error rates. A document parsing benchmark scores how a model reads a whole page: the regions it finds and their kinds, and its text, formulas, tables and reading order. A map text benchmark marks each word of a map by a polygon, with its text, and the words that form a phrase. A benchmark's test pages are kept apart from the pages a model is trained on.

## The Benchmarks on the ATR Benchmarks Page

| Benchmark | Task | Material | Test pages | Scored |
|---|---|---|---|---|
| **cBAD 2019** | Line Detection | Handwritten and printed archival pages | 1,511 | Locally |
| **READ 2016** | Recognition | Handwritten council minutes, 1470–1805 | 50 | Locally |
| **CMMHWR26** | Recognition | Medieval manuscripts | 92 | Locally |
| **BiblIA** | Recognition | Medieval Hebrew manuscripts | 19 | Locally |
| **METATR** | Recognition | Printed and handwritten, 29 languages | 453 images | Data not yet published |
| **OmniDocBench** | Document Parsing | PDF pages of 10 document types | 1,651 | Locally |
| **PureDocBench** | Document Parsing | Pages made from HTML and CSS | 1,475 | Locally |
| **MapText 2025** | Map Text | Historical maps | 889 map sheets | By submission |

## cBAD 2019: Baseline Detection on Archival Pages

The ICDAR 2019 Competition on Baseline Detection (cBAD 2019) scores how well a model finds the baselines of the lines of a page ([Diem et al. (2019)](#ref-DKSG2019a)). It holds 3,021 page images from seven European archives, among them drawings, medieval handwriting, engravings and historical prints: 755 pages for training, 755 for evaluation and 1,511 for testing, each with a PAGE file that marks the baseline of every line ([Rabaev and Litvak (2025)](#ref-RL2025a)). The version of its data on Zenodo published after the competition includes the baselines of the test pages, so a model can be scored on one's own computer. Its pages are under CC BY 4.0.

## The Baseline Evaluation Scheme of cBAD

cBAD scores baselines by the evaluation scheme of READ-BAD ([Grüning et al. (2018)](#ref-GLDKF2018a)). Baseline precision is the share of the baselines found that lie on baselines of the authoritative marks, within a tolerance that depends on the spacing of the page's lines. Baseline recall is the share of the authoritative baselines that the baselines found cover. The F-value, their harmonic mean, ranks the models. Transkribus publishes the code of the scheme on GitHub as TranskribusBaseLineEvaluationScheme.

## READ 2016: Recognition of Early Modern German Council Minutes

The ICFHR 2016 Competition on Handwritten Text Recognition on the READ Dataset scores how well a model reads lines of handwriting ([Sánchez et al. (2016)](#ref-SRTV2016a)). Its 450 pages come from the Ratsprotokolle, the minutes of council meetings held from 1470 to 1805, in Early Modern German, written by several hands. They are split into 350 pages for training, 50 for validation and 50 for testing, 10,550 lines in all. Each line has its baseline, its outline and a diplomatic transcription, in PAGE files. The competition ranked models by the mean of their word and character error rates, in two tracks: one with its own training data only, and one with any training data. Its data are on Zenodo, under CC BY 4.0, the test pages with their transcriptions.

## CMMHWR26: Medieval Handwriting in Languages Seen and Unseen

The ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition (CMMHWR26) scores how well a model reads medieval manuscripts in languages it was and was not trained on ([Clérice and Kiessling (2026)](#ref-CK2026a)). Its training data is the CATMuS Medieval dataset. Its test set has 92 pages and 7,059 lines in three tasks: French, Latin and Spanish, languages of the training data (Task 1); Occitan, a Romance language absent from it (Task 2); and Czech, a language of another family (Task 3). The competition's site gives each team's best character and word error rates on each task. The test pages are on Zenodo with their transcriptions in ALTO files, under CC BY 4.0.

## BiblIA: Medieval Hebrew Manuscripts in Square Script

BiblIA scores how well a model reads medieval Hebrew manuscripts in square script, in Ashkenazi and Sephardi hands and hands written in Italy ([Stökl Ben Ezra et al. (2021)](#ref-SBJLK...2021a)). Its 202 pages come from 94 manuscripts of the Bibliothèque nationale de France and the Vatican Library, most of them of the Hebrew Bible and a few of rabbinic texts, in Hebrew and Aramaic. Its catalogue marks 19 pages for testing and the rest for training, and gives each page's hand, date and genre. Each line has its topline, as Hebrew letters hang from a ruled line, its outline and the transcription of the consonants of the main text, without vowel points, in ALTO files. Most transcriptions were made by aligning existing digital texts with the images and then corrected by hand. The article gives the accuracy of a general model and of a model for each hand on the test pages, and the word error rate of the general model. The data are on Zenodo under CC BY-NC-SA 4.0; the images of the Vatican Library are not in the download, but its catalogue links each to the library's IIIF server.

## METATR: A Multilingual Benchmark That Grows

METATR is a benchmark of automatic text recognition across languages, scripts and centuries, meant to grow with new datasets and models ([Boillet, Tarride and Kermorvant (2026)](#ref-BTK2026a)). Its version 1.0 holds 453 images of full pages, double pages and paragraphs, chosen from the test sets of 17 datasets, among them READ-2016, IAM, RIMES, RASM and Churro, in 29 languages, printed and handwritten, from the 9th century to today. It scores each system by its character error rate on each dataset and each language, on texts lowercased, their line breaks made spaces. The article says its data and evaluation code will be made public; until they are, the ATR Benchmarks page shows a dash for its data.

## MapText 2025: Words and Phrases on Historical Maps

The ICDAR 2025 Competition on Historical Map Text Detection, Recognition, and Linking (MapText 2025) scores how well a model finds, reads and groups the words of maps ([Lin et al. (2025)](#ref-LTLJC...2025a)). Its tiles, 2,000 by 2,000 pixels, are cut from three collections: maps of the David Rumsey Historical Map Collection from 1623 to 2012, French land registers of the 19th century, mostly handwritten, and topographic maps of Taiwan of 1900 to 1960, in Traditional Chinese. Each word is marked by a polygon with its text, and the words of a phrase, such as a place name of several words, are linked in order. Its four tasks are word detection, phrase detection, word detection and recognition, and phrase detection and recognition. The test tiles are published without their marks: a result is scored by sending it to the Robust Reading Competition site, which keeps taking entries after the competition.

## The Measures of MapText 2025

MapText 2025 scores a word found as a match when its polygon overlaps an authoritative word's by more than half of their union ([Lin et al. (2025)](#ref-LTLJC...2025a)). Precision is the share of the words found that match, recall the share of the authoritative words matched, and tightness the mean overlap of the polygons matched. For recognition, character accuracy is the mean of one minus the normalised edit distance between the text of each word matched and its authoritative text. For phrases, link precision and link recall count the links between words next to each other in a phrase. Each task ranks models by the harmonic mean of its measures.

## PureDocBench: One Page in Clean, Digital and Real Images

PureDocBench holds 1,475 pages in 10 domains and 66 subcategories: academic, education, legal and government, business, finance, medical, publishing, technical, logistics and certificates. Each page is made from an HTML and CSS source, which also gives its annotations of text, formulas, tables and reading order, checked by automated validation and human review. Each page is given as three images with the same content and annotations: Clean, the page as rendered; Digital, the page degraded by computer; and Real, the page printed and captured, or shared, in real conditions. Fifteen degradation operations, of printing, paper, capture and digital processing, are combined in ten scene profiles. Because the content stays the same across the three images, a model's scores on Clean, Digital and Real can be compared directly. Its authors scored 58 models, whose scores drop on average by 3.34 points on Digital and 11.61 points on Real, relative to Clean ([Li et al. (2026)](#ref-LMCZS...2026a)). The data are on Hugging Face as `zhihengli-casia/puredocbench`, in ten parts.

## OmniDocBench: Pages of Many Document Types with Block-Level Annotations

OmniDocBench holds 1,651 PDF pages of academic papers, slides, books and textbooks, exam papers, handwritten notes, magazines, research and financial reports, and newspapers, in English, Simplified Chinese and pages mixing the two, in single-column, double-column, three-column and mixed layouts. Each page locates 28 kinds of block, such as text paragraphs, headings and tables, and 4 kinds of span, such as text lines and inline formulas. Each located element has its text, each formula its LaTeX, and each table both its LaTeX and its HTML; the blocks have their reading order. Page attributes (such as the document type, language, layout and a watermark), text attributes and table attributes let a model be scored on one kind of page at a time. Its evaluation code scores a model end to end, or on one task alone: layout detection, by mean average precision, text, formulas or tables ([Ouyang et al. (2025)](#ref-OQZZZ...2025a)). The data are on Hugging Face as `opendatalab/OmniDocBench`.

## The Overall Score of PureDocBench and OmniDocBench

PureDocBench and OmniDocBench rank models by the same Overall score: the mean of three numbers, each out of 100. The first is the text score, 100 times one minus the normalised edit distance of the text. The second is the formula score, Character Detection Matching (CDM), which renders the formula read and the authoritative formula and matches their characters on the image. The third is the table score, Tree-Edit-Distance-based Similarity (TEDS), which compares the structure and the cells of two HTML tables. Reading order is reported apart, as the edit distance between the order of the blocks read and the authoritative order, and does not enter the Overall score. PureDocBench reports the Overall score on each of its three images, Clean, Digital and Real, and their mean, Avg3, by which its leaderboard is ordered.

## Character and Word Error Rates of Recognition Benchmarks

READ 2016, CMMHWR26 and METATR score the text a model reads by its character error rate (CER): the number of characters to insert, delete or replace to turn the text read into the authoritative transcription, divided by the number of characters of the authoritative transcription. The word error rate (WER) is the same count in words. BiblIA gives accuracy in place of the CER: one minus the character error rate, in percent, as Kraken reports it, so that a higher value is better. A lower rate is better, and a rate can pass 100% when the text read is much longer than the authoritative one. Two error rates are compared only when they were computed on the same pages under the same rules: whether case, punctuation and line breaks count, and how abbreviations are written in the authoritative transcription.

## The Leaderboards on the ATR Benchmarks Page

The Leaderboards pane of the ATR Benchmarks page groups the leaderboards by task, each with the benchmark it ranks models on, where it is, the measures it gives and the one it ranks by. Measures are written by their names, except those as well known as the character error rate (CER), the word error rate (WER) and the mean average precision (mAP), whose abbreviations are explained under the table. A leaderboard is Live when it is kept up to date or open to new entries, as those of OmniDocBench and PureDocBench and the Robust Reading Competition's for MapText 2025. It is Closed when it gives the final results of a competition, as that of CMMHWR26. It is a Published Table when it is a table of an article, as those of cBAD 2019, READ 2016 and METATR; [Rabaev and Litvak (2025)](#ref-RL2025a) gather in one table the results of cBAD 2019's entries and of later studies scored in the same way. A benchmark whose test marks are published is scored locally, with its evaluation code; one whose test marks are withheld is scored only by submission.

## ATR Benchmarks and Training Corpora for Transcription

The benchmarks on the ATR Benchmarks page and the corpora on the Training Corpora page serve different purposes. A training corpus holds lines of manuscripts and printed books transcribed by hand, with their baselines, on which a model learns to read a hand or a typeface. A benchmark is a test set, kept apart from a model's training, with a fixed way of scoring and results that others can compare with. Some collections are both: CMMHWR26 tests models trained on the CATMuS Medieval corpus, and the test pages of READ 2016 are among those METATR draws on.

## References

<a id="ref-BTK2026a"></a>Boillet, M., Tarride, S. and Kermorvant, C. (2026). METATR: A Multilingual, Evolving Benchmark for Automatic Text Recognition. In *Document Analysis and Recognition - ICDAR 2026*, 20–36. Springer Nature Switzerland. [doi:10.1007/978-3-032-36039-7_2](https://doi.org/10.1007/978-3-032-36039-7_2)

<a id="ref-CK2026a"></a>Clérice, T. and Kiessling, B. (2026). ICDAR 2026 Competition on Multilingual Medieval Handwriting Recognition. Zenodo. [doi:10.5281/zenodo.19884972](https://doi.org/10.5281/zenodo.19884972)

<a id="ref-DKSG2019a"></a>Diem, M., Kleber, F., Sablatnig, R. and Gatos, B. (2019). cBAD: ICDAR2019 Competition on Baseline Detection. In *2019 International Conference on Document Analysis and Recognition (ICDAR)*, 1494–1498. IEEE. [doi:10.1109/ICDAR.2019.00240](https://doi.org/10.1109/ICDAR.2019.00240)

<a id="ref-GLDKF2018a"></a>Grüning, T., Labahn, R., Diem, M., Kleber, F. and Fiel, S. (2018). READ-BAD: A New Dataset and Evaluation Scheme for Baseline Detection in Archival Documents. In *2018 13th IAPR International Workshop on Document Analysis Systems (DAS)*, 351–356. IEEE. [doi:10.1109/DAS.2018.38](https://doi.org/10.1109/DAS.2018.38)

<a id="ref-LMCZS...2026a"></a>Li, Z., Ma, Z., Chen, J., Zhang, J., Su, Z., Zhang, Y., Yu, Z., Liu, R., Lv, X., Li, B., Gao, J., Zhang, Z., Yuan, C., Li, B. and Hu, W. (2026). How Far Is Document Parsing from Solved? PureDocBench: A Source-Traceable Benchmark across Clean, Degraded, and Real-World Settings. arXiv:2605.07492. [doi:10.48550/arXiv.2605.07492](https://doi.org/10.48550/arXiv.2605.07492)

<a id="ref-LTLJC...2025a"></a>Lin, Y., Tual, S., Li, Z., Jang, L., Chiang, Y.-Y., Weinman, J., Chazalon, J., Carlinet, E., Perret, J., Abadie, N., Duménieu, B., Chan, T.-C., Liao, H.-M., Su, W.-R., Zou, M., Dai, T., Petitpierre, R., Vaienti, B., Kaplan, F., di Lenardo, I., Baek, Y., Hentschel, M., Nakagome, Y., Shuta, I., Lee, J. and Choi, C. (2025). ICDAR 2025 Competition on Historical Map Text Detection, Recognition, and Linking. In *Document Analysis and Recognition - ICDAR 2025*, 568–585. Springer Nature Switzerland. [doi:10.1007/978-3-032-04630-7_33](https://doi.org/10.1007/978-3-032-04630-7_33)

<a id="ref-OQZZZ...2025a"></a>Ouyang, L., Qu, Y., Zhou, H., Zhu, J., Zhang, R., Lin, Q., Wang, B., Zhao, Z., Jiang, M., Zhao, X., Shi, J., Wu, F., Chu, P., Liu, M., Li, Z., Xu, C., Zhang, B., Shi, B., Tu, Z. and He, C. (2025). OmniDocBench: Benchmarking Diverse PDF Document Parsing with Comprehensive Annotations. In *2025 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 24838–24848. IEEE. [doi:10.1109/cvpr52734.2025.02313](https://doi.org/10.1109/cvpr52734.2025.02313)

<a id="ref-RL2025a"></a>Rabaev, I. and Litvak, M. (2025). Recent advances in text line segmentation and baseline detection in historical document images: a systematic review. *International Journal on Document Analysis and Recognition (IJDAR)*, 29(1), 3–39. [doi:10.1007/s10032-025-00526-w](https://doi.org/10.1007/s10032-025-00526-w)

<a id="ref-SBJLK...2021a"></a>Stökl Ben Ezra, D., Brown-DeVost, B., Jablonski, P., Lapin, H., Kiessling, B. and Lolli, E. (2021). BiblIA - a General Model for Medieval Hebrew Manuscripts and an Open Annotated Dataset. In *The 6th International Workshop on Historical Document Imaging and Processing*, 61–66. ACM. [doi:10.1145/3476887.3476896](https://doi.org/10.1145/3476887.3476896)

<a id="ref-SRTV2016a"></a>Sánchez, J. A., Romero, V., Toselli, A. H. and Vidal, E. (2016). ICFHR2016 Competition on Handwritten Text Recognition on the READ Dataset. In *2016 15th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 630–635. IEEE. [doi:10.1109/ICFHR.2016.0120](https://doi.org/10.1109/ICFHR.2016.0120)

## See Also
- [Training Corpora](training-corpora.md)
- [Overview](overview.md)
- [Factsheet](factsheet.md)
