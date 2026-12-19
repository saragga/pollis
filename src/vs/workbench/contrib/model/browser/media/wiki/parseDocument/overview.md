# Overview

## What Parse a Document Does

Parse a Document, in Explore > Automatic Text Transcription, turns photographs or scans of printed pages into Markdown, keeping the structure of each page: its headings, paragraphs, tables, formulas and figures, in the order a reader takes them. It works in two stages. PP-DocLayoutV4, a layout analysis model, finds the regions of each page and their reading order; PaddleOCR-VL-1.8, a vision-language model ([Cui et al. (2026)](#ref-CLZWZ...2026a)), then reads each region whole, with a prompt that says what kind of region it is. Every step runs in the Julia REPL with `Seshat.jl`, which ports both models to Julia and reads the pages as PaddleX 3.8, the Python pipeline PaddlePaddle publishes with them, reads them. The page has five steps: Pages, Layout Phase, Recognition Model, Read the Regions, and Display and Save the Document.

## Parse a Document or Transcribe a Document

The two pages of Explore > Automatic Text Transcription read pages in different ways. Transcribe a Document reads a page line by line: a segmentation model finds the lines, a recognition model reads each one, and the text can be measured against a transcription benchmark, read again with a lexicon or a language model of characters, and saved in ALTO, PAGE or hOCR, line by line. It suits manuscripts and early print, whose pages are mostly lines of text. Parse a Document reads a page region by region and writes it as Markdown: a table comes out as a table, a formula in LaTeX, a heading as a heading. It suits printed documents of the last two centuries, such as articles, reports and books with tables and formulas. PaddleOCR-VL-1.8 can also read lines in Transcribe a Document, as one of its recognition models.

## Pages: the First Step of Parse a Document

Pages (Step 1) takes a page image, a JPEG or PNG file, or a folder of them, read in the order of their names. The files of the document are written beside the pages: the regions of each page in a hidden folder `.regions`, and the document itself in a folder `parsed`. Left empty, Page Image uses the example, which `Seshat.jl` downloads the first time into `data/examples/seshat_pages` of the Pollis Cabinet: page 3 of the vignette of `Seshat.jl`, with a table of 15 rows of three cells, and a page of 12 formulas with their numbers, typeset with LaTeX and bent as the page of an open book. Both come from the repository of `Seshat.jl`, under the MIT licence.

## Layout Phase of Parse a Document: PP-DocLayoutV4

Layout Phase (Step 2) finds the regions of each page with PP-DocLayoutV4, the layout analysis model of PaddleOCR-VL-1.8, an RT-DETR ([Zhao et al. (2024)](#ref-ZLXWW...2024a)) that gives each region one of 25 kinds, such as text, paragraph title, table, display formula, image, header or footer, a box of four corners, and its place in the reading order. Model and Settings (2.1) offers, as Layout Analysis, PP-DocLayoutV4 or a model fine-tuned from it in Fine-Tune a Layout Analysis Model, whose added kinds are read and kept in the plain text but left out of the Markdown, with the settings PaddleOCR-VL-1.8 reads pages with: a region is kept when it scores above 0.3, a box that overlaps a better one of the same kind is dropped, and a region inside another is merged with it or kept, by its kind. Weights (2.2), Model Metadata Table (2.3) and Check the Weights (2.4) load the model, describe it and test each tensor against its configuration. Run the Model (2.5) finds the regions; with Split Formulas into Rows, unticked by default as in PaddleX's pipeline, a formula of several rows set apart from the text becomes a region for each row. Display the Regions (2.6) draws them on each page, numbered in reading order.

## Recognition Model of Parse a Document: PaddleOCR-VL-1.8

Recognition Model (Step 3) loads PaddleOCR-VL-1.8, downloaded the first time it is used, 1.9 GB, into `models/atr` of the Pollis Cabinet. A vision encoder of SigLIP's design looks at the image of a region in patches of 14 by 14 pixels; a projector joins each block of 2 by 2 patches into one token; and the decoder, ERNIE-4.5 0.3B, reads a prompt with those tokens in it and writes the answer a token at a time, each the most probable of 103,424. Its 905.6 million weights stay in bfloat16, as its file holds them. Model (3.1) reads its configuration; Weights (3.2) loads it and lists its tensors; Model Metadata Table (3.3) gives its row in the table of models of PollisATR; Check the Weights (3.4) tests each of its tensors against the shape its configuration implies, and that it has a token for each output.

## How Read the Regions Joins and Reads the Regions of a Page

Read the Regions (Step 4) cuts each region out of its page, the page beyond the region's four corners whitened, and reads it with PaddleOCR-VL-1.8. With Join Regions of Text, as PaddleX does, regions of text that lie near one another, one under the other and aligned on their left side or their right side but not on both, or side by side, with no table, image, chart or seal across the box around them, are joined into one image and read together, so that a paragraph cut in two by the layout model is read as one. A formula is first cut to its ink, the white margin around it taken away. An answer that ends by repeating itself, a word or a line many times over, is cut where the repetition starts. A page takes some 3 minutes on an Apple M4, much of it on its tables, whose answers are the longest.

## Prompts by Kind of Region in Parse a Document

PaddleOCR-VL-1.8 reads each region with the prompt of its kind, as PaddleX gives it. Text, titles, captions, headers, footers and the like are read with `OCR:`, and their text is written as it is read. A table is read with `Table Recognition:`, and answers in the tokens of OTSL, a short notation of rows and cells, which `Seshat.jl` writes as an HTML table, with its cells that span several columns or rows. A formula is read with `Formula Recognition:` and written in LaTeX, a formula set apart between `$$` and one within the text between `$`. Images, charts and seals are not read: PaddleX leaves them unread by default, and keeps their place in the Markdown with a picture of the region.

## Display and Save the Document: Markdown, Plain Text and Tables

Display and Save the Document (Step 5) writes the document in the folder `parsed` of the pages, in the formats ticked. Markdown (`.md`) writes each page as PaddleX writes it, in a folder named after its image: titles with `#`, paragraphs apart by blank lines, tables as centred HTML, formulas in LaTeX, and images, charts and seals as `<img>` tags of their pictures, saved in the folder `imgs` of the page; and the whole document as `document.md`, the pages one after another. Plain Text (`.txt`) writes `document.txt`: the text of every region read but the tables, each page under the name of its image in brackets. Tables (`.html`) writes each table as an HTML page of its own. Under the code, Markdown of the Document shows `document.md` as it is written.

## Join Tables Across Pages and Title Levels in Parse a Document

Display and Save the Document (Step 5) first puts the pages together, as PaddleX 3.8's pipeline does with `restructure_pages`. With Join Tables Across Pages, the first table of a page goes into the last table of the page before when the two are as wide, within a tenth; nothing but footers, footnotes, page numbers and seals follows that table on its page and nothing but headers, page numbers and seals comes before the first; and the two have as many columns, or the last row of the one and the first row of the other do. Its rows are moved into the table before, but for those at its head that repeat the head of that table, and it no longer shows on its own page. With Title Levels, each title of a paragraph is given a level: from its numbering, as 1.2, II, A or (3); from its words, an unnumbered Introduction, Conclusion or References always of the first level; and from the height of its lines, the heights of all the titles of the document gathered in up to four clusters by k-means, the tallest the first level. The Markdown writes a title of level 1 with `##`, of level 2 with `###`, and so on. Unticked, a title's level comes from its numbering alone.

## Limits of Parse a Document

Parse a Document reads with PaddleOCR-VL-1.8 and PP-DocLayoutV4, or a model fine-tuned from it, as PaddleX's pipeline reads with them, and with its defaults. A page is not straightened before it is read: PaddleX's pipeline does not, by default, and a page photographed at a slant is read as it is. Charts, seals and the figures inside tables are not read. A region read wrongly is not marked: PaddleOCR-VL-1.8 gives no score for its answer, as a recognition model trained with CTC gives for each character. The page has no step that measures the Markdown against a transcription made by hand. Reading takes minutes a page on a laptop's processor, as `Seshat.jl` computes the models without a graphics card.

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-ZLXWW...2024a"></a>Zhao, Y., Lv, W., Xu, S., Wei, J., Wang, G., Dang, Q., Liu, Y. and Chen, J. (2024). DETRs Beat YOLOs on Real-time Object Detection. In *2024 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 16965–16974. IEEE. [doi:10.1109/CVPR52733.2024.01605](https://doi.org/10.1109/CVPR52733.2024.01605)

## See Also
- [Factsheet](factsheet.md)
