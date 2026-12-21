# POLLIS: the packages of the environment the REPL runs in, for the Packages section of the Julia pane: each with its
# version, whether it is a package of the environment's project or one these bring with them, whether code run in the
# REPL brought it in or the REPL has only loaded it, its repository and the newest version in the registries, and the
# first sentence of its docstring when it is loaded; then the packages loaded from other environments, and those that
# code run asked for but that are not installed. Read from the environment's manifest and the local registries,
# without the internet.

# The packages named in the using and import statements of the code run: those Julia finds, and those it does not
const USED_NAMES = Set{String}()
const MISSING_NAMES = Set{String}()

"""
The packages an expression loads with `using` or `import`, by the first name of each path, `A` of `using A.B: c`;
not the modules of the code itself, `using .A`. Looks into blocks, not into modules or functions.
"""
function loaded_names(ex, out = Symbol[])
    if ex isa Expr
        if ex.head === :using || ex.head === :import
            for a in ex.args
                a = Meta.isexpr(a, :(:)) ? a.args[1] : a
                a = Meta.isexpr(a, :as) ? a.args[1] : a
                if Meta.isexpr(a, :.) && !isempty(a.args) && a.args[1] isa Symbol && a.args[1] !== :.
                    push!(out, a.args[1])
                end
            end
        elseif ex.head in (:block, :toplevel, :if, :elseif, :try, :let)
            foreach(a -> loaded_names(a, out), ex.args)
        end
    end
    return out
end

"""
Notes the packages the code about to run asks for, as used when Julia finds them, as missing when it does not.
"""
function note_packages(ex)
    try
        for s in loaded_names(ex)
            name = String(s)
            isdefined(Main, s) && getfield(Main, s) isa Module && (push!(USED_NAMES, name); continue)
            if Base.identify_package(name) === nothing
                push!(MISSING_NAMES, name)
            else
                push!(USED_NAMES, name)
                delete!(MISSING_NAMES, name)
            end
        end
    catch
    end
    return nothing
end

note_packages(code::AbstractString) = occursin(r"\b(using|import)\b", code) ? note_packages(try Meta.parseall(code) catch; nothing end) : nothing

"""
Whether a folder of downloaded packages holds a version of the package `name`.
"""
downloaded(name) = any(depot -> isdir(joinpath(depot, "packages", name)), DEPOT_PATH)

function repl_getpackages_request(conn, params::Nothing, @nospecialize(token))
    return Base.invokelatest(getpackages)
end

"""
The newest version of a package that is not yanked, and its repository, in the first of `registries` that has it.
"""
function registry_entry(registries, uuid)
    for r in registries
        haskey(r, uuid) || continue
        info = try
            entry = r[uuid]
            # Julia 1.12 and later take the registry as well
            applicable(Pkg.Registry.registry_info, r, entry) ? Pkg.Registry.registry_info(r, entry) : Pkg.Registry.registry_info(entry)
        catch
            continue
        end
        versions = [v for (v, vi) in info.version_info if !vi.yanked]
        return (something(info.repo, ""), isempty(versions) ? "" : string(maximum(versions)), r.name)
    end
    return ("", "", "")
end

"""
The first sentence of a module's docstring, without its Markdown, or "" when it has none.
"""
function docsummary(m::Module)
    try
        binding = Docs.Binding(m, nameof(m))
        meta = Docs.meta(m)
        haskey(meta, binding) || return ""
        docs = meta[binding].docs
        isempty(docs) && return ""
        text = join(string.(first(values(docs)).text))
        # The first paragraph of prose: not a signature indented as code, a fenced block, a heading or a list
        incode = false
        for paragraph in split(text, r"\n\s*\n")
            p = strip(paragraph)
            if startswith(p, "```")
                incode = !(count("```", p) >= 2)
                continue
            end
            (incode || isempty(p) || startswith(paragraph, "    ") || startswith(p, "#") || startswith(p, "- ") || startswith(p, "* ")) && continue
            # Links first, so that the marks of the text they keep go too
            p = replace(replace(p, r"\s+" => " ", r"\[([^\]]*)\]\([^)]*\)" => s"\1"), r"[`*]" => "")
            sentence = match(r"^(.+?[.!?])(\s|$)", p)
            return strlimit(sentence === nothing ? p : sentence[1]; limit = 200)
        end
    catch
    end
    return ""
end

function getpackages()
    project = something(Base.active_project(), "")
    packages = ReplPackage[]
    # The packages bound in Main, by using A or import A, and those of the using and import statements run
    used = Set{Base.PkgId}()
    for n in names(Main, all = true, imported = true)
        isdefined(Main, n) || continue
        x = getfield(Main, n)
        x isa Module && parentmodule(x) === x && x !== Main && push!(used, Base.PkgId(x))
    end
    for (id, m) in Base.loaded_modules
        id.name in USED_NAMES && push!(used, id)
    end
    registries = try
        Pkg.Registry.reachable_registries()
    catch
        []
    end
    dependencies = try
        Pkg.dependencies()
    catch
        Dict()
    end
    for (uuid, d) in dependencies
        id = Base.PkgId(uuid, d.name)
        loaded = haskey(Base.loaded_modules, id)
        isused = loaded && id in used
        repo, newest, registry = d.is_tracking_registry ? registry_entry(registries, uuid) : (something(d.git_source, ""), "", "")
        push!(packages, ReplPackage(
            d.name,
            string(uuid),
            d.version === nothing ? "" : string(d.version),
            d.is_direct_dep,
            loaded,
            repo,
            newest,
            registry,
            d.is_pinned,
            d.is_tracking_path,
            something(d.source, ""),
            loaded ? docsummary(Base.loaded_modules[id]) : "",
            isused,
            false,
            false,
            false,
        ))
    end
    # The packages loaded from other environments of the load path, as Revise from the shared one; of the standard
    # library, only those code brought in, as the server loads others for itself
    inproject = Set(keys(dependencies))
    for (id, m) in Base.loaded_modules
        (id.uuid === nothing || id.uuid in inproject || id.name in ("VSCodeServer", "Base", "Core", "Main")) && continue
        file = something(pathof(m), "")
        # A package extension, which Julia loads of itself when two packages meet, is in its package's ext folder
        occursin(r"[/\\]ext[/\\]", file) && continue
        stdlib = startswith(file, Sys.STDLIB)
        isused = id in used
        stdlib && !isused && continue
        repo, newest, registry = stdlib ? ("", "", "") : registry_entry(registries, id.uuid)
        version = try
            v = Base.pkgversion(m)
            v === nothing ? "" : string(v)
        catch
            ""
        end
        push!(packages, ReplPackage(id.name, string(id.uuid), version, false, true, repo, newest, registry, false, false,
            isempty(file) ? "" : dirname(dirname(file)), docsummary(m), isused, true, false, false))
    end
    # The packages code asked for that Julia cannot find, unless they have been installed since
    filter!(name -> Base.identify_package(name) === nothing, MISSING_NAMES)
    for name in MISSING_NAMES
        registry = ""
        for r in registries
            isempty(try Pkg.Registry.uuids_from_name(r, name) catch; [] end) || (registry = r.name; break)
        end
        push!(packages, ReplPackage(name, "", "", false, false, "", "", registry, false, false, "", "", false, false, true,
            downloaded(name)))
    end
    sort!(packages, by = p -> lowercase(p.name))
    return ReplPackages(project, string(VERSION), packages)
end
