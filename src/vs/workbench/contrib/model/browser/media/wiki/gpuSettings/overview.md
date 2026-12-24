# Tune GPU Settings: Overview

Tune GPU Settings, in Explore > Automatic Text Transcription, finds which settings make Seshat.jl read fastest on a GPU, by timing its model families on that GPU under each setting.

## What Tune GPU Settings Does

Seshat.jl can compute the same reading on a GPU in several ways, and which is fastest depends on the GPU. Tune GPU Settings times each way on the GPU you choose, checks that the reading stays the same as on the CPU, and suggests the settings worth changing. The page has five steps: Choose a Service, Connect, Choose the Families, Run, and Bring Back the Results. The code of each step runs in the Julia REPL of Pollis, while the timings themselves run on another computer, reached as in Explore > Remote Computing. No document of yours is sent: the timings read the test pages and lines of Seshat.jl.

## Choosing the GPU to Tune Seshat.jl For

Settings found on one GPU hold for GPUs like it, so tune on the GPU that will transcribe your documents. Your Own Machine by SSH suits a workstation or a server with a GPU of NVIDIA, AMD or Apple. Google Colab and Kaggle give an NVIDIA GPU at no cost, which suits a first look, or documents transcribed there. Other Cloud GPUs suit a larger NVIDIA or AMD GPU rented by the hour, on which a long transcription will run.

## How Long Tune GPU Settings Takes

The first part of a run installs Julia packages and compiles them, and each setting compiles again the first time a family runs under it, so most of a run passes before the timings kept. Families sets how much is timed: All Twelve Families, or one alone, for a quick try or when only one model matters to you. Rounds sets how many times each setting is timed: more rounds give steadier medians, and a longer run.

## Keeping the Settings Tune GPU Settings Finds

Under the table, Bring Back the Results prints a call of `Seshat.set_device_tuning!` with the settings that came out faster, or says that none did. Run that call in Julia on the computer with the GPU, in the environment where Seshat.jl is installed: with `save = true`, later sessions there use the settings too. On Google Colab and Kaggle, where each session starts afresh, put the call at the start of the notebook that transcribes. `Seshat.reset_device_tuning!(device; save = true)`, with `:cuda`, `:rocm` or `:metal` for the device, forgets what was saved.

## See Also

- Factsheet: the steps, families and files at a glance.
- Seshat's GPU Settings: each setting tried, and how to read the table.
- Authentication: SSH keys and Kaggle's API key.
