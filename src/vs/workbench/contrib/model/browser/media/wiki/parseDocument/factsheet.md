# Factsheet

## The Recognition Model PaddleOCR-VL-1.8 in Parse a Document

| Item | PaddleOCR-VL-1.8 |
|---|---|
| **Authors** | Cui et al. ([2026](#ref-CLZWZ...2026a)), PaddlePaddle |
| **Published on** | Hugging Face, PaddlePaddle/PaddleOCR-VL-1.8, at the commit 104b2c0 that `Seshat.jl` downloads |
| **Licence** | Apache License 2.0 |
| **Kind of model** | Vision-language model of documents, a folder of 1.9 GB (`model.safetensors`, `config.json`, `tokenizer.json`) |
| **Languages** | English, Chinese and others, as its model card says |
| **Input** | The image of a region, scaled to a multiple of 28 pixels each way, its area between 112,896 and 1,003,520 pixels, and a prompt for its kind |
| **Network** | A vision encoder of SigLIP's design, of 27 layers, a projector, and the decoder ERNIE-4.5 0.3B, of 18 layers; 905.6 million weights, kept in bfloat16 |
| **Output** | Text a token at a time, each the most probable of 103,424: text, OTSL for a table, LaTeX for a formula |
| **Checked against** | Transformers 5.8.1, the same tokens on three crops; PaddleX 3.8.0, given the regions and answers of `Seshat.jl`, writes the same Markdown on four pages, to the byte |
| **Used in** | Step 3, Recognition Model, and Step 4, Read the Regions |
| **Downloaded to** | A folder named `paddleocr-vl-1.8` in `models/atr` of the Pollis Cabinet, the first time it is used |

## Layout Analysis Model PP-DocLayoutV4 in Parse a Document

| Item | PP-DocLayoutV4 |
|---|---|
| **Authors** | Cui et al. ([2026](#ref-CLZWZ...2026a)), PaddlePaddle |
| **Licence** | Apache License 2.0 |
| **Kind of model** | Layout analysis model, a folder of 138 MB, installed with `Seshat.jl` |
| **Network** | An RT-DETR ([Zhao et al. (2024)](#ref-ZLXWW...2024a)), 34.4 million weights |
| **Settings** | PaddleOCR-VL-1.8's (`PADDLEOCR_VL_LAYOUT`): regions that score above 0.3, overlapping boxes of a kind suppressed, regions within others merged or kept by kind |
| **Output** | Regions of 25 kinds, each a box of four corners, in reading order |
| **Checked against** | PaddleOCR 3.8.0 and PaddleX 3.8.0, region by region |
| **Used in** | Step 2, Layout Phase |

## The Files Parse a Document Reads and Writes

| File | Step | What it holds |
|---|---|---|
| Page images, `.jpg` or `.png` | 1, read | The pages, one file each, in the order of their names |
| `.regions/<page>.alto.xml` | 2.6, written | The regions of a page, in ALTO, numbered in reading order, each with its kind |
| `layout.weights.json`, `layout.model.json` | 2.2, 2.4, written | PP-DocLayoutV4's tensors, its row of the table of models and its test |
| `reading.weights.json`, `reading.model.json` | 3.2, 3.4, written | PaddleOCR-VL-1.8's tensors, its row of the table of models and its tests |
| `parsed/<page>/<page>.md` | 5, written | A page in Markdown, as PaddleX writes it |
| `parsed/<page>/imgs/*.jpg` | 5, written | The pictures of the images, charts and seals of a page, named as its Markdown names them |
| `parsed/document.md` | 5, written | The whole document in Markdown, the pages one after another |
| `parsed/document.txt` | 5, written | The text of every region read but the tables, page by page |
| `parsed/<page>/<page>.table1.html` | 5, written | A table of a page, as an HTML page of its own |

## Key Functions of Seshat.jl in Parse a Document

| Function | Step | What it does |
|---|---|---|
| `example_document(:seshat_pages, folder)` | 1 | Downloads the example's two pages, the first time |
| `page_files`, `pages_folder` | 1 | The page images in the order of their names, and the folder the document's files are written in |
| `load_doclayout(file; PADDLEOCR_VL_LAYOUT...)` | 2.2 | Loads PP-DocLayoutV4 with PaddleOCR-VL-1.8's settings |
| `analyse_pages(model, files)` | 2.5 | The regions of each page, in reading order |
| `write_regions(files, regions)` | 2.6 | Writes the regions of each page in ALTO |
| `load_model(model_path(:paddleocr_vl))` | 3.2 | Loads PaddleOCR-VL-1.8, downloaded the first time |
| `check_model(model; source)` | 2.4, 3.4 | Tests each tensor against the shape its configuration implies |
| `read_pages_regions(model, files, regions)` | 4 | Reads each page region by region, as PaddleX 3.8 reads it, and writes it as Markdown |
| `read_page_regions(model, page)` | none | Finds the regions of one page, reads them and writes its Markdown, in one call |
| `restructure_pages(pages; merge_tables, relevel_titles)` | 5 | Joins tables that run on to the next page and gives the titles levels, as PaddleX 3.8 does |
| `write_parsed_document(folder, name, files, pages)` | 5 | Writes the document in Markdown, plain text and tables |

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-ZLXWW...2024a"></a>Zhao, Y., Lv, W., Xu, S., Wei, J., Wang, G., Dang, Q., Liu, Y. and Chen, J. (2024). DETRs Beat YOLOs on Real-time Object Detection. In *2024 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 16965–16974. IEEE. [doi:10.1109/CVPR52733.2024.01605](https://doi.org/10.1109/CVPR52733.2024.01605)

## See Also
- [Overview](overview.md)
