struct LazyTree
    head::String
    icon::String
    isempty::Bool
    children::Any
    location::Union{Location, Nothing}
end

LazyTree(head, children) = LazyTree(head, "", false, children, nothing)
LazyTree(head, icon::String, children) = LazyTree(head, icon, false, children, nothing)
LazyTree(head, icon::String, children, location) = LazyTree(head, icon, false, children, location)

struct SubTree
    head::String
    icon::String
    child::Any
    location::Union{Location, Nothing}
end

SubTree(head, child) = SubTree(head, "", child, location(child))
SubTree(head, icon, child) = SubTree(head, icon, child, location(child))

struct Leaf
    val::Any
    icon::String
    location::Union{Location, Nothing}
end

Leaf(val) = Leaf(val, "", nothing)
Leaf(val, icon) = Leaf(val, icon, nothing)

const TREES = Dict{Int,LazyTree}()
const ID = Ref(0)

const MAX_PARTITION_LENGTH = 20

treeid() = (ID[] += 1)

pluralize(n::Int, one, more = one) = string(n, " ", n == 1 ? one : more)
pluralize(::Tuple{}, one, more = one) = string(0, " ", more)
pluralize(n, one, more = one) = string(length(n) > 1 ? join(n, '×') : first(n), " ", prod(n) == 1 ? one : more)

function treerender(x::LazyTree)
    id = treeid()
    TREES[id] = x

    return ReplWorkspaceItem(
        x.head,
        id,
        !(x.isempty),
        true,
        x.icon,
        "",
        false,
        "",
        x.location
    )
end

function treerender(x::SubTree)
    child = treerender(x.child)

    return ReplWorkspaceItem(
        x.head,
        child.id,
        child.haschildren,
        child.lazy,
        child.icon,
        child.head,
        false,
        "",
        x.location
    )
end

function treerender(x::Leaf)
    return ReplWorkspaceItem(
        x.val,
        -1,
        false,
        false,
        x.icon,
        "",
        false,
        "",
        x.location
    )
end

getfield_safe(x, f, default = UNDEF) = isdefined(x, f) ? getfield(x, f) : default

struct PropertyBox
    object::Any
end
treerender(x::PropertyBox) = invoke(treerender, Tuple{Any,String,String}, x.object, "#properties", wsicon(x))

function treerender(x, typedisplay = typeof(x), icon = wsicon(x))
    fields = fieldnames(typeof(x))

    if isempty(fields)
        treerender(Text(string(typedisplay, "()")))
    else
        treerender(LazyTree(string(typedisplay), icon,
                () -> [SubTree(string(f), wsicon(getfield_safe(x, f)), getfield_safe(x, f)) for f in fields]
            ))
    end
end

function treerender(x::AbstractDict{K,V}) where {K,V}
    treerender(LazyTree(string(nameof(typeof(x)), "{$(K), $(V)} with $(pluralize(length(keys(x)), "element", "elements"))"), wsicon(x), length(keys(x)) == 0,
            () -> pushfirst!(
                if length(keys(x)) > MAX_PARTITION_LENGTH
                    partition_by_keys(x, sz = MAX_PARTITION_LENGTH)
                else
                    # collect is necessary because the return type of an array comprehension depends on the iterator,
                    # but we only want Arrays here
                    collect([SubTree(repr(k), wsicon(v), v) for (k, v) in x])
                end,
                SubTree("", wsicon(x), PropertyBox(x))
            ),
            nothing
        ))
end

function treerender(x::AbstractArray{T,N}) where {T,N}
    n_elements = try
        # while size should be implemented for AbstractArrays, some types choose not to do
        # that, e.g. JuMP.Containers.SparseAxisArray
        pluralize(size(x), "element", "elements")
    catch
        "an unknown number of elements"
    end
    treerender(LazyTree(string(typeof(x), " with $(n_elements)"), wsicon(x), length(x) == 0,
            function ()
                out = if length(x) > MAX_PARTITION_LENGTH
                    partition_by_keys(x, sz = MAX_PARTITION_LENGTH)
                else
                    # collect is necessary because the return type of an array comprehension depends on the iterator,
                    # but we only want Arrays here
                    collect([SubTree(repr(k), wsicon(v), v) for (k, v) in zip(keys(x), vec(assign_undefs(x)))])
                end
                x isa Array ? out : pushfirst!(out, SubTree("", wsicon(x), PropertyBox(x)))
            end,
            nothing
        ))
end


function treerender(x::Module)
    loc = location(x)

    treerender(
        LazyTree(
            string(x),
            wsicon(x),
            function ()
                ns = names(x, all=true)
                out = SubTree[]
                for n in ns
                    isdefined(x, n) || continue
                    Base.isdeprecated(x, n) && continue
                    startswith(string(n), '#') && continue

                    v = getfield(x, n)
                    v === x && continue

                    push!(out, SubTree(string(n), wsicon(v), v))
                end

                return out
            end,
            loc
        )
    )
end

struct Undef end

const UNDEF = Undef()

function assign_undefs(xs)
    s = size(xs)
    xs′ = Array{Any,length(s)}(undef, s...)
    for i in eachindex(xs)
        xs′[i] = isassigned(xs, i) ? xs[i] : UNDEF
    end

    # make sure not to leave any unassigned locations around even when
    # `similar` (i.e. `size`) and `eachindex` disagree; `prod(size(x)) ==
    # length(eachindex(x))` should hold, but doesn't always
    for i in eachindex(xs′)
        if !isassigned(xs′, i)
            xs′[i] = UNDEF
        end
    end

    return xs′
end

function treerender(err::Exception, bt)
    st = stacktrace(bt)
    treerender(LazyTree(string("Internal Error: ", sprint(showerror, err)), wsicon(err), length(st) == 0, () -> [Leaf(sprint(show, x), wsicon(x)) for x in st], nothing))
end

treerender(x::Number) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::AbstractString) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::AbstractChar) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::Symbol) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::Nothing) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::Missing) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::Ptr) = treerender(Leaf(string(typeof(x), ": 0x", string(UInt(x), base = 16, pad = Sys.WORD_SIZE >> 2)), wsicon(x)))
treerender(x::Text) = treerender(Leaf(x.content, wsicon(x)))
treerender(x::Type) = treerender(Leaf(sprintlimited(x; limit=100), wsicon(x)))
treerender(x::Undef) = treerender(Leaf("#undef", wsicon(x)))
treerender(x::StackTraces.StackFrame) = treerender(Leaf(string(x), wsicon(x)))
treerender(x::Enum) = treerender(Leaf(sprint(show, MIME"text/plain"(), x), wsicon(x)))

function treerender(x::Function)
    treerender(LazyTree(
        sprintlimited(x; limit=100),
        wsicon(x),
        function ()
            try
                collect(methods(x))
            catch err
                []
            end
        end
    ))
end

function treerender(x::Method)
    # POLLIS: Julia 1.12 and later write a method as "add(x, y) @ Main REPL[3]:1", earlier ones as
    # "add(x, y) in Main at REPL[3]:1"; anything else is shown as its first line
    text = string(x)
    m = match(r"^(.+) @ \S+ \S.*$", text)
    m === nothing && (m = match(r"^(.+) in (.+) at (.+)$", text))
    mstr = strlimit(m === nothing ? first(split(text, '\n')) : m[1]; limit=100)

    treerender(Leaf(mstr, wsicon(x), location(x)))
end

function partition_by_keys(x, _keys = keys(x); sz = 20, maxparts = 100)
    partitions = Iterators.partition(_keys, max(sz, length(_keys) ÷ maxparts))
    out = []
    for part in partitions
        head = string(repr(first(part)), " ... ", repr(last(part)))
        if length(part) > sz
            push!(out, LazyTree(head, function ()
                        partition_by_keys(x, collect(part), sz = sz, maxparts = maxparts)
                    end))
        else
            push!(out, LazyTree(head, function ()
                        # collect is necessary because the return type of an array comprehension depends on the iterator,
                        # but we only want Arrays here
                        collect([SubTree(repr(k), wsicon(v), v) for (k, v) in zip(part, getindex.(Ref(x), assign_undefs(part)))])
                    end))
        end
    end
    return out
end

# can't get runtime location info for most objects
location(_) = nothing
# we don't attach location info to modules,
# but for non-baremodules we can just look at
# eval instead
location(m::Module) = isdefined(m, :eval) ? location(first(methods(m.eval))) : nothing
function location(m::Method)
    file = fullpath(string(m.file))
    if isfile(file)
        loc = Location(file, m.line)
    else
        loc = nothing
    end
end

# workspace

function repl_getvariables_request(conn, params::NamedTuple{(:modules,),Tuple{Bool}}, @nospecialize(token))
    return Base.invokelatest(getvariables, params.modules)
end

# POLLIS: a package of the top level of the REPL in the Workspace, by its name and version, not opened into its names
struct PackageItem
    mod::Module
end

function treerender(x::PackageItem)
    m = x.mod
    version = if m === Base || m === Core
        string("Julia ", VERSION)
    else
        v = isdefined(Base, :pkgversion) ? (try Base.pkgversion(m) catch; nothing end) : nothing
        v === nothing ? "" : string(v)
    end
    item = ReplWorkspaceItem(string(nameof(m)), -1, false, false, "package", version, false, "Module", nothing)
    item.name = item.head
    return item
end

# POLLIS: a function of the top level of the REPL, opening into its methods, with its name for Copy Name
struct FunctionItem
    name::String
    f::Function
end

function treerender(x::FunctionItem)
    item = treerender(SubTree(x.name, wsicon(x.f), x.f))
    item.name = x.name
    return item
end

# POLLIS: an item made already, as a type's field or subtype
treerender(x::ReplWorkspaceItem) = x

# POLLIS: a type of the top level of the REPL in the Workspace: what it is and its supertype, opening into the fields
# of a struct, with their types, or into the subtypes of an abstract type among `others`, the types beside it
struct TypeItem
    name::String
    type::Type
    others::Vector{Pair{String,Type}}
end

function typekind(T::Type)
    U = Base.unwrap_unionall(T)
    U isa DataType || return "type"
    isabstracttype(U) && return "abstract type"
    isprimitivetype(U) && return "primitive type"
    ismutabletype(U) && return "mutable struct"
    return "struct"
end

function treerender(x::TypeItem)
    U = Base.unwrap_unionall(x.type)
    kind = typekind(x.type)
    # A name given to another type, as const IntOrString = Union{Int, String}, is an alias of it
    if !(U isa DataType) || U.name.name !== Symbol(x.name)
        item = ReplWorkspaceItem(x.name, -1, false, false, "symbol-structure", string("alias of ", sprintlimited(x.type; limit=100)), false, "", nothing)
        item.name = x.name
        return item
    end
    head = sprintlimited(U; limit=100)
    value = string(kind, ", subtype of ", sprintlimited(supertype(U); limit=60))
    children = if isabstracttype(U)
        [ReplWorkspaceItem(name, -1, false, false, "symbol-structure", typekind(S), false, "", nothing)
         for (name, S) in x.others
         if (V = Base.unwrap_unionall(S)) isa DataType && V !== U && supertype(V).name === U.name]
    elseif isstructtype(U)
        [ReplWorkspaceItem(string(f), -1, false, false, "symbol-field", string(":: ", t isa TypeVar ? t.name : t), false, "", nothing)
         for (f, t) in zip(fieldnames(U), U.types)]
    else
        ReplWorkspaceItem[]
    end
    item = treerender(LazyTree(head, "symbol-structure", isempty(children), () -> children, nothing))
    item.value = value
    item.name = x.name
    return item
end

# POLLIS: what the Workspace compares from one run to the next to mark the variables a run made or changed: the
# identity of a value, which an immutable value's content decides, and for one that can be changed in place, its
# length and a hash of its elements or of its fields: of its memory for an array of numbers of up to 64 MiB, of 1000
# elements evenly spaced in another array of more than 10000
const MAX_MEMHASH_SIZE = 64 * 2^20

function fingerprint(x)
    try
        ismutable(x) || return (objectid(x),)
        if x isa Array && isbitstype(eltype(x)) && sizeof(x) <= MAX_MEMHASH_SIZE
            h = GC.@preserve x hash(unsafe_wrap(Array, Ptr{UInt8}(pointer(x)), sizeof(x)), hash(size(x)))
            return (objectid(x), h)
        elseif x isa AbstractArray
            n = length(x)
            idx = n <= 10_000 ? (1:n) : unique(round.(Int, range(1, n, length = 1000)))
            h = hash(size(x))
            for i in idx
                h = isassigned(x, i) ? hash(x[i], h) : hash(i, h)
            end
            return (objectid(x), h)
        elseif x isa AbstractDict || x isa AbstractSet
            n = length(x)
            return (objectid(x), n, n <= 10_000 ? hash(x) : UInt(0))
        elseif x isa AbstractString
            return (objectid(x), hash(x))
        else
            return (objectid(x), map(f -> objectid(getfield_safe(x, f)), fieldnames(typeof(x))))
        end
    catch
        return (objectid(x),)
    end
end

# POLLIS: the fingerprints of the variables at the last listing, nothing before the first
const FINGERPRINTS = Ref{Union{Nothing,Dict{String,Any}}}(nothing)

# POLLIS: the Workspace lists the packages of the top level of the REPL (Base and Core among them) in a Packages
# group, the functions in a Functions group, each opening into its methods, the types in a Types group, each opening
# into its fields or subtypes, and then the variables that hold values, which open into their parts; not the packages
# the others load
function getvariables(show_modules)
    M = Main
    variables = ReplWorkspaceItem[]
    packages = Module[]
    functions = Pair{String,Function}[]
    types = Pair{String,Type}[]
    previous = FINGERPRINTS[]
    fingerprints = Dict{String,Any}()
    clear_lazy()

    for n in names(M, all = true, imported = true)
        !isdefined(M, n) && continue
        Base.isdeprecated(M, n) && continue

        x = getfield(M, n)

        if x === vscodedisplay ||
           x === VSCodeServer ||
           x === Main ||
           x === Main.include ||
           x === Main.eval
           continue
        end

        if x isa Module
            show_modules && push!(packages, x)
            continue
        end
        s = string(n)
        startswith(s, "#") && continue
        if x isa Type
            push!(types, s => x)
            continue
        end
        if x isa Function
            push!(functions, s => x)
            continue
        end
        try
            tree = treerender(SubTree(s, wsicon(x), x))
            tree.canshow = can_display(x)
            tree.name = s
            tree.variable = true
            fp = fingerprint(x)
            fingerprints[s] = fp
            if previous !== nothing
                tree.changed = !haskey(previous, s) ? "new" : isequal(previous[s], fp) ? "" : "changed"
            end
            push!(variables, tree)
        catch err
            # FIXME: This should end up in the tree view as an "error child".
            # Ref: https://github.com/julia-vscode/julia-vscode/issues/1491
            #
            # printstyled("Internal Error: ", bold=true, color=Base.error_color())
            # Base.display_error(err, catch_backtrace())
            @debug "failed to render tree item '$s'" exception=(err, catch_backtrace())
        end
    end

    if !isempty(types)
        sort!(types, by = t -> lowercase(first(t)))
        group = treerender(LazyTree("Types", "symbol-structure", () -> [TypeItem(name, T, types) for (name, T) in types]))
        group.value = pluralize(length(types), "type", "types")
        pushfirst!(variables, group)
    end

    if !isempty(functions)
        sort!(functions, by = f -> lowercase(first(f)))
        group = treerender(LazyTree("Functions", "symbol-function", () -> [FunctionItem(name, f) for (name, f) in functions]))
        group.value = pluralize(length(functions), "function", "functions")
        pushfirst!(variables, group)
    end

    if !isempty(packages)
        unique!(packages)
        sort!(packages, by = m -> lowercase(string(nameof(m))))
        group = treerender(LazyTree("Packages", "package", () -> [PackageItem(m) for m in packages]))
        group.value = pluralize(length(packages), "package", "packages")
        pushfirst!(variables, group)
    end

    FINGERPRINTS[] = fingerprints
    return variables
end

# POLLIS: the type of a variable of the top level of the REPL and the memory it takes, asked for on hover
function repl_getinfo_request(conn, params::NamedTuple{(:name,),Tuple{String}}, @nospecialize(token))
    return Base.invokelatest(getinfo, params.name)
end

function getinfo(name::String)
    s = Symbol(name)
    isdefined(Main, s) || return ReplVariableInfo("", "")
    x = getfield(Main, s)
    size = try
        Base.format_bytes(Base.summarysize(x))
    catch
        ""
    end
    return ReplVariableInfo(sprintlimited(typeof(x); limit = 200), size)
end

# POLLIS: the value of a variable of the top level of the REPL as Julia code, for Copy Value, unless it takes more
# than MAX_COPY_SIZE bytes
const MAX_COPY_SIZE = 1_000_000

function repl_getvalue_request(conn, params::NamedTuple{(:name,),Tuple{String}}, @nospecialize(token))
    return Base.invokelatest(getvalue, params.name)
end

function getvalue(name::String)
    s = Symbol(name)
    isdefined(Main, s) || return ReplVariableValue("", "")
    x = getfield(Main, s)
    bytes = try
        Base.summarysize(x)
    catch
        0
    end
    bytes > MAX_COPY_SIZE && return ReplVariableValue("", Base.format_bytes(bytes))
    return ReplVariableValue(repr(x), "")
end

function clear_lazy(ids = [])
    if isempty(ids)
        empty!(TREES)
    else
        for id in ids
            delete!(TREES, id)
        end
    end
end

wsicon(::Any) = "symbol-variable"
wsicon(::Module) = "symbol-namespace"
wsicon(::Function) = "symbol-function"
wsicon(::Method) = "symbol-method"
wsicon(::Number) = "symbol-numeric"
wsicon(::Bool) = "symbol-boolean"
wsicon(::AbstractString) = "symbol-string"
wsicon(::AbstractArray) = "symbol-array"
wsicon(::Type) = "symbol-structure"
wsicon(::AbstractDict) = "symbol-enum"
wsicon(::Enum) = "symbol-enum"
wsicon(::Exception) = "warning"
wsicon(::Undef) = "question"

# handle lazy clicks

function repl_getlazy_request(conn, params::NamedTuple{(:id,),Tuple{Int}}, @nospecialize(token))
    return Base.invokelatest(get_lazy, params.id)
end

function get_lazy(id::Int)
    try
        if haskey(TREES, id)
            x = [treerender(x) for x in pop!(TREES, id).children()]
            return x
        else
            return [treerender(Text("[out of date result]"))]
        end
    catch err
        # show internal error in workspace:
        return [treerender(err, catch_backtrace())]
    end
end
