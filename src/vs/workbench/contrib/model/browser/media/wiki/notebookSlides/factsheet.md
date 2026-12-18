# Make Slides from a Notebook — Factsheet

**Make Slides from a Notebook**, in Compose > Reports, makes Beamer slides of a Jupyter notebook in a style of PollisTeX and compiles them into a PDF. The notebook is run in the Julia REPL of Pollis, without a coding agent, and each heading, printed output and figure gets frames of its own.

| | |
|---|---|
| **Purpose** | Slides of a notebook's text and results, as LaTeX and PDF |
| **Notebooks** | Jupyter notebooks (`.ipynb`), including Notebook Tutorials and the notebooks of workflows |
| **Written to** | `reports/NAME/slides.tex` and `slides.pdf` in the Pollis Cabinet, beside the notebook's report |
| **Document class** | `pollisslides` of PollisTeX, built on Beamer |
| **Styles** | The four styles of PollisTeX's reports, so that slides can match a report |
| **Citation styles** | The eight citation styles of PollisTeX |
| **Compiled with** | PollisTeX.jl (Tectonic) |
| **Also opened from** | The notebook's toolbar, Export > Beamer Slides, and Compose > Reports > Report Workflows |

## When to Use Make Slides from a Notebook
- Presenting the results of a notebook at a seminar or a meeting.
- Keeping a talk's numbers and plots up to date with the notebook behind them.
- Making the slides and the report of one analysis in the same style.

## What Make Slides from a Notebook Does Not Do
Make Slides from a Notebook shows no code on its frames, and it does not shorten the notebook's text: a long passage runs over several frames. It reads Jupyter notebooks only. The slides of a Time Arrow panel, with its code and Next Steps, are made by the panel's Open as Slides instead.

## See Also
- [Overview](overview.md)
- [Export Notebook as LaTeX](../notebookReport/factsheet.md)
