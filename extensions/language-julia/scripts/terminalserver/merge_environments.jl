# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Pollis: fills the Julia environment of a submenu or a toolbox (ARGS[1]) with the packages of the environments of its
# panels (the other ARGS), at the versions they have there, and every package under them, so that nothing is downloaded
# or compiled again: the panels run in the environment they share with what they have in their own. A panel whose
# packages are at other versions than those of the environment, or of a panel before it, is left out, and Add to
# Environment adds them. Run by the Julia extension (pollisEnvironments.ts) as the REPL moves to the environment; only
# reads and writes TOML files, without Pkg.
using TOML

"""What tells two entries of manifests of the same package apart: its version and where it comes from."""
identity_of(entry) = Tuple(get(entry, key, nothing) for key in ("version", "git-tree-sha1", "path", "repo-url", "repo-rev"))

"""Whether the manifest `manifest` is of this Julia's minor version."""
function same_julia(manifest)
    julia = tryparse(VersionNumber, string(get(manifest, "julia_version", "")))
    return julia !== nothing && (julia.major, julia.minor) == (VERSION.major, VERSION.minor)
end

"""The entries of `manifest` by UUID, each with its name."""
function by_uuid(manifest)
    entries = Dict{String, Tuple{String, Dict{String, Any}}}()
    for (name, list) in get(manifest, "deps", Dict{String, Any}()), entry in list
        entries[entry["uuid"]] = (name, entry)
    end
    return entries
end

function merge_environments(target::AbstractString, members::AbstractVector{<:AbstractString})
    project_file = joinpath(target, "Project.toml")
    manifest_file = joinpath(target, "Manifest.toml")
    project = isfile(project_file) ? TOML.parsefile(project_file) : Dict{String, Any}()
    deps = get!(project, "deps", Dict{String, Any}())
    manifest = isfile(manifest_file) ? TOML.parsefile(manifest_file) : Dict{String, Any}("julia_version" => string(VERSION), "manifest_format" => "2.0")
    isfile(manifest_file) && !same_julia(manifest) && return
    entries = by_uuid(manifest)
    registries = get(manifest, "registries", Dict{String, Any}())
    added = String[]
    for member in members
        member_project = joinpath(member, "Project.toml")
        member_manifest = joinpath(member, "Manifest.toml")
        (isfile(member_project) && isfile(member_manifest)) || continue
        wanted = get(TOML.parsefile(member_project), "deps", Dict{String, Any}())
        all(name -> haskey(deps, name), keys(wanted)) && continue
        theirs = TOML.parsefile(member_manifest)
        same_julia(theirs) || continue
        their_entries = by_uuid(theirs)
        # A package of the panel at another version than here: the panel left out
        if any(uuid -> haskey(entries, uuid) && identity_of(entries[uuid][2]) != identity_of(their_entries[uuid][2]), keys(their_entries)) ||
                any(((name, uuid),) -> haskey(deps, name) && deps[name] != uuid, wanted)
            println(stderr, "Pollis: the packages of ", member, " are at other versions than those of ", target, "; Add to Environment adds them.")
            continue
        end
        for (uuid, (name, entry)) in their_entries
            # A package developed from a folder stays where it is
            haskey(entry, "path") && (entry = merge(entry, Dict("path" => abspath(member, entry["path"]))))
            entries[uuid] = (name, entry)
        end
        merge!(registries, get(theirs, "registries", Dict{String, Any}()))
        for (name, uuid) in wanted
            haskey(deps, name) || (deps[name] = uuid; push!(added, name))
        end
    end
    isempty(added) && return
    written = Dict{String, Any}("julia_version" => manifest["julia_version"], "manifest_format" => get(manifest, "manifest_format", "2.0"), "deps" => Dict{String, Any}())
    isempty(registries) || (written["registries"] = registries)
    for (name, entry) in values(entries)
        push!(get!(written["deps"], name, Any[]), entry)
    end
    # Written under temporary names, then moved, so that a Julia reading them never finds them half written
    for (file, content) in ((manifest_file, written), (project_file, project))
        temporary = "$file.$(getpid()).tmp"
        open(io -> TOML.print(io, content; sorted = true), temporary, "w")
        mv(temporary, file; force = true)
    end
    println("Pollis: ", join(sort(added), ", "), " added to ", target, ", from the environments of its panels.")
    return
end

merge_environments(ARGS[1], ARGS[2:end])
