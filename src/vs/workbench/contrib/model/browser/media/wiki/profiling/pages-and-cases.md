# Pages and Cases

The pages of the benchmark of `Seshat.jl` that Profiling runs, where each comes from and how it is fixed, and the models each case runs on them.

## How the Pages of the Benchmark Are Fixed

Each set of pages in Profiling is fixed so that it never changes between two runs: a page of Wikisource by the revision of its text and the SHA-1 checksum of its scan, a file of a repository on GitHub by the commit it is read at, and a file published elsewhere by its SHA-256 checksum. Two pages cannot be downloaded by a script from their publishers, the Greek Government Gazette and the page of the National Diet Library, and are kept unchanged as files of the release `benchmark-1` of `Seshat.jl` on GitHub, with their checksums. Pages and Models (Step 1.2) checks each page it downloads against its revision or checksum, and stops with an error when one differs. Its authoritative transcription comes with each page: the lines of its ALTO or PascalVOC file, the text of its Wikisource page, or the text of its PDF.

## The Transcription Sets of Profiling

| Set | Pages | Source | Fixed By |
|---|---|---|---|
| Latin manuscript | Folios 230r and 230v of Leipzig, Universitätsbibliothek, Ms 758 | CREMMA Medieval LAT, through `example_document(:leipzig_ms758)` of `Seshat.jl` | Commit |
| Greek | Page 1370 of the Government Gazette of the Hellenic Republic, issue A 84 of 13 April 2020, its body lines cut from their boxes in the PDF | et.gr, kept on the release `benchmark-1` | SHA-256 |
| Russian | Page `024d35035e81`, a Russian book of the 18th century | ALTO in `mary-lev/llm-ocr`, image in `mary-lev/historical-ocr-analysis`, on GitHub | Commit |
| Chinese | Page 5 of the scan of issue 7 of 1990 of the State Council Gazette | Chinese Wikisource | Revision and SHA-1 |
| Japanese | Page `1079343_R0000058` of the group `tosho_1900_bunkei` ([National Diet Library (2022)](#ref-NDL2022a)) | Kept on the release `benchmark-1` | SHA-256 |
| Hindi | Page 20 of the scan of *Aaj Bhi Khare Hain Talaab* | Hindi Wikisource | Revision and SHA-1 |
| Bangla | Page 41 of the scan of *Chander Pahar* | Bangla Wikisource | Revision and SHA-1 |
| Arabic | The first fifty lines of Ibn al-Faqih's *Kitab al-Buldan*, each an image | `OpenITI/OCR_GS_Data` on GitHub | Commit |
| Layout | Page 3 of the vignette of `Seshat.jl` | The repository of `Seshat.jl`, through `example_document(:seshat_pages)` | Commit |

## The Transcription Cases of Profiling

| Case | Lines Found By | Read By | Measured On |
|---|---|---|---|
| `leipzig-catmus` | BLLA, of Kraken ([Kiessling (2019)](#ref-Kie2019a)) | CATMuS Medieval, trained on the dataset of [Clérice et al. (2024)](#ref-CPVCC...2024a) | Characters and words, NFD |
| `greek-gazette-ppocrv5` | The boxes of the PDF | PP-OCRv5 Greek ([Cui et al. (2025)](#ref-CSLGZ...2025a)) | Characters and words, NFC |
| `russian-trocr` | The lines of the ALTO file | ru-trocr-1700s, a TrOCR model ([Li et al. (2023)](#ref-LLCCL...2023a)) | Characters and words, NFC |
| `chinese-ppocrv6` | PP-OCRv6 [Medium] | PP-OCRv6 [Medium] | Letters and digits, NFKC |
| `japanese-ndlocr` | The boxes of the PascalVOC file | NDLOCR-Lite | Letters and digits, NFKC |
| `hindi-ppocrv5` | BLLA | PP-OCRv5 Devanagari | Characters and words, NFC |
| `bangla-paddleocrvl` | BLLA | PaddleOCR-VL-1.6-Bangla, a vision-language model | Characters and words, NFC |
| `arabic-openiti` | Each line its own image | OpenITI Printed Arabic ([Kiessling (2022)](#ref-Kie2022a)), from right to left | Characters and words, NFD |
| `layout-doclayoutv4` | PP-DocLayoutV4, its regions | – | Times and memory only |

The Chinese and Japanese pages are measured on their letters and digits alone, after NFKC normalisation, and without a word error rate, as they write no spaces between words.

## The Training Cases of Profiling

The three training cases of Profiling fine-tune a recognition model on the lines of four folios of Leipzig, Universitätsbibliothek, Ms 758, 228r to 229v, for three epochs, with folio 230r set aside for validation, then measure the fine-tuned model on folios 230v and 231r, which it has not seen, and give its character and word error rates there. Each runs `fine_tune(:leipzig_ms758)` of `Seshat.jl` with the gradient it computes by hand, and writes the fine-tuned model to a temporary folder whose size is measured and which is then removed.

| Case | Recognition Model | Network |
|---|---|---|
| `train-catmus` | CATMuS Medieval | A Kraken network |
| `train-ppocrv6` | PP-OCRv6 [Medium] | A PaddleOCR network, the largest of the three |
| `train-pylaia` | Himanis | A PyLaia network ([Tarride et al. (2024)](#ref-TSGBA...2024a)) |

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-CSLGZ...2025a"></a>Cui, C., Sun, T., Lin, M., Gao, T., Zhang, Y., Liu, J., Wang, X., Zhang, Z., Zhou, C., Liu, H., Zhang, Y., Lv, W., Huang, K., Zhang, Y., Zhang, J., Zhang, J., Liu, Y., Yu, D. and Ma, Y. (2025). PaddleOCR 3.0 Technical Report. arXiv. [doi:10.48550/arXiv.2507.05595](https://doi.org/10.48550/arXiv.2507.05595)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2022a"></a>Kiessling, B. (2022). Printed Arabic Base Model Trained on the OpenITI Corpus. Recognition model trained with Kraken, CC0 1.0. Zenodo. [doi:10.5281/zenodo.7050296](https://doi.org/10.5281/zenodo.7050296)

<a id="ref-LLCCL...2023a"></a>Li, M., Lv, T., Chen, J., Cui, L., Lu, Y., Florencio, D., Zhang, C., Li, Z. and Wei, F. (2023). TrOCR: Transformer-Based Optical Character Recognition with Pre-trained Models. In *Proceedings of the AAAI Conference on Artificial Intelligence*, vol. 37, no. 11, 13094–13102. Association for the Advancement of Artificial Intelligence (AAAI). [doi:10.1609/aaai.v37i11.26538](https://doi.org/10.1609/aaai.v37i11.26538)

<a id="ref-NDL2022a"></a>National Diet Library (2022). Public Domain OCR Training Dataset (FY2021 Project of OCR Text Conversion of Digitised Materials). Dataset, Public Domain Mark. [github.com/ndl-lab/pdmocrdataset-part1](https://github.com/ndl-lab/pdmocrdataset-part1)

<a id="ref-TSGBA...2024a"></a>Tarride, S., Schneider, Y., Generali-Lince, M., Boillet, M., Abadie, B. and Kermorvant, C. (2024). Improving Automatic Text Recognition with Language Models in the PyLaia Open-Source Library. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 387–404. Springer Nature Switzerland. [doi:10.1007/978-3-031-70549-6_23](https://doi.org/10.1007/978-3-031-70549-6_23)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Reading the Measures](measures.md)
