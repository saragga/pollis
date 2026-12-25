# POLLIS: the part of the Julia Workspace that runs in the process of a Pluto notebook. pluto.jl loads this file there,
# in Main, the first time the Workspace asks for the notebook's variables. The process runs in the notebook's own
# environment, without VSCodeServer: nothing here may need a package, and the answers are of types of Base, as the
# REPL that reads them has none of the types below.
module PollisWorkspace

mutable struct Location
    file::String
    line::Int
end

mutable struct ReplWorkspaceItem
    head::String
    id::Int
    haschildren::Bool
    lazy::Bool
    icon::String
    value::String
    canshow::Bool
    type::String
    location::Union{Nothing,Location}
    name::String
    variable::Bool
    changed::String
end

ReplWorkspaceItem(head, id, haschildren, lazy, icon, value, canshow, type, location) =
    ReplWorkspaceItem(head, id, haschildren, lazy, icon, value, canshow, type, location, "", false, "")

struct ReplVariableInfo
    type::String
    size::String
end

struct ReplVariableValue
    text::String
    size::String
end

# A chart or a table of a notebook is shown in the notebook, not in the panes of the REPL
can_display(x) = false

is_own(x) = false

fullpath(path) = isabspath(path) ? path : normpath(joinpath(Sys.BINDIR, Base.DATAROOTDIR, "julia", "base", path))

include("strings.jl")
include("trees.jl")

# Pluto keeps the cells' variables in a module it makes again at each run, workspace#1, workspace#2 and so on: a type
# of the notebook is written without it
const PLUTO_MODULE = r"(?:Main\.)?(?:var\"workspace#\d+\"|workspace#\d+)\."

plain(x) = x
plain(x::String) = replace(x, PLUTO_MODULE => "")
plain(x::Vector) = Any[plain(item) for item in x]
plain(x::Union{Location,ReplWorkspaceItem,ReplVariableInfo,ReplVariableValue}) =
    Dict{String,Any}(string(f) => plain(getfield(x, f)) for f in fieldnames(typeof(x)) if getfield(x, f) !== nothing)

variables(cells::Symbol) = plain(getvariables(true, getfield(Main, cells)))
lazy(cells::Symbol, id::Int) = plain(get_lazy(id))
info(cells::Symbol, name::String) = plain(getinfo(name, getfield(Main, cells)))
value(cells::Symbol, name::String) = plain(getvalue(name, getfield(Main, cells)))

end
