JSONRPC.@dict_readable struct NotebookRunCellArguments <: JSONRPC.Outbound
    filename::String
    line::Int
    column::Int
    code::String
    # POLLIS: "sql" for an SQL cell, which PollisDB runs; the notebook's file, which its queries are logged with.
    language::Union{Missing,String}
    notebook::Union{Missing,String}
end

const notebook_runcell_request_type = JSONRPC.RequestType("notebook/runcell", NotebookRunCellArguments, NamedTuple{(:success, :error),Tuple{Bool,NamedTuple{(:message, :name, :stack),Tuple{String,String,String}}}})

function notebook_runcell_request(conn, params::NotebookRunCellArguments, token)
    # POLLIS: an SQL cell runs through PollisDB, which shows the table of each statement under the cell.
    coalesce(params.language, "julia") == "sql" && return notebook_sql_cell(params)

    code = string('\n'^params.line, ' '^params.column, params.code)

    withpath(params.filename) do
        revise()

        args = VERSION >= v"1.5" ? (REPL.softscope, Main, code, params.filename) : (Main, code, params.filename)

        result = try
            if isready(DEBUG_SESSION[])
                debug_session = fetch(DEBUG_SESSION[])

                DebugAdapter.debug_code(debug_session, Main, code, params.filename)
            else
                # POLLIS: run the cell under VSCodeLogger, so @withprogress shows a progress bar as in the REPL.
                Logging.with_logger(VSCodeLogger()) do
                    Base.invokelatest(include_string, args...)
                end
            end
        catch err
            bt = crop_backtrace(catch_backtrace())

            if err isa LoadError
                inner_err = err.error
                error_type = string(typeof(inner_err))

                try
                    error_message_str = Base.invokelatest(sprint, showerror, inner_err)
                    traceback = Base.invokelatest(sprint, Base.show_backtrace, bt)

                    flush(stdout)
                    flush(stderr)

                    return (success = false, error = (message = error_message_str, name = error_type, stack = string(error_message_str, "\n", traceback)))
                catch err
                    return (success = false, error = (message = "Error trying to display an error.", name = error_type, stack = "Error trying to display an error."))
                end
            else
                rethrow(err)
                error("Not clear what this means, but we should probably send a crash report.")
            end
        end

        IJuliaCore.flush_all()

        if result !== nothing && !ends_with_semicolon(code)
            try
                Base.invokelatest(Base.display, result)
            catch err
                error_type = string(typeof(err))

                try
                    bt = crop_backtrace(catch_backtrace())

                    error_message_str = Base.invokelatest(sprint, showerror, err)
                    traceback = Base.invokelatest(sprint, Base.show_backtrace, bt)

                    return (success=false, error=(message=error_message_str, name=error_type, stack=string(error_message_str, "\n", traceback)))
                catch err
                    return (success=false, error=(message="Error trying to display an error.", name=error_type, stack="Error trying to display an error."))
                end
            end
        end

        IJuliaCore.flush_all()

        return (success = true, error = (message = "", name = "", stack = ""))
    end
end

# POLLIS: the SQL cells of Julia notebooks, run by PollisDB.cell, on the DuckDB of `PollisDB.sql`.
function notebook_sql_cell(params::NotebookRunCellArguments)
    try
        isdefined(Main, :PollisDB) || error("PollisDB is not loaded, so this notebook's Julia cannot run SQL cells")
        Logging.with_logger(VSCodeLogger()) do
            Base.invokelatest() do
                Main.PollisDB.cell(params.code; file = coalesce(params.notebook, ""))
            end
        end
    catch err
        IJuliaCore.flush_all()
        message = try
            Base.invokelatest(sprint, showerror, err)
        catch
            "Error trying to display an error."
        end
        return (success = false, error = (message = message, name = "SQL", stack = message))
    end
    IJuliaCore.flush_all()
    return (success = true, error = (message = "", name = "", stack = ""))
end

# POLLIS: runs a cell, then gives the Databases pane what the notebook's DuckDB holds, when the cell ran SQL: an SQL cell,
# or a Julia cell with `sql("...")` or `@share`.
function notebook_runcell_and_state_request(conn, params::NotebookRunCellArguments, token)
    result = notebook_runcell_request(conn, params, token)
    try
        if isdefined(Main, :PollisDB)
            state = Base.invokelatest(() -> Main.PollisDB.notebook_state())
            state === nothing || JSONRPC.send_notification(conn_endpoint[], "pollis/sqlState", Dict{String,Any}("state" => state))
        end
    catch err
        # The pane keeps what it was last given
        @debug "Pollis: the state of the notebook's SQL was not sent" exception = err
    end
    return result
end

function io_send_callback(name, data)
    JSONRPC.send_notification(conn_endpoint[], "streamoutput", Dict{String,Any}("name" => name, "data" => data))
end

function serve_notebook(pipename, debugger_pipename, outputchannel_logger; error_handler=nothing)
    Base.with_logger(outputchannel_logger) do
        @info "Trying to connect..."
    end
    conn = Sockets.connect(pipename)

    Base.with_logger(outputchannel_logger) do
        @info "Connection established"
    end

    conn_endpoint[] = JSONRPC.JSONRPCEndpoint(conn, conn)

    Base.with_logger(outputchannel_logger) do
        @info "Starting JSONRPC endpoint..."
    end

    start_debug_backend(debugger_pipename, error_handler)

    JSONRPC.start(conn_endpoint[])

    Base.with_logger(outputchannel_logger) do
        @info "JSONRPC endpoint started"
    end

    IJuliaCore.orig_stdin[] = Base.stdin
    IJuliaCore.orig_stdout[] = Base.stdout
    IJuliaCore.orig_stderr[] = Base.stderr

    try
        if IJuliaCore.capture_stdout
            IJuliaCore.read_stdout[], = Base.redirect_stdout()
            redirect_stdout(IJuliaCore.IJuliaStdio(Base.stdout, io_send_callback, "stdout"))
        end
        if IJuliaCore.capture_stderr
            IJuliaCore.read_stderr[], = redirect_stderr()
            redirect_stderr(IJuliaCore.IJuliaStdio(Base.stderr, io_send_callback, "stderr"))
        end
        redirect_stdin(IJuliaCore.IJuliaStdio(Base.stdin, io_send_callback, "stdin"))

        logger = Base.CoreLogging.SimpleLogger(Base.stderr)
        Base.CoreLogging.global_logger(logger)

        Base.Multimedia.pushdisplay(JuliaNotebookInlineDisplay())

        # Pollis: a map of Pollis.webmap goes to the notebook as its JSON, which Pollis's map renderer draws
        IJuliaCore.register_jsonmime(MIME("application/vnd.pollis.map+json"))
        # Pollis: a chart of PollisECharts.jl goes as its option, which Pollis's chart renderer draws
        IJuliaCore.register_jsonmime(MIME("application/vnd.pollis.echarts+json"))

        IJuliaCore.watch_stdio(io_send_callback)

        Base.with_logger(outputchannel_logger) do
            @info "Creating msg dispather"
        end

        msg_dispatcher = JSONRPC.MsgDispatcher()
        msg_dispatcher[notebook_runcell_request_type] = notebook_runcell_and_state_request
        msg_dispatcher[repl_getvariables_request_type] = repl_getvariables_request
        msg_dispatcher[repl_getlazy_request_type] = repl_getlazy_request
        msg_dispatcher[repl_getinfo_request_type] = repl_getinfo_request
        msg_dispatcher[repl_getvalue_request_type] = repl_getvalue_request
        msg_dispatcher[repl_showingrid_notification_type] = repl_showingrid_notification
        msg_dispatcher[repl_gettabledata_request_type] = get_table_data_request
        msg_dispatcher[repl_clearlazytable_notification_type] = clear_lazy_table_notification

        Base.with_logger(outputchannel_logger) do
            @info "Julia Kernel started"
        end

        while true
            try
                msg = JSONRPC.get_next_message(conn_endpoint[])

                JSONRPC.dispatch_msg(conn_endpoint[], msg_dispatcher, msg)
            catch err
                err isa InterruptException || rethrow()
            end
        end

    catch err
        bt = catch_backtrace()
        Base.display_error(IJuliaCore.orig_stderr[], err, bt)
        try
            error_handler(err, bt)
        catch err
            @error "Error handler threw an error." exception = (err, bt)
        end

    end

end
