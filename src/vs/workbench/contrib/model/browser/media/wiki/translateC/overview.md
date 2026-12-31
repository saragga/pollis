# Translate Julia to C: Overview

Translate Julia to C takes a numerical function in Julia to C that a person can read, with LegibleC.jl, the Julia package of [Harter (2026)](#ref-Har2026a). The Julia stays the program: it runs, is tested and is changed as before, and the C is made from it again whenever it changes.

## What Does LegibleC Do?

LegibleC.jl reads a Julia function, with the types and the sizes of its arguments, and writes the C a careful engineer would have written by hand. Arrays have a fixed size and live on the stack. Each operation on vectors and matrices becomes a small function named after what it does and for which sizes, as `mul_4x4_4` or `inv_2x2`. The names, the comments and the docstrings of the Julia are carried across. The result allocates no memory, starts no Julia and links nothing but the C standard library. Its `transpile` function gives the same C for the same Julia every time, with no language model and no network, and refuses, with a message, what it does not understand.

## What Are the Five Steps of Translate Julia to C?

**The Function** puts a Julia function in a file, opens it in the editor and runs it. **Translate** writes the C with LegibleC.jl, lists the files and opens the function's in the editor. **Build** compiles the C to a library with the C compiler of the computer and defines the Julia function that calls it. **Compare** calls both with the same arguments, checks that they give the same result, and times them with Chairmarks.jl. **Run It without Julia**, which is optional, writes a short program in C that calls the function, compiles it with the same C and runs it. Every step sends its code to the Julia REPL, where its results show, and a step first runs the steps before it that have not run as they are now.

## What Are the Examples of Translate Julia to C?

**Kalman Filter** is one step of the filter of [Kalman (1960)](#ref-Kal1960a), which follows the state of a moving object from noisy measurements. It is written with small matrices, as in navigation and control, and shows what LegibleC does with products, a transpose, an inverse and two results. **Mandelbrot Set** and **Julia Set** use the function shared by the pages of Compilation Lab, the number of iterations of z^2 + c before |z| passes 2, for the sets that carry the names of [Mandelbrot (1980)](#ref-Man1980a) and [Julia (1918)](#ref-Jul1918a). It is a loop over numbers, with no arrays. **A Function of Yours** reads a function from a file of your own and translates it for the arguments you give.

## When Should I Translate Julia to C Rather Than Compile It?

Translate Julia to C when the C itself is wanted: for a microcontroller or a flight computer with no operating system for Julia to run on, for a library that others build from source, or where a person must read and approve what ships. Compile Julia to a Shared Library and Compile Julia to an Executable, in the same menu, produce machine code instead. They accept far more of the language, but there is nothing to read, and most of their tools bring part of Julia's runtime along. Translation to C is not a way to make Julia faster, since Julia already compiles to machine code of the same kind.

## How Does LegibleC Differ from Asking a Coding Agent?

LegibleC applies fixed rules, so the same Julia always gives the same C, and what the rules do not cover is refused rather than guessed. A coding agent, as in Translate Julia to Rust, can translate code that no fixed rule covers and can redesign it on the way, but its answer may change from one request to the next and has to be checked each time. For small numerical functions with arrays of known size, rules are enough. For code that allocates, grows arrays or works with text, LegibleC has no C to give.

## References

<a id="ref-Har2026a"></a>Harter, J. T. (2026). *LegibleC.jl: Julia in, C out: the C you would have written by hand, for numerical code*. [github.com/JoelHarter/LegibleC.jl](https://github.com/JoelHarter/LegibleC.jl)

<a id="ref-Jul1918a"></a>Julia, G. (1918). Mémoire sur l'itération des fonctions rationnelles. *Journal de Mathématiques Pures et Appliquées* 1, 47–245. [numdam.org](http://www.numdam.org/item/JMPA_1918_8_1__47_0/)

<a id="ref-Kal1960a"></a>Kalman, R. E. (1960). A new approach to linear filtering and prediction problems. *Journal of Basic Engineering* 82(1), 35–45. [doi:10.1115/1.3662552](https://doi.org/10.1115/1.3662552)

<a id="ref-Man1980a"></a>Mandelbrot, B. B. (1980). Fractal aspects of the iteration of z → λz(1 − z) for complex λ and z. *Annals of the New York Academy of Sciences* 357(1), 249–259. [doi:10.1111/j.1749-6632.1980.tb29690.x](https://doi.org/10.1111/j.1749-6632.1980.tb29690.x)

## See Also

- [Factsheet](factsheet.md) · [Julia That LegibleC Translates](what-translates.md) · [From Julia to C](julia-to-c.md) · [Calling the C](calling-c.md) · [The Same Result in C](same-result.md)
