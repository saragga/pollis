# Panel Templates: Overview

Panel Templates lists the templates in which Pollis makes a panel of a notebook, and makes the panel in the template chosen. The page is in Compose > New Panels > Panel Templates.

## What Is a Panel Template?

A panel template is the structure a notebook takes when Pollis makes a panel of it: what the notebook's headings become, how its text is shown, and where its code goes. The same notebook can be made into a panel in each template, and the notebook itself is not changed. Panel Templates has a row for each template, with a drawing of the panels it makes, what becomes of headings and text in it, and the notebooks it suits. **Expand** shows what becomes of each part of a notebook. **Make My Own** makes a template of your own from one of Pollis's, in which the panels can have a skin of your own too, as described in [Templates and Skins of Your Own](own-templates.md).

## How Do I Make a Panel From a Notebook?

There are three ways to choose the notebook, and each leads to Panel Templates. **Open as Panel**, on the toolbar of a notebook open in Pollis, takes that notebook. **Import a Notebook as a Panel**, in Compose > New Panels, asks for a file. **Choose Notebook**, on the Panel Templates page, asks for a file too. The page names the notebook chosen above the table. **Make Panel**, on the row of a template, then makes the panel in that template and opens it. The page stays open with its notebook, so that a second template can be tried on it. Make Panel asks for a notebook when none is chosen.

## When Should I Choose Standard Wild or Time Arrow?

Standard Wild suits a lesson or an article, whose text matters as much as its code: the sections stay in the notebook's order, and the text keeps its formulas, theorems, drawings in TikZ, tables, images and links. Time Arrow suits a procedure, followed from its first step to its last: the headings become numbered steps, each with its text as plain paragraphs and its code in one code box. A notebook with many formulas or figures in its text loses less in Standard Wild, as Time Arrow leaves images out and shows formulas as LaTeX.

## How Are Equations and Theorems Numbered in a Panel?

A Standard Wild panel numbers equations as LaTeX does, from the top of the page to its end: those in environments such as `equation` and `align` have a number, those between double dollars have none unless they ask for one. Theorems, lemmas, definitions and the like are numbered too, each kind on its own. A reference written with `\ref` or `\eqref` shows the number, and a click on it goes to the equation or theorem, opening the section or group that holds it. When a formula is added or taken out of the panel, the numbers and references after it follow.

## How Do I Hide a Hint or a Solution in a Panel?

A fold-out box is a title that opens the text under it, for a hint, the solution to an exercise or a long note. Click the title, or press Enter or Space on it, to open the box, and again to close it. Standard Wild and Time Arrow panels have fold-out boxes wherever the notebook has them in its text.

In a Jupyter notebook, or in the text of a panel's TOML file, write the box in HTML in the middle of the Markdown: `<details>`, then `<summary>Solution</summary>`, an empty line, the text, another empty line, and `</details>`. A box that starts with `<details open>` is open when the panel opens.

A fold-out box holds text, code to read among it. Code that runs is a code box of the panel, shown under the fold-out box, where the reader sees it: write the code of a solution as a fenced block of the text to keep it hidden.

## Which Notebooks Can Be Made Into Panels?

Pollis makes panels of notebooks whose code is in Julia, SQL, R, Python, Rust, C, C++ or JavaScript. It reads Jupyter notebooks (`.ipynb`), as Jupyter, Google Colab and VS Code save them, Pluto notebooks (`.jl`), Julia scripts written for Literate.jl (`.jl`), Quarto documents (`.qmd`) and R Markdown notebooks (`.Rmd`). Pluto runs its cells by what each uses of the others, whatever the order in which it shows them, and the panel does the same: it looks as the notebook does, and a code box first runs the code it needs, even where that code is shown further down the page.

## Does the Code of SQL, R or Python Notebooks Run in a Panel?

Julia and SQL run from the panel. The triangle of a box of SQL sends its query to the SQL REPL, the `SQL>` terminal, after the panel's queries before it that have not run there, so that a table made by one query is there for the next. Code in R, Python, Rust, C, C++ or JavaScript does not run from the panel: it is kept as it is written, never translated into Julia, and its box says its language. **Copy** copies it, **Editor** opens it in a file of its language, and **Jupyter** opens it in a notebook of its language, both after the code of that language before it. Running that notebook needs a Jupyter kernel of the language on the computer.

A notebook can mix languages. Each box then runs, or opens, after the code before it in its own language alone. A query whose cell starts with `name :=` gives its result to Julia, which only an SQL cell of a Julia notebook does, and Pollis says which queries to change.

## How Do I See Live Results in a Panel?

**Live**, under a box of Julia code in a Standard Wild or Time Arrow panel, shows the result of the code under its box: a plot, a table, a text or an error. Click the triangle of the box once. From then on, the code runs again whenever an input that it uses changes, a slider moved or another choice made, and the result changes in its place. Nothing runs before that first click, so opening a panel never runs code. **Stop** ends a run that takes too long, and a click on Live turns it off, when the triangle writes the code in the Julia REPL again.

Live runs the code in the session of the Julia REPL, after the code before it that has not run there as it is now, so that a variable of the panel can also be used in the terminal. A box uses an input when its code names it, or names something made by code that does: a slow step with no use for the slider that moves is not run again. Code changed with Edit counts as using all the code before it. While a slider moves faster than the code runs, only its latest value is computed.

## How Do I Animate a Plot in a Panel?

**Play**, the triangle before a slider in a Standard Wild or Time Arrow panel, moves the slider by itself to its last value, so that a plot under a code box with Live on becomes an animation. Click it once: the code boxes with Live on that use the slider run without a click on their own triangles. Each value waits for the results of the one before, so that slow code loses no frame. A second click pauses, and so do moving the slider by hand, Stop, an error in code that uses it, and closing the section or step of the slider. At its last value, Play starts again from the first.

A slider goes from one end to the other in about five seconds, in at most a hundred moves, when the code is fast enough. In the panel's TOML file, `playInterval` gives a slider the seconds between two values, none of them skipped, and `playRepeat = true` starts it over at the end until it is paused. When no open box with Live on uses the slider, a line under it says so.

## Which Code Boxes of a Notebook Have Live On?

When a notebook has widgets, its panel opens with Live on for the boxes that show a result and depend on a widget, and off for the others. Widgets are those of Pluto (`@bind`), the form fields of Google Colab (`#@param`), and `@manipulate` of Interact.jl. A box can be changed with its own Live button: Pollis remembers the choice, and Save Panel As writes it in the panel's TOML file, as `live = true`.

## What Happens to a Notebook Made by Open as Notebook?

A notebook that **Open as Notebook** made from a Classical panel of Pollis keeps, in its metadata, the panel it came from. Open as Panel and Import a Notebook as a Panel make that same panel again, with the changes made in the notebook, and do not ask for a template. To make a panel of such a notebook in a template, choose it with **Choose Notebook** on the Panel Templates page.

## How Do I Keep a Panel Made From a Notebook?

A panel made from a notebook opens unsaved, and its tab says so. **Save Panel As**, on the bar on the right edge of the panel, saves it as a folder with its TOML file. **Open Panel from File**, in the File menu, opens it again. When something of the notebook was changed or left out, a notification says what, and the TOML file lists it in its first lines.

## Does Save Panel As Keep the Values Chosen in the Inputs?

Yes. A panel saved with **Save Panel As** opens with the values its inputs had when it was saved: sliders, lists, tick boxes, tags, dates, texts, matrices, files and choices of a database. A Classical panel also opens on the tab that was shown. The TOML file has each value as `value`, beside the input's `default`, which stays as it was; emptying a field brings the default back. Files and folders are kept by their paths, so on another computer they have to be chosen again.

## See Also

- [Templates and Skins of Your Own](own-templates.md)
- [Factsheet](factsheet.md)
