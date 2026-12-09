# Document Parsing Benchmarks

The Document Parsing Benchmarks page, in Explore > Transcription > Browse Document Parsing Benchmarks..., lists benchmarks on which models that read whole pages are scored: their text, formulas, tables and reading order. Each benchmark opens at its source, from which it is downloaded with its evaluation code and its leaderboard.

## What a Document Parsing Benchmark Measures

Document parsing turns the image of a page into structured text: the paragraphs and headings in their reading order, each formula in LaTeX and each table in HTML or LaTeX. A document parsing benchmark holds page images with these parts annotated, and evaluation code that compares a model's output with the annotations, part by part. Text is scored by the edit distance between the text read and the annotated text, normalised by its length. Formulas are scored by Character Detection Matching (CDM), which renders the formula read and the annotated formula and matches their characters on the image. Tables are scored by Tree-Edit-Distance-based Similarity (TEDS), which compares the structure and the cells of two HTML tables. Reading order is scored by the edit distance between the order of the blocks read and the annotated order. The models scored are pipelines, which find the blocks of a page and then read each, end-to-end parsers, and general vision-language models.

## The Benchmarks on the Document Parsing Benchmarks Page

| Benchmark | Pages | Languages | Annotations | Licence |
|---|---|---|---|---|
| **PureDocBench** | 1,475 pages, each in Clean, Digital and Real images (4,425 images) | Mostly Chinese and English | Text, formulas, tables and reading order, taken from each page's source | CC BY 4.0 |
| **OmniDocBench** | 1,651 PDF pages of 10 document types | English, Simplified Chinese and pages mixing the two | Located blocks and spans, text, formulas in LaTeX, tables in LaTeX and HTML, reading order and attributes | Research use only |

## PureDocBench: One Page in Clean, Digital and Real Images

PureDocBench holds 1,475 pages in 10 domains and 66 subcategories: academic, education, legal and government, business, finance, medical, publishing, technical, logistics and certificates. Each page is made from an HTML and CSS source, which also gives its annotations of text, formulas, tables and reading order, checked by automated validation and human review. Each page is given as three images with the same content and annotations: Clean, the page as rendered; Digital, the page degraded by computer; and Real, the page printed and captured, or shared, in real conditions. Fifteen degradation operations, of printing, paper, capture and digital processing, are combined in ten scene profiles. Because the content stays the same across the three images, a model's scores on Clean, Digital and Real can be compared directly. Its authors scored 58 models, whose scores drop on average by 3.34 points on Digital and 11.61 points on Real, relative to Clean ([Li et al. (2026)](#ref-LMCZS...2026a)). The data are on Hugging Face as `zhihengli-casia/puredocbench`, in ten parts.

## OmniDocBench: Pages of Many Document Types with Block-Level Annotations

OmniDocBench holds 1,651 PDF pages of academic papers, slides, books and textbooks, exam papers, handwritten notes, magazines, research and financial reports, and newspapers, in English, Simplified Chinese and pages mixing the two, in single-column, double-column, three-column and mixed layouts. Each page locates 28 kinds of block, such as text paragraphs, headings and tables, and 4 kinds of span, such as text lines and inline formulas. Each located element has its text, each formula its LaTeX, and each table both its LaTeX and its HTML; the blocks have their reading order. Page attributes (such as the document type, language, layout and a watermark), text attributes and table attributes let a model be scored on one kind of page at a time. Its evaluation code scores a model end to end, or on one task alone: layout detection, text, formulas or tables ([Ouyang et al. (2025)](#ref-OQZZZ...2025a)). The data are on Hugging Face as `opendatalab/OmniDocBench`.

## The Overall Score of PureDocBench and OmniDocBench

PureDocBench and OmniDocBench rank models by the same Overall score: the mean of three numbers, each out of 100. The first is the text score, 100 times one minus the normalised edit distance of the text. The second is the formula score, CDM. The third is the table score, TEDS. Reading order is reported apart and does not enter the Overall score. PureDocBench reports the Overall score on each of its three images, Clean, Digital and Real, and their mean, Avg3, by which its leaderboard is ordered. A model is compared with another on the same version of a benchmark's annotations, since both benchmarks publish corrections to them.

## Document Parsing Benchmarks and Training Corpora for Transcription

The benchmarks on the Document Parsing Benchmarks page and the corpora on the Training Corpora page serve different readings. A training corpus for automatic transcription holds lines of manuscripts and printed books transcribed by hand, with their baselines, on which a model learns to read a hand or a typeface, line by line. A document parsing benchmark holds pages of modern documents, mostly printed, with their structure annotated, and scores how a model reads a whole page: its blocks in order, its formulas and its tables. Its text is scored against annotations of the page's blocks, not of its lines, and the benchmark is a test set, kept apart from a model's training.

## References

<a id="ref-LMCZS...2026a"></a>Li, Z., Ma, Z., Chen, J., Zhang, J., Su, Z., Zhang, Y., Yu, Z., Liu, R., Lv, X., Li, B., Gao, J., Zhang, Z., Yuan, C., Li, B. and Hu, W. (2026). How Far Is Document Parsing from Solved? PureDocBench: A Source-Traceable Benchmark across Clean, Degraded, and Real-World Settings. arXiv:2605.07492. [doi:10.48550/arXiv.2605.07492](https://doi.org/10.48550/arXiv.2605.07492)

<a id="ref-OQZZZ...2025a"></a>Ouyang, L., Qu, Y., Zhou, H., Zhu, J., Zhang, R., Lin, Q., Wang, B., Zhao, Z., Jiang, M., Zhao, X., Shi, J., Wu, F., Chu, P., Liu, M., Li, Z., Xu, C., Zhang, B., Shi, B., Tu, Z. and He, C. (2025). OmniDocBench: Benchmarking Diverse PDF Document Parsing with Comprehensive Annotations. In *2025 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 24838–24848. IEEE. [doi:10.1109/cvpr52734.2025.02313](https://doi.org/10.1109/cvpr52734.2025.02313)

## See Also
- [Training Corpora](training-corpora.md)
- [Overview](overview.md)
- [Factsheet](factsheet.md)
