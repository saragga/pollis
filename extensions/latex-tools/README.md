# LaTeX Tools

**Notice:** This extension is bundled with Pollis. It can be disabled but not uninstalled.

## Features

The **LaTeX** view appears in the second group of the activity bar once a LaTeX file (`.tex`) is opened, and opens in the secondary side bar, on the right.

- **Commands**
  - **New LaTeX Document...** (also in **File > New File...**): an article or slides from a template of PollisTeX, in the style and citation style chosen, with a `.bib` file and a figure.
  - **Build LaTeX Project**: compiles the document with PollisTeX (Tectonic) in the Julia REPL, as Compile LaTeX does, and opens its PDF beside the source.
  - **View LaTeX PDF**: opens the PDF in the PDF Viewer.
  - **SyncTeX from Cursor** (Cmd+Alt+J or Ctrl+Alt+J): marks in the PDF the place of the cursor's line. A Cmd or Ctrl click in the PDF goes back to the source.
- **Structure**: the parts, chapters, sections, figures and tables of the document and the files it brings in. A click goes to the line. The same structure fills the **Outline** view and the breadcrumbs.
- **Symbols**: mathematics, historical scripts (hieroglyphs, Linear A and B, Cypriot, archaic Greek), modern scripts, accents and phonetic symbols, and music. A click puts the symbol at the cursor and adds the packages and fonts it needs to the preamble.

A document split into files names its root on a first line, `% !TEX root = main.tex`, and the commands then work on the root.
