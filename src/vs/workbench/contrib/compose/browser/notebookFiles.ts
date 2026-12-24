/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Notebooks read from their files, for the panels made from them: Import a Notebook as a Panel... and Panel Templates
// (notebookPanels.ts), and Course from Notebooks... (notebookCoursePage.ts). A notebook of any kind Pollis reads becomes
// a Jupyter notebook: its cells, the images its text shows put in the text, and what reading it left out.

import { encodeBase64, VSBuffer } from '../../../../base/common/buffer.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { basename, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { FileFilter } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { asText, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { isPanelLanguage, languageName, panelLanguageNames } from '../../model/browser/common/codeLanguages.js';
import { literateNotebook } from '../../model/browser/common/literateNotebook.js';
import { cellSource, IJupyterCell, IJupyterNotebook, notebookLanguages } from '../../model/browser/common/notebookPanel.js';
import { INotebookSource } from '../../model/browser/common/panelTemplates.js';
import { isPlutoNotebook, plutoNotebook } from '../../model/browser/common/plutoNotebook.js';
import { quartoNotebook } from '../../model/browser/common/quartoNotebook.js';
import { inRunOrder } from '../../model/browser/common/runOrder.js';

/**
 * The repositories of packages in the General registry of Julia, for Powered by: each read from the package's
 * Package.toml there, by its name alone. A package the registry does not have, or that cannot be read, has none.
 */
export async function registryLinks(requestService: IRequestService, names: readonly string[]): Promise<Map<string, string>> {
	const links = new Map<string, string>();
	await Promise.all(names.map(async name => {
		try {
			const context = await requestService.request({ type: 'GET', url: `https://raw.githubusercontent.com/JuliaRegistries/General/master/${name[0].toUpperCase()}/${name}/Package.toml`, timeout: 10000, callSite: 'notebookFiles.registryLinks' }, CancellationToken.None);
			const text = isSuccess(context) ? await asText(context) : null;
			const repo = text ? /^repo\s*=\s*"(?<repo>https:\/\/[^"]+)"/m.exec(text)?.groups?.repo : undefined;
			if (repo) {
				links.set(name, repo.replace(/\.git$/, ''));
			}
		} catch {
			// Offline, or the registry cannot be read: the package is left out of Powered by
		}
	}));
	return links;
}

/** A notebook read, and what it gives besides its cells. */
export interface INotebookRead {
	readonly notebook: IJupyterNotebook;
	readonly from: INotebookSource;
}

/** Why Pollis makes no panel of `notebook`, for the languages of its code; undefined when it makes one. */
export function languageProblem(notebook: IJupyterNotebook): string | undefined {
	const languages = notebookLanguages(notebook);
	return languages.some(isPanelLanguage)
		? undefined
		: localize('notebookPanels.language', "Pollis makes panels from notebooks in {0}. This notebook is in {1}.", panelLanguageNames(), languageName(languages[0]));
}

/**
 * The notebook of a file: as Jupyter, Colab and VS Code save it (.ipynb), a Pluto notebook or a Literate.jl script
 * (.jl), or a Quarto or R Markdown document (.qmd, .Rmd); or why Pollis can make no panel of it, as a sentence.
 */
export async function readNotebook(fileService: IFileService, file: URI): Promise<INotebookRead | string> {
	const text = (await fileService.readFile(file)).value.toString();
	if (/\.jl$/i.test(file.path)) {
		if (isPlutoNotebook(text)) {
			const { notebook, packages, labels, notes } = plutoNotebook(text);
			return { notebook, from: { packages, labels, notes } };
		}
		// Another Julia file is read as Literate.jl reads it, its text in the lines that start with `# `
		const literate = literateNotebook(text, basename(file));
		return literate.cells?.some(cell => cell.cell_type === 'markdown')
			? { notebook: literate, from: {} }
			: localize('notebookPanels.noText', "{0} is neither a Pluto notebook nor a Literate.jl script: it has no lines of text, which start with # and a space.", basename(file));
	}
	let read: INotebookRead;
	if (/\.(?:qmd|rmd)$/i.test(file.path)) {
		const { notebook, notes } = quartoNotebook(text);
		read = { notebook, from: { notes } };
	} else {
		try {
			read = { notebook: JSON.parse(text), from: {} };
		} catch {
			return localize('notebookPanels.unreadable', "{0} cannot be read as a Jupyter notebook.", basename(file));
		}
	}
	return languageProblem(read.notebook) ?? read;
}

/** The kinds of notebook Pollis reads, for a dialog that asks for their files. */
export function notebookFilters(): FileFilter[] {
	return [
		{ name: localize('notebookPanels.allNotebooks', "Jupyter, Pluto, Literate.jl, Quarto and R Markdown Notebooks"), extensions: ['ipynb', 'jl', 'qmd', 'Rmd'] },
		{ name: localize('notebookPanels.notebooks', "Jupyter Notebooks"), extensions: ['ipynb'] },
		{ name: localize('notebookPanels.plutoNotebooks', "Pluto and Literate.jl Notebooks"), extensions: ['jl'] },
		{ name: localize('notebookPanels.quartoNotebooks', "Quarto Documents"), extensions: ['qmd'] },
		{ name: localize('notebookPanels.rMarkdownNotebooks', "R Markdown Notebooks"), extensions: ['Rmd'] },
	];
}

/** The types of the images a panel's text shows, by the extensions of their files. */
const IMAGE_TYPES: Readonly<Record<string, string>> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' };

/** The largest image put in a panel's text. */
const LARGEST_IMAGE = 5 * 1024 * 1024;

/** An image of Markdown, `![alt](path "title")`, and one of HTML, `<img src="path">`, up to the end of its path. */
const IMAGES = [/(?<before>!\[[^\]]*\]\(\s*<?)(?<path>[^)\s>]+)/g, /(?<before><img\b[^>]*?\ssrc=["'])(?<path>[^"']+)/gi];

/** A notebook with the images its text shows put in the text, how many of them came from files, and what could not be. */
export interface INotebookWithImages {
	readonly notebook: IJupyterNotebook;
	readonly files: number;
	readonly notes: readonly string[];
}

/**
 * The notebook with the images its text shows from files, by paths relative to its folder `folder`, and those attached
 * to its cells, put in the text itself as `data:` addresses, so that a panel made from it shows them wherever it goes.
 * Images on the web keep their addresses. Those not found, of another type or over 5 MB are named in the notes.
 */
export async function notebookWithImages(fileService: IFileService, notebook: IJupyterNotebook, folder: URI | undefined): Promise<INotebookWithImages> {
	const missing = new Set<string>();
	const read = new Map<string, string | undefined>();
	let files = 0;
	/** The address that holds the image at `path` of a cell, or undefined for one on the web, or one that cannot be read. */
	const address = async (cell: IJupyterCell, path: string): Promise<string | undefined> => {
		if (/^attachment:/i.test(path)) {
			const attached = Object.entries(cell.attachments?.[decoded(path.slice('attachment:'.length))] ?? {}).find(([type, data]) => type.startsWith('image/') && typeof data === 'string');
			if (!attached) {
				missing.add(path);
				return undefined;
			}
			return `data:${attached[0]};base64,${attached[1].replace(/\s+/g, '')}`;
		}
		if (/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(path)) {
			return undefined;
		}
		if (!read.has(path)) {
			read.set(path, folder && await imageAddress(fileService, joinPath(folder, decoded(path.replace(/[?#].*$/, '')))));
		}
		const found = read.get(path);
		if (found) {
			files++;
		} else {
			missing.add(path);
		}
		return found;
	};
	const cells: IJupyterCell[] = [];
	for (const cell of notebook.cells ?? []) {
		if (cell.cell_type !== 'markdown') {
			cells.push(cell);
			continue;
		}
		let source = cellSource(cell);
		let attached = false;
		for (const pattern of IMAGES) {
			for (const match of [...source.matchAll(pattern)].reverse()) {
				const { before, path } = match.groups!;
				const data = await address(cell, path);
				if (data) {
					attached ||= /^attachment:/i.test(path);
					source = source.slice(0, match.index) + before + data + source.slice(match.index + match[0].length);
				}
			}
		}
		const { attachments, ...rest } = cell;
		cells.push({ ...rest, ...(attachments && !attached ? { attachments } : {}), source });
	}
	const notes = missing.size ? [localize('notebookFiles.imagesMissing', "Images not shown, as they are not found beside the notebook, are over 5 MB or are not PNG, JPEG, GIF, SVG or WebP: {0}.", [...missing].join(', '))] : [];
	return { notebook: { ...notebook, cells }, files, notes };
}

/** A path as its file is named: `%20` a space. */
function decoded(path: string): string {
	try {
		return decodeURIComponent(path);
	} catch {
		return path;
	}
}

/** The image of a file as a `data:` address; undefined when it is not there, too large, or not an image the panels show. */
async function imageAddress(fileService: IFileService, file: URI): Promise<string | undefined> {
	const type = IMAGE_TYPES[/\.(?<extension>\w+)$/.exec(file.path)?.groups?.extension.toLowerCase() ?? ''];
	if (!type) {
		return undefined;
	}
	try {
		const { value } = await fileService.readFile(file, { limits: { size: LARGEST_IMAGE } });
		return `data:${type};base64,${encodeBase64(value)}`;
	} catch {
		return undefined;
	}
}

/** The file of a notebook read from another format than Jupyter's, or changed since it was read, as Jupyter writes it, with no outputs of its own. */
export function jupyterFile(notebook: IJupyterNotebook): VSBuffer {
	// A notebook runs from top to bottom: a cell of a Pluto notebook that runs before one shown above it goes above it
	const cells = inRunOrder(notebook.cells ?? [], cell => cell.cell_type === 'code', cell => cell.runOrder).map(({ runOrder: _runOrder, ...cell }) => ({
		...(cell.cell_type === 'code' ? { execution_count: null, outputs: [] } : {}),
		...cell,
		metadata: cell.metadata ?? {},
		source: cellSource(cell).split(/(?<=\n)/),
	}));
	return VSBuffer.fromString(JSON.stringify({ nbformat: 4, nbformat_minor: 4, ...notebook, cells, metadata: notebook.metadata ?? { language_info: { name: 'julia' } } }, null, 1) + '\n');
}
