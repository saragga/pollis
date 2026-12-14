# Compile Julia to MLIR and XLA: Tracing and Control Flow

Reactant.jl compiles a Julia function by tracing it: it runs the function once on arrays that have a shape and an element type but no values, and records the array operations it meets. What tracing keeps and what it drops decides how a function must be written to compile as intended.

## What Does Tracing Record in Reactant.jl?

During `@compile f(args...)`, Reactant.jl replaces each array of the arguments by a traced array and calls the function. Every operation on a traced array, a broadcast, a matrix product, a reduction, a slice or an assignment into a slice, becomes an operation of the program, in StableHLO. Everything else runs once, as ordinary Julia, while the program is being built: plain numbers are computed then and enter the program as constants, and Julia's `if` and `for` run on the values they have at that moment. The program therefore holds the array computation the function performed on that call, with every decision Julia took on plain values already taken. A function written on whole arrays, with no loop over the elements of an array, traces into a short program; a loop over elements in Julia would be unrolled into one operation per element. The action The Compiled Program prints the program a tab traced.

## How Does Reactant.jl Treat Plain Numbers?

`Reactant.to_rarray` converts the arrays of its argument and leaves plain numbers as they are, so a number passed to a compiled function is a constant of the program: the value it had at `@compile` is built into the code. In Fractal Images, `maxiter` is such a constant, as are `steps` and `r` in Heat Equation. Calling the compiled program with another value of a constant does not change its result; the function must be compiled again for the new value. A number that should vary from call to call, as a time in a simulation, is converted with `Reactant.to_rarray(value; track_numbers = true)`, which makes it a traced number, an input of the program like an array. Constants let XLA simplify the program, for instance by fixing the number of iterations of a loop, so a value that rarely changes is often better left a constant.

## How Do @trace Loops and Conditions Work in Reactant.jl?

Without `@trace`, a `for` loop over plain numbers is unrolled during tracing: 500 steps of Heat Equation would become 500 copies of the step in the program, which is slow to compile. `@trace for` makes the loop a loop of the program, a `while` of StableHLO, whose body is compiled once; the variables the loop updates, `counts`, `zr` and `zi` in Fractal Images, `u` in Heat Equation, are carried from one iteration to the next. `@trace if` does the same for a condition on a traced value, which Julia cannot decide during tracing because the value does not exist yet: both branches are compiled and the program chooses at run time. Outside a trace, `@trace` does nothing, so the same function runs on Julia arrays unchanged, which is how each tab runs the one function for Julia and for Reactant.

## When Does Reactant.jl Compile a Function Again?

A compiled program accepts arguments of the shapes and element types it was compiled for. Arrays of another size, another element type or another structure need a new `@compile`, as do new values of the constants. `@jit f(args...)` compiles and runs in one call, convenient for one run; `@compile` keeps the program so that later calls only run it, which is how the tabs time it. Compiling can take seconds, much longer than one run of the program, so compiling pays when the program runs many times on new data of the same shapes, as a training step does at every batch. The action Speed-Ups Across the Tabs gives, for each tab, the number of runs after which the time saved has repaid the time spent compiling.

## How Do Arrays Move Between Julia and the Backend?

`Reactant.to_rarray` copies a Julia array, or every array inside a tuple or a structure, to the device of the backend, as a `ConcreteRArray`. A compiled program takes such arrays and returns new ones on the device; `Array(result)` copies a result back into a Julia array. A backend runs a program while Julia goes on, so a timing must wait for it with `Reactant.synchronize(result)`. A compiled function whose traced loop replaces one of its arguments writes the last value back into that argument's array, so the next call would start from it; Heat Equation therefore starts its loop from `copy(start)`, and every call starts from the same square. Lux.jl moves a network's parameters, its state and the data with `reactant_device()`, as Network Training does. A training step of Lux gives the memory of the old parameters to the new ones, so the arrays passed to a training cannot be used again afterwards: Network Training copies fresh parameters to the device for each training.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Backends and What They Need](backends.md) · [Rounding in Compiled Programs](rounding.md)
