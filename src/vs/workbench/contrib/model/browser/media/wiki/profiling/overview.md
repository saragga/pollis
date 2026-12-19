# Overview

**Profiling** runs the benchmark of `Seshat.jl` on this computer: a few pages of nine scripts, read by models of each network family `Seshat.jl` runs, and three recognition models fine-tuned on the same lines, each case measured for its error rates, its time, its memory and its disk.

## What Profiling Does

Profiling, in Explore > Automatic Text Transcription, has four steps in four parts. **Data**: Script and Pages (Step 1). **Cases**: Cases (Step 2). **Run**: Run the Cases (Step 3). **Results**: Results (Step 4). Its Julia files are those of the benchmark of `Seshat.jl`, in the folder `benchmark` of the package, copied into the Pollis Cabinet; every step but Cases runs them in a separate Julia process, so the Julia REPL keeps its own memory and packages. The pages are fixed, each to a revision of its source or to a checksum, so the error rates change only when `Seshat.jl` reads differently, and the times and the memory change only with `Seshat.jl`, Julia or the computer. Run the Cases (Step 3) runs only when it is run itself, as it takes minutes.

## Script and Pages in Profiling

**Benchmark Script** (Step 1.1) copies the Julia files of the benchmark from the folder `benchmark` of the `Seshat.jl` loaded in the Julia REPL into the **Script Folder**, `programs/seshat-benchmark` in the Pollis Cabinet, and gives them a Julia environment of their own, whose `Seshat.jl` is the one in the REPL: an installed version, or a copy being developed. The environment is installed in a separate Julia process. **Pages and Models** (Step 1.2) downloads the pages of every set into the **Pages Folder**, `data/seshat-benchmark` in the Pollis Cabinet, checks each against its revision or checksum, writes each set with its lines and their authoritative transcription in `set.json`, and downloads every model the cases run, so that no case measures a download. Pages and models already there are kept, so Step 1.2 runs quickly the second time.

## Choosing and Running the Cases in Profiling

**Transcription Cases** (Step 2.1) ticks the sets to read: a Latin manuscript, Greek, Russian, Chinese, Japanese, Hindi, Bangla and Arabic pages, each with its models, and a page whose layout PP-DocLayoutV4 analyses. **Training Cases** (Step 2.2) ticks the recognition models to fine-tune: CATMuS Medieval, PP-OCRv6 [Medium] and PyLaia Himanis, unticked at first, as each takes minutes. **Run the Cases** (Step 3) runs each case ticked in a Julia process of its own, on the **Threads** and the **Device** given (the CPU, or a GPU or Reactant's XLA through its Julia package), and adds a row for it to `results.csv` in the **Results Folder**, `reports/seshat-benchmark` in the Pollis Cabinet. A case that fails is named at the end, and the other cases still run.

## Results of Profiling

**Results** (Step 4) writes `results.md` from `results.csv` and shows it: a row for each case on each device, with its version of `Seshat.jl` and the commit when it is a copy being developed, its character and word error rates, its first and warm times, the time of an epoch of training, its peak memory, the memory it allocated and the share of the time spent in garbage collection, and for a case on a device other than the CPU, the memory in use on the device and the time of the transfers to and from it. In brackets beside each measure is the latest earlier run of the same case on the same device with another version or commit of `Seshat.jl`, so that what a change did shows in every measure at once. `results.csv` keeps every run, so runs before and after a change, or on two computers, can be compared row by row.

## See Also
- [Factsheet](factsheet.md)
- [Pages and Cases](pages-and-cases.md)
- [Reading the Measures](measures.md)
