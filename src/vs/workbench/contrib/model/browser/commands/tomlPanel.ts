/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { dirname, joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { parseToml, tomlToPanelData } from '../common/tomlPanelData.js';
import { savedCatalogueHtml, savedCatalogueWithImages } from '../webviews/scaffoldCatalogue.js';
import { buildScaffoldHtml } from '../webviews/scaffoldParts.js';
import { IScaffoldPanel } from './scaffold.command.js';

/** Where the TOML of a panel comes from. */
export interface ITomlPanelSource {
	/** The TOML's file, when it has one: the paths of its wikis and notebooks are relative to its folder. */
	readonly file?: URI;
	/** The name its view type falls back to when its `[meta]` names none. */
	readonly name: string;
	/** Made from a notebook and not saved yet. */
	readonly unsaved?: boolean;
}

/** The rows a catalogue shows at a time at first, until the user chooses another number. */
export const CATALOGUE_ROWS = 40;

/** Whether `url`, of a wiki or notebook of a panel's TOML, is a path relative to the TOML rather than a link. */
function isRelativePath(url: string): boolean {
	return !!url && !/^[a-z][\w+.-]*:/i.test(url);
}

/** A wiki or notebook of a panel saved as a folder, its path relative to the TOML made a link to the file beside it. */
function resolvedDocument<T>(entry: T, folder: URI | undefined): T {
	const value = entry as { readonly bundled?: unknown; readonly url?: unknown };
	return folder && value.bundled === false && typeof value.url === 'string' && isRelativePath(value.url)
		? { ...entry, url: joinPath(folder, ...value.url.split('/')).toString() }
		: entry;
}

/**
 * The panel of a TOML: a Time Arrow or Minimal panel, or a Classical one on its first tab unless its `[meta]` names one.
 * Throws when the TOML cannot be read.
 */
export function panelFromToml(toml: string, source: ITomlPanelSource): IScaffoldPanel {
	const parsed = parseToml(toml);
	const read = tomlToPanelData(parsed);
	const folder = source.file ? dirname(source.file) : undefined;
	const data: IScaffoldPanelData = {
		...read,
		// The images of a catalogue's cells saved beside its TOML, made files
		...(read.catalogue && folder ? { catalogue: savedCatalogueWithImages(read.catalogue, image => isRelativePath(image) ? joinPath(folder, ...image.split('/')).toString() : image) } : {}),
		wikis: read.wikis.map(wiki => resolvedDocument(wiki, folder)),
		notebooks: read.notebooks.map(notebook => resolvedDocument(notebook, folder)),
		...(read.notebookSections ? { notebookSections: read.notebookSections.map(section => ({ ...section, notebooks: section.notebooks.map(notebook => resolvedDocument(notebook, folder)) })) } : {}),
	};
	const meta = (parsed.meta ?? {}) as Record<string, unknown>;
	const title = typeof meta.title === 'string' && meta.title ? meta.title : source.name;
	const viewType = typeof meta.viewType === 'string' && /^pollis\.\w+$/.test(meta.viewType) ? meta.viewType : `pollis.${source.name.replace(/\W/g, '')}`;
	const id = viewType.slice('pollis.'.length);
	const defaultModel = typeof meta.defaultModel === 'string' && meta.defaultModel ? meta.defaultModel : data.models?.[0]?.id ?? '';
	const decisionFirstColumn = typeof meta.decisionFirstColumn === 'string' && meta.decisionFirstColumn ? meta.decisionFirstColumn : undefined;
	return {
		id,
		viewType,
		title,
		data,
		// Its own Julia environment, named by its title, beside the shared one
		environments: { menuItem: title },
		html: () => data.catalogue
			? savedCatalogueHtml(title, data.intro ?? '', data.catalogue, CATALOGUE_ROWS)
			: buildScaffoldHtml(id, data, { title, defaultModel, ...(decisionFirstColumn ? { decisionFirstColumn } : {}) }),
		toml,
		...(source.file ? { file: source.file } : {}),
		...(source.unsaved ? { unsaved: true } : {}),
	};
}
