# Panel Templates: Factsheet

The panel templates side by side, the notebooks Pollis reads, what becomes of each part of a notebook, and the columns of the Panel Templates page.

## How Do the Panel Templates Compare?

| | Standard Wild | Time Arrow |
|---|---|---|
| Style of the panel | Wild | Time Arrow |
| First heading | The title | The title |
| Headings of the first level below the title | Sections | Steps, numbered |
| Headings of the next level | Groups, each with a blue icon | Sub-steps |
| Headings of the level after that | Cards | Lines of the text |
| Further headings of the title's own level | Sections | Parts, each a heading over its steps; a part with text or code and no steps is a step too |
| No headings after the title | One section, Set Up | A step for each code cell |
| Text | As the notebook shows it | Plain paragraphs |
| Formulas | Typeset | In LaTeX |
| Numbers of equations | At the right of each, as LaTeX gives them | None |
| Theorems, proofs and the like | Set apart, numbered | Named in the text |
| Drawings in TikZ | Drawn | In LaTeX |
| Images on the web | Shown | Left out |
| `<details>` with a `<summary>` | A fold-out box, its text with formulas, tables and images | A fold-out box of plain text and fenced code |
| Images attached to a cell, or in files beside the notebook (PNG, JPEG, GIF, SVG or WebP, up to 5 MB) | Shown, kept in the panel itself | Left out |
| Links | Kept | Their text kept |
| Code cells | A code box each | Joined in the code box of their step |
| A cell in another language than the one before it | A code box, as the others | A sub-step |

## What Do All Panel Templates Do Alike?

| Part of the notebook | What becomes of it |
|---|---|
| Text under the title | The introduction of the panel |
| Widgets of Pluto (`@bind`) | Inputs of the panel; a widget the panel has no input for stays as code |
| `MultiSelect` and `MultiCheckBox` of PlutoUI.jl | A tick box for each choice; with more than ten choices, a field that finds them by typing, each one picked a tag |
| `RangeSlider` of PlutoUI.jl | A slider with two ends, whose value is the range between them, as `1990:2020` |
| `Scrubbable` of a matrix, of PlutoUI.jl | A matrix with a field for each of its numbers |
| `Clock` of PlutoUI.jl | A slider with the pace of the clock, which Play moves; to 100 when the clock has no `max_value` |
| `details` of PlutoUI.jl | A fold-out box of its texts; the widgets and code in it are shown under the box |
| Form fields of Google Colab (`#@param`) in Julia code | Inputs of the panel; a matrix, `A = [1 2; 3 4] #@param {type:"raw"}`, has a field for each of its numbers |
| `@manipulate` of Interact.jl | An input for each of its variables, and its code with Live on |
| A paragraph of a Pluto text that shows a value, `$(x)` | A code box, whose result is the paragraph |
| Packages the Julia code loads | The packages of the panel, listed in Powered by |
| Lines of Julia code that install packages | Left out: the panel installs its packages |
| A heading References | The works listed under it are the references of the panel; a work without a year is left out |
| IPython magics (`%`) and shell commands (`!`) in Julia code | Left out |
| A cell that starts with the magic `%%sql` | SQL |
| Outputs saved in the notebook | Left out: the code makes them again |

## How Do I Change the Numbers of a Matrix in a Panel?

| To | Do this |
|---|---|
| Raise or lower a number | Drag it to the right or to the left, or press the up and down arrows in its field |
| Type a number | Click it and type; Enter goes to the number under it, Tab to the next one |
| Give up what is being typed | Press Escape |
| Fill in several numbers at once | Copy cells of a spreadsheet, or a matrix written in Julia, and paste them in the first field |
| Write a fraction | Type it as `1/3`, or as `1//3` for a rational number of Julia |

The size of a matrix input is fixed by the panel.

## What LaTeX Can the Text of a Standard Wild Panel Have?

| LaTeX in the text | What the panel shows |
|---|---|
| `$...$` | A formula within the line |
| `$$...$$`, or a block of `math` | A displayed formula, numbered only when it has a `\tag`, a `\label` or Quarto's `{#eq-name}` |
| `equation`, `multline` | A displayed formula with one number |
| `align`, `alignat`, `flalign`, `gather`, `eqnarray` | A displayed formula with a number for each line, but for lines with `\nonumber` or `\notag` |
| The same with a star, as `align*` | A displayed formula without a number |
| `theorem`, `lemma`, `proposition`, `corollary`, `conjecture`, `claim`, `axiom`, `assumption` | A statement in italics, each kind numbered on its own; the name in square brackets follows the number |
| `definition`, `example`, `exercise`, `remark` | The same, upright |
| `proof`, `solution` | A paragraph without a number; a proof ends with a square |
| `\ref`, `\eqref`, `\cref`, `\autoref` | A link to the equation or theorem with that `\label` |
| `tikzpicture`, `tikzcd`, or a block of `tikz` | A drawing by TikZ, with PGFPlots for its axes; its shadings are left out, and one with colours is on white paper |
| `\usetikzlibrary`, `\tikzset` | Read for the drawings after them |

## What Can Be Done With the Code of Each Language?

| Language | Where its triangle runs it | What the buttons of its box open |
|---|---|---|
| Julia | The Julia REPL | A Julia file, a Jupyter notebook, a Pluto notebook |
| SQL | The SQL REPL | An SQL file, a notebook run by DuckDB SQL (Pollis) |
| R, Python, Rust, C, C++, JavaScript | It has no triangle | A file or a Jupyter notebook in its language; Copy copies it |

## What Can Live Show Under a Code Box?

| What the code gives | What Live shows |
|---|---|
| A plot of Plots.jl, Makie or another package that gives an image | The image |
| A chart of PollisECharts.jl | The chart, which moves from one value to the next |
| A table that follows Tables.jl | Its first 100 rows and 40 columns |
| A text in Markdown or a formula | The text with its formulas typeset |
| A page of HTML | The page, without its scripts |
| What the code prints or passes to `display` | Each in the order in which the code gives it |
| Any other value | Its text, as in the Julia REPL |
| A last line that ends with a semicolon | Nothing |
| An error | Its message, with the line of the code |
| A map, or a chart no page draws | A line that says it is in the Plots pane or its own tab |

## Which Notebook Files Does Pollis Read?

| Notebook | File | What is particular to it |
|---|---|---|
| Jupyter, Google Colab, VS Code | `.ipynb` | Each cell in its own language, or else in that of the notebook's kernel |
| Pluto | `.jl` | Its cells in the order Pluto shows them, and the order in which Pluto runs them; the packages of its own environment |
| Literate.jl | `.jl` | Lines that start with `# ` are text, the others code; an admonition `!!! details` is a fold-out box |
| Quarto | `.qmd` | The title and description of its front matter; a Julia cell tagged `parameters` gives inputs; its theorems (`::: {#thm-name}`), equations (`{#eq-name}`) and references to them (`@eq-name`) are read; a callout with `collapse="true"` is a fold-out box, and one with `collapse="false"` a fold-out box that starts open |
| R Markdown | `.Rmd` | Read as a Quarto document is |

## What Columns Does the Panel Templates Page Show?

| Column | What it gives |
|---|---|
| Panel | A drawing of the panels the template makes; a click on it makes the panel |
| Template | The name of the template |
| Style | The style of its panels, which Filter by chooses |
| Headings | What the headings of the notebook become |
| Text | How the text of the notebook is shown |
| Suits | The notebooks the template suits |
| Make | Make Panel, which makes the panel of the notebook chosen |
| My Own | Make My Own, on a template of Pollis, or Edit, on one of yours |

## See Also

- [Overview](overview.md)
- [Templates and Skins of Your Own](own-templates.md)
