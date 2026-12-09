# Create a Julia Excel Add-On: Factsheet

The steps, worksheet functions, Julia functions, files and values of Create a Julia Excel Add-On at a glance.

## Steps of Create a Julia Excel Add-On

| Step | What it does | Done |
|---|---|---|
| **Install PollisSpreadsheets** | Installs PollisSpreadsheets.jl in the active Julia environment, with `Pollis.packages` | Once |
| **Start the Server** | `serve(; startup)`: runs the startup file, then answers Excel at http://localhost:2700 in the background of the Julia REPL; **Edit Startup File** opens the file, **Stop the Server** runs `stop()` | Each Julia session |
| **Install the Add-in** | `install_excel()`: puts the add-in Pollis in Excel in the folder Excel for Mac loads add-ins in development from; **Uninstall the Add-in** runs `uninstall_excel()` | Once |
| **Open It in Excel** | Quit and reopen Excel; on the Home tab, Add-ins, then Pollis in Excel | Once, and after registering a function |
| **Try It** | Example formulas, with the separator of arguments chosen, and a function of your own registered with `@excel` | As needed |

## Worksheet Functions of Pollis in Excel

| Formula | What it gives |
|---|---|
| `=JL.EVAL("code")` | The value of the Julia code, run in the Julia REPL's Main module |
| `=JL.CALL("name"; arguments...)` | The result of the Julia function `name` called with the arguments; `"Module.name"` loads the module if needed |
| `=JL.NAME(arguments...)` | The result of a function registered with `@excel` or `excel` |

## Julia Functions of PollisSpreadsheets.jl

| Function | What it does |
|---|---|
| `serve(; port, startup)` | Starts the server in the background, after running the startup file |
| `stop()` | Stops the server |
| `install_excel()` | Puts the add-in into Excel for Mac and returns its file |
| `uninstall_excel()` | Takes the add-in out of Excel for Mac |
| `@excel ["description"] function f(x) ... end` | Defines `f` and registers it as `JL.F` |
| `excel(f, "NAME"; description, args)` | Registers an existing function as `JL.NAME` |
| `range_table(m)` | Reads a range whose first row holds column names as a table of Tables.jl |

## Values from Excel to Julia

| In Excel | In Julia |
|---|---|
| A number | `Float64` |
| Text | `String` |
| `TRUE`, `FALSE` | `Bool` |
| An empty cell | `missing` |
| A range of numbers | `Matrix{Float64}`, or a single value for one cell |
| A range of mixed values | `Matrix{Any}` |

## Values from Julia to Excel

| In Julia | In Excel |
|---|---|
| A number, text or `Bool` | One cell |
| A vector | A column of cells |
| A matrix | A block of cells |
| A table of Tables.jl | A block of cells with a header row of column names |
| `nothing`, `missing` | An empty cell |
| Anything else | Its text, as Julia prints it |

## Files of Create a Julia Excel Add-On

| File | Where |
|---|---|
| Startup file, `startup.jl` | The folder `excel` of the Pollis Cabinet, else `~/.pollis/excel` |
| Add-in, `pollis-in-excel.xml` | `~/Library/Containers/com.microsoft.Excel/Data/Documents/wef` |

## See Also

- Overview
