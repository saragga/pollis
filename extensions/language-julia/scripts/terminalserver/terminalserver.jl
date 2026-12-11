# this script loads VSCodeServer and handles ARGS
let
    @debug "terminalserver start" time=round(Int, time()*10)
    args = [popfirst!(Base.ARGS) for _ in 1:8]
    conn_pipename, debug_pipename, telemetry_pipename = args[1:3]
    has_revise = true

    include("load_vscodeserver.jl")

    # Pollis: Pollis.packages and the other functions every Pollis session has.
    try
        include("Pollis.jl")
    catch err
        @debug "Pollis functions not loaded" exception=err
    end
    # Pollis: the bridge to the Databases view. Loads no packages; never let it block the REPL.
    try
        include("PollisDB.jl")
        # Pollis: sql("SELECT ...") without PollisDB.; a sql of the user's own, defined first, comes first.
        Core.eval(Main, :(using .PollisDB))
    catch err
        @debug "PollisDB not loaded" exception=err
    end
    # Pollis: the list of datasets the welcome page announces new ones from.
    try
        isdefined(Main, :PollisDB) && Base.invokelatest(Main.PollisDB.catalogue)
    catch err
        @debug "Pollis: PollisDatasets catalogue not written" exception=err
    end

    @debug "vscodeserver loaded" time=round(Int, time()*10)
    # load Revise ?
    if "USE_REVISE=true" in args
        try
            # Backward compatiblity for older julia versions
            @static if VERSION ≥ v"1.5"
                using Revise
            else
                @eval using Revise
                Revise.async_steal_repl_backend()
            end
        catch err
            has_revise = false
        end
    end

    @debug "revise check done" time=round(Int, time()*10)

    if !Sys.iswindows() && "ENABLE_SHELL_INTEGRATION=true" in args
        VSCodeServer.ENABLE_SHELL_INTEGRATION[] = true
    end

    # set default plot mime before atreplinit
    for arg in args
        if startswith(arg, "PLOTS_DEFAULT_MIME=")
            mime = split(arg, "=", limit=2)[2]
            VSCodeServer.set_default_plot_mime_notification(nothing, (;mime=string(mime)))
            break
        end
    end
    # POLLIS: the plot pane is always on; Plots: Show Charts In says where its charts go
    VSCodeServer.toggle_plot_pane_notification(nothing, (;enable=true))
    VSCodeServer.toggle_progress_notification(nothing, (;enable="USE_PROGRESS=true" in args))

    @debug "settings done" time=round(Int, time()*10)

    VSCodeServer.serve(
        conn_pipename,
        debug_pipename;
        is_dev="DEBUG_MODE=true" in args,
        error_handler = (err, bt; should_exit=true) -> VSCodeServer.global_err_handler(err, bt, telemetry_pipename, "REPL"; should_exit = should_exit)
    )

    @debug "serve done" time=round(Int, time()*10)
    if !has_revise
        VSCodeServer.JSONRPC.send_notification(VSCodeServer.conn_endpoint[], "norevise", has_revise)
    end
    # Pollis: DuckDB, DBInterface, Tables and the PollisDatasets are built in. When one is missing, or the
    # PollisDatasets have new data on GitHub, the extension installs them in a terminal of its own, as it
    # installs Revise (install_pollisdb.jl), so the REPL never waits for Pkg. Asked in the background: it
    # looks at GitHub, for up to 3 seconds.
    # Otherwise, the packages of the REPL's environments that are stale are compiled in the background (after the
    # install, when there is one).
    @async try
        reasons = isdefined(Main, :PollisDB) ? Base.invokelatest(Main.PollisDB.install_reasons) : String[]
        if !isempty(reasons)
            # The reasons, for the terminal of the install to say why it runs
            VSCodeServer.JSONRPC.send_notification(VSCodeServer.conn_endpoint[], "pollis/installdb", Dict("reasons" => reasons))
        else
            VSCodeServer.JSONRPC.send_notification(VSCodeServer.conn_endpoint[], "pollis/precompile", nothing)
        end
    catch err
        @debug "Pollis: could not check the packages of the built-in database" exception=err
    end
    @debug "all done" time=round(Int, time()*10)
end
