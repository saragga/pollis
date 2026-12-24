# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Pollis: the formulas of the documentation browser, typeset by Tectonic (PollisTeX) and turned into SVG by Poppler's
# pdftocairo (Poppler_jll). Run by the Julia extension in a hidden process (pollisHiddenJulia.ts), in its own
# environment, ~/.pollis/math/julia/vX.Y, which it makes with JSON3, PollisTeX and Poppler_jll the first time; the
# user's environments are never touched. It reads a request in JSON per line on stdin and writes the answer, with the
# request's id, as a line on stdout:
#   {"id", "op": "render", "dir", "formulas": [{"key", "tex", "display"}, ...]} -> {"id", "rendered", "failed"}
#     typesets each formula, inline or displayed, and writes it into `dir` as <key>.svg, sized in em of a 10 pt font
#     and set on the baseline, its ink in the colour of the text around it; `rendered` and `failed` are the keys.
#     A formula with "marks": true shows no numbers of its equations, which its page writes: the SVG says instead, in
#     its attribute data-marks, the height in em from its top of the baseline of each line that has a number. A drawing
#     of TikZ (tikzpicture, tikzcd) is a formula too, typeset with TikZ, tikz-cd and, for its axes, PGFPlots.
# A request that fails is answered {"id", "error"}. While it installs the packages it writes {"status": "installing"},
# then {"status": "ready"}.
import Pkg

const ENVIRONMENT = joinpath(homedir(), ".pollis", "math", "julia", "v$(VERSION.major).$(VERSION.minor)")
include(joinpath(@__DIR__, "pollis_registry.jl"))
Pkg.activate(ENVIRONMENT; io = devnull)
installed = Set(info.name for info in values(Pkg.dependencies()) if info.is_direct_dep)
if !all(name -> name in installed, ("JSON3", "PollisTeX", "Poppler_jll"))
    println("{\"status\":\"installing\"}")
    flush(stdout)
    if !("PollisTeX" in installed)
        add_pollis_registry(Pkg; io = devnull)
        Pkg.add("PollisTeX"; io = devnull)
    end
    "JSON3" in installed || Pkg.add("JSON3"; io = devnull)
    "Poppler_jll" in installed || Pkg.add("Poppler_jll"; io = devnull)
end

using JSON3, PollisTeX, Poppler_jll

println("{\"status\":\"ready\"}")
flush(stdout)

# The most formulas of a request, and the longest formula, in characters
const MAX_FORMULAS = 200
const MAX_LENGTH = 20_000
# A key names a file of the cache: hexadecimal only
const KEY = r"^[0-9a-f]{16,64}$"
# Commands a formula or a drawing has no need of, which read or write files or change TeX itself
const REFUSED = r"\\(input|include|openin|openout|read|write|immediate|catcode|usepackage|documentclass|special|csname|def|edef|gdef|xdef|let|includegraphics|pgfimage|pgfplotstableread|verbatiminput)(?![A-Za-z])|\\addplot[^;]*\b(?:table|file)\b"
# A displayed formula that is an environment of its own, set in a box of the width of a page rather than in $...$
const ENVIRONMENT_FORMULA = r"^\s*\\begin\{(align|alignat|gather|multline|flalign|equation|eqnarray)\*?\}"
# The size of the font, in pt: an em of the SVG
const FONT_SIZE = 10.0

const PREAMBLE = raw"""
\documentclass[10pt]{article}
\usepackage{amsmath, amssymb, varwidth}
\usepackage{unicode-math}
\setmathfont{latinmodern-math.otf}
\usepackage[active, tightpage]{preview}
\setlength\PreviewBorder{0pt}
\newsavebox\pollismath
\makeatletter
\newcommand\pollismarks[1]{%
  \def\pollismark{\rlap{\pdfsavepos\write-1{POLLISMARK #1 \the\pdflastypos}}}%
  \def\tagform@##1{\maketag@@@{\pollismark}}\def\@eqnnum{\pollismark}}
\makeatother
"""

# A drawing of TikZ, and what its document loads besides: the libraries drawings often use, and those it names
const DRAWING = r"\\begin\{tikz(?:picture|cd)\}"
const LIBRARIES = r"\\use(?:tikz|pgfplots)library\{[A-Za-z0-9.,\s]*\}"
const DRAWING_PREAMBLE = raw"""
\usepackage{tikz, tikz-cd}
\usetikzlibrary{angles, arrows.meta, automata, backgrounds, calc, decorations.pathmorphing, decorations.pathreplacing, fit, intersections, matrix, patterns, positioning, quotes, shapes, trees}
"""

"""The preamble of the document of `formulas`: that of formulas, and TikZ for `drawings`, with PGFPlots when one has axes."""
function preamble(formulas, drawings::Bool)
    drawings || return PREAMBLE * "\\begin{document}\n"
    plots = any(f -> occursin(r"\\(?:begin\{\w*axis\}|pgfplotsset|usepgfplotslibrary)", f.tex), formulas)
    libraries = unique(m.match for f in formulas for m in eachmatch(LIBRARIES, f.tex))
    return string(PREAMBLE, DRAWING_PREAMBLE, plots ? "\\usepackage{pgfplots}\n\\pgfplotsset{compat = newest}\n" : "",
        join(libraries, "\n"), "\n\\begin{document}\n")
end

"""The TeX that typesets `f`, the formula at `place`, in a box of its own, and writes the box's size to the log."""
function snippet(f, place::Int)
    tex, display = f.tex, f.display
    content = if occursin(DRAWING, tex)
        replace(tex, LIBRARIES => "")
    elseif display && occursin(ENVIRONMENT_FORMULA, tex)
        # In a minipage where its lines are marked: gather centres its own by the full width
        box = f.marks ? "minipage" : "varwidth"
        (f.marks ? "\\pollismarks{$place}" : "") * "\\begin{$box}{40em}\\abovedisplayskip0pt\\belowdisplayskip0pt\\abovedisplayshortskip0pt\\belowdisplayshortskip0pt $tex\\end{$box}"
    else
        display ? "\$\\displaystyle $tex\$" : "\$$tex\$"
    end
    # A drawing in an environment, not an argument, where the & of a tikzcd would be no separator
    box = occursin(DRAWING, tex) ? "\\begin{lrbox}{\\pollismath}$content\\end{lrbox}" : "\\sbox\\pollismath{$content}"
    return """
    $box
    \\typeout{POLLISMATH \\the\\ht\\pollismath\\space\\the\\dp\\pollismath\\space\\the\\wd\\pollismath}
    \\begin{preview}\\usebox\\pollismath\\end{preview}
    """
end

"""
The PDF of `formulas`, a page each, the height, depth and width of each in pt, and the heights of the marks of each, in
pt from the bottom of its page; `nothing` if it did not compile.
"""
function typeset(formulas, dir::String)
    file = joinpath(dir, "math.tex")
    write(file, preamble(formulas, occursin(DRAWING, first(formulas).tex)) * join((snippet(f, place) for (place, f) in enumerate(formulas)), "\n") * "\\end{document}\n")
    result = PollisTeX.compile(file)
    (result.pdf === nothing || result.log === nothing) && return nothing
    log = read(result.log, String)
    sizes = [parse.(Float64, m.captures) for m in eachmatch(r"POLLISMATH ([\d.]+)pt ([\d.]+)pt ([\d.]+)pt", log)]
    length(sizes) == length(formulas) || return nothing
    marks = [Float64[] for _ in formulas]
    for m in eachmatch(r"POLLISMARK (\d+) (-?\d+)", log)
        push!(marks[parse(Int, m[1])], parse(Int, m[2]) / 65536)
    end
    return result.pdf, sizes, marks
end

"""
Page `page` of `pdf` as SVG, its glyphs inline, its black ink the colour of the text, sized by `size`, with the heights
of its `marks`. A `drawing` keeps its clips and patterns, and one with colours is on white paper.
"""
function svg(pdf::String, page::Int, key::String, size::Vector{Float64}, marks::Vector{Float64}, drawing::Bool, dir::String)
    out = joinpath(dir, "page$page.svg")
    # The page as it is: without -noshrink, pdftocairo shrinks one whose size is not of whole points to fit them, and
    # its glyphs come out up to a tenth too small and off the baseline
    run(pipeline(`$(pdftocairo()) -svg -noshrink -nocenter -f $page -l $page $pdf $out`; stdout = devnull, stderr = devnull))
    text = read(out, String)
    text = replace(text, r"<\?xml[^>]*\?>\s*" => "")
    # Each glyph drawn by its path rather than by reference, and no definitions or clips, which the sanitiser of an
    # untrusted notebook removes; the clips only crop to the page
    glyphs = Dict(m[1] => m[2] for m in eachmatch(r"<g id=\"([^\"]+)\">\s*(<path[^>]*/>)\s*</g>", text))
    text = replace(text, r"<use (?:xlink:)?href=\"#([^\"]+)\" x=\"([^\"]+)\" y=\"([^\"]+)\"\s*/>" => function (use)
        m = match(r"#([^\"]+)\" x=\"([^\"]+)\" y=\"([^\"]+)\"", use)
        haskey(glyphs, m[1]) ? "<g transform=\"translate($(m[2]), $(m[3]))\">$(glyphs[m[1]])</g>" : drawing ? use : ""
    end)
    if !drawing
        text = replace(text, r"<defs>.*?</defs>\s*"s => "", r" clip-path=\"url\(#[^)]*\)\"" => "")
    end
    text = replace(text, "id=\"" => "id=\"m$key-", "href=\"#" => "href=\"#m$key-", "url(#" => "url(#m$key-")
    text = replace(text, r"rgb\(0%,\s*0%,\s*0%\)" => "currentColor")
    height, depth, width = size
    em(points) = string(round(points / FONT_SIZE; digits = 4), "em")
    # Each mark by its height from the top, those of the first lines first
    heights = sort!([round((height + depth - mark) / FONT_SIZE; digits = 4) for mark in marks])
    # A drawing with a colour, on white paper with black ink, as it was made: the ink of a dark theme would be lost on its fills
    grey(m) = m[1] == m[2] == m[3]
    coloured = drawing && any(m -> !grey(m), eachmatch(r"rgb\(([\d.]+)%, ?([\d.]+)%, ?([\d.]+)%\)", text)) ||
        drawing && occursin(r"fill=\"rgb\(", text)
    paper = coloured ? "; color: #000; background: #fff; padding: 0.6em; border-radius: 4px" : ""
    at = isempty(heights) ? "" : " data-marks=\"$(join(heights, ' '))\""
    text = replace(text, r"<svg([^>]*?) width=\"[^\"]*\" height=\"[^\"]*\""s =>
        SubstitutionString("<svg\\1 width=\"$(em(width))\" height=\"$(em(height + depth))\" style=\"vertical-align: -$(em(depth))$(paper)\"$(at)"); count = 1)
    return text
end

function answer(request)
    op = String(request.op)
    op == "render" || throw(ArgumentError("unknown op $op"))
    target = String(request.dir)
    mkpath(target)
    wanted = [(key = String(f.key), tex = String(f.tex), display = Bool(f.display), marks = get(f, :marks, false) === true) for f in request.formulas]
    length(wanted) <= MAX_FORMULAS || throw(ArgumentError("too many formulas"))
    failed = [f.key for f in wanted if !occursin(KEY, f.key) || length(f.tex) > MAX_LENGTH || isempty(strip(f.tex)) || occursin(REFUSED, f.tex)]
    formulas = [f for f in wanted if !(f.key in failed)]
    rendered = String[]
    dir = mktempdir()
    try
        # The formulas, then the drawings, all of each at once; when one of them does not compile, each alone, to keep
        # the others
        for (kind, drawing) in (("formulas", false), ("drawings", true))
            these = [f for f in formulas if occursin(DRAWING, f.tex) == drawing]
            isempty(these) && continue
            together = typeset(these, mkpath(joinpath(dir, kind)))
            for group in (together === nothing ? [[f] for f in these] : [these])
                done = together === nothing && length(these) > 1 ? typeset(group, mkpath(joinpath(dir, group[1].key))) : together
                if done === nothing
                    append!(failed, [f.key for f in group])
                    continue
                end
                pdf, sizes, marks = done
                for (page, f) in enumerate(group)
                    if sizes[page][1] + sizes[page][2] <= 0 || sizes[page][3] <= 0
                        push!(failed, f.key)
                        continue
                    end
                    write(joinpath(target, f.key * ".svg"), svg(pdf, page, f.key, sizes[page], marks[page], drawing, dirname(pdf)))
                    push!(rendered, f.key)
                end
            end
        end
    finally
        rm(dir; recursive = true, force = true)
    end
    return Dict(:rendered => rendered, :failed => failed)
end

while !eof(stdin)
    line = readline(stdin)
    isempty(strip(line)) && continue
    request = nothing
    reply = try
        request = JSON3.read(line)
        Dict{Symbol, Any}(answer(request))
    catch err
        Dict{Symbol, Any}(:error => err isa ArgumentError || err isa ErrorException ? err.msg : sprint(showerror, err))
    end
    reply[:id] = request === nothing ? nothing : get(request, :id, nothing)
    println(JSON3.write(reply))
    flush(stdout)
end
