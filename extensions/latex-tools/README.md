# LaTeX Tools

**Notice:** This extension is bundled with Pollis. It can be disabled, not uninstalled.

## Features

The **LaTeX** view is in the secondary side bar.

- **Commands**
  - **Templates** (**New LaTeX Document** in the **File** menu): an empty document, or an article, report, book, thesis or slides of PollisTeX, chosen by its picture. **Reference Styles...** sets how it, or the open document, cites.
  - **Build LaTeX Project**: compiles the document with PollisTeX (Tectonic) and opens its PDF.
  - **Clean Up Auxiliary Files**: moves the files that LaTeX leaves beside the document, such as its `.log`, to the bin.
  - **View LaTeX PDF**: opens the PDF.
  - **SyncTeX from Cursor** (Cmd+Alt+J or Ctrl+Alt+J): marks in the PDF the cursor's line; a Cmd or Ctrl click in the PDF goes back.
- **Structure**: the parts, chapters, sections, figures, tables and files of the document. A click goes to the line; it also fills the **Outline**.
- **References**: works missing, cited and not cited. **Add from Library...** cites a work of Pollis' library or your own. Inside `\citet{` keys are suggested, and a key shows its work on hover.
- **Symbols**: mathematics (the Math Symbols of [LaTeX Workshop](https://github.com/James-Yu/LaTeX-Workshop), MIT licence), historical and modern scripts, phonetics, music and the document's own characters. A click puts the symbol at the cursor, or in a new document, with the packages and fonts it needs; **Search Symbols**, in the title bar, looks in every group.
  - **Character Foundry...**: a character the font lacks, in a font that draws it.

A document split into files names its root on a first line, `% !TEX root = main.tex`.
