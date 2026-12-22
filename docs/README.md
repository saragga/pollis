# Pollis documents

The LaTeX sources of the documents in Help > Documentation. Pollis ships these sources, not the PDFs: when the Julia REPL starts, the Julia extension compiles them with XeTeX (Tectonic, from PollisTeX.jl) into `~/.pollis/documents`, where Help opens them (`extensions/language-julia/scripts/terminalserver/compile_documents.jl`). Tectonic finds PollisTeX's styles, which Pollis passes to it. To see a change, build with `julia -e 'using PollisTeX; compile("FILE.tex")'` (PollisTeX 0.4.4 or newer) in the document's folder, or with `tectonic` for the other documents; Pollis compiles it again at its next start.

| Source | Compiled as |
|---|---|
| `tour/pollis_tour.tex` | `pollis-tour.pdf` (A Tour of Pollis) |
| `guide/pollis_guide.tex` | `pollis-guide.pdf` (The Pollis Guide) |

`fonts/` holds the fonts the documents load by file that Tectonic's TeX bundle does not have, each with its licence: `Junicode-Regular.otf` (Junicode 2.226, SIL Open Font License), for the characters of medieval manuscripts, loaded with `\newfontfamily\junicode{Junicode-Regular.otf}[Path={../fonts/}]`; and `PollisMedievalSupplement-Regular.otf` (SIL Open Font License), the characters of CATMuS Medieval's alphabet that Junicode lacks, built from Junicode's outlines. Pollis ships them with the sources. `fonts/source/pollis_medieval_supplement.py` builds the supplement with FontForge (`fontforge -lang=py -script docs/fonts/source/pollis_medieval_supplement.py`), both its `.otf` here and its `.woff2` for the Transcription page.

`code_caret.tex`, input in the preamble of the Tour, the Guide and the replication flowchart after `ask_labels.tex`, keeps code in Latin Modern Mono but for its flat caret: a `^` in the typewriter font is set in Inconsolata's caret (from Tectonic's bundle), in Latin Modern Mono's width, so columns stay aligned. Documents set in PollisTeX's class `pollis` take the same block from PollisTeX's styles.

`workflows/replication_flowchart.pdf`, a figure of the Tour and the Guide, is not kept here either: it is built from `replication_flowchart.tex` before them.
