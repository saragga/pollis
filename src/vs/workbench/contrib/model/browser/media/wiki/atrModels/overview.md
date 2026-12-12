# ATR Models: Overview

The ATR Models page, from Explore > Transcription > Browse ATR Models..., lists the models of automatic text recognition (ATR) on this computer, Tesseract's layout analysis and published models, PP-OCRv6 [Medium], the recognition model Kraken runs by default, and PP-DocLayoutV4, PaddlePaddle's model of layout analysis.

## What the ATR Models Page Lists

The ATR Models page lists three kinds of models of automatic text recognition. A line detection model finds the lines of writing on a page, as the default segmentation model of Kraken, BLLA (baseline layout analysis), does ([Kiessling (2020)](#ref-Kie2020a)). A recognition model reads the text of each line, as CATMuS Medieval does ([Pinche et al. (2026)](#ref-PCVCC...2026a)). Both kinds are saved in the file format of Kraken ([Kiessling (2019)](#ref-Kie2019a)), a `.mlmodel` file, or as `.safetensors` weights, the two formats `Seshat.jl` reads. A layout analysis model finds the regions of a page, as PP-DocLayoutV4 does: its paragraphs, titles, tables, figures and formulas, and the order to read them in.

The Task column says which of the three a model is, Line Detection, Recognition or Layout Analysis, and the Engine column which engine of automatic text recognition it belongs to: Kraken, Tesseract, NDLOCR-Lite, NDLkotenOCR-Lite, PaddleOCR, or `Seshat.jl` for a model fine-tuned by it. Each engine offers a line detection model and a recognition model, one to a row, and PaddleOCR also a layout analysis model. The Transcribe a Document panel uses one model of each kind: Step 3, its Segmentation Phase, the line detection model, Step 4 the recognition model, and Step 2, its Layout Phase, optional, the layout analysis model.

## What the Lines As Column Says

The Lines As column of the ATR Models page says what a line detection model gives for each line it finds. Baselines: the line the letters of a line stand on, with an outline around the line, as BLLA gives them, or with an upright box, as Tesseract Layout Analysis gives them. Boxes: a box around each line, with no baseline, upright for NDLkotenOCR-Lite Layout, and of four corners turned with the line for PP-OCRv6_medium_det. A recognition model shows a dash, as it reads the lines another model finds. PP-OCRv6_medium_rec, as PaddleOCR does, straightens each box of four corners into an upright line image before it reads it.

## Where the Models of the ATR Models Page Come From

The rows of the ATR Models page are those of PollisATR, the database of the models of automatic text recognition on this computer, with the published models of `Seshat.jl` not downloaded yet, CATMuS Medieval and the default segmentation model, marked Downloaded When First Used, and PP-OCRv6 [Medium], marked Not Downloaded until its file, `medium.safetensors`, is in `models/atr`. A model enters PollisATR in three ways:

- **Downloaded**: Zenodo Repository saves an ATR model in `models/atr` of the Pollis Cabinet, in a folder named after it, where `Seshat.jl` also downloads its published models, and keeps it in PollisATR at once, with what can be read without loading it: its kind, network, name, languages, script, accuracy and alphabet, from the file and its `metadata.json`, and its authors, licence and page on Zenodo.
- **Loaded**: the Transcribe a Document panel keeps every model it loads, with what `Seshat.jl` reads in it, merged with what its download recorded.
- **Found**: a model file in `models/atr`, or, without a Pollis Cabinet, in the scratch space of `Seshat.jl`, that PollisATR lacks, as one copied there by hand, is kept in it when the ATR Models page reads the folders.

## Using a Model in Transcribe a Document

Steps 3.1 and 4.1 of the Transcribe a Document panel offer, as their choices, the models of their task marked Yes in the Ported column of the ATR Models page: BLLA, NDLkotenOCR-Lite Layout and PP-OCRv6_medium_det in Step 3.1, CATMuS Medieval 1.6.2, PP-OCRv6 [Medium], CATMuS-Print [Large], NDLOCR-Lite, NDLkotenOCR-Lite and PP-OCRv6_medium_rec in Step 4.1, and the models `Seshat.jl` fine-tuned from them whose file is on this computer; Step 2, the Layout Phase, offers PP-DocLayoutV4. For these, the panel's Steps 3.2 and 3.3, or 4.2 and 4.3, only describe the model. A model marked No is loaded there with Load, from its file, and those steps then check that `Seshat.jl` can run its layers before its weights are loaded; Search Zenodo... opens Zenodo Repository.

A model marked File Not Found is one PollisATR keeps whose file has been moved or deleted since the Transcribe a Document panel loaded it.

## Finding More Models on Zenodo

Find More on Zenodo, at the end of the introduction of the ATR Models page, opens Zenodo Repository on the community `ocr_models`, where models that Kraken runs are published: recognition models for manuscripts and for printed books, in many languages and scripts, and segmentation models. Download Files in Zenodo Repository saves a record's `.mlmodel` and `.safetensors` files in `models/atr` of the Pollis Cabinet and keeps them in PollisATR, and the ATR Models page lists them the next time it has the focus.

A model trained on printed books, such as CATMuS-Print ([Gabay, Clérice and Reul (2023)](#ref-GCR2023a)), reads printed pages better than a model trained on manuscripts, such as CATMuS Medieval; the Material column says which a model was trained on, Manuscript or Print, when Pollis knows the model or its name says so.

## What the Architecture Column Says

The Architecture column of the ATR Models page names the kinds of layer of a model's network, read from its VGSL specification, the short notation in which Kraken's files describe their networks. CNN stands for convolutional layers, which find strokes and shapes in the image; LSTM and BiLSTM for long short-term memory layers, which read along the line one way or both ways; GRU and BiGRU for gated recurrent units, a lighter kind of recurrent layer; Transformer for layers of self-attention, which weigh every part of the line against every other at once; DB for the head of Differentiable Binarization, which gives a map of the probability that each point of a page lies on text ([Liao et al. (2020)](#ref-LWYCB2020a)). A recognition model that Kraken runs is usually CNN + BiLSTM: convolutions that turn the line image into a sequence of columns, then bidirectional LSTM layers that read the sequence, trained with connectionist temporal classification (CTC). The default segmentation model is also CNN + BiLSTM, its LSTM layers run across and down the page. The pointer on the architecture gives the whole specification. Rules is the architecture of Tesseract Layout Analysis, which finds the columns, blocks and lines of a page by rules with parameters, not by a neural network.

## Tesseract's Two Rows on the ATR Models Page

Tesseract is an engine of optical character recognition that does both steps itself ([Smith (2007)](#ref-Smi2007a)): its layout analysis finds the lines, by rules, and an LSTM network reads each line. The layout analysis finds the tab-stops the page was set with, deduces its columns from them, and orders the regions for reading ([Smith (2009)](#ref-Smi2009a)). The ATR Models page lists Tesseract in two rows. Tesseract Layout Analysis, Task Line Detection and Architecture Rules, is part of Tesseract itself, never trained and with no file, so its columns of training, file and accuracy show dashes; its name opens Smith (2009). Tesseract tessdata_best, Task Recognition and Architecture CNN + LSTM, whose name opens Smith (2007), reads the lines.

## The Recognition Models of tessdata_best, Run by Tesseract

The row Tesseract tessdata_best of the ATR Models page stands for the 160 models of tessdata_best, the most accurate Tesseract runs, each a `.traineddata` file: 123 for a language each, such as English or Latin, and 37 for a script each, such as Latin or Cyrillic, which read the languages written in it. The Languages and Scripts columns give their numbers, 123 languages and 37 scripts, each a link to the page of Tesseract's documentation that lists them; Search finds Tesseract by any language or script among them. All were trained on 29 June 2017, for Tesseract 4, on lines rendered in many fonts from the texts of langdata_lstm, so their Material is Print. Character Set gives the fewest and the most characters a model can write, from 69 for Hebrew to 4,603 for Han, the script of Chinese, in its Traditional characters, and Size the smallest and the largest file. The two files of tessdata_best that read no text, `osd.traineddata`, which finds the orientation and script of a page, and `equ.traineddata`, which finds equations, are left out.

The Transcribe a Document panel offers Tesseract in Step 4.1, Model, with the Language of the model to read with, run in Julia by `Seshat.jl`, which downloads each model of tessdata_best the first time it reads with it, into `models/atr/tesseract` of the Pollis Cabinet. Until then Tesseract tessdata_best is marked Downloaded When First Used; afterwards its details list the Models on This Computer.

## PP-OCRv6 [Medium], the Recognition Model Kraken Runs by Default

Kraken, like Tesseract, offers a model of each kind: BLLA finds the lines, and PP-OCRv6 [Medium] reads them, the model `kraken ocr` reads with when no model is named since Kraken 7.3, of 4 December 2026 ([Kiessling (2026)](#ref-Kie2026a)). It is the medium of three sizes, tiny, small and medium, with 15.9 million weights, trained on 160 published datasets, 55 private ones and synthetic lines, in 44 languages and 10 scripts, from manuscripts and print. Its network is not one of Kraken's VGSL networks: a convolutional backbone, PPLCNetV4, then a neck of SVTR blocks, multi-head self-attention along the line, and a CTC head, so its Architecture is CNN + Transformer. Its Languages and Scripts columns give their numbers, 44 and 10, each a link to its record, whose table of training data gives each language with its script, and the pointer on each lists them; Character Set gives the 1,622 characters it writes. Its Character and Word accuracies, 96.09% and 85.02%, are those its record gives on its test set, pages drawn from the same documents as its training pages.

`Seshat.jl` ports its network to Julia, so its Ported column says Yes, and Step 4.1 of the Transcribe a Document panel offers it, downloaded into `models/atr` the first time the panel runs it, from its record, `10.5281/zenodo.21788409`. Having no VGSL code, it has no Step 4.2 there. The Transcribe a Document panel's Default Recognition Model stays CATMuS Medieval 1.6.2.

## NDLkotenOCR-Lite's Two Models, for Classical Books

NDLkotenOCR-Lite is the National Diet Library's program of automatic text recognition for classical books (koten), the books of Japan to the end of the Edo period and of China to the Qing, written by hand or printed from woodblocks. The ATR Models page lists its two models, both ONNX files, which `Seshat.jl` downloads into `models/atr` of the Pollis Cabinet the first time the Transcribe a Document panel runs them. NDLkotenOCR-Lite Layout, a segmentation model, is an RTMDet network ([Lyu et al. (2022)](#ref-LZHZW...2022a)) that finds each line as a box, Architecture RTMDet. NDLkotenOCR-Lite, a recognition model, is a PARSeq network ([Bautista and Atienza (2022)](#ref-BA2022a)) that reads a line of at most 100 characters, Architecture ViT + Transformer. Both were trained on the transcriptions of Minna de Honkoku, a project in which volunteers transcribe classical books, and on the National Diet Library's datasets. Both are marked Yes in the Ported column: `Seshat.jl` computes their networks in Julia, and its lines and texts were checked against those of NDLkotenOCR-Lite itself.

## PaddlePaddle's PP-OCRv6, for Chinese, Japanese and English

PP-OCRv6 is the system of optical character recognition of PaddleOCR, PaddlePaddle's program in Python ([Zhang et al. (2026)](#ref-ZWLZD...2026a)). The ATR Models page lists its two medium models, each a folder of safetensors files with the names of its port to Transformers, which `Seshat.jl` downloads from Hugging Face into `models/atr` of the Pollis Cabinet the first time the Transcribe a Document panel runs them. PP-OCRv6_medium_det, a line detection model, Architecture CNN + DB, marks every point of a page with how likely it is to lie on text, and each patch of text becomes a line, a box of four corners ([Liao et al. (2020)](#ref-LWYCB2020a)). PP-OCRv6_medium_rec, a recognition model, Architecture CNN + Transformer, reads a line with 18,709 characters, most of them Chinese, with those of Japanese kana, Latin and Greek. Its network is that of PP-OCRv6 [Medium], the model Kraken runs by default, with other weights and characters. Both are marked Yes in the Ported column: `Seshat.jl` computes them in Julia, its boxes and texts checked against PaddleOCR's. PP-OCRv6_medium_rec can be fine-tuned, and the model fine-tuned is saved in PaddlePaddle's format.

## PP-DocLayoutV4, PaddlePaddle's Model of Layout Analysis

PP-DocLayoutV4 is the layout model of PaddleOCR-VL-1.8, PaddlePaddle's model that reads whole pages ([Cui et al. (2026)](#ref-CLZWZ...2026a)). The ATR Models page lists it with Task Layout Analysis: it finds the regions of a page, not its lines, so its Lines As and Lexicon columns show dashes. Each region is a box of four corners with one of 25 kinds, among them text, paragraph titles, tables, images, display formulas and their numbers, headers and footers, and its place in the reading order. Its Architecture, RT-DETR, is a detector of objects of the DETR family ([Zhao et al. (2024)](#ref-ZLXWW...2024a)): a convolutional backbone, an encoder that joins three scales of the page, and a decoder whose queries look at the page through deformable attention ([Zhu et al. (2021)](#ref-ZSLLW...2021a)), each query a region. Two further heads give the reading order, and a third the page's roll, shear and perspective. `Seshat.jl` downloads it from Hugging Face, a folder of three files, into `models/atr` of the Pollis Cabinet, and computes it in Julia with `analyse_layout`, its regions checked against those of PaddleOCR and PaddleX, so its Ported column says Yes. The Layout Phase of the Transcribe a Document panel, Step 2, runs it when chosen, and the Segmentation Phase then puts the lines in the reading order of its regions, or finds them region by region. `Seshat.jl` also cuts each region out of the page, straightened, and splits a display formula of several rows into one region a row, as PaddleX does.

## The Lexicon of a Model

The Lexicon column of the ATR Models page says whether a model holds a list of words that its reading prefers. Every model of tessdata_best holds one, the words of its language, and Tesseract takes words of one's own as well: a file of words, given with `--user-words`, adds to them, and a list of patterns, given with `--user-patterns`, describes words such as dates or shelf marks; a lexicon of one's own replaces the model's with the training tools `wordlist2dawg` and `combine_tessdata`. A lexicon of Tesseract is a list of whole words, so a dictionary with rules for the forms of words, such as those of Hunspell, must first be expanded into all its forms. A model that Kraken runs holds no lexicon: it reads each line character by character. A line detection model shows a dash, as it reads no text.

## The Character Language Model of a Model

The Character Language Model column of the ATR Models page says whether a model is published with a language model of characters: the probability of each character after the few before it, estimated from text, which its reading adds to that of the network. It holds no list of words, so no word is outside it, as a word outside a lexicon is, but it favours the spellings of the text it was estimated from. Teklia publishes such a model, six-grams of characters in the ARPA format estimated from the text of the training lines, with twelve of its PyLaia models on Hugging Face, among them [Himanis](https://huggingface.co/Teklia/pylaia-himanis) and [HOME-Alcar](https://huggingface.co/Teklia/pylaia-home-alcar). Their files `tokens.txt` and `lexicon.txt` list the model's characters, each spelt as itself, for the decoder PyLaia gives them to: they are no list of words, so the Lexicon column of these models says No. `Seshat.jl` reads the language model with `CharacterLanguageModel`, estimates one from lines of text, and adds it to the reading of any model trained with CTC with the `language_model` of `recognise`.

## The Fine-Tune, Programming Language and Framework of a Model

The Fine-Tune column of the ATR Models page gives, for a model fine-tuned by `Seshat.jl`, as the Transcribe a Document panel fine-tunes one, the label given to `fine_tune`, as `:my_fine_tune_01`. `Seshat.jl` keeps in the model's file a label made of the label of the model it was fine-tuned from, a colon and that label, and PollisATR records it once the Transcribe a Document panel loads the model. Any other model shows a dash, a model fine-tuned by Kraken's own tools too.

The Programming Language and Framework columns name the software that trained a model. Kraken trains models in Python with PyTorch, and writes them as mlmodel or safetensors files; PaddleOCR trains its models in Python with PaddlePaddle; Tesseract trained the models of tessdata_best with its own tool, `lstmtraining`, in C++, with neural network code of its own, so its Framework is Own, and Tesseract Layout Analysis, rules written in C++ and never trained, has a dash; `Seshat.jl` fine-tunes a model in Julia, with layers of its own computed with `NNlib.jl`. Pollis reads every one of them from Julia, whatever trained it: `Seshat.jl` computes the networks of the models Kraken runs as Kraken does, and runs Tesseract through `Tesseract_jll`.

## The Year of a Model and the Version of Tesseract

The Year column of the ATR Models page gives the year of a model's newest version: 2026 for CATMuS Medieval, whose version 1.6.2 was published on 22 July 2026; 2024 for CATMuS-Print; 2026 for BLLA, the segmentation model Kraken runs by default, whose newest version is of 21 September 2026, though the work that describes its method is of 2020; 2026 for PP-OCRv6 [Medium], published on 4 August 2026; 2026 for PP-OCRv6_medium_det and PP-OCRv6_medium_rec, the year of PP-OCRv6, and for PP-DocLayoutV4, the year of PaddleOCR-VL-1.8. For Tesseract's two rows, its layout analysis and the models of tessdata_best, trained in 2017, the Year is that of its newest version, 5.5.5, published on 26 November 2026.

Pollis runs an older version, Tesseract 5.1.0 of 1 March 2022, as `Tesseract_jll`, the build of Tesseract for Julia, has no later one. Both read the same models of tessdata_best. Tesseract 5.1.0 lacks what came after it: the fix of a regression of its layout analysis since 5.0.0 (in 5.3.3), the PAGE XML output and a better PDF output (5.4), the fixes of 28 security advisories against crafted images and model files (5.5.3 to 5.5.5), and the layout analysis of 5.5.5, which finds more text, inside scan borders, between leaders and at the edges of the image. The pointers on the Year of Tesseract's two rows say so, that of Tesseract Layout Analysis naming what its layout analysis lacks.

## References

<a id="ref-BA2022a"></a>Bautista, D. and Atienza, R. (2022). Scene Text Recognition with Permuted Autoregressive Sequence Models. In *Computer Vision – ECCV 2022*, Lecture Notes in Computer Science, 178–196. Springer Nature Switzerland. [doi:10.1007/978-3-031-19815-1_11](https://doi.org/10.1007/978-3-031-19815-1_11)

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-GCR2023a"></a>Gabay, S., Clérice, T. and Reul, C. (2023). OCR17: Ground Truth and Models for 17th c. French Prints (and hopefully more). *Journal of Data Mining and Digital Humanities*, 2023(Dataset). [doi:10.46298/jdmdh.6492](https://doi.org/10.46298/jdmdh.6492)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-Kie2020a"></a>Kiessling, B. (2020). A Modular Region and Text Line Layout Analysis System. In *2020 17th International Conference on Frontiers in Handwriting Recognition (ICFHR)*, 313–318. IEEE. [doi:10.1109/ICFHR2020.2020.00064](https://doi.org/10.1109/ICFHR2020.2020.00064)

<a id="ref-Kie2026a"></a>Kiessling, B. (2026). PP-OCRv6 (medium) multilingual handwritten and printed text recognition model. Recognition model trained with Kraken, Apache-2.0. Zenodo. [doi:10.5281/zenodo.21788410](https://doi.org/10.5281/zenodo.21788410)

<a id="ref-LWYCB2020a"></a>Liao, M., Wan, Z., Yao, C., Chen, K. and Bai, X. (2020). Real-Time Scene Text Detection with Differentiable Binarization. *Proceedings of the AAAI Conference on Artificial Intelligence*, 34(7), 11474–11481. [doi:10.1609/aaai.v34i07.6812](https://doi.org/10.1609/aaai.v34i07.6812)

<a id="ref-LZHZW...2022a"></a>Lyu, C., Zhang, W., Huang, H., Zhou, Y., Wang, Y., Liu, Y., Zhang, S. and Chen, K. (2022). RTMDet: An Empirical Study of Designing Real-Time Object Detectors. arXiv. [doi:10.48550/arXiv.2212.07784](https://doi.org/10.48550/arXiv.2212.07784)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Recognition model trained with Kraken, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

<a id="ref-Smi2007a"></a>Smith, R. (2007). An Overview of the Tesseract OCR Engine. In *Ninth International Conference on Document Analysis and Recognition (ICDAR 2007)*, 2, 629–633. IEEE. [doi:10.1109/ICDAR.2007.4376991](https://doi.org/10.1109/ICDAR.2007.4376991)

<a id="ref-Smi2009a"></a>Smith, R. W. (2009). Hybrid Page Layout Analysis via Tab-Stop Detection. In *2009 10th International Conference on Document Analysis and Recognition*, 241–245. IEEE. [doi:10.1109/ICDAR.2009.257](https://doi.org/10.1109/ICDAR.2009.257)

<a id="ref-ZWLZD...2026a"></a>Zhang, Y., Wang, X., Lin, M., Zhang, Y., Deng, P., Sun, T., Gao, T., Zhang, Z., Liu, J., Zhou, C., Liu, H., Liang, S., Cui, C., Liu, Y., Yu, D. and Ma, Y. (2026). PP-OCRv6: From 1.5M to 34.5M Parameters, Surpassing Billion-Scale VLMs on OCR Tasks. arXiv. [doi:10.48550/arXiv.2606.13108](https://doi.org/10.48550/arXiv.2606.13108)

<a id="ref-ZLXWW...2024a"></a>Zhao, Y., Lv, W., Xu, S., Wei, J., Wang, G., Dang, Q., Liu, Y. and Chen, J. (2024). DETRs Beat YOLOs on Real-time Object Detection. In *2024 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 16965–16974. IEEE. [doi:10.1109/CVPR52733.2024.01605](https://doi.org/10.1109/CVPR52733.2024.01605)

<a id="ref-ZSLLW...2021a"></a>Zhu, X., Su, W., Lu, L., Li, B., Wang, X. and Dai, J. (2021). Deformable DETR: Deformable Transformers for End-to-End Object Detection. In *International Conference on Learning Representations (ICLR)*. [doi:10.48550/arXiv.2010.04159](https://doi.org/10.48550/arXiv.2010.04159)

## See Also
- [Factsheet](factsheet.md)
- [Transcription: Overview](../transcription/overview.md)
- [Zenodo Repository: Overview](../zenodo/overview.md)
