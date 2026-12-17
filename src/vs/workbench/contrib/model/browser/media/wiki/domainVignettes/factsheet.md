# Domain Package Vignettes — Factsheet

**Domain Package Vignettes**, in Help > Documentation, lists the vignettes of domain packages. A domain package covers a field with many methods, written in Julia for that field rather than for one article. Its vignette is the documentation of the package: what it does for the field, how to call its methods in Julia and how they were checked.

| | |
|---|---|
| **Purpose** | Find the vignette of a domain package and read it as a PDF |
| **Lists** | The vignettes that cite no article |
| **Columns** | Vignette, Topic, Package, Location |
| **Finding a vignette** | Search vignettes, All topics, sortable headings, rows per page |
| **Location** | Locally Installed, or Pollis Registry on GitHub |
| **Compiled with** | PollisTeX.jl, the first time a vignette is opened |
| **Compiled copies** | `~/.pollis/documents/vignettes`, one PDF for each package and version |
| **Registry read** | `Vignettes.toml` of the registry in the setting `pollis.newMethods.registry` |

## When to Use Domain Package Vignettes
- Reading what a package covers of its field before using it.
- Finding packages by topic, author or field.
- Reading the vignette of a package being written in `~/.julia/dev`, as it changes.

## What Domain Package Vignettes Does Not Do
Domain Package Vignettes does not install packages or run their code: a click on a title opens the vignette. A package outside the Pollis registry shows its vignette only once it is installed on this computer. The vignettes that cite an article, those of method packages, are in Method Package Vignettes.

## See Also
- [Overview](overview.md)
- [Writing a Vignette](writing-a-vignette.md)
- [Installed or Registry](installed-or-registry.md)
- [Method Package Vignettes](../methodVignettes/factsheet.md)
