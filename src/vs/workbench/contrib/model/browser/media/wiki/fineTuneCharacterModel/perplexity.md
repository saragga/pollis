# Reading the Perplexities

## What Perplexity Measures in a Language Model of Characters

Perplexity says how well a language model of characters foresees lines of text: it is the exponential of minus the mean natural logarithm of the probability the model gives each character after those before it, the end of each line counted as a character. A model that gave every character of the lines a probability of one half would have a perplexity of 2, as if it hesitated between two characters at each step; one that gave each a probability of one tenth, a perplexity of 10. The lower it is, the better the model foresees the lines. The function `perplexity` of `Seshat.jl` computes it, with the characters in the model's Unicode form; a character the model has never seen gets the probability of the unknown character.

## Perplexity on the Lines Set Aside

Step 3 of Fine-Tune a Character Language Model measures perplexity on the lines that Step 1.2 set aside, which no model it measures was estimated from. On the lines a model was estimated from, a model of a high order foresees almost every character, and its perplexity says nothing of new lines. For Create a New Model, Step 3 estimates a model of the other lines, measures it on those set aside and prints that perplexity, then saves a model of all the lines, which can only be as good or better. Two models compare fairly only on the same lines: the same Validation Lines (%) and Seed, and the same texts.

## The Three Perplexities of a Fine-Tuned Model

For Fine-Tune a Model, Step 3 prints three perplexities on the lines set aside: that of the base model, that of the texts' own model, estimated from the other lines, and that of the fine-tuned model, the mixture of the two. The base model knows the language from many lines but not the spelling and abbreviations of the texts; the texts' own model knows these but has seen few n-grams, and gives the others only what smoothing leaves them. The mixture is usually lower than both. A fine-tuned perplexity close to the base model's says the texts add little; close to the texts' own, that the base model adds little, and a new model may do as well.

## The Weight of the Texts in a Fine-Tuned Model

The Weight of the Texts, in Step 3, is the share of the texts' own model in the mixture, from 0 to 1. Left empty, Step 3 finds the weight that gives the lines set aside the lowest perplexity with the function `mixture_weight` of `Seshat.jl`, by expectation-maximisation, as SRILM's `compute-best-mix` does ([Stolcke (2002)](#ref-Sto2002a)): from one half, the weight becomes the mean, over the characters of those lines, of the share of the mixture's probability that comes from the texts' own model, again and again until it changes by less than one millionth. The weight found is printed. A weight of 0 keeps the base model as it is, and 1 keeps only the texts' own model.

## From Perplexity to Error Rates in Transcribe a Document

A lower perplexity does not by itself lower the error rates of a transcription. In Step 5.2 of Transcribe a Document, the language model's score is added to the recognition model's with a weight, and a bonus is added for each character, so that the beam search does not favour short readings; the language model helps where the recognition model hesitates, and can harm where the eye was right and the spelling is unusual. Step 5.3 of Transcribe a Document compares the readings with and without the language model, line by line, and against the transcription benchmark when the document has one, so that Step 5.4 keeps the reading that is measured best ([Tarride et al. (2024)](#ref-TSGBA...2024a)).

## References

<a id="ref-Sto2002a"></a>Stolcke, A. (2002). SRILM - an extensible language modeling toolkit. In *7th International Conference on Spoken Language Processing (ICSLP 2002)*, 901–904. ISCA. [doi:10.21437/ICSLP.2002-303](https://doi.org/10.21437/ICSLP.2002-303)

<a id="ref-TSGBA...2024a"></a>Tarride, S., Schneider, Y., Generali-Lince, M., Boillet, M., Abadie, B. and Kermorvant, C. (2024). Improving Automatic Text Recognition with Language Models in the PyLaia Open-Source Library. In *Document Analysis and Recognition - ICDAR 2024*, Lecture Notes in Computer Science, 387–404. Springer Nature Switzerland. [doi:10.1007/978-3-031-70549-6_23](https://doi.org/10.1007/978-3-031-70549-6_23)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
