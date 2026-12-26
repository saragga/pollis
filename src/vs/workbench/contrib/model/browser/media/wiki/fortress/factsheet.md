# Fortress: Factsheet

The steps, programs, files and settings of the Fortress panel at a glance.

## Steps of the Fortress Panel

| Step | What it does | Done |
|---|---|---|
| **Install Fortress** | Downloads Java 11, Ant and the source code of Fortress, and builds Fortress | Once |
| **Choose a Program** | Copies a program to your folder, unless it is there already, and opens it in the editor | For each program |
| **Run** | Runs the program with the Fortress interpreter, on the threads chosen, in the Julia REPL | As needed |
| **Compare with a Julia Interpreter** | Times one program in the interpreters of Fortress and Julia, and compiled in Julia, each on one thread | Optional |
| **Step Through the Program** | Runs the program open in the editor in the debugger of Pollis | Optional |
| **Inside the Julia Interpreter** | Runs a short function in `JuliaInterpreter.jl`, with the package's own code in the debugger | Optional |
| **Uninstall Fortress** | Deletes Java, Ant, Fortress and its debugger, and keeps your programs | When Fortress is no longer wanted |

## Fortress Programs to Choose From

| Program | File | From |
|---|---|---|
| Hello, World | `hello.fss` | The source code of Fortress |
| Buffon's Needle | `buffons.fss` | The demos of Fortress |
| Sudoku | `sudoku.fss` | The demos of Fortress |
| Tic-Tac-Toe | `tictactoe.fss` | The demos of Fortress; macOS and Linux only |
| Conjugate Gradient, by Sun | `conjGrad.fss` | The demos of Fortress |
| Conjugate Gradient, Preconditioned | `preconditioned.fss` | Written for Pollis from the demo by Sun |

## Files of Fortress in Pollis

| What | Where |
|---|---|
| Java, Ant, Fortress | The folders `java`, `ant` and `source` of `~/.pollis/fortress` |
| The Fortress debugger, compiled the first time it is used | `~/.pollis/fortress/debugger` |
| What the build of Fortress said | `~/.pollis/fortress/build.log` |
| Your programs | `programs/fortress` in the Pollis Cabinet, else `~/.pollis/programs/fortress` |

## Kinds of Fortress File

| File | What it holds |
|---|---|
| `.fss` | One component: a program, or code that other components import |
| `.fsi` | One API: the names and types a component offers to others |

## Commands of the Fortress Interpreter

| Command | What it does |
|---|---|
| `walk program.fss` | Runs the program with the interpreter; the function `fortress` of the panel runs this command |
| `FORTRESS_THREADS` | The setting, an environment variable, for how many threads the interpreter uses |

## Where to Look inside the Julia Interpreter

| File | What is there |
|---|---|
| `commands.jl` | `finish!`, the loop over the statements of a function |
| `interpret.jl` | `step_expr!`, which carries out one statement, and `evaluate_call!`, which carries out a call |

## Keys of the Fortress Debugger

| Key | Name | What it does |
|---|---|---|
| F5 | Continue | Runs to the next breakpoint, or to the end |
| F10 | Step Over | Goes to the next line of the same function |
| F11 | Step Into | Goes into a function of the program, or the body of a loop |
| Shift+F11 | Step Out | Goes back to the line that called the function |
| F9 | Toggle Breakpoint | Sets or removes a breakpoint at the line of the cursor |

## See Also

- Overview
- The Fortress Language
