# Settings

## The Presets of Fine-Tune a Line Detection Model

Step 3.1 of Fine-Tune a Line Detection Model offers three presets. Few Pages, the default, trains for at most the number of epochs of Most Epochs, 12 by default, and stops once the mean IU of the validation pages has not improved for the number of epochs of Patience, 5 by default; both can be changed beside the preset. Kraken's Defaults trains for 50 epochs with no early stop, as Kraken's `ketos segtrain` does by default ([Kiessling (2019)](#ref-Kie2019a)). Settings of Your Own shows Step 3.2. Each preset trains one page at each step with AdamW ([Loshchilov and Hutter (2019)](#ref-LH2019a)) at a learning rate of 0.0002 and a weight decay of 0.00001, Kraken's settings for segmentation. Whatever the preset, the model kept is that of the epoch with the highest mean IU, so a training longer than needed does not spoil the model kept; it only takes more time.

## Epochs and Patience in Fine-Tune a Line Detection Model

An epoch is one pass through all the training pages. Most Epochs, with Few Pages, and Epochs, with Settings of Your Own, is the most epochs the training runs. Patience stops it earlier, once the mean IU of the validation pages has not improved for that many epochs: an epoch with a mean IU equal to the best does not count as an improvement. With a Patience, a training also stops when the mean IU reaches 1, a perfect match. With Settings of Your Own, Epochs left empty trains until Patience stops it, after 10 epochs without improvement when Patience is empty too, and Patience left empty never stops the training early. On a few pages, the mean IU often rises over the first epochs and then wavers, so a patience of a few epochs ends the training once it has stopped learning.

## Learning Rate, Schedule and Warmup in Fine-Tune a Line Detection Model

The Learning Rate of Settings of Your Own is the size of the steps of AdamW, 0.0002 when left empty. A larger rate changes the base model faster and can unlearn what it knew; a smaller one changes it more slowly. The Schedule is how the rate changes over the training: Constant, Kraken's default for segmentation, keeps it; Cosine lowers it along a cosine over 50 epochs to 0.00002. Warmup Pages is the number of training pages, each a step of the training, over which the rate first rises from zero to its full value; left empty, none.

## Line Width in Fine-Tune a Line Detection Model

The model learns to give a map in which each baseline is a band of pixels. Line Width, in Settings of Your Own, is the width of that band, in pixels of the page image as the model reads it, scaled to its height; left empty, Kraken's 8. The starts and ends of the lines are drawn twice as wide. The same width is used in Step 5 to measure the models on the held-out pages, so that they are measured on the maps they were trained to give.

## LoRA: Low-Rank Adapters in Fine-Tune a Line Detection Model

Train with LoRA, in Step 3.3 of Fine-Tune a Line Detection Model, trains the model with low-rank adapters ([Hu et al. (2022)](#ref-HSWAL...2022a)): beside each weight matrix W chosen, two matrices A and B of Rank columns, whose product, times Alpha over Rank, is added to W. Only A and B are trained; the model's own weights, biases and normalisations keep their values. Layers chooses the matrices: All Weight Matrices, the model's convolutions, each as a matrix of its outputs by its inputs times its kernel, and the weights of its LSTMs, but the output layer; or names of the layers' own, such as `weight_ih_l0`. When the training adds or removes classes of lines or regions, the output layer is trained in full beside the adapters. The Learning Rate of Step 3.3 is the adapters' own, in place of the preset's or Step 3.2's: B starts at zero, and adapters are often trained at a higher rate than a whole model. The model saved has the adapters merged into its weights; Save the LoRA Adapter Too, in Step 6, keeps the adapter beside it, which `load_adapter` merges into the base model again.

## When LoRA Is Worthwhile in Fine-Tune a Line Detection Model

A model of Kraken's for lines, such as BLLA, has some 1.3 million weights: training every weight holds them, their gradients and AdamW's two averages, some 20 MB in Float32. LoRA spares only AdamW's averages of the weights adapted, as the backward pass of the model computes the gradient of every weight, from which the adapters' come; and it spares nothing of the values each page keeps for the backward pass, which take far more. It restricts each layer's change to the rank chosen: at the same learning rate, the adapters change the model more slowly than training every weight.

## Label and Languages of a Fine-Tuned Line Detection Model

The Label of Step 3.4 is a short name of the training, written in the fine-tuned model's metadata after the base model's own label and a colon, as `default-segmentation:fine-tuned`. Languages are the languages of the training pages, as ISO 639 codes separated by commas, such as `la` for Latin. PollisATR lists the saved model by them, and Text Recognition Models by Script Type shows them in its columns.

## References

<a id="ref-HSWAL...2022a"></a>Hu, E. J., Shen, Y., Wallis, P., Allen-Zhu, Z., Li, Y., Wang, S., Wang, L. and Chen, W. (2022). LoRA: Low-Rank Adaptation of Large Language Models. *International Conference on Learning Representations*. [doi:10.48550/arXiv.2106.09685](https://doi.org/10.48550/arXiv.2106.09685)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-LH2019a"></a>Loshchilov, I. and Hutter, F. (2019). Decoupled Weight Decay Regularization. *International Conference on Learning Representations*. [doi:10.48550/arXiv.1711.05101](https://doi.org/10.48550/arXiv.1711.05101)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Reading the Results](results.md)
