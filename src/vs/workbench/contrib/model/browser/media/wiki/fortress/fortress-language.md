# The Fortress Language

How programs are written in Fortress, following the specification of the language, version 1.0 ([Allen et al. (2008)](#references)).

## Components and APIs in Fortress

A Fortress source file ending in `.fss` holds one component, whose name matches the name of the file. A component that exports the API `Executable` is a program, and defines the function `run`, where the program starts. A component uses the code of others by importing an API, never another component directly: an API lists names and types, and is kept in a file ending in `.fsi`.

```
component hello
export Executable
run() = println("Hello, World!")
end
```

## Multiplication and Function Calls by Juxtaposition in Fortress

In Fortress, as in mathematics, two numbers written side by side are multiplied: `2 x` is two times x. A function written beside its argument is called: `sin x`. Two strings side by side are joined. Juxtaposition is an operator like `+`, and what it does depends on the types of what stands on each side.

## Variables and Assignment in Fortress

The sign `=` names a value that does not change. A variable that can change is declared with its type and `:=`, or with `var`, and takes a new value with `:=`. The forms `+=` and `-=` add to and subtract from a variable. Blocks begin with `do` and end with `end`, and the value of a block is that of its last expression.

## Parallel Loops in Fortress

A `for` loop of Fortress runs its iterations in parallel by default, so `for i <- 1:10 do println i end` can print the numbers in any order. The elements of a tuple, the arguments of a function call, comprehensions and sums can also be evaluated in parallel. Writing `seq` around the range, as in `for i <- seq(1:10)`, makes a loop run in order.

## Atomic Expressions in Fortress

When parallel iterations change the same variable, `atomic` protects the change: other threads see an atomic expression either finished or not yet begun, never half done. A count kept in a parallel loop is therefore written `atomic do count += 1 end`.

## Number Types in Fortress

| Type | What it holds |
|---|---|
| `ZZ32`, `ZZ64` | Integers of 32 and 64 bits |
| `RR64` | Floating-point numbers of 64 bits |
| `RR64[n]` | A vector of n floating-point numbers |
| `RR64[n,n]` | A matrix of n rows and n columns |

Functions and types can take numbers as well as types as parameters, between the brackets `[\` and `\]`: `[\nat n\]` declares n, a natural number, such as the size of a matrix.

## Ranges, Sums and Comprehensions in Fortress

The range `1:10` runs from 1 to 10, and `0#10` is the ten integers that start at 0. A sum is written `SUM[i <- 1:n] i` and a product `PROD[i <- 1:n] i`. A set is built by a rule, as in `{x/2 | x <- t}`, and a list is written between `<|` and `|>`.

## Mathematical Symbols Typed on a Keyboard in Fortress

Fortress programs are typed in plain characters, and a separate tool, Fortify, prints them as mathematics.

| Typed | Printed as |
|---|---|
| `lambda` | λ |
| `RR64` | ℝ64 |
| `DOT` | · |
| `SUM`, `PROD` | ∑, ∏ |
| `<=` or `LE` | ≤ |
| `IN` | ∈ |
| `SQRT` | √ |
| `x^2` | x² |
| `a[i]` | a with the subscript i |

## Traits and Objects in Fortress

A trait declares a set of methods, some with their code, and may extend other traits. An object has fields and methods, and extends one or more traits, whose missing methods it must define. Several functions may share a name, and the one called is chosen by the types of all the arguments as the program runs, which is called multiple dispatch.

## The Conjugate Gradient Method in Fortress

The conjugate gradient method solves a linear system whose matrix is symmetric and positive definite, by steps that each multiply the matrix by a vector. In exact arithmetic it ends in at most as many steps as the system has unknowns ([Hestenes and Stiefel (1952)](#references)). A preconditioner is an approximation of the inverse of the matrix, used to lower the number of steps; the Jacobi preconditioner uses only the diagonal.

## References

- Allen, Chase, Hallett, Luchangco, Maessen, Ryu, Steele and Tobin-Hochstadt (2008), [The Fortress Language Specification, Version 1.0](https://github.com/pluckyporcupine/fortress/blob/eab48aa6d08f4349985db5935f37eb73f4b8f94c/Specification-1.0-frozen/fortress.1.0.pdf), Sun Microsystems.
- Hestenes and Stiefel (1952), Methods of conjugate gradients for solving linear systems, *Journal of Research of the National Bureau of Standards*, 49(6), 409. [doi:10.6028/jres.049.044](https://doi.org/10.6028/jres.049.044)

## See Also

- Overview
- Factsheet
