# Reading the Measures

What each measure of Profiling gives, how it is taken, and how two runs of the benchmark of `Seshat.jl` are compared.

## Character and Word Error Rates in Profiling

Profiling gives, for each case that reads text, the character error rate (CER) and the word error rate (WER) of what the models read against the authoritative transcription of its pages, as `error_rates` of `Seshat.jl` computes them: the edit distance between the two texts, in characters or in words, divided by the length of the authoritative transcription. The lines of a page are joined with spaces, and both texts are normalised to the Unicode form of the case, NFD for the Latin and Arabic sets, NFC for most others, so that a letter with its mark written as one character or as two counts alike. For a training case, the error rates are those of the fine-tuned model on the folios set aside. The pages are fixed, so the error rates change only when `Seshat.jl` reads differently: a change meant only to make it faster should leave them exactly as they were.

## First Run and Warm Runs in Profiling

Each transcription case of Profiling reads its pages once, then again three times, or once for PaddleOCR-VL-1.6-Bangla. **First Run** is the time of the first reading, in a new Julia process: it includes the compilation of the code Julia runs for the first time, and is the time a user waits for the first page. **Warm Run** is the median time of the readings after it, once the code is compiled, the time of each further page. The time of loading the packages and of loading the models is given apart, in `using_s` and `load_s` of `results.csv`, and a warm run is split into segmentation and recognition, in `segmentation_s` and `recognition_s`. A training case runs once: its first run is the whole fine-tuning, and **Epoch** the mean time of an epoch.

## Peak Memory, Allocations and Garbage Collection in Profiling

**Peak Memory** is the most memory the Julia process of a case held at once, as `Sys.maxrss()` gives it at the end of the case: it decides whether the case runs on a computer with less memory. It is why each case runs in a process of its own, as a peak is never lowered once reached. **Allocated** is the memory a run asked for in all, freed or not, as `@timed` measures it: the median over the warm runs, or the first run of a training case. Most of it is freed and asked for again, which costs time; **GC Time** is the share of a run's time that Julia spent in garbage collection, freeing it.

## Device Memory, Transfers and Compilation in Profiling

A case of Profiling run on a device other than the CPU, chosen in **Device** of Run the Cases (Step 3), has three more measures. **Device Memory** is the most memory in use on the device, taken after loading the models and after each run, where the device's Julia package gives it: CUDA.jl and Metal.jl do. **Transfers** is the time of the arrays moved between the computer's memory and the device's, the models when they are loaded and each batch read or trained, with their megabytes in `transfer_mb` of `results.csv`. `compilation_s` is the first run's time beyond the median warm run's, or the first epoch's beyond the mean of the others for a training case: mostly the compilation of the code run for the first time, which on a GPU includes its kernels.

## Comparing Two Runs in Profiling

Results (Step 4) of Profiling shows a row for each case on each device, and beside each measure, in brackets, the latest earlier run of the case on the same device with another version or commit of `Seshat.jl`. Two runs compare fairly when they ran on the same computer, with the same number of threads and the same version of Julia, which `results.csv` records with each row; times vary from one run to the next, so a small difference in time may be noise, while a difference in an error rate never is, as the pages and models are the same. A run on another computer, with fewer threads or less memory, shows how `Seshat.jl` behaves there: `group_size` of `Seshat.jl` reads the computer's memory to decide how many lines a training step differentiates at once, so a case's peak memory and time depend on the computer's memory itself.

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Pages and Cases](pages-and-cases.md)
