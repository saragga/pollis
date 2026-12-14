# Compile Julia to MLIR and XLA: Rounding in Compiled Programs

A program compiled by Reactant.jl and XLA computes the same mathematics as the Julia function it comes from, but not always with the same roundings. Compile Julia to MLIR and XLA therefore checks each tab with a measure suited to its result, and the differences it reports are of rounding, not of method.

## Why Can a Compiled Program Round Differently from Julia?

Floating-point arithmetic rounds after each operation, so the result of a computation depends on which operations are done and in what order. Julia carries out the operations of a function as written: `2.0f0 .* zr .* zi .+ ci` multiplies, rounds, adds and rounds again. An optimising compiler may do the same mathematics with other operations. It may fuse a multiplication and an addition into one fused multiply-add, which rounds only once; it may add the terms of a sum in another order, or split the sum among threads and add the parts; it may compute a matrix product in blocks of another size. Each change is exact in real numbers and slightly different in floating point. The differences are of the size of the last digit of each operation, but an iteration can carry them forward and let them grow.

## What Is a Fused Multiply-Add?

A fused multiply-add computes a × b + c with a single rounding at the end, where a multiplication followed by an addition rounds twice. Julia computes it with `fma(a, b, c)`, and many processors and accelerators have an instruction for it. In Fractal Images, the update `zi = 2 zr zi + ci` is a multiplication followed by an addition, which XLA can compute as one fused multiply-add. The action Fused Multiply-Add writes Julia's function again with `fma` in that place and counts the pixels where Reactant's counts differ from each version of Julia's, which shows whether the fused operation accounts for the differences. Julia itself fuses only where the code asks for it, with `fma` or `muladd`.

## Why Do Differences Show at the Edge of the Mandelbrot Set?

The count of a pixel of Fractal Images is the number of iterations before |z| passes 2. Far from the set, z escapes quickly and a difference in the last digit changes nothing. Near the edge of the set, z can stay close to the circle of radius 2 for many iterations, and the iteration magnifies a small difference at each step, so two computations that round differently can see z cross the circle at different iterations, or one of them never. A count can then differ by many iterations, at a few pixels on the edge, while the rest of the picture agrees exactly. This is why Fractal Images counts the pixels that differ, rather than requiring none.

## How Does Each Tab Measure Agreement with Julia?

Each tab compares the compiled program's result with Julia's in a way that fits it. **Fractal Images** counts the pixels whose count differs, since counts are whole numbers that either agree or not. **Heat Equation** gives the largest difference of temperature over the grid, in degrees, beside the hottest temperature. **Attention Block** gives the largest difference of the outputs divided by the largest output, a relative measure, since the outputs have no unit. **Network Training** gives the largest relative difference of the loss over the epochs: training repeats many steps, each with its own roundings, so the measure shows whether the two trainings followed the same path. All the tabs work in Float32, whose last digit is about one part in ten million, and the differences are judged against that.

## See Also

- [Overview](overview.md) · [Factsheet](factsheet.md) · [Tracing and Control Flow](tracing.md) · [Backends and What They Need](backends.md)
