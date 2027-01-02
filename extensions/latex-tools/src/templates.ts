/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The templates of New LaTeX Document: an article, a report, a book, a thesis and slides, each in a style of
// PollisTeX, and slides in a theme of Beamer's own. All have a citation style of PollisTeX, and are written as a short
// worked example (headings, mathematics, a figure, a table, a citation and the list of references) that compiles as it
// is with Build LaTeX Project. A report, a book and a thesis are in chapters (PollisTeX's kind=).

/** The kinds of document a template gives, in the order New LaTeX Document lists them. */
export const DOCUMENT_KINDS = ['article', 'report', 'book', 'thesis', 'slides', 'beamer'] as const;

/** A kind of document a template gives. */
export type DocumentKind = typeof DOCUMENT_KINDS[number];

/** What a template is made from: its kind, its style (one of stylesOf its kind) and citation style (PollisTeX's names), and the name of its files. */
export interface ITemplateChoice {
	readonly kind: DocumentKind;
	readonly style: string;
	readonly citations: string;
	readonly name: string;
}

/** A file of a template: its path, relative to the folder chosen, and its text. */
export interface ITemplateFile {
	readonly path: string;
	readonly text: string;
}

/** The styles of PollisTeX (styles/styles.toml) that the templates offer, whose names go in style=, in the order of their labels. */
export const STYLES: readonly string[] = ['classic', 'pollis', 'simple'];

/** The themes of Beamer that the templates offer, whose names go in \usetheme. */
export const BEAMER_THEMES: readonly string[] = ['default', 'Madrid', 'metropolis'];

/** The styles that a document of `kind` can have. */
export function stylesOf(kind: DocumentKind): readonly string[] {
	return kind === 'beamer' ? BEAMER_THEMES : STYLES;
}

/** The citation styles of PollisTeX (styles/citations.toml), whose names go in citations=, in the order of their labels. */
export const CITATION_STYLES: readonly string[] = ['aer', 'apa', 'chicago', 'econometrica', 'ieee', 'jf', 'jfe', 'nature', 'pollis'];

/** The work every template cites, copied from Pollis' library of references (pollis.bib), with its key there. */
const REFERENCE = `@article{RM1951a,
	author  = {Robbins, Herbert and Monro, Sutton},
	title   = {A Stochastic Approximation Method},
	journal = {Annals of Mathematical Statistics},
	number  = {3},
	volume  = {22},
	pages   = {400-407},
	year    = {1951},
	doi     = {10.1214/aoms/1177729586}
}
`;

/** The figure every template draws, in figures/curve.tex. */
const CURVE = `% A figure drawn with TikZ, which the document reads with \\input{figures/curve}. A picture in this folder, such as
% photo.jpg, goes in with \\includegraphics[width=\\linewidth]{photo}.
\\begin{tikzpicture}[x=1cm, y=0.5cm]
	\\draw[->] (-2.3, 0) -- (2.5, 0) node[right] {$x$};
	\\draw[->] (0, -0.4) -- (0, 4.7) node[above] {$y$};
	\\draw[thick, domain=-2:2, smooth, samples=60] plot (\\x, {\\x*\\x});
\\end{tikzpicture}
`;

/** The lines that open every template: what it is, and how to build it and change its look. */
function header(choice: ITemplateChoice, what: string): string {
	return `% ${what}, typeset by PollisTeX. Build LaTeX Project, in the LaTeX view, compiles it and shows its PDF.
% style= chooses how it looks and citations= how it cites (PollisTeX.styles() and PollisTeX.citations() list them).
% The bibliography, ${choice.name}.bib, holds the works it cites; the folder figures holds its figures.
`;
}

/**
 * The worked example every document but the slides holds: headings, mathematics, a figure, a table and a citation.
 * An article has them as sections, with subsections; a report, a book and a thesis as chapters, with sections.
 */
function body(choice: ITemplateChoice, chapters: boolean): string {
	const [top, sub] = chapters ? ['chapter', 'section'] : ['section', 'subsection'];
	return `\\${top}{Introduction}
This is the first ${top}. Replace its text with your own. Paragraphs are separated by an empty line.

A word in \\emph{italics} is emphasised, and a word in \\textbf{bold} stands out.\\footnote{A footnote goes at the foot
of the page.}

\\${sub}{A ${sub}}
${chapters ? 'Chapters' : 'Sections'} and ${sub}s are numbered. The Structure of the LaTeX view lists them, and a click there goes to the line.

\\${top}{Mathematics}
Mathematics in a line of text goes between dollar signs, as $a^2 + b^2 = c^2$. An equation on a line of its own is
numbered, and its label lets the text refer to it, as here to equation~(\\ref{eq:mean}):
\\begin{equation}
	\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i .
	\\label{eq:mean}
\\end{equation}
The Symbols of the LaTeX view put Greek letters, operators, arrows and other symbols where the cursor is.

\\${top}{A Figure and a Table}
Figure~\\ref{fig:curve} is drawn by the file \\texttt{figures/curve.tex}, and Table~\\ref{tab:values} gives some of its
values.

\\begin{figure}[ht]
	\\centering
	\\input{figures/curve}
	\\caption{The curve $y = x^2$ from $-2$ to $2$.}
	\\label{fig:curve}
\\end{figure}

\\begin{table}[ht]
	\\centering
	\\begin{tabular}{rr}
		\\toprule
		$x$ & $y = x^2$\\\\
		\\midrule
		0 & 0\\\\
		1 & 1\\\\
		2 & 4\\\\
		\\bottomrule
	\\end{tabular}
	\\caption{Values of $y = x^2$.}
	\\label{tab:values}
\\end{table}

\\${top}{Citations}
A citation names a work of the bibliography, \\texttt{${choice.name}.bib}, by its key: \\citet{RM1951a} proposed
stochastic approximation, a way to find where a function is zero from noisy measurements of it
\\citep{RM1951a}. The list of references at the end holds the works cited.
`;
}

/** The title, subtitle, author and date every document gives. */
function titles(what: string): string {
	return `\\title{The Title of the ${what}}
\\subtitle{A subtitle, which says in a line what the ${what.toLowerCase()} is about}
\\author{Your Name}
\\date{\\today}
`;
}

/** The appendix of a report, a book and a thesis: a chapter lettered A. */
const APPENDIX = `\\appendix
\\chapter{Further Material}
An appendix holds what the reader may skip: proofs, data, further tables. Its chapters are lettered A, B, C.
`;

function article(choice: ITemplateChoice): string {
	return `${header(choice, 'An article')}\\documentclass[style=${choice.style}, citations=${choice.citations}]{pollis}
\\graphicspath{{figures/}}

${titles('Document')}
\\begin{document}
\\maketitle

\\tableofcontents

${body(choice, false)}
\\bibliography{${choice.name}}

\\end{document}
`;
}

function report(choice: ITemplateChoice): string {
	return `${header(choice, 'A report, in chapters')}\\documentclass[style=${choice.style}, kind=report, citations=${choice.citations}]{pollis}
\\graphicspath{{figures/}}

${titles('Report')}
\\begin{document}
\\maketitle

\\begin{abstract}
The abstract says in a paragraph what the report finds. Replace it with your own.
\\end{abstract}

\\tableofcontents

${body(choice, true)}
${APPENDIX}
\\bibliography{${choice.name}}

\\end{document}
`;
}

function book(choice: ITemplateChoice): string {
	return `${header(choice, 'A book, in parts and chapters')}\\documentclass[style=${choice.style}, kind=book, citations=${choice.citations}]{pollis}
\\graphicspath{{figures/}}

${titles('Book')}
\\begin{document}
\\maketitle

% The front matter, numbered i, ii, iii, has no chapter numbers; the main matter starts again at page 1.
\\frontmatter
\\tableofcontents

\\mainmatter
\\part{The First Part}

${body(choice, true)}
${APPENDIX}
\\backmatter
\\bibliography{${choice.name}}

\\end{document}
`;
}

function thesis(choice: ITemplateChoice): string {
	return `${header(choice, 'A thesis')}\\documentclass[style=${choice.style}, kind=thesis, citations=${choice.citations}]{pollis}
\\graphicspath{{figures/}}

${titles('Thesis')}\\degree{Doctor of Philosophy}
\\department{The Department}
\\institution{The University}
\\supervisor{The Name of the Supervisor}

\\begin{document}
% The title page gives the title, the author, the degree, the department, the institution, the supervisor and the date.
\\maketitle

\\begin{dedication}
To those the thesis is dedicated to.
\\end{dedication}

% The front matter, numbered i, ii, iii, has no chapter numbers; the main matter starts again at page 1.
\\frontmatter
\\begin{declaration}
This thesis is the result of my own work. Replace this text with the declaration your institution asks for.
\\end{declaration}

\\begin{abstract}
The abstract says in a paragraph what the thesis finds. Replace it with your own.
\\end{abstract}

\\begin{acknowledgements}
The acknowledgements thank those who helped.
\\end{acknowledgements}

\\tableofcontents

\\mainmatter
${body(choice, true)}
${APPENDIX}
\\backmatter
\\bibliography{${choice.name}}

\\end{document}
`;
}

function slides(choice: ITemplateChoice): string {
	return deck(`${header(choice, 'Slides')}\\documentclass[style=${choice.style}, citations=${choice.citations}]{pollisslides}
\\graphicspath{{figures/}}
`, `\\begin{frame}[plain,c]
\\titlepage
\\end{frame}`, choice);
}

function beamer(choice: ITemplateChoice): string {
	return deck(`% Slides in a theme of Beamer. Build LaTeX Project, in the LaTeX view, compiles them and shows their PDF.
% \\usetheme chooses how they look: Madrid, Berlin, metropolis and many others.
% The bibliography, ${choice.name}.bib, holds the works they cite; the folder figures holds their figures.
\\documentclass[aspectratio=169]{beamer}
\\usetheme{${choice.style}}
\\usepackage{tikz}
\\usepackage{booktabs}
% How they cite, a file of PollisTeX. To build them without Pollis, write \\bibliographystyle{plainnat} in place of \\input.
\\usepackage{natbib}
\\input{pollisbib-${choice.citations}}
\\renewcommand{\\bibsection}{}
\\graphicspath{{figures/}}
`, '\\maketitle', choice);
}

/** The slides that both templates of slides have, after `preamble`, with `title` the one of the title. */
function deck(preamble: string, title: string, choice: ITemplateChoice): string {
	return `${preamble}
\\title{The Title of the Talk}
\\subtitle{A subtitle, which says in a line what the talk is about}
\\author{Your Name}
\\date{\\today}

\\begin{document}

${title}

\\begin{frame}{The First Slide}
\\framesubtitle{Each slide is a frame}
Replace this text with your own.
\\begin{itemize}
\\item A point of the slide.
\\item Another point, with a word in \\emph{italics}.
\\end{itemize}
\\end{frame}

\\begin{frame}[fragile]{Mathematics}
Mathematics in a line of text goes between dollar signs, as $a^2 + b^2 = c^2$, and on a line of its own between
\\verb|\\[| and \\verb|\\]|:
\\[
	\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i .
\\]
\\end{frame}

\\begin{frame}{A Figure}
\\begin{center}
\\input{figures/curve}
\\end{center}
The curve $y = x^2$, drawn by the file \\texttt{figures/curve.tex}.
\\end{frame}

\\begin{frame}{A Citation}
A citation names a work of the bibliography, \\texttt{${choice.name}.bib}, by its key: \\citet{RM1951a} proposed
stochastic approximation \\citep{RM1951a}.
\\end{frame}

\\begin{frame}[allowframebreaks]{References}
\\bibliography{${choice.name}}
\\end{frame}

\\end{document}
`;
}

/** The files of a template: the document, its bibliography and the figure it draws. */
export function templateFiles(choice: ITemplateChoice): ITemplateFile[] {
	const make: Record<DocumentKind, (choice: ITemplateChoice) => string> = { article, report, book, thesis, slides, beamer };
	const document = make[choice.kind](choice);
	return [
		{ path: `${choice.name}.tex`, text: document },
		{ path: `${choice.name}.bib`, text: REFERENCE },
		{ path: 'figures/curve.tex', text: CURVE },
	];
}

/** The \\documentclass line of a document of PollisTeX, not in a comment. */
const POLLIS_CLASS = /^(?<start>[ \t]*\\documentclass\s*)(?:\[(?<options>[^\]]*)\])?(?<end>\s*\{pollis(?:slides)?\})/m;

/** The line of a document of another class that reads a citation style of PollisTeX, as the template of Beamer has it, not in a comment. */
const CITATIONS_FILE = /^(?<start>[^%\n]*\\input\s*\{pollisbib-)(?<name>[A-Za-z]+)/m;

/** The citation style of a document of PollisTeX, or of one that reads its citation style; undefined for any other. */
export function citationsOf(text: string): string | undefined {
	const file = CITATIONS_FILE.exec(text)?.groups;
	if (file) {
		return file.name;
	}
	const groups = POLLIS_CLASS.exec(text)?.groups;
	return groups && (/(?:^|,)\s*citations\s*=\s*(?<name>[A-Za-z]+)/.exec(groups.options ?? '')?.groups?.name ?? 'pollis');
}

/** The change that gives such a document the citation style `citations`: `text` in place of `length` characters from `offset`. */
export function citationsEdit(text: string, citations: string): { offset: number; length: number; text: string } | undefined {
	const file = CITATIONS_FILE.exec(text);
	if (file?.groups) {
		return { offset: file.index + file.groups.start.length, length: file.groups.name.length, text: citations };
	}
	const match = POLLIS_CLASS.exec(text);
	if (!match?.groups) {
		return undefined;
	}
	const { start, options, end } = match.groups;
	const given = /(?<before>(?:^|,)\s*citations\s*=\s*)[A-Za-z]+/;
	const changed = options && given.test(options) ? options.replace(given, `$<before>${citations}`)
		: options?.trim() ? `${options}, citations=${citations}` : `citations=${citations}`;
	return { offset: match.index, length: match[0].length, text: `${start}[${changed}]${end}` };
}
