# Compile Julia to WebAssembly: WasmCodegen.jl

How [WasmCodegen.jl](#ref-JWASMC2026a) compiles a Julia function to WebAssembly, what Julia code it can compile, how the code of Compile installs and runs it, and why the page calls its module once for each pixel.

## How Does WasmCodegen.jl Compile a Julia Function?

`WasmCodegen.compile(escape_time, (Float64, Float64, Float64, Float64, Int32))` takes a function and the types of its arguments, as a tuple, and returns the module, whose bytes `compiled.bytes` holds and the code writes to `fractal.wasm`. WasmCodegen.jl works as `juliac --trim` does: from the method of that function for those types, it collects every method the code can reach, with Julia's own type inference, and compiles them all. IRStructurizer.jl turns the blocks and jumps of each function into the loops and branches that WebAssembly requires, WasmBuilder.jl builds and validates the module, and `wasm-opt -O3` of Binaryen, from the Julia package Binaryen_jll, optimises it. No Julia runtime is linked into the module. The function is exported under its Julia name, so the module of the page exports `escape_time`, with four `f64` and an `i32` as parameters and an `i32` as result, the types Julia inferred.

## What Julia Code Can WasmCodegen.jl Compile?

WasmCodegen.jl is experimental, and compiles what `juliac --trim=safe` accepts: code with no dynamic dispatch. Its output is WebAssembly with garbage collection (WasmGC): every Julia object that is not a plain number becomes an object of the engine's garbage-collected heap, with a tag of its type, and arrays become arrays of that heap. Its documentation lists programs that run, among them solvers of differential equations of OrdinaryDiffEq.jl, LinearAlgebra with BLAS and LAPACK written in Julia, dictionaries, exceptions, random numbers and printing. Constants and global variables the code refers to are written into the module, so data built in Julia before compiling, such as a table, is ready when the module starts. Code it cannot compile makes `compile` throw `UnsupportedConstructs`, which names the statements and the methods they are in. Julia 1.13 is its main target, and Julia 1.12 also works.

## How Does Compile Install and Run WasmCodegen.jl?

WasmCodegen.jl is not in Julia's General registry, so the code of Compile installs it from its GitHub repository, with `Pkg.add(url = "https://github.com/JuliaWASM/WasmCodegen.jl")`, the first time, in a project of its own in the folder `wasmcodegen`. The package reads the internals of the compiler of the Julia it runs in, which change from one version of Julia to the next, and needs Julia 1.12 or later: the code checks the version of the session first. It then runs `compile.jl` in a Julia process of its own, with that project, so that the session's environment stays as it is, and keeps the messages in `compile.log`. The first compile takes longest, while Julia compiles WasmCodegen.jl itself. The code writes `built_from.txt`, the script and the version of Julia the module was made with, and compiles again only when one of them has changed.

## What Does a Module of WasmCodegen.jl Need from the Page?

A module of WasmCodegen.jl imports from its host only what its code needs: functions for printing, a seed of random numbers or a clock, which `js/julia.mjs` of the package provides in JavaScript, or WASI, the interface of WebAssembly runtimes outside a browser. A function that works on numbers alone and prints nothing, as `escape_time`, imports nothing, and the page instantiates its module with an empty set of imports, as it does those of Rust and C. Running a module needs an engine with WebAssembly GC and typed function references, and with exception handling for a program that catches exceptions. The package's tests run in Node.js, and its documentation gives the browser versions that added WebAssembly GC: Chrome 119, Firefox 120 and Safari 18.2.

## Why Does the Page Call the Module of WasmCodegen.jl Once for Each Pixel?

A loop over the pixels of a picture needs a place for its counts that both the page and the module can reach: a pointer into the module's linear memory, as the Rust and C modules give. WasmCodegen.jl keeps a Julia array as an array of the garbage-collected heap, whose elements JavaScript cannot read as numbers. Its module therefore exports `escape_time` alone, and the page runs the loop over the pixels in JavaScript, calling `escape_time` once for each pixel and writing each count into a JavaScript array. Every count is still computed by the compiled Julia function.

## References

<a id="ref-JWASMC2026a"></a>JuliaWASM Contributors (2026). WasmCodegen.jl: A Julia to WebAssembly GC compiler that works like juliac --trim. [github.com/JuliaWASM/WasmCodegen.jl](https://github.com/JuliaWASM/WasmCodegen.jl)

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [What Is WebAssembly](webassembly.md) · [Compiling Rust to WebAssembly](rust-to-webassembly.md) · [Compiling C to WebAssembly](c-to-webassembly.md) · [Running WebAssembly in the Page](live-view.md)
