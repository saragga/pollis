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
| Further headings of the title's own level | Sections | Parts, each a heading over its steps |
| No headings after the title | One section, Set Up | A step for each code cell |
| Text | As the notebook shows it | Plain paragraphs |
| Formulas | Typeset | In LaTeX |
| Images on the web | Shown | Left out |
| Links | Kept | Their text kept |
| Code cells | A code box each | Joined in the code box of their step |

## What Do All Panel Templates Do Alike?

| Part of the notebook | What becomes of it |
|---|---|
| Text under the title | The introduction of the panel |
| Widgets of Pluto (`@bind`) | Inputs of the panel; a widget the panel has no input for stays as code |
| Form fields of Google Colab (`#@param`) | Inputs of the panel |
| Packages loaded | The packages of the panel, listed in Powered by |
| Lines that install packages | Left out: the panel installs its packages |
| A heading References | The works listed under it are the references of the panel; a work without a year is left out |
| IPython magics (`%`) and shell commands (`!`) | Left out |
| Outputs saved in the notebook | Left out: the code makes them again |

## Which Notebook Files Does Pollis Read?

| Notebook | File | What is particular to it |
|---|---|---|
| Jupyter, Google Colab, VS Code | `.ipynb` | Its kernel must be Julia's |
| Pluto | `.jl` | Its cells in the order Pluto shows them; the packages of its own environment |
| Literate.jl | `.jl` | Lines that start with `# ` are text, the others code |
| Quarto | `.qmd` | The title and description of its front matter; a cell tagged `parameters` gives inputs |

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

## See Also

- [Overview](overview.md)
