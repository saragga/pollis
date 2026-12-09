# Create a Julia Excel Add-On: Overview

Create a Julia Excel Add-On brings Julia functions into the worksheet formulas of Excel for Mac, in five steps: **Install PollisSpreadsheets**, **Start the Server**, **Install the Add-in**, **Open It in Excel** and **Try It**. PollisSpreadsheets.jl runs a small web server in the Julia REPL, and the add-in Pollis in Excel sends it each formula whose function begins with `JL.`, such as `=JL.EVAL("sqrt(2)")`.

## How Does a Formula of Excel Reach Julia?

A formula such as `=JL.CALL("eigvals"; A1:B2)` is a custom function of an Office add-in, a kind of add-in that Excel for Mac and Excel for Windows both load, written in JavaScript. When Excel calculates the cell, the add-in Pollis in Excel sends the name of the function and the values of its arguments to the server of PollisSpreadsheets.jl, at http://localhost:2700, on the same computer. The server calls the Julia function in the Julia REPL's session, and sends the result back, which Excel writes in the cell, or spills over the cells below and to the right when it is a vector, a matrix or a table. The add-in learns the names of the worksheet functions, their descriptions and their arguments from the server when Excel starts.

## Why Does Pollis in Excel Use an Office Add-in?

Add-ins for Excel can be written in three ways: as an XLL, a compiled library that Excel loads, as VBA in a workbook or add-in file, or as an Office add-in in JavaScript. CallFromExcel.jl, by Philip Swannell, brings Julia to Excel for Windows through an XLL, which Excel for Mac does not load. Pollis in Excel is an Office add-in, which Excel for Mac does load, and PollisSpreadsheets.jl follows the design of CallFromExcel.jl in Julia: a function to evaluate code, a function to call a Julia function by name, and functions of your own registered as worksheet functions.

## What Does the Startup File of Pollis in Excel Do?

The startup file of Pollis in Excel, `startup.jl`, is Julia code that **Start the Server** runs before the server answers Excel. It loads the packages the worksheets use and registers the functions you make worksheet functions, so every cell finds them, whatever order Excel calculates the cells in. It belongs to the server, not to a workbook: every workbook open in Excel calls the same server, so the startup file serves them all. Create a Julia Excel Add-On keeps it in the folder `excel` of the Pollis Cabinet, or in `~/.pollis/excel` when no Pollis Cabinet is open. The first time the server starts, PollisSpreadsheets.jl writes a template there, which loads LinearAlgebra and registers the worksheet function `JL.ADD`; **Edit Startup File**, in **Start the Server**, opens it in the editor.

## How Is a Julia Function Made a Worksheet Function?

The macro `@excel` of PollisSpreadsheets.jl defines a Julia function and registers it as a worksheet function named after it in capitals: `@excel "Three times x." triple(x) = 3x` makes `=JL.TRIPLE(7)`. The description and the names of the arguments show as help in the formula bar of Excel. Excel learns the worksheet functions only when it starts, so a function registered while Excel is open is found after Excel is quit and reopened. A function that is not registered can still be called by name with `JL.CALL`, and a name with its module, such as `"Statistics.mean"`, loads the module the first time.

## Which Separator of Arguments Does Excel Use?

Excel separates the arguments of a function with a comma, `=JL.CALL("eigvals", A1:B2)`, where numbers are written with a decimal point, and with a semicolon, `=JL.CALL("eigvals"; A1:B2)`, where numbers are written with a decimal comma, as in Portuguese, French or German. The separator follows the region in the settings of macOS, or the settings of Excel when they override it. A formula written with the other separator is not a formula to Excel: it is taken as text, or refused. **Try It** in Create a Julia Excel Add-On shows its formulas with the separator chosen.

## What Can Pollis in Excel Not Do?

Excel sends every number as a floating-point number, so a Julia function that wants an integer, such as one that indexes an array, must convert it first. Excel for Mac shows the error of a custom function only as `#VALUE!`, without its message, so the pane of Pollis in Excel lists the errors of the last formulas. The worksheet functions answer only while the server runs in the Julia REPL, and a formula calculated while it is stopped gives `#VALUE!`. Any program on the computer can send code to the server, which listens only on the computer itself, at 127.0.0.1.

## See Also

- Factsheet
