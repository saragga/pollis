# The Fortran Language

How programs are written in Fortran, from the punched cards of the first manual ([Backus et al. (1956)](#references)) to the modules of today.

## Fixed Form: Fortran on Punched Cards

A line of early Fortran was one punched card of 80 columns, and its columns had meanings. A C in column 1 made the card a comment. Columns 1 to 5 held the number of the statement, its label. A character in column 6, other than zero, continued the statement of the card before. The statement stood in columns 7 to 72, and columns 73 to 80 were ignored by the compiler, free for numbering the cards. This layout is fixed form, and files ending in `.f` still follow it. Spaces mean nothing in fixed form: `DO 20 I` and `DO20I` are the same.

## Free Form: Fortran since 1990

Free form, which came with Fortran 90, gives no meaning to columns. A comment starts with `!` anywhere in a line, and a line ending in `&` continues in the next. Capital and small letters are the same in both forms. Files ending in `.f90` are in free form, whatever the version of the standard they follow.

## Labels, GO TO and the Arithmetic IF in Early Fortran

The first Fortran had no blocks. A statement could have a number, and others sent the program to it: `GO TO 20` went there at once, and `IF (X) 10, 20, 30` went to statement 10, 20 or 30 when X was negative, zero or positive. A loop, `DO 20 I = 1, N`, repeated the statements up to the one numbered 20, often a `CONTINUE`, which does nothing. The arithmetic `IF` was deleted from the standard with Fortran 2018. A `do` ... `end do` and an `if` ... `then` ... `end if` now take their place.

## Implicit Types and implicit none in Fortran

A variable of Fortran that is not declared has a type given by its first letter: an integer from I to N, and a real number otherwise. The rule for integers goes back to the first manual. A misspelt name is then a new variable and no error, so modern programs start with `implicit none`, which makes every variable be declared.

## Number Types and Kinds in Fortran

Fortran has the types `integer`, `real`, `complex`, `logical` and `character`. The kind of a number says how it is stored: `integer, parameter :: dp = kind(1.0d0)` gives the kind of double precision, then used as `real(dp) :: x`, and as `0.5_dp` for a constant. A constant without a kind, such as `0.1`, is in single precision even inside an expression of double precision. The division of two integers drops the fraction, so `1 / 2` is 0.

## Arrays in Fortran

Arrays count from 1 unless declared otherwise, as in `real :: a(0:9)`, and matrices are stored by columns. Fortran 90 brought expressions on whole arrays: `a + b` and `a * b` work element by element, `a(2:5)` is a section, and `matmul`, `dot_product`, `transpose` and `sum` are part of the language. An `allocatable` array gets its size while the program runs, with `allocate`.

## Subroutines, Functions and Modules in Fortran

A function gives back a value, and a subroutine, started with `call`, changes its arguments. Both came with FORTRAN II, in 1958 ([Backus (1978)](#references)). Arguments are normally passed so that the procedure can change the caller's variables, and `intent(in)`, `intent(out)` and `intent(inout)` say which it may. A module, from Fortran 90, holds procedures, types and constants, and a program takes them in with `use`, which lets the compiler check each call.

## Input, Output and FORMAT in Fortran

`print *, x` and `write (*, *) x` print a value in a layout the compiler chooses. A format gives the layout: `I3` is an integer in 3 columns, `F7.2` a number in 7 columns with 2 decimals, and `1X` a space. Early programs put it in a `FORMAT` statement with a label, and wrote a text as `5HHELLO`: the count of its characters, an H, after Hollerith, and the characters.

## Parallel Loops in Fortran

OpenMP marks a loop to be shared among threads with a comment that the compiler reads: `!$omp parallel do` before the loop. With `reduction(+:total)` each thread keeps its own sum, added up at the end, and `private(x)` gives each thread its own x. A compiler not asked for OpenMP takes the line as a comment, and the program runs on one thread. Fortran 2008 has a parallel loop of its own, `do concurrent`, whose iterations may run in any order, and coarrays, for programs of many copies that share data.

## Versions of the Fortran Standard

| Version | What it brought |
|---|---|
| FORTRAN, 1957 | The first compiler, for the IBM 704 |
| FORTRAN II, 1958 | Subroutines and functions compiled apart |
| FORTRAN 66 | The first standard of a programming language |
| FORTRAN 77 | `IF` ... `THEN` ... `ELSE`, and the type `CHARACTER` |
| Fortran 90 | Free form, modules, expressions on whole arrays, `allocatable` |
| Fortran 95 | `pure` and `elemental` procedures |
| Fortran 2003 | Object-oriented programming, and calls to and from C |
| Fortran 2008 | Coarrays, submodules and `do concurrent` |
| Fortran 2018 | More on coarrays and on working with C |
| Fortran 2023 | Conditional expressions, and smaller additions |

## References

- Backus (1978), The history of FORTRAN I, II, and III, *ACM SIGPLAN Notices*, 13(8), 165-180. [doi:10.1145/960118.808380](https://doi.org/10.1145/960118.808380)
- Backus, Beeber, Best, Goldberg, Herrick, Hughes, Mitchell, Nelson, Nutt, Sayre, Sheridan, Stern and Ziller (1956), [The FORTRAN Automatic Coding System for the IBM 704 EDPM: Programmer's Reference Manual](https://archive.computerhistory.org/resources/text/Fortran/102649787.05.01.acc.pdf), International Business Machines Corporation.

## See Also

- Overview
- Factsheet
