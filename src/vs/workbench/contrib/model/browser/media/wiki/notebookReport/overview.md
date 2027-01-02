# Export Notebook as LaTeX — Overview

## Choosing the Notebook to Export
The **Notebook** line shows the Jupyter notebook that was in the editor when Export Notebook as LaTeX opened, and a click on its path opens it. **Choose...** picks another `.ipynb` file, starting in `~/.pollis/workflows`, where Pollis keeps the user's copies of its workflows. Opening the page again from the toolbar of another notebook, with Export > LaTeX Report, puts that notebook on the line. A Notebook Tutorial is exported from the user's copy of it when there is one, otherwise from the original. A click on **Export** names, in yellow under the button, the folder the report goes to, `reports/NAME` in the Pollis Cabinet; without an open Pollis Cabinet it says so and offers Create a Pollis Cabinet... instead.

## How Export Notebook as LaTeX Runs the Notebook
**Export** sends the notebook to the Julia REPL of Pollis, which runs its code cells from top to bottom in a new module, in the notebook's own folder, as a fresh kernel would. What each cell prints is kept, up to 20,000 characters, together with the value of its last line unless the line ends with a semicolon. A value that can be drawn as a PDF, such as a plot, is saved as a figure. When a cell fails, its error is kept, the cells after it are not run, and the Julia REPL shows the error. The first export may install PollisTeX.jl and its TeX packages, which takes a few minutes.

## What the LaTeX Report Holds
The first `#` heading of the notebook becomes the report's title, and the paragraph after it the abstract. Headings `##` become sections, `###` subsections and deeper ones paragraphs. Each code cell contributes what it printed, in a framed box, and its figure, never its code. The authors come from the notebook's metadata, and the date is the day of the export. The `.tex` opens in a tab, with a Compile LaTeX button, and the PDF in the PDF Viewer beside it.

## Choosing the Style and Citation Style of a Report
**Style** sets the look of the report: Pollis (Source Sans Pro, navy titles, amber accents), Tufte (TeX Gyre Pagella and a wide right margin), Classical (Latin Modern, as the classic LaTeX textbook) or Simple (Libertinus, no rules). **Citation Style** sets how `\cite` commands and the references are written, as Econometrica, APA, IEEE or Nature among others. Each choice is a card: a Style card shows the top of the first page of PollisTeX's example document, down to its contents, typeset in that style, and a Citation Style card shows the same citation and two references, an article and a book, written in that style. The magnifying glass on a card's picture shows it larger, over the page; a click or Escape closes it. Both choices are remembered and shared with Make Slides from a Notebook, so that slides match their report. They apply to a new draft only.

## Exporting a Notebook Again After a Change
A report that is already written is never overwritten. Exporting again runs the notebook anew and rewrites `outputs/cellN.txt` and `figures/cellN.pdf`, which the `.tex` reads from those files, then compiles it: the numbers and figures change while the text, the style and every edit made to `report.tex` stay. To start from a fresh draft, or to change its style, delete `report.tex` first.

## Notebooks With a LaTeX Template
A notebook with a `latex` folder beside it holding `report.tex` has a template of its own, as Pollis's workflows have: its files are copied to the report's folder and its `make.jl` runs in the notebook's folder, writing the figures and tables the template uses. The template sets the style and the citation style. A user's copy of a workflow in `~/.pollis/workflows` uses the template shipped with that workflow.

## See Also
- [Factsheet](factsheet.md)
- [Make Slides from a Notebook](../notebookSlides/overview.md)
