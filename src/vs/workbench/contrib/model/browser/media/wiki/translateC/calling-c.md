# Translate Julia to C: Calling the C

The C that LegibleC.jl writes can be called from Julia, from a program in C, and from any language that calls C.

## How Do I Call the C of LegibleC from Julia?

Compile the `.c` files of the folder `out` to a library, open it with `Libdl.dlopen`, find the function with `Libdl.dlsym`, and call it with `@ccall`, giving the C type of each argument and of the result. **Build** does all of this and defines a Julia function with the arguments and the result of the original, so that both can be called in the same way. A number passes as it is. A static vector passes as a reference, `v::Ref{SVector{3,Float64}}`, which C receives as a pointer to its first element.

## Why Are Matrices Transposed When Julia Calls the C?

Julia stores a matrix column by column, and C row by row, so the memory of a Julia matrix read by C is that of its transpose. The Julia function that calls the C therefore passes `transpose(A)`, whose memory, column by column, is that of `A` row by row, and transposes a matrix that comes back. For a matrix of 2 rows and 4 columns the type of the argument is then that of a matrix of 4 rows and 2 columns, `Ref{SMatrix{4,2,Float64,8}}`. Vectors have one order only and need nothing.

## How Does Julia Receive a Struct or an Array from C?

A C function that returns a struct is called with a Julia struct that has the same numbers in the same order as the type of its result. A field that is an array in C, `double P[4][4]`, is a tuple in Julia, `NTuple{16,Float64}`, which `SMatrix{4,4}` turns into a matrix and `transpose` puts in order. A C function whose result is an array takes that array as its last argument. Julia makes room for it with `Ref{SVector{3,Float64}}()`, passes it, and reads it after the call with `out[]`. That array must be a new one and never one of the inputs.

## How Do I Call the C of LegibleC from a Program in C?

Include the header named after the project, as `#include "kalman_filter.h"`, which includes every other, and compile the `.c` files of the folder `out` together with your own, with `-I` naming that folder. Add `-lm` at the end, for the mathematical functions, which Linux does not link by itself. Matrices are written as C programmers write them, row by row, with nothing to transpose. Nothing has to be started before the first call or freed after the last. **Run It without Julia** writes such a program and runs it.

## Can the C of LegibleC Run on a Microcontroller?

The C allocates no memory and calls only the C standard library, so any C compiler that knows C11 can build it, including those for microcontrollers. Three things deserve a check on the device: whether the processor computes with `double` in hardware or only with `float`, whether the stack has room for the arrays, and whether the Julia prints, since `printf` takes space. The option `real = Float32` of `transpile` only changes how names are written; together with `force = true` it writes every real number as `float`, and the results are then rounded to that precision.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Julia That LegibleC Translates](what-translates.md) · [From Julia to C](julia-to-c.md) · [The Same Result in C](same-result.md)
