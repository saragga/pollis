# Remote Computing: Overview

Remote Computing, in Explore, runs a Julia job on another computer and brings its results back into the Pollis Cabinet, for work that needs a GPU or a machine this computer lacks.

## What Remote Computing Does

Remote Computing sends a Julia job to another computer, starts Julia there, waits for the job to end, and copies its results back to a folder of the Pollis Cabinet. A job is a Julia file that installs the packages it uses with `Pkg` and writes its results to the folder the environment variable `POLLIS_RESULTS` names, with `results.toml` among them. The page goes through five steps: Choose a Service, Connect, Choose the Job, Run, and Bring Back the Results. Each step's code runs in the Julia REPL of Pollis, through the module `RemoteComputing`, which `Pollis.remote_computing()` loads.

## The Four Services of Remote Computing

| Service | How the job reaches it | What it costs |
|---|---|---|
| Google Colab | A notebook of Julia written for you to upload and run in Colab's Julia runtime | Free, or Colab's paid plans |
| Kaggle | Kaggle's API: a private notebook pushed and run on a GPU | Free, within Kaggle's weekly quota of GPU hours |
| Other Cloud GPUs | `ssh` and `scp`, on a machine rented and started at a provider such as RunPod, Lambda or Vast.ai | The provider's hourly price, from start to end of the machine |
| Your Own Machine by SSH | `ssh` and `scp`, signed in by a key | Nothing beyond the machine |

## How a Remote Job Runs and Comes Back

By SSH, the job file is copied to `~/pollis-remote/<run>` on the machine and started there with `nohup`, so the job goes on when the connection ends; its output goes to `log.txt` there. On Kaggle, the job is wrapped in a short Python script, since Kaggle's notebooks are Python, which installs Julia with juliaup and runs the job; Kaggle keeps the notebook's output files and its log. For Colab, the notebook is Julia, for Colab's Julia runtime: a cell of the job's settings, the cells of the job, and a last cell that sends the results back. Bring Back the Results waits for the job to end, saying how it goes every minute: by SSH and on Kaggle, it then copies the results and the log into the run's folder; for Colab, it takes the results as soon as they come back. A notification of Pollis says when they are back.

## How Colab's Results Come Back

Colab offers no way for another program to start a notebook or to ask how it goes, so its results come back through a folder both sides reach. By Google Drive, the notebook's last cell writes `results.tar`, then a file `done`, to `Pollis/<run>` in your Google Drive, and Google Drive for desktop brings them to this computer, where Bring Back the Results finds them. For that, Google Drive is mounted in Colab before the job runs: the notebook's first cell, run alone under Python, mounts it, and the job then runs under Julia, as Colab's Julia runtime cannot mount Google Drive itself. By Download, the last cell packs `/content/<run>.tar`, which you download from Colab's Files pane to Downloads, where Bring Back the Results finds it. Without Google Drive mounted, the results come back by download either way.

## Where the Runs Are Kept

Each run has a folder of its own in `remote` of the Pollis Cabinet, named by the time it started and the job: the job file, `run.toml` with the service and what identifies the run there, the results in `results`, and `log.txt`. `open_run()` reads the latest run from its folder, so Bring Back the Results works after the Julia REPL restarts.

## See Also

- Factsheet: the steps, functions and files at a glance.
- Authentication: SSH keys and Kaggle's API key.
- Seshat's GPU Settings: the first job of Remote Computing.
