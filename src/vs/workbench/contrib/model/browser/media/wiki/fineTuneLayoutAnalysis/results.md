# Reading the Results

## The Table of Epochs in Fine-Tune a Layout Analysis Model

Training Progress, under Step 4.2 of Fine-Tune a Layout Analysis Model, shows a row for each epoch as soon as it ends, without running any code: the epoch's number, its Mean Loss on the training pages, its mean average precision (mAP and mAP50) and its Validation Loss on the validation pages, the Learning Rate of its last step and its time in seconds. The line above the table says whether the training is running, has finished, was stopped or failed, with the number of epochs, the best epoch and the numbers of training and validation pages; a failed training gives its error. The best epoch, the one with the highest mAP, is highlighted, and its model is the one kept. Under the table, the page names the kinds of region added to the model.

## Mean Loss of a Layout Analysis Model

The Mean Loss is the mean, over the training pages of the epoch, of the loss the training lowers: for the encoder's proposals and for each of the six layers of the decoder, the loss of the kinds, weighed 1, of the quadrilaterals, weighed 5, and of their overlap, weighed 2, over the regions matched to the page's; and, on the last layer, the losses of the reading order, weighed 10, and of the next region, weighed 3. The loss is that of the weights being trained, before their moving average, on the training pages, so it keeps falling as the model learns them, even when it learns them by heart. Whether the model finds the regions of other pages better shows in the mAP of the validation pages.

## Mean Average Precision (mAP and mAP50) of a Layout Analysis Model

The mAP measures the regions the model finds on the validation pages against their drawn regions, as the COCO benchmark measures the boxes of objects ([Lin et al. (2014)](#ref-LMBHP...2014a)), with the code of PaddleDetection. Each region is taken as the box around its outline. On each page and for each kind, the regions found, best score first, are matched to drawn regions of the same kind they overlap enough, and the precision is read at each recall from 0 to 1 by 0.01. The average precision of a kind is the mean of these precisions, and the mAP the mean over the kinds the pages have and over ten overlaps, the intersection over union of two boxes, from 0.50 to 0.95. The mAP50 counts a region as found when it overlaps a drawn one by half, and the mAP asks for ever closer outlines. Both go from 0 to 1.

## Validation Loss of a Layout Analysis Model

The Validation Loss is the loss the training lowers, measured on the validation pages with the moving average of the weights, the model that is kept. Its parts, the losses of the kinds, quadrilaterals, overlap, reading order and next region, are kept in `progress.json` for each epoch. The Validation Loss does not choose the best epoch, but it shows what the mAP leaves out: the mAP looks only at the boxes and kinds of the regions, while the Validation Loss also weighs their reading order. A Validation Loss that rises while the Mean Loss falls is the sign of a model that learns the training pages by heart.

## The Test of a Fine-Tuned Layout Analysis Model on the Held-Out Pages

Step 5 of Fine-Tune a Layout Analysis Model runs the base and fine-tuned models on the held-out pages, which neither has seen, and prints a line for each: its mAP and mAP50, measured as on the validation pages, and its reading order distance. Under the lines, it gives each model's average precision of each kind, at overlaps of 0.50 to 0.95, with a dash for a kind the model does not have. A kind added in the training has a dash for the base model. The same text is kept in `test.txt`, and the numbers in `test.json`, both written after each page, so that a test stopped before its end keeps the pages it measured, which the first line of `test.txt` counts. A fine-tuned model whose mAP rises on the held-out pages has learned the layout of the pages rather than only that of the pages it was trained on.

## Reading Order Distance

The reading order distance measures the order in which a model reads the regions of a page, as OmniDocBench's reading order edit distance ([Ouyang et al. (2025)](#ref-OQZZZ...2025a)). Each region of the page's reading order is matched to a region the model finds whose outline overlaps it by at least half, the closest pairs first. The regions in the page's order and the regions matched, in the order the model reads them, give two lists, and the distance is the number of edits that turn one into the other, divided by the length of the longer. It goes from 0, every region found and read in the page's order, to 1, and a region not found counts as an edit. The distance of the held-out pages is the mean of their pages'. The kinds of region the model leaves out of its reading order, as headers, footnotes, marginal notes and images, are left out of the page's order too.

## References

<a id="ref-LMBHP...2014a"></a>Lin, T.-Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., Dollár, P. and Zitnick, C. L. (2014). Microsoft COCO: Common Objects in Context. In *Computer Vision – ECCV 2014*, Lecture Notes in Computer Science 8693, 740–755. Springer International Publishing. [doi:10.1007/978-3-319-10602-1_48](https://doi.org/10.1007/978-3-319-10602-1_48)

<a id="ref-OQZZZ...2025a"></a>Ouyang, L., Qu, Y., Zhou, H., Zhu, J., Zhang, R., Lin, Q., Wang, B., Zhao, Z., Jiang, M., Zhao, X., Shi, J., Wu, F., Chu, P., Liu, M., Li, Z., Xu, C., Zhang, B., Shi, B., Tu, Z. and He, C. (2025). OmniDocBench: Benchmarking Diverse PDF Document Parsing with Comprehensive Annotations. In *2025 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 24838–24848. IEEE. [doi:10.1109/cvpr52734.2025.02313](https://doi.org/10.1109/cvpr52734.2025.02313)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
