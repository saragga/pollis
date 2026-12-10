# Create a Julia LibreOffice Calc Add-On: Factsheet

The steps, functions, values and files of Create a Julia LibreOffice Calc Add-On at a glance, with PollisSpreadsheets.jl 0.1.2 or later.

## Steps of Create a Julia LibreOffice Calc Add-On

| Step | What it does | How often |
|---|---|---|
| **Install PollisSpreadsheets** | Installs PollisSpreadsheets.jl, or updates it to 0.1.2 or later, with `Pollis.packages` | Once |
| **Start the Server** | `serve(; startup)`: the startup file, then the server at `http://localhost:2700`; **Stop the Server** runs `stop()` | Each Julia session |
| **Install the Add-On** | `install_calc(; trust)`, LibreOffice quit: the add-on in the Standard library, and the folder `calc` of the Pollis Cabinet as a trusted location; **Uninstall the Add-On** runs `uninstall_calc()` | Once, and after registering functions |
| **Open It in Calc** | LibreOffice Calc opened after the add-on is installed | Once |
| **Try It** | Formulas of Julia, and a function of your own registered with `@excel` | When you like |

## Worksheet Functions of Pollis in Calc

| Function | What it gives |
|---|---|
| `JL_EVAL(code)` | The value of Julia code, given as text |
| `JL_CALL(name; x; ...)` | The value of a Julia function, by its name, on up to nine values or ranges |
| `JL_NAME(x; ...)` | The value of a function registered with `@excel` as `NAME`, up to nine arguments |

## Julia Functions of PollisSpreadsheets.jl for LibreOffice Calc

| Function | What it does |
|---|---|
| `install_calc(; port = 2700, trust = nothing)` | Writes the modules `PollisInCalc` and `PollisInCalcRegistered` into LibreOffice's Standard library, for the server on `port`; makes the folder `trust` a trusted location |
| `uninstall_calc()` | Takes the two modules out, and the trusted location `install_calc` added |
| `serve`, `stop`, `@excel`, `excel` | As for Excel: the server, and the registered functions |

## Values from LibreOffice Calc to Julia

| In LibreOffice Calc | In Julia |
|---|---|
| A number | `Float64`, with all its digits |
| Text | `String` |
| `TRUE`, `FALSE` | `1.0`, `0.0`: LibreOffice Calc keeps them as numbers |
| An empty cell | `missing` |
| A range of numbers | `Matrix{Float64}`, or a single value for one cell |
| A range of mixed values | `Matrix{Any}` |

## Values from Julia to LibreOffice Calc

| In Julia | In LibreOffice Calc |
|---|---|
| A number, text or `Bool` | One cell |
| A vector | A column of cells, in an array formula |
| A matrix | A block of cells, in an array formula |
| A table of Tables.jl | A block of cells with a header row of column names, in an array formula |
| `nothing`, `missing` | An empty text |
| An error | Its message as text, starting with `Julia:` |

## Files and Settings of Create a Julia LibreOffice Calc Add-On

| What | Where |
|---|---|
| Startup file, `startup.jl` | The folder `excel` of the Pollis Cabinet, else `~/.pollis/excel`, shared with Excel |
| Modules `PollisInCalc.xba`, `PollisInCalcRegistered.xba` | `basic/Standard` of LibreOffice's profile: `~/Library/Application Support/LibreOffice/4/user` on macOS, `%APPDATA%\LibreOffice\4\user` on Windows, `~/.config/libreoffice/4/user` on Linux |
| Trusted location | `registrymodifications.xcu` of LibreOffice's profile, shown under LibreOffice > Security > Macro Security > Trusted Sources |
| Spreadsheets that call Julia | The folder `calc` of the Pollis Cabinet, or a folder inside it |

## See Also
- [Overview](overview.md)
