# Course from Notebooks: Factsheet

## Notebooks a Course Takes

| Notebook | Files | Added by Add Folder | Its copy in Notebook Tutorials |
|---|---|---|---|
| Jupyter | `.ipynb` | Yes | The file itself, with its outputs |
| Quarto | `.qmd` | Yes | A Jupyter notebook made from it |
| R Markdown | `.Rmd` | Yes | A Jupyter notebook made from it |
| Pluto | `.jl` | Yes | A Jupyter notebook made from it, its cells in an order that runs from top to bottom |
| Literate.jl | `.jl` | No: add it with Add Notebooks | A Jupyter notebook made from it |

Add Folder leaves Literate.jl scripts out because any Julia script with comments could be one. It also passes over folders whose names start with a full stop or an underscore. The languages of the code are those Panel Templates lists: Julia, SQL, R, Python, Rust, C, C++ and JavaScript.

## Order, Titles and Parts of the Notebooks

| | First value | How to change it |
|---|---|---|
| Order | The names of the files, numbers by their value; a folder's own notebooks before those of its subfolders | The arrows of the list |
| Title | The notebook's first heading, or its file's name | The Title field; empty leaves it as it was |
| Part | The name of the first subfolder it is in, without the number it starts with | The Part field; empty for no part |
| Template | The template of the course | The notebook's choice in the Template step, among those of Pollis and your own |

A part is a submenu of the course's menu, at the place of its first notebook. Adding a folder a second time adds only the notebooks the course does not have, at the end.

## Images in the Notebooks of a Course

In Standard Wild, images attached to a cell or kept in files beside the notebook are put in the panel, so that they go wherever the course goes. They can be PNG, JPEG, GIF, SVG or WebP, of up to 5 MB each. An image on the web keeps its address, and needs the internet. A Jupyter notebook that shows images from files has them inside its copy in Notebook Tutorials too. Time Arrow leaves images out of its panels.

## Fields of a Course

| Field | Use | Default |
|---|---|---|
| Title | The name of the course's menu and of its extension | That given to New Course |
| Author | Shown under the title in the Extensions pane | None |
| Description | The text of the course in the Extensions pane | None |
| Licence | Named in the extension and its README | None |
| Version | Three numbers, for the next time the course is made | 0.1.0, its last number then raised by one each time |

## Files of a Course

A course has a folder of its own in the toolboxes folder of the Pollis Cabinet, or in `~/.pollis/toolboxes` when there is no Pollis Cabinet.

| File | What it holds |
|---|---|
| `course.toml` | The fields of the course, and its notebooks: the path, title, part and template of each, and whether it is left out |
| `dist/<course>-<version>.vsix` | A version of the course, to install; those of earlier versions stay |

Paths inside the home folder are kept from `~`, so that the course can be opened on another computer with the same folders. Deleting the course's folder removes it from the page.

## What Stays the Same Between Versions

The name of the extension and the id of each panel are made once, when the course is made and when a notebook is added. A new title, place or template does not change them, so a new version replaces the one installed, and the code a student has changed stays with its panel. Removing a notebook and adding it again gives the same id, as long as no other notebook has taken it.

## When a Course Is Not Made

Make the Course reads every ticked notebook first. When one is not found, cannot be read, is in another language or has a template that is not on the computer, no file is written, and the page names the notebooks concerned: untick them, or put them right. When the course is made, the page lists what each panel changed or left out of its notebook, as a widget with no input of its kind.

## Limits

- A link from one notebook of the course to another is shown as text.
- The outputs of a notebook are in its copy in Notebook Tutorials, not in its panel.
- The course's file is not published anywhere: it is given to others as any file is.

## See Also

- [Overview](overview.md)
