# LaTeX Tools

**Notice:** This extension is bundled with Pollis. It can be disabled but not uninstalled.

## Features

The **LaTeX** view appears in the second group of the activity bar once a LaTeX file (`.tex`) is opened, and opens in the secondary side bar, on the right.

- **Commands**
  - **New LaTeX Document** (also in the **File** menu): an empty document, or an article, report, book, thesis or slides from a template of PollisTeX.
  - **Build LaTeX Project**: compiles the document with PollisTeX (Tectonic) in the Julia REPL and opens its PDF.
  - **View LaTeX PDF**: opens the PDF.
  - **SyncTeX from Cursor** (Cmd+Alt+J or Ctrl+Alt+J): marks in the PDF the cursor's line. A Cmd or Ctrl click in the PDF goes back to the source.
  - **Character Foundry...**: a character the document's font lacks, given by its Unicode code point, set in a font that draws it.
- **Structure**: the parts, chapters, sections, figures, tables and files of the document. A click goes to the line. The same structure fills the **Outline** view and the breadcrumbs.
- **Symbols**: mathematics, historical and modern scripts, accents and phonetic symbols, music and the document's own characters, each group with a search box and its sections listed. A click puts the symbol at the cursor and adds the packages and fonts it needs to the preamble.

A document split into files names its root on a first line, `% !TEX root = main.tex`, and the commands then work on the root.
