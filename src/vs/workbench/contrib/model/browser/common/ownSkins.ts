/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The user's own skins, that is, looks of the pages of Wild and Time Arrow panels: each starts from one of the four of
// Pollis and changes its fonts, the size of its text, its accent colour, the width of its page, or the look of its tables
// and code (webviews/panelSkins.ts makes the styles). A skin is a TOML file of the folder skins in that of the user's
// templates, made and changed in Compose > New Panels > Panel Templates, beside the Skin of a template; the name of the
// file without .toml is its id. A template, and each panel made in it, holds its skin whole, in its [layout], so that
// neither needs that file. This file reads and writes that TOML and says a skin in words; compose/browser/ownTemplateFiles.ts
// keeps the files.

import { localize } from '../../../../../nls.js';
import type { IOwnSkin, IPanelLayout, PanelSkin, SkinFont } from './model.types.js';
import { panelTomlText } from './panelToml.js';
import { ownSkin, PANEL_SKINS, parseToml, type TomlValue } from './tomlPanelData.js';

/** A skin of the user's, as its TOML file has it. */
export interface IOwnSkinFile {
	/** The name of its file without `.toml`; empty for one not saved yet. */
	readonly id: string;
	/** The skin it starts from; none for the look of the pages of Pollis. */
	readonly base?: PanelSkin;
	readonly skin: IOwnSkin;
}

/** The fonts, text size and looks of a skin of Pollis, which a skin of the user's may change; `pollis` is the look of its pages. */
export interface ISkinLook {
	readonly titleFont: SkinFont;
	readonly textFont: SkinFont;
	readonly textSize: number;
	/** The tables of the pages of Pollis have the look of each style: a grid in Wild, lines in Time Arrow. */
	readonly tables?: IOwnSkin['tables'];
	readonly code: NonNullable<IOwnSkin['code']>;
}

/** The looks of the skins of Pollis. */
export const POLLIS_SKIN_LOOKS: Readonly<Record<PanelSkin | 'pollis', ISkinLook>> = {
	pollis: { titleFont: 'interface', textFont: 'interface', textSize: 13, code: 'box' },
	classic: { titleFont: 'newComputerModern', textFont: 'newComputerModern', textSize: 16.5, tables: 'rules', code: 'rules' },
	discreet: { titleFont: 'sourceSans', textFont: 'libertinus', textSize: 17, tables: 'lines', code: 'ground' },
	lectureHall: { titleFont: 'interface', textFont: 'interface', textSize: 21, code: 'box' },
};

/** The name of a skin, and what it is for; without one, the look of the pages of Pollis. */
export function panelSkinWords(skin: PanelSkin | undefined): { readonly name: string; readonly about: string } {
	switch (skin) {
		case undefined: return { name: localize('ownSkins.ofPollis', "Pollis"), about: localize('ownSkins.ofPollisAbout', "The look of every page of Pollis") };
		case 'classic': return { name: localize('ownSkins.ofClassic', "Classic"), about: localize('ownSkins.ofClassicAbout', "As a textbook: the letters of the formulas, bold titles, tables and code between rules") };
		case 'discreet': return { name: localize('ownSkins.ofDiscreet', "Discreet"), about: localize('ownSkins.ofDiscreetAbout', "For long reading: a serif text under light titles, soft greys, code on a pale ground") };
		case 'lectureHall': return { name: localize('ownSkins.ofLectureHall', "Lecture Hall"), about: localize('ownSkins.ofLectureHallAbout', "For projecting: large text and code, strong contrast, the width of the screen") };
	}
}

/** The name of a font of a skin. */
export function skinFontName(font: SkinFont): string {
	switch (font) {
		case 'interface': return localize('ownSkins.interface', "Font of the Interface");
		case 'newComputerModern': return 'New Computer Modern';
		case 'libertinus': return 'Libertinus Serif';
		case 'sourceSans': return 'Source Sans';
	}
}

/** The name of a width of the page. */
export function skinWidthName(width: NonNullable<IOwnSkin['width']>): string {
	switch (width) {
		case 'narrow': return localize('ownSkins.narrow', "Narrow");
		case 'medium': return localize('ownSkins.medium', "Medium");
		case 'wide': return localize('ownSkins.wide', "Wide");
		case 'full': return localize('ownSkins.full', "The Whole Window");
	}
}

/** The name of a look of tables. */
export function skinTablesName(tables: NonNullable<IOwnSkin['tables']>): string {
	switch (tables) {
		case 'grid': return localize('ownSkins.grid', "Borders around Every Cell");
		case 'rules': return localize('ownSkins.tableRules', "Between Rules");
		case 'lines': return localize('ownSkins.lines', "A Thin Line under Each Row");
	}
}

/** The name of a look of code. */
export function skinCodeName(code: NonNullable<IOwnSkin['code']>): string {
	switch (code) {
		case 'box': return localize('ownSkins.box', "In Boxes");
		case 'rules': return localize('ownSkins.codeRules', "Between Rules");
		case 'ground': return localize('ownSkins.ground', "On a Pale Ground");
	}
}

/** The name of the skin of a layout, of Pollis or of the user's, and what it is for or what it changes. */
export function layoutSkinWords(layout: Pick<IPanelLayout, 'skin' | 'ownSkin'>): { readonly name: string; readonly about: string } {
	const base = panelSkinWords(layout.skin);
	const { ownSkin } = layout;
	if (!ownSkin) {
		return base;
	}
	const changes = [
		...(ownSkin.titleFont ? [localize('ownSkins.titlesIn', "titles: {0}", skinFontName(ownSkin.titleFont))] : []),
		...(ownSkin.textFont ? [localize('ownSkins.textIn', "text: {0}", skinFontName(ownSkin.textFont))] : []),
		...(ownSkin.textSize ? [localize('ownSkins.sizeIs', "text size: {0}", ownSkin.textSize)] : []),
		...(ownSkin.accent ? [localize('ownSkins.accentIs', "accent colour: {0}", ownSkin.accent)] : []),
		...(ownSkin.width ? [localize('ownSkins.widthIs', "page width: {0}", skinWidthName(ownSkin.width))] : []),
		...(ownSkin.tables ? [localize('ownSkins.tablesAre', "tables: {0}", skinTablesName(ownSkin.tables))] : []),
		...(ownSkin.code ? [localize('ownSkins.codeIs', "code: {0}", skinCodeName(ownSkin.code))] : []),
	];
	return {
		name: ownSkin.name,
		about: changes.length ? localize('ownSkins.startsWith', "Starts from {0}; {1}", base.name, changes.join('; ')) : localize('ownSkins.starts', "Starts from {0}", base.name),
	};
}

/** The fields of a layout that give a panel the skin of `file`. */
export function skinLayout(file: IOwnSkinFile): Pick<IPanelLayout, 'skin' | 'ownSkin'> {
	return { ...(file.base ? { skin: file.base } : {}), ownSkin: file.skin };
}

/** The skin that `value` says, from a TOML file or the form of the page; throws when it says no name. */
export function ownSkinFile(id: string, value: TomlValue): IOwnSkinFile {
	const table = (typeof value.skin === 'object' && value.skin !== null ? value.skin : {}) as TomlValue;
	const skin = ownSkin(table);
	if (!skin) {
		throw new Error(localize('ownSkins.noName', "The skin has no name."));
	}
	const base = PANEL_SKINS.find(name => name === table.base);
	return { id, ...(base ? { base } : {}), skin };
}

/** The skin of the TOML file named `<id>.toml`; throws when the file is not a skin's. */
export function ownSkinFromToml(id: string, toml: string): IOwnSkinFile {
	return ownSkinFile(id, parseToml(toml));
}

/** The TOML of a skin. */
export function ownSkinToml(file: IOwnSkinFile): string {
	const { name, ...changes } = file.skin;
	return panelTomlText({ skin: { name, base: file.base ?? 'pollis', ...changes } }, [
		localize('ownSkins.header', "A skin of panels, from Compose > New Panels > Panel Templates... of Pollis."),
		localize('ownSkins.headerBase', "base: the skin it starts from, pollis, classic, discreet or lectureHall; a field that is not here is as in that skin."),
	]);
}
