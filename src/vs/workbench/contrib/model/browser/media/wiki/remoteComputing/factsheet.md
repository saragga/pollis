# Remote Computing: Factsheet

The steps, functions, files and limits of Remote Computing at a glance.

## Steps of Remote Computing

| Step | What it does |
|---|---|
| **Choose a Service** | Loads the module `RemoteComputing` with `Pollis.remote_computing()`, installing HTTP.jl and JSON3.jl when this Julia lacks them |
| **Connect** | `ssh_machine(host)` checks the SSH sign-in and prints the machine's system, GPUs and Julia; `kaggle_account()` checks the Kaggle credentials; `colab()` for Google Colab; **Install Julia on the Machine** runs `install_julia(machine)` |
| **Choose the Job** | `seshat_settings_job(; rounds, families)`, or `julia_job(file)` for a Julia file of yours |
| **Run** | `start(machine, job)` then `wait_for(run)`; **Check the Run**, **Wait Again** and **Stop the Run** for the latest run |
| **Bring Back the Results** | `fetch_results(run)`, or `import_results(tar)` for Colab, then `show_results(results)` for Seshat's GPU Settings |

## Functions of RemoteComputing

| Function | What it does |
|---|---|
| `ssh_machine(host; julia = "julia")` | A machine reached by SSH, checked |
| `install_julia(machine)` | Installs Julia by juliaup on the machine |
| `kaggle_account()` | The Kaggle account of `KAGGLE_USERNAME` and `KAGGLE_KEY`, checked |
| `colab()` | Google Colab, for a notebook to upload |
| `start(service, job; accelerator)` | Starts the job and gives its run |
| `status(run)` | `:running`, `:complete`, `:error`, or `:manual` for Colab |
| `wait_for(run; every = 60)` | Waits, then brings back the results |
| `stop(run)` | Stops Julia by SSH; says where to stop it on Kaggle and Colab |
| `fetch_results(run)`, `import_results(source)` | The results, read from `results.toml` |
| `open_run(folder)` | A run from its folder, the latest by default |
| `show_results(results)` | The table of Seshat's GPU Settings |

## Files of a Remote Run

| File, in the run's folder | What it holds |
|---|---|
| `job.jl` | The Julia code of the job |
| `run.toml` | The service, the job and what identifies the run there |
| `kaggle.py`, or a `.ipynb` notebook | The Python script that installs Julia and starts the job on Kaggle, which runs notebooks of Python alone; or the notebook of Julia for Colab |
| `results/results.toml` | The job's results |
| `results/environment` | The Julia environment of Seshat's GPU Settings, its `Manifest.toml` among them |
| `log.txt` | What the job printed |

## Limits of Each Service

| Service | Limits |
|---|---|
| SSH and Paid Cloud GPUs | A Linux or macOS machine with a POSIX shell, `curl` for juliaup, and a key that signs in without a password |
| Kaggle | A verified phone number for GPUs and the internet; a weekly quota of GPU hours; a limit on the length of a session |
| Google Colab | Run by hand in the browser, in Colab's Julia runtime; Colab ends a runtime left idle |
