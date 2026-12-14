# Compile Julia to MLIR and XLA: Factsheet

The tabs, backends, sizes, names and actions of Compile Julia to MLIR and XLA at a glance.

## Tabs of Compile Julia to MLIR and XLA

| Tab | Function compiled | Size of the example | Loop kept by `@trace` | Check against Julia |
|---|---|---|---|---|
| **Fractal Images** | `escape_counts(cr, ci, maxiter)` | 1200 by 800 pixels, 256 iterations | The iterations | Pixels whose count differs |
| **Network Training** | Lux's training step, through `Training.single_train_step!` | 16 features, 4096 samples, two hidden layers of 256, 200 epochs | None: Lux compiles one step | Largest relative difference of the losses |
| **Heat Equation** | `heat_steps(u, steps, r)` | 1024 by 1024 points, 500 steps, r = 0.2 | The steps | Largest difference of temperature |
| **Attention Block** | `attention(x, wq, wk, wv, wo)` | 2048 tokens of 256 features | None | Largest difference, relative to the largest output |

All four work in Float32. Each example comes from a fixed seed or a fixed grid; the comments say where your own data goes.

## Backends of Compile Julia to MLIR and XLA

| **Backend** | Call | Hardware | Systems |
|---|---|---|---|
| **CPU** | `Reactant.set_default_backend("cpu")` | The processor | Linux and macOS, x86-64 and aarch64 |
| **Any GPU** | `Reactant.set_default_backend("gpu")` | The first GPU Reactant finds | Linux |
| **CUDA GPU** | `Reactant.set_default_backend("cuda")` | An NVIDIA GPU, CUDA Driver 12.1 or later on x86-64, 12.3 or later on aarch64 | Linux |
| **AMD GPU** | `Reactant.set_default_backend("rocm")` | An AMD GPU with ROCm | Linux |
| **Cloud TPU** | `Reactant.set_default_backend("tpu")` | A Tensor Processing Unit of Google Cloud | Linux, on a TPU machine |
| **Tenstorrent** | `Reactant.set_default_backend("tt")` | A Tenstorrent accelerator (experimental) | Linux |

## Packages of Compile Julia to MLIR and XLA

| Package | Used by | For |
|---|---|---|
| Reactant.jl | Every tab | Tracing, optimising, compiling and running on the backend |
| Chairmarks.jl | Fractal Images, Heat Equation, Attention Block | Timing, with `@b` |
| Lux.jl, Optimisers.jl | Network Training | The network, its training state and Adam |
| Enzyme.jl | Network Training | The gradient, through `AutoEnzyme()` |
| Plots.jl | The Visualise actions | The pictures |

## Names Set by the Code of Compile Julia to MLIR and XLA

| Name | What it is |
|---|---|
| `backend_name` | The platform the compiled program runs on, as XLA names it |
| `traced_function` | The function Reactant compiles (not in Network Training) |
| `julia_inputs`, `reactant_inputs` | The inputs, as Julia arrays and as arrays on the backend |
| `compiled` | The compiled program (not in Network Training) |
| `julia_result`, `reactant_result` | The results of Julia and of the compiled program (not in Network Training) |
| `julia_losses`, `reactant_losses` | The loss of each epoch, Network Training only |
| `julia_seconds`, `reactant_seconds`, `compile_seconds` | The times of Julia, of the compiled program, and of compiling |
| `runs` | Each tab run in the session, with its backend and times |

## Actions of Compile Julia to MLIR and XLA

| Group | Action | Tabs | Output |
|---|---|---|---|
| Visualise | **Picture of the Set** | Fractal Images | Reactant's counts as a picture, on a log scale |
| Visualise | **Loss by Epoch** | Network Training | The losses of Julia and Reactant, epoch by epoch |
| Visualise | **Temperature Before and After** | Heat Equation | The square at the start and after the steps |
| Visualise | **Attention Weights** | Attention Block | The weights among the first 64 tokens |
| Diagnose | **The Compiled Program** | Fractal Images, Heat Equation, Attention Block | The StableHLO program and its operations, as traced and optimised |
| Diagnose | **Fused Multiply-Add** | Fractal Images | The pixels where Reactant differs from Julia, with and without `fma` |
| Diagnose | **Backend and Devices** | All | The backend, its devices, and the platform of Reactant's library |
| Compare | **Speed-Ups Across the Tabs** | All | Each tab run: times, speed-up, compiling, and the runs that repay it |
| Compare | **Against a Loop per Pixel** | Fractal Images | A loop per pixel on Julia's threads, beside the function on arrays |
| Compare | **Every Backend of This Computer** | Fractal Images, Heat Equation, Attention Block | The function compiled and timed on each backend the computer has |
| Interpret | **Share of Pixels Inside** | Fractal Images | The share of pixels inside the set, and their area |
| Interpret | **Fit Against the Noise** | Network Training | The last loss beside the variance of the noise |
| Interpret | **Heat Kept and Spread** | Heat Equation | Total heat, hottest point and spread, at the start and the end |
| Interpret | **How Spread the Attention Is** | Attention Block | The number of tokens each token attends to evenly |

## See Also

- [Overview](overview.md) · [Tracing and Control Flow](tracing.md) · [Backends and What They Need](backends.md) · [Rounding in Compiled Programs](rounding.md)
