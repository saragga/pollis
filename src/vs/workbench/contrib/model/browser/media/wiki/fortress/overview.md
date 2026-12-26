# Fortress: Overview

The Fortress panel, in Compose > Historical Languages, runs programs in Fortress, a language that is no longer developed, built from its own source code.

## What Fortress Was

Fortress was a programming language for scientific and high-performance computing, developed by Sun Microsystems and later Oracle. Its name comes from the aim of a "secure Fortran": a language for the same kind of work, with the abstraction and type safety of modern languages, though with little else in common with Fortran ([Allen et al. (2008)](#references)). Fortress is known for two choices: programs that keep the look of mathematical notation, and loops that run in parallel unless the programmer asks otherwise. [Steele et al. (2011)](#references) describe the language and its design.

## The Steps of the Fortress Panel

**Install Fortress** downloads Java, the build tool Ant and the source code of Fortress into one folder, and builds Fortress there. **Choose a Program** copies a program to a folder of yours and opens it in the editor, to read or change. **Run** runs the program with the Fortress interpreter and shows what it prints in the Julia REPL. **Compare with a Julia Interpreter** times one program in the interpreters of both languages. **Step Through the Program** runs a program in the debugger of Pollis, a line of Fortress at a time. **Inside the Julia Interpreter** puts an interpreter of Julia itself in the debugger, to see how it carries out a function. **Uninstall Fortress**, an optional last step, deletes what the first step downloaded and built, and keeps your programs.

## What of Fortress Runs Today

The Fortress interpreter, the command `walk`, runs programs that use the language and its libraries. The Fortress compiler, the commands `compile` and `run`, takes only part of the language, so the Fortress panel does not use it. The version of the source code that the panel builds is one adapted to Java 9 and later from the code of June 2012.

## Speed of the Fortress Interpreter

An interpreter reads a program and carries it out as it goes, without turning it into machine code first. The Fortress interpreter is therefore suited to reading, running and changing historical programs, not to large computations. The first program run after building Fortress takes longer than later ones, because the interpreter reads the Fortress libraries and keeps the result.

## Interpreted Lines and Compiled Functions

An interpreter carries out the lines of a program, but not everything those lines call. `JuliaInterpreter.jl`, the interpreter behind Julia's debugger, can call the functions of Julia's standard library, such as `rand` and `sqrt`, as they are, already compiled to machine code. The Fortress interpreter does the same with `random` and the arithmetic of numbers, which are ready-made Java. Much of the rest of the Fortress library, such as loops, ranges, `MIN` and `MAX`, is written in Fortress and interpreted with the program. A comparison of interpreters therefore depends on how much of each library is compiled, and on using the same number of threads.

## Debugging a Fortress Program

The Fortress debugger of Pollis stops a program at breakpoints and steps through its lines, into and out of its functions, and shows variables, the fields of objects and the elements of arrays. It stops only in the program: the Fortress library runs without stopping. A debugged program uses one thread, so that the turns of a parallel loop come one after another. The debugger works with copies of a few classes of the Fortress interpreter, which tell it when a statement starts, and leaves the Fortress installed unchanged. A program that reads the keyboard cannot be debugged.

## How the Julia Interpreter Evaluates a Statement

`JuliaInterpreter.jl` is a Julia interpreter written in Julia. It takes a function after Julia has lowered it, that is, rewritten it into simple statements with a number each, and keeps a `Frame`: the statements, the values so far and the number of the next statement. The function `step_expr!` carries out one statement and moves to the next. Inside the Julia Interpreter debugs this code with the debugger of Pollis, itself built on a copy of `JuliaInterpreter.jl`; `@enter inside=JuliaInterpreter` tells the debugger to step into that package, which it otherwise runs compiled.

## References

- Allen, Chase, Hallett, Luchangco, Maessen, Ryu, Steele and Tobin-Hochstadt (2008), [The Fortress Language Specification, Version 1.0](https://github.com/pluckyporcupine/fortress/blob/eab48aa6d08f4349985db5935f37eb73f4b8f94c/Specification-1.0-frozen/fortress.1.0.pdf), Sun Microsystems.
- Steele, Allen, Chase, Flood, Luchangco, Maessen and Ryu (2011), Fortress (Sun HPCS Language), *Encyclopedia of Parallel Computing*, 718-735. [doi:10.1007/978-0-387-09766-4_190](https://doi.org/10.1007/978-0-387-09766-4_190)

## See Also

- Factsheet
- The Fortress Language
