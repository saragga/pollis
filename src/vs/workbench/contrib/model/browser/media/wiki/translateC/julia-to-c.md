# Translate Julia to C: From Julia to C

What the parts of a Julia function become in the C that LegibleC.jl writes.

## What Do Julia Names Become in C?

A name of plain letters, digits and underscores stays as it is. A character that C does not allow takes the name you type after a backslash to write it in Julia, so a Greek letter becomes its name in Latin letters, a subscript becomes a plain digit, and a dot, a hat or a prime over a letter is added at the end, as in `xdot`, `xhat` and `xprime`. The `!` at the end of a function's name is dropped, and a name that C already uses, such as `long` or `printf`, gets an underscore. Names from another module carry the module's name in front. The option `spelling` of `transpile` sets a spelling of your own for a character.

## What Do Vectors and Matrices Become in C?

A static vector becomes a C array, `double v[3]`, and a static matrix an array of arrays, `double A[2][3]`. Julia counts from 1 and C from 0, so `A[i, j]` in Julia is `A[i - 1][j - 1]` in C. Julia stores a matrix column by column and C row by row. Within the C this makes no difference, but it matters when the memory of a matrix passes from one to the other. Arguments that the function only reads are marked `const`. When the Julia gives a new value to an argument, the C works on a copy, so the caller's array is not changed.

## What Are the Helpers of LegibleC?

A helper is a small C function for one operation at one size, which LegibleC writes in `helper.h` when the translated function needs it. Its name says the operation and the sizes: `mul_2x4_4` multiplies a matrix of 2 rows and 4 columns by a vector of 4, `inv_2x2` inverts a matrix, and a `T` before a size marks a transposed matrix, as in `mul_4x4_T2x4`. Above each are two comment lines, what it does in words and as a formula. A line of Julia with several operations becomes several calls, with the results in between in `temp1`, `temp2` and so on, and a comment after each call says what it computes.

## What Do Structs and Several Results Become in C?

A `struct` in Julia becomes a C struct with the same fields, passed and returned by value. A `mutable struct` is passed as a pointer. A function in C returns one value, so a Julia function that returns several gets a struct named after it: `return x, P` in `kalman` gives a `kalman_t` with the fields `x` and `P`. A function that returns one array returns nothing in C and fills an array given as its last argument.

## What Do Constants and Comments Become in C?

A constant that the function reads becomes a `static const` with the same name, with its line of Julia above it as a comment. Constants that no translated function reads are left out. The number pi becomes a macro defined with 35 digits. A docstring becomes the comment above the function's declaration, in the form that the documentation tool Doxygen reads, with the shape of each argument. Comments inside the function stay above the lines they describe. LegibleC reads them from the file that defines the function, so a function typed in the Julia REPL gives C without them.

## Should I Edit the C That LegibleC Writes?

Make changes in the Julia and run **Translate** again, because the folder `out` is written anew each time and changes made in it are lost. With the Julia as the only program that is edited, the two never drift apart. When the C is kept in a repository, comparing it with the last version shows what a change in the Julia, or a new version of LegibleC, did to it.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Julia That LegibleC Translates](what-translates.md) · [Calling the C](calling-c.md) · [The Same Result in C](same-result.md)
