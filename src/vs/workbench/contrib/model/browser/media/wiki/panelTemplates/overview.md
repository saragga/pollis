# Panel Templates: Overview

Panel Templates lists the templates in which Pollis makes a panel of a notebook, and makes the panel in the template chosen. The page is in Compose > New Panels > Panel Templates.

## What Is a Panel Template?

A panel template is the structure a notebook takes when Pollis makes a panel of it: what the notebook's headings become, how its text is shown, and where its code goes. The same notebook can be made into a panel in each template, and the notebook itself is not changed. Panel Templates has a row for each template, with a drawing of the panels it makes, what becomes of headings and text in it, and the notebooks it suits. **Expand** shows what becomes of each part of a notebook.

## How Do I Make a Panel From a Notebook?

There are three ways to choose the notebook, and each leads to Panel Templates. **Open as Panel**, on the toolbar of a notebook open in Pollis, takes that notebook. **Import a Notebook as a Panel**, in Compose > New Panels, asks for a file. **Choose Notebook**, on the Panel Templates page, asks for a file too. The page names the notebook chosen above the table. **Make Panel**, on the row of a template, then makes the panel in that template and opens it. The page stays open with its notebook, so that a second template can be tried on it. Make Panel asks for a notebook when none is chosen.

## When Should I Choose Standard Wild or Time Arrow?

Standard Wild suits a lesson or an article, whose text matters as much as its code: the sections stay in the notebook's order, and the text keeps its formulas, tables, images and links. Time Arrow suits a procedure, followed from its first step to its last: the headings become numbered steps, each with its text as plain paragraphs and its code in one code box. A notebook with many formulas or figures in its text loses less in Standard Wild, as Time Arrow leaves images out and shows formulas as LaTeX.

## Which Notebooks Can Be Made Into Panels?

Pollis makes panels of notebooks whose code is in Julia. It reads Jupyter notebooks (`.ipynb`), as Jupyter, Google Colab and VS Code save them, Pluto notebooks (`.jl`), Julia scripts written for Literate.jl (`.jl`) and Quarto documents (`.qmd`). Pluto runs its cells by what each uses of the others, whatever their order, while a panel runs its code from the top down: when a cell of a Pluto notebook uses a name that a cell below it defines, Pollis says which name it is, and that cell has to be moved up.

## What Happens to a Notebook Made by Open as Notebook?

A notebook that **Open as Notebook** made from a Classical panel of Pollis keeps, in its metadata, the panel it came from. Open as Panel and Import a Notebook as a Panel make that same panel again, with the changes made in the notebook, and do not ask for a template. To make a panel of such a notebook in a template, choose it with **Choose Notebook** on the Panel Templates page.

## How Do I Keep a Panel Made From a Notebook?

A panel made from a notebook opens unsaved, and its tab says so. **Save Panel As**, on the bar on the right edge of the panel, saves it as a folder with its TOML file. **Open Panel from File**, in the File menu, opens it again. When something of the notebook was changed or left out, a notification says what, and the TOML file lists it in its first lines.

## See Also

- [Factsheet](factsheet.md)
