# Compile Julia to MLIR and XLA: Overview

Compile Julia to MLIR and XLA compiles ordinary Julia functions with [Reactant.jl](#ref-EADC2026a), which traces a function into MLIR, the compiler infrastructure of [Lattner et al. (2021)](#ref-LABCD...2021a), optimises it, and hands it to [XLA](#ref-OXLAC2026a), which compiles it for a CPU, a GPU, a Cloud TPU or a Tenstorrent accelerator. Four tabs, Fractal Images, Network Training, Heat Equation and Attention Block, each time one function in plain Julia and compiled by Reactant on the **Backend** chosen, and check that the two agree.

## What Does Compile Julia to MLIR and XLA Do?

Compile Julia to MLIR and XLA takes a Julia function written on whole arrays and runs it twice. First Julia runs it on Julia arrays, as any Julia code runs. Then Reactant.jl copies the arrays to the **Backend**, traces the function into a program of MLIR, optimises that program, and has XLA compile it into machine code for the backend; the compiled program then runs on the copied arrays. The function itself is not changed: the same source serves Julia and Reactant, with only the `@trace` macro added before the loops that must stay loops. Each tab prints how long Julia took, how long the compiled program took, how much faster it is, and how long compiling took, then checks the compiled program's result against Julia's. The page is about where such compiling pays: the four tabs come from four domains, so that each shows a different kind of work, an iteration, a gradient, a stencil and a chain of matrix products.

## How Does Reactant.jl Compile a Julia Function?

Reactant.jl runs the function once on traced arrays, which carry a shape and an element type but no values. Every array operation met on the way, a broadcast, a matrix product, a sum, a slice, is recorded as an operation of StableHLO, a set of operations of MLIR for array programs. Julia's own control flow is not recorded: an `if` on a plain value takes the branch it takes during tracing, and a `for` loop over plain numbers is unrolled, unless `@trace` makes it a loop of the program. Reactant then optimises the program with MLIR passes, which fuse operations and remove what is not needed, and XLA compiles the result for the backend. `@compile f(args...)` returns the compiled program, which runs on arrays of the same shapes and types. Automatic differentiation with [Enzyme (Moses and Churavy, 2020)](#ref-MC2020a) works inside the trace, so a gradient is compiled with the function. Tracing and Control Flow gives the rules in full.

## What Does Each Tab of Compile Julia to MLIR and XLA Compute?

**Fractal Images** computes the Mandelbrot set of [Mandelbrot (1980)](#ref-Man1980a): every pixel takes each iteration of z → z^2 + c at once, and a pixel that has escaped keeps its value, so the whole picture moves forward one iteration at a time inside one traced loop. **Network Training** trains a network of [Lux.jl (Pal, 2023)](#ref-Pal2023a) with two hidden layers on simulated data, each step taking its gradient with Enzyme.jl and updating the parameters with Adam; on Reactant's arrays Lux compiles the whole step. **Heat Equation** spreads heat over a square whose opposite edges are joined, by explicit finite differences in the manner of [Richardson (1911)](#ref-Ric1911a): each of 500 steps adds a multiple of the difference between a point's four neighbours and the point. **Attention Block** computes one head of the attention of [Vaswani et al. (2017)](#ref-VSPUJ...2017a): queries, keys and values, the scores of every token against every other, a softmax and a weighted sum.

## How Does Compile Julia to MLIR and XLA Time and Check a Tab?

Julia's time is the fastest of several runs measured by Chairmarks.jl, after a first run that compiles Julia's own code. Reactant's time comes from the same measurement of the compiled program, with `Reactant.synchronize` waiting until the backend has finished, since a backend runs a program while Julia goes on. The time spent compiling is measured once, around `@compile`, and the action Speed-Ups Across the Tabs divides it by the time saved per run, which gives the number of runs that repay it. For Network Training the times are those of a whole training of 200 epochs, and compiling is the time of the first step. The check compares each result with Julia's: the counts of Fractal Images pixel by pixel, the temperatures of Heat Equation by their largest difference, the outputs of Attention Block relative to the largest output, and the losses of Network Training epoch by epoch. Rounding in Compiled Programs explains why compiled results can differ from Julia's in the last digits.

## Which Backend Should Compile Julia to MLIR and XLA Use?

The **Backend** input sets `Reactant.set_default_backend` at the start of each tab, and the rest of the code stays the same on every backend. **CPU** runs everywhere Reactant installs, on Linux and macOS, and needs nothing more. **Any GPU** takes the first GPU Reactant finds, so the same code runs on an NVIDIA or an AMD card. **CUDA GPU** asks for an NVIDIA GPU and **AMD GPU** for one of AMD, both on Linux. **Cloud TPU** runs on a Tensor Processing Unit of Google Cloud, an accelerator built for the matrix products of neural networks, as [Jouppi et al. (2017)](#ref-JYPPA...2017a) describe its first generation. **Tenstorrent** runs on a Tenstorrent accelerator, which Reactant's documentation lists as experimental. A backend the computer does not have stops the first line with an error that names the backends it has. Backends and What They Need gives each one's requirements.

## What Do the Actions of Compile Julia to MLIR and XLA Add?

**Picture of the Set**, **Loss by Epoch**, **Temperature Before and After** and **Attention Weights** draw each tab's result. **The Compiled Program** prints the StableHLO program Reactant hands to XLA, with the number of operations as traced and after Reactant's optimisation. **Fused Multiply-Add** writes Fractal Images again with `fma` and shows where Reactant's counts then agree with Julia's. **Backend and Devices** lists the devices of the backend and the platform Reactant's library was installed for. **Speed-Ups Across the Tabs** sets every tab run in the session side by side. **Against a Loop per Pixel** times the Mandelbrot set as the other pages of Compilation Lab write it, one pixel at a time on Julia's threads. **Every Backend of This Computer** compiles and times the function on each backend the computer has. **Share of Pixels Inside**, **Fit Against the Noise**, **Heat Kept and Spread** and **How Spread the Attention Is** interpret the results.

## References

<a id="ref-EADC2026a"></a>EnzymeAD Contributors (2026). Reactant.jl: Optimize Julia Functions With MLIR and XLA for High-Performance Execution on CPU, GPU, TPU and more. [github.com/EnzymeAD/Reactant.jl](https://github.com/EnzymeAD/Reactant.jl)

<a id="ref-OXLAC2026a"></a>OpenXLA Contributors (2026). XLA: A machine learning compiler for GPUs, CPUs, and ML accelerators. [github.com/openxla/xla](https://github.com/openxla/xla)

<a id="ref-Pal2023a"></a>Pal, A. (2023). Lux: Explicit Parameterisation for Deep Learning in Julia. [github.com/LuxDL/Lux.jl](https://github.com/LuxDL/Lux.jl)

<a id="ref-LABCD...2021a"></a>Lattner, C., Amini, M., Bondhugula, U., Cohen, A., Davis, A., Pienaar, J., Riddle, R., Shpeisman, T., Vasilache, N. and Zinenko, O. (2021). MLIR: Scaling Compiler Infrastructure for Domain Specific Computation. *2021 IEEE/ACM International Symposium on Code Generation and Optimization (CGO)*, 2–14. [doi:10.1109/CGO51591.2021.9370308](https://doi.org/10.1109/CGO51591.2021.9370308)

<a id="ref-MC2020a"></a>Moses, W. S. and Churavy, V. (2020). Instead of rewriting foreign code for machine learning, automatically synthesize fast gradients. [arXiv:2010.01709](https://arxiv.org/abs/2010.01709)

<a id="ref-JYPPA...2017a"></a>Jouppi, N. P., Young, C., Patil, N., Patterson, D., Agrawal, G., Bajwa, R., Bates, S., Bhatia, S., Boden, N., Borchers, A., Boyle, R., Cantin, P.-l., Chao, C., Clark, C., Coriell, J., Daley, M., Dau, M., Dean, J., Gelb, B., Ghaemmaghami, T. V., Gottipati, R., Gulland, W., Hagmann, R., Ho, C. R., Hogberg, D., Hu, J., Hundt, R., Hurt, D., Ibarz, J., Jaffey, A., Jaworski, A., Kaplan, A., Khaitan, H., Killebrew, D., Koch, A., Kumar, N., Lacy, S., Laudon, J., Law, J., Le, D., Leary, C., Liu, Z., Lucke, K., Lundin, A., MacKean, G., Maggiore, A., Mahony, M., Miller, K., Nagarajan, R., Narayanaswami, R., Ni, R., Nix, K., Norrie, T., Omernick, M., Penukonda, N., Phelps, A., Ross, J., Ross, M., Salek, A., Samadiani, E., Severn, C., Sizikov, G., Snelham, M., Souter, J., Steinberg, D., Swing, A., Tan, M., Thorson, G., Tian, B., Toma, H., Tuttle, E., Vasudevan, V., Walter, R., Wang, W., Wilcox, E. and Yoon, D. H. (2017). In-Datacenter Performance Analysis of a Tensor Processing Unit. *Proceedings of the 44th Annual International Symposium on Computer Architecture*, 1–12. [doi:10.1145/3079856.3080246](https://doi.org/10.1145/3079856.3080246)

<a id="ref-VSPUJ...2017a"></a>Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, L. and Polosukhin, I. (2017). Attention is all you need. *NeurIPS*. [arXiv:1706.03762](https://arxiv.org/abs/1706.03762)

<a id="ref-Man1980a"></a>Mandelbrot, B. B. (1980). Fractal aspects of the iteration of z → λz(1 − z) for complex λ and z. *Annals of the New York Academy of Sciences* 357(1), 249–259. [doi:10.1111/j.1749-6632.1980.tb29690.x](https://doi.org/10.1111/j.1749-6632.1980.tb29690.x)

<a id="ref-Ric1911a"></a>Richardson, L. F. (1911). The approximate arithmetical solution by finite differences of physical problems involving differential equations, with an application to the stresses in a masonry dam. *Philosophical Transactions of the Royal Society of London, Series A* 210, 307–357. [doi:10.1098/rsta.1911.0009](https://doi.org/10.1098/rsta.1911.0009)

## See Also

- [Factsheet](factsheet.md) · [Tracing and Control Flow](tracing.md) · [Backends and What They Need](backends.md) · [Rounding in Compiled Programs](rounding.md)
