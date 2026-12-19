# Reading the Results

## The Table of Epochs in Training Progress

Training Progress, under Step 4.2 of Fine-Tune a Recognition Model, shows a row for each epoch as soon as it ends, without running any code: the epoch's number, its Mean Loss on the training lines, its character error rate (CER) and word error rate (WER) on the validation lines, the Learning Rate of its last batch and its time in seconds. The line above the table says whether the training is running, has finished, was stopped or failed, with the number of epochs, the best epoch and the numbers of training and validation lines; a failed training gives its error. Under the table, the page says how many lines were left out, and which characters were added to the model or removed from it.

## Mean Loss in Fine-Tune a Recognition Model

Mean Loss is the loss of the epoch per training line: the losses of its batches added up and divided by the number of training lines. The loss of a line is its Connectionist Temporal Classification (CTC) loss ([Graves et al. (2006)](#ref-GFGS2006a)), the negative logarithm of the probability the model gives to the line's transcription, over all the ways of aligning its characters with the columns of the line. For a model in Kraken's format, the loss of a batch is the sum of its lines' losses, as Kraken's is; for PP-OCRv6, it is their mean, each line's loss divided by its number of characters, so its Mean Loss is on another scale. Mean Loss falls as the model learns the training lines, and keeps falling long after the model stops reading new lines better: the validation columns, not the loss, say when the training has done what it can.

## Character and Word Error Rates on the Validation Lines

The character error rate is the number of characters to insert, delete or replace to turn what the model reads into the transcription, divided by the number of characters of the transcription. The word error rate is the same over words. Both are measured after each epoch on the validation lines, which the training never learns from, the texts put in Unicode's decomposed form (NFD) for models that write it. A word with one wrong character counts as a wrong word, so the word error rate is usually higher than the character error rate. Both can exceed 100% when the model writes much more than the line holds.

## The Best Epoch and the Model Kept

The best epoch is the epoch with the lowest character error rate on the validation lines, highlighted in Training Progress. Its model is written to `best.safetensors` as soon as the epoch ends, and is the model Steps 5 and 6 test and save, whatever came after it. With few validation lines, a few characters decide which epoch is best, and two epochs a character apart read about equally well. When the best epoch is one of the first and the character error rate of the later epochs rises, the model has fitted the training lines at the expense of others: a lower learning rate, distortion of the lines or more training pages can help.

## Lines Left Out and Characters Added or Removed

A training line is left out when it has no text, when it is wider than the network can take, or when its text has more characters than the line has columns for the model to write them in. Training Progress gives their number. Characters added are those of the training texts the base model had no label for, given new labels when Characters Without a Label is Add a Label for Each or Only Those of the Training Texts. Characters removed are the base model's characters that no training text uses, removed with Only Those of the Training Texts. A character added is learnt only from the lines that have it, so a character seen a few times is read less reliably than one seen often.

## Error Rates on the Held-Out Lines

Step 5 reads the held-out lines with the base model and with the model of the best epoch, and Error Rates by System gives the character and word error rates of each over those lines. These are the rates to report: the held-out lines took no part in the training nor in choosing the best epoch, where the validation rates of Training Progress chose the model and so tend to flatter it. A held-out line drawn at random comes from a page whose other lines trained the model, in the same hand and ink, so the held-out rates measure how much the fine-tuning helps on further lines of those pages; whole pages held out with Chosen by Hand measure how much it helps on pages it was not trained on. The error rates of a few held-out lines vary with the lines drawn, as another Seed shows. On pages of another hand or another period, the fine-tuned model can read worse than its base model.

## Lines Read Better and Worse After Fine-Tuning

After the table, Step 5 prints the number of held-out lines the fine-tuned model reads with fewer character errors than the base model, and the number it reads with more, then each of those lines: its page and number, the character errors before and after, what the base model read, what the fine-tuned model read and the transcription. The lines read better first show what the training taught, often an abbreviation, a letter form or a sign of the transcription's own conventions; the lines read worse show what it may have unlearnt. Lines read equally well, whether right or wrong, are not listed.

## References

<a id="ref-GFGS2006a"></a>Graves, A., Fernández, S., Gomez, F. and Schmidhuber, J. (2006). Connectionist Temporal Classification: Labelling Unsegmented Sequence Data with Recurrent Neural Networks. In *Proceedings of the 23rd International Conference on Machine Learning*, 369–376. ACM Press. [doi:10.1145/1143844.1143891](https://doi.org/10.1145/1143844.1143891)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Settings](settings.md)
