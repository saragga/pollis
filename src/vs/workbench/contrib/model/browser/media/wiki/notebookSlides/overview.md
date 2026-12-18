# Make Slides from a Notebook — Overview

## Picking the Notebook for the Slides
Make Slides from a Notebook starts with the Jupyter notebook open in the editor on its **Notebook** line. **Choose...** opens a file dialog for any other `.ipynb` file, and Export > Beamer Slides on a notebook's toolbar brings that notebook to the page even when the page is already open. A click on **Make Slides** names, in yellow under the button, the folder the slides go to: `reports/NAME` of the Pollis Cabinet, the folder the notebook's report uses too, so a talk and its paper sit side by side.

## What Each Frame of the Slides Holds
The first frame is the title page, with the notebook's first `#` heading as the title. Every later heading starts a new frame, titled with that heading, holding the text written under it; text too long for one frame continues on the next. Each code cell that printed something adds a frame with that output in small type, and each figure gets a frame to itself, scaled to fit. Code is left out. The authors on the title page come from the notebook's metadata.

## Running the Notebook for the Slides
**Make Slides** runs the notebook's code cells in order in the Julia REPL, in a module of their own, with the notebook's folder as the working folder. Running stops at the first cell that fails, whose error appears in the Julia REPL and among the outputs, so the frames after it are missing. The status line says when the slides are written and compiled; `slides.tex` then opens in a tab and `slides.pdf` in the PDF Viewer.

## Making the Slides Again After the Notebook Changes
`slides.tex` is written once. Making the slides again reruns the notebook, replaces the outputs and figures that the frames read from files, and compiles the same `slides.tex`, so the edits made to the frames stay. **Style** and **Citation Style**, remembered from the last report or slides, shape only a first draft; each is chosen on a card, a Style card showing a frame of PollisTeX's example slides in that style and a Citation Style card the same citation and references written in that style, and the magnifying glass on a card's picture showing it larger; deleting `slides.tex` gives a new draft in the style chosen. A workflow whose `latex` folder holds `slides.tex` uses that template and its style instead.

## See Also
- [Factsheet](factsheet.md)
- [Export Notebook as LaTeX](../notebookReport/overview.md)
