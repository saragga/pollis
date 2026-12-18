# Pollis documents

The LaTeX sources of the documents in Help > Documentation. Pollis ships these sources, not the PDFs: when the Julia REPL starts, the Julia extension compiles them with XeTeX (Tectonic, from PollisTeX.jl) into `~/.pollis/documents`, where Help opens them (`extensions/language-julia/scripts/terminalserver/compile_documents.jl`). The drill-downs are set in PollisTeX's class `pollis` (`\documentclass{pollis}`), with what they add to it in `workflows/workflow_style.tex`; Tectonic finds the class in PollisTeX's styles, which Pollis passes to it. To see a change, build with `julia -e 'using PollisTeX; compile("FILE.tex")'` (PollisTeX 0.4.4 or newer) in the document's folder, or with `tectonic` for the other documents; Pollis compiles it again at its next start.

| Source | Compiled as |
|---|---|
| `tour/pollis_tour.tex` | `pollis-tour.pdf` (A Tour of Pollis) |
| `guide/pollis_guide.tex` | `pollis-guide.pdf` (The Pollis Guide) |
| `ai-brochure/pollis_ai_brochure.tex` | `pollis-ai-brochure.pdf` (A Tour of Pollis AI+) |
| `ai-guide/pollis_ai_guide.tex` | `pollis-ai-guide.pdf` (The Pollis AI+ Guide) |
| `workflows/workflow_data_packages.tex` | `pollis-drilldown-data-packages.pdf` (Drill-down: Data Packages and Databases) |
| `workflows/workflow_pollis_repl.tex` | `pollis-drilldown-pollis-repl.pdf` (Drill-down: Pollis REPL) |
| `workflows/workflow_literature_radar.tex` | `pollis-drilldown-literature-radar.pdf` (Drill-down: Literature Radar) |
| `workflows/workflow_ask_pollis.tex` | `pollis-drilldown-ask-pollis.pdf` (Drill-down: Ask Pollis) |
| `workflows/workflow_orchestration.tex` | `pollis-drilldown-orchestration.pdf` (Drill-down: Orchestration) |
| `workflows/workflow_compilation_lab.tex` | `pollis-drilldown-compilation-lab.pdf` (Drill-down: Compilation Lab) |
| `workflows/workflow_simulation_games.tex` | `pollis-drilldown-simulation-games.pdf` (Drill-down: Simulation Games) |
| `workflows/workflow_prediction_challenges.tex` | `pollis-drilldown-prediction-challenges.pdf` (Drill-down: Prediction Challenges) |
| `workflows/workflow_plotting.tex` | `pollis-drilldown-plotting.pdf` (Drill-down: Plotting) |
| `workflows/workflow_customisation.tex` | `pollis-drilldown-customisation.pdf` (Drill-down: Customisation) |
| `workflows/workflow_ocr_files.tex` | `pollis-drilldown-ocr-files.pdf` (Drill-down: OCR Files and Snippets, a draft) |
| `workflows/workflow_localisation.tex` | `pollis-drilldown-localisation.pdf` (Drill-down: Localisation, a draft) |
| `workflows/workflow_transcription.tex` | `pollis-drilldown-transcription.pdf` (Drill-down: Automatic Transcription) |
| `workflows/workflow_pollistex.tex` | `pollis-drilldown-pollistex.pdf` (Drill-down: PollisTeX and Tectonic) |
| `workflows/workflow_notebooks.tex` | `pollis-drilldown-notebooks.pdf` (Drill-down: Notebooks) |
| `workflows/workflow_riemannian_geometry.tex` | `pollis-drilldown-riemannian-geometry.pdf` (Drill-down: Riemannian Geometry) |
| `companions/riemann/riemann.tex` | `pollis-companion-riemann.pdf` (The Shape of Space: A Companion to Bernhard Riemann) |
| `companions/cambridge1893/cambridge1893.tex` | `pollis-companion-cambridge1893.pdf` (The Number of the Muses: A Companion to the Cambridge Jubilee of 1893) |
| `companions/nightingale/nightingale.tex` | `pollis-companion-nightingale.pdf` (The Song of the Nightingale: From Boccaccio to Shakespeare) |

`fonts/` holds the fonts the documents load by file that Tectonic's TeX bundle does not have, each with its licence: `Junicode-Regular.otf` (Junicode 2.226, SIL Open Font License), for the characters of medieval manuscripts in the Automatic Transcription drill-down, loaded with `\newfontfamily\junicode{Junicode-Regular.otf}[Path={../fonts/}]`; and `PollisMedievalSupplement-Regular.otf` (SIL Open Font License), the characters of CATMuS Medieval's alphabet that Junicode lacks, built from Junicode's outlines. Pollis ships them with the sources. `fonts/source/pollis_medieval_supplement.py` builds the supplement with FontForge (`fontforge -lang=py -script docs/fonts/source/pollis_medieval_supplement.py`), both its `.otf` here and its `.woff2` for the Transcription page.

`code_caret.tex`, input in the preamble of the Tour, the Guide, the AI Guide, the AI brochure and the replication flowchart after `ask_labels.tex`, keeps code in Latin Modern Mono but for its flat caret: a `^` in the typewriter font is set in Inconsolata's caret (from Tectonic's bundle), in Latin Modern Mono's width, so columns stay aligned. The drill-downs and the package vignettes take the same block from PollisTeX's styles, as a package cannot input a file of Pollis.

`workflows/replication_flowchart.pdf`, a figure of the Tour and the Guide, is not kept here either: it is built from `replication_flowchart.tex` before them.

## Companions

`companions/` holds the Companions of Help > Documentation > Companions: books on one subject of several topics, or on one episode, each idea followed from its sources to the present, with a Julia lab for each chapter. Each is in a folder of its own, `companions/<name>/`, set in `companion_style.tex`, with its labs, Jupyter notebooks, in `labs/`. The Shape of Space: A Companion to Bernhard Riemann has Chapters 1 to 7, an Appendix of sources and the labs of Chapters 2 to 7. The Number of the Muses: A Companion to the Cambridge Jubilee of 1893, on the two days of June 1893 when Cambridge made four composers Doctors of Music, has Chapters 1 to 6, an Appendix of sources and the labs of Chapters 1 to 6. The Song of the Nightingale: From Boccaccio to Shakespeare, on the nightingale's song as the lovers' alibi in Boccaccio's Decameron V.4 and as the sign of their parting in Romeo and Juliet 3.5, has its Introduction, the outline of its eight chapters and the alba, the dawn song, in Chapters 2 and 7.

## Package vignettes

`vignettes/` holds the LaTeX sources of the package vignettes in Help > Documentation > Method Package Vignettes, all set in PollisTeX's class `pollis` (`\documentclass{pollis}`), as the write-vignette skill's template is. Copy `<Package>.tex` (and any images, in a `resources/` folder) to `src/vs/workbench/contrib/compose/browser/media/methods/<Package>/vignette/`, from which Package and Publish copies them into the published package. Packages carry no PDF: Help > Documentation > Method Package Vignettes compiles a vignette with PollisTeX (XeTeX, as for every Pollis document) the first time it is opened. To check one here, build it with `julia -e 'using PollisTeX; compile("<Package>.tex")'` (PollisTeX 0.4.4 or newer); the PDF is git-ignored. LSTNet's also needs `divergence.tex` and `fluxarchitectures.tex`, which it inputs.

`dp_event_studies.tex` is the draft vignette of EventStudies.jl (Domain Packages), not shipped yet.
