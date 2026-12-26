# Fortran: Factsheet

The steps, programs, stages, files and options of the Fortran panel at a glance.

## Steps of the Fortran Panel

| Step | What it does | Done |
|---|---|---|
| **Install LFortran** | Downloads LFortran and the library of OpenMP from conda-forge with `MicroMamba.jl`; Windows also needs Microsoft's linker, from the Build Tools for Visual Studio | Once |
| **Choose a Program** | Copies a program to your folder, unless it is there already, and opens it in the editor | For each program |
| **Run** | Compiles the program and runs it, on the threads chosen, in the Julia REPL | As needed |
| **See What the Compiler Makes** | Opens a stage of the compilation, or a translation, in the editor | Optional |
| **Type Fortran** | Starts LFortran's prompt in the Julia REPL; Ctrl+D returns to Julia | Optional |
| **Compare with Julia** | Times one calculation in both languages, each on one thread | Optional |
| **Uninstall LFortran** | Deletes LFortran, and keeps your programs | When LFortran is no longer wanted |

## Fortran Programs to Choose From

| Program | File | Form |
|---|---|---|
| Hello, World | `hello.f90` | Free |
| The Largest Number, 1956 | `largest.f` | Fixed |
| Sum of Squares | `squares.f90` | Free |
| Buffon's Needle | `buffon.f90` | Free |
| A Parallel Sum | `parallel.f90` | Free |
| Conjugate Gradient, Preconditioned | `conjugate.f90` | Free |

## Stages of LFortran

| Stage | Option | File |
|---|---|---|
| Syntax Tree | `--show-ast` | `.txt` |
| Meaning | `--show-asr` | `.txt` |
| LLVM | `--show-llvm` | `.ll` |
| Machine Code | `--show-asm` | `.s` |
| Free Form | `--show-ast-f90` | `.f90` |
| Julia | `--show-asr --clojure`, then written by HistoricalLanguages.jl | `.jl` |
| C | `--show-c` | `.c` |
| WebAssembly | `--show-wat` | `.wat` |

## Fortran Formats in Julia

| Format | In `@printf` | What it prints |
|---|---|---|
| `I3` | `%3d` | An integer in 3 columns |
| `F7.2` | `%7.2f` | A number in 7 columns with 2 decimals |
| `ES10.3`, `1PE10.3` | `%10.3E` | A number with an exponent, in 10 columns with 3 decimals |
| `A`, `A5` | `%s`, `%5.5s` | A text, whole or in 5 columns |
| `2X`, `/` | Two spaces, `\n` | Space, and a new line |
| `5HHELLO`, `'HELLO'` | `HELLO` | The text itself |

## Fortran Statements in Julia

| Fortran | Julia |
|---|---|
| `do i = 1, n` | `for i in 1:n` |
| `do while (test)` | `while test` |
| `z = z + alpha * p`, of arrays | `z .+= alpha .* p` |
| `matmul(a, p)` | `a * p` |
| `dot_product(r, y)` | `dot(r, y)` |
| `real(8) :: x(n)` | `x = zeros(Float64, n)` |
| `call random_number(u)` | `rand!(u)` |
| `call solve(a, x)` | `solve!(a, x)` |
| `cycle`, `exit` | `continue`, `break` |
| `select case` | `if`, `elseif` |
| `!$omp parallel do` | `Threads.@spawn` |

## Options of LFortran

| Option | What it does |
|---|---|
| `-o name` | Names the compiled program |
| `--fixed-form` | Reads the layout of punched cards |
| `--std=legacy` | Accepts what later standards of Fortran removed |
| `--openmp` | Runs the loops marked for OpenMP on several threads |
| `--fast` | Optimises the machine code |
| `--no-fast-math` | With `--fast`, keeps the arithmetic in the order written |
| `--array-bounds-checking` | Stops the program when it reads outside an array |

## Files of Fortran in Pollis

| What | Where |
|---|---|
| LFortran | `~/.pollis/lfortran` |
| Your programs | `programs/fortran` in the Pollis Cabinet, else `~/.pollis/programs/fortran` |
| Stages of the compilation | The folder `stages` beside the program |

## Endings of Fortran Files

| Ending | Form |
|---|---|
| `.f90`, `.f95`, `.f03`, `.f08`, `.f18` | Free form, whatever the version of the standard |
| `.f`, `.for`, `.ftn`, `.f77` | Fixed form |

## See Also

- Overview
- The Fortran Language
