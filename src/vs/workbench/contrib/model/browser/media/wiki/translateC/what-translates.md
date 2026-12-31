# Translate Julia to C: Julia That LegibleC Translates

LegibleC.jl translates numerical Julia in which every size is known when the C is written. This page says what that covers in version 0.1.0, what is refused, and how to translate a function of your own.

## Which Types and Arrays Does LegibleC Translate?

LegibleC translates the integers from 8 to 64 bits, `Float32`, `Float64`, their complex numbers, `Bool`, `Char` and `String`, structs of these, and tuples. Arrays are those of StaticArrays.jl, `SVector`, `SMatrix`, `SArray` and their mutable forms, whose size is part of their type. An ordinary `Array` is accepted when its size is given in the call of `transpile`, as `(f, Float64, 3, 3)` for a matrix of 3 rows and 3 columns. Not translated are `Int128`, `Float16`, `Rational`, `BigInt`, enumerations, and a value that may be `nothing`.

## Which Linear Algebra Does LegibleC Translate?

LegibleC translates sums, products and transposes of vectors and matrices, `dot`, `cross`, `norm`, `det`, `inv`, `A \ b`, `cholesky` and `lu` when followed by a solution, `pinv` and least squares through the normal equations for a matrix of full rank, integer powers of a matrix, and `exp` of a square matrix. Reductions such as `sum`, `maximum` and `argmin`, broadcasting with a dot, and slices with literal ranges also become C. Inverses and solutions up to 3 by 3 are written out; from 4 by 4 they use a factorisation with pivoting. These are for the small, dense matrices of control and simulation, not for large ones, where a library such as BLAS belongs.

## Which Control Flow Does LegibleC Translate?

LegibleC translates `if`, `while`, `for` over ranges and over the elements of a vector, `break`, `continue`, `return` anywhere, and recursion. A function can receive another function, as a method that finds a root receives the function to solve, and small functions written in place, as in `sum(x -> x^2, v)`, become C as well. A function that a translated one calls is translated with it. Printing with `println` and `@printf` becomes `printf`. An `error` in Julia becomes a message and the end of the program in C, which has no exceptions.

## What Does LegibleC Refuse?

LegibleC refuses arrays that grow or whose size is known only at run time, strings built at run time, `try` and `catch`, `view`, assignment with a dot to a slice, a range kept in a variable, `enumerate` and `zip`, and calls for which it has no rule. The refusal comes when the C would be written, so what it cannot translate never becomes C that does something else.

## How Do I Read a Refusal of LegibleC?

A refusal is an `ArgumentError` in the Julia REPL that says what has no C and often what to write instead, then names the function, the file, the line and the line of Julia itself. A message that begins with "this Julia doesn't run" is about the Julia: the call has no method, or can never return, for the types given. A `LegibleC.Fault` is a mistake of LegibleC's own, which its author asks to have reported on GitHub.

## How Do I Translate a Function of My Own?

Choose **A Function of Yours** in **Example**, then give the file, the name of the function and the arguments of one call. The types and the sizes of those arguments become those of the C, so an argument `SVector(1.0, 2.0, 3.0)` gives a C function that takes `const double v[3]`. Write numbers with a decimal point where the C should take a `double`. **Build** and **Compare** call functions whose arguments are numbers, static vectors and static matrices and that return one of these. For any other function **Translate** still writes the C, and Calling the C says how to call it.

## Why Does Translate Turn Off Type Inference for LegibleC?

Since version 1.13.4, Julia takes many minutes to infer the types of LegibleC's own code before the first translation, a fault of Julia reported as issue 65055 of JuliaLang/julia on GitHub. On those versions **Translate** tells Julia to run the code of LegibleC 0.1.0 without inferring its types, and the first translation then takes seconds. The function being translated is not affected: its types are inferred as usual. A later version of LegibleC runs as its author made it.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [From Julia to C](julia-to-c.md) · [Calling the C](calling-c.md) · [The Same Result in C](same-result.md)
