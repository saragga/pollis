# Reading the Results

## The Table of Epochs in Fine-Tune a Line Detection Model

Training Progress, under Step 4.2 of Fine-Tune a Line Detection Model, shows a row for each epoch as soon as it ends, without running any code: the epoch's number, its Mean Loss on the training pages, its Mean IU, Pixel Accuracy and Baseline F1 on the validation pages, the Learning Rate of its last page and its time in seconds. The line above the table says whether the training is running, has finished, was stopped or failed, with the number of epochs, the best epoch and the numbers of training and validation pages; a failed training gives its error. The best epoch, the one with the highest mean IU, is highlighted, and its model is the one kept. Under the table, the page says which classes were added to the model or removed from it.

## Mean Loss of a Line Detection Model

The Mean Loss is the mean, over the training pages of the epoch, of the loss the training lowers: the binary cross-entropy of each map the model gives against the map drawn from the lines and regions of the page, plus half the soft Dice loss, which weighs the thin baselines as much as the large regions. It is measured on the training pages, so it keeps falling as the model learns them, and even when it learns them by heart; whether the model finds the lines of other pages better shows in the metrics of the validation pages.

## Mean IU and Pixel Accuracy

Mean IU and Pixel Accuracy measure the maps the model gives on the validation pages against the maps drawn from their lines and regions, over the maps of the starts and ends of the lines and of the regions, a pixel counting as found where the model's probability is above one half. The intersection over union (IU) of a map is the number of pixels found and drawn, divided by the number found or drawn; the Mean IU is its mean over the maps, and 1 when each map is found exactly. Pixel Accuracy is the share of pixels, of all the maps, found or left as drawn. Because most pixels of a page are neither a line's start or end nor a region's edge, the pixel accuracy is high even for a poor model, and the mean IU, which chooses the best epoch, tells models apart better.

## Baseline Precision, Recall and F1

The baselines are found on the maps of the validation pages as the Transcribe a Document panel finds them, then compared with those drawn: points are taken along each baseline, each scoring 1 within 10 pixels of the other baseline and less further off, to 0 at 30 pixels, and the two baselines score the mean of their points both ways. Each baseline found is matched to at most one drawn, by the assignment with the highest total score, the Hungarian method ([Kuhn (1955)](#ref-Kuh1955a)). Precision is the total score divided by the number of baselines found, recall by the number drawn, and F1 their harmonic mean. A model that joins two lines loses recall; one that splits a line loses precision.

## The Test of a Fine-Tuned Line Detection Model on the Held-Out Pages

Step 5 prints the mean IU, pixel accuracy and baseline precision, recall and F1 of the base and fine-tuned models on the held-out pages, measured as on the validation pages. It then reads the lines each model finds with the same recognition model and gives, in Error Rates by System, the character and word error rates of both transcriptions against the transcription of the pages. These rates measure what matters for the transcription: a line found whole, with its full outline, reads better than one cut short or joined to the next. Last, Step 5 prints how many of the transcribed lines each model finds. A model that improves the metrics of its maps but not the error rates has learned the layout drawn by hand without helping the reading.

## References

<a id="ref-Kuh1955a"></a>Kuhn, H. W. (1955). The Hungarian Method for the Assignment Problem. *Naval Research Logistics Quarterly* 2(1-2), 83-97. [doi:10.1002/nav.3800020109](https://doi.org/10.1002/nav.3800020109)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Settings](settings.md)
