# Panel Templates: Templates and Skins of Your Own

A template of your own starts from Standard Wild or Time Arrow and changes what a notebook becomes in it, and how the panel looks. It is listed on the Panel Templates page beside those of Pollis, and in the Template step of Course from Notebooks.

## How Do I Make a Panel Template of My Own?

On the Panel Templates page, **Make My Own**, on the row of Standard Wild or Time Arrow, opens a form above the table. Give the template a name, change what should differ from the template it starts from, and press **Save Template**. The drawing beside the form follows each choice. The new template then has a row of its own, with **Make Panel** as the others have.

## What Can a Template of My Own Change?

| In the form | Standard Wild | Time Arrow |
|---|---|---|
| First Level of headings below the title | Section | Step, or Part |
| Second Level | Section, Group, or Heading in the Text | Step, Part, Sub-Step, or Heading in the Text |
| Third Level | Section, Group, Card, or Heading in the Text | Step, Sub-Step, or Heading in the Text |
| When the Panel Opens | All sections open, the first alone, or none; groups and cards open or closed | All steps open, the first alone, or none; sub-steps open or closed |
| Skin | Pollis, Classic, Discreet, Lecture Hall, or a skin of your own | The same |
| Code | After its text, or before it | After its text, or before it |
| Shown | Powered By, Julia Environment, Introduction, Learn More | The same, and a flowchart of the steps |

A level never becomes something larger than the level above it: below a group come groups, cards or headings in the text, never sections. In Time Arrow, one of the three levels is always that of the steps. When a notebook has fewer levels of headings than the template has parts and steps for, its last level becomes the steps.

## Which Skin Suits a Panel?

A skin is the look of a panel: its fonts, sizes and colours, and how its tables, theorems and code boxes are drawn.

| Skin | Suits | Look |
|---|---|---|
| **Pollis** | Panels used beside those of Pollis | The font of the interface, a light title, code in grey boxes |
| **Classic** | Lessons with formulas, read as a textbook | New Computer Modern, the letters of the formulas; bold titles, plain step numbers, tables and code between rules, a narrow column |
| **Discreet** | Long texts read on the screen | Libertinus Serif under light titles in Source Sans; soft greys, code on a pale ground, theorems beside a thin line |
| **Lecture Hall** | Panels projected to a class | Large text and code, the strongest contrast, thicker borders, a page as wide as the screen |

Every skin is light or dark as the colour theme is, and in a high contrast theme it changes no colours. Buttons, inputs and the colours of code stay those of the interface. All the panels of a course made in the template have its skin. The fonts come with Pollis, so a panel looks the same on another computer.

## How Do I Make a Skin of My Own?

In the form of a template, choose the skin to start from and press **Make My Own**, beside it. The form of the skin takes the place of the template's, with a piece of a panel under it that shows each choice at its true size. Give the skin a name, change what should differ, and press **Save Skin**: the template comes back with the new skin chosen, and the skin is in the Skin list of every template. **Edit**, in the place of Make My Own while a skin of yours is chosen, opens its form again.

| In the form | What it changes |
|---|---|
| Font of the Titles, Font of the Text | The font of the interface, New Computer Modern, Libertinus Serif, or Source Sans |
| Size of the Text | From 12 to 28 pixels; titles, tables and formulas keep their proportions, and code grows with a larger text |
| Accent Colour | Links and the titles of groups and cards, and the step numbers when the skin starts from Pollis or Lecture Hall |
| Width of the Page | Narrow, medium, wide, or the whole window |
| Tables | Borders around every cell, between rules, or a thin line under each row |
| Code | In boxes, between rules, or on a pale ground |

A choice left as in the skin it starts from follows that skin. An accent colour too pale for a light theme, or too deep for a dark one, is made darker or lighter there until it can be read.

## What Happens When I Change or Delete a Skin of My Own?

Templates take the change at once, as each finds its skin by its name. Panels and courses made before keep the look they were made with, because each holds its skin whole. **Delete**, in the form of the skin, moves the file of the skin to the Trash; the templates that use it still have it, and saving it from one of them makes the file again.

## What Happens to the Parts of the Page a Template Hides?

Powered By, when hidden, appears while a package of the panel is missing, with its button that adds the package. The Julia Environment line, when hidden, loses its switch alone: the environment can still be chosen on the bar on the right edge of the panel, and a warning appears when the Julia REPL runs in another environment. A hidden introduction or Learn More stays in the TOML file of the panel, and nothing of the notebook is lost.

## How Do I Edit or Delete a Template of My Own?

**Edit**, on the row of the template, opens its form again. **Delete**, in the form, moves its file to the Trash. Panels already made stay as they are when their template is changed or deleted: a panel holds its own structure and layout. To give a panel the changes of its template, make it from its notebook again.

## How Do I Share a Panel Template?

Each template is one TOML file in the templates folder of the Pollis Cabinet, or in `~/.pollis/templates` when there is no Pollis Cabinet. **Show the File**, in the form, opens it. Someone who puts the file in that folder of their own computer has the template the next time they open the Panel Templates page, with the skin it uses, unless a skin of theirs has the same name, which then takes its place. Skins alone are shared in the same way: they are TOML files too, in the folder `skins` inside the templates folder. A panel, or a course, made in the template works in any Pollis without the template's file.

## Which Fields Does the TOML File of a Template Have?

| Field | Values |
|---|---|
| `name`, in `[template]` | The name of the template |
| `base` | `standardWild` or `timeArrow` |
| `suits` | The notebooks it suits, in your words |
| `headings` | Three values, for the first, second and third level: `section`, `group`, `card` or `text`, or, in Time Arrow, `part`, `step`, `substep` or `text` |
| `flowchart` | `true` for a flowchart of the steps, in Time Arrow |
| `skin`, in `[layout]` | `classic`, `discreet` or `lectureHall`; without it, the panel has the look of Pollis |
| `[layout.ownSkin]` | A skin of your own, which starts from `skin`, with the fields of its file |
| `open` | `first` or `none`; without it, all sections or steps are open |
| `groups` | `open` or `closed`, for groups and cards, or sub-steps |
| `code` | `first` to put the code before its text |
| `hidden` | Any of `poweredBy`, `juliaEnvironment`, `introduction` and `learnMore` |

A file without a name or a base is not listed, and a notification says what it lacks. The TOML file of a panel has the same `[layout]`, which can be changed there for that panel alone.

## Which Fields Does the TOML File of a Skin Have?

| Field, in `[skin]` | Values |
|---|---|
| `name` | The name of the skin |
| `base` | The skin it starts from: `pollis`, `classic`, `discreet` or `lectureHall` |
| `titleFont` and `textFont` | `interface`, `newComputerModern`, `libertinus` or `sourceSans` |
| `textSize` | A number of pixels, from 11 to 32 |
| `accent` | A colour, as `#1450c8` |
| `width` | `narrow`, `medium`, `wide` or `full` |
| `tables` | `grid`, `rules` or `lines` |
| `code` | `box`, `rules` or `ground` |

Only the name is required. A field with any other value is passed over, and the skin then has there what its base has.

## See Also

- [Overview](overview.md)
- [Factsheet](factsheet.md)
