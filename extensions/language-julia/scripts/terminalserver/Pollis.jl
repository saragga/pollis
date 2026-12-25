# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Pollis: functions every Pollis Julia session has, the REPL (terminalserver.jl) and the notebook
# kernel (notebook.jl) alike. Loads no packages until one of them is called.
module Pollis

const PKG = Base.PkgId(Base.UUID("44cfe95a-1eb2-52ea-b672-e2afdf69b78f"), "Pkg")
const BASE64 = Base.PkgId(Base.UUID("2a0f44e3-6c83-55bd-87e4-b1978d98bd5f"), "Base64")

"""The Julia environment of the packages built into Pollis (PollisDatasets, DuckDB), one per Julia minor version: PollisDB installs into it."""
const ENVIRONMENT = joinpath(homedir(), ".pollis", "julia", "environments", "v$(VERSION.major).$(VERSION.minor)")

# After the user's environments, so that their own versions of these packages come first.
ENVIRONMENT in LOAD_PATH || push!(LOAD_PATH, ENVIRONMENT)

# The Pollis registry, of Pollis's own packages (PollisDatasets, PollisTeX, EDGAR, HARE, the article methods and others), so a bare name is enough.
include(joinpath(@__DIR__, "pollis_registry.jl"))

"""
    Pollis.packages(names...; forks = (), minimum = ())

Step 0 of every workflow, notebook and Code Example: install whichever of the named packages the
active environment cannot load, upgrade those older than their `minimum`, and do nothing when all are there.

A name is a string, `"Plots"` or `"PollisDatasets"`: added by name from General or from the Pollis
registry, which is added and updated first when a name to install is in it or in no registry
reachable yet, so that an install sees the latest releases of Pollis's own packages. A package in no
registry is given with its link, `"Name" => "https://github.com/owner/Name.jl"`: added by name if a reachable
registry has it, from the link otherwise. A name in `forks` is always added from its link, since the
registered version may be the one present; it is re-added whenever anything is missing.

`minimum` gives the oldest version a package may have, `"HistoricalGeography" => "0.1.6"`: a package
installed in an older version is upgraded to that version or a later one of the same major version, for
code that calls what the older version does not have. A package this Julia has already loaded in its
older version is upgraded all the same, and Julia must be restarted to load the new one: it says so.

The packages installed keep their versions. When that is impossible, only those from the Pollis registry
are upgraded to make room; when that is not enough either, nothing is changed and the error says what
conflicts and how to install all the same, with other packages upgraded.

```julia
Pollis.packages("ARCHModels", "Plots", "PollisDatasets")
```
"""
function packages(names::Union{AbstractString, Pair{<:AbstractString, <:AbstractString}}...; forks = (), minimum = ())
	wanted = [name isa Pair ? (String(first(name)), String(last(name))) : (String(name), "") for name in names]
	least = Dict(String(first(pair)) => VersionNumber(last(pair)) for pair in minimum)
	missing_packages = filter(((name, _),) -> Base.identify_package(name) === nothing, wanted)
	outdated = filter(wanted) do (name, _)
		version = haskey(least, name) ? installed_version(name) : nothing
		return version !== nothing && version < least[name]
	end
	isempty(missing_packages) && isempty(outdated) && return nothing
	# The outdated packages this Julia has loaded: upgraded on disk, but the old version stays loaded
	loaded = [name for (name, _) in outdated if Base.root_module_exists(Base.identify_package(name))]
	to_add = unique([missing_packages; outdated; filter(((name, _),) -> name in forks, wanted)])
	# Pkg is loaded only now, so the adding runs in the newest world, where Pkg's methods exist.
	Base.invokelatest(add, Base.require(PKG), to_add, forks, least)
	isempty(loaded) || println(stderr, "Upgraded ", join(loaded, ", "), ", which this Julia has already loaded in an older version: restart the Julia REPL (or the notebook's kernel) to load the new one.")
	return nothing
end

"""The version of the package `name` that the active environments load, from its Project.toml, without loading it; `nothing` when it cannot be loaded, or has no version."""
function installed_version(name::AbstractString)
	id = Base.identify_package(name)
	id === nothing && return nothing
	source = Base.locate_package(id)
	source === nothing && return nothing
	project = joinpath(dirname(dirname(source)), "Project.toml")
	isfile(project) || return nothing
	version = get(Base.parsed_toml(project), "version", nothing)
	return version isa AbstractString ? VersionNumber(version) : nothing
end

"""
Adds each `(name, link)`: by name if a reachable registry has it and it is not a fork, from its link otherwise.
The Pollis registry is added and updated first when a name that is not a fork is in it, or in no registry reachable
yet: `Pkg.add` updates a registry at most once a day, so by itself it would miss the releases since. A name in
`least` is given its range of versions from its minimum.
"""
function add(Pkg::Module, to_add, forks, least = Dict{String, VersionNumber}())
	copy_compiled_versions(Pkg, to_add, forks, least) && return
	has(registry, name) = !isempty(Pkg.Registry.uuids_from_name(registry, name))
	registered(name) = any(registry -> has(registry, name), Pkg.Registry.reachable_registries())
	in_pollis_registry(name) = any(registry -> registry.name == "PollisRegistry" && has(registry, name), Pkg.Registry.reachable_registries())
	if any(((name, _),) -> !(name in forks) && (in_pollis_registry(name) || !registered(name)), to_add)
		add_pollis_registry(Pkg)
		Pkg.Registry.update("PollisRegistry")
	end
	sources = [(name, name in forks || !(isempty(link) || registered(name)) ? link : "") for (name, link) in to_add]
	add_keeping_versions(Pkg, sources, least)
end

"""The folders of the Julia environments of panels, submenus and toolboxes (pollisEnvironments.ts of the Julia extension)."""
const LEVEL_ENVIRONMENTS = [joinpath(homedir(), ".pollis", "julia", level, "") for level in ("panels", "submenus", "toolboxes")]

"""
When the active environment is a new one of a panel, a submenu or a toolbox, with nothing in it yet: writes into it
the versions of `to_add`, and of every package under them, of the environment used most recently that has them all
(at their `least` versions, and forks from their links), and resolves. Every package then has versions it was
compiled with, so nothing is compiled or downloaded again; adding the newest versions instead would compile again
every package under one whose version changed. Returns whether it did: when no environment has them all, or the
resolving fails, the environment is left as it was.
"""
function copy_compiled_versions(Pkg::Module, to_add, forks, least)
	project_file = Base.active_project()
	project_file === nothing && return false
	folder = dirname(project_file)
	any(root -> startswith(folder, root), LEVEL_ENVIRONMENTS) || return false
	manifest_file = joinpath(folder, "Manifest.toml")
	project = isfile(project_file) ? Pkg.TOML.parsefile(project_file) : Dict{String, Any}()
	isempty(get(project, "deps", Dict())) || return false
	isfile(manifest_file) && !isempty(get(Pkg.TOML.parsefile(manifest_file), "deps", Dict())) && return false
	for source in recent_manifests(Pkg, folder)
		copied = manifest_part(Pkg, source, to_add, forks, least)
		copied === nothing && continue
		manifest, deps = copied
		saved = [file => read(file) for file in (project_file, manifest_file) if isfile(file)]
		try
			open(io -> Pkg.TOML.print(io, merge(project, Dict("deps" => deps)); sorted = true), project_file, "w")
			open(io -> Pkg.TOML.print(io, manifest; sorted = true), manifest_file, "w")
			println(stderr, "Pollis: the versions of ", dirname(source), ", where these packages were compiled.")
			Pkg.resolve()
			return true
		catch err
			err isa InterruptException && rethrow()
			rm(manifest_file; force = true)
			foreach(((file, content),) -> write(file, content), saved)
			println(stderr, "Pollis: the versions of ", dirname(source), " could not be used (", sprint(showerror, err), "); adding the packages without them.")
			return false
		end
	end
	return false
end

"""The manifests of the environments Julia has used (`logs/manifest_usage.toml` of the depot), most recently used first, but for that of `folder`."""
function recent_manifests(Pkg::Module, folder)
	usage_file = joinpath(first(DEPOT_PATH), "logs", "manifest_usage.toml")
	isfile(usage_file) || return String[]
	used = Pair{String, Any}[]
	for (file, entries) in Pkg.TOML.parsefile(usage_file)
		(entries isa AbstractVector && isfile(file) && dirname(file) != folder) || continue
		times = [entry["time"] for entry in entries if entry isa AbstractDict && haskey(entry, "time")]
		isempty(times) || push!(used, file => maximum(times))
	end
	return first.(sort!(used; by = last, rev = true))
end

"""
The part of the manifest `file` that `to_add` need, as a manifest of its own, with the `deps` of a project that has
them; `nothing` when the manifest is of another Julia, lacks one of them, has one older than its `least`, one
developed from a folder, or a fork not from its link.
"""
function manifest_part(Pkg::Module, file, to_add, forks, least)
	manifest = try
		Pkg.TOML.parsefile(file)
	catch
		return nothing
	end
	julia = tryparse(VersionNumber, string(get(manifest, "julia_version", "")))
	(julia !== nothing && (julia.major, julia.minor) == (VERSION.major, VERSION.minor)) || return nothing
	entries = get(manifest, "deps", nothing)
	entries isa AbstractDict || return nothing
	by_uuid = Dict{String, Tuple{String, Dict{String, Any}}}()
	for (name, list) in entries, entry in list
		by_uuid[entry["uuid"]] = (name, entry)
	end
	only_uuid(name) = (list = get(entries, name, nothing); list isa AbstractVector && length(list) == 1 ? only(list)["uuid"] : nothing)
	same_link(a, b) = replace(rstrip(a, '/'), r"\.git$" => "") == replace(rstrip(b, '/'), r"\.git$" => "")
	deps = Dict{String, String}()
	for (name, link) in to_add
		uuid = only_uuid(name)
		uuid === nothing && return nothing
		entry = by_uuid[uuid][2]
		haskey(entry, "path") && return nothing
		version = tryparse(VersionNumber, string(get(entry, "version", "")))
		haskey(least, name) && (version === nothing || version < least[name]) && return nothing
		name in forks && !same_link(string(get(entry, "repo-url", "")), link) && return nothing
		deps[name] = uuid
	end
	kept = Dict{String, Tuple{String, Dict{String, Any}}}()
	queue = collect(values(deps))
	while !isempty(queue)
		uuid = pop!(queue)
		haskey(kept, uuid) && continue
		haskey(by_uuid, uuid) || return nothing
		name, entry = by_uuid[uuid]
		# A package developed from a folder is kept where it is
		haskey(entry, "path") && (entry = merge(entry, Dict("path" => abspath(dirname(file), entry["path"]))))
		kept[uuid] = (name, entry)
		under = get(entry, "deps", String[])
		for dep in (under isa AbstractDict ? values(under) : under)
			dep_uuid = under isa AbstractDict ? dep : only_uuid(dep)
			dep_uuid === nothing && return nothing
			push!(queue, dep_uuid)
		end
	end
	part = Dict{String, Any}("julia_version" => manifest["julia_version"], "manifest_format" => get(manifest, "manifest_format", "2.0"), "deps" => Dict{String, Any}())
	haskey(manifest, "registries") && (part["registries"] = manifest["registries"])
	for (name, entry) in values(kept)
		push!(get!(part["deps"], name, Any[]), entry)
	end
	return part, deps
end

"""
Adds `specs` with every package of the environment kept at its version, and the new ones in versions already on this
computer, in `~/.julia/packages`, when they can all be: then nothing is downloaded, and what another environment has
precompiled in the same versions is not precompiled again. In other versions, downloaded, otherwise.
"""
function add_installed_first(Pkg::Module, specs)
	if isdefined(Pkg, :PRESERVE_ALL_INSTALLED)
		resolver_conflict(Pkg) do
			Pkg.add(deepcopy(specs); preserve = Pkg.PRESERVE_ALL_INSTALLED)
		end === nothing && return
	end
	Pkg.add(specs; preserve = Pkg.PRESERVE_ALL)
end

"""
Adds each `(name, link)`, by name when the link is empty, with every installed package kept at its version: left to
itself, `Pkg.add` upgrades packages across the environment when it cannot keep them. When they cannot all be kept,
the installed packages of the Pollis registry alone are upgraded and the adding is tried again; when that fails too,
the environment's files are put back as they were, and the error gives the conflict and the command that upgrades.
"""
function add_keeping_versions(Pkg::Module, sources, least = Dict{String, VersionNumber}())
	conflict = resolver_conflict(Pkg) do
		add_installed_first(Pkg, kept_specs(Pkg, sources, least))
	end
	conflict === nothing && return
	environment = Pkg.Types.EnvCache()
	upgradable = upgradable_pollis_packages(Pkg, environment)
	if !isempty(upgradable)
		println(stderr, "The installed versions cannot all be kept: upgrading only the packages of PollisRegistry (", join(sort([spec.name for spec in upgradable]), ", "), ").")
		saved = [file => read(file) for file in (environment.project_file, environment.manifest_file) if isfile(file)]
		installed = false
		try
			conflict = resolver_conflict(Pkg) do
				# Nothing is precompiled before the adding is known to work
				withenv("JULIA_PKG_PRECOMPILE_AUTO" => "0") do
					Pkg.update(upgradable; preserve = Pkg.PRESERVE_ALL, update_registry = false)
					add_installed_first(Pkg, kept_specs(Pkg, sources, least))
				end
			end
			installed = conflict === nothing
		finally
			installed || foreach(((file, content),) -> write(file, content), saved)
		end
		if installed
			Pkg.precompile([name for (name, _) in sources])
			return
		end
	end
	arguments = [!isempty(link) ? "Pkg.PackageSpec(url = $(repr(link)))" :
		haskey(least, name) ? "Pkg.PackageSpec(name = $(repr(name)), version = $(repr(string(least_range(least[name])))))" :
		"Pkg.PackageSpec(name = $(repr(name)))" for (name, link) in sources]
	error("""
	Pollis did not install $(join(first.(sources), ", ")): they conflict with the installed versions, and the environment is left as it was. The conflict:

	$(sprint(showerror, conflict))

	To install all the same, letting Pkg change other packages' versions:

	    import Pkg; Pkg.add([$(join(arguments, ", "))])
	""")
end

"""The versions from `minimum` on, within its major version, as a range Pkg reads: `"0.1.6-0"` for 0.1.6."""
least_range(minimum::VersionNumber) = "$(minimum)-$(minimum.major)"

"""
The specs to add `sources` with. A name in `least` is given its range of versions from its minimum, which upgrades
it; any other name already in the manifest, as another package's dependency, is given its version there: named
without one, it would be free to move.
"""
function kept_specs(Pkg::Module, sources, least = Dict{String, VersionNumber}())
	entries = values(Pkg.Types.EnvCache().manifest.deps)
	return map(sources) do (name, link)
		isempty(link) || return Pkg.PackageSpec(url = link)
		haskey(least, name) && return Pkg.PackageSpec(name = name, version = Pkg.Types.VersionSpec(least_range(least[name])))
		for entry in entries
			if entry.name == name && entry.version !== nothing && entry.path === nothing && entry.repo.source === nothing
				return Pkg.PackageSpec(name = name, version = entry.version)
			end
		end
		return Pkg.PackageSpec(name = name)
	end
end

"The packages of `environment` from the Pollis registry that can be upgraded: not pinned, and not from a folder or a link."
function upgradable_pollis_packages(Pkg::Module, environment)
	registries = filter(registry -> registry.name == "PollisRegistry", Pkg.Registry.reachable_registries())
	upgradable(uuid, entry) = !entry.pinned && entry.path === nothing && entry.repo.source === nothing && any(registry -> haskey(registry, uuid), registries)
	return [Pkg.PackageSpec(name = entry.name, uuid = uuid) for (uuid, entry) in environment.manifest.deps if upgradable(uuid, entry)]
end

"Runs `action` and returns the conflict of versions that stopped it, or `nothing`; any other error is thrown."
function resolver_conflict(action, Pkg::Module)
	try
		action()
		return nothing
	catch err
		err isa Pkg.Resolve.ResolverError || rethrow()
		return err
	end
end

"""
    Pollis.llama_server(model; embeddings = false, thinking = false, images = false)

The address of the OpenAI-compatible API (`http://127.0.0.1:<port>/v1`) of the llama-server of
llama.cpp, which Pollis ships, running `model` on this computer: started for it if needed, and
answered once the model is loaded. `model` is the path of a GGUF file or `hf:owner/repo/file.gguf`,
a file on Hugging Face, downloaded into `~/.pollis/models` the first time. `embeddings = true` runs
an embedding model; thinking is off unless `thinking = true`, whatever the model. `images = true` runs a model
that reads images, with its projector (mmproj), downloaded from the model's repository on Hugging Face the first time.

```julia
url = Pollis.llama_server("hf:unsloth/Qwen3.5-0.8B-GGUF/Qwen3.5-0.8B-Q4_K_M.gguf")
```
"""
function llama_server(model::AbstractString; embeddings::Bool = false, thinking::Bool = false, images::Bool = false)
	# The connection to Pollis of this REPL or notebook, through which Pollis starts the server.
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	(server === nothing || server.conn_endpoint[] === nothing) && error("Pollis.llama_server runs only in the Julia REPL or a notebook of Pollis.")
	answer = server.JSONRPC.send_request(server.conn_endpoint[], "pollis/llamaServer", Dict("model" => model, "embeddings" => embeddings, "thinking" => thinking, "images" => images))
	haskey(answer, "error") && error(answer["error"])
	return answer["url"]::String
end

"""
    Pollis.stop_llama_server(model; embeddings = false, thinking = false, images = false)

Stops the llama-server that `Pollis.llama_server` started for `model` with the same settings, and returns once it
has ended and its memory is free, so that the next model runs alone in memory.
"""
function stop_llama_server(model::AbstractString; embeddings::Bool = false, thinking::Bool = false, images::Bool = false)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	(server === nothing || server.conn_endpoint[] === nothing) && error("Pollis.stop_llama_server runs only in the Julia REPL or a notebook of Pollis.")
	server.JSONRPC.send_request(server.conn_endpoint[], "pollis/stopLlamaServer", Dict("model" => model, "embeddings" => embeddings, "thinking" => thinking, "images" => images))
	return nothing
end

"""
    Pollis.atr_systems()

The functions of Compare ATR Systems (`atr_systems.jl`), which run other systems of automatic text recognition on the
pages a document's transcription reads, Kraken 7.2 and vision-language models, loaded into `Main` as the module
`ATRSystems` the first time, after Seshat.jl, which must be loaded first; gives the module. Followed by `using .ATRSystems`,
its functions are called by their names.

```julia
using Seshat
Pollis.atr_systems(); using .ATRSystems
```
"""
function atr_systems()
	isdefined(Main, :Seshat) || error("Pollis.atr_systems needs Seshat.jl: run `using Seshat` first.")
	isdefined(Main, :ATRSystems) || Base.include(Main, joinpath(@__DIR__, "atr_systems.jl"))
	return Base.invokelatest(getfield, Main, :ATRSystems)
end

"""
    Pollis.remote_computing()

The functions of Explore > Remote Computing and of Tune GPU Settings (`remote_computing.jl`), which run a Julia job on another computer, your own
by SSH, Kaggle's or Google Colab's, and bring back its results, loaded into `Main` as the module `RemoteComputing` the
first time, after HTTP.jl and JSON3.jl, which it installs when this Julia does not have them; gives the module.

```julia
Pollis.remote_computing(); using .RemoteComputing
```
"""
function remote_computing()
	if !isdefined(Main, :RemoteComputing)
		packages("HTTP", "JSON3")
		Base.include(Main, joinpath(@__DIR__, "remote_computing.jl"))
	end
	return Base.invokelatest(getfield, Main, :RemoteComputing)
end

"""
    Pollis.agent(skill, folder; title = skill)

Starts the coding agent chosen in Compose > Coding Agents, in a terminal of Pollis, to follow the skill `skill` of the
Pollis Agents plugin (the name of its folder, such as `"transcribe-lines"`) in `folder`, which holds what the skill
works on, with the model Compose > Orchestration > Model Routing gives the skill's task. Returns at once: the agent works
in its terminal, and writes its results in `folder`.

```julia
Pollis.agent("transcribe-lines", "vision"; title = "Transcribe 20 Lines")
```
"""
function agent(skill::AbstractString, folder::AbstractString; title::AbstractString = skill)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	(server === nothing || server.conn_endpoint[] === nothing) && error("Pollis.agent runs only in the Julia REPL or a notebook of Pollis.")
	isdir(folder) || error("There is no folder ", folder, ".")
	server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/agent", Dict("skill" => skill, "folder" => abspath(folder), "title" => title))
	return nothing
end

"""
    Pollis.browse(page)

Opens `page` in Pollis' browser: an HTML file, such as the report of a profiler, or a link starting
with `http://` or `https://`. Opened again, the page reloads in the same tab. Outside Pollis, prints
where the page is.

```julia
Pollis.browse(ProfileCanvas.html_file(joinpath(mktempdir(), "flamegraph.html")))
```
"""
function browse(page::AbstractString)
	link = occursin(r"^https?://"i, page)
	!link && !isfile(page) && error("Pollis.browse: there is no file $page.")
	target = link ? String(page) : abspath(page)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	if server === nothing || server.conn_endpoint[] === nothing
		println("Open ", target)
	else
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/browse", Dict("page" => target))
	end
	return nothing
end

"""
    Pollis.browse(pages; page = 1, title = nothing, labels = nothing, save = nothing)

Opens `pages`, the addresses or files of pages to go through in order, such as the images of the leaves of a
manuscript, in one tab of Pollis' browser at page number `page`, with Previous Page, the page and Next Page on the
browser's bar. `title` is the tab's title, with `{page}` for the number of the page and `{label}` for its label, one
of `labels` per page, such as the folio of a leaf. The same pages opened again open in their tab. With `save`, a field
of a step of the page in Pollis that opened them and a value, as `:ecodicesSave => "MsBN 47"`, the bar has Save,
which puts the value into the field and runs the step, as a link of [`Pollis.step_links`](@ref) does.

```julia
Pollis.browse(["https://example.org/1.jpg", "https://example.org/2.jpg"]; title = "Leaf {label}", labels = ["1r", "1v"])
```
"""
function browse(pages::AbstractVector{<:AbstractString}; page::Integer = 1, title::Union{AbstractString, Nothing} = nothing,
		labels::Union{AbstractVector{<:AbstractString}, Nothing} = nothing, save::Union{Pair{Symbol, <:AbstractString}, Nothing} = nothing)
	isempty(pages) && error("Pollis.browse: there are no pages.")
	1 <= page <= length(pages) || error("Pollis.browse: there is no page $page of $(length(pages)).")
	labels === nothing || length(labels) == length(pages) || error("Pollis.browse: $(length(labels)) labels for $(length(pages)) pages.")
	targets = map(pages) do p
		link = occursin(r"^https?://"i, p)
		!link && !isfile(p) && error("Pollis.browse: there is no file $p.")
		link ? String(p) : abspath(p)
	end
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	if server === nothing || server.conn_endpoint[] === nothing
		println("Open ", targets[page])
	else
		options = Dict{String, Any}("urls" => targets, "page" => page)
		title === nothing || (options["title"] = String(title))
		labels === nothing || (options["labels"] = String.(labels))
		save === nothing || (options["save"] = Dict("input" => String(first(save)), "value" => String(last(save))))
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/browse", Dict("page" => targets[page], "pages" => options))
	end
	return nothing
end

"""
    Pollis.pdf(file; page = 1)

Opens the PDF `file` in Pollis' PDF Viewer at page `page`, counted from 1. Outside Pollis, prints where the PDF is.

```julia
Pollis.pdf("kba-BN0047.pdf"; page = 13)
```
"""
function pdf(file::AbstractString; page::Integer = 1)
	isfile(file) || error("Pollis.pdf: there is no file $file.")
	page >= 1 || error("Pollis.pdf: the pages are counted from 1.")
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	if server === nothing || server.conn_endpoint[] === nothing
		println("Open ", abspath(file), ", page ", page)
	else
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/pdf", Dict("file" => abspath(file), "page" => page))
	end
	return nothing
end

"""
    Pollis.step_links(rows, column => input; values = column)

The rows with the values of `column` written as links to a step of the page in Pollis that made the table: shown by
`vscodedisplay`, a click on one puts the value of `values` in that row into the field `input` of the step that has it,
and runs the step, as its button does. The value can be a name, a code or a number: letters, digits, spaces and
`. , : ' / - _`, with brackets only after a space, as `Ms. 12 (2)`.

```julia
vscodedisplay(Pollis.step_links(libraries, :library => :ecodicesLibrary), "e-codices: Libraries and Their Codes")
```
"""
function step_links(rows, link::Pair{Symbol, Symbol}; values::Symbol = first(link))
	column, input = link
	return map(rows) do row
		value = string(getproperty(row, values))
		text = "[$(getproperty(row, column))](pollis:step?$(input)=$(escape_link(value)))"
		merge(row, NamedTuple{(column,)}((text,)))
	end
end

"""
    Pollis.pills(rows, column, label => input; values = nothing, done = nothing, done_label = "Done")
    Pollis.pills(rows, column, [label => input, ...]; values = nothing, done = nothing, done_label = "Done")

The rows with pills under each value of `column`, shown by `vscodedisplay`: `label`, as Save, a link to a step of the
page in Pollis that made the table, as those of [`Pollis.step_links`](@ref), which puts the value into the field
`input` and runs the step, a pill for each of several; or, in place of them, `done_label` in green, as Saved, for a
row where `done(row)` is true, `done_label` being a text or a function of the row that gives one. The value is that
of `values` in the row, by default the text the cell shows.

```julia
Pollis.pills(table, :manuscript, ["Save" => :ecodicesSave, "Save as PDF" => :ecodicesCollate];
	done = r -> r.saved, done_label = r -> r.collated ? "Saved as PDF" : "Saved")
```
"""
pills(rows, column::Symbol, pill::Pair{<:AbstractString, Symbol}; options...) = pills(rows, column, [pill]; options...)
function pills(rows, column::Symbol, links::AbstractVector{<:Pair{<:AbstractString, Symbol}}; values::Union{Symbol, Nothing} = nothing,
		done = nothing, done_label::Union{AbstractString, Function} = "Done")
	return map(rows) do row
		cell = string(getproperty(row, column))
		shown = something(match(r"^\[([^\]]*)\]\(", cell), (captures = [cell],)).captures[1]
		value = values === nothing ? shown : string(getproperty(row, values))
		lines = done !== nothing && done(row) ? ["[$(done_label isa Function ? done_label(row) : done_label)]"] :
			["[$(label)](pollis:step?$(input)=$(escape_link(value)))" for (label, input) in links]
		merge(row, NamedTuple{(column,)}((join([cell; lines], "\n"),)))
	end
end

"""A value written for a link, every character but letters, digits and `-._~` as `%` and its bytes in hexadecimal."""
escape_link(value::AbstractString) = join(occursin(r"^[A-Za-z0-9._~-]$", string(c)) ? string(c) : join("%" * uppercase(string(b; base = 16, pad = 2)) for b in codeunits(string(c))) for c in value)

"""A map of [`Pollis.webmap`](@ref) or [`Pollis.streetview`](@ref): its JSON, which a page in Pollis' browser and notebook outputs draw."""
struct WebMap
	json::String
	"""The plugins of Leaflet it uses, by the names of their folders in `libs/leaflet/plugins`."""
	use::Vector{String}
end
WebMap(json::AbstractString) = WebMap(String(json), String[])

const MAP_MIME = "application/vnd.pollis.map+json"
Base.show(io::IO, ::MIME{Symbol(MAP_MIME)}, map::WebMap) = print(io, map.json)
Base.show(io::IO, ::MIME"text/plain", ::WebMap) = print(io, "Pollis.webmap: a map, drawn from the REPL on a page in Pollis' browser or in the Plots tab, or in a notebook output")

"""The folder of the Julia extension, whose `libs` and `dist` hold the scripts the page of a map loads."""
const EXTENSION_DIR = normpath(joinpath(@__DIR__, "..", ".."))

"""The folder of this session's map pages, made when the first map is shown and removed when Julia exits."""
const MAP_PAGES = Ref("")

"""The `file://` address of a local file, with the characters an address cannot hold percent-encoded."""
function file_url(path::AbstractString)
	unreserved(c) = isascii(c) && (isletter(c) || isdigit(c) || c in "/:-_.~")
	encoded = join(unreserved(c) ? string(c) : join("%" * uppercase(string(b; base = 16, pad = 2)) for b in codeunits(string(c)))
		for c in replace(abspath(path), '\\' => '/'))
	return startswith(encoded, "/") ? "file://" * encoded : "file:///" * encoded
end

"""
The stylesheets and scripts a map needs, without their endings and in the order they load: MapLibre GL JS and Leaflet,
as its reader can choose either, the plugins of Leaflet it uses, first that which draws OpenFreeMap's tiles, and
MapillaryJS for a street-level viewer.
"""
function map_files(map::WebMap, street::Bool)
	libs(parts...) = joinpath(EXTENSION_DIR, "libs", parts...)
	return [libs("maplibre", "maplibre-gl"); libs("leaflet", "leaflet"); [libs("leaflet", "plugins", name, "plugin") for name in ["maplibre"; map.use]];
		street ? [libs("mapillary", "mapillary")] : String[]]
end

"""
    Pollis.mappage(map; open = true)

Writes the page of a map of [`Pollis.webmap`](@ref), [`Pollis.leaflet`](@ref) or [`Pollis.streetview`](@ref), which draws
it with MapLibre GL JS, Leaflet or MapillaryJS and says in text what it shows, and opens it in Pollis' browser with [`Pollis.browse`](@ref). The
REPL shows every map this way, or in the Plots tab, as the setting Plots: Show Maps In says; a notebook draws it in
the cell's output instead. The page is named after the map's
title, so a map shown again with the same title replaces it in its tab, while maps of other titles open beside it.
The pages are kept in a temporary folder, removed when Julia exits. Returns the path of the page.
"""
function mappage(map::WebMap; open::Bool = true)
	script = joinpath(EXTENSION_DIR, "dist", "pollisMapPage.js")
	isfile(script) || error("Pollis.mappage: $(script) is missing: the Julia extension has not been built")
	isempty(MAP_PAGES[]) && (MAP_PAGES[] = mktempdir(; prefix = "pollis-maps-"))
	title = match(r"\"title\":\"((?:[^\"\\]|\\.)*)\"", map.json)
	slug = lowercase(join(eachmatch(r"[A-Za-z0-9]+", title === nothing ? "" : title[1]) .|> (m -> m.match), "-"))
	street = occursin("\"streetview\":{", map.json)
	beside = street && occursin(r"\"streetview\":\{.*\"map\":true"s, map.json)
	name = first(isempty(slug) ? (street ? "viewer" : "map") : slug, 80) * (street ? (beside ? "-viewer-and-map" : "-viewer") : "")
	files = map_files(map, street)
	links = join([["<link rel=\"stylesheet\" href=\"$(file_url(file * ".css"))\">" for file in files]; ["<script src=\"$(file_url(file * ".js"))\"></script>" for file in files]], "\n")
	page = joinpath(MAP_PAGES[], name * ".html")
	# the map's JSON goes into a script: a </script> in a value must not end it
	write(page, """
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Map</title>
$(links)
<script src="$(file_url(script))"></script>
<style>
html, body { margin: 0; height: 100%; background: #ffffff; }
#pollis-map { position: absolute; inset: 0; }
.pollis-map-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
</head>
<body>
<main id="pollis-map" class="pollis-map"></main>
<section id="pollis-map-text" class="pollis-map-text" aria-label="What the map shows"></section>
<script>
PollisMap.draw(document.getElementById("pollis-map"), document.getElementById("pollis-map-text"), $(replace(map.json, "</" => "<\\/")))
</script>
</body>
</html>
""")
	open && browse(page)
	return page
end

# The REPL's display writes a map's page and sends it to Pollis with the map, which shows one of them, on its page in
# Pollis' browser or in the Plots tab, as the setting Plots: Show Maps In says; a notebook kernel has a display of its
# own, which draws the map in the cell's output.
function showmap(map::WebMap)
	page = mappage(map; open = false)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	if server === nothing || server.conn_endpoint[] === nothing
		println("Open ", page)
	else
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/map", Dict("page" => page, "json" => map.json))
	end
	return nothing
end
if isdefined(Main, :VSCodeServer) && isdefined(Main.VSCodeServer, :InlineDisplay)
	@eval Base.display(::Main.VSCodeServer.InlineDisplay, map::WebMap) = showmap(map)
end

"""The versions of MapLibre GL JS, MapillaryJS and Leaflet in the extension's `libs`, which a Pluto notebook loads from jsDelivr."""
const MAPLIBRE_VERSION = "5.24.0"
const MAPILLARY_VERSION = "4.1.2"
const LEAFLET_VERSION = "1.9.4"

"""
The HTML of a map of [`Pollis.webmap`](@ref) or [`Pollis.streetview`](@ref) in the output of a cell of a Pluto notebook,
drawn as on its page, with the text of what it shows. A Pluto notebook's page cannot read the extension's files, so it
loads MapLibre GL JS, Leaflet and MapillaryJS from jsDelivr, at the versions the extension bundles, as Pluto loads its own
page, and the plugins of Leaflet are written into the output.
"""
function plutomap(map::WebMap)
	script = joinpath(EXTENSION_DIR, "dist", "pollisMapPage.js")
	isfile(script) || error("Pollis: $(script) is missing: the Julia extension has not been built")
	cdn(package, version, file) = "https://cdn.jsdelivr.net/npm/$(package)@$(version)/dist/$(file)"
	street = occursin("\"streetview\":{", map.json)
	scripts = [cdn("maplibre-gl", MAPLIBRE_VERSION, "maplibre-gl.js"); cdn("leaflet", LEAFLET_VERSION, "leaflet.js"); street ? [cdn("mapillary-js", MAPILLARY_VERSION, "mapillary.js")] : String[]]
	styles = [cdn("maplibre-gl", MAPLIBRE_VERSION, "maplibre-gl.css"); cdn("leaflet", LEAFLET_VERSION, "leaflet.css"); street ? [cdn("mapillary-js", MAPILLARY_VERSION, "mapillary.css")] : String[]]
	id = "pollis-map-" * string(rand(UInt64); base = 16)
	# a </script> in the script or in a value of the map must not end the script it is in
	safe(text) = replace(text, "</" => "<\\/")
	plugin(name, file) = read(joinpath(EXTENSION_DIR, "libs", "leaflet", "plugins", name, file), String)
	plugins = ["maplibre"; map.use]
	return """
$(join(("<link rel=\"stylesheet\" href=\"$(s)\">" for s in styles), "\n"))
<style>$(join((plugin(name, "plugin.css") for name in plugins), "\n"))</style>
<div id="$(id)" style="position: relative; height: 480px;">
<div class="pollis-map" style="position: absolute; inset: 0;"></div>
<section aria-label="What the map shows" style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;"></section>
</div>
<script>$(safe(read(script, String)))</script>
<script>
(async () => {
	const output = document.getElementById("$(id)")
	const load = src => (window.pollisScripts ??= {})[src] ??= new Promise((resolve, reject) => {
		const element = document.createElement("script")
		element.src = src
		element.onload = resolve
		element.onerror = () => reject(new Error("Cannot load " + src))
		document.head.append(element)
	})
	try {
		for (const src of [$(join(json_text.(scripts), ", "))]) {
			await load(src)
		}
		// the plugins of Leaflet run once it is there, each once in the notebook
		for (const [name, text] of [$(join(("[$(json_text(name)), $(safe(json_text(plugin(name, "plugin.js"))))]" for name in plugins), ", "))]) {
			if (!(window.pollisPlugins ??= {})[name]) {
				window.pollisPlugins[name] = true
				document.head.append(Object.assign(document.createElement("script"), { textContent: text }))
			}
		}
		const map = window.PollisMap.output(output.firstElementChild, output.lastElementChild, $(safe(map.json)))
		if (typeof invalidation !== "undefined") {
			invalidation.then(() => map.remove())
		}
	} catch (error) {
		output.firstElementChild.textContent = String(error && error.message || error)
	}
})()
</script>
"""
end

# A Pluto notebook runs in a process of its own, which shows the HTML of a map in the cell's output
if isdefined(Main, :PlutoRunner)
	Base.show(io::IO, ::MIME"text/html", map::WebMap) = print(io, plutomap(map))
end

"""
    Pollis.layer(geojson; name = "", color = nothing, column = nothing, opacity = 0.6, years = nothing, side = nothing, visible = true)

A layer of [`Pollis.webmap`](@ref): `geojson` is a GeoJSON text or the path of a GeoJSON file, in
longitude and latitude on WGS 84. The features are drawn in `color` (a CSS colour such as `"#e15759"`;
by default one of the map's palette), or coloured by the property `column`: a scale for numbers, a
colour per value for text: twelve values get a colour each, in the order of their text (Day 2 before Day 10), and
of more, the twelve most common, the others one grey. `opacity` is that of polygons, from 0 to 1.

A map of several layers has a box for each in its legend, which shows or hides the layer; `visible = false` hides
it when the map opens, so the reader can choose between, say, two colourings of the same places.

`years` names the two properties that give the first and last year of a feature, such as
`("starts", "ends")`: the map then has a year slider with Play, and shows each feature in its years,
both included. Years are whole numbers, negative for BCE, and a year left null sets no limit on that
side; for events, name one property twice. Coloured by a column of text, such a layer colours every
value by its text, so two values can look alike, and pointing at a feature shows its value and years.

`side = "left"` or `"right"` draws the layer only on that side of a line that the reader drags across the map (a
swipe); see [`Pollis.webmap`](@ref).
"""
function layer(geojson::AbstractString; name::AbstractString = "", color::Union{AbstractString, Nothing} = nothing,
		column::Union{AbstractString, Nothing} = nothing, opacity::Real = 0.6,
		years::Union{Tuple{AbstractString, AbstractString}, Nothing} = nothing, side::Union{AbstractString, Nothing} = nothing,
		visible::Bool = true)
	text = geojson_text(geojson)
	# a name mistyped in years would otherwise give a map without its slider
	for key in something(years, ())
		occursin(json_text(key), text) || error("Pollis.layer: the GeoJSON has no property $(key), which years names.")
	end
	return (geojson = text, name = String(name), color = color, column = column, opacity = Float64(opacity), years = years, side = map_side(side),
		visible = visible)
end

"""
    Pollis.layer(points; names = nothing, options...)
    Pollis.layer(curves; names = nothing, closed = false, options...)

A layer of [`Pollis.webmap`](@ref) of places computed in Julia, with no GeoJSON to write: `points` is a vector of
`(longitude, latitude)`, in degrees, and `curves` a vector of such vectors, each drawn as a line through its points, or,
with `closed = true`, as the polygon they go round. `names` has a name for each point or curve, shown on a click, and
`column = "name"` colours them by it. A third number of a point is its height in metres, for the profile of a route that
[`Pollis.leaflet`](@ref) draws. A curve that crosses the 180th meridian stays in one piece. The other options are
those of a layer of GeoJSON. A line is straight on the map between two of its points: a great circle, or any other
curve of the sphere, is given by enough of them.

```julia
Pollis.webmap(Pollis.layer([(11.34, 44.49), (-74.01, 40.71)]; names = ["Bologna", "New York"]); globe = true)
```
"""
function layer(shapes::AbstractVector; names::Union{AbstractVector{<:AbstractString}, Nothing} = nothing, closed::Bool = false, options...)
	names === nothing || length(names) == length(shapes) || error("Pollis.layer: $(length(names)) names for $(length(shapes)) points or curves.")
	features = map(enumerate(shapes)) do (index, shape)
		properties = names === nothing ? "" : string("\"name\":", json_text(names[index]))
		string("{\"type\":\"Feature\",\"properties\":{", properties, "},\"geometry\":", geometry_json(shape, closed), "}")
	end
	return layer(string("{\"type\":\"FeatureCollection\",\"features\":[", join(features, ","), "]}"); options...)
end

"""The GeoJSON geometry of a point, `(longitude, latitude)`, or of a curve, a vector of them."""
const Position = Union{Tuple{Real, Real}, Tuple{Real, Real, Real}}
geometry_json(point::Position, ::Bool) = string("{\"type\":\"Point\",\"coordinates\":", position_json(point), "}")
function geometry_json(curve::AbstractVector{<:Position}, closed::Bool)
	length(curve) >= (closed ? 3 : 2) || error("Pollis.layer: a curve has at least two points, and a closed one three.")
	# each longitude the one nearest that before it, so that no line goes round the world at the 180th meridian
	path = Tuple[Float64.(first(curve))]
	for point in Iterators.drop(curve, 1)
		push!(path, (point[1] + 360 * round((path[end][1] - point[1]) / 360), Float64.(Base.tail(point))...))
	end
	closed && path[end] != path[1] && push!(path, path[1])
	line = string("[", join(position_json.(path), ","), "]")
	return closed ? string("{\"type\":\"Polygon\",\"coordinates\":[", line, "]}") : string("{\"type\":\"LineString\",\"coordinates\":", line, "}")
end

position_json(point) = string("[", join(json_text.(point), ","), "]")

"""
    Pollis.tiles(url; name = "", opacity = 1.0, attribution = "", legend = nothing, tilesize = 256, maxzoom = 22, side = nothing, visible = true)

A layer of raster tiles for [`Pollis.webmap`](@ref): imagery, or a map that a tile server draws. `url` is the
address of one tile, with `{z}`, `{x}` and `{y}` in it (an XYZ service, or WMTS in its REST form), or a WMS
GetMap request in EPSG:3857 whose box is `{bbox-epsg-3857}`, or, on a map of [`Pollis.leaflet`](@ref) in a national
grid, one in that grid whose box is `{bbox}`. The tiles are drawn under the base map's labels,
at `opacity` from 0 to 1, and `attribution` is shown in the corner of the map, as the service asks. `legend`
is the address of an image the legend shows under the layer's name, such as a WMS GetLegendGraphic request.
`tilesize` is the width of a tile in pixels, and `maxzoom` the highest zoom the service has tiles for: the
map enlarges those beyond it. `side = "left"` or `"right"` draws the layer only on that side of a line that the
reader drags across the map (a swipe), as an old map beside today's; see [`Pollis.webmap`](@ref). `visible = false`
hides the layer when the map opens, until the reader ticks its box in the legend.

```julia
Pollis.webmap(Pollis.tiles("https://tile.openstreetmap.org/{z}/{x}/{y}.png"; name = "OpenStreetMap",
	attribution = "© OpenStreetMap contributors", maxzoom = 19); center = (11.34, 44.49), zoom = 12)
```
"""
function tiles(url::AbstractString; name::AbstractString = "", opacity::Real = 1.0, attribution::AbstractString = "",
		legend::Union{AbstractString, Nothing} = nothing, tilesize::Integer = 256, maxzoom::Integer = 22, side::Union{AbstractString, Nothing} = nothing,
		visible::Bool = true)
	occursin(r"\{bbox(-epsg-3857)?\}|\{z\}.*\{[xy]\}"s, url) ||
		error("Pollis.tiles: the address has neither {z}, {x} and {y} nor {bbox-epsg-3857} or {bbox} in it: $(first(url, 120))")
	return (tiles = String(url), name = String(name), opacity = Float64(opacity), attribution = String(attribution),
		legend = legend === nothing ? nothing : String(legend), tilesize = Int(tilesize), maxzoom = Int(maxzoom), side = map_side(side),
		visible = visible)
end

"""The side of the swipe a layer is drawn on: `nothing` for both, else `"left"` or `"right"`."""
function map_side(side::Union{AbstractString, Nothing})
	side === nothing || side in ("left", "right") || error("Pollis: side is \"left\", \"right\" or nothing, not \"$(side)\"")
	return side === nothing ? nothing : String(side)
end

"""
    Pollis.picture(url; name = "", attribution = "")

An image to stand on the left of a map of [`Pollis.webmap`](@ref), given as its `beside`: an image without
coordinates, such as a scan of an old map, which can be moved and enlarged on its own while the map on the right
shows the same region today. `url` is the address of a JPEG or PNG image on a server that lets web pages read it
(as IIIF image servers and Wikimedia Commons do), at most about 4,000 pixels wide; `name` and `attribution` are
shown under it.

```julia
Pollis.webmap(; beside = Pollis.picture("https://example.org/iiif/map/full/4000,/0/default.jpg"; name = "A map of 1569"),
	center = (0, 20), zoom = 1)
```
"""
function picture(url::AbstractString; name::AbstractString = "", attribution::AbstractString = "")
	startswith(url, r"https?://") || error("Pollis.picture: the address is not of a web page: $(first(url, 120))")
	return (picture = String(url), name = String(name), attribution = String(attribution))
end

"""
    Pollis.webmap(layers...; style = nothing, center = nothing, zoom = nothing, title = "", year = nothing, labels = true, beside = nothing, globe = false, library = "maplibre")

A web map, on a page in Pollis' browser or in the Plots tab from the REPL (see [`Pollis.mappage`](@ref)), or in a notebook
output: OpenStreetMap's own map, with layers on it, drawn in the order given. Two lists on the map let its reader choose
another base map, one of OpenFreeMap's, and the library that draws it, MapLibre GL JS or Leaflet, whatever it opens with;
the options that keep the choice in the code are then shown under them. Each layer is a [`Pollis.layer`](@ref) of GeoJSON
features, or of points and curves computed in Julia, a [`Pollis.tiles`](@ref) of raster tiles, or a GeoJSON text or file
drawn with the defaults.
`style` is `"openstreetmap"`, or a style of OpenFreeMap, drawn from OpenStreetMap's data: `"positron"` (light grey),
`"bright"`, `"liberty"`, `"dark"` or `"fiord"`, or the address of a MapLibre style. OpenStreetMap's servers are run on
donations and promise no service: when they do not answer, the map is drawn on OpenFreeMap's, with a notice that says so.
`library` is `"maplibre"` or `"leaflet"`: [`Pollis.leaflet`](@ref) has what only Leaflet and its plugins draw. Without
`center` (longitude, latitude) the map fits the GeoJSON layers; `zoom` runs from 0 (the world) to about 18 (a street), the
same in both libraries. Clicking a feature shows its attributes, with the picture of an attribute `image` that is
the address of one (`https://...`), such as a painting of a stage of a journey, above them.

When a layer has `years`, a slider under the map moves through them, with Play, and opens on `year`, by
default the first. `labels = false` takes the names and borders of today off the base map, which is then OpenFreeMap's
`"positron"`, as OpenStreetMap's pictures hold them. `globe = true` draws the
map on a globe, which a drag turns, rather than flat.

When a layer has `side = "left"` or `"right"`, a line divides the map, which the reader drags, or moves with the
arrow keys: the layers of each side show on that side of it, and the others on both, so an old map can be swiped
over today's. `beside` is a [`Pollis.picture`](@ref), an image that stands on the left of the map.

```julia
Pollis.webmap(Pollis.layer("municipalities.geojson"; column = "population"); style = "bright")
Pollis.webmap(Pollis.layer("states.geojson"; column = "name", years = ("starts", "ends")); year = 1500, labels = false)
Pollis.webmap(Pollis.tiles(old_map_tiles; name = "1830", side = "left"), Pollis.tiles(aerial_tiles; name = "Today", side = "right");
	center = (2.35, 48.86), zoom = 13)
```
"""
function webmap(layers::Union{AbstractString, NamedTuple}...; style::Union{AbstractString, Nothing} = nothing,
		center::Union{Tuple{Real, Real}, AbstractVector{<:Real}, Nothing} = nothing, zoom::Union{Real, Nothing} = nothing,
		title::AbstractString = "", year::Union{Real, Nothing} = nothing, labels::Bool = true, beside::Union{NamedTuple, Nothing} = nothing,
		globe::Bool = false, library::AbstractString = "maplibre")
	beside === nothing || haskey(beside, :picture) || error("Pollis.webmap: beside is a Pollis.picture")
	style = something(style, labels ? "openstreetmap" : "positron")
	labels || style != "openstreetmap" || error("Pollis.webmap: the names are part of OpenStreetMap's pictures, so labels = false needs another style, such as \"positron\".")
	library in ("maplibre", "leaflet") || error("Pollis.webmap: library is \"maplibre\" or \"leaflet\", not \"$(library)\"")
	parts = [layer isa NamedTuple ? layer : Pollis.layer(layer) for layer in layers]
	side_json(part) = (get(part, :side, nothing) === nothing ? "" : ",\"side\":" * json_text(part.side)) *
		(get(part, :visible, true) ? "" : ",\"visible\":false")
	layer_json(part, index) = haskey(part, :leaflet) ? leaflet_layer_json(part, index) : haskey(part, :tiles) ?
		string("{\"name\":", json_text(isempty(part.name) ? "Layer $(index)" : part.name), ",\"tiles\":", json_text(part.tiles),
			",\"opacity\":", json_text(part.opacity), ",\"attribution\":", json_text(part.attribution),
			",\"legendImage\":", json_text(part.legend), ",\"tileSize\":", json_text(part.tilesize), ",\"maxzoom\":", json_text(part.maxzoom), side_json(part), "}") :
		string("{\"name\":", json_text(isempty(part.name) ? "Layer $(index)" : part.name),
			",\"color\":", json_text(part.color), ",\"column\":", json_text(part.column),
			",\"opacity\":", json_text(part.opacity),
			part.years === nothing ? "" : ",\"years\":[$(join(json_text.(part.years), ","))]", side_json(part), ",\"data\":", part.geojson, "}")
	json_layers = join([layer_json(part, index) for (index, part) in enumerate(parts)], ",")
	use = unique(String[part.leaflet for part in parts if haskey(part, :leaflet)])
	isempty(use) || library == "leaflet" || error("Pollis.webmap: a layer of Pollis.flow, Pollis.scan or Pollis.iiif is drawn by a plugin of Leaflet: use Pollis.leaflet")
	return WebMap(string("{\"style\":", json_text(style), library == "leaflet" ? ",\"library\":\"leaflet\"" : "", ",\"center\":", json_text(center === nothing ? nothing : collect(Float64, center)),
		",\"zoom\":", json_text(zoom), ",\"title\":", json_text(title),
		year === nothing ? "" : string(",\"year\":", json_text(year)), labels ? "" : ",\"labels\":false", globe ? ",\"globe\":true" : "",
		beside === nothing ? "" : string(",\"picture\":{\"url\":", json_text(beside.picture), ",\"name\":", json_text(beside.name),
			",\"attribution\":", json_text(beside.attribution), "}"),
		",\"layers\":[", json_layers, "]}"), use)
end

"""
    Pollis.leaflet(layers...; plugins = String[], start = "", grid = nothing, options...)

A map of [`Pollis.webmap`](@ref) that opens drawn by Leaflet, with the same layers and options, for what the plugins of
Leaflet add. Its reader can choose MapLibre GL JS on the map when the map uses none of them.

`plugins` names those that come with Pollis and change how lines are drawn, `"ant-path"`, whose lines move from their
first point to their last, as journeys and trade routes do, and `"elevation"`, which draws under the map the height
profile of the first line whose points have a height; and the paths of the files, `.js` and `.css`, of any other plugin
of Leaflet 1.9, which `start`, a few lines of JavaScript, then sets going: it is given `map`, `L` and `layers`, the layers
as Leaflet holds them.

Other plugins come with a layer or an option: [`Pollis.flow`](@ref) draws wind and currents, [`Pollis.scan`](@ref) lays an
image on the map, to be pulled by its corners until it fits, [`Pollis.iiif`](@ref) opens a library's scan to its finest
detail, and `grid`, a [`Pollis.grid`](@ref), draws the map in a national grid, whose tiles or WMS are then its base map.

A year slider, layers on either side of a line, an image beside the map and a globe are MapLibre's.

```julia
route = [(11.34, 44.49, 54), (11.25, 44.42, 180), (11.13, 44.33, 640)]
Pollis.leaflet(Pollis.layer([route]; name = "Route"); plugins = ["ant-path", "elevation"])
```
"""
function leaflet(layers::Union{AbstractString, NamedTuple}...; plugins::AbstractVector{<:AbstractString} = String[], start::AbstractString = "",
		grid::Union{NamedTuple, Nothing} = nothing, options...)
	for (option, what) in (:globe => "a globe", :beside => "an image beside the map", :year => "the slider of the years")
		get(options, option, nothing) in (nothing, false) || error("Pollis.leaflet: Leaflet does not draw $(what): use Pollis.webmap")
	end
	for part in layers
		part isa NamedTuple || continue
		get(part, :years, nothing) === nothing || error("Pollis.leaflet: Leaflet does not draw the slider of the years: use Pollis.webmap")
		get(part, :side, nothing) === nothing || error("Pollis.leaflet: Leaflet does not draw layers on either side of a line: use Pollis.webmap")
	end
	any(part -> part isa NamedTuple && haskey(part, :iiif), layers) && length(layers) > 1 && error("Pollis.leaflet: a Pollis.iiif is shown alone, as it has no place on a map")
	base = webmap(layers...; options..., library = "leaflet")
	named = ("ant-path", "elevation")
	files = filter(!in(named), plugins)
	texts(ending) = [read(file, String) for file in files if endswith(lowercase(file), ending)]
	for file in files
		occursin(r"\.(js|css)$"i, file) || error("Pollis.leaflet: $(file) is neither $(join(named, " nor ")), nor the .js or .css file of a plugin")
		isfile(file) || error("Pollis.leaflet: there is no file $(file)")
	end
	use = unique([base.use; grid === nothing ? String[] : ["proj4"]; filter(in(named), plugins)])
	own = isempty(files) && isempty(start) ? "" : string(",\"own\":{\"scripts\":[", join(json_text.(texts(".js")), ","), "],\"styles\":[", join(json_text.(texts(".css")), ","),
		"],\"start\":", json_text(start), "}")
	return WebMap(string(chop(base.json), ",\"use\":[", join(json_text.(use), ","), "]", grid === nothing ? "" : ",\"grid\":" * grid.json, own, "}"), use)
end

"""The JSON of a layer that a plugin of Leaflet draws."""
leaflet_layer_json(part, index) = string("{\"name\":", json_text(isempty(part.name) ? "Layer $(index)" : part.name), ",", part.json, "}")

"""
    Pollis.flow(longitudes, latitudes, east, north; name = "Wind")

A layer of wind or of a current for [`Pollis.leaflet`](@ref), drawn as moving lines coloured by speed. `longitudes` and
`latitudes` are the evenly spaced coordinates of a grid, and `east[i, j]` and `north[i, j]` the speeds towards the east
and the north, in metres per second, at `longitudes[i]` and `latitudes[j]`. Pointing at the map gives the speed there,
and the direction it blows or flows towards.

```julia
longitudes, latitudes = 0:10, 40:50
Pollis.leaflet(Pollis.flow(longitudes, latitudes, [-(y - 45) for x in longitudes, y in latitudes], [x - 5 for x in longitudes, y in latitudes]))
```
"""
function flow(longitudes::AbstractVector{<:Real}, latitudes::AbstractVector{<:Real}, east::AbstractMatrix, north::AbstractMatrix; name::AbstractString = "Wind")
	size(east) == size(north) == (length(longitudes), length(latitudes)) ||
		error("Pollis.flow: $(length(longitudes)) longitudes and $(length(latitudes)) latitudes need matrices of that size, not $(size(east)) and $(size(north))")
	evenly(values) = length(values) > 1 && all(step -> isapprox(step, values[2] - values[1]; rtol = 1e-3), diff(values))
	evenly(longitudes) && evenly(latitudes) || error("Pollis.flow: the longitudes and the latitudes are each evenly spaced, two or more")
	# the plugin reads the values row by row, from the north west
	across = longitudes[1] < longitudes[end] ? (1:length(longitudes)) : (length(longitudes):-1:1)
	down = latitudes[1] > latitudes[end] ? (1:length(latitudes)) : (length(latitudes):-1:1)
	west, east_end = extrema(longitudes)
	south, north_end = extrema(latitudes)
	missing_at(value) = ismissing(value) || !isfinite(value)
	part(values, number) = string("{\"header\":{\"parameterCategory\":2,\"parameterNumber\":", number, ",\"refTime\":\"\",\"lo1\":", json_text(Float64(west)), ",\"la1\":", json_text(Float64(north_end)),
		",\"lo2\":", json_text(Float64(east_end)), ",\"la2\":", json_text(Float64(south)), ",\"dx\":", json_text((east_end - west) / (length(longitudes) - 1)), ",\"dy\":", json_text((north_end - south) / (length(latitudes) - 1)),
		",\"nx\":", length(longitudes), ",\"ny\":", length(latitudes), "},\"data\":[",
		join((missing_at(values[i, j]) ? "null" : json_text(Float64(values[i, j])) for j in down for i in across), ","), "]}")
	speeds = [hypot(u, v) for (u, v) in zip(east, north) if !missing_at(u) && !missing_at(v)]
	isempty(speeds) && error("Pollis.flow: no point of the grid has a speed")
	return (leaflet = "velocity", name = String(name), json = string("\"flow\":[", part(east, 2), ",", part(north, 3), "],\"maximum\":", json_text(Float64(max(maximum(speeds), eps()))),
		",\"box\":", json_text(Float64[west, south, east_end, north_end])))
end

"""
    Pollis.scan(image; corners = nothing, opacity = 0.7, name = "", attribution = "")

An image, such as an old map without coordinates, laid on a map of [`Pollis.leaflet`](@ref), where its corners are pulled
until it fits the map under it. `image` is the address of a JPEG or PNG image, or a file. A box on the map gives the
corners where they are, as `corners = [...]`, to be copied into the code, so that the image opens there: four
`(longitude, latitude)`, clockwise from the top left. Without `corners` the image opens in the middle of the map.

```julia
Pollis.leaflet(Pollis.scan("plan.jpg"; name = "Plan of 1890"); center = (11.34, 44.49), zoom = 13)
```
"""
function scan(image::AbstractString; corners::Union{AbstractVector{<:Tuple{Real, Real}}, Nothing} = nothing, opacity::Real = 0.7, name::AbstractString = "", attribution::AbstractString = "")
	corners === nothing || length(corners) == 4 || error("Pollis.scan: an image has four corners, not $(length(corners))")
	return (leaflet = "distortable-image", name = isempty(name) ? "Image" : String(name), json = string("\"scan\":", json_text(image_address(image)), ",\"opacity\":", json_text(Float64(opacity)), ",\"attribution\":", json_text(attribution),
		corners === nothing ? "" : string(",\"corners\":[", join(position_json.(corners), ","), "]")))
end

"""The address of an image as it is, or the image of a file, written as an address that holds it."""
function image_address(image::AbstractString)
	occursin(r"^https?://"i, image) && return String(image)
	path = expanduser(image)
	isfile(path) || error("Pollis.scan: $(image) is neither the address of an image nor a file")
	kind = get(Dict(".jpg" => "jpeg", ".jpeg" => "jpeg", ".png" => "png", ".webp" => "webp", ".gif" => "gif"), lowercase(splitext(path)[2]), nothing)
	kind === nothing && error("Pollis.scan: $(image) is not a JPEG, PNG, WebP or GIF image")
	filesize(path) <= 30_000_000 || error("Pollis.scan: $(image) has $(round(Int, filesize(path) / 1e6)) MB, and a map takes images of at most 30 MB")
	return string("data:image/", kind, ";base64,", invokelatest(Base.require(BASE64).base64encode, read(path)))
end

"""
    Pollis.iiif(address; name = "", attribution = "")

A scan of a library, archive or museum that serves its images by IIIF, for [`Pollis.leaflet`](@ref): the parts in view are
loaded as they are enlarged, to the finest detail of the scan. `address` is that of the image's `info.json`, or of the
image without it. The scan is shown alone, on no map.

```julia
Pollis.leaflet(Pollis.iiif("https://example.org/iiif/map/info.json"; name = "A map of 1569"))
```
"""
function iiif(address::AbstractString; name::AbstractString = "", attribution::AbstractString = "")
	startswith(address, r"https?://"i) || error("Pollis.iiif: the address is not of a web page: $(first(address, 120))")
	info = endswith(address, "info.json") ? String(address) : rstrip(address, '/') * "/info.json"
	return (leaflet = "iiif", iiif = true, name = isempty(name) ? "Scan" : String(name), json = string("\"iiif\":", json_text(info), ",\"attribution\":", json_text(attribution)))
end

"""
    Pollis.grid(code, definition; resolutions, origin = nothing)

A national grid, or any other projection, in which [`Pollis.leaflet`](@ref) draws a map, as its `grid`. `code` is its name,
such as `"EPSG:27700"`, `definition` its parameters as PROJ writes them (`+proj=...`), without a grid of shifts,
`resolutions` the metres of a pixel at each level, from the widest, and `origin` the corner from which its tiles are
counted, when the service has tiles. The map has no base map but the [`Pollis.tiles`](@ref) it is given, in the same grid;
its zoom is the number of a level, from 0.

```julia
british = Pollis.grid("EPSG:27700", "+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs";
	resolutions = [1000, 500, 200, 100, 50, 20, 10, 5])
Pollis.leaflet(Pollis.layer([(-0.1276, 51.5072)]; names = ["London"]); grid = british, center = (-2, 54), zoom = 0)
```
"""
function grid(code::AbstractString, definition::AbstractString; resolutions::AbstractVector{<:Real}, origin::Union{Tuple{Real, Real}, Nothing} = nothing)
	occursin("+proj=", definition) || error("Pollis.grid: the definition has no +proj= in it: $(first(definition, 120))")
	isempty(resolutions) && error("Pollis.grid: a grid has at least one resolution")
	issorted(resolutions; rev = true) && last(resolutions) > 0 || error("Pollis.grid: the resolutions are positive, from the widest to the finest")
	return (json = string("{\"code\":", json_text(code), ",\"definition\":", json_text(definition), ",\"resolutions\":", json_text(collect(Float64, resolutions)),
		origin === nothing ? "" : ",\"origin\":" * json_text(collect(Float64, origin)), "}"),)
end

"""
    Pollis.streetview(image, layers...; token = ENV["MAPILLARY_ACCESS_TOKEN"], map = false, style = nothing,
        center = nothing, zoom = 17, title = "")

A street-level viewer of Mapillary's images, drawn with MapillaryJS on a page in Pollis' browser or in the Plots tab
from the REPL (see [`Pollis.mappage`](@ref)), or in a notebook output: it opens on the image whose id is `image`; dragging looks around, the arrows walk along the
sequence, and a panorama turns all the way round. `token` is a Mapillary access token (the Mapillary key of
Settings > Credentials sets `MAPILLARY_ACCESS_TOKEN`). The token goes into the output, so a notebook saved with
it keeps the token.

With `map = true`, a map of Mapillary's coverage stands beside the viewer, drawn as [`Pollis.webmap`](@ref) draws
one, with `layers`, `style`, `center` and `zoom`: its lines are the sequences and its dots the images, and a click
on one opens it in the viewer, while a marker on the map follows the viewer as it walks and turns. `title` is shown
over the map, or over the viewer when it stands alone.

```julia
Pollis.streetview("<image id>"; map = true)
```
"""
function streetview(image::Union{AbstractString, Integer}, layers::Union{AbstractString, NamedTuple}...;
		token::AbstractString = get(ENV, "MAPILLARY_ACCESS_TOKEN", ""), map::Bool = false, style::Union{AbstractString, Nothing} = nothing,
		center::Union{Tuple{Real, Real}, AbstractVector{<:Real}, Nothing} = nothing, zoom::Union{Real, Nothing} = 17,
		title::AbstractString = "")
	id = strip(string(image))
	occursin(r"^\d+$", id) || error("Pollis.streetview: $(first(id, 80)) is not the id of a Mapillary image, which is a number.")
	base = webmap(layers...; style, center, zoom, title).json
	return WebMap(string(chop(base), ",\"streetview\":{\"image\":", json_text(id), ",\"token\":", json_text(token),
		",\"map\":", json_text(map), "}}"))
end

"""A GeoJSON text as it is, or the text of the GeoJSON file at that path."""
function geojson_text(geojson::AbstractString)
	text = startswith(lstrip(geojson), "{") ? String(geojson) : isfile(geojson) ? read(geojson, String) :
		error("Pollis.layer: $(first(geojson, 80)) is neither GeoJSON nor the path of a GeoJSON file.")
	return text
end

"""A value as JSON: `nothing` as null, true and false, numbers, text and vectors of numbers."""
json_text(::Nothing) = "null"
json_text(value::Bool) = value ? "true" : "false"
json_text(value::Real) = isfinite(value) ? string(Float64(value)) : "null"
json_text(values::AbstractVector{<:Real}) = string("[", join(json_text.(values), ","), "]")
function json_text(text::AbstractString)
	io = IOBuffer()
	print(io, '"')
	for c in text
		if c == '"' || c == '\\'
			print(io, '\\', c)
		elseif c < ' '
			print(io, "\\u", string(UInt16(c), base = 16, pad = 4))
		else
			print(io, c)
		end
	end
	print(io, '"')
	return String(take!(io))
end

"""
    Pollis.replicate(title, rows; results = "results.csv")

Compares results with published values that are exact to the digits printed: estimates, test
statistics, a model solved. Prints each value in full, rounded to the published precision and beside
the published value, with the number of decimals they share ("same to 2 decimals"), "one in the last
digit" when not even the units agree but the last printed digit is one off (14016 against 14017), or
"DIFFERENT".

Each row is `(label, value, published)`, `published` written as in the source, `"1,794.3"`, `"-.002"`
or `"2.5e-4"`: its decimals give the published precision. The rows also go to `results`, a CSV file
beside the notebook, replacing those of an earlier run of the same `title`; `results = nothing` writes
none.

```julia
Pollis.replicate("Table 1, column 2", [("intercept", coef(model)[1], "5.085"), ("temperature", coef(model)[2], "-.1156")])
```
"""
function replicate(title::AbstractString, rows; results::Union{AbstractString, Nothing} = "results.csv")
	width = max(26, maximum((length(first(row)) for row in rows); init = 0) + 2)
	println("\n", title, "\n", rpad("", width), lpad("Julia", 16), lpad("rounded", 14), lpad("published", 14))
	records = Vector{Vector{String}}()
	for (label, value, published) in rows
		p, d = printed(published)
		k = findlast(j -> round(value; digits = j) == round(p; digits = j), 0:max(d, 0))  # position in 0:d
		# Not even the units agree: one in the last printed digit (14016 against 14017), or different
		last = abs(round(value; digits = d) - p) <= 1.5 * 10.0^-d
		verdict = k !== nothing ? "same to $(k - 1) decimals" : last ? "one in the last digit" : "DIFFERENT"
		rounded = d < 0 ? string(round(Int, round(value; digits = d))) : fixed(value, d)
		println(rpad(label, width), lpad(fixed(value, max(8, d + 2)), 16), lpad(rounded, 14), lpad(published, 14), "  ", verdict)
		push!(records, [title, string(label), "exact", published, repr(Float64(value)), "", string(d), k === nothing ? "" : string(k - 1), "", verdict])
	end
	record(results, title, records)
	return nothing
end

"""
    Pollis.compare(title, rows; runs = nothing, published_runs = nothing, noisy = true, results = "results.csv")

Compares results with published values that are themselves estimates of a random quantity:
simulations, bootstrap, random forests or neural networks such as LSTNet, rerun with other random
numbers, so that no rerun gives the digits printed. Prints each value with its standard error, rounded
to the published precision and beside the published value, with "within noise" when the two are less
than two standard errors of their difference apart, or "DIFFERENT" and how many. The published value is
known only to the digits printed, so the gap counted is the one beyond half a unit of its last digit:
Julia's 0.1849 is 0.0001 from a published 0.18.

Each row is `(label, value, se, published)`: `value` the mean of Julia's runs, each with its own seed,
and `se` its Monte Carlo standard error, the standard deviation of the runs over the square root of
their number. The standard error of the difference depends on how many runs each value averages:

- `runs` and `published_runs`: Julia's value averages `runs` runs and the published one
  `published_runs`, one when the article reports a single run; the published value's standard error is
  then `se * sqrt(runs / published_runs)`, and that of the difference `se * sqrt(1 + runs / published_runs)`.
- `noisy = true`, without `published_runs`: the published value averages as many runs as Julia's,
  against `sqrt(2) * se`.
- `noisy = false`: the published value is exact, a quantity known without noise, against `se`.

`runs` and `published_runs` can also count the samples of a simulation whose value is their median, as
the standard error of a median falls with the square root of their number as well.

The rows go to `results` as for `Pollis.replicate`.

```julia
errors = [test_error(seed) for seed in 1:20]
Pollis.compare("Table 2, test set error (%)", [("waveform", mean(errors), std(errors) / sqrt(20), "17.2")]; runs = 20, published_runs = 1)
```
"""
function compare(title::AbstractString, rows; runs::Union{Integer, Nothing} = nothing, published_runs::Union{Integer, Nothing} = nothing, noisy::Bool = true, results::Union{AbstractString, Nothing} = "results.csv")
	published_runs === nothing || runs !== nothing || throw(ArgumentError("Pollis.compare: published_runs needs runs, the number of Julia's runs"))
	published_runs === nothing || published_runs >= 1 || throw(ArgumentError("Pollis.compare: published_runs is 1 or more, not $published_runs"))
	# The standard error of the difference, in units of Julia's standard error
	scale = published_runs !== nothing ? sqrt(1 + runs / published_runs) : noisy ? sqrt(2) : 1.0
	noise = published_runs !== nothing ? "Julia: $runs runs; published: $(published_runs == 1 ? "a single run" : "$published_runs runs")" :
		noisy ? "Julia and published: the means of as many runs" : "Julia: the mean of its runs; published: exact"
	width = max(16, maximum((length(first(row)) for row in rows); init = 0) + 2)
	println("\n", title, "  (", noise, ")\n", rpad("", width), lpad("Julia", 10), lpad("se", 8), lpad("rounded", 10), lpad("published", 11))
	records = Vector{Vector{String}}()
	for (label, value, se, published) in rows
		p, d = printed(published)
		# The gap beyond the rounding of the published value, half a unit of its last printed digit
		gap = value - p
		z = sign(gap) * max(abs(gap) - 0.5 * 10.0^-d, 0) / (scale * se)
		verdict = abs(z) < 2 ? "within noise" : "DIFFERENT ($(fixed(z, 1)) se)"
		rounded = d < 0 ? string(round(Int, round(value; digits = d))) : fixed(value, d)
		println(rpad(label, width), lpad(fixed(value, 3), 10), lpad(fixed(se, 3), 8), lpad(rounded, 10), lpad(published, 11), "  ", verdict)
		push!(records, [title, string(label), "noise", published, repr(Float64(value)), repr(Float64(se)), string(d), "", repr(z), verdict])
	end
	record(results, title, records)
	return nothing
end

"""A published value as printed, `"1,794.3"` or `"2.5e-4"`: its value, and its decimals (negative for `"2.5e4"`)."""
function printed(published::AbstractString)
	text = replace(strip(published), "," => "")
	mantissa, exponent = occursin(r"[eE]", text) ? split(text, r"[eE]") : (text, "0")
	decimals = (occursin('.', mantissa) ? length(split(mantissa, '.')[2]) : 0) - parse(Int, exponent)
	return parse(Float64, text), decimals
end

const PRINTF = Base.PkgId(Base.UUID("de0858da-6303-5e67-8744-51eddeeeb8d7"), "Printf")

"""`value` with `digits` decimals, as `@printf("%.2f")` writes it; Printf is loaded the first time."""
function fixed(value::Real, digits::Integer)
	Printf = Base.require(PRINTF)
	return Base.invokelatest(Printf.format, Base.invokelatest(Printf.Format, "%.$(digits)f"), Float64(value))
end

"""The columns of results.csv, one row for each value compared."""
const RESULT_COLUMNS = ["table", "row", "kind", "published", "julia", "se", "printed_decimals", "same_decimals", "z", "verdict"]

"""Writes `records` to the CSV file `path` in place of the rows of an earlier run of `title`; warns and goes on when it cannot."""
function record(path::Union{AbstractString, Nothing}, title::AbstractString, records)
	path === nothing && return nothing
	quoted(field) = occursin(r"[\",\n]", field) ? "\"" * replace(field, "\"" => "\"\"") * "\"" : field
	try
		kept = isfile(path) ? filter(line -> !startswith(line, quoted(title) * ","), readlines(path)[2:end]) : String[]
		lines = [join(RESULT_COLUMNS, ","); kept; [join(quoted.(fields), ",") for fields in records]]
		write(path, join(lines, "\n") * "\n")
	catch error
		@warn "The results were not written to $(abspath(path))" exception = error
	end
	return nothing
end

"""
    Pollis.save_timings(path, about, times; run = "")

Adds a row to the CSV table `path`, made with its folder when there is none: when it is saved; the pairs of `about`,
column => value, as the document, a package's version or the models a panel ran; Julia's version, its threads, the
matrix library and the processor; `run`, which run of the steps in the Julia session the times are of, 1 for the
first, whose times hold the compilation; then the pairs of `times`, a step => the seconds it took, or `nothing` when it
has no time. A column the table does not have yet is added to it, empty in its earlier rows. Pollis's Time Arrow
panels call it from Save Timings, under Run All.
"""
function save_timings(path::AbstractString, about, times; run::AbstractString = "")
	text(value) = value === nothing || value === missing ? "" : string(value)
	row = ["Saved" => Libc.strftime("%Y-%m-%d %H:%M", time())]
	append!(row, [string(column) => text(value) for (column, value) in about])
	append!(row, ["Julia" => string(VERSION), "Threads" => string(Threads.nthreads()), "Matrix Library" => matrix_library(),
		"Processor" => Sys.CPU_NAME, "Run in Session" => run])
	append!(row, [string(step, " (s)") => seconds === nothing ? "" : string(round(seconds; digits = 1)) for (step, seconds) in times])
	quoted(field) = occursin(r"[\",\n]", field) ? "\"" * replace(field, "\"" => "\"\"") * "\"" : field
	line(fields) = join(quoted.(fields), ",") * "\n"
	columns = first.(row)
	earlier = isfile(path) ? csv_rows(read(path, String)) : Vector{String}[]
	mkpath(dirname(abspath(path)))
	if isempty(earlier)
		write(path, line(columns) * line(last.(row)))
	elseif earlier[1] == columns
		open(io -> write(io, line(last.(row))), path, "a")
	else
		# The columns of the table, then those it does not have yet: every row written again under them
		header = [earlier[1]; filter(column -> column ∉ earlier[1], columns)]
		values = Dict(row)
		rows = [[get(Dict(zip(earlier[1], fields)), column, "") for column in header] for fields in earlier[2:end]]
		write(path, line(header) * join(line.(rows)) * line([get(values, column, "") for column in header]))
	end
	println("Timings saved: row ", max(length(earlier) - 1, 0) + 1, " of ", abspath(path))
	return nothing
end

"""The rows of the CSV text `text`, each a vector of its fields, quoted fields read as they were written."""
function csv_rows(text::AbstractString)
	rows = Vector{String}[]
	fields = String[]
	field = IOBuffer()
	inquotes = false
	chars = collect(text)
	i = 1
	while i <= length(chars)
		c = chars[i]
		if inquotes
			if c == '"' && i < length(chars) && chars[i + 1] == '"'
				print(field, '"')
				i += 1
			elseif c == '"'
				inquotes = false
			else
				print(field, c)
			end
		elseif c == '"'
			inquotes = true
		elseif c == ','
			push!(fields, String(take!(field)))
		elseif c == '\n'
			push!(fields, String(take!(field)))
			push!(rows, fields)
			fields = String[]
		elseif c != '\r'
			print(field, c)
		end
		i += 1
	end
	if position(field) > 0 || !isempty(fields)
		push!(fields, String(take!(field)))
		push!(rows, fields)
	end
	return rows
end

const LINEAR_ALGEBRA = Base.PkgId(Base.UUID("37e2e46d-f89d-539d-b4ee-838fcccc9c8e"), "LinearAlgebra")

"""The matrix library Julia's BLAS calls go to, by its name: Accelerate, oneMKL or OpenBLAS."""
function matrix_library()
	LinearAlgebra = Base.require(LINEAR_ALGEBRA)
	libraries = Base.invokelatest(LinearAlgebra.BLAS.get_config).loaded_libs
	isempty(libraries) && return "none"
	name = lowercase(basename(last(libraries).libname))
	return occursin("accelerate", name) ? "Accelerate" : occursin("mkl", name) ? "oneMKL" : occursin("openblas", name) ? "OpenBLAS" : name
end

const REPL_ID = Base.PkgId(Base.UUID("3fa0cd96-eef1-5676-8a61-b3b8758bbffb"), "REPL")

"""
An error that stopped a run of `Pollis.run_first`: the error of a statement, shown with the backtrace up to that
statement, then what did not run because of it. `failed_part` is the part of the run it stopped in, 1 for the first
piece of `example` and one more than their number for `step`; the REPL reports it to Pollis, which marks the code box
of each part as run, failed or not run.
"""
struct RunError <: Exception
	error::Any
	trace::Vector{Base.StackTraces.StackFrame}
	failed_part::Int
	stopped::String
end

function Base.showerror(io::IO, e::RunError)
	Base.invokelatest(showerror, io, e.error, e.trace)
	isempty(e.stopped) || (println(io); printstyled(io, e.stopped; color = :red))
	return nothing
end

# The backtrace of the error itself, not that of run_first, which threw it
Base.showerror(io::IO, e::RunError, ::Any; backtrace = true) = showerror(io, e)

"""
    Pollis.run_first(example, step; first = "the Code Example", then = "this Next Step")

What a Next Step sends to the Julia REPL when the Code Example of its tab has not run there yet, or
has changed since: run the Code Example, then the Next Step, which uses its results. A step of a Time
Arrow panel sends the steps before it as `example`, one piece of code for each step, named together by
`first` (`Steps 1 to 4`), and itself as `step`, named by `then` (`Step 6`). Each statement runs in `Main`
as if typed at the REPL, its value shown unless it ends with `;`. When a piece stops with an error, the
pieces after it and `step` do not run, and the error is thrown as a `Pollis.RunError`, which says so.
"""
function run_first(example::Union{AbstractString, AbstractVector{<:AbstractString}}, step::AbstractString; first::AbstractString = "the Code Example", then::AbstractString = "this Next Step")
	printstyled("Running $first first, so that $then can use the results…\n"; color = :cyan)
	pieces = example isa AbstractString ? [example] : example
	for (part, piece) in enumerate(pieces)
		notify_part(part, length(pieces) + 1)
		stopped = run_statements(piece, uppercasefirst(first))
		stopped === nothing || throw(RunError(stopped..., part, "$(uppercasefirst(then)) did not run, since $first stopped with an error."))
	end
	printstyled("Running $then…\n"; color = :cyan)
	notify_part(length(pieces) + 1, length(pieces) + 1)
	stopped = run_statements(step, uppercasefirst(then))
	stopped === nothing || throw(RunError(stopped..., length(pieces) + 1, ""))
	# all of them ran without an error: the part after the last, so that Pollis knows the end without the terminal
	notify_part(length(pieces) + 2, length(pieces) + 1)
	return nothing
end

"""
    Pollis.run_first(file)

The call of `run_first` that Pollis wrote to `file`, in `~/.pollis/repl`, with the code of the steps it runs: so
that the REPL shows this one line, not all of their code. The file is removed once read.
"""
function run_first(file::AbstractString)
	call = Meta.parse(read(file, String))
	rm(file; force = true)
	Meta.isexpr(call, :call) && call.args[1] == :(Pollis.run_first) ||
		error("$(file) does not hold a call of Pollis.run_first.")
	return Core.eval(Main, call)
end

"""
Tells Pollis that part `part` of the `total` parts of `run_first` starts, those before it having run without an error,
with the notification `pollis/runPart`, so that a page marks each step as it runs; part `total` + 1, that all of them
have run without an error. Outside Pollis, nothing.
"""
function notify_part(part::Integer, total::Integer)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	(server === nothing || server.conn_endpoint[] === nothing) && return nothing
	try
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/runPart", Dict("part" => part, "total" => total))
	catch
		# The marks of the page are not worth stopping the run for
	end
	return nothing
end

"""
Runs each statement of `code` in `Main` as the REPL would. Returns `nothing`, or, at the first error, the error and
its backtrace up to the statement, without the frames of Pollis that ran it, for `run_first` to throw.
"""
function run_statements(code::AbstractString, name::AbstractString)
	REPL = get(Base.loaded_modules, REPL_ID, nothing)
	position = 1
	while position <= ncodeunits(code)
		statement, next = Meta.parse(code, position; filename = name)
		text = code[position:prevind(code, next)]
		# The line the statement starts on, for the errors: after the line breaks before it.
		line = count('\n', SubString(code, 1, prevind(code, position))) + count('\n', text[1:length(text) - length(lstrip(text))]) + 1
		position = next
		statement === nothing && continue
		try
			# The REPL's soft scope, so that a loop at top level assigns the globals it names.
			REPL === nothing || (statement = Base.invokelatest(REPL.softscope, statement))
			value = Base.invokelatest(Core.eval, Main, Expr(:toplevel, LineNumberNode(line, Symbol(name)), statement))
			value === nothing || (REPL !== nothing && Base.invokelatest(REPL.ends_with_semicolon, text)) || Base.invokelatest(display, value)
		catch error
			# Returned, not thrown here, so that run_first throws it outside this catch, without the error as its cause
			trace = stacktrace(catch_backtrace())
			cut = something(findfirst(frame -> frame.func === :run_statements, trace), length(trace) + 1)
			return (error, trace[1:max(cut - 2, 0)])
		end
	end
	return nothing
end

end
