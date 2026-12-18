# Export Notebook as LaTeX — Factsheet

**Export Notebook as LaTeX**, in Compose > Reports, turns a Jupyter notebook into a LaTeX report in a style of PollisTeX and compiles it into a PDF. Pollis runs the notebook itself in its Julia REPL, with no coding agent, and writes a draft of the markdown cells with the printed outputs and the figures, without the code.

| | |
|---|---|
| **Purpose** | A report of a notebook's text and results, as LaTeX and PDF |
| **Notebooks** | Jupyter notebooks (`.ipynb`): the user's own, a workflow's or a Notebook Tutorial's |
| **Written to** | `reports/NAME/report.tex` and `report.pdf` in the Pollis Cabinet, NAME being the notebook's file name |
| **Also written** | `outputs/cellN.txt`, `figures/cellN.pdf` and `notebook.md` in the same folder |
| **Styles** | Pollis, Tufte, Classic, Discreet |
| **Citation styles** | Pollis, Econometrica, The Journal of Finance, Journal of Financial Economics, American Economic Review, APA, Chicago, IEEE |
| **Compiled with** | PollisTeX.jl (Tectonic), installed in the Julia REPL the first time |
| **Also opened from** | The notebook's toolbar, Export > LaTeX Report, and Compose > Reports > Report Workflows |

## When to Use Export Notebook as LaTeX
- Writing up an analysis done in a notebook as a document to read, print or send.
- Refreshing the numbers and figures of a report after the data or the code of its notebook changed.
- Starting a paper from a notebook, then finishing it by hand or with Polish with Agent.

## What Export Notebook as LaTeX Does Not Do
Export Notebook as LaTeX does not use the notebook's kernel or the outputs saved in the notebook: it runs every code cell again in the Julia REPL. It does not write the report's prose, which comes from the markdown cells. It reads Jupyter notebooks only, not Pluto notebooks or Quarto documents. Slides of the same notebook are made by Make Slides from a Notebook.

## See Also
- [Overview](overview.md)
- [Make Slides from a Notebook](../notebookSlides/factsheet.md)
