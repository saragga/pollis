/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import type { ISavedCatalogue } from './catalogue.types.js';

export interface IModelPaper {
	/** The work's key in PollisReferences.jl, e.g. `FF1993a`. */
	readonly key?: string;
	readonly title: string;
	readonly authors: string;
	readonly year: number;
	/** The venue: a journal, a conference's proceedings or book, a publisher or an institution. */
	readonly journal?: string;
	/** The BibTeX entry type, as the references database states it. */
	readonly type?: 'article' | 'book' | 'inproceedings' | 'incollection' | 'techreport' | 'phdthesis' | 'misc' | 'video' | 'audio' | 'speech';
	readonly doi?: string;
	readonly url?: string;
	readonly googleScholar?: string;
	readonly googleScholarCited?: number;
	readonly openAccess: boolean;
}

export interface IModelVideo {
	readonly title: string;
	readonly description?: string;
	readonly url: string;
}

export interface IModelPackage {
	readonly name: string;
	readonly github: string;
	/** A fork of a registered package: install from `github` instead of the registry. */
	readonly fork?: boolean;
	/** The oldest version the code works with, such as "0.1.6": `Pollis.packages` upgrades an older one. */
	readonly minimum?: string;
	readonly papers: IModelPaper[];
	readonly videos?: IModelVideo[];
	readonly license?: string;
	/** A program, as DuckDB, not a Julia package: named in Powered by, but neither looked for in Julia nor installed. */
	readonly program?: boolean;
}

export type IModelNotebook =
	| { readonly name: string; readonly description: string; readonly file: string; readonly bundled: true }
	| { readonly name: string; readonly description: string; readonly url: string; readonly bundled: false };

export type IModelWiki =
	| { readonly name: string; readonly description?: string; readonly file: string; readonly bundled: true }
	| { readonly name: string; readonly description?: string; readonly url: string; readonly bundled: false }
	| { readonly separator: true; readonly label?: string };

export type IModelReference = IModelPaper | { readonly separator: true; readonly label?: string };

export interface IModelNotebookSection {
	readonly label: string;
	readonly notebooks: IModelNotebook[];
}

/** A bullet point in the webview subtitle list. */
export interface IModelBullet {
	readonly text: string;
	readonly detail: string;
}

/** A row in the decision/comparison table. */
export interface IModelDecisionRow {
	readonly task: string;
	readonly context: string;
	readonly purpose: string;
}

/** One selectable chip in an explore-pane group (a Hub filter value). */
export interface IModelExploreChip {
	readonly label: string;
	readonly value: string;
	/** Optional hover tooltip explaining the chip (e.g. what a Benchmark dataset is). */
	readonly tooltip?: string;
}

/**
 * One collapsible group of chips in the interactive "Explore" pane (e.g. the
 * "Computer Vision" sub-group of Task, or the "Domain" group). Groups that share
 * the same `axis` are OR-ed together in the query; different axes are AND-ed — so
 * the several Task sub-groups all behave as one Task filter. `filterPrefix` is
 * prepended to each chip `value` to form the Hub filter token (e.g.
 * `task_categories:` + `image-classification`); leave empty for plain tags.
 * `separatorBefore` draws a divider above the group header (e.g. before Domain).
 */
export interface IModelExploreGroup {
	readonly axis: string;
	readonly label: string;
	readonly filterPrefix: string;
	readonly separatorBefore?: boolean;
	/**
	 * Render this group as a single flat checkbox (no collapsible header) using its one
	 * chip — for a standalone, un-grouped binary criterion that AND-s with the other axes.
	 * A `toggle` group must contain exactly one chip. (Prefer a normal collapsible category
	 * when you have two or more related single filters — OR-within usually reads better.)
	 */
	readonly toggle?: boolean;
	readonly chips: IModelExploreChip[];
}

/**
 * Declarative description of the interactive Explore pane: a labelled, ordered list
 * of collapsible groups whose checked chips drive a live Hub query.
 */
export interface IModelExplorePane {
	readonly label: string;
	readonly groups: IModelExploreGroup[];
}

/** Optional HTML rendered above (`intro`) and/or below (`footnote`) a collapsible content pane. */
export interface IModelPaneNote {
	readonly intro?: string;
	readonly footnote?: string;
}

/**
 * Per-pane intro/footnote notes, declared once under `[notes]` in TOML and keyed by pane.
 * Every field is optional and inert when absent — most webviews carry none.
 */
export interface IModelPaneNotes {
	readonly keyPoints?: IModelPaneNote;
	readonly decision?: IModelPaneNote;
	readonly explore?: IModelPaneNote;
}

/**
 * A plain-text code example for a model toggle (Julia source). `model = "*"` is the fallback
 * branch for every model without its own. The code may use input placeholders (see {@link IModelInput}).
 */
export interface IModelCodeBranch {
	readonly model: string;
	readonly code: string;
}

/** A model toggle (tab) of a scaffold panel, in display order (declared as `[[models]]` in TOML). */
export interface IModelToggle {
	readonly id: string;
	readonly label: string;
	/** The title of the Example Code box while this tab is chosen, in the bar on top of the box. Default: none. */
	readonly codeTitle?: string;
}

/** A single action inside a Next Steps action group. */
export interface IModelAction {
	readonly id: string;
	readonly label: string;
	readonly desc: string;
	readonly code: string;
	/** The title of its code box, in the bar on top of the box; empty, the box has none. Default: its label. */
	readonly codeTitle?: string;
	/** Of an action of a step: Live is on when the panel opens, as of a step (`IModelStep.live`). */
	readonly live?: boolean;
	/**
	 * A command of Pollis the card runs in place of code, as one that opens another panel: Compare Text Recognition Systems from
	 * Transcribe a Document. Only a command an action of the panel names is run.
	 */
	readonly command?: string;
	/** The id of an input whose value the command is given, a file's as its full path. */
	readonly commandInput?: string;
	/** List the action only for these model toggles. Default: all. */
	readonly models?: string[];
	/** List the action only while an input matches, as `id=a|b` or `id!=a|b`. */
	readonly when?: string;
}

/** A Next Steps action group shown in the right panel. */
export interface IModelActionGroup {
	readonly id: string;
	readonly label: string;
	readonly actions: IModelAction[];
}

/** One choice of a `select` input. `models` limits it to those model toggles (default: all). */
export interface IModelInputOption {
	readonly value: string;
	readonly label: string;
	/** Offer the choice only for these model toggles. Default: all. */
	readonly models?: string[];
	/** Choose it as one of these model toggles is chosen, when it is the example of that tab; `default` gives the choice of the first tab shown. */
	readonly defaultFor?: string[];
	/** Offer the choice only while another input matches, as `id=a|b` or `id!=a|b`. */
	readonly when?: string;
	/** List the choice greyed: it cannot be chosen. */
	readonly disabled?: boolean;
	/** In a `radio` input, the id of another input shown beside this choice, in place of a row of its own. */
	readonly input?: string;
	/** The key of a work of the panel's `[[references]]` that introduced what the choice names, cited after its label. */
	readonly cite?: string;
	/** That work as the choice cites it, made by the build from `cite`: its authors and year, and its link. */
	readonly citation?: { readonly text: string; readonly url?: string };
	/** In a `radio` input, the label is itself the citation of `cite`, as `Kiessling (2020)`, a link to the work, with no citation after it. */
	readonly citeAsLabel?: boolean;
}

/** A button beside a file input that runs a command of Pollis, as Browse Text Recognition Models by Script Type... beside the model file of Transcription. */
export interface IModelInputButton {
	readonly label: string;
	/** The id of the command it runs. */
	readonly command: string;
	readonly tooltip?: string;
	/** The argument of the command, written as JSON, as `{"community": "ocr_models"}`. */
	readonly args?: string;
}

/**
 * A parameter input shown above the Example Code box (declared as `[[inputs]]` in TOML).
 * Code branches and Next Steps examples reference it as `{{id}}`, which becomes the typed
 * value (or `default` when empty) for a text input and the selected value for a select.
 * A code line starting with `{{?id=a|b}}` (or `{{?id!=a|b}}`) is kept only when the
 * input's value is (or is not) one of the listed values; `{{model}}` is the current model.
 */
export interface IModelInput {
	readonly id: string;
	readonly label: string;
	readonly tooltip?: string;
	/** Default: `text`. A `textarea` holds several lines, e.g. a SQL query; a code line that uses it becomes one line per line of the value. `tabs` is a select shown as a row of tabs just above the code box. `radio` is a select shown as its choices in a row, each with a radio button before it. `checkbox` is a tick box with its label beside it, whose value is `yes` when ticked and `no` when not; `default` is `yes` or `no`. `slider` is a slider with its value beside it, `number` a field of numbers, each from `min` to `max` by `increment`. `range` is a slider with two ends, its value the Julia range between them, `1990:2020`, or `0:0.5:3` when `increment` is not 1; `default` is written the same way, all of it when there is none. `multiple` is a tick box for each of its `options`, its value the values of those ticked joined by `, `, as the elements of a Julia vector (`[{{id}}]`); `default` lists those ticked first, the same way. `tags` is the same for a long list of `options`: a field that finds them as one types, each one picked a tag that can be taken away, its value those picked in the order picked. `matrix` is a matrix of numbers, a field for each, dragged or typed in, from `min` to `max` by `increment` where they are given: its value the matrix as Julia writes it, `[1 2; 3 4]`, or `[1, 2]` for a vector, and `default`, written the same way, its numbers at first and its size. `date`, `time` and `color` are the browser's own fields, their values as `2026-12-16`, `14:30` and `#3b78b5`. */
	readonly kind?: 'text' | 'select' | 'textarea' | 'tabs' | 'radio' | 'checkbox' | 'slider' | 'range' | 'number' | 'multiple' | 'tags' | 'matrix' | 'date' | 'time' | 'color' | 'library' | 'table' | 'columns' | 'column';
	/** Of a `slider`, `range`, `number` or `matrix` input: its least and greatest values and its increment. */
	readonly min?: number;
	readonly max?: number;
	readonly increment?: number;
	/** Of a `slider` input, for its Play button: the seconds between one value and the next, else at the pace Play chooses, and whether it starts again after the last. */
	readonly playInterval?: number;
	readonly playRepeat?: boolean;
	/**
	 * Of a `library` input: the name of the connection of the SQL pane whose libraries (schemas) are its choices,
	 * as the code of a step shows it (`PollisDB.show(con; name = "WRDS")`). A `table` input's choices are the tables of
	 * the library chosen in the input `of`; a `columns` input's, tick boxes, the columns of the table chosen in `of`, its
	 * value those ticked joined by commas, or `*` when none is; a `column` input's, the columns of that table whose type
	 * matches `columnTypes`, after None (an empty value). All are filled as the connection is read, and again when it
	 * changes; until it is connected they say so.
	 */
	readonly connection?: string;
	/** Of a `table`, `columns` or `column` input: the id of the `library` or `table` input it reads. */
	readonly of?: string;
	/** Of a `column` input: a regular expression the type of a column must match, as `date|time`. */
	readonly columnTypes?: string;
	/** Placeholder and fallback value of a text input, the initial content of a textarea, or the initially selected choice of a select. */
	readonly default?: string;
	/**
	 * The value the input opens with when it is not its default, as Save Panel As writes the one chosen on the page. The
	 * default stays what the code and the conditions of the panel know as `@default`, and what an emptied field goes back to.
	 */
	readonly value?: string;
	/** The choices of a select input; `default`, else the first one available for the model, is chosen initially. */
	readonly options?: IModelInputOption[];
	/** Show the input only for these model toggles. Default: all. */
	readonly models?: string[];
	/** Show the input only while another input matches, as `id=a|b` or `id!=a|b`; join several conditions with `&`. */
	readonly when?: string;
	/** Start a new form row with this input. */
	readonly newRow?: boolean;
	/** Start a new form row with this input, under a line that sets it and the rows after it apart from those before. */
	readonly separator?: boolean;
	/**
	 * A text input with an Alert Me... button beside it, which opens Add Alert with its value filled in: a Yahoo Finance
	 * symbol for an alert on its quote, a company's CIK for an alert on its SEC filings, or a series of FRED, the ECB,
	 * the IMF or the World Bank for an alert on its new values.
	 */
	readonly alertMe?: 'quote' | 'filings' | 'fred' | 'ecb' | 'imf' | 'worldBank';
	/** What Alert Me... opens Add Alert with when it is more than the input's value, with `{{id}}` placeholders: `{{country}}/{{indicator}}`. */
	readonly alertValue?: string;
	/**
	 * A text input for a local model file, with Choose... beside it, which opens the Julia extension's picker of the chat
	 * or embedding models on this computer and on Hugging Face. Its value is a path or `hf:owner/repo/file.gguf`.
	 */
	readonly modelFile?: 'chat' | 'embedding';
	/**
	 * A text or number input with Map beside it, which opens a map under the row of inputs: a `place`, chosen by a click or
	 * by dragging its marker, or an `area`, a rectangle drawn on it. The input holds the place as `longitude, latitude`, or
	 * the area as `west, south, east, north`, in degrees, unless `mapInputs` names the inputs that hold each number.
	 */
	readonly map?: 'place' | 'area';
	/**
	 * Of an input with a `map`: the ids of the inputs that hold its numbers, one each: longitude and latitude, and the zoom
	 * of the map if there is an input for it; or west, south, east and north.
	 */
	readonly mapInputs?: readonly string[];
	/**
	 * A text input for a folder, with Choose... beside it, which opens the folder picker. When a Pollis Cabinet is
	 * open, its default is this path in the Pollis Cabinet, whose first part is the kind of folder, as `programs/executables`;
	 * otherwise it is `default`. The code reads it as `expanduser(raw"{{id}}")`.
	 */
	readonly folder?: string;
	/** False leaves Choose... out beside a `folder` input: a plain text input, whose default still follows the Pollis Cabinet. */
	readonly chooseFolder?: boolean;
	/**
	 * A text input for a file of these extensions (`["jpg", "png"]`), of a step of a Time Arrow panel, with OK and
	 * Choose... beside it: OK takes the path written, a name alone in the folder of the default, and Choose... opens the
	 * file picker. The code reads it as `expanduser(raw"{{id}}")`.
	 */
	readonly fileTypes?: string[];
	/** Buttons after Choose... of a file input, each running a command of Pollis. */
	readonly buttons?: readonly IModelInputButton[];
	/**
	 * The folder of the default file of a file input, as `folder` names one (`data/examples`): in the open Pollis
	 * Cabinet, otherwise in Pollis's own folder (~/.pollis). The default, a name, is shown in grey.
	 */
	readonly defaultFolder?: string;
	/** Where Choose... of a file input opens when its file is not there, as `folder` names a folder (`data/manuscripts`). */
	readonly chooseFrom?: string;
	/** The label of Choose... beside a file input, as `Choose a Page...`. */
	readonly chooseLabel?: string;
	/** An image file input shows the image it takes, small and framed, under it, or why it cannot take it. */
	readonly preview?: boolean;
	/**
	 * Where the default file of a file input is downloaded from, when OK takes it and it is not there. With
	 * `downloadNames`, the default is a folder, and each of its files is downloaded from this address with `{name}`
	 * replaced by the file's name.
	 */
	readonly downloadUrl?: string;
	/** The files of a default that is a folder of pages, in page order, each downloaded from `downloadUrl` when it is not there. */
	readonly downloadNames?: string[];
	/**
	 * A file input that also takes a folder, its pages: the files of its `fileTypes` in the folder, in page order (the
	 * order of their names, each run of digits taken as a number), as Seshat.jl's `page_files` lists them. A
	 * Choose a Folder... button is added beside Choose.... The windows of its preview and of the views whose `file`
	 * names it have a page switcher, and a view's `{{id}}` is the page shown.
	 */
	readonly folders?: boolean;
	/** The label of Choose a Folder... beside a file input that takes `folders`. */
	readonly chooseFolderLabel?: string;
	/**
	 * Greyed in the empty field in place of `default`, which the code then takes: the field left empty gives the code
	 * `default`, so a text the code finds by itself when the field is empty is shown here without being passed.
	 */
	readonly placeholder?: string;
	/**
	 * A text area of one line, which grows with its text, with OK beside it that runs the code of its step, as Run does;
	 * Enter does the same. On a file input, OK, Enter or Choose... runs the step once the file is taken.
	 */
	readonly okRuns?: boolean;
	/** Of a text area under its label: its lines wrap at its width, for prose rather than code. */
	readonly wrap?: boolean;
	/**
	 * Of a text input or text area: Pollis remembers what is typed in it, for this panel, and writes it in again
	 * when the panel opens, after the window reloads or Pollis starts again. Left empty, it is forgotten.
	 */
	readonly remember?: boolean;
}

/**
 * A view of a step of a Time Arrow panel (`[[steps.views]]`): a file the step's code writes, drawn on the page image it
 * names as soon as it is written. `file` is a path with `{{id}}` placeholders, `{{id:stem}}` being the path without
 * its last extension and `{{id:dir}}` its folder. It is shown in a window that fills the panel or hides, leaving a button that shows it again.
 */
export interface IModelStepView {
	/**
	 * `layout`: the text lines of an ALTO or PAGE file, the outline and baseline of each, drawn on the image. `lineText`:
	 * the text read on each line, as Seshat.jl's `write_predictions` writes it, beside the image, a line and its
	 * outline lit together. `model`: a recognition or segmentation model, as Seshat.jl's `write_model_summary`
	 * writes it, in two windows side by side: its layers, one after the other and as a diagram, and its character set or the
	 * kinds of object it finds, in a table. `textCompare`: the text read on each page beside its authoritative transcription, as
	 * Seshat.jl's `write_comparison` writes it, what differs marked, with the character and word error rates.
	 * `architecture`: a network's layers from its VGSL alone, as Seshat.jl's `write_vgsl_summary` writes it, in two
	 * windows of the same size side by side, the Layers List and the Layers Diagram drawn from top to bottom, which scroll
	 * together; shown above the step's code, under its inputs.
	 * `alphabet`: the characters wanted of a transcription, a JSON file of `characters` (each with `text`, `codepoints`,
	 * `category`, `kind` and `count`) and `total`, as Seshat.jl's `write_alphabet` writes it, in a table that sorts
	 * and filters; shown above the step's code, under its inputs.
	 * `weights`: the metadata of a model's weights, from the description `write_model_summary` writes: the model's row
	 * of the table of models of its kind kept in PollisATR, highlighted among the others.
	 * `rules`: what a model takes and gives, as Seshat.jl's `write_rules_summary` writes it, in two windows side by side:
	 * its input, and its output, the Model Character Set of a recognition model or the kinds of object a segmentation model
	 * finds, in a table.
	 * `tensors`: the tensors of a model's weights, from the description `write_model_summary` writes, in a table of their
	 * names, shapes, types and numbers.
	 * `systems`: the character and word error rates of the text recognition systems compared, a JSON file of `pages` and `lines` (each
	 * a row of `name`, `count`, `cer` and `wer`: over the pages each shares with the benchmark, and over a sample of the
	 * benchmark's lines) and `sample` (each line of the sample with its `truth` and the `readings` of the rows of `lines`),
	 * in two tables and a table of the lines.
	 * `text`: a text file as it is, such as the instructions a coding agent was given, in a box.
	 * `markdown`: a Markdown file shown as a reader sees it, such as the document Seshat.jl's `write_parsed_document` writes:
	 * headings, paragraphs, tables and the pictures it names beside it, its formulas kept as their LaTeX source, never rendered.
	 * `graph`: the ONNX graphs of a model's networks, as Seshat.jl's `write_graph_summary` writes them: each network with its
	 * input, version of ONNX's operators and nodes, and a table of the operators, each with its role, its nodes in each
	 * network and what Seshat.jl computes for it, under a verdict on whether it computes them all.
	 */
	readonly kind: 'layout' | 'lineText' | 'model' | 'textCompare' | 'architecture' | 'alphabet' | 'weights' | 'rules' | 'tensors' | 'systems' | 'text' | 'markdown' | 'training' | 'graph';
	readonly file: string;
	/** The title of its window, when not that of its kind. */
	readonly title?: string;
	/** Shown on the right half of the card, beside the step's inputs, rather than under its code. */
	readonly beside?: boolean;
	/** Show the view only while another input matches, as `id=a|b` or `id!=a|b`; join several conditions with `&`. */
	readonly when?: string;
	/** What the view says until the file is written. */
	readonly empty?: string;
}

/**
 * A question of the FAQ of a panel, its `[[faq]]` table, with the answer its author gives: shown in Learn More, and a
 * question of the Panel FAQ test set of Evaluate Answering Models. `wiki`, the name of the wiki that answers it, lets
 * the evaluation check that its passage was found. A `hidden` one is a question of the test set only: it never
 * reaches the panel.
 */
/**
 * A question of a panel's FAQ as the Panel FAQ test set of Evaluate Answering Models holds it, an IAskPollisEvalItem:
 * the panel it is asked in, and the file of the wiki that answers it, as `boot/assumptions.md`.
 */
export interface IModelFaqItem {
	readonly source: string;
	readonly context: string;
	readonly question: string;
	readonly answer: string;
	readonly panel: { readonly title: string; readonly packages: readonly string[]; readonly references?: readonly string[]; readonly card?: string };
	readonly wikiFile?: string;
	readonly hidden?: boolean;
	/** A closed question, a hidden one of the FAQ: its options in the order they are asked, `answer` the right one, at `rightChoice`. */
	readonly choices?: readonly string[];
	readonly rightChoice?: number;
	/** Why the right option is right, when the author wrote it. */
	readonly explanation?: string;
}

/**
 * A question of the `[[faq]]` table of a panel. A shown one, which Learn More shows, has its answer; a hidden one is a
 * closed question of the Panel FAQ test set: `answer` is its right option, `wrong` the others.
 */
export interface IModelFaq {
	readonly question: string;
	readonly answer: string;
	readonly wiki?: string;
	readonly hidden?: boolean;
	readonly wrong?: readonly string[];
	readonly explanation?: string;
}

/**
 * A curated collection of a `[[collections]]` table: a benchmark or archive that holds datasets of the Dataset Catalog
 * of PollisCompetitions.jl, or where they are listed.
 */
export interface IModelCollection {
	readonly id: string;
	readonly name: string;
	/** The year it was first published. */
	readonly year?: number;
	readonly url: string;
	readonly description: string;
	/** The dataset_id of each of its datasets in the Dataset Catalog. */
	readonly datasets?: readonly string[];
	/** Its papers, keys of PollisReferences. */
	readonly papers?: readonly string[];
}

/** The declarative content of a panel built on the shared scaffold (generated from its TOML). */
export interface IScaffoldPanelData {
	readonly packages: IModelPackage[];
	readonly notebooks: IModelNotebook[];
	readonly notebookSections: IModelNotebookSection[];
	readonly wikis: IModelWiki[];
	readonly references: IModelReference[];
	/** Further packages the examples use (e.g. "Plots.jl"): checked by the install indicator, not listed on the Powered-by line. */
	readonly requires?: string[];
	/** The model toggles. Default: one per code branch, labelled with its capitalised model id. */
	readonly models?: IModelToggle[];
	readonly bullets?: IModelBullet[];
	readonly decisionRows?: IModelDecisionRow[];
	readonly codeBranches?: IModelCodeBranch[];
	readonly actionGroups?: IModelActionGroup[];
	readonly inputs?: IModelInput[];
	/** The questions of its FAQ shown in Learn More, the hidden ones left out. */
	readonly faq?: IModelFaq[];
	/** Its curated collections, for a page that lists datasets. */
	readonly collections?: IModelCollection[];
	/** The style its `[meta]` names: Time Arrow, Minimal, Wild or Catalogue. Default: Classical. */
	readonly style?: 'timeArrow' | 'minimal' | 'wild' | 'catalogue';
	/** Catalogue: the page saved, its table and the rows it showed (`[catalogue]`). */
	readonly catalogue?: ISavedCatalogue;
	/** Time Arrow and Minimal: the text in place of Key Points. Wild: the notebook's text under its title, in Markdown. Catalogue: the page's introduction, in HTML. */
	readonly intro?: string;
	/** Wild: the template its `[meta]` names, which says what each level of the notebook's headings becomes on the page. */
	readonly template?: string;
	/** Wild and Time Arrow: how its page looks and opens, and what it leaves out (`[layout]`), as a template of the user's gives it. */
	readonly layout?: IPanelLayout;
	/** Wild: the sections of the notebook, its headings a level below its title, each a pane opened and closed by its title. */
	readonly sections?: IWildSection[];
	/** Minimal: the heading of the table's first column, that of the rows' titles. */
	readonly rowTitle?: string;
	/** Minimal: the table's other columns. */
	readonly columns?: IModelColumn[];
	/** Minimal: the rows of the table. */
	readonly rows?: IModelRow[];
	/** Minimal: its sister panels, shown as cards in See Also at the end of the page. */
	readonly seeAlso?: IModelSeeAlso[];
	/** Time Arrow: the table between the introduction and the steps. */
	readonly matrix?: IModelMatrix;
	/** Time Arrow: the numbered steps. */
	readonly steps?: IModelStep[];
	/** Time Arrow: whether a flowchart of the steps, from left to right, comes before them (`[meta] flowchart = true`). */
	readonly flowchart?: boolean;
	/** Time Arrow with a flowchart: the table Save Timings adds the times of the steps to (`[timings]`). */
	readonly timings?: IModelTimings;
}

/** A part of a panel's page that its layout can leave out. */
export type PanelPart = 'introduction' | 'poweredBy' | 'juliaEnvironment' | 'learnMore';

/** How the page of a Wild or Time Arrow panel looks, in place of the look of the pages of Pollis (webviews/panelSkins.ts). */
export type PanelSkin = 'classic' | 'discreet' | 'lectureHall';

/** A font that a skin of the user's can have: that of the interface, or one of the fonts of the skins of Pollis. */
export type SkinFont = 'interface' | 'newComputerModern' | 'libertinus' | 'sourceSans';

/**
 * What a skin of the user's changes in the skin it starts from, the `skin` of its layout (common/ownSkins.ts). Each field
 * but the name is there only when it changes it.
 */
export interface IOwnSkin {
	readonly name: string;
	readonly titleFont?: SkinFont;
	readonly textFont?: SkinFont;
	/** The size of the text, in pixels; titles, tables and formulas grow and shrink with it, and code grows. */
	readonly textSize?: number;
	/** The colour of links and of the lines that open something, `#rrggbb`, made lighter or darker where the theme needs it. */
	readonly accent?: string;
	readonly width?: 'narrow' | 'medium' | 'wide' | 'full';
	/** Tables with a border around every cell, three rules, or a thin line under each row. */
	readonly tables?: 'grid' | 'rules' | 'lines';
	/** Code in boxes, between rules, or on a pale ground. */
	readonly code?: 'box' | 'rules' | 'ground';
}

/**
 * How the page of a Wild or Time Arrow panel looks and opens, and what it leaves out. Each field is there only when it
 * changes what the style does by itself.
 */
export interface IPanelLayout {
	/** The skin of the page. Default: the look of the pages of Pollis. */
	readonly skin?: PanelSkin;
	/** A skin of the user's, which starts from `skin`: held whole, so that the panel looks the same on another computer. */
	readonly ownSkin?: IOwnSkin;
	/** The sections, or steps, open when the page opens: the first alone, or none. Default: all. */
	readonly open?: 'first' | 'none';
	/** Whether the groups and cards, or the sub-steps, are open when the page opens. Default: `closed` in Wild, `open` in Time Arrow. */
	readonly groups?: 'open' | 'closed';
	/** With `first`, the code comes before the text above it in the notebook. Default: after it. */
	readonly code?: 'first';
	/** The parts of the page not shown; Powered by is shown all the same while a package is missing. */
	readonly hidden?: readonly PanelPart[];
}

/**
 * A piece of a Wild panel, in the order of the notebook: a text, in Markdown, or code, with the inputs that its
 * `{{id}}` placeholders read, made from Colab's form fields and Pluto's widgets.
 */
export interface IWildBlock {
	readonly text?: string;
	readonly code?: string;
	/**
	 * The language of the code, as the editor's id, when it is not Julia: `sql`, which runs in the DuckDB REPL, or
	 * another, as `python`, whose code is kept as it is written, to copy or to open elsewhere.
	 */
	readonly language?: string;
	readonly inputs?: IModelInput[];
	/** The title of the code's box, in the bar on top of the box; empty, the box has none. Default: none. */
	readonly codeTitle?: string;
	/** The place of the code in the order in which that of the panel runs, as a step's (`IModelStep.runOrder`). */
	readonly runOrder?: number;
	/** Live is on when the panel opens, as of a step (`IModelStep.live`). */
	readonly live?: boolean;
}

/** A card of a group of a Wild panel: a heading two levels below the sections', a line of its group that opens its text and code under it. */
export interface IWildCard {
	readonly id: string;
	readonly title: string;
	readonly blocks: IWildBlock[];
}

/**
 * A group of a section of a Wild panel: a heading a level below the sections', a line of its section, with a blue
 * icon, that opens its own text and code, and its cards, under it.
 */
export interface IWildGroup {
	readonly id: string;
	readonly title: string;
	readonly blocks: IWildBlock[];
	readonly cards: IWildCard[];
}

/** A section of a Wild panel: a heading a level below the title, its text and code under it, and its groups. */
export interface IWildSection {
	readonly id: string;
	readonly title: string;
	readonly blocks: IWildBlock[];
	readonly groups: IWildGroup[];
}

/**
 * The table of the times of a Time Arrow panel's steps (`[timings]`): `file`, its name in the reports folder of the
 * Pollis Cabinet, and `code`, Julia code run in the Julia REPL that gives the columns before the times, as pairs of a
 * column and its value: the document, the version of a package, the models run.
 */
export interface IModelTimings {
	readonly file: string;
	readonly code: string;
}

/** The table of a Time Arrow panel (`[matrix]`): its columns and the cells of each of its rows. */
export interface IModelMatrix {
	readonly columns: string[];
	readonly rows: string[][];
}

/** A card of See Also on a Minimal panel: a sister panel, opened by its command. */
export interface IModelSeeAlso {
	readonly command: string;
	readonly title: string;
	readonly description: string;
}

/** A column of the table of a Minimal panel (`[[columns]]`): its `id` names the value of each row in it. */
export interface IModelColumn {
	readonly id: string;
	readonly label: string;
}

/**
 * A row of the table of a Minimal panel (`[[rows]]`): its title, with a line under it and a description, its values in
 * the columns, and its code, which opens under the row in a code box as that of a step, or its numbered steps.
 */
export interface IModelRow {
	readonly id: string;
	readonly title: string;
	readonly subtitle: string;
	readonly description: string;
	/** Its value in each of the panel's columns, in their order. */
	readonly cells: string[];
	readonly code: string;
	/** The title of its code box, in the bar on top of the box; empty, the box has none. Default: Code. */
	readonly codeTitle?: string;
	/**
	 * Its steps (`[[rows.steps]]`), in place of its code: numbered under the row as those of a Time Arrow panel, each
	 * with its inputs, code and actions, a step's code running the row's steps before it first.
	 */
	readonly steps: readonly IModelStep[];
}

/** A step of a Time Arrow panel (`[[steps]]`): a numbered pane. */
export interface IModelStep {
	readonly title: string;
	/** The heading of the part of the panel the step opens, shown above it: the steps after it belong to the part too. */
	readonly part?: string;
	/** Whether the step or sub-step may be skipped, as when its work is already done: its number in our yellow's outline alone. */
	readonly optional?: boolean;
	/** Why an optional step may be skipped, said by its number's tooltip; by default, that its work may be done already. */
	readonly optionalNote?: string;
	/** False for a step that a later step never runs first: it runs only when it is run, as an optional step most skip. */
	readonly runFirst?: boolean;
	/**
	 * Of a step with `runFirst` false: the ids of the later steps that do run it first, as those that use what it writes
	 * and that run only when they are run themselves.
	 */
	readonly runFirstFor?: readonly string[];
	/**
	 * Conditions on the inputs (`id=a|b`, several joined by `&`), one of which must hold for the step to run first for a
	 * later step or with the flowchart's Run, as when it has something to work on; while none holds it runs only when it is
	 * run.
	 */
	readonly runWhen?: readonly string[];
	/** Of an optional step that later steps need: the flowchart's Run takes it even when its step is not chosen. */
	readonly runAllAlways?: boolean;
	/**
	 * What the flowchart's Run takes the step only with: the name of a choice of its own, a switch under its step while
	 * the step is chosen, for a step that costs money or a long download. Steps that share the name share the switch.
	 */
	readonly runAllWith?: string;
	/**
	 * Show the step or sub-step only while an input matches, as `id=a|b` or `id!=a|b`, several joined by `&`: hidden, its
	 * code is not run before the later steps, and its box in the flowchart is greyed. A sub-step is also hidden with its step.
	 */
	readonly when?: string;
	/**
	 * Of a step always on the page: the condition on the inputs (`id=a|b`, several joined by `&`) under which the
	 * flowchart chooses it for Run, outlined in blue, and leaves it out, as any step not chosen, while it does not
	 * hold: as the Layout Phase, chosen with a layout model and left out without one.
	 */
	readonly chosenWhen?: string;
	/**
	 * A sub-step in place of the one before it, under its number: the two are alternatives, one shown at a time by their
	 * `when`, as the computation graph of a model read from its VGSL code or from its ONNX files.
	 */
	readonly alternative?: boolean;
	/**
	 * Words beside the step's title, and under it in its box of the flowchart, each while its condition on the inputs
	 * holds (`id=a|b`, several joined by `&`): a state of the step that the inputs decide, as With a Benchmark.
	 */
	readonly badges?: readonly IModelStepBadge[];
	/** Its text, with a paragraph for each part between blank lines; <details> with a <summary> is a fold-out box (foldOuts.ts). */
	readonly intro: string;
	/**
	 * Buttons under the introduction (`[[steps.buttons]]`), each running a command of Pollis, the first in blue: as Edit
	 * Startup File of Create a Julia Excel Add-On, which opens a file the step's code reads.
	 */
	readonly buttons?: readonly IModelInputButton[];
	/** The key of a work of the panel's `[[references]]` its introduction cites, at the end of its last sentence. */
	readonly cite?: string;
	/** That work as the introduction cites it, made by the build from `cite`: its authors and year, and its link. */
	readonly citation?: { readonly text: string; readonly url?: string };
	/** Its dataset's id in Manage Challenge Datasets. */
	readonly dataset: string;
	/** How the step names its dataset. */
	readonly datasetText: string;
	readonly sections: IModelStepSection[];
	/** The name of the step, under which the user's version of its code is kept. */
	readonly id: string;
	/** The inputs of the step, which its code and that of every later one can read as `{{id}}`. */
	readonly inputs: readonly IModelInput[];
	/**
	 * What the later steps need of this one. Before the code of a later step runs, so does the code of each step before
	 * it, unless the Julia REPL has run it as it is now.
	 */
	readonly code: string;
	/** The language of its code, when it is not Julia, as that of a block of a Wild panel (`IWildBlock.language`). */
	readonly language?: string;
	/** The title of its code box, in the bar on top of the box; empty, the box has none. Default: Code of Step {number}. */
	readonly codeTitle?: string;
	/**
	 * The ids of the steps before it whose code its own uses, when not all of them: only those run before it, so that a
	 * step that saves what an earlier one found does not first run the one that shows it. Empty, none runs before it.
	 */
	readonly needs?: readonly string[];
	/**
	 * The place of the step's code in the order in which the panel's code runs, when that is not the order of the page, as
	 * in a panel made from a Pluto notebook: the code with a lower number runs before it, wherever it is shown. Without
	 * one, right after the code shown before it.
	 */
	readonly runOrder?: number;
	/**
	 * Live is on in the step's code box when the panel opens: once its triangle is clicked, the result of its code is
	 * shown under it, and made again when an input changes. Nothing runs before that click.
	 */
	readonly live?: boolean;
	/** Further code of the step, as looking at or saving its results: no later step runs it. */
	readonly actions: readonly IModelAction[];
	/** The files the step's code writes, drawn on their page image under its code. */
	readonly views?: readonly IModelStepView[];
	/** A table of the step, as the models its code runs, shown with its inputs. */
	readonly table?: IModelStepTable;
	/**
	 * Its sub-steps (`[[steps.substeps]]`), numbered 2.1, 2.2... inside its pane, each with its inputs, code, views and
	 * actions, run after the steps before them as the steps are.
	 */
	readonly substeps?: readonly IModelStep[];
	/**
	 * Of a sub-step, `id=value`: the route it belongs to, of sub-steps that are alternatives. Running its code makes the
	 * hidden input `id` take `value`, and only the sub-steps of that route run before the later steps, whose code and
	 * views read the input as any other: the route of the sub-step run last.
	 */
	readonly sets?: string;
	/** A sub-step's: the ids of the steps before its own that it makes unneeded, drawn as a way around them in the flowchart. */
	readonly skips?: readonly string[];
	/** What the flowchart says of that way around them, a link to the sub-step; by default, its title. */
	readonly skipsLabel?: string;
	/** The condition on the inputs under which that way around them is open, and drawn; by default, always. */
	readonly skipsWhen?: string;
}

/**
 * The table of a step (`tableColumns`, `[[steps.tableRows]]`): shown after the row of its input `after`, else before its
 * inputs, while its condition `when` on the inputs holds; each row's citation after its cell in the column `citeColumn`
 * (counted from 1).
 */
export interface IModelStepTable {
	readonly after?: string;
	readonly when?: string;
	readonly columns: readonly string[];
	readonly citeColumn: number;
	readonly rows: readonly IModelStepTableRow[];
}

/** A row of the table of a step: its cells, names in backticks in their yellow, its tooltip, and the work it cites (`cite`). */
export interface IModelStepTableRow {
	readonly cells: readonly string[];
	readonly tooltip?: string;
	readonly cite?: string;
	/** The condition on the inputs under which the row is shown, as a step's `when`. */
	readonly when?: string;
	/** That work as the row cites it, made by the build from `cite`: its authors and year, and its link. */
	readonly citation?: { readonly text: string; readonly url?: string };
}

/** A badge of a step (`[[steps.badges]]`): its words, shown while its condition on the inputs holds. */
export interface IModelStepBadge {
	readonly label: string;
	readonly when: string;
}

/**
 * A section of a step (`[[steps.sections]]`): a heading with a text, a list of items, or a flow: boxes joined by
 * arrows, read from left to right, each arrow with a word or two of its own when `arrows` gives one.
 */
interface IModelStepSection {
	readonly heading: string;
	readonly text: string;
	readonly items: string[];
	/** The boxes of the flow, in order. */
	readonly flow?: readonly string[];
	/** The word or two on each arrow, the arrow after box 1 first; an empty text leaves an arrow bare. */
	readonly arrows?: readonly string[];
	/** Show the section only while an input matches, as `id=a|b` or `id!=a|b`; join several conditions with `&`. */
	readonly when?: string;
}
