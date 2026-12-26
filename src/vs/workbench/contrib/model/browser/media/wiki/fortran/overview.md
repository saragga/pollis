# Fortran: Overview

The Fortran panel, in Compose > Historical Languages, compiles and runs programs in Fortran, from the layout of punched cards to the language of today, with the compiler LFortran.

## What Fortran Is

Fortran, short for Formula Translation, is a programming language for numerical computing, and the oldest still in wide use. A group at IBM led by John Backus began it in 1954, for the IBM 704 computer, and released its compiler in 1957. The aim was a language close to that of mathematics, whose compiled programs would be nearly as efficient as those written by hand in machine code ([Backus et al. (1957)](#references)). [Backus (1978)](#references) tells its history. Fortran became the first programming language with a standard, in 1966, and the standard is still revised.

## What LFortran Is

[LFortran](https://lfortran.org) is an open-source compiler of Fortran built on LLVM, the library that also compiles Julia. It turns a program into machine code, as other compilers do, and can also run Fortran a line at a time, show every stage of a compilation, and translate a program to other languages. LFortran is in development: it does not yet compile every program that the Fortran standard allows, and its translations cover less of the language than its machine code does.

## The Steps of the Fortran Panel

**Install LFortran** downloads the compiler into one folder. **Choose a Program** copies a program to a folder of yours and opens it in the editor, to read or change. **Run** compiles the program and runs it, and shows what it prints in the Julia REPL. **See What the Compiler Makes** opens one stage of the compilation, or a translation of the program, in the editor. **Type Fortran** starts LFortran's prompt, where each line runs as it is typed. **Compare with Julia** times one calculation in both languages. **Uninstall LFortran**, an optional last step, deletes what the first step downloaded, and keeps your programs.

## Stages of a Compilation by LFortran

LFortran reads a program into a syntax tree, which records how it is written. It then finds what each name stands for and the type of each expression, and keeps the result as the abstract semantic representation. Machine code, by way of LLVM, and the translations to C, Julia and WebAssembly are all made from that representation. A program that stops with an error at one stage has passed the stages before it, which can still be opened.

## The Translation from Fortran to Julia

The translation to Julia has two passes. LFortran makes the first: it reads the program and gives its abstract semantic representation, where every name is found and every type is known. [HistoricalLanguages.jl](https://github.com/Trumpingtons/HistoricalLanguages.jl), the package behind the steps of the Fortran panel, makes the second, and writes Julia from that representation. Modules stay modules. A subroutine becomes a function that changes its arrays in place, with `!` at the end of its name, and gives back the numbers it changes. Expressions with whole arrays become broadcasts, with a dot. `WRITE` and `PRINT` become `println`, or `@printf` with the layout of the `FORMAT`. A loop marked for OpenMP becomes tasks of Julia, one for each thread. A jump of old Fortran becomes an `if`, `continue` or `break` where it can, and `@goto` where it cannot.

## What the Translation to Julia Leaves Out

A statement of Fortran that HistoricalLanguages.jl does not translate stops the translation, and is named with its line in the program. Among them are `READ`, `WRITE` to a file on disk, pointers, types that extend another, generic names, and most parallel regions other than a single loop. A format with no equal in Julia keeps its values and loses its layout, with the format in a comment beside the line. Two results can differ in the two languages: numbers printed without a format, of which Julia writes the fewest digits that identify them, and the random numbers, which each language makes in its own way. Integers of Fortran that pass their largest value may also differ, as Julia often calculates with 64 bits.

## Fortran and Julia Compared

Fortran and Julia both store matrices by columns, count from 1 by default, and work on whole arrays. Fortran is compiled before it runs, with the type of every variable known. Julia compiles a function the first time it is called, for the types of its arguments. When both compile through LLVM, a loop of plain arithmetic often gives similar machine code, and the options of the compiler matter as much as the language: whether it optimises, and whether it may reorder arithmetic, which is faster but can change the last digits of a result.

## References

- Backus (1978), The history of FORTRAN I, II, and III, *ACM SIGPLAN Notices*, 13(8), 165-180. [doi:10.1145/960118.808380](https://doi.org/10.1145/960118.808380)
- Backus, Beeber, Best, Goldberg, Haibt, Herrick, Nelson, Sayre, Sheridan, Stern, Ziller, Hughes and Nutt (1957), The FORTRAN Automatic Coding System, *Papers Presented at the February 26-28, 1957, Western Joint Computer Conference: Techniques for Reliability*, 188-198. [doi:10.1145/1455567.1455599](https://doi.org/10.1145/1455567.1455599)

## See Also

- Factsheet
- The Fortran Language
