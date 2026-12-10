# Create a Julia LibreOffice Calc Add-On: Overview

Create a Julia LibreOffice Calc Add-On brings Julia functions into the formulas of LibreOffice Calc, on macOS, Windows and Linux, with PollisSpreadsheets.jl and the add-on Pollis in Calc, in five steps: **Install PollisSpreadsheets**, **Start the Server**, **Install the Add-On**, **Open It in Calc** and **Try It**.

## How Does a Formula of LibreOffice Calc Reach Julia?

A formula such as `=JL_CALL("eigvals"; A1:B2)` calls a function of Basic, LibreOffice's own language for macros, which the add-on Pollis in Calc puts into LibreOffice. The function writes its arguments as JSON, a range as its rows, and sends them by HTTP to the server that `serve()` runs in the Julia REPL, at `http://localhost:2700`, with LibreOffice's own means of reaching web addresses; the server calls Julia and answers with the value, which the function gives to the cell. A matrix or a table fills the range of an array formula. The server is the one Create a Julia Excel Add-On starts, so Excel and LibreOffice Calc, open together, call one Julia session.

## Why Is Pollis in Calc Written in Basic?

LibreOffice Calc calls the functions of Basic from formulas, as it calls its own, so an add-on of a few Basic functions needs nothing beyond LibreOffice and Julia: no Python, Java or compiled library. **Install the Add-On** writes two modules into the Standard library of your LibreOffice profile, the one library whose functions Calc's formulas find whenever LibreOffice runs: `PollisInCalc`, with `JL_EVAL`, `JL_CALL` and the reading and writing of JSON, and `PollisInCalcRegistered`, with a function for each one registered with `@excel`. Your own modules of the Standard library stay as they are. LibreOffice must be quit while the step runs, as it writes its libraries back when it quits.

## Why Do Saved Spreadsheets Need a Trusted Folder?

LibreOffice's default macro security lets the formulas of a saved spreadsheet call macros only when the spreadsheet is in a trusted location; elsewhere, each formula of Julia shows `#MACRO?`, while a new spreadsheet, not yet saved, computes them at once. **Install the Add-On** makes the folder `calc` of the Pollis Cabinet a trusted location, with its subfolders, and **Uninstall the Add-On** takes it out again, leaving any trusted location you had added yourself. Other folders are added in LibreOffice's options, under LibreOffice > Security > Macro Security > Trusted Sources. A trusted location lets every spreadsheet in it run its own macros too, so it is meant for spreadsheets you make or trust.

## What Does the Startup File Do for LibreOffice Calc?

The startup file, `startup.jl` in the folder `excel` of the Pollis Cabinet, runs when **Start the Server** starts the server, before any formula calls it: it loads the packages the spreadsheets use and registers the functions you make worksheet functions. Excel and LibreOffice Calc share it, as they share the server. Its template loads `LinearAlgebra` and registers `add`, which LibreOffice Calc calls as `JL_ADD`. **Edit Startup File** opens it; the server is started again after a change.

## How Is a Julia Function Made a Worksheet Function of LibreOffice Calc?

`@excel "Three times x." triple(x) = 3x` registers `triple` in the server; **Install the Add-On**, run again with LibreOffice quit, writes a Basic function `JL_TRIPLE` for it into `PollisInCalcRegistered`, with as many arguments as the Julia function has, up to nine. A name with a dot, such as `STATS.ADD`, becomes `JL_STATS_ADD`, as Basic has no dots in names. Until then, `JL_CALL("triple"; A1)` calls the same function at once, as it does any Julia function by its name.

## How Does LibreOffice Calc Show Results and Errors?

A single value goes into the cell. A vector, a matrix or a table fills a block of cells only when the formula is entered as an array formula over a range of that size: select the range, type the formula, and press Ctrl+Shift+Enter, or Cmd+Shift+Return on macOS. An error of Julia, an undefined name say, shows in the cell as text starting with `Julia:`, and so does a server that does not answer, with the code that starts it. Numbers go to Julia with all the digits LibreOffice Calc keeps, and come back the same way.

## What Can Pollis in Calc Not Do?

Pollis in Calc calls a Julia session already running: LibreOffice Calc cannot start Julia, so the server must run whenever a spreadsheet recalculates. A new registered function reaches LibreOffice Calc only after **Install the Add-On** runs again with LibreOffice quit. The functions have no help in Calc's Function Wizard. Results are values: objects stay in Julia only as variables of the session, which `JL_EVAL` can name. The server runs the Julia code that any program on the same computer sends it, so `stop()` closes it when it is not needed.

## See Also
- [Factsheet](factsheet.md)
