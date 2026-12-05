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
const MAX_LENGTH = 4000
# A key names a file of the cache: hexadecimal only
const KEY = r"^[0-9a-f]{16,64}$"
# Commands a formula of a docstring has no need of, which read or write files or change TeX itself
const REFUSED = r"\\(input|include|openin|openout|read|write|immediate|catcode|usepackage|documentclass|special|csname|def|edef|gdef|xdef|let)(?![A-Za-z])"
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
\begin{document}
"""

"""The TeX that typesets `tex`, displayed or inline, in a box of its own, and writes the box's size to the log."""
function snippet(tex::AbstractString, display::Bool)
    content = if display && occursin(ENVIRONMENT_FORMULA, tex)
        "\\begin{varwidth}{40em}\\abovedisplayskip0pt\\belowdisplayskip0pt\\abovedisplayshortskip0pt\\belowdisplayshortskip0pt $tex\\end{varwidth}"
    else
        display ? "\$\\displaystyle $tex\$" : "\$$tex\$"
    end
    return """
    \\sbox\\pollismath{$content}
    \\typeout{POLLISMATH \\the\\ht\\pollismath\\space\\the\\dp\\pollismath\\space\\the\\wd\\pollismath}
    \\begin{preview}\\usebox\\pollismath\\end{preview}
    """
end

"""The PDF of `formulas`, a page each, and the height, depth and width of each in pt; `nothing` if it did not compile."""
function typeset(formulas, dir::String)
    file = joinpath(dir, "math.tex")
    write(file, PREAMBLE * join((snippet(f.tex, f.display) for f in formulas), "\n") * "\\end{document}\n")
    result = PollisTeX.compile(file)
    (result.pdf === nothing || result.log === nothing) && return nothing
    sizes = [parse.(Float64, m.captures) for m in eachmatch(r"POLLISMATH ([\d.]+)pt ([\d.]+)pt ([\d.]+)pt", read(result.log, String))]
    length(sizes) == length(formulas) || return nothing
    return result.pdf, sizes
end

"""Page `page` of `pdf` as SVG, its glyphs inline, its black ink the colour of the text, sized by `size`."""
function svg(pdf::String, page::Int, key::String, size::Vector{Float64}, dir::String)
    out = joinpath(dir, "page$page.svg")
    run(pipeline(`$(pdftocairo()) -svg -f $page -l $page $pdf $out`; stdout = devnull, stderr = devnull))
    text = read(out, String)
    text = replace(text, r"<\?xml[^>]*\?>\s*" => "")
    # Each glyph drawn by its path rather than by reference, and no definitions or clips, which the sanitiser of an
    # untrusted notebook removes; the clips only crop to the page
    glyphs = Dict(m[1] => m[2] for m in eachmatch(r"<g id=\"([^\"]+)\">\s*(<path[^>]*/>)\s*</g>", text))
    text = replace(text, r"<use (?:xlink:)?href=\"#([^\"]+)\" x=\"([^\"]+)\" y=\"([^\"]+)\"\s*/>" => function (use)
        m = match(r"#([^\"]+)\" x=\"([^\"]+)\" y=\"([^\"]+)\"", use)
        "<g transform=\"translate($(m[2]), $(m[3]))\">$(get(glyphs, m[1], ""))</g>"
    end)
    text = replace(text, r"<defs>.*?</defs>\s*"s => "", r" clip-path=\"url\(#[^)]*\)\"" => "")
    text = replace(text, "id=\"" => "id=\"m$key-", "href=\"#" => "href=\"#m$key-", "url(#" => "url(#m$key-")
    text = replace(text, r"rgb\(0%,\s*0%,\s*0%\)" => "currentColor")
    height, depth, width = size
    em(points) = string(round(points / FONT_SIZE; digits = 4), "em")
    text = replace(text, r"<svg([^>]*?) width=\"[^\"]*\" height=\"[^\"]*\""s =>
        SubstitutionString("<svg\\1 width=\"$(em(width))\" height=\"$(em(height + depth))\" style=\"vertical-align: -$(em(depth))\""); count = 1)
    return text
end

function answer(request)
    op = String(request.op)
    op == "render" || throw(ArgumentError("unknown op $op"))
    target = String(request.dir)
    mkpath(target)
    wanted = [(key = String(f.key), tex = String(f.tex), display = Bool(f.display)) for f in request.formulas]
    length(wanted) <= MAX_FORMULAS || throw(ArgumentError("too many formulas"))
    failed = [f.key for f in wanted if !occursin(KEY, f.key) || length(f.tex) > MAX_LENGTH || isempty(strip(f.tex)) || occursin(REFUSED, f.tex)]
    formulas = [f for f in wanted if !(f.key in failed)]
    rendered = String[]
    dir = mktempdir()
    try
        # All the formulas at once; when one of them does not compile, each alone, to keep the others
        typeset_all = isempty(formulas) ? nothing : typeset(formulas, dir)
        groups = typeset_all === nothing ? [[f] for f in formulas] : [formulas]
        for group in groups
            done = length(groups) == 1 ? typeset_all : typeset(group, mkpath(joinpath(dir, group[1].key)))
            if done === nothing
                append!(failed, [f.key for f in group])
                continue
            end
            pdf, sizes = done
            for (page, f) in enumerate(group)
                if sizes[page][1] + sizes[page][2] <= 0 || sizes[page][3] <= 0
                    push!(failed, f.key)
                    continue
                end
                write(joinpath(target, f.key * ".svg"), svg(pdf, page, f.key, sizes[page], dirname(pdf)))
                push!(rendered, f.key)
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
