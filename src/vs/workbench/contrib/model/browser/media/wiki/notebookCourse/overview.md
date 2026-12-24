# Course from Notebooks: Overview

Course from Notebooks makes a set of notebooks into a course that others can install in Pollis: one file, with a panel for each notebook. The page is in Compose > New Panels > Course from Notebooks.

## What Is a Course Made From Notebooks?

A course made from notebooks is a toolbox of Pollis: an extension with panels and no code of its own. Once installed, it has a menu of its own at the end of Extend, named by the title of the course, with an item for each notebook. The item opens the notebook's panel, made in one of the templates of Panel Templates, and the notebook itself is in Learn More > Notebook Tutorials of that panel. Writing a course needs neither a coding agent nor the internet, except to find the repositories of the Julia packages that Powered by lists.

## How Do I Make a Course From My Notebooks?

1. **New Course** asks for the title of the course and makes it.
2. **Add Folder** adds the notebooks of a folder and of its subfolders, and **Add Notebooks** adds files one by one.
3. In the list, write the title of each panel and the part of the course it is in, change the order with the arrows, and untick the notebooks to leave out.
4. Choose the template of the course and, where a notebook suits another, the notebook's own. **Open Its Panel** shows what the notebook becomes. A template of your own, made in Panel Templates, gives every panel of the course the same look, and students do not need its file.
5. Write the author, the description and the licence.
6. **Make the Course** reads the notebooks and writes the course as one `.vsix` file. **Install** installs it in the same Pollis, and **Show the File** shows it in its folder.

Every change on the page is kept at once, and the course is there again the next time the page opens.

## How Do Students Install the Course?

Students need Pollis and the `.vsix` file of the course. In Pollis, they run **Extensions: Install from VSIX** from the Command Palette and choose the file. The course's menu is then at the end of Extend, and its **Edit** button in the Extensions pane moves the menu, or any of its panels, to another menu. Each panel offers to install the Julia packages it loads that are missing.

## How Do I Change a Course After Making It?

The notebooks are the source of the course. Change them where they are, add new ones, or change the list on the page, and press **Make the Course** again: every notebook is read again and a new version of the file is written. Installing the new version replaces the one before, and code that a student has changed in a panel stays theirs. A change made in a panel of the installed course does not go back to its notebook, and the next version does not have it.

## When Should I Use Package a Toolbox Instead?

Course from Notebooks makes a toolbox from notebooks alone. **Package a Toolbox**, in Compose, makes one from panels: those of Pollis, chosen from its menus, and panels of your own with their wikis. It asks a coding agent to do the work, and can also write a vignette and propose the toolbox for the Toolboxes section of the Extensions pane.

## See Also

- [Factsheet](factsheet.md)
