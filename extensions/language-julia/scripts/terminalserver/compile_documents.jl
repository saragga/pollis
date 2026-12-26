# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Pollis: compiles, at the start of a session, the documents of Help > Documentation from their LaTeX sources (docs/
# of Pollis), with the XeTeX of Tectonic that PollisTeX.jl installs. Run by the Julia extension in a hidden process of
# low priority (pollisDocuments.ts), with the folder of the sources as its argument; the PDFs go to ~/.pollis/documents,
# from where Help opens them. Its own environment, ~/.pollis/documents/julia/vX.Y, gets PollisTeX the first time, and a
# newer one when it is older than STYLES_VERSION; the user's environments are never touched. Tectonic searches
# PollisTeX's styles after a document's folder, so that the drill-downs find \documentclass{pollis}. The sources are
# copied to ~/.pollis/documents/build first: the app's folder may be read-only, and LaTeX's working files and the
# figures built go beside them. Nothing is compiled when the sources, Tectonic and PollisTeX are those of the last
# compile, which ~/.pollis/documents/stamp records. The documents compile a
# group at a time, those of a group side by side: the replication flowchart, a figure of the Tour and the Guide; then
# the Tour and the Guide; then the others. The TeX packages a document uses are downloaded the first time, which on a
# new computer takes a few minutes; after that each document takes seconds. It writes a line of JSON on stdout as it
# goes: {"status": "installing"} while it installs PollisTeX, {"total"} when it starts compiling, {"done", "total",
# "document"} as each document is ready, {"failed"} for one that is not, its log beside where the PDF would be. Beside
# each PDF goes its .labels, the page of each of its headings, which ask_index.jl cuts the document by, and NAME.source/,
# a copy of its sources, which the PDF names as its source for Edit the LaTeX Source in the PDF Viewer
# (document_source.jl).
import Pkg
include(joinpath(@__DIR__, "pollis_registry.jl"))
include(joinpath(@__DIR__, "document_source.jl"))

const SOURCES = abspath(ARGS[1])
const OUTPUT = joinpath(homedir(), ".pollis", "documents")
const BUILD = joinpath(OUTPUT, "build")
const STAMP = joinpath(OUTPUT, "stamp")
const ENVIRONMENT = joinpath(OUTPUT, "julia", "v$(VERSION.major).$(VERSION.minor)")
"""What the documents hold besides their sources, in the stamp: a change compiles them again (2: their source copies)."""
const FORMAT = "2"

"""
A document: its source, relative to docs/, and the name of its PDF in ~/.pollis/documents ("" for a figure). Only those
whose source is in docs/ are compiled: a document written outside Pollis until it is ready keeps its place here.
"""
const GROUPS = filter(!isempty, [filter(((source, _),) -> isfile(joinpath(SOURCES, source)), group) for group in [
	[("workflows/replication_flowchart.tex", "")],
	[("tour/pollis_tour.tex", "pollis-tour.pdf"), ("guide/pollis_guide.tex", "pollis-guide.pdf")],
	[
		("ai-brochure/pollis_ai_brochure.tex", "pollis-ai-brochure.pdf"),
		("ai-guide/pollis_ai_guide.tex", "pollis-ai-guide.pdf"),
		("workflows/workflow_data_packages.tex", "pollis-drilldown-data-packages.pdf"),
		("workflows/workflow_pollis_repl.tex", "pollis-drilldown-pollis-repl.pdf"),
		("workflows/workflow_literature_radar.tex", "pollis-drilldown-literature-radar.pdf"),
		("workflows/workflow_ask_pollis.tex", "pollis-drilldown-ask-pollis.pdf"),
		("workflows/workflow_orchestration.tex", "pollis-drilldown-orchestration.pdf"),
		("workflows/workflow_compilation_lab.tex", "pollis-drilldown-compilation-lab.pdf"),
		("workflows/workflow_simulation_games.tex", "pollis-drilldown-simulation-games.pdf"),
		("workflows/workflow_prediction_challenges.tex", "pollis-drilldown-prediction-challenges.pdf"),
		("workflows/workflow_plotting.tex", "pollis-drilldown-plotting.pdf"),
		("workflows/workflow_customisation.tex", "pollis-drilldown-customisation.pdf"),
		("workflows/workflow_ocr_files.tex", "pollis-drilldown-ocr-files.pdf"),
		("workflows/workflow_localisation.tex", "pollis-drilldown-localisation.pdf"),
		("workflows/workflow_transcription.tex", "pollis-drilldown-transcription.pdf"),
		("workflows/workflow_pollistex.tex", "pollis-drilldown-pollistex.pdf"),
		("workflows/workflow_notebooks.tex", "pollis-drilldown-notebooks.pdf"),
		("workflows/workflow_riemannian_geometry.tex", "pollis-drilldown-riemannian-geometry.pdf"),
		("workflows/workflow_historical_languages.tex", "pollis-drilldown-historical-languages.pdf"),
		("companions/riemann/riemann.tex", "pollis-companion-riemann.pdf"),
		("companions/cambridge1893/cambridge1893.tex", "pollis-companion-cambridge1893.pdf"),
		("companions/nightingale/nightingale.tex", "pollis-companion-nightingale.pdf"),
	],
]])
const DOCUMENTS = [name for group in GROUPS for (_, name) in group if !isempty(name)]

say(line) = (println(line); flush(stdout))

"""
The files the documents are made from, by their paths relative to docs/: their sources, pictures and the fonts of
docs/fonts, which a document loads by its path (fontspec's Path); the package vignettes have their own.
"""
sources() = sort!([relpath(joinpath(dir, file), SOURCES) for (dir, _, files) in walkdir(SOURCES) for file in files
	if splitext(file)[2] in (".tex", ".png", ".jpg", ".pdf", ".otf") && !startswith(relpath(dir, SOURCES), "vignettes")])

Pkg.activate(ENVIRONMENT; io = devnull)
# The first PollisTeX with the class pollis as the drill-downs use it, as compile_vignette.jl: an older one is updated
const STYLES_VERSION = v"0.4.4"
installed = [info for info in values(Pkg.dependencies()) if info.name == "PollisTeX" && info.is_direct_dep]
if isempty(installed)
	say("{\"status\":\"installing\"}")
	add_pollis_registry(Pkg; io = devnull)
	Pkg.add("PollisTeX"; io = devnull)
elseif only(installed).version < STYLES_VERSION
	say("{\"status\":\"installing\"}")
	add_pollis_registry(Pkg; io = devnull)
	Pkg.update("PollisTeX"; io = devnull)
end

using PollisTeX, SHA

const TECTONIC = PollisTeX.tectonic()
# The folder of PollisTeX's styles, searched after the document's own, as PollisTeX.compile does
const STYLES = ["-Z", "search-path=$(PollisTeX.STYLES)"]

# What the documents are made from: the sources, the version of Tectonic and that of PollisTeX, whose styles they use
stamp = let context = SHA.SHA256_CTX()
	SHA.update!(context, codeunits(string(PollisTeX.version())))
	SHA.update!(context, codeunits(string(pkgversion(PollisTeX))))
	SHA.update!(context, codeunits(FORMAT))
	for file in sources()
		SHA.update!(context, codeunits(file))
		SHA.update!(context, read(joinpath(SOURCES, file)))
	end
	bytes2hex(SHA.digest!(context))
end
isfile(STAMP) && readchomp(STAMP) == stamp && all(DOCUMENTS) do name
	isfile(joinpath(OUTPUT, name)) && isdir(joinpath(OUTPUT, splitext(name)[1] * ".source"))
end && exit()

rm(BUILD; force = true, recursive = true)
for file in sources()
	mkpath(dirname(joinpath(BUILD, file)))
	cp(joinpath(SOURCES, file), joinpath(BUILD, file))
end

say("{\"total\":$(length(DOCUMENTS))}")
done = Threads.Atomic{Int}(0)
failed = Threads.Atomic{Int}(0)

"""Compiles `source` in its folder of the build and, for a document, puts its PDF in ~/.pollis/documents."""
function compile(source, name)
	folder = joinpath(BUILD, dirname(source))
	file = basename(source)
	if isempty(name)
		success(pipeline(Cmd(`$TECTONIC --keep-logs $STYLES $file`; dir = folder); stdout = devnull, stderr = devnull))
		return
	end
	# The PDF names the copy of its sources as its source, and Tectonic lists the files it reads for the copy
	source_copy = joinpath(OUTPUT, splitext(name)[1] * ".source")
	original = read(joinpath(SOURCES, source), String)
	write(joinpath(folder, file), source_docinfo(joinpath(source_copy, file)) * original)
	rules = splitext(file)[1] * ".deps"
	ok = success(pipeline(Cmd(`$TECTONIC --keep-logs $STYLES --makefile-rules $rules $file`; dir = folder); stdout = devnull, stderr = devnull))
	if ok
		save_source(folder, file, original, joinpath(folder, rules), source_copy)
		# Copied beside it, then moved, so that Help never opens half a PDF
		partial = joinpath(OUTPUT, name * ".partial")
		cp(joinpath(folder, splitext(file)[1] * ".pdf"), partial; force = true)
		mv(partial, joinpath(OUTPUT, name); force = true)
		# The page of each heading (docs/ask_labels.tex), for ask_index.jl
		labels = joinpath(folder, splitext(file)[1] * ".labels")
		isfile(labels) && cp(labels, joinpath(OUTPUT, splitext(name)[1] * ".labels"); force = true)
		say("{\"done\":$(Threads.atomic_add!(done, 1) + 1),\"total\":$(length(DOCUMENTS)),\"document\":\"$name\"}")
	else
		Threads.atomic_add!(failed, 1)
		log = joinpath(folder, splitext(file)[1] * ".log")
		isfile(log) && cp(log, joinpath(OUTPUT, splitext(name)[1] * ".log"); force = true)
		say("{\"failed\":\"$name\"}")
	end
end

for group in GROUPS
	# Tectonic is a process of its own, so tasks are enough to compile a group side by side
	@sync for (source, name) in group
		@async compile(source, name)
	end
end

failed[] == 0 && write(STAMP, stamp)
