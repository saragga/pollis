# Translate Julia to C: Factsheet

The steps, inputs, files, options, compiler flags and requirements of Translate Julia to C at a glance.

## Steps of Translate Julia to C

| Step | What it runs in the Julia REPL | Tools |
|---|---|---|
| **The Function** | Writes the example's Julia file unless it is there, opens it in the editor, and calls the function | StaticArrays.jl |
| **Translate** | `transpile`, which writes the folder `out`, then opens the C in the editor | LegibleC.jl |
| **Build** | The C compiler, which makes a library, then the Julia function that calls it | `clang` or `gcc`, Libdl |
| **Compare** | Both functions, their results checked, then the time of each | Chairmarks.jl |
| **Run It without Julia** | A program in C, compiled with the same C and run; optional, and not shown for a function of yours | `clang` or `gcc` |

## Inputs of Translate Julia to C

| Input | Step | Default | Meaning |
|---|---|---|---|
| **Example** | The Function | Kalman Filter | Kalman Filter, Mandelbrot Set, Julia Set, or A Function of Yours |
| **Folder** | The Function | `programs/c` of the open Pollis Cabinet, else `~/.pollis/programs/c` | Where the Julia file, the C and what is built are written |
| **Your File** | The Function | None | The Julia file that defines your function; shown for A Function of Yours |
| **Function** | The Function | `my_function` | Its name; shown for A Function of Yours |
| **Arguments** | The Function | `2.0, SVector(1.0, 2.0, 3.0)` | The arguments of one call, whose types and sizes the C takes; shown for A Function of Yours |
| **Files** | Translate | One per Function | A file for each function, or all in one |
| **Julia Lines** | Translate | Shown in the C | Each line of Julia as a comment above the C made from it, or left out |

## Files of Translate Julia to C

Each example has a folder of its own inside **Folder**: `kalman`, `fractal`, or the name of your function.

| File | Written by | What it holds |
|---|---|---|
| `kalman.jl` or `escape_time.jl` | The Function | The Julia of the example, kept as you leave it |
| `out/<function>.c` and `.h` | Translate | A function and its declaration, with its docstring |
| `out/helper.h` and `helper.c` | Translate | The operations on arrays that the functions need, when there are any |
| `out/<project>.h` | Translate | The one file a program in C includes |
| `out/<project>_common.h` | Translate | The constants the functions read, when there are any |
| `library.dylib`, `.so` or `.dll` | Build | The C as a library, for macOS, Linux or Windows |
| `main.c` and `program` | Run It without Julia | The program in C, and what the compiler makes of it |

## Options of transpile in LegibleC

| Option | Default | What it does |
|---|---|---|
| `project` | `"lib"` | The name of the header a program includes, and the first word of every macro |
| `outpath` | The current folder | Where the folder `out` is written |
| `split` | `true` | A file for each function; `false` puts everything in one `.c` and one `.h` |
| `source` | `true` | Each line of Julia as a comment above its C |
| `precise` | `false` | Numbers printed by the C with every digit |
| `goto` | `false` | Whether the C may use `goto` to leave several loops at once |
| `spelling` | None | Your own spelling in C of a character, as `'ħ' => "hred"` |
| `width` | `100` | The longest line of the C |

## Compiler Flags of Translate Julia to C

| Flag | Why |
|---|---|
| `-std=c11` | The version of C that LegibleC writes |
| `-O2` | Optimised machine code |
| `-fwrapv` | Integers that overflow wrap round, as in Julia |
| `-ffp-contract=off` | A product and a sum are rounded one after the other, not together |
| `-Wall -Wextra` | The compiler's warnings are shown |

## Requirements of Translate Julia to C

| Need | For | Where to get it |
|---|---|---|
| Julia 1.13 or later | LegibleC.jl | The Julia version manager, juliaup |
| LegibleC.jl, StaticArrays.jl, Chairmarks.jl | The steps | Installed by The Function when missing |
| A C compiler | Build and Run It without Julia | macOS: the Command Line Tools, `xcode-select --install`; Linux: `gcc`; Windows: `gcc` from MinGW-w64 |

## See Also

- [Overview](overview.md) · [Julia That LegibleC Translates](what-translates.md) · [From Julia to C](julia-to-c.md) · [Calling the C](calling-c.md) · [The Same Result in C](same-result.md)
