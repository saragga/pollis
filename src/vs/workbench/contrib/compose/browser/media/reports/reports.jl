# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Compose > Reports without a coding agent: a notebook as a LaTeX report or slides, in a style of PollisTeX
# (\documentclass{pollis} or {pollisslides}); and the slides of a Time Arrow panel, in a style of PollisTeX (panel_slides).
# Pollis includes this file in its Julia REPL and calls PollisReports.make(notebook, folder, kind).
#
# With a template (a workflow's latex/ folder: report.tex or slides.tex, references.bib and make.jl), its
# files are copied to the folder and make.jl runs there, writing the figures and tables the template uses.
# Without one, the notebook's code cells run in order and each cell's printed output and figure are saved
# (outputs/cellN.txt, figures/cellN.pdf); the .tex is a draft of the markdown cells with those outputs.
# Either way the .tex is written only when the folder has none, so a re-export refreshes the numbers and
# keeps the user's edits, and notebook.md, the notebook as short Markdown, is written for Polish with Agent.

module PollisReports

import Dates, JSON, PollisTeX, REPL
using Markdown

export make, panel_slides

"""The printed output kept of a cell, in characters."""
const MAX_OUTPUT = 20_000

"""A cell of the notebook, with what running it gave."""
mutable struct Cell
	kind::Symbol
	source::String
	output::String
	figure::Bool
end

"""
	make(notebook, folder, kind; template = nothing, library = nothing, style = "pollis", citations = "pollis")

Writes `kind.tex` (`:report` or `:slides`) for `notebook` in `folder` and compiles it with PollisTeX. With
`template`, a folder holding `kind.tex` and its `make.jl`, those are used instead of a draft. `library` is the folder
of pollis.bib, so that `\\bibliography{pollis}` finds it. A draft is in the style `style` of PollisTeX, with the
citation style `citations`: `\\documentclass[style=NAME, citations=NAME]{pollis}`, or `{pollisslides}` for slides.
"""
function make(notebook::AbstractString, folder::AbstractString, kind::Symbol; template = nothing, library = nothing,
		style::AbstractString = "pollis", citations::AbstractString = "pollis")
	mkpath(folder)
	tex = joinpath(folder, "$kind.tex")
	data = JSON.parsefile(notebook)
	cells = [Cell(Symbol(c["cell_type"]), source(c["source"]), "", false) for c in data["cells"]]
	metadata = get(get(data, "metadata", Dict()), "pollis", Dict())
	front = front_matter(get(data, "metadata", Dict()), style, citations)
	if template !== nothing && isfile(joinpath(template, "$kind.tex"))
		for file in readdir(template)
			target = joinpath(folder, file)
			isfile(joinpath(template, file)) && !isfile(target) && cp(joinpath(template, file), target)
		end
		script = joinpath(folder, "make.jl")
		isfile(script) && run_in_notebook_folder(notebook) do m
			Base.include(m, script)
		end
	else
		isfile(tex) || isfile(joinpath(PollisTeX.STYLES, "pollis.cls")) ||
			error("This PollisTeX has no styles: update it (] up PollisTeX), restart the Julia REPL and export again.")
		run_cells!(cells, notebook, folder)
		isfile(tex) || write(tex, kind === :slides ? slides(cells, front) : report(cells, front))
	end
	write(joinpath(folder, "notebook.md"), lean(cells, metadata, notebook))
	return compile(tex, library)
end

"""
	compile(tex, library)

Compiles `tex` with PollisTeX, with `library` (the folder of pollis.bib) on Tectonic's search path; a PollisTeX older
than its `searchpath` keyword compiles without it.
"""
function compile(tex::AbstractString, library)
	if library === nothing || !hasmethod(PollisTeX.compile, Tuple{String}, (:searchpath,))
		return PollisTeX.compile(tex)
	end
	return PollisTeX.compile(tex; searchpath = [library])
end

source(s) = s isa AbstractVector ? join(s) : string(s)

"""Runs `f` on a new module, as the notebook's kernel would, in the notebook's folder; plots draw no window."""
function run_in_notebook_folder(f, notebook)
	m = Module(:Notebook)
	isdefined(Main, :Pollis) && Core.eval(m, :(const Pollis = $(Main.Pollis)))
	Core.eval(m, :(include(path) = Base.include($m, path)))
	Core.eval(m, :(eval(x) = Core.eval($m, x)))
	withenv("GKSwstype" => "100") do
		cd(() -> f(m), dirname(abspath(notebook)))
	end
end

"""Runs the code cells in order, keeping what each prints and its figure; stops at the first error."""
function run_cells!(cells, notebook, folder)
	mkpath(joinpath(folder, "outputs"))
	mkpath(joinpath(folder, "figures"))
	run_in_notebook_folder(notebook) do m
		for (i, cell) in enumerate(cells)
			cell.kind === :code || continue
			printed = tempname()
			value = nothing
			failed = false
			open(printed, "w") do io
				redirect_stdout(io) do
					try
						value = Base.include_string(m, cell.source, "cell $i")
					catch error
						print(io, "ERROR: ", sprint(showerror, error))
						failed = true
					end
				end
			end
			output = read(printed, String)
			rm(printed)
			if !failed && value !== nothing && !REPL.ends_with_semicolon(cell.source)
				# the cell's packages loaded after this function was compiled: invokelatest finds their show methods
				if Base.invokelatest(showable, MIME"application/pdf"(), value) && !(value isa AbstractString)
					open(io -> Base.invokelatest(show, io, MIME"application/pdf"(), value), joinpath(folder, "figures", "cell$i.pdf"), "w")
					cell.figure = true
				else
					text = sprint((io, x) -> Base.invokelatest(show, IOContext(io, :limit => true, :displaysize => (40, 100)), MIME"text/plain"(), x), value)
					output *= (isempty(output) || endswith(output, '\n') ? "" : "\n") * text
				end
			end
			length(output) > MAX_OUTPUT && (output = first(output, MAX_OUTPUT) * "\n...")
			cell.output = rstrip(output)
			isempty(cell.output) || write(joinpath(folder, "outputs", "cell$i.txt"), cell.output * "\n")
			if failed
				@warn "Cell $i of the notebook failed, so the later cells were not run." output
				break
			end
		end
	end
end

# ------------------------------------------------------------------ Markdown to LaTeX

const SPECIAL = Dict('\\' => "\\textbackslash{}", '{' => "\\{", '}' => "\\}", '$' => "\\\$", '&' => "\\&", '#' => "\\#",
	'%' => "\\%", '_' => "\\_", '^' => "\\^{}", '~' => "\\~{}")

escape(s::AbstractString) = join(get(SPECIAL, c, string(c)) for c in s)

"""Parses a markdown cell, with `\$\$ ... \$\$` blocks as display math."""
parse_markdown(s) = Markdown.parse(replace(s, r"\$\$(?<math>.+?)\$\$"s => s"\n```math\n\g<math>\n```\n"))

inline(x::AbstractString) = escape(x)
inline(x::AbstractVector) = join(inline.(x))
inline(x::Markdown.Bold) = "\\textbf{$(inline(x.text))}"
inline(x::Markdown.Italic) = "\\emph{$(inline(x.text))}"
inline(x::Markdown.Code) = "\\texttt{$(escape(x.code))}"
inline(x::Markdown.Link) = "\\href{$(replace(x.url, r"[%#]" => s"\\\0"))}{$(inline(x.text))}"
inline(x::Markdown.LaTeX) = "\$$(x.formula)\$"
inline(x::Markdown.Image) = escape(x.alt)
inline(::Markdown.LineBreak) = "\\\\\n"
inline(x) = escape(string(x))

"""The LaTeX of a markdown block; `section` gives the command of a heading's level."""
block(x::Markdown.Paragraph, section) = inline(x.content) * "\n\n"
block(x::Markdown.Header{l}, section) where {l} = section(l, inline(x.text))
block(x::Markdown.Code, section) = x.language == "math" ? "\\[\n$(x.code)\n\\]\n\n" : "\\begin{Verbatim}[fontsize=\\small]\n$(x.code)\n\\end{Verbatim}\n\n"
block(x::Markdown.LaTeX, section) = "\\[\n$(x.formula)\n\\]\n\n"
block(x::Markdown.BlockQuote, section) = "\\begin{quote}\n$(blocks(x.content, section))\\end{quote}\n\n"
block(::Markdown.HorizontalRule, section) = "\\medskip\\hrule\\medskip\n\n"
block(x::Markdown.Admonition, section) = "\\paragraph*{$(escape(x.title))} $(blocks(x.content, section))"
function block(x::Markdown.List, section)
	env = x.ordered >= 0 ? "enumerate" : "itemize"
	items = join("\\item " * rstrip(blocks(item, section)) * "\n" for item in x.items)
	"\\begin{$env}\n$items\\end{$env}\n\n"
end
function block(x::Markdown.Table, section)
	rows = [join(inline.(row), " & ") * " \\\\" for row in x.rows]
	columns = join(a === :r ? "r" : a === :c ? "c" : "l" for a in x.align)
	"\\begin{center}\n\\begin{tabular}{$columns}\n\\toprule\n$(rows[1])\n\\midrule\n$(join(rows[2:end], "\n"))\n\\bottomrule\n\\end{tabular}\n\\end{center}\n\n"
end
block(x, section) = escape(string(x)) * "\n\n"

blocks(content, section) = join(block(x, section) for x in content)

"""The notebook's title: its first `# ` heading, which is taken out of the cell."""
function title!(cells)
	for cell in cells
		cell.kind === :markdown || continue
		m = match(r"^\s*#\s+(?<title>[^\n]+)\n?"s, cell.source)
		m === nothing && return ""
		cell.source = cell.source[length(m.match)+1:end]
		return inline(parse_markdown(m[:title]).content[1].content)
	end
	return ""
end

output_tex(i, cell, size) = "\\VerbatimInput[fontsize=\\$size, frame=leftline, framerule=0.4pt, rulecolor=\\color{gray}]{outputs/cell$i.txt}\n\n"

"""
What a draft's preamble takes from the notebook and from the choices of the user: the style and citation style of
PollisTeX, the authors of the notebook's metadata (Jupyter's `authors`, each with its `name`), and today's date.
"""
function front_matter(notebook_metadata, style, citations)
	authors = [string(a["name"]) for a in get(notebook_metadata, "authors", []) if a isa AbstractDict && haskey(a, "name")]
	return (; style, citations, authors = join(escape.(authors), ", "), date = Dates.format(Dates.today(), "d U yyyy"))
end

"""A draft report: the markdown cells, the printed outputs and the figures, without the code."""
function report(cells, front)
	cells = deepcopy(cells)
	title = title!(cells)
	section(l, text) = l <= 2 ? "\\section*{$text}\n\n" : l == 3 ? "\\subsection*{$text}\n\n" : "\\paragraph*{$text}\n"
	body = IOBuffer()
	abstract = true
	for (i, cell) in enumerate(cells)
		if cell.kind === :markdown
			content = parse_markdown(cell.source).content
			if abstract && !isempty(content) && content[1] isa Markdown.Paragraph
				# the paragraph after the title is the abstract
				print(body, "\\begin{abstract}\n", rstrip(block(content[1], section)), "\n\\end{abstract}\n\n")
				content = content[2:end]
			end
			print(body, blocks(content, section))
			abstract = false
		elseif cell.kind === :code
			isempty(cell.output) || print(body, output_tex(i, cell, "footnotesize"))
			cell.figure && print(body, "\\begin{figure}[htbp]\n\\centering\n\\includegraphics[width=0.9\\linewidth]{figures/cell$i.pdf}\n\\end{figure}\n\n")
		end
	end
	"""
	% A draft written by Pollis from the notebook: edit it, then compile with the run button above. The style and the
	% citation style are PollisTeX's: PollisTeX.styles() and PollisTeX.citations() list the others.
	\\documentclass[style=$(front.style), citations=$(front.citations)]{pollis}
	\\usepackage{fancyvrb}
	\\title{$title}
	\\author{$(front.authors)}
	\\date{$(front.date)}

	\\begin{document}
	\\maketitle

	$(String(take!(body)))\\end{document}
	"""
end

"""Draft slides: a frame for each heading's text, and one for each output and each figure."""
function slides(cells, front)
	cells = deepcopy(cells)
	title = title!(cells)
	frames = IOBuffer()
	heading = title
	# A figure fills its frame, which does not break: a frame that may break would put it on a second one
	function frame(content; fragile = false, breaks = true)
		options = join(filter(!isempty, [fragile ? "fragile" : "", breaks ? "allowframebreaks" : ""]), ", ")
		print(frames, "\\begin{frame}", isempty(options) ? "" : "[$options]", "{$heading}\n\\small\n", rstrip(content), "\n\\end{frame}\n\n")
	end
	for (i, cell) in enumerate(cells)
		if cell.kind === :markdown
			text = IOBuffer()
			for x in parse_markdown(cell.source).content
				if x isa Markdown.Header
					position(text) > 0 && frame(String(take!(text)))
					heading = inline(x.text)
				else
					print(text, block(x, (l, t) -> "\\textbf{$t}\n\n"))
				end
			end
			position(text) > 0 && frame(String(take!(text)))
		elseif cell.kind === :code
			isempty(cell.output) || frame(output_tex(i, cell, "tiny"); fragile = true)
			cell.figure && frame("\\centering\n\\includegraphics[width=\\linewidth, height=0.7\\textheight, keepaspectratio]{figures/cell$i.pdf}"; breaks = false)
		end
	end
	"""
	% Draft slides written by Pollis from the notebook: edit them, then compile with the run button above. The style and
	% the citation style are PollisTeX's: PollisTeX.styles() and PollisTeX.citations() list the others.
	\\documentclass[style=$(front.style), citations=$(front.citations)]{pollisslides}
	\\title{$title}
	\\author{$(front.authors)}
	\\date{$(front.date)}

	\\begin{document}
	\\begin{frame}[plain,c]
	\\titlepage
	\\end{frame}

	$(String(take!(frames)))\\end{document}
	"""
end

# ------------------------------------------------------------------ slides of a Time Arrow panel

"""
What a frame of each style of PollisTeX's slides holds: the characters of a line of code and of a line of text, and the
height below the frame's title, in points.
"""
const SLIDE_SIZES = Dict(
	"pollis" => (code = 70, text = 95, height = 165),
	"tufte" => (code = 64, text = 80, height = 154),
	"classic" => (code = 78, text = 88, height = 151),
	"discreet" => (code = 75, text = 88, height = 154))

"""The height of a line of code, of a line of text, and of the box around the code with the space above it, in points."""
const CODE_LINE = 11
const TEXT_LINE = 13
const CODE_BOX = 18

"""The characters of a line of a frame's title, and the height of each line of it after the first, in points."""
const TITLE_CHARS = 48
const TITLE_LINE = 20

"""
The lines of `code` no longer than `width` characters: a longer line goes on in the next, four spaces further in,
broken after its last space in reach, or at the width when that space is in its first half.
"""
function wrap_code(code::AbstractString, width::Integer)
	lines = String[]
	for source in split(replace(rstrip(code), '\t' => "    "), '\n')
		line = rstrip(source)
		indent = min(length(line) - length(lstrip(line)), width ÷ 2) + 4
		while length(line) > width
			chars = collect(line)
			space = findlast(==(' '), chars[1:width])
			cut = space === nothing || space < width ÷ 2 ? width : space
			push!(lines, rstrip(String(chars[1:cut])))
			line = " "^indent * lstrip(String(chars[cut+1:end]))
		end
		push!(lines, line)
	end
	return lines
end

"""How high the markdown blocks `content` are set in a frame, in points, with `chars` characters to a line."""
function text_height(content, chars)
	lines(x) = max(1, ceil(Int, length(sprint(Markdown.plain, Markdown.MD(x))) / chars))
	height = 0
	for x in content
		height += if x isa Markdown.Paragraph
			lines(x) * TEXT_LINE + 3
		elseif x isa Markdown.List
			# each item with the space between items, and the space a list leaves above and below it
			sum(lines(item) * TEXT_LINE + 6 for item in x.items; init = 0) + 8
		elseif x isa Markdown.Code
			(count('\n', x.code) + 1) * CODE_LINE + CODE_BOX
		else
			2 * TEXT_LINE
		end
	end
	return height
end

"""A frame of the slides, its title and kicker (the line above the title) escaped; `body` is LaTeX."""
function slide_frame(io, title, kicker, body; fragile = false, breaks = false)
	options = join(filter(!isempty, [fragile ? "fragile" : "", breaks ? "allowframebreaks" : ""]), ",")
	print(io, "\\begin{frame}", isempty(options) ? "" : "[$options]", "{", escape(title), "}\n")
	isempty(kicker) || print(io, "\\framesubtitle{", escape(kicker), "}\n")
	print(io, "\\small\n", rstrip(body), "\n\\end{frame}\n\n")
end

codebox(lines) = "\\begin{codebox}\n\\begin{Verbatim}\n$(join(lines, '\n'))\n\\end{Verbatim}\n\\end{codebox}\n"

"""A markdown text of the panel in LaTeX: a heading in it is set in bold."""
slide_text(markdown) = blocks(parse_markdown(markdown).content, (l, t) -> "\\textbf{$t}\n\n")

"""A list in LaTeX: each entry its name in bold, then its text, if it has one."""
function slide_list(entries)
	isempty(entries) && return ""
	items = join("\\item \\textbf{$(name)}$(isempty(strip(text)) ? "" : "\\enspace " * rstrip(text))\n" for (name, text) in entries)
	return "\\begin{itemize}\n$items\\end{itemize}\n"
end

"""
A reference of the panel that pollis.bib does not have, as an entry of slides.bib: its authors as they are written,
its title, year and journal, and its DOI or link.
"""
function bib_entry(key, reference)
	field(name, value) = isempty(value) ? "" : ",\n  $name = {$value}"
	value(name) = string(something(get(reference, name, nothing), ""))
	journal = value("journal")
	doi = value("doi")
	url = isempty(doi) && !occursin(r"[%#{}\\]", value("url")) ? value("url") : ""
	kind = isempty(journal) ? "misc" : "article"
	return "@$kind{$key" * field("author", "{$(escape(value("authors")))}") * field("title", escape(value("title"))) *
		field("year", escape(value("year"))) * field("journal", escape(journal)) * field("doi", doi) * field("url", url) * "\n}\n"
end

"""
	panel_slides(deck, folder; library = nothing)

Writes slides.tex in `folder`, beamer slides of a Time Arrow panel in a style of PollisTeX, from `deck`, a JSON file
that Pollis writes: the panel's title and introduction; each step and sub-step the page showed, with its text and
its code as its box showed it; the Next Steps it offered, its Learn More and its references; the style, the citation
style and the headings, in the language of Pollis. A title frame, then an overview, a frame for each part, each step
on a frame of its own (with frames of its code after it when the two do not fit on one), the groups of Next Steps,
Learn More and the references. The references that pollis.bib, in the folder `library`, does not have go in
slides.bib. When the chat model the user chose shortened the text of a step, a comment above its frame says so;
when the text it wrote failed a check, the comment says which, and the frame has the whole text. slides.tex is
written again each time, then compiled with PollisTeX.
"""
function panel_slides(deck::AbstractString, folder::AbstractString; library = nothing)
	isfile(joinpath(PollisTeX.STYLES, "pollisslides.cls")) ||
		error("This PollisTeX has no slides: update it (] up PollisTeX), restart the Julia REPL and make the slides again.")
	data = JSON.parsefile(deck)
	style = string(get(data, "style", "pollis"))
	size = get(SLIDE_SIZES, style, SLIDE_SIZES["pollis"])
	words = data["headings"]
	io = IOBuffer()

	steps = data["steps"]
	# The model that shortened the text, by the name the user chose it by
	model = string(get(data, "shortenedWith", get(data, "shortenedBy", "")))
	overview = slide_text(get(data, "intro", ""))
	listed = [(escape(step["number"]), escape(step["title"])) for step in steps if !step["substep"]]
	if !isempty(listed)
		overview *= "\\begin{itemize}\n" * join("\\item[\\textbf{$number}] $title\n" for (number, title) in listed) * "\\end{itemize}\n"
	end
	slide_frame(io, words["overview"], "", overview; breaks = true)

	for step in steps
		part = something(get(step, "part", nothing), "")
		isempty(part) || print(io, "\\partframe{", escape(part), "}\n\n")
		# Whether the model shortened the step's text, or the text it wrote failed a check
		if haskey(step, "kept")
			print(io, "% $(step["label"]): the whole text, since the text $model shortened failed a check: $(step["kept"])\n")
		elseif haskey(step, "full")
			print(io, "% $(step["label"]): the text shortened by $model; deck.json has the whole text\n")
		end
		content = parse_markdown(step["text"]).content
		text = blocks(content, (l, t) -> "\\textbf{$t}\n\n")
		code = isempty(strip(something(step["code"], ""))) ? String[] : wrap_code(step["code"], size.code)
		# A title too long for a line takes the height of its other lines from the frame
		room = size.height - (cld(length(step["title"]), TITLE_CHARS) - 1) * TITLE_LINE
		# Text alone goes on over as many frames as it needs; text and code share a frame when they fit on it
		if isempty(code)
			slide_frame(io, step["title"], step["label"], text; fragile = true, breaks = true)
			continue
		elseif text_height(content, size.text) + length(code) * CODE_LINE + CODE_BOX <= room
			slide_frame(io, step["title"], step["label"], text * codebox(code); fragile = true)
			continue
		end
		isempty(strip(text)) || slide_frame(io, step["title"], step["label"], text; fragile = true, breaks = true)
		# As many frames as the code needs, the same number of lines on each
		frames = cld(length(code), (room - CODE_BOX) ÷ CODE_LINE)
		chunks = collect(Iterators.partition(code, cld(length(code), frames)))
		for (i, chunk) in enumerate(chunks)
			kicker = length(chunks) == 1 ? "$(step["label"]) · $(words["code"])" : "$(step["label"]) · $(words["code"]) $i/$(length(chunks))"
			slide_frame(io, step["title"], kicker, codebox(chunk); fragile = true)
		end
	end

	for group in data["nextSteps"]
		actions = [(escape(action["label"]), slide_text(action["description"])) for action in group["actions"]]
		slide_frame(io, group["label"], words["nextSteps"], slide_list(actions); breaks = true)
	end
	wikis = [(escape(wiki["name"]), slide_text(wiki["description"])) for wiki in data["wikis"]]
	isempty(wikis) || slide_frame(io, words["wikis"], words["learnMore"], slide_list(wikis); breaks = true)
	notebooks = [(escape(notebook["name"]), slide_text(notebook["description"])) for notebook in data["notebooks"]]
	isempty(notebooks) || slide_frame(io, words["notebooks"], words["learnMore"], slide_list(notebooks); breaks = true)
	questions = join("\\textbf{$(escape(q["question"]))}\n\n$(slide_text(q["answer"]))" for q in data["questions"])
	isempty(questions) || slide_frame(io, words["questions"], words["learnMore"], questions; breaks = true)

	# The references: those of pollis.bib by their keys, the others written to slides.bib, all in the citation style chosen
	keys = String.(data["references"]["keys"])
	others = data["references"]["others"]
	bib = joinpath(folder, "slides.bib")
	if isempty(others)
		rm(bib; force = true)
	else
		write(bib, join(bib_entry("panelreference$i", reference) for (i, reference) in enumerate(others)))
		append!(keys, ["panelreference$i" for i in eachindex(others)])
	end
	files = join(filter(!isempty, [library === nothing ? "" : "pollis", isempty(others) ? "" : "slides"]), ",")
	if !isempty(keys) && !isempty(files)
		slide_frame(io, words["references"], "", "\\nocite{$(join(keys, ','))}\n\\bibliography{$files}"; breaks = true)
	end

	tex = joinpath(folder, "slides.tex")
	shortened = haskey(data, "shortenedBy") ? "% The text of the steps longer than a few lines was shortened by $model, frame by frame.\n" : ""
	write(tex, """
		% Slides of the panel $(data["title"]), written by Pollis (Open as Slides) each time they are made from the panel:
		% to keep edits, save this file under another name.
		$(shortened)\\documentclass[style=$style, citations=$(data["citations"])]{pollisslides}
		\\title{$(escape(data["title"]))}
		\\date{$(Dates.format(Dates.today(), "d U yyyy"))}

		\\begin{document}
		\\begin{frame}[plain,c]
		\\titlepage
		\\end{frame}

		$(String(take!(io)))\\end{document}
		""")
	return compile(tex, library)
end

# ------------------------------------------------------------------ the notebook for the agent

"""The notebook as short Markdown: its article, then each cell, with the code's printed output and figure."""
function lean(cells, metadata, notebook)
	io = IOBuffer()
	println(io, "<!-- ", basename(notebook), ", written by Pollis for Polish with Agent: the cells, with each code cell's output and figure -->\n")
	article = get(get(metadata, "workflow", Dict()), "article", nothing)
	if article !== nothing
		println(io, "Article: ", get(article, "citation", ""))
		haskey(article, "bibtex") && println(io, "\n```bibtex\n", article["bibtex"], "\n```")
		println(io)
	end
	for (i, cell) in enumerate(cells)
		if cell.kind === :markdown
			println(io, strip(cell.source), "\n")
		elseif cell.kind === :code
			println(io, "```julia\n# cell $i\n", strip(cell.source), "\n```\n")
			isempty(cell.output) || println(io, "Output (outputs/cell$i.txt):\n```\n", cell.output, "\n```\n")
			cell.figure && println(io, "Figure: figures/cell$i.pdf\n")
		end
	end
	return String(take!(io))
end

end
