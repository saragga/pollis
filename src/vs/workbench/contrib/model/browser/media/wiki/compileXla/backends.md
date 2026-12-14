# Compile Julia to MLIR and XLA: Backends and What They Need

The **Backend** of Compile Julia to MLIR and XLA sets where Reactant.jl runs the compiled program. The code of every tab is the same on every backend; what changes is the hardware, the system and the drivers the backend needs, as Reactant's documentation sets them out.

## Which Systems Does the CPU Backend of Reactant.jl Run On?

The **CPU** backend, `Reactant.set_default_backend("cpu")`, runs the compiled program on the computer's own processor. Reactant.jl supports Linux and macOS, on x86-64 and on aarch64 processors, and on these systems the CPU backend is always available: installing Reactant installs the library it needs, Reactant_jll, built for the system. `Reactant_jll.is_available()` returns `true` when the library works on the computer. The CPU backend needs no other hardware, which makes it the backend to write and check code on before running it on an accelerator, as the tabs of Compile Julia to MLIR and XLA can be run on a laptop and then, unchanged, on a GPU or a TPU machine.

## What Does a GPU Backend of Reactant.jl Need?

**Any GPU**, `Reactant.set_default_backend("gpu")`, takes the GPU Reactant.jl finds, NVIDIA or AMD, so the same code runs on either. **CUDA GPU**, `"cuda"`, asks for an NVIDIA GPU, on Linux with CUDA Driver 12.1 or later on x86-64 and 12.3 or later on aarch64. Reactant_jll looks for the CUDA Driver library, `libcuda`, when it is installed: `Reactant_jll.host_platform` then shows `gpu=cuda` and the CUDA version chosen. On a server whose compute nodes have no internet, the preference `gpu = "cuda"` of Reactant_jll, in the project's `Project.toml`, lets the package be installed and precompiled on a login node. A computer that has `libcuda` but no GPU can turn GPU support off with `gpu = "none"` in `LocalPreferences.toml`. **AMD GPU**, `"rocm"`, asks for an AMD GPU; Reactant_jll chooses its ROCm library when the amdgpu kernel module is present.

## What Does the Cloud TPU Backend of Reactant.jl Need?

**Cloud TPU**, `Reactant.set_default_backend("tpu")`, runs the compiled program on a Tensor Processing Unit of Google Cloud, an accelerator designed around a large unit for matrix multiplication, whose first generation [Jouppi et al. (2017)](#ref-JYPPA...2017a) describe. Reactant.jl finds a TPU by itself when Julia runs on a TPU machine and loads what it needs; `Reactant.Accelerators.TPU.has_tpu()` returns `true` when it has found one. On Google Cloud machines, the environment variable `LD_PRELOAD` can force a memory allocator that does not work with Julia, which shows as errors such as `double free or corruption`; starting Julia with `LD_PRELOAD=''`, or unsetting the variable, avoids them. TPUs work fastest in Float32 and lower precisions, which is why every tab of Compile Julia to MLIR and XLA uses Float32.

## What Is the Tenstorrent Backend of Reactant.jl?

**Tenstorrent**, `Reactant.set_default_backend("tt")`, runs the compiled program on an accelerator of Tenstorrent. Reactant's documentation lists it among its backends as experimental, so a program that compiles for the CPU or a GPU may use operations this backend does not support yet. The code of the tabs does not change for it: the same StableHLO program is handed to the compiler of the backend. When a tab fails on Tenstorrent, the same tab on the CPU backend shows whether the fault lies with the function or with the backend.

## How Do I Know Which Backend Reactant.jl Is Using?

The first lines of every tab print the platform of the backend, `Reactant.XLA.platform_name(Reactant.XLA.default_backend())`, and the number of its devices. A backend the computer does not have stops `set_default_backend` with an `ArgumentError` that lists the backends valid in the session, among them `"julia-cpu"`, a backend written in Julia for debugging, which runs each operation one at a time. The action Backend and Devices lists each device, with its platform, number and kind, and the platform Reactant's library was installed for. The action Every Backend of This Computer compiles the tab's function for each backend the computer has and times it on each.

## References

<a id="ref-JYPPA...2017a"></a>Jouppi, N. P., Young, C., Patil, N., Patterson, D., Agrawal, G., Bajwa, R., Bates, S., Bhatia, S., Boden, N., Borchers, A., Boyle, R., Cantin, P.-l., Chao, C., Clark, C., Coriell, J., Daley, M., Dau, M., Dean, J., Gelb, B., Ghaemmaghami, T. V., Gottipati, R., Gulland, W., Hagmann, R., Ho, C. R., Hogberg, D., Hu, J., Hundt, R., Hurt, D., Ibarz, J., Jaffey, A., Jaworski, A., Kaplan, A., Khaitan, H., Killebrew, D., Koch, A., Kumar, N., Lacy, S., Laudon, J., Law, J., Le, D., Leary, C., Liu, Z., Lucke, K., Lundin, A., MacKean, G., Maggiore, A., Mahony, M., Miller, K., Nagarajan, R., Narayanaswami, R., Ni, R., Nix, K., Norrie, T., Omernick, M., Penukonda, N., Phelps, A., Ross, J., Ross, M., Salek, A., Samadiani, E., Severn, C., Sizikov, G., Snelham, M., Souter, J., Steinberg, D., Swing, A., Tan, M., Thorson, G., Tian, B., Toma, H., Tuttle, E., Vasudevan, V., Walter, R., Wang, W., Wilcox, E. and Yoon, D. H. (2017). In-Datacenter Performance Analysis of a Tensor Processing Unit. *Proceedings of the 44th Annual International Symposium on Computer Architecture*, 1–12. [doi:10.1145/3079856.3080246](https://doi.org/10.1145/3079856.3080246)

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Tracing and Control Flow](tracing.md) · [Rounding in Compiled Programs](rounding.md)
