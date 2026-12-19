# Overview

## What Fine-Tune a Character Language Model Does

Fine-Tune a Character Language Model, in Explore > Automatic Text Transcription, makes a language model of characters from transcribed pages or text files, so that the Transcribe a Document panel can correct what a recognition model reads towards the spelling of a language, a period or a scribe. It works in four steps. Step 1, Texts, reads the lines of text and sets a share of them aside. Step 2, Model, chooses between a new model of the texts alone and a published model fine-tuned on them. Step 3, Estimate the Model, estimates it and measures its perplexity on the lines set aside. Step 4, Save the Model, writes it to the folder of language models of the Pollis Cabinet, where Step 5.2 of Transcribe a Document offers it. The code of every step runs in the Julia REPL with the package `Seshat.jl`, which estimates, reads and writes these models in Julia.

## Why a Language Model of Characters Helps a Recognition Model

A recognition model trained with connectionist temporal classification (CTC) gives, for each column of a line image, a probability for each of its characters, and reads the line by taking the likeliest characters. It reads each column by what it sees, and knows little of which letters usually follow which. A language model of characters gives the probability of each character after the few before it. Step 5.2 of Transcribe a Document joins the two while the line is read: the beam search keeps the likeliest readings, adding to the recognition model's score of each the language model's, weighted, at each character, so that a reading the eye finds doubtful but the language finds likely can win. Tarride et al. (2024) report lower error rates for PyLaia's models read this way, with six-grams of characters estimated from the text of their training lines ([Tarride et al. (2024)](#ref-TSGBA...2024a)).

## Training Texts: Transcribed Pages or Text Files

Step 1.1, Training Texts, reads the lines of text with the function `transcription_lines` of `Seshat.jl`, which leaves out the empty ones. Transcribed Pages takes ALTO or PAGE files, a folder of them or one file, and reads the text of their lines, as Fine-Tune a Recognition Model reads them; left empty, it takes the example pages of Transcribe a Document. Text Files takes `.txt` files, a folder of them or one file, each line of a file one line of writing: an edition of texts in the same language and spelling as the document serves, as well as transcriptions. The characters are put in the Unicode form of the model, composed (NFC) for a new model, that of the base model for one fine-tuned. Step 1.1 prints the number of lines and characters read.

## Validation Lines in Fine-Tune a Character Language Model

Step 1.2, Validation Lines, sets aside a share of the lines, drawn at random with the function `split_lines` of `Seshat.jl`. Validation Lines (%), 10 by default, is that share, at least one line, and the Seed starts the draw, so that the same seed sets aside the same lines and two models can be compared on them. The lines set aside measure the model in Step 3: its perplexity on lines it was not estimated from says how well it foresees new lines of the same kind. For a fine-tuned model they also choose the weight of the texts in the mixture. A new model is saved estimated from all the lines, those set aside included; a fine-tuned model mixes the base model with a model of the other lines.

## Create a New Model: Order and Smoothing

Create a New Model, in Step 2.1, estimates a model from the texts alone with the function `estimate_language_model` of `Seshat.jl`. Order, 6 by default, is the number of characters of the longest n-gram: the probability of each character is given after the five before it. The model is estimated with interpolated modified Kneser-Ney smoothing, which extends the smoothing of Kneser and Ney ([Kneser and Ney (1995)](#ref-KN1995a)), as KenLM's `lmplz` estimates one ([Heafield (2011)](#ref-Hea2011a); [Heafield et al. (2013)](#ref-HPCK2013a)), and written in the ARPA format, as SRILM writes one ([Stolcke (2002)](#ref-Sto2002a)), with a back-off weight for each history, as Katz introduced for n-grams never seen ([Katz (1987)](#ref-Kat1987a)). Chen and Goodman found modified Kneser-Ney smoothing the best of the methods they compared ([Chen and Goodman (1999)](#ref-CG1999a); [Goodman (2001)](#ref-Goo2001a)). A new model suits many lines: with few, most of its n-grams are seen once or never, and fine-tuning a published model serves better.

## Fine-Tune a Model: The Base Models

Fine-Tune a Model, in Step 2.1, estimates a model of the texts of the order of the base model, then mixes the two by linear interpolation with the function `fine_tune_language_model` of `Seshat.jl`: the probability of each character after a history is the Weight of the Texts times its probability in the texts' own model plus the rest times its probability in the base model, and the back-off weights are computed again. Left empty, the Weight of the Texts is the one that gives the lines set aside the lowest perplexity. Step 2.2, Base Model, offers Himanis 6-Gram and HOME-Alcar 6-Gram, published by Teklia with Himanis / HOME-Alcar; CASIA-HWDB2 6-Gram, with CASIA-HWDB2; NewsEye Austrian 6-Gram, which `Seshat.jl` estimated for NewsEye Austrian; then the models saved by this page, and Load, for an `.arpa` file.

## Saving the Model and Using It in Transcribe a Document

Step 4, Save the Model, writes the model with the function `save_language_model` of `Seshat.jl` to the Folder, `models/atr/language-models` of the Pollis Cabinet by default: an `.arpa` file named after the Model Name, in lower case with hyphens, and beside it a `.json` file of the same name that describes it. Transcribe a Document reads those descriptions when it opens, and offers each model by its name in Step 5.2, Character Language Model, after the models published with its recognition model and before Load; Fine-Tune a Character Language Model offers them in Step 2.2, to be fine-tuned again. The button Transcribe a Document... opens that panel. Step 5.3 of Transcribe a Document then compares the readings with and without the language model, and Step 5.4 chooses the one kept.

## References

<a id="ref-CG1999a"></a>Chen, S. F. and Goodman, J. (1999). An empirical study of smoothing techniques for language modeling. *Computer Speech & Language*, 13(4), 359–393. [doi:10.1006/csla.1999.0128](https://doi.org/10.1006/csla.1999.0128)

<a id="ref-Goo2001a"></a>Goodman, J. T. (2001). A Bit of Progress in Language Modeling. *Computer Speech and Language*, 15(4), 403–434. [doi:10.1006/csla.2001.0174](https://doi.org/10.1006/csla.2001.0174)

<a id="ref-Hea2011a"></a>Heafield, K. (2011). KenLM: Faster and Smaller Language Model Queries. In *Proceedings of the Sixth Workshop on Statistical Machine Translation*, 187–197. Edinburgh, Scotland: Association for Computational Linguistics. [aclanthology.org/W11-2123](https://aclanthology.org/W11-2123/)

<a id="ref-HPCK2013a"></a>Heafield, K., Pouzyrevsky, I., Clark, J. H. and Koehn, P. (2013). Scalable Modified Kneser-Ney Language Model Estimation. In *Proceedings of the 51st Annual Meeting of the Association for Computational Linguistics (Volume 2: Short Papers)*, 690–696. Sofia, Bulgaria: Association for Computational Linguistics. [aclanthology.org/P13-2121](https://aclanthology.org/P13-2121/)

<a id="ref-Kat1987a"></a>Katz, S. M. (1987). Estimation of Probabilities from Sparse Data for the Language Model Component of a Speech Recognizer. *IEEE Transactions on Acoustics Speech and Signal Processing*, 35(3), 400–401. [doi:10.1109/TASSP.1987.1165125](https://doi.org/10.1109/TASSP.1987.1165125)

<a id="ref-KN1995a"></a>Kneser, R. and Ney, H. (1995). Improved backing-off for M-gram language modeling. In *1995 International Conference on Acoustics, Speech, and Signal Processing*, 1, 181–184. IEEE. [doi:10.1109/ICASSP.1995.479394](https://doi.org/10.1109/ICASSP.1995.479394)

<a id="ref-Sto2002a"></a>Stolcke, A. (2002). SRILM - an extensible language modeling toolkit. In *7th International Conference on Spoken Language Processing (ICSLP 2002)*, 901–904. ISCA. [doi:10.21437/ICSLP.2002-303](https://doi.org/10.21437/ICSLP.2002-303)

<a id="ref-TSGBA...2024a"></a>Tarride, S., Schneider, Y., Generali-Lince, M., Boillet, M., Abadie, B. and Kermorvant, C. (2024). Improving Automatic Text Recognition with Language Models in the PyLaia Open-Source Library. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 387–404. Springer Nature Switzerland. [doi:10.1007/978-3-031-70549-6_23](https://doi.org/10.1007/978-3-031-70549-6_23)

## See Also
- [Factsheet](factsheet.md)
- [Reading the Perplexities](perplexity.md)
