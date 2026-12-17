# Factsheet

Fine-Tune a Layout Analysis Model trains PP-DocLayoutV4, the layout analysis model of PaddleOCR-VL-1.8 ([Cui et al. (2026)](#ref-CLZWZ...2026a)), with `Seshat.jl`, a Julia package for automatic text recognition that runs and trains it in Julia, following the recipe of the technical report of PaddleOCR-VL-1.8 and the code with which PaddleDetection trains PP-DocLayoutV3.

## The Base Models of Fine-Tune a Layout Analysis Model

| Base model | Network | Kinds of region |
|---|---|---|
| **PP-DocLayoutV4** ([Cui et al. (2026)](#ref-CLZWZ...2026a)) | An RT-DETR ([Zhao et al. (2024)](#ref-ZLXWW...2024a)): an HGNetV2 backbone and a hybrid encoder, then 300 queries through a decoder of six layers whose deformable attention ([Zhu et al. (2021)](#ref-ZSLLW...2021a)) samples the page around each query's quadrilateral, with heads of the reading order | 25, as text, paragraph_title, doc_title, header, footer, number, footnote, aside_text, image, table and content |
| **Fine-tuned models** | The network of the model they were fine-tuned from, with an output added to each head of kinds for each kind added | Those of the model they were fine-tuned from, and those added |
| **A model file of your own** | The `model.safetensors` of a folder of PP-DocLayoutV4, beside its `config.json`, chosen in Step 2.1 | Those of its `config.json` |

## What Fine-Tune a Layout Analysis Model Trains

| Part of the model | In the training |
|---|---|
| **Backbone and hybrid encoder** | Kept as they are; what the decoder reads of each page is computed once, before the first epoch, and kept on disk in 16-bit floating point, 6.4 MiB a page |
| **Decoder** | Its six layers, their self-attention, deformable attention and feed-forward layers, trained |
| **Encoder's proposals** | The layers that choose the 300 queries and their first quadrilaterals, trained |
| **Heads of kinds and quadrilaterals** | Of each of the six layers, trained |
| **Heads of the reading order** | Trained, scored on the last layer, which the model reads the order from |
| **Denoising queries** | Left out |
| **With LoRA (Step 3.2)** | Adapters beside the decoder's linear layers chosen, trained in place of their weights; the heads of kinds trained in full when kinds are added, kept otherwise |

## The Loss of Fine-Tune a Layout Analysis Model

The regions each output predicts, the encoder's proposals and each layer of the decoder, are matched one to one to the page's regions by the Hungarian method ([Kuhn (1955)](#ref-Kuh1955a)), with the costs of kind, quadrilateral and overlap weighed 2, 5 and 2, as the technical report of PaddleOCR-VL-1.8 gives them.

| Part of the loss | Weight | What it measures |
|---|---|---|
| **Kinds** | 1 | The varifocal loss of the score of each kind ([Zhang et al. (2021)](#ref-ZWDS2021a)), the score of a matched region's kind aimed at its overlap with the page's region |
| **Quadrilaterals** | 5 | The L1 distance between the ten numbers of each matched quadrilateral, its centre and the offsets of its corners, as fractions of the page |
| **Overlap** | 2 | The overlap of each matched quadrilateral with the page's, measured between their Gaussians ([Llerena et al. (2021)](#ref-LZKJ2021a)) |
| **Reading order** | 10 | Which region comes before which, as PaddleDetection measures it for PP-DocLayoutV3 |
| **Next region** | 3 | Which region comes directly after each, the multi-label cross-entropy of the scores of the global pointer ([Su et al. (2022)](#ref-SMPHS...2022a)) |

## The Settings of Fine-Tune a Layout Analysis Model

| Setting | Value | Source |
|---|---|---|
| **Optimiser** | AdamW ([Loshchilov and Hutter (2019)](#ref-LH2019a)), weight decay 0.0001 on every weight | PaddleDetection |
| **Learning Rate** | 0.0004, raised linearly from a thousandth of it over the first 100 steps | The technical report; PaddleDetection's warmup |
| **Gradient** | Clipped to a norm of 0.1 | PaddleDetection |
| **Batch Size** | 4 pages | PaddleDetection |
| **Moving average of the weights** | A decay rising towards 0.9999 from the first step, starting from zero; the model measured and kept | PaddleDetection |
| **Most Epochs, Patience** | 12 and 5 | Seshat.jl, as for the other Fine-Tune panels |
| **Best epoch** | The highest mean average precision on the validation pages, at overlaps of 0.50 to 0.95 | PaddleDetection |

## The Julia Functions of Fine-Tune a Layout Analysis Model

| Function | Step | What it does |
|---|---|---|
| `layout_pages` | 1.1 | The page files, their regions with their kinds, and the folder of the run |
| `choose_pages` | 1.2 | The training, validation and held-out pages |
| `load_base_segmenter` | 2.1 | The base model, checked to be a segmentation model, and its label |
| `write_model_summary` | 2.2, 6 | The model's row of the table of models, kept in PollisATR |
| `parse_kinds`, `show_region_kinds` | 2.3 | The kinds of the pages put in the model's, and what each is trained as |
| `start_training`, `show_training`, `stop_training` | 4 | The training in a Julia process of its own, which runs `fine_tune` |
| `compare_doclayout_models` | 5 | Both models on the held-out pages |
| `save_best_model` | 6 | The model of the best epoch saved as a folder, with `save_model` |
| `fine_tune_doclayout` | All | The steps of the page in one call |

## The Files of a Training Run in Fine-Tune a Layout Analysis Model

| File | Written by | Content |
|---|---|---|
| **Folder** `doclayout-fine-tuning` | Step 1.1 | Beside the pages: the files of the run below |
| `pages.json` | Step 1.2 | The seed (none for pages chosen by hand), and each page with its set |
| `base.weights.json` | Step 2.2 | The base model's row of the table of models |
| `training.jls`, `train.jl` | Step 4.1 | The pages, model, kinds and settings of the training, and the script its process runs |
| `training.log` | The training process | What it prints: a line for each epoch, and any error |
| `progress.json` | The training process, after each epoch | The state, each epoch's loss, mean average precision, validation loss and its parts, learning rate and seconds, the best epoch, the pages, the kinds and the kinds added |
| **Folder** `best` | The training process, after each best epoch | The model of the best epoch so far |
| `test.txt`, `test.json` | Step 5, after each page | Both models on the held-out pages measured so far, and how many of the pages they cover |
| `tuned.weights.json` | Step 6 | The saved model's row of the table of models |
| **Saved model** (a folder) | Step 6 | In `models/atr` of the Pollis Cabinet, under the Model Name in lower case with hyphens: `model.safetensors`, `config.json`, `preprocessor_config.json`, and the licence and notice of PP-DocLayoutV4 |

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-Kuh1955a"></a>Kuhn, H. W. (1955). The Hungarian Method for the Assignment Problem. *Naval Research Logistics Quarterly* 2(1-2), 83-97. [doi:10.1002/nav.3800020109](https://doi.org/10.1002/nav.3800020109)

<a id="ref-LZKJ2021a"></a>Llerena, J. M., Zeni, L. F., Kristen, L. N. and Jung, C. (2021). Gaussian Bounding Boxes and Probabilistic Intersection-over-Union for Object Detection. arXiv. [doi:10.48550/arXiv.2106.06072](https://doi.org/10.48550/arXiv.2106.06072)

<a id="ref-LH2019a"></a>Loshchilov, I. and Hutter, F. (2019). Decoupled Weight Decay Regularization. *International Conference on Learning Representations*. [doi:10.48550/arXiv.1711.05101](https://doi.org/10.48550/arXiv.1711.05101)

<a id="ref-SMPHS...2022a"></a>Su, J., Murtadha, A., Pan, S., Hou, J., Sun, J., Huang, W., Wen, B. and Liu, Y. (2022). Global Pointer: Novel Efficient Span-based Approach for Named Entity Recognition. arXiv. [doi:10.48550/arXiv.2208.03054](https://doi.org/10.48550/arXiv.2208.03054)

<a id="ref-ZWDS2021a"></a>Zhang, H., Wang, Y., Dayoub, F. and Sunderhauf, N. (2021). VarifocalNet: An IoU-aware Dense Object Detector. In *2021 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 8510–8519. IEEE. [doi:10.1109/CVPR46437.2021.00841](https://doi.org/10.1109/CVPR46437.2021.00841)

<a id="ref-ZLXWW...2024a"></a>Zhao, Y., Lv, W., Xu, S., Wei, J., Wang, G., Dang, Q., Liu, Y. and Chen, J. (2024). DETRs Beat YOLOs on Real-time Object Detection. In *2024 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 16965–16974. IEEE. [doi:10.1109/CVPR52733.2024.01605](https://doi.org/10.1109/CVPR52733.2024.01605)

<a id="ref-ZSLLW...2021a"></a>Zhu, X., Su, W., Lu, L., Li, B., Wang, X. and Dai, J. (2021). Deformable DETR: Deformable Transformers for End-to-End Object Detection. In *International Conference on Learning Representations (ICLR)*. [doi:10.48550/arXiv.2010.04159](https://doi.org/10.48550/arXiv.2010.04159)

## See Also
- [Overview](overview.md)
- [Reading the Results](results.md)
