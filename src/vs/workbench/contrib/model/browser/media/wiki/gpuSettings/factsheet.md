# Tune GPU Settings: Factsheet

The steps, functions, model families and files of Tune GPU Settings at a glance.

## Steps of Tune GPU Settings

| Step | What it runs |
|---|---|
| **Choose a Service** | `Pollis.remote_computing()`, which loads the functions the page uses |
| **Connect** | `ssh_machine`, `kaggle_account` or `colab`, by the service chosen, kept as `settings_machine` |
| **Choose the Families** | `seshat_settings_job(; rounds, families)`, kept as `settings_job` |
| **Run** | `start(settings_machine, settings_job)`, kept as `settings_run`; **Stop the Run**, by SSH, stops it |
| **Bring Back the Results** | `wait_for(settings_run)`, then `show_results(results)` |

## Functions of Tune GPU Settings

| Function | What it does |
|---|---|
| `seshat_settings_job(; rounds = 5, families = "", revision = "main")` | The timings to run: how many rounds, which families, and the revision of Seshat.jl on GitHub |
| `show_results(results)` | Prints the table of timings, each setting judged against the defaults, and the call that keeps the faster ones |
| `open_run(; job = "seshat-settings")` | The latest run of these timings, read from its folder, after the Julia REPL restarts |
| `Seshat.set_device_tuning!(device; save, settings...)` | Changes the settings of a kind of device, and keeps them with `save = true` |
| `Seshat.reset_device_tuning!(device; save)` | Goes back to the defaults |

## Model Families Tune GPU Settings Times

| Task | Families |
|---|---|
| Line detection | BLLA; PP-OCRv6 detection; RTMDet (NDLkotenOCR-Lite) |
| Line recognition | Kraken (Old Cyrillic); PyLaia (Himanis); TrOCR (TRIDIS v2); PaddleOCR-VL (Bangla); PP-OCRv6 recognition; PP-OCRv5 (Greek); PARSeq (NDLOCR-Lite); PARSeq (NDLkotenOCR-Lite) |
| Layout analysis | PP-DocLayoutV4 |

## Files of a Run of Tune GPU Settings

Each run has a folder in `remote` of the Pollis Cabinet, its name ending in `seshat-settings`.

| File | What it holds |
|---|---|
| `job.jl` | The Julia code of the timings |
| `run.toml` | The service and what identifies the run there |
| `results/results.toml` | The computer, its GPU, the versions of Julia and Seshat.jl, and every timing |
| `results/environment` | The Julia environment of the timings, its `Manifest.toml` among them |
| `log.txt` | What the run printed, by SSH and on Kaggle |

## See Also

- Overview: which GPU to tune for, and how to keep the settings.
- Seshat's GPU Settings: the settings tried and their defaults.
