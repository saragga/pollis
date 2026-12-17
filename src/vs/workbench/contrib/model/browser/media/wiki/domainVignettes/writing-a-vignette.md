# Domain Package Vignettes — Writing a Vignette

## What the Vignette of a Domain Package Holds
The vignette of a domain package is a LaTeX document in the package's `vignette` folder, `vignette/NAME.tex`, NAME being the name of the package, set in PollisTeX's class `pollis`, with any `.bib` file and a `resources/` folder for its images. It says what the package does for its field, shows how to call its methods in Julia, and how they were checked.

## The Vignette's Entry
Beside it, `vignette/Vignette.toml` is the vignette's entry: its title, method (what the package covers), package, version, author, description, topic, license, repository and source, the main LaTeX file. Its `citation` and `article` are empty, as the package follows no one article. Its version is the package's, so that each version of the package is compiled once.

## How a Vignette Reaches the Registry
A package carries the LaTeX sources of its vignette, not a PDF. When the package is registered in the Pollis registry, its entry goes into `Vignettes.toml` at the root of the registry, under the package's name, in place of the entry of an earlier version.

## Domain or Method
A vignette whose entry has no citation is listed in Domain Package Vignettes; one with a citation, in Method Package Vignettes.

## See Also
- [Factsheet](factsheet.md)
- [Overview](overview.md)
- [Installed or Registry](installed-or-registry.md)
