# Settings

## The Presets of Fine-Tune a Recognition Model

Step 3.1 of Fine-Tune a Recognition Model offers three presets. Few Pages trains for 10 epochs in batches of 8 lines, with a warmup of one epoch, the learning rate rising over the batches of the first epoch, then a cosine schedule, and keeps the base model's optimiser and learning rate: settings for a few transcribed pages of one manuscript. Kraken's Defaults takes the settings Kraken trains the base model with, made for corpora of thousands of lines: for PP-OCRv6 [Medium], 100 epochs in batches of 64 lines, AdamW+Muon, 1,000 warmup steps and a cosine schedule; for CATMuS Medieval and the other models in Kraken's format, AdamW at a constant learning rate until the validation has not improved for 10 epochs. Settings of Your Own shows Steps 3.2 and 3.3, where each setting left empty is the base model's own.

## Optimisers: AdamW, Adam, AdamW+Muon and SGD with Momentum

The optimiser is the rule that changes the weights after each batch, from the gradient of the loss. Adam keeps, for each weight, running means of its gradient and of its square, and scales each step by them ([Kingma and Ba (2015)](#ref-KB2015a)). AdamW is Adam with its weight decay applied to the weights directly, apart from the gradient ([Loshchilov and Hutter (2019)](#ref-LH2019a)); Kraken's AdamW has no weight decay and a learning rate of 0.001. Adam with a learning rate of 0.0001 is the training of CATMuS Medieval. AdamW+Muon is the optimiser Kraken trains PP-OCRv6 with: Muon for the weight matrices of the network, AdamW for the rest. SGD with Momentum adds to each step a share of the step before. The Base Model's Own is AdamW+Muon for PP-OCRv6 and Kraken's AdamW for the others.

## Learning Rate and Warmup in Fine-Tune a Recognition Model

The learning rate is the size of the optimiser's steps. A rate too high can undo what the base model knows in a few batches; a rate too low changes it too little. Left empty, Learning Rate is the optimiser's own. Warmup Steps is the number of batches over which the rate rises from zero to its full value, as Kraken's option `--warmup` sets it, so that the first batches, whose gradients come from a model not yet adapted to the new pages, change the weights little. Few Pages sets the warmup to one epoch, the number of training lines divided by 8. Left empty in Settings of Your Own, the warmup is the base model's own: 1,000 batches for PP-OCRv6, none for the others.

## Learning Rate Schedules in Fine-Tune a Recognition Model

The schedule says how the learning rate changes over the training, once the warmup is over. Constant keeps it. Cosine lowers it along a cosine curve: with AdamW+Muon, batch by batch over the whole training, down to 0.000001; with the other optimisers, epoch by epoch over 10 epochs. Exponential multiplies it by 0.1 after each epoch, and Step by 0.1 every 10 epochs. Reduce on Plateau multiplies it by 0.1 once the character error rate of the validation lines has not improved for 5 epochs. One Cycle raises it from a 25th of its value to its value over the first 30% of the training, then lowers it far below, and needs a number of epochs. These are Kraken's schedules, with its defaults; AdamW+Muon takes Constant or Cosine only.

## Epochs, Patience and Early Stopping

An epoch is one pass over all the training lines, in a new random order. Epochs sets the number of passes. Left empty, the training of PP-OCRv6 lasts 100 epochs, and that of the other models stops by itself once the character error rate of the validation lines has not improved for the number of epochs of Patience, 10 by default: early stopping. In every case the model kept is the model of the epoch with the lowest character error rate on the validation lines, so a training that runs a few epochs too long keeps the earlier, better model. A training with few lines learns them in few epochs, and later epochs tend to fit the training lines more closely without reading the validation lines better.

## Lines per Batch in Fine-Tune a Recognition Model

Lines per Batch is the number of lines whose gradients are averaged before each step of the optimiser. The lines of a batch are read at the same time, one on each of Julia's threads. Larger batches give steadier steps but fewer of them in each epoch; with a few pages, a batch of 64 lines can be most of the training lines, and an epoch only a step or two. Left empty, the batch is the base model's own: 64 lines for PP-OCRv6, as Kraken trains it, and one line for each core of the computer for the others, where Kraken's default is one line. A batch given as a number is the same on every computer.

## Distorting the Lines at Random

Distort the Lines at Random distorts each training line before each step, as Kraken 7.2's option `--augment` does: half the lines are left as they are, and the others receive up to three of thirteen distortions, among them a slight rotation or warp, the ink made thicker or thinner, show-through of the other side of the leaf, ruled lines, a grey copy, a change of brightness, contrast, saturation or hue, uneven light, noise, a slight blur and a small area erased. The model then sees each line a little differently in each epoch, which can help it read pages photographed or preserved differently from the training pages. The validation lines are never distorted. A line in grey, as CATMuS Medieval reads it, has only its ink darkened or lightened by the colour change; a line in colour, as PP-OCRv6 reads it, is distorted in its three channels alike, and its brightness, contrast, saturation and hue change as torchvision's ColorJitter changes them in Kraken.

## Frozen Backbone Steps

Frozen Backbone Steps is the number of batches over which only the output layer of the model is trained, while the layers below it, the backbone, keep their weights, as Kraken's option `--freeze-backbone` does. When Step 2.3 gives the model labels for new characters, their outputs start from random weights: freezing the backbone at first lets those outputs learn before the rest of the network is changed by gradients that pass through them. Left empty, no step is frozen.

## Guided Training (GTC) of PP-OCRv6

Guided Training (GTC) trains a PP-OCRv6 model with a second decoder beside its CTC head, as Kraken 7.2's `ketos train` always trains PP-OCRv6. Guided training of CTC ([Hu et al. (2020)](#ref-HCHYL2020a)) gives a CTC model the guidance of an attention decoder during training: in Kraken, an NRTR decoder ([Sheng, Chen and Xu (2019)](#ref-SCX2019a)) of four blocks, 512 wide for PP-OCRv6 [Medium], reads the output of the backbone and learns to write the text of each line, each character from those before it. Its loss, the cross-entropy of its characters with a label smoothing of 0.1, averaged over the characters of the batch, is added to the CTC loss, so its gradient also changes the backbone that both heads read. The decoder starts from random weights, since a published model does not include it, and its weight matrices are trained by Muon with those of the neck. It is not saved: the fine-tuned model reads with its CTC head alone, as before. While the backbone is frozen, the decoder still learns and leaves the backbone unchanged. Guided Training is off by default and applies to PP-OCRv6 models only.

## How the Training of PP-OCRv6 in Seshat.jl Differs from Kraken's

`Seshat.jl` trains as Kraken 7.2 does, with its optimisers, schedules and distortions, the CTC loss of each line ([Graves et al. (2006)](#ref-GFGS2006a)) and the model of the best validation epoch kept. For PP-OCRv6, a few things differ. Each line runs through the network at its own width, where Kraken pads the lines of a batch to the widest and masks the padding. A line wider than 2,560 pixels after scaling, or whose characters need more columns than the network writes for it, is left out of the training and the validation, where Kraken puts another line in its place. The batch normalisations keep their running means and variances. Kraken adds the loss of guided training to the CTC loss of PP-OCRv6 every time, where `Seshat.jl` adds it only when Guided Training (GTC) is ticked. PP-OCRv6_medium_rec, read from PaddlePaddle's files, trains as PP-OCRv6 [Medium] does, with the same defaults, its lines prepared as PaddleOCR prepares them, 48 pixels high in colour; the token convolutions PaddlePaddle fuses with their batch normalisations train their weights and biases. For the models in Kraken's own format, such as CATMuS Medieval, the training differs from Kraken's in the default number of lines per batch only.

## Training a TrOCR Model in Fine-Tune a Recognition Model

A TrOCR model ([Li et al. (2023)](#ref-LLCCL...2023a)) is trained in Fine-Tune a Recognition Model as Hugging Face's transformers trains it with its Trainer: AdamW, a learning rate of 5e-5 falling linearly to 0 at the end of the last epoch, batches of 8 lines and a dropout of 0.1 in the decoder. Each line is cut as the box around its outline, the decoder is given the tokens of the line before each one it is to write, and the loss is the cross-entropy of each token. After each epoch, the validation lines are read by the model's beam search, and the model of the lowest character error rate is kept. Of the settings of Steps 3.2 and 3.3, a TrOCR model takes the learning rate, the warmup, the schedules Linear and Constant, the epochs, the patience and the lines per batch; the optimisers, the other schedules, the distortions, the frozen backbone and guided training are for the other models, and Step 4.1 says which it leaves out. Train the Encoder, in Step 3.4, trains the encoder with the decoder; unchecked, only the decoder is trained, in about half the time.

## Training PaddleOCR-VL in Fine-Tune a Recognition Model

PaddleOCR-VL-1.8 ([Cui et al. (2026)](#ref-CLZWZ...2026a)) is trained in Fine-Tune a Recognition Model as PaddleFormers fine-tunes it with LoRA: AdamW, a learning rate of 5e-4 falling along a cosine to 5e-5 at the end of the last epoch, and adapters of rank 8 on all its weight matrices, whether Train with LoRA is checked or not; checked, Step 3.5 sets their rank, alpha and layers. Each line is cut as the box around its outline and read by the vision encoder at its own size. The decoder is given the prompt, the image's tokens and the tokens of the line before each one it is to write, and the loss is the cross-entropy of the line's tokens and its end. After each epoch, the validation lines are read, and the model of the lowest character error rate is kept. Of the settings of Steps 3.2 and 3.3, PaddleOCR-VL takes those a TrOCR model takes, the schedule Cosine too, with its Minimum Learning Rate. Train the Encoder, in Step 3.4, trains the vision encoder and the projector with the decoder; unchecked, only the decoder is trained. Its weights are kept in bfloat16, as published, and only those adapted are held in Float32.

## LoRA: Low-Rank Adapters in Fine-Tune a Recognition Model

Train with LoRA, in Step 3.5, trains a model with low-rank adapters ([Hu et al. (2022)](#ref-HSWAL...2022a)): beside each weight matrix W chosen, two matrices A and B of Rank columns, whose product, times Alpha over Rank, is added to W. Only A and B are trained; the model's own weights, biases and normalisations keep their values. When the training adds or removes characters, the output layer is trained in full beside the adapters, as peft's modules_to_save trains a layer. Layers chooses the matrices: All Weight Matrices, of a TrOCR model those of the attention and feed-forward layers, as peft's all-linear chooses them, of PaddleOCR-VL those of its vision encoder, projector and decoder, of a model of Kraken's, PyLaia's or PP-OCRv6 its convolutions, LSTMs and linear layers, a convolution as a matrix of its outputs by its inputs times its kernel, and of a model of Tesseract's the input and gates of its LSTMs (CI, GI, GF1, GO), each beside the weights and not the biases, which Tesseract keeps as the matrix's last row; Queries and Values, of a TrOCR or PaddleOCR-VL model, as Hu et al. adapt them; or names of the layers' own. The model saved has the adapters merged into its weights and reads as a model of its kind; Save the LoRA Adapter Too, in Step 6, also keeps the adapter as peft saves one. Adapters are often trained at a higher learning rate than a whole model, such as 1e-4.

## When LoRA Is Worthwhile: Model Size and Memory

LoRA spares AdamW's two averages of the weights it adapts, 8 bytes for each weight in Float32, and, of a TrOCR or PaddleOCR-VL model, whose backward pass gives the adapters their gradients directly, the weights' gradients too, 4 bytes more. It does not spare the backward pass through every layer, nor the values each line keeps for it, so what it saves grows with the model's weights. Memory to train every weight (the weights, their gradients and AdamW's averages) and with adapters of rank 8 beside every weight matrix chosen by All Weight Matrices:

| Model | Weights | Every weight | LoRA |
|---|---|---|---|
| Tesseract lat (tessdata_best) | 0.9 million | 15 MB | 8 MB |
| CATMuS Medieval 1.6.2 | 4.1 million | 66 MB | 35 MB |
| Himanis (PyLaia) | 5.4 million | 86 MB | 46 MB |
| PP-OCRv6_medium_rec | 33.1 million | 529 MB | 272 MB |
| TrOCR Medieval Base | 385 million | 6.2 GB | 1.6 GB |
| cyrillic-large-handwritten | 611 million | 9.8 GB | 2.6 GB |
| PaddleOCR-VL-1.8 | 800 million | 12.8 GB | 2.9 GB |

Kraken's, PyLaia's, Tesseract's and the PP-OCR models are trained in full in at most about half a gigabyte, and LoRA spares them little beside the values a batch of lines keeps, while restricting each layer's change to the rank chosen. A TrOCR model needs 6 to 10 GB to train every weight: on a computer of 16 GB, LoRA is what makes it trainable beside other work. PaddleOCR-VL-1.8 counts the 800 million weights trained in full, all but the tokens' embeddings, and with LoRA the weights adapted, held in Float32 beside its own in bfloat16, 1.8 GB, which both read: 14.6 GB in all to train every weight, 4.7 GB with LoRA, and 2.9 GB with the decoder alone adapted.

## References

<a id="ref-CLZWZ...2026a"></a>Cui, C., Liu, Z., Zhang, Y., Wang, M., Zhuang, J., Huang, Y., Zhou, C., Fu, Y., Xie, Q., Ma, X., Zhang, H., Yang, Y. and Jia, L. (2026). PaddleOCR-VL-1.8: Higher Accuracy, Faster Inference and Broader Language Coverage for Document Parsing. arXiv. [doi:10.48550/arXiv.2612.04209](https://doi.org/10.48550/arXiv.2612.04209)

<a id="ref-GFGS2006a"></a>Graves, A., Fernández, S., Gomez, F. and Schmidhuber, J. (2006). Connectionist Temporal Classification: Labelling Unsegmented Sequence Data with Recurrent Neural Networks. In *Proceedings of the 23rd International Conference on Machine Learning*, 369–376. ACM Press. [doi:10.1145/1143844.1143891](https://doi.org/10.1145/1143844.1143891)

<a id="ref-HSWAL...2022a"></a>Hu, E. J., Shen, Y., Wallis, P., Allen-Zhu, Z., Li, Y., Wang, S., Wang, L. and Chen, W. (2022). LoRA: Low-Rank Adaptation of Large Language Models. *International Conference on Learning Representations*. [doi:10.48550/arXiv.2106.09685](https://doi.org/10.48550/arXiv.2106.09685)

<a id="ref-HCHYL2020a"></a>Hu, W., Cai, X., Hou, J., Yi, S. and Lin, Z. (2020). GTC: Guided Training of CTC towards Efficient and Accurate Scene Text Recognition. *Proceedings of the AAAI Conference on Artificial Intelligence*, 34(7), 11005–11012. [doi:10.1609/aaai.v34i07.6735](https://doi.org/10.1609/aaai.v34i07.6735)

<a id="ref-KB2015a"></a>Kingma, D. P. and Ba, J. L. (2015). Adam: A Method for Stochastic Optimization. *International Conference on Learning Representations*. [doi:10.48550/arXiv.1412.6980](https://doi.org/10.48550/arXiv.1412.6980)

<a id="ref-LLCCL...2023a"></a>Li, M., Lv, T., Chen, J., Cui, L., Lu, Y., Florencio, D., Zhang, C., Li, Z. and Wei, F. (2023). TrOCR: Transformer-Based Optical Character Recognition with Pre-trained Models. In *Proceedings of the AAAI Conference on Artificial Intelligence*, vol. 37, no. 11, 13094–13102. Association for the Advancement of Artificial Intelligence (AAAI). [doi:10.1609/aaai.v37i11.26538](https://doi.org/10.1609/aaai.v37i11.26538)

<a id="ref-LH2019a"></a>Loshchilov, I. and Hutter, F. (2019). Decoupled Weight Decay Regularization. *International Conference on Learning Representations*. [doi:10.48550/arXiv.1711.05101](https://doi.org/10.48550/arXiv.1711.05101)

<a id="ref-SCX2019a"></a>Sheng, F., Chen, Z. and Xu, B. (2019). NRTR: A No-Recurrence Sequence-to-Sequence Model for Scene Text Recognition. In *2019 International Conference on Document Analysis and Recognition (ICDAR)*, 781–786. IEEE. [doi:10.1109/ICDAR.2019.00130](https://doi.org/10.1109/ICDAR.2019.00130)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Reading the Results](results.md)
