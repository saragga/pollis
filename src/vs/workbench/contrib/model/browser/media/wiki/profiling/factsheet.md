# Factsheet

The Julia files of the benchmark of `Seshat.jl` that Profiling runs, the folders it reads and writes, and the columns of `results.csv`.

## The Julia Files of the Benchmark in Profiling

The benchmark is in the folder `benchmark` of `Seshat.jl`. Benchmark Script (Step 1.1) of Profiling copies its files into the Script Folder; each runs in a Julia process of its own, in the environment of that folder.

| File | What It Does | Step |
|---|---|---|
| `Project.toml` | The environment of the benchmark: `Seshat.jl` and the packages the files use, among them `Poppler_jll`, which cuts the Greek page from its PDF; Profiling points its `Seshat.jl` to the one loaded in the Julia REPL | 1.1 |
| `sources.jl` | The pages of each set, each fixed to a commit, a revision or a checksum, and the cases, each a set with its models and the number of warm runs | 1.2 to 3 |
| `prepare.jl` | Downloads the pages and writes each set's `set.json`, its images beside it, then downloads every model of the cases | 1.2 |
| `run.jl` | Runs each case named in a Julia process of its own and adds its row to `results.csv` | 3 |
| `report.jl` | Writes `results.md`, the table of the latest run of each case beside an earlier run of another version or commit | 4 |

## The Folders of Profiling

| Folder | Default in the Pollis Cabinet | Content |
|---|---|---|
| **Script Folder** | `programs/seshat-benchmark` | The Julia files of the benchmark, with `Project.toml` and the `Manifest.toml` its installation writes |
| **Pages Folder** | `data/seshat-benchmark` | A folder for each set, with its images and `set.json`, the lines of each page with their authoritative transcription; and `sources`, the files two sets are cut from. Copied whole, it serves another computer |
| **Results Folder** | `reports/seshat-benchmark` | `results.csv`, a row for each case run, and `results.md`, the table of Results (Step 4) |

The files of the benchmark read two environment variables, which Profiling sets: `SESHAT_BENCHMARK_DATA`, the Pages Folder, and `SESHAT_BENCHMARK_RESULTS`, the Results Folder. The models are kept where `Seshat.jl` keeps them, as Transcribe a Document finds them.

## The Columns of results.csv

| Columns | Content |
|---|---|
| `timestamp`, `case`, `kind`, `set` | When the case ran, its name, its kind (transcription, layout or training) and its set of pages |
| `recognition`, `segmentation` | The models of the case, by the names `load_model` and `load_segmenter` of `Seshat.jl` take |
| `seshat`, `commit`, `julia`, `threads`, `cpu`, `memory_gb`, `device` | The version of `Seshat.jl`, its commit when it is a copy with Git, with `+changes` when its code differs from that commit, the version of Julia, the threads, the processor, the computer's memory and the device |
| `pages`, `lines`, `characters`, `cer`, `wer` | What was read and the character and word error rates against the authoritative transcription; for training, the training lines and the error rates of the fine-tuned model on the folios set aside |
| `using_s`, `load_s`, `first_s`, `warm_s`, `segmentation_s`, `recognition_s`, `epoch_s` | Seconds: loading the packages, loading the models, the first run, the median of the warm runs, its segmentation and recognition, and an epoch of training |
| `allocated_mb`, `gc_share`, `peak_rss_mb` | The memory allocated by a run, the share of its time in garbage collection, and the peak memory of the process |
| `model_mb`, `output_mb`, `depot_gb`, `notes` | The disk taken by the models, by the files training writes, and by Julia's packages, artifacts and compiled code; and notes |

## See Also
- [Overview](overview.md)
- [Pages and Cases](pages-and-cases.md)
- [Reading the Measures](measures.md)
