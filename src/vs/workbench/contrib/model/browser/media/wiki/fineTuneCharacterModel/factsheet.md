# Factsheet

Fine-Tune a Character Language Model makes language models of characters with `Seshat.jl`, a Julia package for automatic text recognition, which estimates them, reads and writes them in the ARPA format, and joins them to the reading of a recognition model by beam search.

## The Base Models of Fine-Tune a Character Language Model

| Base model | Published with | Text it was estimated from |
|---|---|---|
| **Himanis 6-Gram** | Himanis / HOME-Alcar, by Teklia ([Tarride et al. (2024)](#ref-TSGBA...2024a)) | The training lines of HIMANIS Guérin, registers of the French royal chancery, in Latin and French ([Stutzmann et al. (2021)](#ref-SHKMH2021a)) |
| **HOME-Alcar 6-Gram** | Himanis / HOME-Alcar, by Teklia | The training lines of HOME-Alcar, medieval cartularies ([Stutzmann, Torres Aguilar and Chaffenet (2021)](#ref-STC2021a)) |
| **CASIA-HWDB2 6-Gram** | CASIA-HWDB2, by Teklia | The training lines of CASIA-HWDB2, handwritten Chinese |
| **NewsEye Austrian 6-Gram** | NewsEye Austrian, estimated by `Seshat.jl` | The training lines of the NewsEye / READ dataset of Austrian newspapers of the 19th century ([Muehlberger and Hackl (2019)](#ref-MH2019a)) |
| **Models saved by this page** | Fine-Tune a Character Language Model | Their own texts, listed by the name in their `.json` file |
| **Load** | An `.arpa` file | Any, its n-grams written as characters separated by spaces |

## Key Functions of Seshat.jl in Fine-Tune a Character Language Model

| Function | Step | What it does |
|---|---|---|
| `transcription_lines(path)` | 1.1 | The lines of text of ALTO, PAGE or `.txt` files, the empty ones left out |
| `split_lines(texts; share, seed)` | 1.2 | The lines to estimate from and those set aside, drawn at random |
| `CharacterLanguageModel(path; name)` | 2.2 | Reads a model in the ARPA format, also gzipped |
| `estimate_language_model(texts; order, validation_share, seed, name)` | 3 | A new model, with modified Kneser-Ney smoothing, and its perplexity on the lines set aside |
| `fine_tune_language_model(base, texts; validation_share, seed, weight, name)` | 3 | The base model mixed with a model of the texts, the weight and three perplexities |
| `mixture_weight(a, b, texts)` | 3 | The weight of `a` that gives `texts` the lowest perplexity, by expectation-maximisation |
| `mix_language_models(a, b; weight)` | 3 | Two models mixed by linear interpolation, the back-off weights computed again |
| `perplexity(model, texts)` | 2.2, 3 | The perplexity of a model on lines of text |
| `save_language_model(path, model; description...)` | 4 | The model in the ARPA format and its description in JSON |

## The Files of a Saved Character Language Model

| File | Content |
|---|---|
| `name.arpa` | The model in the ARPA format: the number of n-grams of each order, then each n-gram with the base-10 logarithm of its probability and, below the highest order, of its back-off weight |
| `name.json` | `name`, the Model Name; `order`; `ngrams`, their number; `form`, the Unicode form of its characters; `file`, the name of the `.arpa` file; `source`, the texts; `training` and `validation`, the numbers of lines; `perplexity`; and, for a fine-tuned model, `base`, the base model's name, and `weight`, the Weight of the Texts |

Both are written to `models/atr/language-models` of the Pollis Cabinet by default; Transcribe a Document offers a model there only when both files are present.

## The Example Pages of Fine-Tune a Character Language Model

Left empty, Transcribed Pages takes the example of Transcribe a Document: seven pages of Leipzig, Universitätsbibliothek, Ms 758, Latin sermons of the 14th century, with their transcription made by the CREMMA project, from the CREMMA Medieval LAT corpus, in the line of the CATMuS Medieval dataset ([Clérice et al. (2024)](#ref-CPVCC...2024a)). They are downloaded to `data/examples/leipzig_ms758` of the Pollis Cabinet the first time. Seven pages give a few hundred lines: enough to fine-tune a model, too few to make a good new one.

## References

<a id="ref-CPVCC...2024a"></a>Clérice, T., Pinche, A., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S., O'Connor, P., Haverals, W., Kestemont, M., Vandyck, C. and Kiessling, B. (2024). CATMuS Medieval: A Multilingual Large-Scale Cross-Century Dataset in Latin Script for Handwritten Text Recognition and Beyond. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 174–194. Springer Nature Switzerland. [doi:10.1007/978-3-031-70543-4_11](https://doi.org/10.1007/978-3-031-70543-4_11)

<a id="ref-MH2019a"></a>Muehlberger, G. and Hackl, G. (2019). NewsEye / READ OCR training dataset from Austrian Newspapers (19th C.). Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.3387369](https://doi.org/10.5281/zenodo.3387369)

<a id="ref-SHKMH2021a"></a>Stutzmann, D., Hamel, S., Kernier, I. de, Mühlberger, G. and Hackl, G. (2021). HIMANIS Guérin. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.5535306](https://doi.org/10.5281/zenodo.5535306)

<a id="ref-STC2021a"></a>Stutzmann, D., Torres Aguilar, S. and Chaffenet, P. (2021). HOME-Alcar: Aligned and Annotated Cartularies. Dataset, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.5600884](https://doi.org/10.5281/zenodo.5600884)

<a id="ref-TSGBA...2024a"></a>Tarride, S., Schneider, Y., Generali-Lince, M., Boillet, M., Abadie, B. and Kermorvant, C. (2024). Improving Automatic Text Recognition with Language Models in the PyLaia Open-Source Library. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 387–404. Springer Nature Switzerland. [doi:10.1007/978-3-031-70549-6_23](https://doi.org/10.1007/978-3-031-70549-6_23)

## See Also
- [Overview](overview.md)
- [Reading the Perplexities](perplexity.md)
