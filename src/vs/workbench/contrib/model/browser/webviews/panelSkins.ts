/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The skins of the pages of Wild and Time Arrow panels, that is, how they look, as a template says how they are made up
// (ownTemplates.ts): the fonts, sizes and colours of the title, headings, text, tables, theorems and code boxes. A panel
// names its skin in its [layout]; without one it has the look of every page of Pollis. A skin is CSS after that of the
// page, which it changes in nothing else: the buttons, inputs and icons keep the font of the interface, the code its
// font and the colours of the theme, and a page in a skin is light or dark as the theme is. In a theme of high contrast
// a skin changes no colours. A skin of the user's (common/ownSkins.ts) starts from one of these, or from the look of
// Pollis, and changes only what its form offers: every skin is therefore made of its sizes and colours, then its fonts,
// the looks of its tables and code, its width and its accent colour. The fonts are files of Pollis, in media/fonts, each
// with its licence, which the page may load once PANEL_FONTS is among the folders it reads (scaffold.command.ts).

import { Color } from '../../../../../base/common/color.js';
import { FileAccess, type AppResourcePath } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import type { IOwnSkin, IPanelLayout, PanelSkin, SkinFont } from '../common/model.types.js';
import { POLLIS_SKIN_LOOKS } from '../common/ownSkins.js';

/** The folder of the fonts of the skins. */
export const PANEL_FONTS: AppResourcePath = 'vs/workbench/contrib/model/browser/media/fonts';

/** The address of a file for a page whose folders hold it. */
function fontUri(file: URI): string {
	return asWebviewUri(file).toString(true);
}

/** A font of a skin: a file of PANEL_FONTS, as the weight and style of `family`, for some characters alone when they are given. */
function fontFace(family: string, file: string, weight: string, style = 'normal', characters?: string, uri = fontUri): string {
	const address = uri(FileAccess.asFileUri(`${PANEL_FONTS}/${file}.woff2`));
	return `@font-face { font-family: '${family}'; src: url("${address}") format('woff2'); font-weight: ${weight}; font-style: ${style};${characters ? ` unicode-range: ${characters};` : ''} font-display: swap; }`;
}

/**
 * The fonts of the characters of medieval manuscripts, which those of the system may lack: "Junicode Pollis", Junicode 2
 * (SIL Open Font License, media/fonts/Junicode-OFL.txt), and "Pollis Medieval Supplement" (SIL Open Font License,
 * media/fonts/PollisMedievalSupplement-OFL.txt), the characters of CATMuS Medieval's character set that Junicode lacks,
 * built from its outlines (docs/fonts/source/pollis_medieval_supplement.py). U+F1AC, the abbreviation sign of -bus, -que
 * and sed, is in the supplement's 3 rather than Junicode's semicolon: a face of "Junicode Pollis" for it alone, declared
 * after Junicode's, which the browser tries first. `uri` gives a file's address, for a page that adds the folders it reads
 * as it needs them.
 */
export function medievalFontsCss(uri = fontUri): string {
	const supplement = 'PollisMedievalSupplement-Regular';
	return fontFace('Junicode Pollis', 'JunicodeVF-Roman', '300 700', undefined, undefined, uri)
		+ fontFace('Pollis Medieval Supplement', supplement, '400', undefined, undefined, uri)
		+ fontFace('Junicode Pollis', supplement, '300 700', undefined, 'U+F1AC', uri);
}

/** What is read on a page: the text of a Wild panel, and the introductions, texts, lists and fold-out boxes of the steps of a Time Arrow one. */
const TEXT = '.wild-text, .subtitle, .step-pane .section-body > .hint, .step-pane .section-body > p, .step-pane .section-body > ul, .step-section > p, .step-section > ul, .step-pane .fold-out';
/** Its titles, but for that of the page. */
const HEADINGS = '.section-toggle, .step-part, .step-pane h4, .wild-text h4, .wild-text h5, .wild-text h6';
/** The titles of the panes that are neither sections nor steps, as Learn More. */
const OTHER_PANES = '.section:not(.step-pane) .section-toggle';
/** The number of a step, and that of a step that may be skipped, as the page writes them in each theme. */
const NUMBER = '.step-number, body.vscode-light .step-number';
const OPTIONAL_NUMBER = '.step-number.step-optional, body.vscode-light .step-number.step-optional';
/** The tables of the text and of the steps. */
const TABLE = '.wild-text table, table.matrix, table.step-table';
const CELLS = '.wild-text th, .wild-text td, table.matrix th, table.matrix td, table.step-table th, table.step-table td';
const HEAD_CELLS = '.wild-text thead th, table.matrix thead th, table.step-table thead th';
/** The links in the text, and the lines of the groups and cards that are closed. */
const LINKS = '.wild-text a, .wild-group-toggle:not(.panel-active)';
/** The lines of the groups and cards that are open. */
const OPEN_GROUP = '.wild-group-toggle.panel-active';
/** The text that is no wider than a page of the common width. */
const WIDE_TEXT = '.wild-text, .hint, .live-markdown, details.fold-out, .wild-text details, .live-markdown details';

/** A size of a skin, in pixels, as the size of its text makes it: that of the skin of Pollis it starts from, grown or shrunk with the text. */
type Size = (pixels: number) => string;

/** The colours the skins write with, each from those of the theme: the accent colour, the inks, the grounds and the lines. */
const SKIN_COLOURS = `body { --skin-accent: var(--vscode-textLink-foreground); --skin-ink: var(--vscode-foreground); --skin-soft: var(--vscode-foreground); --skin-pale: color-mix(in srgb, var(--vscode-foreground) 6%, transparent); --skin-rule: color-mix(in srgb, var(--vscode-foreground) 75%, transparent); --skin-line: color-mix(in srgb, var(--vscode-foreground) 22%, transparent); }
		body.vscode-dark, body.vscode-light { --skin-soft: color-mix(in srgb, var(--vscode-foreground) 70%, var(--vscode-editor-background)); }`;

/** The look of the pages of Pollis, in another size of text. */
function pollisSizesCss(px: Size): string {
	return `${TEXT}, ${TABLE}, .wild-group-toggle { font-size: ${px(13)}; line-height: 1.55; }
		h1 { font-size: ${px(32)}; }
		.section-toggle { font-size: ${px(15)}; }
		.substep-pane > .step-head .section-toggle { font-size: ${px(14)}; }
		${OTHER_PANES} { font-size: ${px(15)}; }
		.step-part { font-size: ${px(12)}; }
		.step-pane h4, .wild-text h4, .wild-text h5, .wild-text h6 { font-size: ${px(13)}; }`;
}

/** Classic: a textbook. New Computer Modern, whose letters are those of the formulas, tables and code between rules, step numbers as those of chapters. */
function classicCss(px: Size): string {
	return `body.vscode-dark { --skin-accent: #9db7e8; }
		body.vscode-light { --skin-accent: #1f3f7a; --skin-ink: color-mix(in srgb, var(--vscode-foreground) 35%, #000000); }
		.container { max-width: 780px; }
		h1, ${HEADINGS}, .wild-group-toggle, ${TEXT}, ${TABLE} { color: var(--skin-ink); }
		${TEXT}, ${TABLE}, .wild-group-toggle { font-size: ${px(16.5)}; line-height: 1.5; }
		h1 { font-size: ${px(32)}; font-weight: 700; }
		.section-toggle { font-size: ${px(21)}; font-weight: 700; }
		.substep-pane > .step-head .section-toggle { font-size: ${px(18)}; }
		${OTHER_PANES} { font-size: ${px(17)}; }
		.step-part { font-size: ${px(17)}; font-weight: 700; letter-spacing: 0; text-transform: none; }
		.step-pane h4, .wild-text h4 { font-size: ${px(17.5)}; font-weight: 700; }
		.wild-text h5, .wild-text h6 { font-size: ${px(16.5)}; font-weight: 700; }
		.wild-text h6 { font-weight: 400; font-style: italic; }
		${NUMBER}, .substep-pane .step-number { width: auto; min-width: 0; height: auto; margin-right: 8px; padding: 0; border-radius: 0; font: inherit; color: inherit; background: none; }
		${OPTIONAL_NUMBER} { font-style: italic; color: inherit; box-shadow: none; }
		${LINKS} { color: var(--skin-accent); }
		.wild-text pre, .wild-text code { font-size: 0.82em; }
		.wild-text pre code { font-size: inherit; }
		.wild-theorem-title { font-weight: 700; }`;
}

/** Discreet: Libertinus Serif under light titles in Source Sans, soft greys, code on a pale ground and theorems beside a thin line. */
function discreetCss(px: Size): string {
	return `body.vscode-dark { --skin-accent: #93b0cb; }
		body.vscode-light { --skin-accent: #4f6e8c; }
		.container { max-width: 800px; }
		${TEXT}, ${TABLE} { font-size: ${px(17)}; line-height: 1.55; color: var(--vscode-foreground); }
		h1 { font-size: ${px(38)}; font-weight: 300; letter-spacing: -0.005em; }
		.section { margin-bottom: 28px; }
		.section-toggle { font-size: ${px(19)}; font-weight: 600; }
		.substep-pane > .step-head .section-toggle { font-size: ${px(17)}; }
		${OTHER_PANES}, .wild-group-toggle { font-size: ${px(16)}; }
		.step-part { font-size: ${px(13)}; color: var(--skin-soft); border-bottom-color: var(--skin-line); }
		.step-pane h4, .wild-text h4, .wild-text h5, .wild-text h6 { font-size: ${px(16)}; font-weight: 600; }
		.wild-text h6 { color: var(--skin-soft); }
		${NUMBER} { color: var(--skin-soft); background: none; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--skin-soft) 60%, transparent); }
		${OPTIONAL_NUMBER} { color: var(--skin-soft); border: 1px dashed color-mix(in srgb, var(--skin-soft) 60%, transparent); box-shadow: none; }
		${LINKS}, ${OPEN_GROUP} { color: var(--skin-accent); }
		.wild-text pre, .wild-text code { font-size: 0.8em; }
		.wild-text pre code { font-size: inherit; }
		.wild-theorem { padding: 2px 0 2px 16px; border-left: 2px solid var(--skin-accent); }
		.wild-theorem > :last-child { margin-bottom: 0; }
		.wild-theorem-title { font-size: 0.95em; }`;
}

/** Lecture Hall: for projecting. The font of the interface and the code in large sizes, the strongest contrast, thicker borders, the width of the screen. */
function lectureHallCss(px: Size): string {
	return `body.vscode-dark { --vscode-foreground: #ffffff; --vscode-descriptionForeground: #d0d0d0; --vscode-widget-border: #6a6a6a; --skin-accent: #6cb8ff; }
		body.vscode-light { --vscode-foreground: #000000; --vscode-descriptionForeground: #333333; --vscode-widget-border: #8a8a8a; --skin-accent: #0050a0; }
		.container { max-width: 1160px; }
		${WIDE_TEXT} { max-width: none; }
		${TEXT}, ${TABLE}, .wild-group-toggle { font-size: ${px(21)}; line-height: 1.5; color: var(--vscode-foreground); }
		h1 { font-size: ${px(46)}; font-weight: 600; }
		.section-toggle { font-size: ${px(28)}; font-weight: 600; }
		.substep-pane > .step-head .section-toggle { font-size: ${px(24)}; }
		${OTHER_PANES} { font-size: ${px(21)}; }
		.section-toggle .illus-chevron svg { width: 20px; height: 20px; }
		.step-part { font-size: ${px(19)}; }
		.step-pane h4, .wild-text h4 { font-size: ${px(23)}; }
		.wild-text h5, .wild-text h6 { font-size: ${px(21)}; }
		.step-number { width: 36px; height: 36px; margin-right: 8px; font-size: 20px; }
		.step-number svg { width: 20px; height: 20px; }
		.substep-pane .step-number { min-width: 46px; height: 32px; border-radius: 16px; font-size: 18px; }
		.powered-by, .credentials, .pkg-install { font-size: 16px; }
		${LINKS} { color: var(--skin-accent); }
		.wild-group > .list-btn svg { width: 20px; height: 20px; }
		${CELLS} { padding: 8px 16px; }
		.form-label { font-size: 16px; }
		.form-input { font-size: 18px; }
		.matrix-cell { height: 34px; font-size: 18px; }
		select.form-input, textarea.form-input { height: 46px; }
		.code-head, .code-preview, .code-preview-wrapper.minimised .code-head { border-width: 2px; }
		.code-head-title, .settings-head-title, .settings-summary { font-size: 16px; }
		.slider-value { font-size: 18px; }
		.live-head, .live-table-count { font-size: 16px; }
		.live-body pre, .live-table-scroll table, .live-markdown { font-size: ${px(18)}; }
		.code-preview, .code-edit { font-size: ${px(20)}; line-height: 1.5; }
		.code-btn-bar .code-action-btn { font-size: 15px; }`;
}

/** What a page reads its fonts from: the family of each font of Pollis and its files. The interface's needs none. */
function fontFaces(font: SkinFont): string {
	switch (font) {
		case 'interface': return '';
		case 'newComputerModern': return `${fontFace('Pollis New Computer Modern', 'NewCM10-Book', '400')}
		${fontFace('Pollis New Computer Modern', 'NewCM10-BookItalic', '400', 'italic')}
		${fontFace('Pollis New Computer Modern', 'NewCM10-Bold', '600 700')}`;
		case 'libertinus': return `${fontFace('Pollis Libertinus', 'LibertinusSerif-Regular', '400')}
		${fontFace('Pollis Libertinus', 'LibertinusSerif-Italic', '400', 'italic')}
		${fontFace('Pollis Libertinus', 'LibertinusSerif-Semibold', '600 700')}`;
		case 'sourceSans': return `${fontFace('Pollis Source Sans', 'SourceSans3VF-Upright', '200 900')}
		${fontFace('Pollis Source Sans', 'SourceSans3VF-Italic', '200 900', 'italic')}`;
	}
}

/** The family of a font, for the styles. */
function fontFamily(font: SkinFont): string {
	switch (font) {
		case 'interface': return 'var(--vscode-font-family)';
		case 'newComputerModern': return `'Pollis New Computer Modern', serif`;
		case 'libertinus': return `'Pollis Libertinus', serif`;
		case 'sourceSans': return `'Pollis Source Sans', sans-serif`;
	}
}

/** How large a formula, whose letters are those of Latin Modern, is beside the text of a font, for small letters as tall as its own. */
function formulaSize(font: SkinFont): string {
	switch (font) {
		case 'interface': return '1.2em';
		case 'newComputerModern':
		case 'libertinus': return '1em';
		case 'sourceSans': return '1.13em';
	}
}

/** The fonts of the titles and of the text; those of a page without either are the interface's already. */
function fontsCss(titles: SkinFont, text: SkinFont): string {
	return titles === 'interface' && text === 'interface' ? '' : `${[...new Set([titles, text])].map(fontFaces).filter(Boolean).join('\n\t\t')}
		${TEXT}, ${TABLE} { font-family: ${fontFamily(text)}; }
		h1, ${HEADINGS}, .wild-group-toggle, ${HEAD_CELLS}, .wild-theorem-title { font-family: ${fontFamily(titles)}; }
		.wild-text .wild-math svg { font-size: ${formulaSize(text)}; }`;
}

/** The look of the tables, whose text has the size `px` says for that of the skin, `size`. */
function tablesCss(look: IOwnSkin['tables'], size: number, px: Size): string {
	switch (look) {
		case undefined: return '';
		case 'grid': return `${CELLS} { padding: 0.3em 0.75em; border: 1px solid var(--vscode-widget-border); }`;
		case 'rules': return `${TABLE} { margin: 12px auto 16px auto; border-top: 1.5px solid var(--skin-rule); border-bottom: 1.5px solid var(--skin-rule); }
		${CELLS} { padding: 3px 14px; border: none; color: inherit; }
		${HEAD_CELLS} { padding: 5px 14px; font-weight: 700; border-bottom: 1px solid var(--skin-rule); }`;
		case 'lines': return `${TABLE} { width: 100%; margin: 12px 0 18px 0; }
		${CELLS} { padding: 6px 12px 6px 0; border: none; border-bottom: 1px solid var(--skin-line); }
		${HEAD_CELLS} { font-size: ${px(size * 14 / 17)}; font-weight: 600; color: var(--skin-soft); }`;
	}
}

/** The look of the code boxes; boxes are those of every page. */
function codeCss(look: NonNullable<IOwnSkin['code']>): string {
	switch (look) {
		case 'box': return '';
		case 'rules': return `.code-head { background: none; border: none; border-top: 1px solid var(--skin-rule); border-radius: 0; }
		.code-preview { background: none; border: none; border-bottom: 1px solid var(--skin-rule); border-radius: 0; }
		.code-preview-wrapper.minimised .code-head { border-bottom: 1px solid var(--skin-rule); border-radius: 0; }`;
		case 'ground': return `.code-head, .code-preview, .code-preview-wrapper.minimised .code-head { background: var(--skin-pale); border: none; }`;
	}
}

/** The width of the page; the text of a wide one takes all of it. */
function widthCss(width: IOwnSkin['width']): string {
	switch (width) {
		case undefined: return '';
		case 'narrow': return '.container { max-width: 680px; }';
		case 'medium': return '.container { max-width: 820px; }';
		case 'wide': return `.container { max-width: 1160px; }
		${WIDE_TEXT} { max-width: none; }`;
		// Beside the bar on the right edge of the panel
		case 'full': return `.container, ${WIDE_TEXT} { max-width: none; }
		.container { padding-left: 56px; padding-right: 56px; }`;
	}
}

/** Backgrounds nearer to the middle than those of most dark and light themes: a colour that is read on them is read on those. */
const DARK_GROUND = Color.fromHex('#2d2d2d');
const LIGHT_GROUND = Color.fromHex('#f3f3f3');
/** The contrast a text needs with its background. */
const READABLE = 4.5;

/** The accent colour, lighter in a dark theme and darker in a light one where it could not be read: links, open groups, and the numbers of the steps of a skin whose numbers are in colour. */
function accentCss(accent: string | undefined, skin: PanelSkin | undefined): string {
	if (!accent) {
		return '';
	}
	const on = (ground: Color) => Color.Format.CSS.formatHex(ground.ensureConstrast(Color.fromHex(accent), READABLE));
	const themes = ['body.vscode-dark', 'body.vscode-light'];
	return `body.vscode-dark { --skin-accent: ${on(DARK_GROUND)}; }
		body.vscode-light { --skin-accent: ${on(LIGHT_GROUND)}; }
		${LINKS}, ${OPEN_GROUP} { color: var(--skin-accent); }${skin === 'classic' || skin === 'discreet' ? '' : `
		${themes.map(theme => `${theme} .step-number`).join(', ')} { background: var(--skin-accent); }
		${themes.map(theme => `${theme} .step-number.step-optional`).join(', ')} { color: var(--skin-accent); background: transparent; box-shadow: inset 0 0 0 1.5px var(--skin-accent); }`}`;
}

/** The code, the results and the inputs of a page whose text is `times` the size it has in the skin of Pollis: larger with it, never smaller. */
function grownCodeCss(times: number, skin: PanelSkin | undefined): string {
	const grown = (pixels: number) => `${Math.round(pixels * Math.max(1, times) * 10) / 10}px`;
	return times <= 1 || skin === 'lectureHall' ? '' : `.code-preview, .code-edit, .live-body pre, .live-table-scroll table, .live-markdown, .fold-out pre { font-size: ${grown(12)}; }
		.code-head-title, .settings-head-title, .settings-summary, .live-head, .live-table-count, .form-label { font-size: ${grown(12)}; }
		.form-input, .matrix-cell { font-size: ${grown(13)}; }
		select.form-input, textarea.form-input { height: ${grown(37)}; }
		.matrix-cell { height: ${grown(26)}; }${skin === 'classic' ? '' : `
		.step-number { width: ${grown(22)}; height: ${grown(22)}; font-size: ${grown(12)}; }
		.substep-pane .step-number { width: auto; min-width: ${grown(30)}; border-radius: ${grown(11)}; }`}`;
}

/** The CSS of the skin of a panel's layout, of Pollis or of the user's, for the end of the page's styles; none for a panel without one. */
export function panelSkinCss(layout: Pick<IPanelLayout, 'skin' | 'ownSkin'> | undefined): string {
	const { skin, ownSkin }: Pick<IPanelLayout, 'skin' | 'ownSkin'> = layout ?? {};
	if (!skin && !ownSkin) {
		return '';
	}
	const look = POLLIS_SKIN_LOOKS[skin ?? 'pollis'];
	const times = (ownSkin?.textSize ?? look.textSize) / look.textSize;
	const px: Size = pixels => `${Math.round(pixels * times * 10) / 10}px`;
	const sizes = () => {
		switch (skin) {
			case 'classic': return classicCss(px);
			case 'discreet': return discreetCss(px);
			case 'lectureHall': return lectureHallCss(px);
			case undefined: return ownSkin?.textSize ? pollisSizesCss(px) : '';
		}
	};
	const titles = ownSkin?.titleFont ?? look.titleFont;
	const text = ownSkin?.textFont ?? look.textFont;
	return [
		SKIN_COLOURS,
		sizes(),
		fontsCss(titles, text),
		// The titles of Pollis are of a weight that a serif font does not have
		!skin && (titles === 'newComputerModern' || titles === 'libertinus') ? `${HEADINGS} { font-weight: 600; }` : '',
		tablesCss(ownSkin?.tables ?? look.tables, look.textSize, px),
		codeCss(ownSkin?.code ?? look.code),
		widthCss(ownSkin?.width),
		accentCss(ownSkin?.accent, skin),
		ownSkin?.textSize ? grownCodeCss(times, skin) : '',
	].filter(Boolean).join('\n\t\t');
}
