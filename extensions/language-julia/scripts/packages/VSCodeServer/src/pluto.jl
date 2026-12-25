# POLLIS: the notebooks of the Pluto server that Pollis starts in this REPL, for the Julia Workspace. Pluto runs each
# notebook in a process of its own: the Workspace asks the REPL, which passes the question on to the notebook's process
# (pluto_worker.jl) through Pluto's own connection to it, and returns the answer.
#
# This uses functions that Pluto does not document (WorkspaceManager.get_workspace, the worker and module_name of a
# workspace, and Malt.remote_eval_fetch). When they are not as expected, the Workspace says that the variables of the
# notebook cannot be read, and the notebook is not affected.

const PLUTO_METHODS = "pollis/pluto"

# A part of a variable of a notebook, by the number the listing gave it, and a variable of it, by its name
JSONRPC.@dict_readable struct PlutoPartParams <: JSONRPC.Outbound
    notebook::String
    id::Int
end

JSONRPC.@dict_readable struct PlutoVariableParams <: JSONRPC.Outbound
    notebook::String
    name::String
end

const pollis_plutonotebooks_request_type = JSONRPC.RequestType("pollis/plutoNotebooks", Nothing, Any)
const pollis_plutovariables_request_type = JSONRPC.RequestType("pollis/plutoVariables", NamedTuple{(:notebook,),Tuple{String}}, Any)
const pollis_plutolazy_request_type = JSONRPC.RequestType("pollis/plutoLazy", PlutoPartParams, Any)
const pollis_plutoinfo_request_type = JSONRPC.RequestType("pollis/plutoInfo", PlutoVariableParams, Any)
const pollis_plutovalue_request_type = JSONRPC.RequestType("pollis/plutoValue", PlutoVariableParams, Any)

# The session of the Pluto server, nothing before it starts
const PLUTO_SESSION = Ref{Any}(nothing)

# One question at a time to the process of a notebook
const PLUTO_LOCKS = Dict{String,ReentrantLock}()

const PLUTO_WORKER_FILE = joinpath(@__DIR__, "pluto_worker.jl")

"""
Follow the notebooks of a Pluto session: the launcher of the Pluto server calls this before the server starts. The
Workspace is told each time a notebook finishes running cells, and when a notebook opens, closes, is renamed or its
process starts or stops.
"""
function follow_pluto(session)
    PLUTO_SESSION[] = session
    before = session.options.server.on_event
    session.options.server.on_event = event -> begin
        if nameof(typeof(event)) === :NotebookExecutionDoneEvent
            pluto_changed(string(event.notebook.notebook_id))
        end
        return before(event)
    end
    @async begin
        listed = pluto_notebooks()
        while PLUTO_SESSION[] === session
            sleep(1)
            now = pluto_notebooks()
            if now != listed
                listed = now
                pluto_changed("")
            end
        end
    end
    return nothing
end

# Tell the Workspace that the list of notebooks changed or, with the id of a notebook, that it ran
function pluto_changed(ran::String)
    try
        JSONRPC.send_notification(conn_endpoint[], "pollis/plutoChanged", Dict{String,Any}("ran" => ran))
    catch err
        @debug "Could not tell the Workspace of a change in Pluto" exception = (err, catch_backtrace())
    end
    return nothing
end

"The open notebooks, by path: the id of each, its path and the state of its process, as Pluto names it."
function pluto_notebooks()
    session = PLUTO_SESSION[]
    session === nothing && return Dict{String,Any}[]
    try
        notebooks = [Dict{String,Any}("id" => string(id), "path" => string(notebook.path), "status" => string(notebook.process_status))
                     for (id, notebook) in collect(session.notebooks)]
        return sort!(notebooks, by = notebook -> (notebook["path"], notebook["id"]))
    catch err
        @debug "Could not list the Pluto notebooks" exception = (err, catch_backtrace())
        return Dict{String,Any}[]
    end
end

"""
Ask the process of a notebook: `question` is a function of PollisWorkspace, in pluto_worker.jl, which that process loads
first when it has not yet. Returns nothing for a notebook with no process, as one in Safe preview.
"""
function ask_pluto(id::String, question::Symbol, args...)
    session = PLUTO_SESSION[]
    session === nothing && return nothing
    notebook = get(session.notebooks, UUIDs.UUID(id), nothing)
    notebook === nothing && return nothing
    # A process that is starting, or that runs no cell yet, has nothing to list
    notebook.process_status == "ready" || return nothing

    pluto = parentmodule(typeof(session))
    lock(get!(ReentrantLock, PLUTO_LOCKS, id)) do
        workspace = pluto.WorkspaceManager.get_workspace((session, notebook); allow_creation = false)
        (workspace === nothing || workspace.discarded) && return nothing
        ask = Expr(:call, :(Base.invokelatest), :(getfield(getfield(Main, :PollisWorkspace), $(QuoteNode(question)))),
            QuoteNode(workspace.module_name), args...)
        load = :(isdefined(Main, :PollisWorkspace) || Base.include(Main, $PLUTO_WORKER_FILE); nothing)
        pluto.Malt.remote_eval_fetch(workspace.worker, load)
        return pluto.Malt.remote_eval_fetch(workspace.worker, ask)
    end
end

pollis_plutonotebooks_request(conn, ::Nothing, @nospecialize(token)) = Base.invokelatest(pluto_notebooks)

# The variables of a notebook, `read` false when they cannot be read
function pollis_plutovariables_request(conn, params::NamedTuple{(:notebook,),Tuple{String}}, @nospecialize(token))
    try
        items = Base.invokelatest(ask_pluto, params.notebook, :variables)
        return Dict{String,Any}("read" => true, "variables" => something(items, Any[]))
    catch err
        # A process that stopped while it was asked has no variables; its new state follows
        stopped = !any(n -> n["id"] == params.notebook && n["status"] == "ready", Base.invokelatest(pluto_notebooks))
        stopped || @debug "Could not read the variables of a Pluto notebook" exception = (err, catch_backtrace())
        return Dict{String,Any}("read" => stopped, "variables" => Any[])
    end
end

# The parts of a variable, its type and memory, and its value: nothing when the notebook cannot answer
function ask_pluto_safely(id::String, question::Symbol, arg)
    try
        return Base.invokelatest(ask_pluto, id, question, arg)
    catch err
        @debug "Could not ask a Pluto notebook" question exception = (err, catch_backtrace())
        return nothing
    end
end

pollis_plutolazy_request(conn, params::PlutoPartParams, @nospecialize(token)) =
    something(ask_pluto_safely(params.notebook, :lazy, params.id), Any[])

pollis_plutoinfo_request(conn, params::PlutoVariableParams, @nospecialize(token)) =
    ask_pluto_safely(params.notebook, :info, params.name)

pollis_plutovalue_request(conn, params::PlutoVariableParams, @nospecialize(token)) =
    ask_pluto_safely(params.notebook, :value, params.name)
