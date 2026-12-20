# LaTeX Tools

**Notice:** This extension is bundled with Pollis. It can be disabled but not uninstalled.

## Features

The **LaTeX** view of the activity bar appears once a LaTeX file (`.tex`) is opened.

- **Commands**
  - **Build LaTeX Project**: saves the open files and compiles the document with PollisTeX, which runs Tectonic, in the Julia REPL, as Compile LaTeX does; the PDF opens beside the source when it is written. PollisTeX finds its own classes (`pollis.cls`) and `pollis.bib`.
  - **View LaTeX PDF**: opens the document's PDF in the PDF Viewer, beside the source.
- **Structure**: the parts, chapters, sections and lower divisions of the document, numbered as LaTeX numbers them (letters after `\appendix`, none in the back matter or for starred commands), and its figures and tables with their captions. The files brought in with `\input`, `\include` and `\subfile` are read in their place. A click goes to the line; the structure follows the edits as they are typed.

The same structure fills the **Outline** view and the breadcrumbs of a `.tex` file.

A file of a document split into several files names its root on one of its first lines, `% !TEX root = main.tex`: the commands and the structure then work on the root.
