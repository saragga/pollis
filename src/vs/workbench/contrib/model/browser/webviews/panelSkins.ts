/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The skins of the pages of Wild and Time Arrow panels, that is, how they look, as a template says how they are made up
// (ownTemplates.ts): the fonts, sizes and colours of the title, headings, text, tables, theorems and code boxes. A panel
// names its skin in its [layout]; without one it has the look of every page of Pollis. A skin is CSS after that of the
// page, which it changes in nothing else: the buttons, inputs and icons keep the font of the interface, the code its
// font and the colours of the theme, and a page in a skin is light or dark as the theme is. In a theme of high contrast
// a skin changes no colours. The fonts are files of Pollis, in media/fonts, each with its licence, which the page may
// load once PANEL_FONTS is among the folders it reads (scaffold.command.ts).

import { FileAccess, type AppResourcePath } from '../../../../../base/common/network.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import type { PanelSkin } from '../common/model.types.js';

/** The folder of the fonts of the skins. */
export const PANEL_FONTS: AppResourcePath = 'vs/workbench/contrib/model/browser/media/fonts';

/** A font of a skin: a file of PANEL_FONTS, as the weight and style of `family`. */
function fontFace(family: string, file: string, weight: string, style = 'normal'): string {
	const address = asWebviewUri(FileAccess.asFileUri(`${PANEL_FONTS}/${file}.woff2`)).toString(true);
	return `@font-face { font-family: '${family}'; src: url("${address}") format('woff2'); font-weight: ${weight}; font-style: ${style}; font-display: swap; }`;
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

/** Classic: a textbook. New Computer Modern, whose letters are those of the formulas, tables and code between rules, step numbers as those of chapters. */
function classicCss(): string {
	return `${fontFace('Pollis Classic', 'NewCM10-Book', '400')}
		${fontFace('Pollis Classic', 'NewCM10-BookItalic', '400', 'italic')}
		${fontFace('Pollis Classic', 'NewCM10-Bold', '600 700')}
		body { --skin-accent: var(--vscode-textLink-foreground); --skin-ink: var(--vscode-foreground); --skin-rule: color-mix(in srgb, var(--vscode-foreground) 75%, transparent); }
		body.vscode-dark { --skin-accent: #9db7e8; }
		body.vscode-light { --skin-accent: #1f3f7a; --skin-ink: color-mix(in srgb, var(--vscode-foreground) 35%, #000000); }
		.container { max-width: 780px; }
		h1, ${HEADINGS}, .wild-group-toggle, ${TEXT}, ${TABLE} { font-family: 'Pollis Classic', serif; color: var(--skin-ink); }
		${TEXT}, ${TABLE}, .wild-group-toggle { font-size: 16.5px; line-height: 1.5; }
		h1 { font-size: 32px; font-weight: 700; }
		.section-toggle { font-size: 21px; font-weight: 700; }
		.substep-pane > .step-head .section-toggle { font-size: 18px; }
		${OTHER_PANES} { font-size: 17px; }
		.step-part { font-size: 17px; font-weight: 700; letter-spacing: 0; text-transform: none; }
		.step-pane h4, .wild-text h4 { font-size: 17.5px; font-weight: 700; }
		.wild-text h5, .wild-text h6 { font-size: 16.5px; font-weight: 700; }
		.wild-text h6 { font-weight: 400; font-style: italic; }
		${NUMBER}, .substep-pane .step-number { width: auto; min-width: 0; height: auto; margin-right: 8px; padding: 0; border-radius: 0; font: inherit; color: inherit; background: none; }
		${OPTIONAL_NUMBER} { font-style: italic; color: inherit; box-shadow: none; }
		${LINKS} { color: var(--skin-accent); }
		.wild-text pre, .wild-text code { font-size: 0.82em; }
		.wild-text pre code { font-size: inherit; }
		${TABLE} { margin: 12px auto 16px auto; border-top: 1.5px solid var(--skin-rule); border-bottom: 1.5px solid var(--skin-rule); }
		${CELLS} { padding: 3px 14px; border: none; color: inherit; }
		${HEAD_CELLS} { padding: 5px 14px; font-weight: 700; border-bottom: 1px solid var(--skin-rule); }
		.wild-theorem-title { font-weight: 700; }
		.code-head { background: none; border: none; border-top: 1px solid var(--skin-rule); border-radius: 0; }
		.code-preview { background: none; border: none; border-bottom: 1px solid var(--skin-rule); border-radius: 0; }
		.code-preview-wrapper.minimised .code-head { border-bottom: 1px solid var(--skin-rule); border-radius: 0; }`;
}

/** Discreet: Libertinus Serif under light titles in Source Sans, soft greys, code on a pale ground and theorems beside a thin line. */
function discreetCss(): string {
	return `${fontFace('Pollis Discreet', 'LibertinusSerif-Regular', '400')}
		${fontFace('Pollis Discreet', 'LibertinusSerif-Italic', '400', 'italic')}
		${fontFace('Pollis Discreet', 'LibertinusSerif-Semibold', '600 700')}
		${fontFace('Pollis Discreet Sans', 'SourceSans3VF-Upright', '200 900')}
		body { --skin-accent: var(--vscode-textLink-foreground); --skin-soft: var(--vscode-foreground); --skin-pale: color-mix(in srgb, var(--vscode-foreground) 6%, transparent); --skin-rule: color-mix(in srgb, var(--vscode-foreground) 22%, transparent); }
		body.vscode-dark { --skin-accent: #93b0cb; }
		body.vscode-light { --skin-accent: #4f6e8c; }
		body.vscode-dark, body.vscode-light { --skin-soft: color-mix(in srgb, var(--vscode-foreground) 70%, var(--vscode-editor-background)); }
		.container { max-width: 800px; }
		${TEXT}, ${TABLE} { font-family: 'Pollis Discreet', serif; font-size: 17px; line-height: 1.55; color: var(--vscode-foreground); }
		h1, ${HEADINGS}, .wild-group-toggle { font-family: 'Pollis Discreet Sans', sans-serif; }
		h1 { font-size: 38px; font-weight: 300; letter-spacing: -0.005em; }
		.section { margin-bottom: 28px; }
		.section-toggle { font-size: 19px; font-weight: 600; }
		.substep-pane > .step-head .section-toggle { font-size: 17px; }
		${OTHER_PANES}, .wild-group-toggle { font-size: 16px; }
		.step-part { font-size: 13px; color: var(--skin-soft); border-bottom-color: var(--skin-rule); }
		.step-pane h4, .wild-text h4, .wild-text h5, .wild-text h6 { font-size: 16px; font-weight: 600; }
		.wild-text h6 { color: var(--skin-soft); }
		${NUMBER} { color: var(--skin-soft); background: none; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--skin-soft) 60%, transparent); }
		${OPTIONAL_NUMBER} { color: var(--skin-soft); border: 1px dashed color-mix(in srgb, var(--skin-soft) 60%, transparent); box-shadow: none; }
		${LINKS}, ${OPEN_GROUP} { color: var(--skin-accent); }
		.wild-text pre, .wild-text code { font-size: 0.8em; }
		.wild-text pre code { font-size: inherit; }
		${TABLE} { width: 100%; margin: 12px 0 18px 0; }
		${CELLS} { padding: 6px 12px 6px 0; border: none; border-bottom: 1px solid var(--skin-rule); }
		${HEAD_CELLS} { font-family: 'Pollis Discreet Sans', sans-serif; font-size: 14px; font-weight: 600; color: var(--skin-soft); }
		.wild-theorem { padding: 2px 0 2px 16px; border-left: 2px solid var(--skin-accent); }
		.wild-theorem > :last-child { margin-bottom: 0; }
		.wild-theorem-title { font-family: 'Pollis Discreet Sans', sans-serif; font-size: 0.95em; }
		.code-head, .code-preview, .code-preview-wrapper.minimised .code-head { background: var(--skin-pale); border: none; }`;
}

/** Lecture Hall: for projecting. The font of the interface and the code in large sizes, the strongest contrast, thicker borders, the width of the screen. */
function lectureHallCss(): string {
	return `body { --skin-accent: var(--vscode-textLink-foreground); }
		body.vscode-dark { --vscode-foreground: #ffffff; --vscode-descriptionForeground: #d0d0d0; --vscode-widget-border: #6a6a6a; --skin-accent: #6cb8ff; }
		body.vscode-light { --vscode-foreground: #000000; --vscode-descriptionForeground: #333333; --vscode-widget-border: #8a8a8a; --skin-accent: #0050a0; }
		.container { max-width: 1160px; }
		.wild-text, .hint, .live-markdown, details.fold-out, .wild-text details, .live-markdown details { max-width: none; }
		${TEXT}, ${TABLE}, .wild-group-toggle { font-size: 21px; line-height: 1.5; color: var(--vscode-foreground); }
		h1 { font-size: 46px; font-weight: 600; }
		.section-toggle { font-size: 28px; font-weight: 600; }
		.substep-pane > .step-head .section-toggle { font-size: 24px; }
		${OTHER_PANES} { font-size: 21px; }
		.section-toggle .illus-chevron svg { width: 20px; height: 20px; }
		.step-part { font-size: 19px; }
		.step-pane h4, .wild-text h4 { font-size: 23px; }
		.wild-text h5, .wild-text h6 { font-size: 21px; }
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
		.live-body pre, .live-table-scroll table, .live-markdown { font-size: 18px; }
		.code-preview, .code-edit { font-size: 20px; line-height: 1.5; }
		.code-btn-bar .code-action-btn { font-size: 15px; }`;
}

/** The CSS of the skin `skin`, for the end of the page's styles; none for a panel without one. */
export function panelSkinCss(skin: PanelSkin | undefined): string {
	switch (skin) {
		case 'classic': return classicCss();
		case 'discreet': return discreetCss();
		case 'lectureHall': return lectureHallCss();
		case undefined: return '';
	}
}
