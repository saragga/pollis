# Remote Computing: Seshat's GPU Settings

Seshat's GPU Settings is a job of Remote Computing that measures how fast the model families of Seshat.jl read on a GPU under each of Seshat's settings for that kind of GPU.

## What Seshat's GPU Settings Measures

Seshat.jl computes on a GPU with choices kept per kind of device, `DeviceTuning`, for CUDA, ROCm, oneAPI, Metal and OpenCL, each starting from the same defaults. Seshat's GPU Settings installs Seshat.jl from GitHub and the package of the GPU it finds (`CUDA.jl` with `cuDNN.jl` for NVIDIA, `AMDGPU.jl` for AMD, `Metal.jl` for Apple; `SESHAT_GPU=oneapi` for Intel), then reads Seshat's test pages and lines with twelve families, among them BLLA, Kraken, PyLaia, TrOCR, PaddleOCR-VL, PP-OCRv6, PARSeq, RTMDet and PP-DocLayoutV4. Each family is timed on the CPU, then on the GPU under the defaults and under each other choice of one setting, and each GPU output is compared with the CPU's. On the GPU, a first run under each setting compiles and gives the output; then come rounds of one run under each setting, each round starting from the next setting, since a GPU gets faster as it warms up and the setting always timed first would be the slowest. The median of the rounds is kept.

## The Settings Seshat's GPU Settings Tries

| Setting | Default | Tried |
|---|---|---|
| `vendor_convolution` | `true`: the GPU package's own convolution | `false` |
| `smallest_vendor_map` | 16,384 places of a PP-OCR map | `0` |
| `encoder_attention` | `:per_span` | `:batched` |
| `decoder_attention` | `:batched`, TrOCR's group cache | `:per_line` |
| `decoder_room` | 32 | 128 |
| `decoder_growth` | 2 | 4 |
| `lstm_step` | `:broadcasts` | `:fused` |

## Reading the Table of Seshat's GPU Settings

Each row gives a family, a setting, the median seconds on the CPU and on the GPU, how many times as fast the GPU is, and whether its output was the CPU's. A setting that does not touch a family gives about the defaults' time, within the spread of the runs. Then come the GPU's seconds over all the families that read as the CPU under every setting, for each setting, as a share of the defaults'. A setting 3 % or more faster than the defaults is put in a call of `Seshat.set_device_tuning!` with `save = true`, which keeps it in `LocalPreferences.toml` for that computer's kind of device.

## Settings Faster Alone and Together

Each setting is tried alone, the others at their defaults, so two settings each faster alone may not be faster together. Run the job again on the same computer after setting them, with `SESHAT_ROUNDS` larger when the differences are small, and compare the defaults' row with the new one. `reset_device_tuning!` puts the defaults back.

## See Also

- Overview: how a job runs and comes back.
- Factsheet: the files of a run, `results.toml` among them.
