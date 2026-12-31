# Translate Julia to C: The Same Result in C

The C of LegibleC.jl makes the same calculation as the Julia, by the same steps in the same order. This page says when the results are equal to the last digit, when they differ in the last digits, and what Compare checks.

## Does the C of LegibleC Give Exactly the Result of Julia?

The C gives the result of Julia to rounding, and often to the last digit. LegibleC promises the same calculation, not the same last digit. When a function has only numbers, and its products and sums are rounded one after the other in both languages, the results are equal. When it has products of matrices, StaticArrays.jl may round a product and a sum together where the C rounds them apart, and the last digits can then differ. Functions such as `sin` and `exp` come from Julia's own library in one case and from the C library in the other, and may also differ in the last digit.

## What Is a Fused Multiply-Add?

A fused multiply-add computes a * b + c and rounds once, at the end, while a product followed by a sum rounds twice. Most processors have an instruction for it, which is faster and usually more accurate, but its last digit can differ from that of the two operations. Julia uses it only where the code asks, with `fma` or `muladd`. A C compiler may use it wherever it finds a product and a sum, and the flag `-ffp-contract=off` forbids it. **Build** uses that flag, so that a function of numbers can be compared with Julia exactly.

## Should I Compile the C of LegibleC with -ffast-math?

The guide of LegibleC recommends `-ffast-math -fno-finite-math-only -ffp-contract=fast` for speed: the compiler may then reorder sums and use fused multiply-adds, and only the rounding changes. **Build** leaves these flags out, because its purpose is to compare the C with the Julia. To use them, change `c_flags` in the code of **Build**, and expect results that agree to rounding rather than to the last digit. The part `-fno-finite-math-only` should stay, since without it the compiler assumes that infinity and NaN never occur, and a singular matrix would no longer show.

## What Happens to Integers That Overflow in C?

An integer in Julia that passes the largest value of its type wraps round to the smallest. In C the result of such an overflow is undefined for signed integers, and the compiler may assume that it never happens. The flag `-fwrapv` gives C the behaviour of Julia, and belongs in every build of the C that LegibleC writes. The compilers `gcc` and `clang` have it; Microsoft's compiler does not.

## What Does Compare Check in Translate Julia to C?

**Compare** calls the Julia and the C with the same arguments before it times either. For the Mandelbrot set and the Julia set it counts the pixels where the two differ, which should be none. For the Kalman filter it shows both results and the largest difference, and stops with an error when they are not equal to rounding, by `isapprox`. For a function of yours it says whether the two are equal to the last digit or to rounding. One call with one set of arguments does not prove that the two always agree: for code that will be relied on, compare them over the whole range of the arguments, with the extreme values included.

## Is the C of LegibleC Faster Than Julia?

The C is usually about as fast as the Julia, since Julia compiles its functions to machine code with LLVM, as `clang` does. A very short function is slower when Julia calls it in C, because the call itself takes time and the compiler cannot merge the function into the code around it. In a program written in C the call has no such cost to cross. The reason to translate is to have C where Julia cannot go, not to gain speed.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Julia That LegibleC Translates](what-translates.md) · [From Julia to C](julia-to-c.md) · [Calling the C](calling-c.md)
