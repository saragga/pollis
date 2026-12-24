# POLLIS: live results of a panel (Live, on the code boxes of Wild and Time Arrow panels). The request `pollis/runLive`
# runs the code of a box in the session of the REPL, in `Main`, on the task that runs what is typed there, after the code
# before it that has not run as it is now, and answers with what the code printed, what it displayed and the value of its
# last expression, each in a form the page draws. Nothing is written in the terminal, and no chart goes to the Plots pane
# but those a page cannot draw.

JSONRPC.@dict_readable struct RunLiveRequestParams <: JSONRPC.Outbound
    # The code run first, none of whose results are shown: one piece for each box before this one
    before::Vector{String}
    code::String
    # What errors call each piece, those of `before`, then the code
    names::Vector{String}
end

const pollis_runlive_request_type = JSONRPC.RequestType("pollis/runLive", RunLiveRequestParams, Any)

# What a page takes of a result: the characters of a text, the rows and columns of a table, the size of an SVG drawing
const LIVE_TEXT_LENGTH = 20_000
const LIVE_TABLE_ROWS = 100
const LIVE_TABLE_COLUMNS = 40
const LIVE_SVG_LENGTH = 1_000_000

const TABLES_ID = Base.PkgId(Base.UUID("bd369af6-aec1-5ad0-b16a-f7cc5008161c"), "Tables")

live_output(kind, data) = Dict{String,Any}("kind" => kind, "data" => data)

live_text(text) = length(text) <= LIVE_TEXT_LENGTH ? text : string(first(text, LIVE_TEXT_LENGTH), "\n…")

"""
What a run has given so far: its outputs, in order, and the file its text is written to while it runs, `position` the
end of the part of it already among the outputs.
"""
mutable struct LiveOutputs
    outputs::Vector{Dict{String,Any}}
    file::IOStream
    path::String
    position::Int
end

# The text printed since the last output, before the next one
function take_printed!(live::LiveOutputs)
    flush(live.file)
    Libc.flush_cstdio()
    text = open(live.path) do io
        seek(io, live.position)
        String(read(io, 4 * LIVE_TEXT_LENGTH))
    end
    live.position = filesize(live.path)
    # A terminal's colours, movements and links, for a page's text; of a line written over, as a counter's, the last state
    text = replace(text, r"\e\[[0-9;?]*[A-Za-z]" => "", r"\e\][^\a\e]*(?:\a|\e\\)" => "")
    text = join((last(split(without_return(line), '\r')) for line in split(text, '\n')), '\n')
    # What an interrupt writes in the terminal (repl_interrupt_notification)
    text = replace(text, r"^\^C$"m => "")
    isempty(strip(text)) || push!(live.outputs, live_output("printed", live_text(rstrip(text))))
    return nothing
end

without_return(line) = endswith(line, '\r') ? SubString(line, 1, prevind(line, lastindex(line))) : line

"""
    LiveDisplay

What `display` shows while the code of a live box runs: kept for the page, in the order shown.
"""
struct LiveDisplay <: AbstractDisplay
    live::LiveOutputs
end

function Base.display(d::LiveDisplay, @nospecialize(x))
    take_printed!(d.live)
    # What a call that gives no value gives
    x === nothing || push!(d.live.outputs, live_result(x))
    return nothing
end

Base.Multimedia.displayable(::LiveDisplay, ::MIME) = true
Base.Multimedia.displayable(::LiveDisplay, ::AbstractString) = true

function Base.display(d::LiveDisplay, m::MIME, @nospecialize(x))
    take_printed!(d.live)
    output = live_mime(m, x)
    push!(d.live.outputs, output === nothing ? live_elsewhere(() -> display(InlineDisplay(), m, x)) : output)
    return nothing
end

"`x` shown as `m`, as a page draws it, or `nothing` for a type of result it does not draw."
function live_mime(m::MIME, @nospecialize(x))
    mime = first(split(string(m), ';'))
    if mime in ("image/png", "image/jpeg", "image/gif")
        return live_output("image", string("data:", mime, ";base64,", stringmime(m, x)))
    elseif mime == "image/svg+xml"
        return live_output("image", string("data:image/svg+xml;base64,", Base64.base64encode(repr(m, x))))
    elseif mime == "application/vnd.pollis.echarts+json"
        return live_output("echarts", String(repr(m, x)))
    elseif mime == "text/markdown"
        return live_output("markdown", live_text(String(repr(m, x))))
    elseif mime == "text/latex"
        return live_output("markdown", live_latex(String(repr(m, x))))
    elseif mime == "text/html"
        return live_output("html", String(repr(m, x)))
    elseif mime == "text/plain"
        return live_output("text", live_plain(x))
    end
    return nothing
end

"""
The value `x` as a page draws it: a chart of PollisECharts, an image, a table, a text in Markdown, a formula or a page of
HTML; a chart no page draws, as a map or one of Vega, where Pollis shows it otherwise; or its text, as the REPL shows it.
"""
function live_result(@nospecialize(x))
    can(mime) = Base.invokelatest(showable, mime, x)::Bool
    as(mime) = Base.invokelatest(live_mime, MIME(mime), x)
    can("application/vnd.pollis.echarts+json") && return as("application/vnd.pollis.echarts+json")
    # The first of the two that the setting Plots: Default Mime puts first; an SVG of many points, as a PNG
    images = filter(mime -> mime in ("image/png", "image/svg+xml", "image/gif"), DISPLAYABLE_MIMES)
    append!(images, ["image/jpeg"])
    for mime in images
        can(mime) || continue
        output = as(mime)
        if mime == "image/svg+xml" && length(output["data"]) > LIVE_SVG_LENGTH && can("image/png")
            return as("image/png")
        end
        return output
    end
    table = Base.invokelatest(live_table, x)
    table === nothing || return table
    x isa Markdown.MD && return as("text/markdown")
    for mime in DISPLAYABLE_MIMES
        can(mime) && return live_elsewhere(() -> Base.invokelatest(display, InlineDisplay(), MIME(mime), x))
    end
    can("text/latex") && return as("text/latex")
    can("text/html") && return as("text/html")
    return live_output("text", Base.invokelatest(live_plain, x))
end

"Shows, by `f`, what a page does not draw in the Plots pane or the tab Pollis gives it, and says so on the page."
function live_elsewhere(f)
    f()
    return live_output("elsewhere", "")
end

live_plain(@nospecialize(x)) = live_text(sprint((io, value) -> show(io, MIME("text/plain"), value), x;
    context = (:limit => true, :displaysize => (40, 100), :module => Main)))

# A formula as Markdown has it: an equation of LaTeX's between dollars, without a number, which would count from 1 in each result
function live_latex(text)
    text = strip(text)
    equation = match(r"^\\begin\{equation\*?\}(?<formula>.*)\\end\{equation\*?\}$"s, text)
    equation === nothing || return string("\$\$", strip(equation["formula"]), "\$\$")
    return startswith(text, r"\$|\\\[|\\begin") ? String(text) : string("\$\$", text, "\$\$")
end

"The first rows of the table `x`, by the interface of Tables.jl, or `nothing` when it is not one."
function live_table(@nospecialize(x))
    Tables = get(Base.loaded_modules, TABLES_ID, nothing)
    Tables === nothing && return nothing
    (x isa AbstractDict || x isa AbstractArray && isempty(x)) && return nothing
    try
        Tables.istable(x) || return nothing
        columns = Tables.columns(x)
        names = collect(Tables.columnnames(columns))
        isempty(names) && return nothing
        shown = names[1:min(end, LIVE_TABLE_COLUMNS)]
        vectors = [Tables.getcolumn(columns, name) for name in shown]
        count = length(vectors[1])
        rows = [[live_cell(vector[i]) for vector in vectors] for i in Iterators.take(eachindex(vectors[1]), LIVE_TABLE_ROWS)]
        return live_output("table", Dict{String,Any}(
            "columns" => string.(shown),
            "numbers" => [nonmissingtype(eltype(vector)) <: Number && nonmissingtype(eltype(vector)) !== Bool for vector in vectors],
            "rows" => rows,
            "count" => count,
            "columnCount" => length(names),
        ))
    catch
        # Not a table after all: shown as its text
        return nothing
    end
end

live_cell(value) = first(sprint(print, value; context = (:compact => true, :limit => true)), 200)
live_cell(::Missing) = "missing"
live_cell(::Nothing) = ""

"""
    run_live(before, code, names)

Runs the pieces `before`, then `code`, each in `Main` as a cell of a notebook, with what they print and display kept;
`names` are what errors call them.
The answer has the outputs of `code`, `failed`, the piece that stopped with an error, 1 for the first, or 0, and
`milliseconds`, the time `code` took.
"""
function run_live(before, code, names)
    path, file = mktemp()
    out, err = stdout, stderr
    live = LiveOutputs(Dict{String,Any}[], file, path, 0)
    failed, milliseconds = 0, 0.0
    shown = LiveDisplay(live)
    try
        redirect_stdout(file)
        redirect_stderr(file)
        pushdisplay(shown)
        for (part, piece) in enumerate([before; code])
            own = part > length(before)
            started = time_ns()
            stopped = run_live_piece(piece, get(names, part, "the code"), own ? live : nothing)
            milliseconds = (time_ns() - started) / 1e6
            if stopped !== nothing
                failed = part
                take_printed!(live)
                own || empty!(live.outputs)
                push!(live.outputs, live_output("error", stopped))
                break
            end
            take_printed!(live)
            own || empty!(live.outputs)
        end
    finally
        filter!(d -> d !== shown, Base.Multimedia.displays)
        flush(file)
        redirect_stdout(out)
        redirect_stderr(err)
        close(file)
        rm(path; force = true)
    end
    return Dict{String,Any}("outputs" => live.outputs, "failed" => failed, "milliseconds" => milliseconds)
end

"Runs `code`, with the value of its last expression among the outputs of `live`, when it is given; the error that stopped it, as text, or `nothing`."
function run_live_piece(code, name, live)
    note_packages(code)
    try
        value = withpath(name) do
            Base.invokelatest(include_string, REPL.softscope, Main, code, name)
        end
        if live !== nothing && value !== nothing && !ends_with_semicolon(code)
            Base.invokelatest(display, LiveDisplay(live), value)
        end
        return nothing
    catch error
        trace = stacktrace(catch_backtrace())
        while error isa LoadError
            error = error.error
        end
        error isa InterruptException && return "Stopped."
        text = try
            Base.invokelatest(sprint, showerror, error)
        catch
            string(typeof(error))
        end
        # The line of the code it stopped at, the last of its own frames
        line = findfirst(frame -> string(frame.file) == name && frame.line > 0, trace)
        return live_text(line === nothing ? text : string(text, "\n\nLine ", trace[line].line, " of ", name))
    end
end

function pollis_runlive_request(conn, params::RunLiveRequestParams, @nospecialize(token))
    result = run_with_backend() do
        try
            JSONRPC.send_notification(conn_endpoint[], "repl/starteval", nothing)
        catch
            @debug "Could not send repl/starteval notification."
        end
        revise()
        f = () -> run_live(params.before, params.code, params.names)
        try
            PROGRESS_ENABLED[] ? Logging.with_logger(f, VSCodeLogger()) : f()
        finally
            try
                JSONRPC.send_notification(conn_endpoint[], "repl/finisheval", nothing)
            catch
                @debug "Could not send repl/finisheval notification."
            end
        end
    end
    result isa Dict && return result
    # Stopped before or after the code itself, as by an interrupt between two pieces
    return Dict{String,Any}("outputs" => [live_output("error", "Stopped.")], "failed" => length(params.before) + 1, "milliseconds" => 0.0)
end
