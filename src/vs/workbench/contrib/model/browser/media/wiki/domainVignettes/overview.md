# Domain Package Vignettes — Overview

## What a Domain Package and Its Vignette Are
A domain package covers a field with many methods, written in Julia for that field rather than for one article. Its vignette is the documentation of the package, written in LaTeX and carried by the package, as R packages carry theirs. The vignette says what the package does for its field, how to call its methods in Julia and how they were checked. Domain Package Vignettes gathers in one table the vignettes that cite no article, of the Pollis registry and of the Julia packages on this computer, and Ask Pollis reads them all. The vignettes that cite an article, those of method packages, are in Method Package Vignettes.

## Reading the Columns of Domain Package Vignettes
**Vignette** gives the title of each vignette, what the package covers and a description; a click on the title opens the vignette. **Topic** is the field of the package. **Package** gives the package with its version, author, repository and license. **Location** says where the vignette comes from: Locally Installed, or Pollis Registry on GitHub.

## Finding a Vignette in Domain Package Vignettes
**Search vignettes** looks in the title, what the package covers, description, topic, package, author, license and location of every vignette. **All topics** narrows the table to one topic. A click on a heading sorts the table by that column and a second click reverses the order. The choice of rows sets how many vignettes each page of the table shows.

## Opening a Vignette From Domain Package Vignettes
The first time a vignette is opened, Pollis compiles its LaTeX sources into a PDF with PollisTeX.jl, which needs Julia, while the status bar says which package is being compiled. The PDF then opens in the PDF Viewer and stays in `~/.pollis/documents/vignettes`, so the next opening needs no compiling. A vignette published as a PDF, without its sources, opens that PDF directly.

## See Also
- [Factsheet](factsheet.md)
- [Writing a Vignette](writing-a-vignette.md)
- [Installed or Registry](installed-or-registry.md)
