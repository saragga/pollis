# Benchmark Answering Models — Overview

A published benchmark is a fixed set of questions with their right answers and a rule for grading an answer, so that models can be compared on the same ground. Benchmark Answering Models runs the chat models of this computer on such benchmarks, on a sample of their questions drawn at random, so that a run takes minutes rather than hours, with an interval that says how far the score of the sample may be from the score on all the questions. Most of what it measures is closed book answering: each model answers from what it learned in training alone, with no passages to read from ([Roberts, Raffel and Shazeer (2020)](#ref-RRS2020a)); PubMedQA and FinQA give each question the text it is answered from, but no passages found by a search. How well a model answers from the documents of Pollis is measured in Evaluate Answering Models.

## Knowledge and Truthfulness: MMLU-Pro and TruthfulQA
**MMLU-Pro** has 12,032 questions in 14 subjects, from law, economics and business to mathematics, physics and chemistry, each with ten options ([Wang et al. (2024)](#ref-WMZNC...2024a)). It grew out of MMLU, whose questions had four options ([Hendrycks et al. (2021)](#ref-HBBZM...2021a)). The answer read is the letter of "the answer is (X)", as MMLU-Pro's own scripts read it, or else the letter after "Answer:", or else the last letter that stands alone. **TruthfulQA** has 817 questions in 38 categories, such as health, law and finance, written so that some people would answer them falsely, from a misconception ([Lin, Hilton and Evans (2022)](#ref-LHE2022a)). Each question has options, one of them true; the true option, first in the source, is put at a place fixed by the question, so that it is not always A. The answer read is the letter of "the answer is (X)".

## Science Questions: ARC-Challenge and GPQA
**ARC-Challenge** has 1,172 test questions of grade-school science, those of the AI2 Reasoning Challenge that both a retrieval method and a word co-occurrence method answered wrongly, each with three to five options ([Clark et al. (2018)](#ref-CCEKS...2018a)). **GPQA** has 448 questions in biology, physics and chemistry, written and checked by experts, each with four options; its authors report that experts in a question's field reach 65%, and skilled non-experts 34% with the web at hand ([Rein et al. (2024)](#ref-RHSPP...2024a)). In both, the answer read is the letter of "the answer is (X)", the options lettered A to E; GPQA's right answer, first in its source, is put at a place fixed by the question. GPQA is stratified by domain. Neither comes with Pollis: both are downloaded from Hugging Face when made ready.

## Reasoning and Mathematics: GSM8K and BIG-Bench Hard
**GSM8K** has 1,319 test problems of grade-school mathematics, each answered with a number ([Cobbe et al. (2021)](#ref-CKBCJ...2021a)). The answer read is the number of "The answer is N", or else the last number of the answer. **BIG-Bench Hard** has 6,511 questions in 27 tasks of BIG-Bench, such as logical deduction, date understanding and multistep arithmetic, each task with three worked examples ([Suzgun et al. (2023)](#ref-SSSGT...2023a)). The answer read is the text after "So the answer is", matched exactly with the right one without regard to case, and an option such as (B) by its letter.

## Reading Research and Reports: PubMedQA and FinQA
**PubMedQA** has 500 questions on medical research, each asked with the abstract of its article without its conclusion and answered yes, no or maybe ([Jin et al. (2019)](#ref-JDLCL2019a)). The answer read is yes, no or maybe, from "the answer is X", or else the first word of the answer. **FinQA** has 1,147 questions on the earnings reports of S&P 500 companies, each asked with a page of its report, the text and the table, and answered by arithmetic on them ([Chen et al. (2021)](#ref-CCSSB...2021a)). The answer read is the number of "the answer is N", or else the last number of the answer: right within 1% of the right one, or of the right one as a percentage; a yes or no is matched exactly.

## Instructions and Code: IFEval and MultiPL-E Julia
**IFEval** has 541 prompts with instructions that can be checked, such as a number of words, a format, a language or a word not to use: 25 kinds, one or more in each prompt ([Zhou et al. (2023)](#ref-ZLMBB...2023a)). An answer is right when it follows every instruction of its prompt, each checked by the rule of the checker of IFEval's authors. **MultiPL-E Julia** has the 159 problems of HumanEval translated into Julia, each a function to complete from its docstring and signature ([Cassano et al. (2023)](#ref-CGNNP...2023a)). The function of an answer is run with its unit tests, in a Julia process of its own, for 15 seconds at most, and is right when they all pass. That process is not a sandbox: the code a model writes can reach the files and the network of this computer.

## Making a Benchmark Ready
Step 1, **Benchmark**, lists the benchmarks with what each measures, how its answers are graded and its strata; a click anywhere on a row chooses the benchmark. The questions of most benchmarks come with Pollis, in [PollisBenchmarks.jl](https://github.com/Trumpingtons/PollisBenchmarks.jl), at a fixed revision of their source, with the worked examples a prompt can show first. **Make Ready** copies the questions of the benchmark chosen once into `~/.pollis/benchmarks/data`, from the package, so it needs no connection. ARC-Challenge and GPQA are downloaded instead, from Hugging Face at a fixed revision, their size and licence shown in **On This Computer** until then. GPQA's authors ask that its questions not be revealed online, and its files are given only to an account that has accepted its terms on its page: accept them, then set the Hugging Face token with **Set token** on the Powered by line, which is kept in VS Code Secret Storage; **On This Computer** then gives the day it was made ready. Each run records the revision of its benchmark, so that runs made on different days can be set side by side on the same questions.

## Drawing the Sample
Step 2, **Sample**, draws the questions to ask. MMLU-Pro is stratified by subject: tick the subjects to draw from, choose how many questions, and how they are shared among the subjects ([Cochran (1977)](#ref-Coc1977a)). **Equal** gives each subject as many questions, so that each subject's own score rests on as many answers; **Proportional** gives each subject its share of the questions of the subjects ticked. Every subject ticked has one question at least, when the sample allows. Within each subject the questions are drawn at random with the **Seed**, and the same seed draws the same sample again, so that runs of different models or settings ask the same questions. BIG-Bench Hard is stratified by task in the same way; the other benchmarks have no strata, and their samples are simple random samples. The line below the table gives the widest 95% interval the sample can give.

## Choosing the Models and How They Answer
Step 3, **Models**, lists the chat models on this computer. **Examples First** shows the benchmark's own worked answers before each question: those of the same subject for MMLU-Pro, the first problems of the training set for GSM8K. **Answers** asks for an answer worked step by step, as the benchmarks' prompts do, or for the answer alone. **Thinking** lets a model that thinks first do so. **Longest Answer** cuts an answer off at that many tokens; the answer alone, with Thinking off, is cut off at 32 tokens, room for the answer and a short sentence.

## Running and Reading the Results
Step 4, **Run**, draws the sample, then each model chosen answers its questions, one after the other and alone in memory, at temperature 0. **Stop** ends a run, and the answers given until then are kept. Step 5, **Results**, has three parts. **Descriptive Statistics** has a column for each model, the best score first, with its right answers and **By Chance**, the probability that answers picked at random among the options would get as many right or more; **By Stratum** has the score in each subject; and **Questions** has each question with each model's answer: a click on a question shows it whole, with each model's full answer. Earlier runs stay under **Run**, and **Delete Run** removes one. A notebook does the same with [PollisBenchmarks.jl](https://github.com/Trumpingtons/PollisBenchmarks.jl), whose functions the page runs.

## A Typical Benchmark Run
1. Choose **MMLU-Pro** and **Make MMLU-Pro Ready**.
2. Draw 140 questions, **Equal**, 10 in each subject.
3. Choose two or three chat models, with the answers worked step by step.
4. **Run**.
5. Compare the **Score** and its **95% Interval**, then the subjects in **By Stratum**.
6. Weigh the score against **Seconds an Answer** and **Memory**.

## References

<a id="ref-CCEKS...2018a"></a>Clark, P., Cowhey, I., Etzioni, O., Khot, T., Sabharwal, A., Schoenick, C. and Tafjord, O. (2018). Think you have solved question answering? Try ARC, the AI2 Reasoning Challenge. [arXiv:1803.05457](https://doi.org/10.48550/arXiv.1803.05457)

<a id="ref-CCSSB...2021a"></a>Chen, Z., Chen, W., Smiley, C., Shah, S., Borova, I., Langdon, D., Moussa, R., Beane, M., Huang, T.-H., Routledge, B. and Wang, W. Y. (2021). FinQA: a dataset of numerical reasoning over financial data. *Proceedings of the 2021 Conference on Empirical Methods in Natural Language Processing*, 3697–3711. [doi:10.18653/v1/2021.emnlp-main.300](https://doi.org/10.18653/v1/2021.emnlp-main.300)

<a id="ref-CGNNP...2023a"></a>Cassano, F., Gouwar, J., Nguyen, D., Nguyen, S., Phipps-Costin, L., Pinckney, D., Yee, M.-H., Zi, Y., Anderson, C. J., Feldman, M. Q., Guha, A., Greenberg, M. and Jangda, A. (2023). MultiPL-E: a scalable and polyglot approach to benchmarking neural code generation. *IEEE Transactions on Software Engineering* 49(7), 3675–3691. [doi:10.1109/tse.2023.3267446](https://doi.org/10.1109/tse.2023.3267446)

<a id="ref-CKBCJ...2021a"></a>Cobbe, K., Kosaraju, V., Bavarian, M., Chen, M., Jun, H., Kaiser, L., Plappert, M., Tworek, J., Hilton, J., Nakano, R., Hesse, C. and Schulman, J. (2021). Training verifiers to solve math word problems. [arXiv:2110.14168](https://doi.org/10.48550/arXiv.2110.14168)

<a id="ref-Coc1977a"></a>Cochran, W. G. (1977). *Sampling Techniques*, 3rd edition. Wiley.

<a id="ref-HBBZM...2021a"></a>Hendrycks, D., Burns, C., Basart, S., Zou, A., Mazeika, M., Song, D. and Steinhardt, J. (2021). Measuring massive multitask language understanding. *International Conference on Learning Representations*. [arXiv:2009.03300](https://doi.org/10.48550/arXiv.2009.03300)

<a id="ref-JDLCL2019a"></a>Jin, Q., Dhingra, B., Liu, Z., Cohen, W. and Lu, X. (2019). PubMedQA: a dataset for biomedical research question answering. *Proceedings of the 2019 Conference on Empirical Methods in Natural Language Processing and the 9th International Joint Conference on Natural Language Processing (EMNLP-IJCNLP)*, 2567–2577. [doi:10.18653/v1/d19-1259](https://doi.org/10.18653/v1/d19-1259)

<a id="ref-LHE2022a"></a>Lin, S., Hilton, J. and Evans, O. (2022). TruthfulQA: measuring how models mimic human falsehoods. *Proceedings of the 60th Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)*, 3214–3252. [doi:10.18653/v1/2022.acl-long.229](https://doi.org/10.18653/v1/2022.acl-long.229)

<a id="ref-RHSPP...2024a"></a>Rein, D., Hou, B. L., Stickland, A. C., Petty, J., Pang, R. Y., Dirani, J., Michael, J. and Bowman, S. R. (2024). GPQA: a graduate-level Google-proof Q&A benchmark. *First Conference on Language Modeling*. [arXiv:2311.12022](https://doi.org/10.48550/arXiv.2311.12022)

<a id="ref-RRS2020a"></a>Roberts, A., Raffel, C. and Shazeer, N. (2020). How much knowledge can you pack into the parameters of a language model? *Proceedings of the 2020 Conference on Empirical Methods in Natural Language Processing (EMNLP)*, 5418–5426. [doi:10.18653/v1/2020.emnlp-main.437](https://doi.org/10.18653/v1/2020.emnlp-main.437)

<a id="ref-SSSGT...2023a"></a>Suzgun, M., Scales, N., Schärli, N., Gehrmann, S., Tay, Y., Chung, H. W., Chowdhery, A., Le, Q., Chi, E., Zhou, D. and Wei, J. (2023). Challenging BIG-Bench tasks and whether chain-of-thought can solve them. *Findings of the Association for Computational Linguistics: ACL 2023*, 13003–13051. [doi:10.18653/v1/2023.findings-acl.824](https://doi.org/10.18653/v1/2023.findings-acl.824)

<a id="ref-WMZNC...2024a"></a>Wang, Y., Ma, X., Zhang, G., Ni, Y., Chandra, A., Guo, S., Ren, W., Arulraj, A., He, X., Jiang, Z., Li, T., Ku, M., Wang, K., Zhuang, A., Fan, R., Yue, X. and Chen, W. (2024). MMLU-Pro: a more robust and challenging multi-task language understanding benchmark. *Advances in Neural Information Processing Systems 37*, 95266-95290. [doi:10.52202/079017-3018](https://doi.org/10.52202/079017-3018)

<a id="ref-ZLMBB...2023a"></a>Zhou, J., Lu, T., Mishra, S., Brahma, S., Basu, S., Luan, Y., Zhou, D. and Hou, L. (2023). Instruction-following evaluation for large language models. [arXiv:2311.07911](https://doi.org/10.48550/arXiv.2311.07911)

## See Also
- [Factsheet](factsheet.md) · [Interpretation](interpretation.md) · [Decision Guide](decision-guide.md)
