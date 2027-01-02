/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Draws the pictures of the Templates page (src/templatesPage.ts) in media/templates: two pages of each template, in
// each style, and a citation with its reference in each citation style, typeset by Tectonic from the templates as they
// are. Run from the extension's folder, again when a template or a style of PollisTeX changes:
//   node scripts/template_pictures.mts TECTONIC POLLISTEX_STYLES_FOLDER [NAME]
// With NAME, only the pictures whose names begin with it: slides, book-classic, citations.
// It needs pdftocairo (Poppler) and magick (ImageMagick) on the path.

import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';
import { CITATION_STYLES, DOCUMENT_KINDS, stylesOf, templateFiles, type DocumentKind } from '../src/templates.ts';

const run = promisify(execFile);
const [tectonic, styles, only = ''] = process.argv.slice(2);
const out = path.join(import.meta.dirname, '..', 'media', 'templates');

/** The two pages of each kind that show it best: its first, and one of its text; of slides, the title and a slide. */
const PAGES: Readonly<Record<DocumentKind, readonly [number, number]>> = { article: [1, 2], report: [1, 5], book: [1, 5], thesis: [1, 7], slides: [1, 4], beamer: [1, 4] };

/** The document whose first lines show a citation style. */
const cited = (citations: string) => `\\documentclass[style=simple, citations=${citations}]{pollis}
\\geometry{paperwidth=112mm, paperheight=50mm, margin=5mm, top=4mm}
\\pagestyle{empty}
\\begin{document}\\thispagestyle{empty}\\small\\noindent
In the text, a work is named, as \\citet{FF1993a}, or given in brackets \\citep{FF1993a}.
\\bibliography{cited}
\\end{document}
`;
const work = `@article{FF1993a,
	author = {Fama, Eugene F. and French, Kenneth R.}, title = {Common Risk Factors in the Returns on Stocks and Bonds},
	journal = {Journal of Financial Economics}, year = {1993}, volume = {33}, number = {1}, pages = {3--56}, doi = {10.1016/0304-405X(93)90023-5}
}
`;

async function compile(folder: string, name: string): Promise<string> {
	await run(tectonic, ['-Z', `search-path=${styles}`, `${name}.tex`], { cwd: folder });
	return path.join(folder, `${name}.pdf`);
}

async function template(kind: DocumentKind, style: string, scratch: string): Promise<void> {
	const folder = path.join(scratch, `${kind}-${style}`);
	for (const file of templateFiles({ kind, style, citations: 'pollis', name: 'main' })) {
		fs.mkdirSync(path.dirname(path.join(folder, file.path)), { recursive: true });
		// A day that does not change with the day the pictures are drawn
		fs.writeFileSync(path.join(folder, file.path), file.text.replace('\\today', '1 May 2026'));
	}
	const pdf = await compile(folder, 'main');
	for (const [i, page] of PAGES[kind].entries()) {
		const picture = path.join(folder, `page${i}`);
		await run('pdftocairo', ['-png', '-singlefile', '-f', `${page}`, '-l', `${page}`, '-scale-to-x', kind === 'slides' || kind === 'beamer' ? '1920' : '1600', '-scale-to-y', '-1', pdf, picture]);
		await run('magick', [`${picture}.png`, '-strip', '-quality', '80', path.join(out, `${kind}-${style}-${i + 1}.webp`)]);
	}
}

async function citation(citations: string, scratch: string): Promise<void> {
	const folder = path.join(scratch, `citations-${citations}`);
	fs.mkdirSync(folder);
	fs.writeFileSync(path.join(folder, 'cited.tex'), cited(citations));
	fs.writeFileSync(path.join(folder, 'cited.bib'), work);
	const pdf = await compile(folder, 'cited');
	await run('pdftocairo', ['-png', '-singlefile', '-scale-to-x', '1800', '-scale-to-y', '-1', pdf, path.join(folder, 'page')]);
	await run('magick', [path.join(folder, 'page.png'), '-strip', '-quality', '80', path.join(out, `citations-${citations}.webp`)]);
}

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'template-pictures-'));
fs.mkdirSync(out, { recursive: true });
const jobs = [
	...DOCUMENT_KINDS.flatMap(kind => stylesOf(kind).map(style => ({ name: `${kind}-${style}`, draw: () => template(kind, style, scratch) }))),
	...CITATION_STYLES.map(citations => ({ name: `citations-${citations}`, draw: () => citation(citations, scratch) })),
].filter(job => job.name.startsWith(only));
// Four at a time
await Promise.all([0, 1, 2, 3].map(async () => {
	for (let job = jobs.shift(); job; job = jobs.shift()) {
		await job.draw();
	}
}));
fs.rmSync(scratch, { recursive: true });
