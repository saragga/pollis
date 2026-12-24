/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelInput, IModelInputButton, IModelStepView } from '../common/model.types.js';
import { sortHeadingsCss, sortHeadingsScript, sortHint, stickyHeadCss } from './webviewPager.js';

/**
 * The file inputs and the views of the steps of a Time Arrow panel. A file input has OK and Choose... beside it, and
 * an image file input shows the image it takes, small and framed, under it. A view draws a file the step's code writes
 * on the page image the file names, as soon as the Julia REPL writes it: the lines of an ALTO or PAGE file, or the text
 * read on each line beside the image, or the layers and character set of a recognition model. The image of a file input and
 * every view are shown in a window, which fills the panel or hides. The scaffold's handler
 * (handlers/scaffoldViews.ts) reads and watches the files.
 */

/** Escape HTML special characters. */
function htmlEsc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** A button that runs a command of Pollis, of a file input or a step: in blue when `current`. */
export function commandButtonHtml(button: IModelInputButton, current: boolean): string {
	return `<button class="action${current ? ' current' : ''} command-btn" data-command="${htmlEsc(button.command)}" data-args="${htmlEsc(button.args ?? '')}"${button.tooltip ? ` title="${htmlEsc(button.tooltip)}"` : ''}>${htmlEsc(button.label)}</button>`;
}

/**
 * The field of a file input, with OK and Choose... beside it, one blue at a time, and its status under it. Its preview
 * follows, unless `previewBeside`: a step's inputs then take the left half of their card and the preview the right.
 * With `okRuns`, the file taken by OK, Enter or Choose... is also given to the code of its step, which runs.
 */
export function fileInputHtml(input: IModelInput, previewBeside = false): string {
	const ok = htmlEsc(localize('scaffoldViews.ok', "OK"));
	const okTip = htmlEsc(input.okRuns
		? localize('scaffoldViews.okRunsTip', "Use the file written (a full path, or only a name for the default folder) and run this step")
		: localize('scaffoldViews.okTip', "Use the file written: a full path, or only a name for the default folder"));
	const runs = input.okRuns ? ' data-ok-runs="true"' : '';
	const choose = htmlEsc(input.chooseLabel || localize('scaffoldViews.choose', "Choose..."));
	const chooseFolder = input.folders
		? `<button class="action choose-file-btn" data-input="${input.id}" data-folder="true"${runs}>${htmlEsc(input.chooseFolderLabel || localize('scaffoldViews.chooseFolder', "Choose a Folder..."))}</button>`
		: '';
	const buttons = (input.buttons ?? []).map(button => commandButtonHtml(button, false)).join('');
	return `<div class="input-with-action file-input">
					<input type="text" id="in-${input.id}" class="form-input" spellcheck="false" placeholder="${htmlEsc(input.placeholder ?? input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}" data-file-input="${input.id}"${runs}>
					<span class="bar"><button class="action current file-ok-btn" data-input="${input.id}" title="${okTip}"${runs}>${ok}</button><button class="action choose-file-btn" data-input="${input.id}"${runs}>${choose}</button>${chooseFolder}${buttons}</span>
				</div>
				<div class="small file-status" data-file-status="${input.id}"></div>${input.preview && !previewBeside ? `
				${filePreviewHtml(input)}` : ''}`;
}

/**
 * A text area beside a choice of a radio input: one line, which grows with its text, its default greyed in it, with OK
 * beside it, which says under it how many characters it holds.
 */
export function typedInputHtml(input: IModelInput): string {
	const ok = htmlEsc(localize('scaffoldViews.ok', "OK"));
	const okTip = htmlEsc(localize('scaffoldViews.typedOkTip', "Use the characters typed, or the default if none are, and count them"));
	return `<div class="input-with-action file-input">
					<textarea id="in-${input.id}" class="form-input grows" rows="1" spellcheck="false" placeholder="${htmlEsc(input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}" data-typed-input="${input.id}"></textarea>
					<span class="bar"><button class="action typed-ok-btn" data-input="${input.id}" title="${okTip}">${ok}</button></span>
				</div>
				<div class="small file-status" data-file-status="${input.id}"></div>`;
}

/**
 * A text area with OK beside it that runs the code of its step (`okRuns`): one line, which grows with its text, the
 * input's `placeholder`, or else its default, greyed in it.
 */
export function runInputHtml(input: IModelInput): string {
	const ok = htmlEsc(localize('scaffoldViews.ok', "OK"));
	const okTip = htmlEsc(localize('scaffoldViews.runOkTip', "Run this step with what is written, or with the default if nothing is"));
	return `<div class="input-with-action file-input">
					<textarea id="in-${input.id}" class="form-input grows" rows="1" spellcheck="false" placeholder="${htmlEsc(input.placeholder ?? input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}" data-run-input="${input.id}"></textarea>
					<span class="bar"><button class="action run-ok-btn" data-input="${input.id}" title="${okTip}">${ok}</button></span>
				</div>`;
}

/** The preview of an image file input, in a window titled with the input's label, hidden until it has an image; a magnifying glass in its bar. */
export function filePreviewHtml(input: IModelInput): string {
	return `<div class="file-preview" data-file-preview="${input.id}" hidden>${detailWindowHtml(input.label, imageFrameHtml('preview-img'), [], true, true)}</div>`;
}

/** An image in the frame the magnifying glass reads, with the lines drawn over it in an `svg` when `withLines`. */
function imageFrameHtml(imageClass: string, withLines = false): string {
	return `<div class="view-image-wrap"><div class="view-image"><div class="view-frame"><img class="${imageClass}" alt="">${withLines ? '<svg preserveAspectRatio="none"></svg>' : ''}<div class="view-lens" hidden><div class="view-lens-inner"></div></div></div></div></div>`;
}

/** The button of the magnifying glass, in a window's bar beside Maximise Viewer, as the terminal's buttons are, with its tooltip (`data-tip`). */
function lensButtonHtml(extraClass = ''): string {
	const title = htmlEsc(localize('scaffoldViews.lensOn', "Magnify Under the Pointer"));
	return `<button class="detail-icon view-lens-btn${extraClass ? ' ' + extraClass : ''}" aria-pressed="false" data-tip="${title}" aria-label="${title}"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 10l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>`;
}

// The codicon close, as the terminal's Hide Panel shows it
const CLOSE_SVG = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 8.707l3.646 3.647.708-.707L8.707 8l3.647-3.646-.707-.708L8 7.293 4.354 3.646l-.707.708L7.293 8l-3.646 3.646.707.708L8 8.707z"/></svg>';
// The codicons chrome-minimize and chrome-restore: Minimise Viewer, which keeps only the window's bar, and Restore Viewer
const MINIMISE_SVG = '<svg class="icon-minimise" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3 7.5C3 7.22386 3.22386 7 3.5 7H12.5C12.7761 7 13 7.22386 13 7.5C13 7.77614 12.7761 8 12.5 8H3.5C3.22386 8 3 7.77614 3 7.5Z"/></svg>';
const UNMINIMISE_SVG = '<svg class="icon-unminimise" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5.08496 4C5.29088 3.4174 5.8465 3 6.49961 3H9.99961C11.6565 3 12.9996 4.34315 12.9996 6V9.5C12.9996 10.1531 12.5822 10.7087 11.9996 10.9146V6C11.9996 4.89543 11.1042 4 9.99961 4H5.08496ZM4.5 5H9.5C10.3284 5 11 5.67157 11 6.5V11.5C11 12.3284 10.3284 13 9.5 13H4.5C3.67157 13 3 12.3284 3 11.5V6.5C3 5.67157 3.67157 5 4.5 5ZM4.5 6C4.22386 6 4 6.22386 4 6.5V11.5C4 11.7761 4.22386 12 4.5 12H9.5C9.77614 12 10 11.7761 10 11.5V6.5C10 6.22386 9.77614 6 9.5 6H4.5Z"/></svg>';
// The codicons screen-normal and screen-full of a code box's Minimise Code and Restore Code: Minimise Table and Restore Table
const TABLE_MINIMISE_SVG = '<svg class="icon-minimise" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M11 4C11 4.55228 11.4477 5 12 5H13.5C13.7761 5 14 5.22386 14 5.5C14 5.77614 13.7761 6 13.5 6H12C10.8954 6 10 5.10457 10 4V2.5C10 2.22386 10.2239 2 10.5 2C10.7761 2 11 2.22386 11 2.5V4ZM11 12C11 11.4477 11.4477 11 12 11H13.5C13.7761 11 14 10.7761 14 10.5C14 10.2239 13.7761 10 13.5 10H12C10.8954 10 10 10.8954 10 12V13.5C10 13.7761 10.2239 14 10.5 14C10.7761 14 11 13.7761 11 13.5V12ZM4 11C4.55228 11 5 11.4477 5 12V13.5C5 13.7761 5.22386 14 5.5 14C5.77614 14 6 13.7761 6 13.5V12C6 10.8954 5.10457 10 4 10H2.5C2.22386 10 2 10.2239 2 10.5C2 10.7761 2.22386 11 2.5 11H4ZM5 4C5 4.55228 4.55228 5 4 5H2.5C2.22386 5 2 5.22386 2 5.5C2 5.77614 2.22386 6 2.5 6H4C5.10457 6 6 5.10457 6 4V2.5C6 2.22386 5.77614 2 5.5 2C5.22386 2 5 2.22386 5 2.5V4Z"/></svg>';
const TABLE_RESTORE_SVG = '<svg class="icon-unminimise" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3.75 3C3.33579 3 3 3.33579 3 3.75V5.5C3 5.77614 2.77614 6 2.5 6C2.22386 6 2 5.77614 2 5.5V3.75C2 2.7835 2.7835 2 3.75 2H5.5C5.77614 2 6 2.22386 6 2.5C6 2.77614 5.77614 3 5.5 3H3.75ZM10 2.5C10 2.22386 10.2239 2 10.5 2H12.25C13.2165 2 14 2.7835 14 3.75V5.5C14 5.77614 13.7761 6 13.5 6C13.2239 6 13 5.77614 13 5.5V3.75C13 3.33579 12.6642 3 12.25 3H10.5C10.2239 3 10 2.77614 10 2.5ZM2.5 10C2.77614 10 3 10.2239 3 10.5V12.25C3 12.6642 3.33579 13 3.75 13H5.5C5.77614 13 6 13.2239 6 13.5C6 13.7761 5.77614 14 5.5 14H3.75C2.7835 14 2 13.2165 2 12.25V10.5C2 10.2239 2.22386 10 2.5 10ZM13.5 10C13.7761 10 14 10.2239 14 10.5V12.25C14 13.2165 13.2165 14 12.25 14H10.5C10.2239 14 10 13.7761 10 13.5C10 13.2239 10.2239 13 10.5 13H12.25C12.6642 13 13 12.6642 13 12.25V10.5C13 10.2239 13.2239 10 13.5 10Z"/></svg>';
// The codicons of the panel's own button, screen-full and screen-normal, as the terminal's Maximise Panel shows them
const MAXIMISE_SVG = '<svg class="icon-maximise" viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.75 3C3.33579 3 3 3.33579 3 3.75V5.5C3 5.77614 2.77614 6 2.5 6C2.22386 6 2 5.77614 2 5.5V3.75C2 2.7835 2.7835 2 3.75 2H5.5C5.77614 2 6 2.22386 6 2.5C6 2.77614 5.77614 3 5.5 3H3.75ZM10 2.5C10 2.22386 10.2239 2 10.5 2H12.25C13.2165 2 14 2.7835 14 3.75V5.5C14 5.77614 13.7761 6 13.5 6C13.2239 6 13 5.77614 13 5.5V3.75C13 3.33579 12.6642 3 12.25 3H10.5C10.2239 3 10 2.77614 10 2.5ZM2.5 10C2.77614 10 3 10.2239 3 10.5V12.25C3 12.6642 3.33579 13 3.75 13H5.5C5.77614 13 6 13.2239 6 13.5C6 13.7761 5.77614 14 5.5 14H3.75C2.7835 14 2 13.2165 2 12.25V10.5C2 10.2239 2.22386 10 2.5 10ZM13.5 10C13.7761 10 14 10.2239 14 10.5V12.25C14 13.2165 13.2165 14 12.25 14H10.5C10.2239 14 10 13.7761 10 13.5C10 13.2239 10.2239 13 10.5 13H12.25C12.6642 13 13 12.6642 13 12.25V10.5C13 10.2239 13.2239 10 13.5 10Z"/></svg>';
const RESTORE_SVG = '<svg class="icon-restore" viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M11 4C11 4.55228 11.4477 5 12 5H13.5C13.7761 5 14 5.22386 14 5.5C14 5.77614 13.7761 6 13.5 6H12C10.8954 6 10 5.10457 10 4V2.5C10 2.22386 10.2239 2 10.5 2C10.7761 2 11 2.22386 11 2.5V4ZM11 12C11 11.4477 11.4477 11 12 11H13.5C13.7761 11 14 10.7761 14 10.5C14 10.2239 13.7761 10 13.5 10H12C10.8954 10 10 10.8954 10 12V13.5C10 13.7761 10.2239 14 10.5 14C10.7761 14 11 13.7761 11 13.5V12ZM4 11C4.55228 11 5 11.4477 5 12V13.5C5 13.7761 5.22386 14 5.5 14C5.77614 14 6 13.7761 6 13.5V12C6 10.8954 5.10457 10 4 10H2.5C2.22386 10 2 10.2239 2 10.5C2 10.7761 2.22386 11 2.5 11H4ZM5 4C5 4.55228 4.55228 5 4 5H2.5C2.22386 5 2 5.22386 2 5.5C2 5.77614 2.22386 6 2.5 6H4C5.10457 6 6 5.10457 6 4V2.5C6 2.22386 5.77614 2 5.5 2C5.22386 2 5 2.22386 5 2.5V4Z"/></svg>';

/**
 * The page switcher of a window that shows the pages of a folder, hidden while there is one page: the previous page,
 * the number of the page shown, chosen from the list of pages, whose tooltip names its file, and the next page; in the
 * middle of the window's bar.
 */
function pagerHtml(): string {
	const previous = htmlEsc(localize('scaffoldViews.previousPage', "Previous Page"));
	const next = htmlEsc(localize('scaffoldViews.nextPage', "Next Page"));
	const list = htmlEsc(localize('scaffoldViews.pageList', "Page Shown"));
	const arrow = (path: string) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
	return `<span class="view-pager" hidden>
							<button class="detail-icon pager-previous" data-tip="${previous}" aria-label="${previous}">${arrow('M10.07 3.92l-4.01 4.05 4.01 4.06-.92.92-4.46-4.5v-.97l4.46-4.47.92.91z')}</button>
							<select class="pager-list" data-tip="${list}" aria-label="${list}"></select>
							<button class="detail-icon pager-next" data-tip="${next}" aria-label="${next}">${arrow('M5.93 12.08l4.01-4.05-4.01-4.06.92-.92 4.46 4.5v.97l-4.46 4.47-.92-.91z')}</button>
						</span>`;
}

/**
 * A window around `bodyHtml`: a bar with its title, its `tabs` (each shows the pane of the body whose data-pane is its
 * id), with `pager` a page switcher for the pages of a folder in its middle, with `lens` the button of the magnifying
 * glass, a button that makes it fill the page and gives it back its place and size, as the terminal's Maximise Panel
 * and Restore Size do, and one that hides it, as Hide Panel does, until OK takes a file again or its step runs. Each
 * button has its tooltip (`data-tip`). A window of a table, a list, a diagram or a model's layers (`compact`) has two
 * buttons alone: the magnifying glass, over what it shows, and Minimise Table, List, Diagram or Layers, with the icons
 * of a code box's Minimise Code and Restore Code.
 */
function detailWindowHtml(title: string, bodyHtml: string, tabs: readonly { readonly id: string; readonly label: string }[] = [], lens: boolean | 'content' = false, pager = false, minimise = false, compact: '' | 'table' | 'list' | 'diagram' | 'layers' | 'box' = ''): string {
	const maximise = htmlEsc(localize('scaffoldViews.maximiseViewer', "Maximise Viewer"));
	const minimiseLabel = htmlEsc(localize('scaffoldViews.minimiseViewer', "Minimise Viewer"));
	const minimiseHtml = minimise ? `<button class="detail-icon detail-min" aria-pressed="false" data-tip="${minimiseLabel}" aria-label="${minimiseLabel}">${MINIMISE_SVG}${UNMINIMISE_SVG}</button>` : '';
	const hide = htmlEsc(localize('scaffoldViews.hideViewer', "Hide Viewer"));
	const tabsHtml = tabs.length
		? `<span class="detail-tabs" role="tablist">${tabs.map((tab, index) => `<button class="detail-tab" role="tab" data-tab="${htmlEsc(tab.id)}" aria-selected="${index === 0}">${htmlEsc(tab.label)}</button>`).join('')}</span>`
		: '';
	if (compact) {
		const labels = {
			table: [localize('scaffoldViews.minimiseTable', "Minimise Table"), localize('scaffoldViews.restoreTable', "Restore Table")],
			list: [localize('scaffoldViews.minimiseList', "Minimise List"), localize('scaffoldViews.restoreList', "Restore List")],
			diagram: [localize('scaffoldViews.minimiseDiagram', "Minimise Diagram"), localize('scaffoldViews.restoreDiagram', "Restore Diagram")],
			layers: [localize('scaffoldViews.minimiseLayers', "Minimise Layers"), localize('scaffoldViews.restoreLayers', "Restore Layers")],
			box: [localize('scaffoldViews.minimiseBox', "Minimise"), localize('scaffoldViews.restoreBox', "Restore")],
		}[compact];
		const minimiseCompact = htmlEsc(labels[0]);
		const restoreCompact = htmlEsc(labels[1]);
		// A box of text has Minimise alone, unless asked for the magnifying glass too
		const withLens = compact !== 'box' || lens;
		return `<div class="detail-window${withLens ? ' lens-window' : ''}">
					<div class="detail-bar">
						<span class="detail-start"><span class="detail-title">${htmlEsc(title)}</span>${tabsHtml}</span>
						<span class="detail-actions">${withLens ? lensButtonHtml('content-lens-btn') : ''}<button class="detail-icon detail-min" aria-pressed="false" data-tip="${minimiseCompact}" data-tip-minimise="${minimiseCompact}" data-tip-restore="${restoreCompact}" aria-label="${minimiseCompact}">${TABLE_MINIMISE_SVG}${TABLE_RESTORE_SVG}</button></span>
					</div>
					<div class="detail-body">${bodyHtml}${withLens ? '<div class="content-lens" hidden><div class="content-lens-inner"></div></div>' : ''}</div>
				</div>`;
	}
	// The magnifying glass of a box of text ('content'), as that of a table, or of an image
	const content = lens === 'content';
	return `<div class="detail-window${content ? ' lens-window' : ''}">
					<div class="detail-bar${pager ? ' with-pager' : ''}">
						<span class="detail-start"><span class="detail-title">${htmlEsc(title)}</span>${tabsHtml}</span>${pager ? pagerHtml() : ''}
						<span class="detail-actions">${content ? lensButtonHtml('content-lens-btn') : lens ? lensButtonHtml() : ''}${minimiseHtml}<button class="detail-icon detail-max" aria-pressed="false" data-tip="${maximise}" aria-label="${maximise}">${MAXIMISE_SVG}${RESTORE_SVG}</button><button class="detail-icon detail-hide" data-tip="${hide}" aria-label="${hide}">${CLOSE_SVG}</button></span>
					</div>
					<div class="detail-body">${bodyHtml}${content ? '<div class="content-lens" hidden><div class="content-lens-inner"></div></div>' : ''}</div>
				</div>`;
}

const DIAGRAM_LEGEND = localize('scaffoldViews.diagramLegend', "Each layer is drawn with the base-2 logarithm of its number of units n rounded up, ⌈log₂ n⌉ circles: 4 outputs, log₂ 4 = 2 circles; 128 units, log₂ 128 = 7 circles; an input 1,800 pixels high, ⌈log₂ 1800⌉ = 11 circles; a pooling or a normalisation has the circles of the layer before it. The arrow around a BiLSTM layer marks that it feeds back into itself, from one column of the line to the next. The shades of the links are for illustrative purposes only.");

/**
 * What a model gives, for the window beside its layers or its input: for a recognition model its character set in a table that
 * sorts and filters, for a segmentation model the kinds of object it finds, which the script shows once it knows the
 * model's kind.
 */
function modelOutputHtml(): string {
	const filter = htmlEsc(localize('scaffoldViews.alphabetFilter', "Search: a character, its Unicode code (U+0061), a category or a kind"));
	const sort = htmlEsc(sortHint());
	const heading = (key: string, label: string) => `<th class="sortable" data-sort="${key}" data-label="${htmlEsc(label)}" title="${sort}">${htmlEsc(label)}</th>`;
	const plain = (label: string) => `<th>${htmlEsc(label)}</th>`;
	return `<div class="model-alphabet">
						<input type="search" class="model-filter" placeholder="${filter}" aria-label="${filter}">
						<div class="model-table-box"><table class="model-table stickyHead"><thead><tr>${heading('label', localize('scaffoldViews.label', "Label"))}${heading('text', localize('scaffoldViews.character', "Character"))}${heading('codepoints', localize('scaffoldViews.codePoints', "Code Points"))}${heading('category', localize('scaffoldViews.category', "Category"))}${heading('kind', localize('scaffoldViews.kind', "Kind"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-count"></div>
					</div>
					<div class="model-classes" hidden>
						<div class="model-table-box"><table class="model-table classes-table stickyHead"><thead><tr>${plain(localize('scaffoldViews.channel', "Channel"))}${plain(localize('scaffoldViews.objectGroup', "Kind of Object"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-classes-note"></div>
					</div>`;
}

/**
 * What a model takes and gives, in two windows side by side: its input, the page or the line image and how it is
 * scaled, and its output, the Model Character Set of a recognition model or the kinds of object a segmentation model finds.
 */
function rulesViewHtml(): string {
	return `<div class="model-windows rules-windows">
				<div class="model-main">${detailWindowHtml(localize('scaffoldViews.rulesInput', "Input"), '<div class="rules-input"></div>', [], false, false, true, 'box')}</div>
				<div class="model-side">${detailWindowHtml(localize('scaffoldViews.modelAlphabet', "Model Character Set"), modelOutputHtml(), [], false, false, true, 'table')}</div>
			</div>`;
}

/**
 * The text recognition systems compared, in two windows: their character and word error rates, over the pages each shares with the
 * benchmark and over the sample of the benchmark's lines, and the lines of the sample, each with what every system read.
 */
function systemsViewHtml(): string {
	return `<div class="systems-windows">
				${detailWindowHtml(localize('scaffoldViews.systemsRates', "Error Rates by System"), '<div class="systems-rates"></div>', [], true, false, true, 'table')}
				<div class="systems-lines-window">${detailWindowHtml(localize('scaffoldViews.systemsLines', "Line by Line"), `<div class="model-table-box"><table class="model-table systems-lines"><tbody></tbody></table></div><div class="small systems-note">${htmlEsc(localize('scaffoldViews.systemsSame', "A reading in grey is the same as the benchmark."))}</div>`, [], true, false, true, 'table')}</div>
			</div>`;
}

/**
 * The epochs of a training, in a table of their loss, error rates on the validation lines, learning rate and time, the
 * best highlighted; of a layout model, its validation metrics in place of the error rates, set when it is drawn.
 */
function trainingViewHtml(title: string): string {
	const plain = (label: string) => `<th>${htmlEsc(label)}</th>`;
	const head = [localize('scaffoldViews.trainingEpoch', "Epoch"), localize('scaffoldViews.trainingLoss', "Mean Loss"), 'CER', 'WER',
		localize('scaffoldViews.trainingRate', "Learning Rate"), localize('scaffoldViews.trainingSeconds', "Seconds")].map(plain).join('');
	return `<div class="training-window">${detailWindowHtml(title, `<div class="model-table-box"><table class="model-table training-table stickyHead"><thead><tr>${head}</tr></thead><tbody></tbody></table></div><div class="small training-note"></div>`, [], true, false, true, 'table')}</div>`;
}

/**
 * The ONNX graphs of a model's networks: each network, then a table of the operators, each with its role, its nodes in
 * each network (columns made when the graphs are read) and what Seshat.jl computes for it, and the verdict under it.
 */
function graphViewHtml(title: string): string {
	return `<div class="graph-window">${detailWindowHtml(title, `<ul class="small graph-networks"></ul><div class="model-table-box"><table class="model-table graph-table stickyHead"><thead><tr></tr></thead><tbody></tbody></table></div><div class="small graph-verdict"></div>`, [], true, false, true, 'table')}</div>`;
}

/** The tensors of a model's weights, in a table of their names, shapes, types and numbers. */
function tensorsViewHtml(): string {
	const plain = (label: string) => `<th>${htmlEsc(label)}</th>`;
	return `<div class="tensors-window">${detailWindowHtml(localize('scaffoldViews.tensors', "Tensors"), `<div class="model-table-box"><table class="model-table tensors-table stickyHead"><thead><tr>${plain(localize('scaffoldViews.tensorName', "Name"))}${plain(localize('scaffoldViews.tensorShape', "Shape"))}${plain(localize('scaffoldViews.tensorType', "Type"))}${plain(localize('scaffoldViews.tensorCount', "Numbers"))}</tr></thead><tbody></tbody></table></div><div class="small tensors-note"></div>`, [], true, false, true, 'table')}</div>`;
}

/**
 * The two windows of a model, side by side: on the left its layers one after the other and the same as a diagram of
 * nodes and links, in two tabs; on the right, for a recognition model, its character set in a table that sorts and filters,
 * for a segmentation model the kinds of object it finds, which the script shows once it knows the model's kind.
 */
function modelViewHtml(title: string): string {
	const layers = `<div class="model-pane" data-pane="layers"><div class="model-layers"></div><div class="small model-total"></div></div>
					<div class="model-pane" data-pane="diagram" hidden><svg class="model-diagram" role="img" aria-label="${htmlEsc(localize('scaffoldViews.diagram', "Layers Diagram"))}"></svg><div class="small diagram-legend">${htmlEsc(DIAGRAM_LEGEND)}</div></div>`;
	const side = modelOutputHtml();
	const tabs = [{ id: 'layers', label: localize('scaffoldViews.layers', "Layers List") }, { id: 'diagram', label: localize('scaffoldViews.diagram', "Layers Diagram") }];
	const zip = localize('scaffoldViews.zipTitle', "Concordance Between Target Architecture and Implied Architecture from Weights");
	const zipBody = `<div class="small zip-status"></div><div class="zip-scroll"><svg class="model-diagram zip-diagram" role="img" aria-label="${htmlEsc(zip)}"><title>${htmlEsc(localize('scaffoldViews.zipReplay', "Click to Zip Again"))}</title></svg></div><div class="small diagram-legend">${htmlEsc(DIAGRAM_LEGEND)}</div>`;
	const internal = localize('scaffoldViews.internalTitle', "Internal Consistency Appraisal");
	const coverage = localize('scaffoldViews.coverageTitle', "Coverage");
	// A model with checks: a box for each, the concordance of the two architectures, the consistency of the file of the
	// weights with itself and, for a recognition model, the coverage of the characters wanted; then the metadata of its
	// weights. Its layers, which are those of its VGSL code (Step 3.2 or 4.2), are not drawn again. Without checks, its metadata above its two windows.
	// Each test lettered, A, B and C, in a yellow circle before its title
	const lettered = (html: string, letter: string) => html.replace('<span class="detail-title">', `<span class="check-letter">${letter}</span><span class="detail-title">`);
	return `<div class="model-check-boxes" hidden>
				<div class="check-box check-concordance">${lettered(detailWindowHtml(zip, zipBody, [], false, false, true, 'diagram'), 'A')}</div>
				<div class="check-box check-internal">${lettered(detailWindowHtml(internal, '<div class="model-checks"></div><div class="small alphabet-form"></div><div class="internal-alphabet"></div>', [], true, false, true, 'box'), 'B')}</div>
				<div class="check-box check-coverage" hidden>${lettered(detailWindowHtml(coverage, '<div class="model-checks model-coverage"></div>', [], false, false, true, 'box'), 'C')}</div>
			</div>
			<div class="model-checks-window" hidden>${detailWindowHtml(localize('scaffoldViews.weightsMetadata', "Weights Metadata"), '<div class="model-checks"></div>', [], false, false, true, 'box')}</div>
			<div class="model-windows">
				<div class="model-main"><div class="model-layers-holder">${detailWindowHtml(title, layers, tabs, false, false, true, 'layers')}</div></div>
				<div class="model-side">${detailWindowHtml(localize('scaffoldViews.modelAlphabet', "Model Character Set"), side)}</div>
			</div>`;
}

function alphabetViewHtml(): string {
	const filter = htmlEsc(localize('scaffoldViews.alphabetFilter', "Search: a character, its Unicode code (U+0061), a category or a kind"));
	const sort = htmlEsc(sortHint());
	const heading = (key: string, label: string) => `<th class="sortable" data-sort="${key}" data-label="${htmlEsc(label)}" title="${sort}">${htmlEsc(label)}</th>`;
	const table = (form: string) => `<div class="model-alphabet" data-form="${form}">
						<input type="search" class="model-filter" placeholder="${filter}" aria-label="${filter}">
						<div class="model-table-box"><table class="model-table stickyHead"><thead><tr>${heading('text', localize('scaffoldViews.character', "Character"))}${heading('codepoints', localize('scaffoldViews.codePoints', "Code Points"))}${heading('count', localize('scaffoldViews.charCount', "Count"))}${heading('category', localize('scaffoldViews.category', "Category"))}${heading('kind', localize('scaffoldViews.kind', "Kind"))}${heading('note', localize('scaffoldViews.note', "Note"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-count"></div>
						<div class="small alpha-notes"></div>
					</div>`;
	return `<div class="model-windows alphabet-windows">
					${detailWindowHtml(localize('scaffoldViews.alphabetNfd', "Letters and Accents Apart (NFD)"), table('NFD'), [], false, false, true, 'table')}
					${detailWindowHtml(localize('scaffoldViews.alphabetNfc', "Accented Letters as One (NFC)"), table('NFC'), [], false, false, true, 'table')}
				</div>`;
}

/**
 * A network's layers from its VGSL alone, in two windows of the same size side by side: the Layers List and the Layers
 * Diagram, drawn from top to bottom, a layer of the one level with the same layer of the other as they scroll together.
 */
function architectureViewHtml(): string {
	const diagram = localize('scaffoldViews.diagram', "Layers Diagram");
	return `<div class="model-windows architecture-windows">
					${detailWindowHtml(localize('scaffoldViews.layers', "Layers List"), '<div class="model-layers architecture-scroll"></div>', [], false, false, true, 'list')}
					${detailWindowHtml(diagram, `<div class="architecture-scroll"><svg class="model-diagram vertical" role="img" aria-label="${htmlEsc(diagram)}"></svg></div><div class="small diagram-legend">${htmlEsc(DIAGRAM_LEGEND)}</div>`, [], false, false, true, 'diagram')}
				</div>`;
}

/** A view of a step, `key` naming it: its status, then the image with the lines drawn on it, and the text beside it. */
export function stepViewHtml(view: IModelStepView, key: string): string {
	const empty = view.empty || localize('scaffoldViews.empty', "Shown here once this step has run.");
	const title = view.title || (view.kind === 'layout' ? localize('scaffoldViews.layoutTitle', "Lines on the Page")
		: view.kind === 'model' ? localize('scaffoldViews.modelTitle', "Recognition Model")
		: view.kind === 'alphabet' ? localize('scaffoldViews.documentAlphabet', "Document Character Set")
		: view.kind === 'weights' ? localize('scaffoldViews.checkAbout', "Model Metadata Table")
		: view.kind === 'rules' ? localize('scaffoldViews.rulesTitle', "Input and Output Rules")
		: view.kind === 'tensors' ? localize('scaffoldViews.tensors', "Tensors")
		: view.kind === 'graph' ? localize('scaffoldViews.graphTitle', "Operators of the ONNX Graphs")
		: view.kind === 'systems' ? localize('scaffoldViews.systemsRates', "Error Rates by System")
		: view.kind === 'text' ? localize('scaffoldViews.textFileTitle', "Text")
		: view.kind === 'markdown' ? localize('scaffoldViews.markdownTitle', "Markdown")
		: view.kind === 'training' ? localize('scaffoldViews.trainingTitle', "Training Progress")
		: view.kind === 'textCompare' ? localize('scaffoldViews.compareTitle', "Text Read and Benchmark Transcription") : localize('scaffoldViews.textTitle', "Text Read"));
	const frame = imageFrameHtml('view-img', true);
	const body = view.kind === 'model' ? modelViewHtml(title)
		: view.kind === 'architecture' ? architectureViewHtml()
		: view.kind === 'alphabet' ? alphabetViewHtml()
		: view.kind === 'rules' ? rulesViewHtml()
		: view.kind === 'tensors' ? tensorsViewHtml()
		: view.kind === 'graph' ? graphViewHtml(title)
		: view.kind === 'systems' ? systemsViewHtml()
		: view.kind === 'training' ? trainingViewHtml(title)
		: view.kind === 'text' ? `<div class="text-file-window">${detailWindowHtml(title, '<pre class="text-file"></pre>', [], false, false, true, 'box')}</div>`
		: view.kind === 'markdown' ? `<div class="markdown-window">${detailWindowHtml(title, '<div class="markdown-file"></div>', [], false, false, true, 'box')}</div>`
		: view.kind === 'weights' ? `<div class="weights-window">${detailWindowHtml(title, '<div class="model-checks"></div>', [], false, false, true, 'box')}</div>`
		: view.kind === 'textCompare' ? detailWindowHtml(title, '<div class="compare-pages"></div>', [], 'content', true)
		: detailWindowHtml(title, view.kind === 'layout' ? frame : `<div class="view-grid">${frame}<div class="view-lines-box"><ol class="view-lines"></ol><div class="view-lines-frame" hidden></div></div></div>`, [], true, true);
	return `<div class="step-view" data-view="${htmlEsc(key)}" data-kind="${view.kind}" data-file="${htmlEsc(view.file)}" data-empty="${htmlEsc(empty)}"${view.when ? ` data-when="${htmlEsc(view.when)}"` : ''}>
			<div class="small status step-view-status">${htmlEsc(empty)}</div>
			<div class="step-view-body" hidden>${body}</div>
		</div>`;
}

/** The styles of the file inputs and of the views. */
export const stepViewCss = `
		.file-input { flex-wrap: wrap; }
		.file-input .form-input { flex: 1 1 160px; }
		.file-input .bar { gap: 4px; align-items: stretch; flex-wrap: wrap; }
		.file-input .bar > button.action { font-size: 12px; padding: 0 12px; min-height: 28px; }
		.file-status:empty { display: none; }
		.file-status { margin-top: 4px; }
		.file-status.missing, .step-view-status.missing { color: var(--vscode-errorForeground); }
		.file-preview { margin-top: 8px; max-width: 440px; }
		/* The page image at most 280 pixels high, 420 beside the inputs, the height of the window when maximised: its frame
		   as wide as that height gives at the image's proportions (--aspect, set once it has loaded) */
		.file-preview .view-frame { max-width: calc(280px * var(--aspect, 1)); margin: 0 auto; }
		/* Beside the inputs, the window of the image reaches down as far as they do, and at least 420 pixels: the image as
		   high as the window leaves it (a size container), its frame as wide as that height gives at its proportions */
		.scaffold-inputs.with-preview > .scaffold-inputs-beside:has(> .file-preview:not([hidden])) { display: flex; flex-direction: column; }
		.scaffold-inputs.with-preview .file-preview:not([hidden]) { flex: 1 1 auto; display: flex; flex-direction: column; }
		.scaffold-inputs.with-preview .file-preview .detail-window:not(.maximised):not(.minimised) { flex: 1 1 auto; }
		.scaffold-inputs.with-preview .file-preview .detail-window:not(.maximised):not(.minimised) > .detail-body { flex: 1 1 auto; min-height: 426px; padding: 3px; container-type: size; }
		.scaffold-inputs.with-preview .file-preview .detail-window:not(.maximised) .view-image { max-height: none; }
		.scaffold-inputs.with-preview .file-preview .view-frame { max-width: calc(100cqh * var(--aspect, 1)); }
		.file-preview .detail-window.maximised .view-frame { max-width: calc((100vh - 50px) * var(--aspect, 1)); }
		/* A step with an image file input, or a view beside its inputs: the inputs on the left half of the card, the window on the right */
		.scaffold-inputs.with-preview { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; padding-bottom: 16px; }
		/* Too narrow for both, as with the side bars open: the window under the inputs */
		@media (max-width: 900px) { .scaffold-inputs.with-preview { grid-template-columns: minmax(0, 1fr); } }
		/* Only an image's window beside the inputs, and it hidden or closed: the inputs take the whole card again */
		.scaffold-inputs.with-preview:not(:has(> .scaffold-inputs-beside > :not(.file-preview))):not(:has(> .scaffold-inputs-beside > .file-preview:not([hidden]) .detail-window:not([hidden]))) { grid-template-columns: minmax(0, 1fr); padding-bottom: 0; }
		.scaffold-inputs-beside { min-width: 0; }
		.scaffold-inputs-beside .step-view { margin-top: 0; }
		.scaffold-inputs.with-preview .file-preview { margin-top: 0; max-width: none; }
		/* The window of an image or a view: a bar with its title, its tabs, and its buttons, which stay in sight however narrow the window: the title and the page list give way first */
		.detail-window { display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--vscode-widget-border); border-radius: 4px; background: var(--vscode-editor-background); }
		.detail-bar { display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 30px; padding: 2px 4px; border-bottom: 1px solid var(--vscode-widget-border); border-radius: 4px 4px 0 0; background: var(--vscode-editorWidget-background); }
		.detail-start { display: flex; align-items: center; gap: 10px; flex: 0 1 auto; min-width: 0; }
		.detail-title { flex: 0 1 auto; min-width: 0; padding: 2px 4px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.detail-tabs { display: flex; gap: 2px; }
		.detail-tab { padding: 2px 10px; font: inherit; font-size: 12px; color: var(--vscode-descriptionForeground); background: none; border: 1px solid transparent; border-radius: 3px; cursor: pointer; }
		.detail-tab:hover { color: var(--vscode-foreground); }
		.detail-tab[aria-selected="true"] { color: var(--vscode-foreground); background: var(--vscode-editor-background); border-color: var(--vscode-widget-border); }
		.detail-actions { display: flex; align-items: center; flex: 0 1 auto; min-width: 0; margin-left: auto; }
		.detail-actions > .detail-icon { flex-shrink: 0; }
		/* As the buttons of the terminal's title bar: the icon alone, its background on hover; the magnifying glass's, while on, that of a toggle that is on */
		.detail-actions { gap: 2px; }
		.detail-icon { display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 4px; box-sizing: border-box; color: var(--vscode-icon-foreground); background: none; border: none; border-radius: 5px; cursor: pointer; }
		.detail-icon:hover { background: var(--vscode-toolbar-hoverBackground); }
		.detail-icon:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.view-lens-btn[aria-pressed="true"] { color: var(--vscode-inputOption-activeForeground, var(--vscode-icon-foreground)); background: var(--vscode-inputOption-activeBackground); box-shadow: inset 0 0 0 1px var(--vscode-inputOption-activeBorder, transparent); }
		/* The page switcher: the previous page, the number of the page, the next page, in the middle of the bar, the title
		   on its left and the buttons on its right taking the same room */
		.detail-bar.with-pager { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); }
		.detail-bar.with-pager .detail-actions { justify-self: end; }
		.view-pager { display: flex; align-items: center; justify-content: center; min-width: 0; gap: 2px; }
		.view-pager .detail-icon { flex-shrink: 0; }
		.view-pager[hidden] { display: none; }
		.pager-list { flex: 0 1 auto; min-width: 48px; max-width: 160px; padding: 2px 4px; font: inherit; font-size: 12px; color: var(--vscode-dropdown-foreground); background: var(--vscode-dropdown-background); border: 1px solid var(--vscode-dropdown-border, var(--vscode-widget-border)); border-radius: 2px; }
		.pager-list:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.view-pager .detail-icon:disabled { opacity: 0.4; cursor: default; background: none; }
		.detail-max .icon-restore, .detail-window.maximised .detail-max .icon-maximise { display: none; }
		.detail-window.maximised .detail-max .icon-restore { display: block; }
		/* A window minimised keeps only its bar, at the height of its bar beside a window that is not */
		.detail-min .icon-unminimise, .detail-window.minimised .detail-min .icon-minimise { display: none; }
		.detail-window.minimised .detail-min .icon-unminimise { display: block; }
		.detail-window.minimised > .detail-body { display: none; }
		.detail-window.minimised { align-self: start; }
		.detail-body { min-height: 0; padding: 6px; }
		/* A window hidden, until OK takes a file again or its step runs */
		.detail-window[hidden] { display: none; }
		/* The tooltip of a button of a window's bar, shown at once under it */
		.detail-tip { position: fixed; z-index: 40; max-width: 260px; padding: 4px 8px; font-size: 12px; line-height: 1.4; color: var(--vscode-editorHoverWidget-foreground, var(--vscode-foreground)); background: var(--vscode-editorHoverWidget-background, var(--vscode-editorWidget-background)); border: 1px solid var(--vscode-editorHoverWidget-border, var(--vscode-widget-border)); border-radius: 3px; box-shadow: 0 2px 8px var(--vscode-widget-shadow, rgba(0, 0, 0, 0.36)); pointer-events: none; white-space: nowrap; }
		.detail-tip[hidden] { display: none; }
		/* Maximised, the window fills the page, as the terminal fills the editor's place; restored, it is back in its card at its size */
		.detail-window.maximised { position: fixed; inset: 0; z-index: 30; border: none; border-radius: 0; }
		.detail-window.maximised .detail-bar { border-radius: 0; }
		.detail-window.maximised .detail-body { flex: 1; overflow: auto; }
		body.detail-maximised { overflow: hidden; }
		.detail-window.maximised .view-image, .detail-window.maximised .view-lines-box { max-height: calc(100vh - 50px); }
		.detail-window.maximised .model-layers { max-height: none; }
		.detail-window.maximised .model-table-box { max-height: calc(100vh - 110px); }
		/* A model's layers, one after the other, coloured by kind, the shape of what each gives on the right */
		.model-layers { max-height: 280px; overflow: auto; }
		/* The colour of each kind of layer, the same in the list and in the diagram */
		.model-layers, .model-diagram { --kind-colour: var(--vscode-descriptionForeground); }
		.kind-input { --kind-colour: #e8a33d; }
		body.vscode-light .kind-input { --kind-colour: #a8650d; }
		.kind-convolution { --kind-colour: var(--vscode-charts-blue); }
		.kind-maxpool { --kind-colour: var(--vscode-charts-green); }
		.kind-lstm { --kind-colour: var(--vscode-charts-purple); }
		.kind-linear { --kind-colour: var(--vscode-charts-orange); }
		.kind-csp { --kind-colour: var(--vscode-charts-blue); }
		.kind-neck { --kind-colour: var(--vscode-charts-green); }
		.kind-head { --kind-colour: var(--vscode-charts-orange); }
		.kind-selection { --kind-colour: var(--vscode-charts-yellow); }
		.layer-block { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 5px 8px; border: 1px solid var(--vscode-widget-border); border-left: 4px solid var(--kind-colour); border-radius: 3px; }
		.layer-block .layer-name { font-weight: 600; }
		.layer-block .layer-detail { grid-column: 1; color: var(--vscode-descriptionForeground); font-size: 12px; }
		.layer-block .layer-shape { grid-column: 2; grid-row: 1 / span 2; align-self: center; text-align: right; font-size: 12px; color: var(--vscode-descriptionForeground); white-space: nowrap; }
		.layer-tag { margin-left: 8px; padding: 0 5px; font-size: 11px; font-weight: normal; border-radius: 8px; color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); }
		.layer-arrow { height: 12px; margin-left: 18px; border-left: 2px solid var(--vscode-widget-border); }
		/* The diagram of the layers, as the card Build Neural Networks of Discover Pollis draws a network, in the colours of the list: a column in its layer's, the links into it too */
		.model-diagram { display: block; width: 100%; max-height: 280px; }
		.diagram-legend { margin: 6px 8px 2px 8px; }
		.detail-window.maximised .model-diagram { max-height: calc(100vh - 60px); }
		.model-diagram .nn-edge { fill: none; stroke: var(--kind-colour); }
		.model-diagram .nn-node { fill: var(--kind-colour); stroke: var(--kind-colour); stroke-width: 1.5; }
		.model-diagram .nn-loop { fill: none; stroke: var(--kind-colour); stroke-width: 1.3; }
		.model-diagram .nn-loop-head { fill: var(--kind-colour); stroke: none; }
		.model-diagram .nn-name { font-size: 10px; font-weight: 600; fill: var(--vscode-foreground); text-anchor: middle; }
		.model-diagram .nn-size { font-size: 9.5px; fill: var(--vscode-descriptionForeground); text-anchor: middle; }
		.model-diagram .nn-column:hover .nn-name { fill: var(--vscode-textLink-foreground); }
		.model-total, .model-count { margin-top: 6px; color: var(--vscode-descriptionForeground); }
		/* A model's character set: the table scrolls in its box, its headings staying on top */
		.model-filter { width: 100%; margin: 0 0 6px 0; padding: 3px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
		.model-filter:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.model-table-box { max-height: 250px; overflow: auto; }
		table.model-table { width: 100%; border-collapse: collapse; font-size: 12px; }
		table.model-table th { text-align: left; font-weight: 600; padding: 4px 8px 4px 0; color: var(--vscode-descriptionForeground); }
		table.model-table td { padding: 2px 8px 2px 0; border-bottom: 1px solid var(--vscode-widget-border); vertical-align: middle; }
		table.model-table td.alpha-label { text-align: right; color: var(--vscode-descriptionForeground); font-variant-numeric: tabular-nums; }
		table.classes-table th, table.classes-table td.alpha-label { text-align: center; padding-left: 8px; }
		table.model-table td.alpha-char { font-size: 1.5em; line-height: 1.3; }
		/* The characters of medieval manuscripts in Junicode, the same on every system; those it lacks in Pollis Medieval
		   Supplement, built from its outlines; the fonts of the system after them */
		table.model-table td.alpha-char:not(.alpha-blank), .view-lines .view-text, .view-lines .view-file { font-family: "Junicode Pollis", "Pollis Medieval Supplement", var(--vscode-font-family); }
		/* A combining mark on a dotted circle drawn in CSS, the letter it would be written on */
		.alpha-mark { position: relative; display: inline-block; width: 1em; height: 1.3em; line-height: 1.3em; text-align: center; }
		.alpha-circle { position: absolute; left: 50%; top: 50%; width: 0.55em; height: 0.55em; margin: -0.2em 0 0 -0.3em; box-sizing: border-box; border: 1.5px dotted var(--vscode-descriptionForeground); border-radius: 50%; }
		.alpha-glyph { position: relative; }
		table.model-table td.alpha-blank { font-size: 1em; font-style: italic; color: var(--vscode-descriptionForeground); }
		table.model-table td.alpha-code { font-family: var(--vscode-editor-font-family); }
		.model-classes-note { margin-top: 6px; color: var(--vscode-descriptionForeground); }
		/* The checks of a model, above its windows: a line to each, its mark coloured, the metadata in a table under them */
		.model-checks-window { margin-bottom: 12px; }
		/* The boxes of a model's checks, one under the other: its verdict first in each, marked */
		.model-check-boxes > .check-box { margin-bottom: 12px; }
		.internal-alphabet { margin-top: 8px; }
		.alphabet-form { margin-top: 6px; color: var(--vscode-descriptionForeground); }
		/* The letter of a test, A, B or C, in a yellow circle before its title */
		.check-letter { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 18px; height: 18px; margin-right: -4px; border: 1.5px solid #e8a33d; border-radius: 50%; color: #e8a33d; font-size: 11px; font-weight: 700; line-height: 1; box-sizing: border-box; }
		body.vscode-light .check-letter { color: #a8650d; border-color: #a8650d; }
		/* The label and the character of the character set, centred, in the box of the test that reads it */
		.internal-alphabet table.model-table :is(th, td):nth-child(-n+2) { text-align: center; }
		.model-checks { font-size: 12px; line-height: 1.5; }
		.check-line { margin: 2px 0; }
		.check-mark { display: inline-block; width: 1.3em; font-weight: 600; }
		.check-ok { color: var(--vscode-testing-iconPassed, #388a34); }
		.check-none { color: var(--vscode-descriptionForeground); }
		.check-bad { color: var(--vscode-errorForeground); }
		.check-warn { color: var(--vscode-editorWarning-foreground, #bf8803); }
		.check-name { font-weight: 600; margin-right: 6px; }
		.check-list { margin: 2px 0 4px 1.3em; padding-left: 18px; }
		.check-list li { margin: 1px 0; white-space: nowrap; }
		.check-char { font-family: "Junicode Pollis", "Pollis Medieval Supplement", var(--vscode-font-family); font-size: 1.3em; }
		table.check-metadata { border-collapse: collapse; }
		table.check-metadata th { text-align: left; font-weight: normal; color: var(--vscode-descriptionForeground); padding: 2px 16px 2px 0; }
		table.check-metadata td { padding: 2px 16px 2px 0; }
		table.check-metadata th:nth-child(3) { padding-left: 16px; border-left: 1px solid var(--vscode-widget-border); }
		.atr-models { overflow: auto; max-height: 320px; }
		table.atr-models-table { border-collapse: separate; border-spacing: 0; font-size: 0.95em; }
		table.atr-models-table th, table.atr-models-table td { padding: 3px 12px 3px 6px; text-align: left; vertical-align: top; white-space: nowrap; border-bottom: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.25)); background-color: var(--vscode-editor-background); }
		table.atr-models-table th { position: sticky; top: 0; z-index: 2; font-weight: normal; color: var(--vscode-descriptionForeground); white-space: normal; min-width: 7em; max-width: 14em; vertical-align: bottom; }
		table.atr-models-table th:first-child, table.atr-models-table td:first-child { position: sticky; left: 0; z-index: 1; border-right: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.25)); }
		table.atr-models-table th:first-child { z-index: 3; }
		table.atr-models-table td:first-child { font-family: var(--vscode-editor-font-family); color: #e8a33d; }
		body.vscode-light table.atr-models-table td:first-child { color: #a8650d; }
		table.atr-models-table tr.current td { background-color: var(--vscode-list-inactiveSelectionBackground, rgba(128, 128, 128, 0.2)); font-weight: 600; }
		table.training-table tr.current td { background-color: var(--vscode-list-inactiveSelectionBackground, rgba(128, 128, 128, 0.2)); font-weight: 600; }
		table.training-table td { text-align: right; }
		table.atr-models-table td.atr-empty { color: var(--vscode-descriptionForeground); }
		table.atr-models-table td.atr-code { font-family: var(--vscode-editor-font-family); }
		${stickyHeadCss}
		${sortHeadingsCss}
		.step-view { margin: 4px 0 12px 0; max-width: 900px; }
		/* The lines on a page, alone in their card: a narrower window, in the middle */
		.step-view[data-kind="layout"] { max-width: 600px; margin-inline: auto; }
		/* A model under the code, some space below its buttons: its layers on the left half, its character set or kinds of object on the right */
		.step-view[data-kind="model"] { max-width: none; margin-top: 24px; }
		.scaffold-inputs-beside .step-view[data-kind="model"] { margin-top: 0; }
		.model-windows { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
		.scaffold-inputs-beside .model-windows { grid-template-columns: minmax(0, 1fr); }
		/* A network from its VGSL alone, above the code: the Layers List and the Layers Diagram side by side, of the same size,
		   each scrolling in its window */
		.step-view[data-kind="architecture"] { max-width: none; margin: 12px 0 16px 0; }
		/* The characters wanted, between the inputs and the code: a window to each normalization form, side by side, their
		   tables scrolling, the notes under them */
		.step-view[data-kind="alphabet"] { max-width: none; margin: 12px 0 16px 0; }
		.step-view[data-kind="alphabet"] .model-table-box { max-height: 360px; }
		/* Its headings on one line each; Character, Code Points, Category and Note centred in their columns */
		.step-view[data-kind="alphabet"] table.model-table th { white-space: nowrap; }
		.step-view[data-kind="alphabet"] table.model-table :is(th, td):is(:nth-child(1), :nth-child(2), :nth-child(4), :nth-child(6)) { text-align: center; padding-inline: 6px; }
		.alpha-notes { margin-top: 6px; color: var(--vscode-descriptionForeground); line-height: 1.45; }
		.alpha-notes:empty { display: none; }
		.alpha-notes .alpha-note-mark { font-weight: 600; margin-right: 4px; }
		.detail-window.maximised .model-alphabet .model-table-box { max-height: calc(100vh - 110px); }
		/* The magnifying glass of a table, a list or a diagram: round, under the pointer, a copy of what it shows larger in it */
		.lens-window.lens-on :is(.model-table-box, .architecture-scroll, .model-layers, .model-diagram, .zip-scroll, .compare-pages) { cursor: none; }
		/* The target architecture of the VGSL code (above) and the architecture the weights imply (below) zipped together: the two
		   halves of each layer slide from apart to one, layer after layer from the left; a pair that differs stops apart,
		   framed; then the links, a wave along the network and the maps of the output, one after the other */
		.zip-scroll { max-height: 560px; overflow: auto; }
		.zip-status { margin-bottom: 4px; }
		.zip-status.ok { color: var(--vscode-testing-iconPassed, #388a34); }
		.zip-status.bad { color: var(--vscode-errorForeground); }
		svg.zip-diagram { display: block; width: 100%; height: auto; max-height: none; cursor: pointer; }
		.zip-half { transform: translateY(var(--from)); transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1); transition-delay: calc(var(--i) * 90ms); }
		.zipped .zip-half { transform: translateY(var(--to)); }
		.zip-diagram .nn-node { transform-box: fill-box; transform-origin: center; }
		.zip-label { font-size: 10.5px; fill: var(--vscode-foreground); font-family: var(--vscode-editor-font-family); }
		.zip-half.implied .zip-label { transition: opacity 0.4s; }
		.zip-done .zip-half.match.implied .zip-label { opacity: 0; }
		.zip-heading { font-size: 11px; font-weight: 600; fill: var(--vscode-descriptionForeground); transition: opacity 0.4s; }
		.zip-done .zip-heading { opacity: 0.4; }
		.zip-frame { fill: none; stroke: var(--vscode-errorForeground); stroke-width: 1.5; rx: 6; opacity: 0; transition: opacity 0.4s; }
		.zip-done .zip-frame { opacity: 1; }
		.zip-links { opacity: 0; transition: opacity 0.5s; }
		.zip-done .zip-links { opacity: 1; }
		.zip-done .zip-half.match .nn-node { animation: zip-wave 0.7s ease both; animation-delay: calc(var(--i) * 60ms + 300ms); }
		@keyframes zip-wave { 45% { fill: var(--vscode-testing-iconPassed, #388a34); stroke: var(--vscode-testing-iconPassed, #388a34); transform: scale(1.6); } }
		@media (prefers-reduced-motion: reduce) {
			.zip-half, .zip-links, .zip-frame, .zip-label, .zip-heading { transition: none !important; }
			.zip-done .zip-half.match .nn-node { animation: none !important; }
		}
		.content-lens { position: fixed; z-index: 40; width: 220px; height: 220px; border-radius: 50%; overflow: hidden; pointer-events: none; border: 2px solid var(--vscode-focusBorder); box-shadow: 0 2px 10px var(--vscode-widget-shadow); background: var(--vscode-editor-background); }
		.content-lens[hidden] { display: none; }
		.content-lens-inner { position: absolute; transform-origin: 0 0; }
		.content-lens-inner > :not(svg) { height: auto !important; max-height: none !important; overflow: visible !important; }
		.model-windows.architecture-windows { align-items: stretch; }
		.architecture-scroll, .architecture-windows .model-layers { height: 360px; max-height: none; overflow: auto; }
		.detail-window.maximised .architecture-scroll { height: calc(100vh - 50px); }
		.model-diagram.vertical { width: auto; max-width: none; max-height: none; margin: 0 auto; }
		.model-diagram.vertical .nn-name, .model-diagram.vertical .nn-size { text-anchor: start; }
		.model-main, .model-side { min-width: 0; }
		.rules-input p { margin: 2px 2px 8px 2px; }
		.rules-input p:last-child { margin-bottom: 2px; }
		.rules-input .rules-label { font-weight: 600; }
		table.tensors-table td:first-child { font-family: var(--vscode-editor-font-family); }
		table.tensors-table :is(th, td):is(:nth-child(2), :nth-child(3), :nth-child(4)) { text-align: right; padding-inline: 8px; font-variant-numeric: tabular-nums; }
		.tensors-window .model-table-box { max-height: 300px; }
		.graph-window .model-table-box { max-height: 420px; }
		.graph-networks { margin: 4px 0 8px; padding-inline-start: 18px; }
		.graph-networks .graph-file { font-family: var(--vscode-editor-font-family); }
		table.graph-table td:nth-child(2) { font-family: var(--vscode-editor-font-family); }
		table.graph-table :is(th, td).graph-count { text-align: right; padding-inline: 8px; font-variant-numeric: tabular-nums; }
		table.graph-table td.graph-role { font-weight: 600; }
		table.graph-table tr.graph-first td { border-top: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.35)); }
		.graph-verdict { margin-top: 6px; }
		.systems-rates table { margin-bottom: 10px; }
		.systems-rates caption { text-align: left; font-weight: 600; padding: 4px 0; }
		.systems-rates :is(th, td):not(:first-child) { text-align: right; padding-inline: 8px; font-variant-numeric: tabular-nums; }
		.systems-lines-window .model-table-box { max-height: 420px; }
		pre.text-file { margin: 0; max-height: 420px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font-family: var(--vscode-editor-font-family); font-size: 12px; }
		.markdown-file { max-height: 520px; overflow: auto; padding: 4px 12px; line-height: 1.5; overflow-wrap: anywhere; }
		.markdown-file :is(h1, h2, h3, h4, h5, h6) { margin: 12px 0 6px; line-height: 1.25; }
		.markdown-file h1 { font-size: 1.5em; }
		.markdown-file h2 { font-size: 1.3em; }
		.markdown-file h3 { font-size: 1.15em; }
		.markdown-file p { margin: 6px 0; }
		.markdown-file table { border-collapse: collapse; margin: 8px auto; }
		.markdown-file :is(th, td) { border: 1px solid var(--vscode-panel-border); padding: 3px 8px; text-align: left; vertical-align: top; }
		.markdown-file img { display: block; max-width: 100%; margin: 8px auto; }
		.markdown-file code.formula { font-family: var(--vscode-editor-font-family); font-size: 12px; background: var(--vscode-textCodeBlock-background); padding: 1px 4px; border-radius: 3px; }
		.markdown-file code.formula.display { display: block; margin: 6px 0; padding: 4px 8px; white-space: pre-wrap; }
		table.systems-lines td:first-child { white-space: nowrap; color: var(--vscode-descriptionForeground); padding-right: 12px; }
		table.systems-lines td:last-child { font-family: "Junicode Pollis", "Pollis Medieval Supplement", var(--vscode-font-family); }
		table.systems-lines tr.systems-line-head td { font-weight: 600; color: var(--vscode-foreground); padding-top: 8px; border-top: 1px solid var(--vscode-panel-border); }
		table.systems-lines tr.systems-truth td:last-child { font-weight: 600; }
		table.systems-lines tr.systems-same td:last-child { color: var(--vscode-descriptionForeground); }
		@media (max-width: 800px) { .model-windows { grid-template-columns: minmax(0, 1fr); } }
		.step-view-body { margin-top: 8px; }
		.view-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; max-width: none; }
		.view-image { max-height: 75vh; overflow: auto; }
		.view-frame { position: relative; }
		/* The magnifying glass, turned on and off by its button in the window's bar */
		.view-image-wrap { position: relative; min-width: 0; }
		/* A click on the page image brings the lens, and a click on the lens takes it away */
		.view-image-wrap.has-image .view-frame { cursor: zoom-in; }
		.view-image-wrap.lens-on .view-frame { cursor: none; }
		/* The lens: round, under the pointer, the page and its lines larger in it */
		.view-lens { position: fixed; z-index: 40; width: 220px; height: 220px; border-radius: 50%; overflow: hidden; pointer-events: none; border: 2px solid var(--vscode-focusBorder); box-shadow: 0 2px 10px var(--vscode-widget-shadow); background: var(--vscode-editor-background); }
		.view-lens[hidden] { display: none; }
		.view-lens-inner { position: absolute; }
		.view-lens-inner img { max-width: none; max-height: none; width: 100%; height: 100%; }
		.view-frame img { display: block; width: 100%; height: auto; }
		.view-frame svg { position: absolute; inset: 0; width: 100%; height: 100%; }
		.view-frame polygon { fill: transparent; stroke: var(--vscode-focusBorder); stroke-width: 1.5; stroke-opacity: 0.5; vector-effect: non-scaling-stroke; }
		.view-frame polygon.on { fill: var(--vscode-focusBorder); fill-opacity: 0.2; stroke-opacity: 1; stroke-width: 2.5; }
		.view-frame polyline { fill: none; stroke: #e8a33d; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
		body.vscode-light .view-frame polyline { stroke: #a8650d; }
		.view-frame polygon.view-region { stroke: #e8a33d; stroke-dasharray: 6 4; stroke-opacity: 0.9; }
		.view-frame text.view-region-label { fill: #e8a33d; font-family: var(--vscode-font-family); }
		body.vscode-light .view-frame polygon.view-region { stroke: #a8650d; }
		body.vscode-light .view-frame text.view-region-label { fill: #a8650d; }
		/* A file's name in a view's status line, in the yellow of names of files */
		.view-filename { color: #e8a33d; }
		body.vscode-light .view-filename { color: #a8650d; }
		.view-lines-box { position: relative; max-height: 75vh; overflow: auto; }
		.view-lines { margin: 0; padding-left: 3.2em; }
		.view-lines li { padding: 3px 6px; border-radius: 3px; cursor: default; }
		/* The line pointed to, here or on the image, is framed in blue; the frame moves from line to line */
		.view-lines-frame { position: absolute; pointer-events: none; border: 2px solid var(--vscode-focusBorder); border-radius: 4px; box-sizing: border-box; transition: top 120ms ease-out, height 120ms ease-out; }
		.view-lines-frame[hidden] { display: none; }
		.view-lines .view-text { font-size: 1.1em; }
		.view-lines .view-file { color: var(--vscode-descriptionForeground); font-size: 0.92em; }
		.view-lines .view-unread { color: var(--vscode-descriptionForeground); font-style: italic; }
		/* Rubrication: the words written in red ink on the page, in a red of the manuscripts' vermilion */
		.view-lines .view-red { color: #e2574a; }
		body.vscode-light .view-lines .view-red { color: #b3261e; }
		/* A correction: a word struck through with a red line on the page, struck through in that red */
		.view-lines .view-struck { text-decoration: line-through; text-decoration-color: #e2574a; text-decoration-thickness: 2px; }
		body.vscode-light .view-lines .view-struck { text-decoration-color: #b3261e; }
		.step-view:has(.view-grid) { max-width: none; }
		@media (max-width: 800px) { .view-grid { grid-template-columns: 1fr; } }
		/* The text read beside its authoritative transcription, page by page, what differs in either marked */
		.step-view:has(.compare-pages) { max-width: none; }
		.compare-pages { max-height: 560px; overflow: auto; padding: 4px 2px; }
		.detail-window.maximised .compare-pages { max-height: none; }
		.compare-page + .compare-page { margin-top: 18px; }
		.compare-head { display: flex; gap: 16px; align-items: baseline; margin-bottom: 6px; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.compare-head .compare-name { font-weight: 600; color: #e8a33d; }
		body.vscode-light .compare-head .compare-name { color: #a8650d; }
		.compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
		.compare-label { margin-bottom: 4px; font-size: 12px; font-weight: 600; color: var(--vscode-descriptionForeground); }
		.compare-text { white-space: pre-wrap; line-height: 1.6; font-size: 1.1em; font-family: "Junicode Pollis", "Pollis Medieval Supplement", var(--vscode-font-family); }
		.compare-text .compare-read { background: var(--vscode-diffEditor-removedTextBackground, rgba(255, 0, 0, 0.2)); border-radius: 2px; }
		.compare-text .compare-truth { background: var(--vscode-diffEditor-insertedTextBackground, rgba(155, 185, 85, 0.2)); border-radius: 2px; }
		@media (max-width: 800px) { .compare-grid { grid-template-columns: 1fr; } }
`;

/**
 * The script of the file inputs and the views, inside that of the scaffold, whose `inputRaw`, `whenHolds` and
 * `onInputsChanged` it uses. `refreshStepViews()` runs whenever the inputs change.
 */
export function stepViewJs(): string {
	// '</' cannot end the script element from inside a JSON text
	const text = JSON.stringify({
		downloading: localize('scaffoldViews.downloading', "Downloading {0}..."),
		pages: localize('scaffoldViews.pages', "{0} pages in {1}"),
		pageOf: localize('scaffoldViews.pageOf', "Page {0} of {1}"),
		typed: localize('scaffoldViews.typed', "{0} different characters, {1} in all"),
		lines: localize('scaffoldViews.lines', "{0} lines in {1}"),
		noLines: localize('scaffoldViews.noLines', "{0} has no text lines."),
		regions: localize('scaffoldViews.regions', "{0} regions in {1}"),
		read: localize('scaffoldViews.read', "{0} lines read, in {1}"),
		unread: localize('scaffoldViews.unread', "(not read)"),
		inFile: localize('scaffoldViews.inFile', "In the lines file:"),
		redInk: localize('scaffoldViews.redInk', "In red ink: most of the ink of this word is red"),
		struckInk: localize('scaffoldViews.struckInk', "Crossed out with a red line: a correction that cancels the word"),
		maximise: localize('scaffoldViews.maximiseViewer', "Maximise Viewer"),
		restore: localize('scaffoldViews.restoreViewer', "Restore Viewer Size"),
		minimise: localize('scaffoldViews.minimiseViewer', "Minimise Viewer"),
		unminimise: localize('scaffoldViews.unminimiseViewer', "Restore Viewer"),
		lensOn: localize('scaffoldViews.lensOn', "Magnify Under the Pointer"),
		lensOff: localize('scaffoldViews.lensOff', "Stop Magnifying"),
		model: localize('scaffoldViews.model', "{0} layers, {1} weights (numbers learnt in training) and {2} labels (the characters it can write, and the blank), from {3}"),
		segmenter: localize('scaffoldViews.segmenter', "{0} layers, {1} weights (numbers learnt in training) and {2} kinds of object it finds, from {3}"),
		architecture: localize('scaffoldViews.architecture', "{0} layers, to be filled with {1} weights once they are loaded, described by the VGSL code of {3}"),
		alphabetTitle: localize('scaffoldViews.modelAlphabet', "Model Character Set"),
		check: {
			about: localize('scaffoldViews.checkAbout', "Model Metadata Table"),
			weightsMetadata: localize('scaffoldViews.weightsMetadata', "Weights Metadata"),
			formNFD: localize('scaffoldViews.formNFD', "This model writes a letter with an accent as two characters, the letter and then the accent (NFD): so é is e and an accent, each on its own row below."),
			formNFC: localize('scaffoldViews.formNFC', "This model writes a letter with an accent as one character where Unicode has one (NFC): so é is one row below."),
			formOther: localize('scaffoldViews.formOther', "This model's file says its characters are written in the Unicode form {0}."),
			formAssumed: localize('scaffoldViews.formAssumed', "This model's file does not say how it writes a letter with an accent, so it is taken to write the letter and then the accent as two characters (NFD)."),
			formAsWritten: localize('scaffoldViews.formAsWritten', "This model's characters are in no one Unicode form: each is compared as it is written, a kana with its voicing mark as one character and a compatibility ideograph as itself."),
			zipSame: localize('scaffoldViews.zipSame', "\u2713 The layers of the VGSL code and the weights come from the same file, so they fit: {0} layers."),
			zipMatch: localize('scaffoldViews.zipMatch', "\u2713 The weights fit the layers of the VGSL code: all {0} layers."),
			zipDiffer: localize('scaffoldViews.zipDiffer', "\u2717 The weights do not fit the layers of the VGSL code: {0} of {1} layers differ, framed in red."),
			tensorsMatch: localize('scaffoldViews.tensorsMatch', "\u2713 The {0} tensors of the file fit the network of {1}, each by its name and shape."),
			tensorsDiffer: localize('scaffoldViews.tensorsDiffer', "\u2717 {0} of the {1} tensors of the file do not fit the network of {2}:"),
			tensorDiffers: localize('scaffoldViews.tensorDiffers', "{0}: the network has {1}, the file {2}"),
			zipTarget: localize('scaffoldViews.zipTarget', "Target Architecture"),
			zipTargetOf: localize('scaffoldViews.zipTargetOf', "from the VGSL Code"),
			zipImplied: localize('scaffoldViews.zipImplied', "Implied Architecture"),
			zipImpliedFrom: localize('scaffoldViews.zipImpliedFrom', "from the Weights"),
			input: localize('scaffoldViews.checkInput', "Input"),
			layer: localize('scaffoldViews.checkLayer', "Layer {0}"),
			mismatch: localize('scaffoldViews.checkMismatch', "{0}: the VGSL code has {1}, the weights fit {2}"),
			mismatchWeights: localize('scaffoldViews.checkMismatchWeights', "{0}: the VGSL code has {1}, the weights fit {2}; their weights are of sizes {3} and {4}"),
			none: localize('scaffoldViews.checkNone', "none"),
			alphabetMatches: localize('scaffoldViews.checkAlphabetMatches', "A different character for each of the {0} outputs of the model, the blank (no character) included."),
			alphabetMatchesEnd: localize('scaffoldViews.checkAlphabetMatchesEnd', "A different character for each of the {0} outputs of the model, the end of the line included."),
			alphabetDiffers: localize('scaffoldViews.checkAlphabetDiffers', "{0} characters for {1} outputs, the blank aside: the file is damaged or badly made."),
			alphabetDiffersEnd: localize('scaffoldViews.checkAlphabetDiffersEnd', "{0} characters for {1} outputs, the end of the line aside: the list of characters is not that of the networks."),
			blankTaken: localize('scaffoldViews.checkBlankTaken', "Output 0 is kept for the blank (no character), but a character is given to it."),
			unlabelled: localize('scaffoldViews.checkUnlabelled', "Outputs with no character: {0}."),
			beyond: localize('scaffoldViews.checkBeyond', "Characters given to outputs that do not exist: {0}."),
			coverage: localize('scaffoldViews.checkCoverage', "Coverage"),
			covered: localize('scaffoldViews.checkCovered', "The model character set holds all {0} characters of the document character set (Step 1.3): the model can write every character of the authoritative transcription."),
			lackingOne: localize('scaffoldViews.checkLackingOne', "The model character set holds {0} of the {1} characters of the document character set (Step 1.3), but not the one below. Wherever it stands in the text, {2} of its {3} characters, the transcription will be wrong:"),
			lackingMany: localize('scaffoldViews.checkLackingMany', "The model character set holds {0} of the {1} characters of the document character set (Step 1.3), but not the {4} below. Wherever they stand in the text, {2} of its {3} characters, the transcription will be wrong:"),
			coverageLeftOut: localize('scaffoldViews.checkCoverageLeftOut', "Left out: the document character set (Step 1.3) has not been run. Step 1.3 is optional; run it, with a transcription of the document made by hand, to check that the model character set holds every character of the document."),
			lackingOnce: localize('scaffoldViews.checkLackingOnce', "{0}, {1}: once in the text"),
			lackingTimes: localize('scaffoldViews.checkLackingTimes', "{0}, {1}: {2} times in the text"),
			names: {
				normalization: localize('scaffoldViews.metaNormalization', "Letters with Accents"),
				normalize_whitespace: localize('scaffoldViews.metaWhitespace', "Several Spaces Read as One"),
				seg_type: localize('scaffoldViews.metaSegType', "Lines Read"),
				one_channel_mode: localize('scaffoldViews.metaChannelMode', "Sees the Page In"),
				best_accuracy: localize('scaffoldViews.metaBestAccuracy', "Best Accuracy in Training, on Lines Set Aside"),
				checkpoints: localize('scaffoldViews.metaCheckpoints', "Times the Accuracy Was Measured in Training"),
				topline: localize('scaffoldViews.metaTopline', "Lines Found"),
				input_side: localize('scaffoldViews.metaInputSide', "Page Scaled to a Square of (Pixels)"),
				strides: localize('scaffoldViews.metaStrides', "Scales, by Their Strides (Pixels)"),
				threshold: localize('scaffoldViews.metaThreshold', "Score of a Line Kept, Above"),
				grow: localize('scaffoldViews.metaGrow', "Height Added to a Line Above and Below"),
			},
			nfdValue: localize('scaffoldViews.metaNfd', "Letter and Accent Apart (NFD)"),
			nfcValue: localize('scaffoldViews.metaNfc', "One Character Where Possible (NFC)"),
			noneNamed: localize('scaffoldViews.metaNoneNamed', "Not Said (Letter and Accent Apart Assumed)"),
			yes: localize('scaffoldViews.metaYes', "Yes"),
			no: localize('scaffoldViews.metaNo', "No"),
			baselinesValue: localize('scaffoldViews.metaBaselines', "Along the Bottom of the Letters (Baselines)"),
			toplinesValue: localize('scaffoldViews.metaToplines', "Along the Top of the Letters (Toplines)"),
			modes: {
				L: localize('scaffoldViews.metaGreyscale', "Shades of Grey"),
				RGB: localize('scaffoldViews.metaColour', "Colour"),
				'1': localize('scaffoldViews.metaBlackWhite', "Black and White"),
			},
			modelsOf: localize('scaffoldViews.modelsOf', "{0}: the information stored with its weights, in the highlighted row, beside the other models of its kind loaded before, kept in the database PollisATR, which holds {1} of them."),
			modelsFirst: localize('scaffoldViews.modelsFirst', "{0}: the information stored with its weights, kept in the database PollisATR, where it is the only model of its kind so far."),
			modelsAlone: localize('scaffoldViews.modelsAlone', "{0}: the information stored with its weights. It is not kept in PollisATR, as its file is not known."),
			sortHint: sortHint(),
			columns: {
				label: localize('scaffoldViews.colLabel', "Model"),
				best_word_accuracy: localize('scaffoldViews.colBestWordAccuracy', "Best Word Accuracy in Training, on Lines Set Aside"),
				last_train_loss: localize('scaffoldViews.colLastTrainLoss', "Loss on the Training Lines, Last Time Measured"),
				kinds: localize('scaffoldViews.colKinds', "Kinds of Line and Region Found"),
				languages: localize('scaffoldViews.colLanguages', "Languages Trained On"),
				training_data: localize('scaffoldViews.colTrainingData', "Lines Trained On"),
				base_model: localize('scaffoldViews.colBaseModel', "Fine-Tuned From"),
				references: localize('scaffoldViews.colReferences', "References"),
				labels: localize('scaffoldViews.colLabels', "Characters It Can Write"),
				weights: localize('scaffoldViews.colWeights', "Weights"),
				model_type: localize('scaffoldViews.colModelType', "Kind of Model"),
				legacy_polygons: localize('scaffoldViews.colLegacyPolygons', "Lines Cut Out the Old Way"),
				file: localize('scaffoldViews.colFile', "File"),
				sha256: localize('scaffoldViews.colSha256', "SHA-256 Checksum of the File"),
				first_loaded: localize('scaffoldViews.colFirstLoaded', "First Loaded"),
				last_loaded: localize('scaffoldViews.colLastLoaded', "Last Loaded"),
			},
			settings: {
				augment: localize('scaffoldViews.setAugment', "Training Lines Distorted"),
				batch_size: localize('scaffoldViews.setBatchSize', "Lines per Batch"),
				completed_epochs: localize('scaffoldViews.setCompletedEpochs', "Epochs Completed"),
				epochs: localize('scaffoldViews.setEpochs', "Epochs Asked For"),
				min_epochs: localize('scaffoldViews.setMinEpochs', "Fewest Epochs"),
				lag: localize('scaffoldViews.setLag', "Epochs Without Improvement Before Stopping"),
				min_delta: localize('scaffoldViews.setMinDelta', "Smallest Improvement Counted"),
				quit: localize('scaffoldViews.setQuit', "Rule for Stopping"),
				optimizer: localize('scaffoldViews.setOptimizer', "Optimiser"),
				lrate: localize('scaffoldViews.setLrate', "Learning Rate"),
				momentum: localize('scaffoldViews.setMomentum', "Momentum"),
				weight_decay: localize('scaffoldViews.setWeightDecay', "Weight Decay"),
				schedule: localize('scaffoldViews.setSchedule', "Schedule of the Learning Rate"),
				warmup: localize('scaffoldViews.setWarmup', "Warm-Up Steps"),
				step_size: localize('scaffoldViews.setStepSize', "Epochs per Step of the Schedule"),
				gamma: localize('scaffoldViews.setGamma', "Factor of Each Step of the Schedule"),
				rop_factor: localize('scaffoldViews.setRopFactor', "Factor When Accuracy Stops Improving"),
				rop_patience: localize('scaffoldViews.setRopPatience', "Epochs Without Improvement Before Lowering the Rate"),
				cos_t_max: localize('scaffoldViews.setCosTMax', "Epochs of the Cosine Schedule"),
				cos_min_lr: localize('scaffoldViews.setCosMinLr', "Lowest Rate of the Cosine Schedule"),
				freq: localize('scaffoldViews.setFreq', "Checks of Accuracy per Epoch"),
				pad: localize('scaffoldViews.setPad', "Padding Around Each Line (Pixels)"),
				freeze_backbone: localize('scaffoldViews.setFreezeBackbone', "Steps With Only the Last Layer Trained"),
			},
		},
		classesTitle: localize('scaffoldViews.classesTitle', "Kinds of Object"),
		rules: {
			status: localize('scaffoldViews.rulesStatus', "What {0} takes and gives, read from its file"),
			lineCut: localize('scaffoldViews.rulesLineCut', "Each line is cut out of the page along its outline and straightened along its baseline."),
			pageScaled: localize('scaffoldViews.rulesPageScaled', "Each page is scaled; the lines are then traced from the maps of the output and put in reading order."),
			labels: localize('scaffoldViews.rulesLabels', "At each point along the line, {0} outputs: the blank (no character) and {1} characters, the Model Character Set. The likeliest output at each point is kept, repeats and blanks dropped."),
			classes: localize('scaffoldViews.rulesClasses', "{0} maps of the page, one for each kind of object below."),
			pageBoxes: localize('scaffoldViews.rulesPageBoxes', "Each page is padded with black to a square and scaled; the lines are the boxes the network keeps that score above the threshold, put in reading order."),
			boxClasses: localize('scaffoldViews.rulesBoxClasses', "At each point of the page, at three scales, a box and a score for each of the {0} kinds of object below."),
		},
		textFileStatus: localize('scaffoldViews.textFileStatus', "{0}, word for word"),
		markdownStatus: localize('scaffoldViews.markdownStatus', "{0}, as a reader sees it, its formulas as their LaTeX source"),
		systemsText: {
			status: localize('scaffoldViews.systemsStatus', "{0} readings over the pages each shares with the benchmark"),
			statusLines: localize('scaffoldViews.systemsStatusLines', "{0} readings over the pages each shares with the benchmark; {1} on the same {2} lines of the benchmark"),
			reading: localize('scaffoldViews.systemsReading', "Reading"),
			pages: localize('scaffoldViews.systemsPages', "Pages"),
			lines: localize('scaffoldViews.systemsLinesCount', "Lines"),
			onLines: localize('scaffoldViews.systemsOnLines', "On the Same {0} Lines of the Benchmark"),
			truth: localize('scaffoldViews.systemsTruth', "Benchmark"),
			line: localize('scaffoldViews.systemsLine', "{0}: {1}, line {2}"),
		},
		trainingText: {
			training: localize('scaffoldViews.trainingRunning', "Training: {0} epochs so far, the best {1}, on {2} training lines and {3} validation lines"),
			finished: localize('scaffoldViews.trainingFinished', "Finished: {0} epochs, the best {1}, on {2} training lines and {3} validation lines"),
			failed: localize('scaffoldViews.trainingFailed', "Stopped by an error after {0} epochs: {1}"),
			stopped: localize('scaffoldViews.trainingStopped', "Stopped after {0} epochs, the best {1}, on {2} training lines and {3} validation lines"),
			best: localize('scaffoldViews.trainingBest', "The highlighted epoch is the best so far, the lowest character error rate on the validation lines: its model is the one kept."),
			skipped: localize('scaffoldViews.trainingSkipped', "{0} lines left out, without text or too wide for the model."),
			added: localize('scaffoldViews.trainingAdded', "Characters added to the model: {0}"),
			removed: localize('scaffoldViews.trainingRemoved', "Characters removed from the model: {0}"),
			layoutHead: [localize('scaffoldViews.trainingLayoutEpoch', "Epoch"), localize('scaffoldViews.trainingLayoutLoss', "Mean Loss"), localize('scaffoldViews.trainingMeanIu', "Mean IU"),
				localize('scaffoldViews.trainingPixelAccuracy', "Pixel Accuracy"), localize('scaffoldViews.trainingBaselineF1', "Baseline F1"),
				localize('scaffoldViews.trainingLayoutRate', "Learning Rate"), localize('scaffoldViews.trainingLayoutSeconds', "Seconds")],
			layoutTraining: localize('scaffoldViews.trainingLayoutRunning', "Training: {0} epochs so far, the best {1}, on {2} training pages and {3} validation pages"),
			layoutFinished: localize('scaffoldViews.trainingLayoutFinished', "Finished: {0} epochs, the best {1}, on {2} training pages and {3} validation pages"),
			layoutStopped: localize('scaffoldViews.trainingLayoutStopped', "Stopped after {0} epochs, the best {1}, on {2} training pages and {3} validation pages"),
			layoutBest: localize('scaffoldViews.trainingLayoutBest', "The highlighted epoch is the best so far, the highest mean IU on the validation pages: its model is the one kept."),
			regionHead: [localize('scaffoldViews.trainingRegionEpoch', "Epoch"), localize('scaffoldViews.trainingRegionLoss', "Mean Loss"), localize('scaffoldViews.trainingMap', "mAP"),
				localize('scaffoldViews.trainingMap50', "mAP50"), localize('scaffoldViews.trainingValidationLoss', "Validation Loss"),
				localize('scaffoldViews.trainingRegionRate', "Learning Rate"), localize('scaffoldViews.trainingRegionSeconds', "Seconds")],
			regionBest: localize('scaffoldViews.trainingRegionBest', "The highlighted epoch is the best so far, the highest mean average precision (mAP) on the validation pages: its model is the one kept."),
			addedClasses: localize('scaffoldViews.trainingAddedClasses', "Kinds added to the model: {0}"),
			removedClasses: localize('scaffoldViews.trainingRemovedClasses', "Kinds removed from the model: {0}"),
		},
		graphText: {
			status: localize('scaffoldViews.graphStatus', "{0} ONNX graphs of {1}, {2} nodes, read without their weights"),
			statusOne: localize('scaffoldViews.graphStatusOne', "The ONNX graph of {1}, {2} nodes, read without its weights"),
			network: localize('scaffoldViews.graphNetwork', "input of 3 \u00d7 {0} \u00d7 {1}, opset {2}, {3} nodes"),
			role: localize('scaffoldViews.graphRole', "Role"),
			operator: localize('scaffoldViews.graphOperator', "Operator"),
			nodes: localize('scaffoldViews.graphNodes', "Nodes, {0} px"),
			computes: localize('scaffoldViews.graphComputes', "What Seshat.jl Computes"),
			computed: localize('scaffoldViews.graphComputed', "\u2713 Seshat.jl computes every operator of these graphs, as the layers of {0}, which it computes in Julia: it does not run the graphs operator by operator."),
			unknown: localize('scaffoldViews.graphUnknown', "\u2717 Operators Seshat.jl does not compute: {0}. These graphs are not those of {1} as Seshat.jl reads them."),
			computedOne: localize('scaffoldViews.graphComputedOne', "\u2713 Seshat.jl computes every operator of this graph, as the layers of {0}, which it computes in Julia: it does not run the graph operator by operator."),
			unknownOne: localize('scaffoldViews.graphUnknownOne', "\u2717 Operators Seshat.jl does not compute: {0}. This graph is not that of {1} as Seshat.jl reads it."),
		},
		tensorsText: {
			status: localize('scaffoldViews.tensorsStatus', "{0} tensors, {1} numbers, in {2}"),
			lstm: localize('scaffoldViews.tensorsLstm', "Each direction of an LSTM keeps two biases, which are added together when it runs: so the numbers here are {0} more than the {1} weights of the layers."),
			all: localize('scaffoldViews.tensorsAll', "Each number is a 32-bit floating point number (F32)."),
		},
		groups: {
			aux: localize('scaffoldViews.groupAux', "Start or End of a Line"),
			_start_separator: localize('scaffoldViews.groupStart', "Start of a Line"),
			_end_separator: localize('scaffoldViews.groupEnd', "End of a Line"),
			baselines: localize('scaffoldViews.groupBaselines', "Line"),
			regions: localize('scaffoldViews.groupRegions', "Region"),
			boxes: localize('scaffoldViews.groupBoxes', "Box"),
			line_main: localize('scaffoldViews.groupLineMain', "Box of a Line of the Main Text"),
		},
		toplines: localize('scaffoldViews.toplines', "It traces each line along the top of its letters."),
		centrelines: localize('scaffoldViews.centrelines', "It traces each line through the middle of its letters."),
		baselines: localize('scaffoldViews.baselines', "It traces each line along the bottom of its letters (the baseline)."),
		bounding: localize('scaffoldViews.bounding', "The outline of each line stops at the edges of: {0}."),
		boxLines: localize('scaffoldViews.boxLines', "It finds each line as a box: the box is its outline, and its baseline is drawn along the foot of the box, or down its middle when the box is taller than wide, as a line of vertical writing."),
		pageSquareDetail: localize('scaffoldViews.pageSquareDetail', "padded to a square and scaled to {0} by {0} pixels, {1}"),
		pageInput: localize('scaffoldViews.pageInput', "Page Image"),
		pageInputDetail: localize('scaffoldViews.pageInputDetail', "scaled to {0} pixels high, any width, {1}"),
		output: localize('scaffoldViews.output', "Output"),
		segmenterOutputDetail: localize('scaffoldViews.segmenterOutputDetail', "how likely each kind of object is at each point of the page"),
		maps: localize('scaffoldViews.maps', "height {0}, {1} maps"),
		total: localize('scaffoldViews.total', "{0} weights in all."),
		weights: localize('scaffoldViews.weights', "{0} weights"),
		count: localize('scaffoldViews.count', "{0} of {1} labels shown."),
		characterCount: localize('scaffoldViews.characterCount', "{0} of {1} different characters, {2} in all."),
		alphabetFound: localize('scaffoldViews.alphabetFound', "The characters expected, from {0}"),
		input: localize('scaffoldViews.input', "Line Image"),
		inputDetail: localize('scaffoldViews.inputDetail', "{0} pixels high, any width, {1}"),
		grey: localize('scaffoldViews.grey', "in grey"),
		colour: localize('scaffoldViews.colour', "in colour"),
		convolution: localize('scaffoldViews.convolution', "Convolution"),
		convolutionDetail: localize('scaffoldViews.convolutionDetail', "looks for {1} patterns in each {0} patch"),
		groupnorm: localize('scaffoldViews.groupnorm', "Group Normalisation"),
		groupnormDetail: localize('scaffoldViews.groupnormDetail', "evens out the values, in {0} groups"),
		maxpool: localize('scaffoldViews.maxpool', "Max Pooling"),
		maxpoolDetail: localize('scaffoldViews.maxpoolDetail', "shrinks the image, keeping the strongest value of each {0} patch"),
		reshape: localize('scaffoldViews.reshape', "Reshape"),
		reshapeDetail: localize('scaffoldViews.reshapeDetail', "each column of the line becomes one list of numbers"),
		lstm: localize('scaffoldViews.lstm', "Horizontal Bidirectional LSTM"),
		lstmDetail: localize('scaffoldViews.lstmDetail', "reads along the line both ways, {0} units each way"),
		verticalLstm: localize('scaffoldViews.verticalLstm', "Vertical Bidirectional LSTM"),
		verticalLstmDetail: localize('scaffoldViews.verticalLstmDetail', "reads down the columns both ways, {0} units each way"),
		linear: localize('scaffoldViews.linear', "Output"),
		linearDetail: localize('scaffoldViews.linearDetail', "how likely each label is at each point along the line"),
		dropout: localize('scaffoldViews.dropout', "dropout {0}, in training only"),
		csp: localize('scaffoldViews.csp', "Stage of the Backbone"),
		cspDetail: localize('scaffoldViews.cspDetail', "halves the size of the page and looks for {0} patterns, through a CSP layer of {1} blocks"),
		cspSpp: localize('scaffoldViews.cspSpp', "with a spatial pyramid pooling, the largest values in windows of 5, 9 and 13"),
		cspAttention: localize('scaffoldViews.cspAttention', "with channel attention"),
		neck: localize('scaffoldViews.neck', "Neck"),
		neckDetail: localize('scaffoldViews.neckDetail', "passes what each of the {0} scales finds to the others, down and back up, {1} channels at each"),
		head: localize('scaffoldViews.head', "Head"),
		headDetail: localize('scaffoldViews.headDetail', "at each point of each scale (strides {0}), a score for each of {1} kinds of object and the four distances of a box"),
		selection: localize('scaffoldViews.selection', "Selection of the Boxes"),
		selectionDetail: localize('scaffoldViews.selectionDetail', "the {0} best points, a box dropped that overlaps a better one by more than {1} of their union, {2} kept at most; the lines are those that score above {3}"),
		short: {
			input: localize('scaffoldViews.shortInput', "Input"),
			convolution: localize('scaffoldViews.shortConvolution', "Conv"),
			groupnorm: localize('scaffoldViews.shortGroupnorm', "Norm"),
			maxpool: localize('scaffoldViews.shortMaxpool', "Pool"),
			reshape: localize('scaffoldViews.shortReshape', "Reshape"),
			lstm: localize('scaffoldViews.shortLstm', "BiLSTM \u2194"),
			verticalLstm: localize('scaffoldViews.shortVerticalLstm', "BiLSTM \u2195"),
			linear: localize('scaffoldViews.shortLinear', "Output"),
			csp: localize('scaffoldViews.shortCsp', "Stage"),
			neck: localize('scaffoldViews.shortNeck', "Neck"),
			head: localize('scaffoldViews.shortHead', "Head"),
			selection: localize('scaffoldViews.shortSelection', "Boxes"),
		},
		shape: localize('scaffoldViews.shape', "height {0}, {1} channels"),
		features: localize('scaffoldViews.features', "{0} features"),
		labels: localize('scaffoldViews.labels', "{0} labels"),
		width: localize('scaffoldViews.width', "width ÷ {0}"),
		blank: localize('scaffoldViews.blank', "blank: no character"),
		endOfLine: localize('scaffoldViews.endOfLine', "end: the end of the line"),
		space: localize('scaffoldViews.space', "a space"),
		compared: localize('scaffoldViews.compared', "Issues: {0} of the letters, {1} of the words, over {2} pages, in {3}"),
		comparedCounts: localize('scaffoldViews.comparedCounts', "Issues: {0} of the letters ({4} of {5}), {1} of the words ({6} of {7}), over {2} pages, in {3}"),
		comparedLeftOut: localize('scaffoldViews.comparedLeftOut', "Left out: {0}, only {1} of its {2} lines transcribed in the benchmark transcription"),
		comparedPage: localize('scaffoldViews.comparedPage', "Issues: {0} of the letters, {1} of the words"),
		comparedPageCounts: localize('scaffoldViews.comparedPageCounts', "Issues: {0} of the letters ({2} of {3}), {1} of the words ({4} of {5})"),
		compareRead: localize('scaffoldViews.compareRead', "Text Read"),
		compareTruth: localize('scaffoldViews.compareTruth', "Benchmark Transcription"),
		compareReadDiff: localize('scaffoldViews.compareReadDiff', "Not in the benchmark transcription: misread, or read where there is nothing"),
		compareTruthDiff: localize('scaffoldViews.compareTruthDiff', "Missing from the text read: misread, or not read"),
		noRate: localize('scaffoldViews.noRate', "none"),
		kinds: {
			blank: localize('scaffoldViews.kindBlank', "Blank"),
			end: localize('scaffoldViews.kindEnd', "End of the Line"),
			latin: localize('scaffoldViews.kindLatin', "Latin Letter"),
			letter: localize('scaffoldViews.kindLetter', "Other Letter"),
			mark: localize('scaffoldViews.kindMark', "Accent or Mark"),
			digit: localize('scaffoldViews.kindDigit', "Digit"),
			sign: localize('scaffoldViews.kindSign', "Punctuation or Sign"),
		},
	}).replace(/</g, '\\u003c');
	return `
		var VIEW_TEXT = ${text};
		var SVG_NS = 'http://www.w3.org/2000/svg';
		${sortHeadingsScript()}

		// ── Windows: a tab shows its pane, a button fills the panel or restores, another hides the window and leaves one that shows it ──
		var detailTip = document.createElement('div');
		detailTip.className = 'detail-tip';
		detailTip.setAttribute('role', 'tooltip');
		detailTip.hidden = true;
		document.body.appendChild(detailTip);
		var detailTipFor = null;
		// The tooltip of 'button' under it, kept inside the page
		function showDetailTip(button) {
			detailTipFor = button;
			detailTip.textContent = button.dataset.tip;
			detailTip.hidden = false;
			var rect = button.getBoundingClientRect();
			var width = detailTip.offsetWidth;
			detailTip.style.left = Math.max(4, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 4)) + 'px';
			detailTip.style.top = (rect.bottom + 4 + detailTip.offsetHeight > window.innerHeight ? rect.top - detailTip.offsetHeight - 4 : rect.bottom + 4) + 'px';
		}
		function hideDetailTip() {
			detailTipFor = null;
			detailTip.hidden = true;
		}
		document.addEventListener('mouseover', function(event) {
			var button = event.target.closest ? event.target.closest('.detail-bar [data-tip]') : null;
			if (button !== detailTipFor) { if (button) { showDetailTip(button); } else { hideDetailTip(); } }
		});
		document.addEventListener('scroll', hideDetailTip, true);
		// Minimises a window to its bar, or restores it; a window maximised is first restored to its size
		function detailMinimise(win, on) {
			if (on && win.classList.contains('maximised')) { detailMaximise(win, false); }
			win.classList.toggle('minimised', on);
			var button = win.querySelector('.detail-min');
			if (!button) { return; }
			button.setAttribute('aria-pressed', on ? 'true' : 'false');
			button.dataset.tip = on ? button.dataset.tipRestore || VIEW_TEXT.unminimise : button.dataset.tipMinimise || VIEW_TEXT.minimise;
			button.setAttribute('aria-label', button.dataset.tip);
			if (detailTipFor === button) { showDetailTip(button); }
		}
		function detailMaximise(win, on) {
			if (on && win.classList.contains('minimised')) { detailMinimise(win, false); }
			win.classList.toggle('maximised', on);
			var button = win.querySelector('.detail-max');
			button.setAttribute('aria-pressed', on ? 'true' : 'false');
			button.dataset.tip = on ? VIEW_TEXT.restore : VIEW_TEXT.maximise;
			button.setAttribute('aria-label', button.dataset.tip);
			if (detailTipFor === button) { showDetailTip(button); }
			document.body.classList.toggle('detail-maximised', !!document.querySelector('.detail-window.maximised'));
		}
		// Hides a window, or shows it again
		function detailHide(win, hidden) {
			if (hidden && win.classList.contains('maximised')) { detailMaximise(win, false); }
			hideDetailTip();
			win.hidden = hidden;
		}
		// The windows hidden in 'host' shown again: those of a file input when OK takes a file, those of a step when it runs
		function detailShowIn(host) {
			if (!host) { return; }
			host.querySelectorAll('.detail-window[hidden]').forEach(function(win) { detailHide(win, false); });
		}
		document.addEventListener('click', function(event) {
			var run = event.target.closest ? event.target.closest('[data-step-act="juliaRepl"]') : null;
			if (run) { detailShowIn(run.closest('.step-pane')); }
		});
		document.querySelectorAll('.detail-window').forEach(function(win) {
			var maximise = win.querySelector('.detail-max');
			if (maximise) { maximise.addEventListener('click', function() { detailMaximise(win, !win.classList.contains('maximised')); }); }
			var minimise = win.querySelector('.detail-min');
			if (minimise) { minimise.addEventListener('click', function() { detailMinimise(win, !win.classList.contains('minimised')); }); }
			var hide = win.querySelector('.detail-hide');
			if (hide) { hide.addEventListener('click', function() { detailHide(win, true); }); }
			win.querySelectorAll('.detail-tab').forEach(function(tab) {
				tab.addEventListener('click', function() {
					win.querySelectorAll('.detail-tab').forEach(function(other) { other.setAttribute('aria-selected', other === tab ? 'true' : 'false'); });
					win.querySelectorAll('.detail-body [data-pane]').forEach(function(pane) { pane.hidden = pane.dataset.pane !== tab.dataset.tab; });
				});
			});
		});

		// ── Pages: the files a file input took, one or the pages of a folder, and the page its windows show ──
		// filePages[id] = { taken: the input's value when taken, pages: [{ path, name, image }], at: the page shown }
		var filePages = {};
		// The pages of input 'id', while its value is the one taken
		function pagesOf(id) {
			var taken = filePages[id];
			return taken && taken.taken === inputRaw(id) ? taken : null;
		}
		// The input whose pages a window shows: a preview's own, or the first a view's file names that has pages
		function pagerInput(host) {
			if (host.dataset.filePreview) { return host.dataset.filePreview; }
			var found = '';
			(host.dataset.file || '').replace(/[{][{]([\\w-]+)(:stem|:dir|:name)?[}][}]/g, function(_, id) {
				if (!found && pagesOf(id)) { found = id; }
				return '';
			});
			return found;
		}
		// Each page switcher shows the page shown of its input, hidden while there is one page
		function updatePagers() {
			document.querySelectorAll('.view-pager').forEach(function(pager) {
				var host = pager.closest('.step-view, .file-preview');
				var id = host ? pagerInput(host) : '';
				var taken = id ? pagesOf(id) : null;
				pager.hidden = !taken || taken.pages.length < 2;
				if (pager.hidden) { return; }
				pager.dataset.input = id;
				var list = pager.querySelector('.pager-list');
				var names = taken.pages.map(function(page) { return page.path; }).join('|');
				if (list.dataset.names !== names) {
					list.dataset.names = names;
					list.textContent = '';
					taken.pages.forEach(function(page, index) {
						var option = document.createElement('option');
						option.value = String(index);
						option.textContent = fillText(VIEW_TEXT.pageOf, { '0': String(index + 1), '1': String(taken.pages.length) });
						list.appendChild(option);
					});
				}
				list.value = String(taken.at);
				// The tooltip of the page shown names its file
				list.dataset.tip = taken.pages[taken.at].name;
				if (detailTipFor === list) { showDetailTip(list); }
				pager.querySelector('.pager-previous').disabled = taken.at === 0;
				pager.querySelector('.pager-next').disabled = taken.at === taken.pages.length - 1;
			});
		}
		// Shows page 'at' of input 'id' in all its windows: its preview, and the views of the files of that page
		function showPage(id, at) {
			var taken = pagesOf(id);
			if (!taken || at < 0 || at >= taken.pages.length) { return; }
			taken.at = at;
			updatePagers();
			if (taken.pages[at].image) { filePreview(id, taken.pages[at].image); }
			refreshStepViews();
			// A comparison holds all its pages: the one shown is drawn again from it
			stepViewBoxes.forEach(function(view) {
				if (view.dataset.kind === 'textCompare') { renderCompare(view); }
			});
		}
		document.querySelectorAll('.view-pager').forEach(function(pager) {
			pager.querySelector('.pager-previous').addEventListener('click', function() {
				var taken = pagesOf(pager.dataset.input);
				if (taken) { showPage(pager.dataset.input, taken.at - 1); }
			});
			pager.querySelector('.pager-next').addEventListener('click', function() {
				var taken = pagesOf(pager.dataset.input);
				if (taken) { showPage(pager.dataset.input, taken.at + 1); }
			});
			pager.querySelector('.pager-list').addEventListener('change', function(event) { showPage(pager.dataset.input, Number(event.target.value)); });
		});

		// ── File inputs: OK takes the path written, Choose... the file picked; the handler answers with fileTaken ──
		// The file inputs whose step runs once the file asked for is taken (okRuns), by their ids
		var runWhenTaken = {};
		function takeFile(id, run) {
			runWhenTaken[id] = !!run;
			var field = document.getElementById('in-' + id);
			vscode.postMessage({ command: 'takeFile', input: id, value: field ? field.value.trim() : '' });
		}
		function fileStatus(id, message, missing) {
			var status = document.querySelector('[data-file-status="' + id + '"]');
			if (!status) { return; }
			status.textContent = message || '';
			status.classList.toggle('missing', !!missing);
		}
		// A status line from 'message', its {0} and {1} filled from 'values', those of 'names' (file names) in yellow
		function fillStatus(status, message, values, names) {
			status.textContent = '';
			var parts = (message || '').split('{');
			status.appendChild(document.createTextNode(parts[0]));
			for (var i = 1; i < parts.length; i++) {
				var key = parts[i].charAt(0);
				if (parts[i].charAt(1) !== '}' || !(key in values)) {
					status.appendChild(document.createTextNode('{' + parts[i]));
					continue;
				}
				if (names.indexOf(key) >= 0) {
					var name = document.createElement('span');
					name.className = 'view-filename';
					name.textContent = values[key];
					status.appendChild(name);
				} else {
					status.appendChild(document.createTextNode(values[key]));
				}
				status.appendChild(document.createTextNode(parts[i].slice(2)));
			}
		}
		function filePreview(id, image) {
			var preview = document.querySelector('[data-file-preview="' + id + '"]');
			if (!preview) { return; }
			var img = preview.querySelector('img');
			if (!image) {
				preview.hidden = true;
				img.removeAttribute('src');
				preview.querySelector('.view-image-wrap').classList.remove('has-image');
				lensSwitch(preview, false);
				return;
			}
			img.onload = function() {
				preview.hidden = false;
				// The frame takes the image's proportions, and a click on it brings the magnifying glass
				preview.querySelector('.view-frame').style.setProperty('--aspect', String(img.naturalWidth / img.naturalHeight));
				preview.querySelector('.view-image-wrap').classList.add('has-image');
			};
			img.onerror = function() { preview.hidden = true; };
			// The same file written again is loaded again
			img.setAttribute('src', image + (image.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now());
		}
		document.querySelectorAll('.file-ok-btn').forEach(function(button) {
			button.addEventListener('click', function() { takeFile(button.dataset.input, button.dataset.okRuns === 'true'); });
		});
		// ── Typed characters: OK counts them, in NFD as the step's code does, spaces left out ──
		function takeTyped(id) {
			var characters = Array.from(inputRaw(id).normalize('NFD')).filter(function(character) { return !/\\s/.test(character); });
			fileStatus(id, fillText(VIEW_TEXT.typed, { '0': String(new Set(characters).size), '1': String(characters.length) }), false);
		}
		document.querySelectorAll('.typed-ok-btn').forEach(function(button) {
			button.addEventListener('click', function() { takeTyped(button.dataset.input); });
		});
		document.querySelectorAll('[data-typed-input]').forEach(function(field) {
			field.addEventListener('keydown', function(event) {
				if (event.key === 'Enter') { event.preventDefault(); takeTyped(field.dataset.typedInput); }
			});
			field.addEventListener('input', function() { fileStatus(field.dataset.typedInput, '', false); });
		});
		// ── A text with OK that runs its step: OK, or Enter, clicks the triangle of the step's code ──
		function runStepOf(element) {
			var pane = element.closest('.step-pane');
			var run = pane ? pane.querySelector('[data-step-act="juliaRepl"]') : null;
			if (run) { run.click(); }
		}
		document.querySelectorAll('.run-ok-btn').forEach(function(button) {
			button.addEventListener('click', function() { runStepOf(button); });
		});
		document.querySelectorAll('[data-run-input]').forEach(function(field) {
			field.addEventListener('keydown', function(event) {
				if (event.key === 'Enter') { event.preventDefault(); runStepOf(field); }
			});
		});
		// A button after Choose... that runs a command of Pollis, which the handler runs only when the panel declares it
		document.querySelectorAll('.command-btn').forEach(function(button) {
			button.addEventListener('click', function() {
				vscode.postMessage({ command: 'runCommand', id: button.dataset.command, args: button.dataset.args || '' });
			});
		});
		document.querySelectorAll('.choose-file-btn').forEach(function(button) {
			button.addEventListener('click', function() {
				runWhenTaken[button.dataset.input] = button.dataset.okRuns === 'true';
				vscode.postMessage({ command: 'chooseFile', input: button.dataset.input, value: inputRaw(button.dataset.input), folder: button.dataset.folder === 'true' });
			});
		});
		document.querySelectorAll('[data-file-input]').forEach(function(field) {
			field.addEventListener('keydown', function(event) {
				if (event.key === 'Enter') { takeFile(field.dataset.fileInput, field.dataset.okRuns === 'true'); }
			});
			// A path being written is not the one shown under it
			field.addEventListener('input', function() {
				runWhenTaken[field.dataset.fileInput] = false;
				fileStatus(field.dataset.fileInput, '', false);
				filePreview(field.dataset.fileInput, '');
			});
		});

		// ── Views: the files they draw, sent to the handler whenever their paths change ──
		var stepViewBoxes = Array.prototype.slice.call(document.querySelectorAll('.step-view'));
		var stepViewsSent = '';
		var stepViewsTimer = null;
		// A view's path: {{id}} the input's value, or the page shown of the pages it took, {{id:stem}} that value without
		// its last extension, {{id:dir}} its folder, {{id:name}} its file name without its last extension
		function viewPath(template) {
			return template.replace(/[{][{]([\\w-]+)(:stem|:dir|:name)?[}][}]/g, function(_, id, filter) {
				var taken = pagesOf(id);
				var value = taken ? taken.pages[taken.at].path : inputRaw(id);
				return filter === ':stem' ? value.replace(/[.][^./\\\\]*$/, '') : filter === ':dir' ? value.replace(/[\\/\\\\][^/\\\\]*$/, '')
					: filter === ':name' ? value.replace(/^.*[\\/\\\\]/, '').replace(/[.][^.]*$/, '') : value;
			});
		}
		function sendStepViews() {
			var views = [];
			stepViewBoxes.forEach(function(view) {
				if (!view.hidden) { views.push({ key: view.dataset.view, kind: view.dataset.kind, file: viewPath(view.dataset.file) }); }
			});
			var sent = JSON.stringify(views);
			if (sent !== stepViewsSent) {
				stepViewsSent = sent;
				vscode.postMessage({ command: 'stepViews', views: views });
			}
		}
		function refreshStepViews() {
			stepViewBoxes.forEach(function(view) { view.hidden = !whenHolds(view); });
			updatePagers();
			clearTimeout(stepViewsTimer);
			stepViewsTimer = setTimeout(sendStepViews, 300);
		}
		// Scrolls 'box' the least that shows the whole of 'rect' (a client rectangle of something inside it)
		function revealInBox(box, rect) {
			var shown = box.getBoundingClientRect();
			if (rect.top < shown.top) {
				box.scrollTop -= shown.top - rect.top + 8;
			} else if (rect.bottom > shown.bottom) {
				box.scrollTop += Math.min(rect.bottom - shown.bottom + 8, rect.top - shown.top - 8);
			}
		}
		// Links line 'index' of the text and its outline on the image; 'reveal' is the side scrolled to show it, the one
		// not pointed to: 'lines' when an outline is pointed to, 'image' when a line of the text is
		function viewHighlight(view, index, on, reveal) {
			var item = view.querySelector('.view-lines li[data-index="' + index + '"]');
			var polygon = view.querySelector('svg polygon[data-index="' + index + '"]');
			if (item) { item.classList.toggle('on', on); }
			if (polygon) { polygon.classList.toggle('on', on); }
			if (on && reveal === 'lines' && item) { revealInBox(view.querySelector('.view-lines-box'), item.getBoundingClientRect()); }
			if (on && reveal === 'image' && polygon) { revealInBox(view.querySelector('.view-image'), polygon.getBoundingClientRect()); }
			linesFrame(view, on ? item : null);
			lensFill(view);
		}
		// The blue frame of the line pointed to: it moves to the next line pointed to, and goes a moment after none is
		function linesFrame(view, item) {
			var frame = view.querySelector('.view-lines-frame');
			if (!frame) { return; }
			clearTimeout(view.linesFrameTimer);
			if (!item) {
				view.linesFrameTimer = setTimeout(function() { frame.hidden = true; }, 150);
				return;
			}
			frame.style.left = (item.offsetLeft - 2) + 'px';
			frame.style.width = (item.offsetWidth + 4) + 'px';
			frame.style.top = (item.offsetTop - 1) + 'px';
			frame.style.height = (item.offsetHeight + 2) + 'px';
			frame.hidden = false;
		}
		// The magnifying glass, while its button is on: a copy of the page image and of its lines, view.lensZoom times
		// larger (2 to 6, 3 at first, changed by the scroll wheel), moved under the pointer
		var LENS_RADIUS = 110;
		function lensFill(view) {
			var frame = view.querySelector('.view-frame');
			var lens = frame.querySelector('.view-lens');
			if (lens.hidden) { return; }
			var inner = lens.querySelector('.view-lens-inner');
			inner.textContent = '';
			inner.appendChild(frame.querySelector('img').cloneNode(false));
			var lines = frame.querySelector('svg');
			if (lines) { inner.appendChild(lines.cloneNode(true)); }
		}
		function lensMove(view, event) {
			var frame = view.querySelector('.view-frame');
			var lens = frame.querySelector('.view-lens');
			var rect = frame.getBoundingClientRect();
			var x = event.clientX - rect.left;
			var y = event.clientY - rect.top;
			if (!view.lensOn || !frame.querySelector('img').naturalWidth || x < 0 || y < 0 || x > rect.width || y > rect.height) {
				lens.hidden = true;
				return;
			}
			if (lens.hidden) {
				lens.hidden = false;
				lensFill(view);
			}
			var zoom = view.lensZoom;
			var inner = lens.querySelector('.view-lens-inner');
			inner.style.width = (rect.width * zoom) + 'px';
			inner.style.height = (rect.height * zoom) + 'px';
			inner.style.left = (LENS_RADIUS - x * zoom) + 'px';
			inner.style.top = (LENS_RADIUS - y * zoom) + 'px';
			lens.style.left = (event.clientX - LENS_RADIUS) + 'px';
			lens.style.top = (event.clientY - LENS_RADIUS) + 'px';
		}
		function lensSwitch(view, on) {
			view.lensOn = on;
			var button = view.querySelector('.view-lens-btn');
			button.setAttribute('aria-pressed', on ? 'true' : 'false');
			button.dataset.tip = on ? VIEW_TEXT.lensOff : VIEW_TEXT.lensOn;
			button.setAttribute('aria-label', button.dataset.tip);
			if (detailTipFor === button) { showDetailTip(button); }
			view.querySelector('.view-image-wrap').classList.toggle('lens-on', on);
			if (!on) { view.querySelector('.view-lens').hidden = true; }
		}
		// The windows with a magnifying glass: the step views of images, and the previews of image file inputs
		var lensHosts = stepViewBoxes.concat(Array.prototype.slice.call(document.querySelectorAll('.file-preview')));
		lensHosts.forEach(function(view) {
			var frame = view.querySelector('.view-frame');
			if (!frame) { return; }
			view.lensOn = false;
			view.lensZoom = 3;
			view.querySelector('.view-lens-btn').addEventListener('click', function() { lensSwitch(view, !view.lensOn); });
			// A click on the page image brings the lens under the pointer; a click on the lens takes it away
			frame.addEventListener('click', function(event) {
				if (!frame.querySelector('img').naturalWidth) { return; }
				lensSwitch(view, !view.lensOn);
				lensMove(view, event);
			});
			frame.addEventListener('mousemove', function(event) { lensMove(view, event); });
			frame.addEventListener('mouseleave', function() { frame.querySelector('.view-lens').hidden = true; });
			// While the lens is on, the scroll wheel zooms it in and out instead of scrolling the image
			frame.addEventListener('wheel', function(event) {
				if (!view.lensOn) { return; }
				event.preventDefault();
				view.lensZoom = Math.min(6, Math.max(2, view.lensZoom + (event.deltaY < 0 ? 0.5 : -0.5)));
				lensMove(view, event);
			}, { passive: false });
		});
		// The magnifying glass of a table, a list or a diagram, while its button is on: a copy of what the window's box
		// shows, scrolled or not, win.lensZoom times larger (1.5 to 5, 2.5 at first, changed by the scroll wheel), moved under
		// the pointer; copied again when the box is drawn again
		var lensWindows = Array.prototype.slice.call(document.querySelectorAll('.lens-window'));
		// The box the lens is over: a table's, a list's or a diagram's, the pane of a model's layers shown, its list or
		// diagram, or the text read beside the authoritative transcription
		function lensBox(win) {
			return win.querySelector('.model-table-box, .architecture-scroll, .zip-scroll, .compare-pages, .model-pane:not([hidden]) > .model-layers, .model-pane:not([hidden]) > .model-diagram');
		}
		function contentLensFill(win) {
			var lens = win.querySelector('.content-lens');
			if (!win.lensOn || lens.hidden) { return; }
			var box = lensBox(win);
			var inner = lens.querySelector('.content-lens-inner');
			var copy = box.cloneNode(true);
			copy.querySelectorAll('.stickyHead').forEach(function(table) { table.classList.remove('stickyHead'); });
			copy.style.width = box.clientWidth + 'px';
			// A diagram keeps the size it is drawn at, its drawing scaled to it
			if (box.tagName.toLowerCase() === 'svg') { copy.style.height = box.clientHeight + 'px'; }
			inner.textContent = '';
			inner.appendChild(copy);
		}
		function contentLensMove(win, event) {
			var lens = win.querySelector('.content-lens');
			var box = lensBox(win);
			var rect = box.getBoundingClientRect();
			if (!win.lensOn || event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
				lens.hidden = true;
				return;
			}
			if (lens.hidden) {
				lens.hidden = false;
				contentLensFill(win);
			}
			var inner = lens.querySelector('.content-lens-inner');
			inner.style.transform = 'scale(' + win.lensZoom + ')';
			inner.style.left = (LENS_RADIUS - (event.clientX - rect.left + box.scrollLeft) * win.lensZoom) + 'px';
			inner.style.top = (LENS_RADIUS - (event.clientY - rect.top + box.scrollTop) * win.lensZoom) + 'px';
			lens.style.left = (event.clientX - LENS_RADIUS) + 'px';
			lens.style.top = (event.clientY - LENS_RADIUS) + 'px';
		}
		function contentLensSwitch(win, on) {
			win.lensOn = on;
			var button = win.querySelector('.content-lens-btn');
			button.setAttribute('aria-pressed', on ? 'true' : 'false');
			button.dataset.tip = on ? VIEW_TEXT.lensOff : VIEW_TEXT.lensOn;
			button.setAttribute('aria-label', button.dataset.tip);
			if (detailTipFor === button) { showDetailTip(button); }
			win.classList.toggle('lens-on', on);
			if (!on) { win.querySelector('.content-lens').hidden = true; }
		}
		lensWindows.forEach(function(win) {
			var box = win.querySelector('.detail-body');
			win.lensOn = false;
			win.lensZoom = 2.5;
			win.querySelector('.content-lens-btn').addEventListener('click', function() { contentLensSwitch(win, !win.lensOn); });
			box.addEventListener('mousemove', function(event) { contentLensMove(win, event); });
			box.addEventListener('mouseleave', function() { win.querySelector('.content-lens').hidden = true; });
			// Another tab shows another box: the lens is copied again when it next shows
			win.querySelectorAll('.detail-tab').forEach(function(tab) { tab.addEventListener('click', function() { win.querySelector('.content-lens').hidden = true; }); });
			// While the lens is on, the scroll wheel zooms it in and out instead of scrolling the box
			box.addEventListener('wheel', function(event) {
				if (!win.lensOn) { return; }
				event.preventDefault();
				win.lensZoom = Math.min(5, Math.max(1.5, win.lensZoom + (event.deltaY < 0 ? 0.5 : -0.5)));
				contentLensMove(win, event);
			}, { passive: false });
		});
		// Esc takes the lens away
		document.addEventListener('keydown', function(event) {
			if (event.key === 'Escape') {
				lensHosts.forEach(function(view) { if (view.lensOn) { lensSwitch(view, false); } });
				lensWindows.forEach(function(win) { if (win.lensOn) { contentLensSwitch(win, false); } });
			}
		});
		function points(list) { return list.map(function(p) { return p[0] + ',' + p[1]; }).join(' '); }
		// The outlines (and, for a layout, the baselines) on the image, once it has loaded
		function drawView(view) {
			var img = view.querySelector('.view-frame img');
			var svg = view.querySelector('.view-frame svg');
			svg.textContent = '';
			var data = view.viewData;
			// The pointer says that a click magnifies only when there is an image to magnify
			view.querySelector('.view-image-wrap').classList.toggle('has-image', !!img.naturalWidth);
			if (!img.naturalWidth) { lensSwitch(view, false); }
			if (!img.naturalWidth || !data) { return; }
			svg.setAttribute('viewBox', '0 0 ' + img.naturalWidth + ' ' + img.naturalHeight);
			// The regions of a layout, under its lines: dashed, each numbered in the file's order with its kind
			var labelSize = Math.max(12, Math.round(img.naturalHeight / 70));
			(view.dataset.kind === 'layout' ? data.regions || [] : []).forEach(function(region, index) {
				if (!region.outline || !region.outline.length) { return; }
				var polygon = document.createElementNS(SVG_NS, 'polygon');
				polygon.setAttribute('points', points(region.outline));
				polygon.setAttribute('class', 'view-region');
				svg.appendChild(polygon);
				var left = region.outline.reduce(function(a, p) { return p[1] + p[0] < a[1] + a[0] ? p : a; });
				var label = document.createElementNS(SVG_NS, 'text');
				label.setAttribute('class', 'view-region-label');
				label.setAttribute('x', String(left[0] + 4));
				label.setAttribute('y', String(left[1] + labelSize + 2));
				label.setAttribute('font-size', String(labelSize));
				label.textContent = (index + 1) + (region.kind ? ' ' + region.kind : '');
				svg.appendChild(label);
			});
			(data.shapes || []).forEach(function(shape, index) {
				if (shape.outline && shape.outline.length) {
					var polygon = document.createElementNS(SVG_NS, 'polygon');
					polygon.setAttribute('points', points(shape.outline));
					polygon.dataset.index = String(index);
					if (view.dataset.kind === 'lineText') {
						polygon.addEventListener('mouseenter', function() { viewHighlight(view, index, true, 'lines'); });
						polygon.addEventListener('mouseleave', function() { viewHighlight(view, index, false, null); });
					}
					svg.appendChild(polygon);
				}
				if (shape.baseline && shape.baseline.length && view.dataset.kind === 'layout') {
					var line = document.createElementNS(SVG_NS, 'polyline');
					line.setAttribute('points', points(shape.baseline));
					svg.appendChild(line);
				}
			});
			lensFill(view);
		}
		// ── A model's window: its layers one after the other, and its character set ──
		function fillText(template, values) {
			return template.replace(/[{](\\d)[}]/g, function(_, key) { return key in values ? String(values[key]) : '{' + key + '}'; });
		}
		function numberText(n) { return typeof n === 'number' ? n.toLocaleString() : '?'; }
		function sizeText(pair) { return Array.isArray(pair) ? pair.join('\u00d7') : '?'; }
		// The block of a layer: its name and what it computes, the shape of what it gives on the right
		function layerBlock(kind, name, detail, shape, weights) {
			var block = document.createElement('div');
			block.className = 'layer-block kind-' + kind;
			var title = document.createElement('div');
			title.className = 'layer-name';
			title.textContent = name;
			var text = document.createElement('div');
			text.className = 'layer-detail';
			text.textContent = detail;
			var right = document.createElement('div');
			right.className = 'layer-shape';
			right.textContent = shape;
			block.append(title, right, text);
			if (weights) { block.title = fillText(VIEW_TEXT.weights, { '0': numberText(weights) }); }
			return block;
		}
		function isSegmenter(model) { return model.modelType === 'segmentation'; }
		// A segmentation model's last layer, a convolution of 1 by 1, is its output, coloured and named as a recognition model's
		function isSegmenterOutput(model, layer) {
			return isSegmenter(model) && layer.kind === 'convolution' && layer === model.layers.filter(function(l) { return l.kind !== 'dropout'; }).pop();
		}
		function layerShape(output, kind, model) {
			if (!output) { return ''; }
			var text = kind === 'linear' ? (isSegmenter(model) ? fillText(VIEW_TEXT.maps, { '0': output.height, '1': output.channels }) : fillText(VIEW_TEXT.labels, { '0': output.channels }))
				: output.height === 1 ? fillText(VIEW_TEXT.features, { '0': output.channels })
				: fillText(VIEW_TEXT.shape, { '0': output.height, '1': output.channels });
			return output.width_divisor > 1 ? text + ', ' + fillText(VIEW_TEXT.width, { '0': output.width_divisor }) : text;
		}
		// The kind a layer is coloured and named by, its name, its detail and its short name in the diagram
		function layerDescription(layer, model) {
			if (isSegmenterOutput(model, layer)) { return { kind: 'linear', name: VIEW_TEXT.output, detail: fillText(VIEW_TEXT.convolutionDetail, { '0': sizeText(layer.kernel), '1': layer.filters }) + ': ' + VIEW_TEXT.segmenterOutputDetail, short: VIEW_TEXT.short.linear }; }
			var described = function(name, detail) { return { kind: layer.kind, name: name, detail: detail, short: VIEW_TEXT.short[layer.kind] || String(layer.kind || '') }; };
			switch (layer.kind) {
				case 'convolution': return described(VIEW_TEXT.convolution, fillText(VIEW_TEXT.convolutionDetail, { '0': sizeText(layer.kernel), '1': layer.filters }) + (layer.activation && layer.activation !== 'linear' ? ', ' + (layer.activation === 'relu' ? 'ReLU' : layer.activation) : ''));
				case 'groupnorm': return described(VIEW_TEXT.groupnorm, fillText(VIEW_TEXT.groupnormDetail, { '0': layer.groups }));
				case 'maxpool': return described(VIEW_TEXT.maxpool, fillText(VIEW_TEXT.maxpoolDetail, { '0': sizeText(layer.window) }));
				case 'reshape': return described(VIEW_TEXT.reshape, VIEW_TEXT.reshapeDetail);
				case 'lstm': return layer.vertical
					? { kind: 'lstm', name: VIEW_TEXT.verticalLstm, detail: fillText(VIEW_TEXT.verticalLstmDetail, { '0': layer.units }), short: VIEW_TEXT.short.verticalLstm }
					: described(VIEW_TEXT.lstm, fillText(VIEW_TEXT.lstmDetail, { '0': layer.units }));
				case 'linear': return described(VIEW_TEXT.linear, VIEW_TEXT.linearDetail);
				// The parts of an RTMDet network, which finds lines as boxes
				case 'csp': return described(VIEW_TEXT.csp, [fillText(VIEW_TEXT.cspDetail, { '0': layer.filters, '1': layer.blocks })].concat(layer.spp ? [VIEW_TEXT.cspSpp] : [], layer.attention ? [VIEW_TEXT.cspAttention] : []).join(', '));
				case 'neck': return described(VIEW_TEXT.neck, fillText(VIEW_TEXT.neckDetail, { '0': layer.scales, '1': layer.filters }));
				case 'head': return described(VIEW_TEXT.head, fillText(VIEW_TEXT.headDetail, { '0': (layer.strides || []).join(', '), '1': layer.classes }));
				case 'selection': return described(VIEW_TEXT.selection, fillText(VIEW_TEXT.selectionDetail, { '0': numberText(layer.pre_top), '1': layer.iou, '2': layer.keep, '3': layer.threshold }));
				default: return described(String(layer.kind || ''), '');
			}
		}
		// The input: a line image for a recognition model, the page scaled for a segmentation model
		function inputDescription(model) {
			var input = model.input || {};
			var colour = input.channels === 3 ? VIEW_TEXT.colour : VIEW_TEXT.grey;
			return isSegmenter(model)
				? [VIEW_TEXT.pageInput, fillText(input.side ? VIEW_TEXT.pageSquareDetail : VIEW_TEXT.pageInputDetail, { '0': input.side || input.height, '1': colour })]
				: [VIEW_TEXT.input, fillText(VIEW_TEXT.inputDetail, { '0': input.height, '1': colour })];
		}
		function renderLayers(view, model) {
			var box = view.querySelector('.model-layers');
			box.textContent = '';
			var input = inputDescription(model);
			var last = layerBlock('input', input[0], input[1], '', 0);
			box.appendChild(last);
			model.layers.forEach(function(layer) {
				// A dropout is a tag on the layer before it, as it changes nothing when the model reads
				if (layer.kind === 'dropout') {
					var tag = document.createElement('span');
					tag.className = 'layer-tag';
					tag.textContent = fillText(VIEW_TEXT.dropout, { '0': layer.probability });
					last.querySelector('.layer-name').appendChild(tag);
					return;
				}
				var arrow = document.createElement('div');
				arrow.className = 'layer-arrow';
				box.appendChild(arrow);
				var description = layerDescription(layer, model);
				last = layerBlock(description.kind, description.name, description.detail, layerShape(layer.output, description.kind, model), layer.weights);
				box.appendChild(last);
			});
			var total = view.querySelector('.model-total');
			if (total) { total.textContent = fillText(VIEW_TEXT.total, { '0': numberText(model.weights) }); }
		}
		// The layers as a diagram: a column of nodes for each, linked to the next column, its name and size under it. A
		// pooling or a normalisation links each node to its own; the other layers link every node to every one. A layer
		// of n units has the base-2 logarithm of n nodes, rounded up (nodes); the links' strengths are drawn, not the weights'.
		function svgElement(name, attributes, parent) {
			var element = document.createElementNS(SVG_NS, name);
			Object.keys(attributes).forEach(function(key) { element.setAttribute(key, String(attributes[key])); });
			if (parent) { parent.appendChild(element); }
			return element;
		}
		// The arrow of a recurrent layer (an LSTM), which feeds its state back to itself from one column of the line to the
		// next: beside its column, apart from the nodes, it leaves the last node, runs back along the column on the side
		// of the next layer and comes in at the first node, its head on it. first and last are the places of the two nodes
		// across the column, along its place along the network; vertical, the column is a row
		function recurrenceArrow(group, first, last, along, radius, vertical) {
			var at = function(across, alongAt) { return vertical ? across + ' ' + alongAt : alongAt + ' ' + across; };
			var out = radius + 11, bend = radius + 12;
			var d = 'M' + at(last + radius + 2, along)
				+ ' C' + at(last + bend, along) + ' ' + at(last + bend, along + out) + ' ' + at(last, along + out)
				+ ' L' + at(first, along + out)
				+ ' C' + at(first - bend, along + out) + ' ' + at(first - bend, along) + ' ' + at(first - radius - 6, along);
			svgElement('path', { class: 'nn-loop', d: d }, group);
			svgElement('path', { class: 'nn-loop-head', d: 'M' + at(first - radius - 1, along) + ' L' + at(first - radius - 7, along - 3.5) + ' L' + at(first - radius - 7, along + 3.5) + ' Z' }, group);
		}
		function renderDiagram(view, model) {
			// The model's own diagram, never the drawing of the concordance of the weight checks, which comes before it
			var svg = view.querySelector('.model-diagram:not(.zip-diagram)');
			svg.textContent = '';
			var input = model.input || {};
			var columns = [{ kind: 'input', short: VIEW_TEXT.short.input, size: input.height, label: input.height, detail: inputDescription(model) }];
			model.layers.forEach(function(layer) {
				if (layer.kind === 'dropout') { return; }
				var output = layer.output || {};
				var description = layerDescription(layer, model);
				var label = layer.kind === 'maxpool' ? sizeText(layer.window) : layer.kind === 'linear' ? layer.outputs : output.channels;
				var detail = [description.name, description.detail + (layer.weights ? ' \u00b7 ' + fillText(VIEW_TEXT.weights, { '0': numberText(layer.weights) }) : '')];
				columns.push({ kind: description.kind, short: description.short, size: output.channels, label: label, detail: detail });
			});
			var nodes = function(size) { return Math.max(1, Math.ceil(Math.log2(Math.max(1, size || 1)))); };
			var places = columns.map(function(column) {
				return { column: column, count: column.kind === 'maxpool' || column.kind === 'groupnorm' ? null : nodes(column.size) };
			});
			// A pooling and a normalisation keep the nodes of the layer before them
			places.forEach(function(place, index) { if (place.count === null) { place.count = places[index - 1].count; } });
			// From left to right, the names under the columns; or, in the window of a VGSL, from top to bottom, a row of
			// nodes for each layer, as high as its block in the list beside it, the names on the right; as wide as the
			// largest layer
			var vertical = svg.classList.contains('vertical');
			var rows = Math.max.apply(null, [1].concat(places.map(function(place) { return place.count; })));
			var step = vertical ? 58 : 56, gap = 24, radius = 7, top = 22, start = vertical ? 30 : 40;
			var across = top + (rows - 1) * gap + (vertical ? 0 : 52);
			var width = vertical ? across + 140 : start + (columns.length - 1) * step + 40;
			var height = vertical ? start + (columns.length - 1) * step + 30 : across;
			svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
			if (vertical) { svg.setAttribute('width', String(width)); svg.setAttribute('height', String(height)); }
			// A pseudo-random draw, the same every time, for the strengths of the links; the nodes are all filled alike
			var seed = 7;
			var random = function() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
			places.forEach(function(place, index) { place.along = start + index * step; });
			var offset = function(place, i) { return top + ((rows - place.count) / 2 + i) * gap; };
			// The centre of a node, and the point of its edge facing the next layer (+1) or the one before (-1)
			var point = function(place, i, side) {
				var shift = (side || 0) * radius;
				return vertical ? [offset(place, i), place.along + shift] : [place.along + shift, offset(place, i)];
			};
			var links = svgElement('g', {}, svg);
			places.forEach(function(place, index) {
				if (!index) { return; }
				var before = places[index - 1];
				var oneToOne = place.column.kind === 'maxpool' || place.column.kind === 'groupnorm';
				for (var i = 0; i < before.count; i++) {
					for (var j = 0; j < place.count; j++) {
						if (oneToOne && i !== j) { continue; }
						var strength = random();
						var from = point(before, i, 1);
						var to = point(place, j, -1);
						svgElement('path', { class: 'nn-edge kind-' + place.column.kind, d: 'M' + from[0] + ' ' + from[1] + ' L' + to[0] + ' ' + to[1], 'stroke-opacity': (0.1 + strength * 0.45).toFixed(2), 'stroke-width': (0.6 + strength * 1.4).toFixed(1) }, links);
					}
				}
			});
			places.forEach(function(place) {
				var group = svgElement('g', { class: 'nn-column kind-' + place.column.kind }, svg);
				svgElement('title', {}, group).textContent = place.column.detail.filter(Boolean).join(': ');
				for (var i = 0; i < place.count; i++) {
					var centre = point(place, i);
					svgElement('circle', { class: 'nn-node', cx: centre[0], cy: centre[1], r: radius }, group);
				}
				// An LSTM feeds its state back to itself, from one column of the line to the next: an arrow around its column
				if (place.column.kind === 'lstm') { recurrenceArrow(group, offset(place, 0), offset(place, place.count - 1), place.along, radius, vertical); }
				var nameAt = vertical ? [across + 16, place.along - 2] : [place.along, height - 26];
				var sizeAt = vertical ? [across + 16, place.along + 11] : [place.along, height - 12];
				svgElement('text', { class: 'nn-name', x: nameAt[0], y: nameAt[1] }, group).textContent = place.column.short;
				svgElement('text', { class: 'nn-size', x: sizeAt[0], y: sizeAt[1] }, group).textContent = String(place.column.label == null ? '' : place.column.label);
			});
		}
		// The character set, sorted by the heading clicked and filtered by what is written: one character finds the labels
		// that begin with it, anything longer a code point, a category or a kind
		function alphabetKey(row, key) {
			return key === 'label' || key === 'count' ? row[key] : key === 'codepoints' ? (row.codepoints || []).join(' ')
				: key === 'kind' ? row.kindText || VIEW_TEXT.kinds[row.kind] || row.kind : key === 'note' ? row.noteMark || '' : String(row[key] || '');
		}
		// Whether a character has no width in Junicode: a combining mark of the Private Use Area, which Unicode's categories
		// cannot tell from its other characters; known once Junicode is loaded
		var junicodeLoaded = false;
		var widthContext = null;
		function hasNoWidth(text) {
			if (!junicodeLoaded || !text.trim()) { return false; }
			widthContext = widthContext || document.createElement('canvas').getContext('2d');
			widthContext.font = '40px "Junicode Pollis"';
			return widthContext.measureText(text).width < 0.5;
		}
		// The rows of a window's character set: a recognition model's labels, or the characters wanted of a transcription in the
		// normalization form of the window
		function alphabetRows(view, pane) {
			if (view.dataset.kind === 'alphabet') { return pane.alphabetRows || null; }
			return view.modelData && !isSegmenter(view.modelData) ? view.modelData.labels : null;
		}
		// Every character set window of a view: a model's one, or the characters wanted in each normalization form
		function renderAlphabet(view) {
			view.querySelectorAll('.model-alphabet').forEach(function(pane) { renderAlphabetPane(view, pane); });
		}
		function renderAlphabetPane(view, pane) {
			var all = alphabetRows(view, pane);
			if (!all) { return; }
			var query = pane.querySelector('.model-filter').value.trim().toLowerCase();
			var single = Array.from(query).length === 1;
			var rows = all.filter(function(row) {
				if (!query) { return true; }
				var text = String(row.text || '');
				if (single) { return text.normalize('NFD').toLowerCase().indexOf(query.normalize('NFD')) === 0; }
				return [String(row.label == null ? '' : row.label), text, alphabetKey(row, 'codepoints'), String(row.category || ''), alphabetKey(row, 'kind')].join(' ').toLowerCase().indexOf(query) >= 0;
			});
			var key = pane.alphabetSort;
			var sign = pane.alphabetDescending ? -1 : 1;
			rows.sort(function(a, b) {
				var x = alphabetKey(a, key);
				var y = alphabetKey(b, key);
				var order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
				return (order || (a.label || 0) - (b.label || 0)) * sign;
			});
			pane.querySelectorAll('table.model-table th[data-sort]').forEach(function(heading) {
				setSortArrow(heading, heading.dataset.label, heading.dataset.sort === key, pane.alphabetDescending);
			});
			var body = pane.querySelector('table.model-table tbody');
			body.textContent = '';
			// A cell for each heading of the table, in its order
			var keys = Array.prototype.map.call(pane.querySelectorAll('table.model-table th[data-sort]'), function(heading) { return heading.dataset.sort; });
			rows.forEach(function(row) {
				var tr = document.createElement('tr');
				keys.forEach(function(key) { tr.appendChild(alphabetCell(row, key)); });
				body.appendChild(tr);
			});
			pane.querySelector('.model-count').textContent = fillText(view.dataset.kind === 'alphabet' ? VIEW_TEXT.characterCount : VIEW_TEXT.count, { '0': numberText(rows.length), '1': numberText(all.length), '2': numberText(pane.alphabetTotal || 0) });
			var win = pane.closest('.lens-window');
			if (win) { contentLensFill(win); }
		}
		function alphabetCell(row, key) {
			var cell = document.createElement('td');
			if (key === 'label' || key === 'count') {
				cell.className = 'alpha-label';
				cell.textContent = typeof row[key] === 'number' ? numberText(row[key]) : String(row[key] == null ? '' : row[key]);
				return cell;
			}
			if (key !== 'text') {
				if (key === 'codepoints') { cell.className = 'alpha-code'; }
				cell.textContent = alphabetKey(row, key);
				return cell;
			}
			var text = String(row.text || '');
			cell.className = row.kind === 'blank' || row.kind === 'end' || !text.trim() ? 'alpha-char alpha-blank' : 'alpha-char';
			// A combining mark stands on a dotted circle, as in the charts of Unicode, the letter it would be written on: the
			// circle is drawn, as the character U+25CC is in none of the page's fonts, and the mark is set on a no-break space.
			// So does a character of no width, a combining mark of the Private Use Area
			if (row.kind === 'mark' || /^M/.test(String(row.category || '')) || hasNoWidth(text)) {
				var holder = document.createElement('span');
				holder.className = 'alpha-mark';
				var circle = document.createElement('span');
				circle.className = 'alpha-circle';
				var glyph = document.createElement('span');
				glyph.className = 'alpha-glyph';
				glyph.textContent = '\u00a0' + text;
				holder.append(circle, glyph);
				cell.appendChild(holder);
			} else {
				cell.textContent = row.kind === 'blank' ? VIEW_TEXT.blank : row.kind === 'end' ? VIEW_TEXT.endOfLine : !text.trim() ? VIEW_TEXT.space : text;
			}
			return cell;
		}
		stepViewBoxes.forEach(function(view) {
			if (view.dataset.kind !== 'model' && view.dataset.kind !== 'alphabet' && view.dataset.kind !== 'rules') { return; }
			// A model's labels in their order; the characters wanted the most frequent first. Each window sorts and filters
			// on its own
			view.querySelectorAll('.model-alphabet').forEach(function(pane) {
				pane.alphabetSort = view.dataset.kind === 'alphabet' ? 'count' : 'label';
				pane.alphabetDescending = view.dataset.kind === 'alphabet';
				pane.querySelector('.model-filter').addEventListener('input', function() { renderAlphabetPane(view, pane); });
				pane.querySelectorAll('table.model-table th[data-sort]').forEach(function(heading) {
					heading.addEventListener('click', function() {
						pane.alphabetDescending = pane.alphabetSort === heading.dataset.sort ? !pane.alphabetDescending : false;
						pane.alphabetSort = heading.dataset.sort;
						renderAlphabetPane(view, pane);
					});
				});
			});
		});
		// The kinds of object a segmentation model finds, in the order of the channels of its output, then how it traces lines
		function renderClasses(view, model) {
			var body = view.querySelector('table.classes-table tbody');
			body.textContent = '';
			model.classes.forEach(function(row) {
				var tr = document.createElement('tr');
				var channel = document.createElement('td');
				channel.className = 'alpha-label';
				channel.textContent = String(row.channel);
				var group = document.createElement('td');
				// The two auxiliary channels each have their own name: the start of a line, and its end
				var named = (row.group === 'aux' || row.group === 'boxes') && Object.prototype.hasOwnProperty.call(VIEW_TEXT.groups, row.name) ? row.name : row.group;
				group.textContent = VIEW_TEXT.groups[named] || String(row.group || '');
				tr.append(channel, group);
				body.appendChild(tr);
			});
			var note = model.lines === 'boxes' ? VIEW_TEXT.boxLines : model.topline === true ? VIEW_TEXT.toplines : model.topline === null ? VIEW_TEXT.centrelines : VIEW_TEXT.baselines;
			var bounding = Array.isArray(model.boundingRegions) ? model.boundingRegions.filter(function(region) { return typeof region === 'string'; }) : [];
			if (bounding.length) { note += ' ' + fillText(VIEW_TEXT.bounding, { '0': bounding.join(', ') }); }
			view.querySelector('.model-classes-note').textContent = note;
		}
		function renderModelView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			var model = msg.found ? msg.model : null;
			view.modelData = model;
			if (!model) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var shown = model.layers.filter(function(layer) { return layer.kind !== 'dropout'; }).length;
			var segmenter = isSegmenter(model);
			fillStatus(status, segmenter ? VIEW_TEXT.segmenter : VIEW_TEXT.model, { '0': numberText(shown), '1': numberText(model.weights), '2': numberText(segmenter ? model.classes.length : model.labels.length), '3': msg.name || '' }, ['3']);
			status.classList.remove('missing');
			if (model.name) { view.querySelector('.model-main .detail-title').textContent = model.name; }
			view.querySelector('.model-side .detail-title').textContent = segmenter ? VIEW_TEXT.classesTitle : VIEW_TEXT.alphabetTitle;
			view.querySelector('.model-alphabet').hidden = segmenter;
			view.querySelector('.model-classes').hidden = !segmenter;
			renderLayers(view, model);
			renderDiagram(view, model);
			if (segmenter) { renderClasses(view, model); } else { renderAlphabet(view); }
			var checks = model.checks;
			// The metadata of the weights, shown when they are loaded, above the windows of a model without checks
			renderMetadata(view.querySelector('.model-checks-window'), checks ? [] : model.metadata);
			view.querySelector('.model-check-boxes').hidden = !checks;
			view.querySelector('.model-windows').hidden = !!checks;
			// With checks, the character set is shown in the box of the check that reads it, Internal Consistency Appraisal
			var alphabet = view.querySelector('.model-alphabet');
			if (checks && !segmenter) { view.querySelector('.internal-alphabet').appendChild(alphabet); } else { view.querySelector('.model-classes').before(alphabet); }
			body.hidden = false;
			if (checks) {
				// The target architecture of the VGSL code and the one the weights imply zipped, even from one file, when the
				// checks have both networks
				var zipping = Array.isArray(checks.compared) && Array.isArray(checks.expected_layers);
				view.querySelector('.check-concordance').hidden = !zipping;
				// A network of its own kind, without VGSL code, has no diagram: its tensors are checked by name and shape
				view.querySelectorAll('.check-concordance :is(.zip-scroll, .diagram-legend)').forEach(function(part) { part.hidden = !!model.architecture; });
				if (zipping) { if (model.architecture) { renderTensors(view, model); } else { renderZip(view, model); } }
				// Internal Consistency Appraisal, for a recognition model only
				view.querySelector('.check-internal').hidden = segmenter;
				if (!segmenter) { renderInternal(view, model); }
				renderCoverage(view, checks, segmenter);
			}
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// What a model takes and gives, read from its file: its input, how a page or a line becomes that input, and its
		// output, the Model Character Set of a recognition model or the kinds of object of a segmentation model
		function renderRulesView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			var model = msg.found ? msg.model : null;
			view.modelData = model;
			if (!model) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var segmenter = isSegmenter(model);
			fillStatus(status, VIEW_TEXT.rules.status, { '0': model.name || msg.name || '' }, ['0']);
			status.classList.remove('missing');
			var input = view.querySelector('.rules-input');
			input.textContent = '';
			var described = inputDescription(model);
			var paragraph = function(label, text) {
				var p = document.createElement('p');
				if (label) {
					var strong = document.createElement('span');
					strong.className = 'rules-label';
					strong.textContent = label + ': ';
					p.appendChild(strong);
				}
				p.appendChild(document.createTextNode(text));
				input.appendChild(p);
			};
			paragraph(described[0], described[1]);
			var boxes = model.lines === 'boxes';
			paragraph('', segmenter ? (boxes ? VIEW_TEXT.rules.pageBoxes : VIEW_TEXT.rules.pageScaled) : VIEW_TEXT.rules.lineCut);
			if (segmenter) {
				paragraph(VIEW_TEXT.output, fillText(boxes ? VIEW_TEXT.rules.boxClasses : VIEW_TEXT.rules.classes, { '0': numberText(model.classes.length) }));
			} else {
				paragraph(VIEW_TEXT.output, fillText(VIEW_TEXT.rules.labels, { '0': numberText(model.labels.length), '1': numberText(Math.max(0, model.labels.length - 1)) }));
				var form = model.normalization;
				paragraph('', form === 'NFD' ? VIEW_TEXT.check.formNFD : form === 'NFC' ? VIEW_TEXT.check.formNFC : form ? fillText(VIEW_TEXT.check.formOther, { '0': form }) : VIEW_TEXT.check.formAssumed);
			}
			view.querySelector('.model-side .detail-title').textContent = segmenter ? VIEW_TEXT.classesTitle : VIEW_TEXT.alphabetTitle;
			view.querySelector('.model-alphabet').hidden = segmenter;
			view.querySelector('.model-classes').hidden = !segmenter;
			if (segmenter) { renderClasses(view, model); } else { renderAlphabet(view); }
			body.hidden = false;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// The text recognition systems compared: a table of their error rates over the pages, another over the same lines of the
		// benchmark when the vision-language models have read them, and those lines, each with what every system read
		function renderSystemsView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var pages = msg.pages || [];
			var lines = msg.lines || [];
			var sample = msg.sample || [];
			fillStatus(status, lines.length ? VIEW_TEXT.systemsText.statusLines : VIEW_TEXT.systemsText.status,
				{ '0': numberText(pages.length), '1': numberText(lines.length), '2': numberText(sample.length) }, []);
			status.classList.remove('missing');
			var percent = function(rate) { return typeof rate === 'number' ? (100 * rate).toFixed(1) + '%' : '-'; };
			var cell = function(tr, tag, text) {
				var element = document.createElement(tag);
				element.textContent = text;
				tr.appendChild(element);
				return element;
			};
			var ratesTable = function(rows, countLabel, caption) {
				var table = document.createElement('table');
				table.className = 'model-table';
				if (caption) { cell(table, 'caption', caption); }
				var head = document.createElement('tr');
				[VIEW_TEXT.systemsText.reading, countLabel, 'CER', 'WER'].forEach(function(label) { cell(head, 'th', label); });
				var thead = document.createElement('thead');
				thead.appendChild(head);
				table.appendChild(thead);
				var tbody = document.createElement('tbody');
				rows.forEach(function(row) {
					var tr = document.createElement('tr');
					[row.name, numberText(row.count), percent(row.cer), percent(row.wer)].forEach(function(text) { cell(tr, 'td', text); });
					tbody.appendChild(tr);
				});
				table.appendChild(tbody);
				return table;
			};
			var rates = view.querySelector('.systems-rates');
			rates.textContent = '';
			if (pages.length) { rates.appendChild(ratesTable(pages, VIEW_TEXT.systemsText.pages, '')); }
			if (lines.length) { rates.appendChild(ratesTable(lines, VIEW_TEXT.systemsText.lines, fillText(VIEW_TEXT.systemsText.onLines, { '0': numberText(sample.length) }))); }
			// Each line of the sample: the benchmark, then each system's reading, greyed when it is the benchmark's
			var tbody = view.querySelector('table.systems-lines tbody');
			tbody.textContent = '';
			sample.forEach(function(line) {
				var head = document.createElement('tr');
				head.className = 'systems-line-head';
				cell(head, 'td', '').colSpan = 2;
				head.firstChild.textContent = fillText(VIEW_TEXT.systemsText.line, { '0': line.file, '1': line.page, '2': String(line.line) });
				tbody.appendChild(head);
				var truth = document.createElement('tr');
				truth.className = 'systems-truth';
				cell(truth, 'td', VIEW_TEXT.systemsText.truth);
				cell(truth, 'td', line.truth);
				tbody.appendChild(truth);
				(line.readings || []).forEach(function(reading, index) {
					var tr = document.createElement('tr');
					cell(tr, 'td', lines[index] ? lines[index].name : '');
					cell(tr, 'td', reading);
					tr.classList.toggle('systems-same', reading.normalize('NFD') === line.truth.normalize('NFD'));
					tbody.appendChild(tr);
				});
			});
			view.querySelector('.systems-lines-window').hidden = !sample.length;
			body.hidden = false;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// The tensors of a model's weights, as its file keeps them: each with its name, shape, type and numbers
		// A text file as it is, in a box
		function renderTextFileView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			fillStatus(status, VIEW_TEXT.textFileStatus, { '0': msg.name || '' }, ['0']);
			status.classList.remove('missing');
			view.querySelector('pre.text-file').textContent = msg.text || '';
			body.hidden = false;
		}
		// A Markdown file as a reader sees it, from the HTML the host made of it and sanitized
		function renderMarkdownView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			fillStatus(status, VIEW_TEXT.markdownStatus, { '0': msg.name || '' }, ['0']);
			status.classList.remove('missing');
			view.querySelector('.markdown-file').innerHTML = msg.html || '';
			body.hidden = false;
		}
		// The epochs of a training so far, the best highlighted, with the state of the training and its lines in the status
		function renderTrainingView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var epochs = msg.epochs || [];
			var text = VIEW_TEXT.trainingText;
			var layout = !!msg.layout;
			var regions = !!msg.regions;
			var values = { '0': numberText(epochs.length), '1': msg.best ? numberText(msg.best) : '-', '2': numberText(msg.trainingLines || 0), '3': numberText(msg.validationLines || 0) };
			if (msg.state === 'failed') {
				fillStatus(status, text.failed, { '0': numberText(epochs.length), '1': msg.message || '' }, []);
			} else if (layout) {
				fillStatus(status, msg.state === 'finished' ? text.layoutFinished : msg.state === 'stopped' ? text.layoutStopped : text.layoutTraining, values, []);
			} else {
				fillStatus(status, msg.state === 'finished' ? text.finished : msg.state === 'stopped' ? text.stopped : text.training, values, []);
			}
			// a layout model's epochs have its validation metrics in place of the error rates: a line detection model's, its
			// mean IU, pixel accuracy and baseline F1; a layout analysis model's, its mean average precision and loss
			if (layout) {
				var head = view.querySelector('table.training-table thead tr');
				head.textContent = '';
				(regions ? text.regionHead : text.layoutHead).forEach(function(label) {
					var th = document.createElement('th');
					th.textContent = label;
					head.appendChild(th);
				});
			}
			status.classList.toggle('missing', msg.state === 'failed');
			var fixed = function(value, digits) { return typeof value === 'number' ? value.toFixed(digits) : '-'; };
			var percent = function(rate) { return typeof rate === 'number' ? (100 * rate).toFixed(2) + '%' : '-'; };
			var tbody = view.querySelector('table.training-table tbody');
			tbody.textContent = '';
			epochs.forEach(function(epoch) {
				var tr = document.createElement('tr');
				if (epoch.epoch === msg.best) { tr.className = 'current'; }
				var rate = typeof epoch.rate === 'number' ? epoch.rate.toExponential(2) : '-';
				(regions ? [numberText(epoch.epoch), fixed(epoch.loss, 4), fixed(epoch.map, 4), fixed(epoch.map50, 4), fixed(epoch.validationLoss, 4), rate, fixed(epoch.seconds, 0)]
					: layout ? [numberText(epoch.epoch), fixed(epoch.loss, 4), fixed(epoch.meanIu, 4), percent(epoch.accuracy), fixed(epoch.f1, 4), rate, fixed(epoch.seconds, 0)]
					: [numberText(epoch.epoch), fixed(epoch.loss, 4), percent(epoch.cer), percent(epoch.wer), rate, fixed(epoch.seconds, 0)]).forEach(function(value) {
					var td = document.createElement('td');
					td.textContent = value;
					tr.appendChild(td);
				});
				tbody.appendChild(tr);
			});
			var notes = [regions ? text.regionBest : layout ? text.layoutBest : text.best];
			if (msg.skippedLines) { notes.push(fillText(text.skipped, { '0': numberText(msg.skippedLines) })); }
			if ((msg.added || []).length) { notes.push(fillText(layout ? text.addedClasses : text.added, { '0': msg.added.join(layout ? ', ' : ' ') })); }
			if ((msg.removed || []).length) { notes.push(fillText(layout ? text.removedClasses : text.removed, { '0': msg.removed.join(layout ? ', ' : ' ') })); }
			view.querySelector('.training-note').textContent = notes.join(' ');
			body.hidden = !epochs.length;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// The ONNX graphs of a model's networks: the networks, the operators by role with their nodes in each network and what
		// Seshat.jl computes for each, and whether it computes them all
		function renderGraphView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var text = VIEW_TEXT.graphText;
			var networks = msg.networks || [];
			var nodes = networks.reduce(function(sum, network) { return sum + (network.nodes || 0); }, 0);
			var one = networks.length === 1;
			fillStatus(status, one ? text.statusOne : text.status, { '0': numberText(networks.length), '1': msg.modelName || msg.architecture || '', '2': numberText(nodes) }, ['1']);
			status.classList.remove('missing');
			var list = view.querySelector('.graph-networks');
			list.textContent = '';
			networks.forEach(function(network) {
				var li = document.createElement('li');
				var file = document.createElement('span');
				file.className = 'graph-file';
				file.textContent = network.file;
				li.appendChild(file);
				li.appendChild(document.createTextNode(': ' + fillText(text.network, { '0': network.height, '1': network.width, '2': network.opset, '3': numberText(network.nodes) })));
				list.appendChild(li);
			});
			var cell = function(row, tag, value, className) {
				var el = document.createElement(tag);
				el.textContent = String(value);
				if (className) { el.className = className; }
				row.appendChild(el);
			};
			var head = view.querySelector('table.graph-table thead tr');
			head.textContent = '';
			cell(head, 'th', text.role);
			cell(head, 'th', text.operator);
			networks.forEach(function(network) { cell(head, 'th', fillText(text.nodes, { '0': network.width }), 'graph-count'); });
			cell(head, 'th', text.computes);
			var tbody = view.querySelector('table.graph-table tbody');
			tbody.textContent = '';
			var lastRole = null;
			(msg.operators || []).forEach(function(operator) {
				var tr = document.createElement('tr');
				var first = operator.role !== lastRole;
				if (first) { tr.className = 'graph-first'; }
				cell(tr, 'td', first ? operator.role : '', 'graph-role');
				cell(tr, 'td', operator.op);
				networks.forEach(function(_, index) { cell(tr, 'td', numberText((operator.counts || [])[index] || 0), 'graph-count'); });
				cell(tr, 'td', operator.computes);
				tbody.appendChild(tr);
				lastRole = operator.role;
			});
			var unknown = msg.unknown || [];
			view.querySelector('.graph-verdict').textContent = unknown.length
				? fillText(one ? text.unknownOne : text.unknown, { '0': unknown.join(', '), '1': msg.architecture || '' })
				: fillText(one ? text.computedOne : text.computed, { '0': msg.architecture || '' });
			body.hidden = false;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		function renderTensorsView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var tensors = msg.tensors || [];
			var numbers = tensors.reduce(function(sum, tensor) { return sum + (tensor.count || 0); }, 0);
			fillStatus(status, VIEW_TEXT.tensorsText.status, { '0': numberText(tensors.length), '1': numberText(numbers), '2': msg.modelName || msg.name || '' }, ['2']);
			status.classList.remove('missing');
			var tbody = view.querySelector('table.tensors-table tbody');
			tbody.textContent = '';
			tensors.forEach(function(tensor) {
				var tr = document.createElement('tr');
				[tensor.name, (tensor.shape || []).join(' \u00d7 '), tensor.dtype, numberText(tensor.count)].forEach(function(text) {
					var td = document.createElement('td');
					td.textContent = String(text);
					tr.appendChild(td);
				});
				tbody.appendChild(tr);
			});
			// The two biases of each direction of an LSTM, one in the layers' count of weights
			var extra = typeof msg.weights === 'number' ? numbers - msg.weights : 0;
			view.querySelector('.tensors-note').textContent = VIEW_TEXT.tensorsText.all + (extra > 0 ? ' ' + fillText(VIEW_TEXT.tensorsText.lstm, { '0': numberText(extra), '1': numberText(msg.weights) }) : '');
			body.hidden = false;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// The metadata of a model's weights worth reading, in words, in the box 'holder', titled Weights Metadata: a table
		// of two entries to a row, each its name and its value; the box hidden when there are none
		function renderMetadata(holder, metadata) {
			if (!holder) { return; }
			var box = holder.querySelector('.model-checks');
			box.textContent = '';
			var text = VIEW_TEXT.check;
			var entries = (metadata || []).filter(function(entry) { return entry && text.names[entry.key]; });
			holder.hidden = !entries.length;
			if (!entries.length) { return; }
			holder.querySelector('.detail-title').textContent = text.weightsMetadata;
			var table = document.createElement('table');
			table.className = 'check-metadata';
			for (var i = 0; i < entries.length; i += 2) {
				var tr = document.createElement('tr');
				entries.slice(i, i + 2).forEach(function(entry) {
					var name = document.createElement('th');
					name.textContent = text.names[entry.key];
					var value = document.createElement('td');
					value.textContent = metadataText(entry.key, entry.value);
					tr.append(name, value);
				});
				table.appendChild(tr);
			}
			box.appendChild(table);
		}
		// The view of the metadata of a model's weights, read from its description
		function renderWeightsView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			var model = msg.found ? msg.model : null;
			if (!model) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var holder = view.querySelector('.weights-window');
			var models = Array.isArray(msg.models) ? msg.models : [];
			renderModelsTable(holder, models, msg.current, model.modelType);
			var label = msg.currentLabel || msg.name || model.name || '';
			fillStatus(status, !msg.current ? VIEW_TEXT.check.modelsAlone : models.length > 1 ? VIEW_TEXT.check.modelsOf : VIEW_TEXT.check.modelsFirst, { '0': label, '1': numberText(models.length) }, ['0']);
			status.classList.remove('missing');
			body.hidden = holder.hidden;
		}
		// The columns of the table of models of a kind, in their order: the model, then what the panel showed of each before,
		// then the rest of its metadata, its settings of training, and its file
		var ATR_FIRST = {
			recognition: ['label', 'normalization', 'normalize_whitespace', 'seg_type', 'one_channel_mode', 'best_accuracy', 'checkpoints',
				'best_word_accuracy', 'last_train_loss', 'languages', 'training_data', 'base_model', 'references', 'labels', 'weights', 'model_type', 'legacy_polygons'],
			segmentation: ['label', 'topline', 'one_channel_mode', 'kinds', 'best_accuracy', 'checkpoints', 'best_word_accuracy', 'last_train_loss',
				'languages', 'training_data', 'base_model', 'references', 'weights', 'model_type', 'legacy_polygons'],
		};
		var ATR_LAST = ['file', 'sha256', 'first_loaded', 'last_loaded'];
		// The settings of training already shown as columns of their own
		var ATR_SHOWN_SETTINGS = { normalization: true, normalize_whitespace: true };
		// The models of PollisATR of one kind in a table, a row each, every column of every model, empty where a model has
		// none; the model loaded now highlighted and brought into view. A heading sorts the rows; the first column stays
		function renderModelsTable(holder, models, current, modelType) {
			if (!holder) { return; }
			var box = holder.querySelector('.model-checks');
			box.textContent = '';
			holder.hidden = !models.length;
			if (!models.length) { return; }
			var text = VIEW_TEXT.check;
			holder.querySelector('.detail-title').textContent = text.about;
			var settings = [];
			models.forEach(function(row) {
				Object.keys(row.hyper_params || {}).forEach(function(key) {
					if (!ATR_SHOWN_SETTINGS[key] && settings.indexOf(key) < 0) { settings.push(key); }
				});
			});
			// The settings Kraken names in the order of the table of names, then any other in alphabetical order
			var known = Object.keys(text.settings);
			settings.sort(function(a, b) {
				var x = known.indexOf(a), y = known.indexOf(b);
				return x >= 0 && y >= 0 ? x - y : x >= 0 ? -1 : y >= 0 ? 1 : a.localeCompare(b);
			});
			var columns = (ATR_FIRST[modelType] || ATR_FIRST.recognition).map(function(key) { return { key: key }; })
				.concat(settings.map(function(key) { return { key: key, setting: true }; }))
				.concat(ATR_LAST.map(function(key) { return { key: key }; }));
			var scroller = document.createElement('div');
			scroller.className = 'atr-models';
			var table = document.createElement('table');
			table.className = 'atr-models-table';
			var head = document.createElement('tr');
			columns.forEach(function(column) {
				var th = document.createElement('th');
				th.className = 'sortable';
				th.dataset.label = column.setting ? (text.settings[column.key] || column.key) : (text.columns[column.key] || text.names[column.key] || column.key);
				th.title = column.setting && !text.settings[column.key] ? column.key : text.sortHint;
				th.textContent = th.dataset.label;
				th.addEventListener('click', function() {
					holder.atrDescending = holder.atrSort === column.key ? !holder.atrDescending : false;
					holder.atrSort = column.key;
					fill();
				});
				head.appendChild(th);
				column.heading = th;
			});
			var thead = document.createElement('thead');
			thead.appendChild(head);
			var tbody = document.createElement('tbody');
			table.append(thead, tbody);
			scroller.appendChild(table);
			box.appendChild(scroller);
			function value(row, column) {
				var v = column.setting ? (row.hyper_params || {})[column.key] : row[column.key];
				return v === undefined ? null : v;
			}
			function fill() {
				var sortColumn = columns.find(function(column) { return column.key === holder.atrSort; });
				var rows = models.slice();
				if (sortColumn) {
					var sign = holder.atrDescending ? -1 : 1;
					rows.sort(function(a, b) {
						var x = value(a, sortColumn), y = value(b, sortColumn);
						// A model without the value after the others, whichever the order
						if (x === null || y === null) { return x === null && y === null ? 0 : x === null ? 1 : -1; }
						return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sign;
					});
				}
				columns.forEach(function(column) { setSortArrow(column.heading, column.heading.dataset.label, column.key === holder.atrSort, !!holder.atrDescending); });
				tbody.textContent = '';
				var currentRow = null;
				rows.forEach(function(row) {
					var tr = document.createElement('tr');
					if (current && row.sha256 === current) { tr.className = 'current'; currentRow = tr; }
					columns.forEach(function(column) {
						var td = document.createElement('td');
						var v = value(row, column);
						if (v === null || v === '') {
							td.className = 'atr-empty';
							td.textContent = '\u2013';
						} else {
							td.textContent = atrCellText(column, v);
							if (column.key === 'sha256' || column.key === 'file' || column.key === 'references') { td.className = 'atr-code'; td.title = String(v); }
						}
						tr.appendChild(td);
					});
					tbody.appendChild(tr);
				});
				if (currentRow) {
					scroller.scrollTop = Math.max(0, currentRow.offsetTop - thead.offsetHeight - 4);
				}
			}
			fill();
		}
		// A cell of the table of models in words
		function atrCellText(column, v) {
			// A setting as small as a learning rate keeps its digits
			if (column.setting) { return typeof v === 'boolean' ? (v ? VIEW_TEXT.check.yes : VIEW_TEXT.check.no) : typeof v === 'number' ? v.toLocaleString(undefined, { maximumSignificantDigits: 6 }) : String(v); }
			if (column.key === 'best_word_accuracy') { return metadataText('best_accuracy', v); }
			if (column.key === 'first_loaded' || column.key === 'last_loaded') { return typeof v === 'number' ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : String(v); }
			if (column.key === 'sha256') { return String(v).slice(0, 12) + '\u2026'; }
			if (column.key === 'model_type' || column.key === 'label' || column.key === 'file' || column.key === 'references' || column.key === 'kinds' || column.key === 'languages' || column.key === 'training_data' || column.key === 'base_model') { return String(v); }
			return metadataText(column.key, v);
		}
		// A line of a check in 'box': its mark, \u2713 when it holds, \u2717 when it does not, \u26a0 for a warning, and its message
		function checkLine(box, state, message) {
			var row = document.createElement('div');
			row.className = 'check-line';
			var mark = document.createElement('span');
			mark.className = 'check-mark check-' + state;
			mark.textContent = state === 'ok' ? '\u2713' : state === 'bad' ? '\u2717' : state === 'none' ? '\u2013' : '\u26a0';
			row.append(mark, document.createTextNode(message));
			box.appendChild(row);
			return row;
		}
		// Internal Consistency Appraisal: the file of the weights against itself, for a recognition model: its character set, one
		// character for each output of its last layer and the blank, the character set under the verdict
		function renderInternal(view, model) {
			var checks = model.checks;
			var text = VIEW_TEXT.check;
			var outputs = typeof checks.outputs === 'number' ? checks.outputs : 0;
			var box = view.querySelector('.check-internal .model-checks');
			box.textContent = '';
			// The normalization form the characters of the character set are written in, said above its table
			var named = typeof checks.normalization === 'string' ? checks.normalization : '';
			// A model whose first output is the end of the line, PARSeq, whose characters are compared as written
			var endOfLine = checks.first_output === 'end';
			view.querySelector('.check-internal .alphabet-form').textContent = named === 'NFD' ? text.formNFD : named === 'NFC' ? text.formNFC : named ? fillText(text.formOther, { '0': named }) : endOfLine ? text.formAsWritten : text.formAssumed;
			var ok = !!checks.alphabet_matches;
			var row = checkLine(box, ok ? 'ok' : 'bad', ok ? fillText(endOfLine ? text.alphabetMatchesEnd : text.alphabetMatches, { '0': numberText(outputs) }) : fillText(endOfLine ? text.alphabetDiffersEnd : text.alphabetDiffers, { '0': numberText(checks.labels), '1': numberText(outputs - 1) }));
			// What is wrong with the character set, under the verdict
			var faults = [];
			if (checks.blank_free === false) { faults.push(text.blankTaken); }
			if (Array.isArray(checks.unlabelled) && checks.unlabelled.length) { faults.push(fillText(text.unlabelled, { '0': checks.unlabelled.join(', ') })); }
			if (Array.isArray(checks.beyond) && checks.beyond.length) { faults.push(fillText(text.beyond, { '0': checks.beyond.join(', ') })); }
			if (faults.length) {
				var list = document.createElement('ul');
				list.className = 'check-list';
				faults.forEach(function(fault) {
					var item = document.createElement('li');
					item.textContent = fault;
					list.appendChild(item);
				});
				row.appendChild(list);
			}
		}
		// Coverage: how much of the character set wanted the recognition model reads, \u2713 all of it, or \u26a0 with the characters
		// it lacks, each with its code points and its count; for a recognition model without it, why it was left out
		function renderCoverage(view, checks, segmenter) {
			var holder = view.querySelector('.check-coverage');
			var box = holder.querySelector('.model-coverage');
			box.textContent = '';
			var coverage = checks && checks.coverage;
			var text = VIEW_TEXT.check;
			holder.hidden = !coverage && segmenter;
			if (!coverage) {
				if (!segmenter) { checkLine(box, 'none', text.coverageLeftOut); }
				return;
			}
			var lacking = coverage.lacking || [];
			// The characters of the text: those lacking are its share 'share' of it
			var missing = lacking.reduce(function(sum, character) { return sum + (character.count || 0); }, 0);
			var total = coverage.share > 0 ? Math.round(missing / coverage.share) : 0;
			var row = checkLine(box, lacking.length ? 'warn' : 'ok', lacking.length
				? fillText(lacking.length === 1 ? text.lackingOne : text.lackingMany, { '0': numberText(coverage.characters - lacking.length), '1': numberText(coverage.characters), '2': numberText(missing), '3': numberText(total), '4': numberText(lacking.length) })
				: fillText(text.covered, { '0': numberText(coverage.characters), '1': coverage.form }));
			if (!lacking.length) { return; }
			var list = document.createElement('ul');
			list.className = 'check-list';
			lacking.forEach(function(character) {
				var item = document.createElement('li');
				var glyph = document.createElement('span');
				glyph.className = 'check-char';
				var characterText = String(character.text || '');
				var mark = /^\\p{M}/u.test(characterText) || hasNoWidth(characterText);
				// A combining mark on a dotted circle, as in the Document Character Set step, since it stands on no letter here
				if (mark) {
					var holder = document.createElement('span');
					holder.className = 'alpha-mark';
					var circle = document.createElement('span');
					circle.className = 'alpha-circle';
					var markGlyph = document.createElement('span');
					markGlyph.className = 'alpha-glyph';
					markGlyph.textContent = '\u00a0' + characterText;
					holder.append(circle, markGlyph);
					glyph.appendChild(holder);
				} else {
					glyph.textContent = characterText;
				}
				// What it is, in the words of the Document Character Set step's Kind, its code points and how often it stands in the text
				var kind = mark ? 'mark' : /^\\p{N}/u.test(characterText) ? 'digit' : /^\\p{Script=Latin}/u.test(characterText) ? 'latin' : /^\\p{L}/u.test(characterText) ? 'letter' : 'sign';
				var count = character.count || 0;
				item.append(glyph, document.createTextNode(' ' + fillText(count === 1 ? text.lackingOnce : text.lackingTimes, { '0': VIEW_TEXT.kinds[kind], '1': (character.codepoints || []).join(' '), '2': numberText(count) })));
				list.appendChild(item);
			});
			row.appendChild(list);
		}
		// The target architecture of the VGSL code (above) and the architecture the weights imply (below), each layer a column of
		// nodes from the left, zipped together layer by layer: a pair that matches becomes one column, a pair that differs
		// stops apart and is framed in red, what differs said on hovering the frame; then the links between the columns
		// zipped, a wave along the network, and the verdict. A click zips them again; with reduced motion, the end at once.
		function renderZip(view, model) {
			var checks = model.checks;
			var text = VIEW_TEXT.check;
			var shown = JSON.stringify([checks, model.layers.length]);
			if (view.zipShown === shown) { return; }
			view.zipShown = shown;
			var svg = view.querySelector('.zip-diagram');
			var status = view.querySelector('.zip-status');
			var title = svg.querySelector('title');
			svg.textContent = '';
			if (title) { svg.appendChild(title); }
			var expectedModel = { modelType: model.modelType, layers: checks.expected_layers, input: checks.expected_input };
			var unnamed = function(block) { return String(block || '').replace(/[{][^}]*[}]/g, ''); };
			// One side of a layer: what kind of layer, its short name and its size, or none
			var half = function(layer, owner, block) {
				if (!layer) { return null; }
				if (layer.kind === 'input') {
					var input = owner.input || {};
					return { kind: 'input', label: VIEW_TEXT.short.input + ' ' + (input.height || 0) + '×' + (input.channels || 0), size: input.height };
				}
				var output = layer.output || {};
				var description = layerDescription(layer, owner);
				return { kind: description.kind, label: unnamed(block), size: layer.kind === 'linear' ? layer.outputs : output.channels };
			};
			var rows = [];
			checks.compared.forEach(function(row) {
				var target = row.index === 0 ? { kind: 'input' } : checks.expected_layers[row.index - 1];
				var implied = row.index === 0 ? { kind: 'input' } : model.layers[row.index - 1];
				if ((!target || target.kind === 'dropout') && (!implied || implied.kind === 'dropout')) { return; }
				rows.push({ index: row.index, matches: !!row.matches, target: half(target, expectedModel, row.expected), implied: half(implied, model, row.found) });
			});
			var nodes = function(size) { return Math.max(1, Math.ceil(Math.log2(Math.max(1, size || 1)))); };
			// A pooling and a normalisation keep the nodes of the layer before them, on each side
			var longest = 0;
			['target', 'implied'].forEach(function(side) {
				var before = 3;
				rows.forEach(function(row) {
					var part = row[side];
					if (!part) { return; }
					part.count = part.kind === 'maxpool' || part.kind === 'groupnorm' ? before : nodes(part.size);
					before = part.count;
					longest = Math.max(longest, part.label.length);
				});
			});
			// What differs in a layer, said on hovering its frames
			var shapes = function(weights) { return (weights || []).map(function(shape) { return shape.join('×'); }).join(', ') || text.none; };
			var differs = function(index) {
				var layer = (checks.mismatches || []).find(function(found) { return found.index === index; });
				if (!layer) { return ''; }
				var name = index === 0 ? text.input : fillText(text.layer, { '0': String(index) });
				var same = shapes(layer.expected_weights) === shapes(layer.found_weights);
				return fillText(same ? text.mismatch : text.mismatchWeights, { '0': name, '1': layer.expected || text.none, '2': layer.found || text.none, '3': shapes(layer.expected_weights), '4': shapes(layer.found_weights) });
			};
			// The labels slanted at 35 degrees, above the target's columns and below the implied ones: how far they reach
			var labelLength = longest * 6.4;
			var rise = Math.max(36, labelLength * 0.574) + 12;
			// The two halves, labels and frames set apart by half the largest column
			var left = 160, step = 50, gap = 13, radius = 5.5;
			var most = Math.max.apply(null, [1].concat(rows.map(function(row) { return Math.max(row.target ? row.target.count : 1, row.implied ? row.implied.count : 1); })));
			var halfSpan = (most - 1) * gap / 2 + radius;
			var apart = halfSpan + 19.5, stopAt = halfSpan + 1.5, labelAt = halfSpan + 7.5;
			var centre = apart + labelAt + rise;
			var width = Math.ceil(Math.max(left + Math.max(0, rows.length - 1) * step + labelLength * 0.82 + 24, 560));
			var height = Math.ceil(centre + apart + labelAt + 8 + rise + 8);
			svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
			svg.style.maxWidth = width + 'px';
			svg.style.setProperty('--rows', String(rows.length));
			// The two headings at the left of the two networks as they start, apart
			[[text.zipTarget, text.zipTargetOf, -1], [text.zipImplied, text.zipImpliedFrom, 1]].forEach(function(heading) {
				var words = svgElement('text', { class: 'zip-heading', x: 8, y: centre + heading[2] * apart - 4 }, svg);
				svgElement('tspan', { x: 8 }, words).textContent = heading[0];
				svgElement('tspan', { x: 8, dy: 14 }, words).textContent = heading[1];
			});
			var x = function(i) { return left + i * step; };
			var y = function(count, k) { return centre + (k - (count - 1) / 2) * gap; };
			// The links between two layers zipped one after the other, drawn where they end, shown once all are zipped
			var links = svgElement('g', { class: 'zip-links' }, svg);
			var seed = 11;
			var random = function() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
			rows.forEach(function(row, i) {
				var before = rows[i - 1];
				if (!i || !row.matches || !before.matches || !row.implied || !before.implied) { return; }
				var oneToOne = row.implied.kind === 'maxpool' || row.implied.kind === 'groupnorm';
				for (var a = 0; a < before.implied.count; a++) {
					for (var b = 0; b < row.implied.count; b++) {
						if (oneToOne && a !== b) { continue; }
						var strength = random();
						svgElement('path', { class: 'nn-edge kind-' + row.implied.kind, d: 'M' + (x(i - 1) + radius) + ' ' + y(before.implied.count, a) + ' L' + (x(i) - radius) + ' ' + y(row.implied.count, b), 'stroke-opacity': (0.1 + strength * 0.4).toFixed(2), 'stroke-width': (0.5 + strength * 1.1).toFixed(1) }, links);
					}
				}
			});
			rows.forEach(function(row, i) {
				[['target', -1], ['implied', 1]].forEach(function(pair) {
					var part = row[pair[0]];
					if (!part) { return; }
					var sign = pair[1];
					var group = svgElement('g', { class: 'zip-half nn-column ' + pair[0] + ' kind-' + part.kind + (row.matches ? ' match' : ' differs'), style: '--i:' + i + ';--from:' + (sign * apart) + 'px;--to:' + (row.matches ? 0 : sign * stopAt) + 'px' }, svg);
					for (var k = 0; k < part.count; k++) {
						svgElement('circle', { class: 'nn-node', cx: x(i), cy: y(part.count, k), r: radius }, group);
					}
					if (part.kind === 'lstm') { recurrenceArrow(group, y(part.count, 0), y(part.count, part.count - 1), x(i), radius, false); }
					var labelX = x(i) - 3, labelY = centre + sign * labelAt + (sign > 0 ? 8 : 0);
					svgElement('text', { class: 'zip-label', x: labelX, y: labelY, transform: 'rotate(' + (sign * 35) + ' ' + labelX + ' ' + labelY + ')' }, group).textContent = part.label;
					if (!row.matches) {
						var span = (part.count - 1) * gap / 2 + radius + 6;
						var frame = svgElement('rect', { class: 'zip-frame', x: x(i) - radius - 6, y: centre - span, width: 2 * (radius + 6), height: 2 * span }, group);
						svgElement('title', {}, frame).textContent = differs(row.index);
					}
				});
			});
			var differing = rows.filter(function(row) { return !row.matches; }).length;
			// From one file the two networks are the same, zipped all the same
			var verdict = checks.same_file
				? fillText(text.zipSame, { '0': numberText(checks.layers) })
				: checks.architecture_matches
				? fillText(text.zipMatch, { '0': numberText(checks.layers) })
				: fillText(text.zipDiffer, { '0': numberText(differing), '1': numberText(checks.layers) });
			var good = !!checks.architecture_matches;
			status.textContent = verdict;
			status.className = 'small zip-status ' + (good ? 'ok' : 'bad');
			zipPlay(view);
		}
		// The tensors of a network without VGSL code against those of its file, by name and shape: the verdict, and each that differs
		function renderTensors(view, model) {
			var checks = model.checks;
			var text = VIEW_TEXT.check;
			var status = view.querySelector('.zip-status');
			view.zipShown = undefined;
			status.textContent = '';
			var differing = checks.compared.filter(function(row) { return !row.matches; });
			var good = !!checks.architecture_matches && !differing.length;
			var verdict = document.createElement('div');
			verdict.textContent = good
				? fillText(text.tensorsMatch, { '0': numberText(checks.compared.length), '1': model.architecture })
				: fillText(text.tensorsDiffer, { '0': numberText(differing.length), '1': numberText(checks.compared.length), '2': model.architecture });
			status.appendChild(verdict);
			differing.forEach(function(row) {
				var line = document.createElement('div');
				line.textContent = fillText(text.tensorDiffers, { '0': row.layer, '1': row.expected || text.none, '2': row.found || text.none });
				status.appendChild(line);
			});
			status.className = 'small zip-status ' + (good ? 'ok' : 'bad');
		}
		// Plays the zip from apart: the halves zipped on the next frames, the rest once the last layer has zipped
		function zipPlay(view) {
			var svg = view.querySelector('.zip-diagram');
			clearTimeout(view.zipTimer);
			svg.classList.remove('zipped', 'zip-done');
			var rows = parseInt(svg.style.getPropertyValue('--rows'), 10) || 0;
			if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
				svg.classList.add('zipped', 'zip-done');
				return;
			}
			void svg.getBoundingClientRect();
			requestAnimationFrame(function() {
				requestAnimationFrame(function() {
					svg.classList.add('zipped');
					view.zipTimer = setTimeout(function() { svg.classList.add('zip-done'); }, rows * 90 + 650);
				});
			});
		}
		document.querySelectorAll('.zip-diagram').forEach(function(svg) {
			svg.addEventListener('click', function() { zipPlay(svg.closest('.step-view')); });
		});
		// A value of a model's metadata in words
		function metadataText(key, value) {
			var text = VIEW_TEXT.check;
			if (key === 'normalization') { return value === 'none' ? text.noneNamed : value === 'NFD' ? text.nfdValue : value === 'NFC' ? text.nfcValue : String(value); }
			if (key === 'best_accuracy') { return typeof value === 'number' ? (value * 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%' : String(value); }
			if (key === 'topline') { return value ? text.toplinesValue : text.baselinesValue; }
			if (key === 'seg_type') { return value === 'baselines' ? text.baselinesValue : String(value); }
			if (key === 'one_channel_mode') { return text.modes[value] || String(value); }
			if (key === 'grow' && typeof value === 'number') { return (value * 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%'; }
			if (typeof value === 'boolean') { return value ? text.yes : text.no; }
			return typeof value === 'number' ? numberText(value) : String(value);
		}
		// A rate as a percentage, one decimal
		// Whether a comparison gives the letters and words of the benchmark and those read wrongly (Seshat 0.1.8 on)
		function hasCounts(rates) {
			return typeof rates.characters === 'number' && typeof rates.characterErrors === 'number' && typeof rates.words === 'number' && typeof rates.wordErrors === 'number';
		}
		function rateText(rate) {
			return typeof rate === 'number' ? (rate * 100).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : VIEW_TEXT.noRate;
		}
		// The text of one side of a page compared, its runs not in the other text marked with 'marked', titled 'hint'
		function compareTextNode(runs, marked, hint) {
			var box = document.createElement('div');
			box.className = 'compare-text';
			runs.forEach(function(run) {
				if (run.same) {
					box.appendChild(document.createTextNode(run.text));
					return;
				}
				var span = document.createElement('span');
				span.className = marked;
				span.title = hint;
				span.textContent = run.text;
				box.appendChild(span);
			});
			return box;
		}
		// The pages compared: the page shown by the page switcher of the input its file names, else all of them
		function renderCompare(view) {
			var comparison = view.viewData && view.viewData.comparison;
			if (!comparison) { return; }
			var pages = comparison.pages;
			var id = pagerInput(view);
			var taken = id ? pagesOf(id) : null;
			if (taken) {
				var stem = function(name) { return name.replace(/^.*[\\/\\\\]/, '').replace(/[.][^.]*$/, ''); };
				var shown = stem(taken.pages[taken.at].name);
				var match = pages.filter(function(page) { return stem(page.name) === shown; });
				if (match.length) { pages = match; }
			}
			var box = view.querySelector('.compare-pages');
			box.textContent = '';
			pages.forEach(function(page) {
				var item = document.createElement('div');
				item.className = 'compare-page';
				var head = document.createElement('div');
				head.className = 'compare-head';
				var name = document.createElement('span');
				name.className = 'compare-name';
				name.textContent = page.name;
				var rates = document.createElement('span');
				rates.textContent = hasCounts(page)
					? fillText(VIEW_TEXT.comparedPageCounts, { '0': rateText(page.cer), '1': rateText(page.wer), '2': numberText(page.characterErrors), '3': numberText(page.characters), '4': numberText(page.wordErrors), '5': numberText(page.words) })
					: fillText(VIEW_TEXT.comparedPage, { '0': rateText(page.cer), '1': rateText(page.wer) });
				head.appendChild(name);
				head.appendChild(rates);
				var grid = document.createElement('div');
				grid.className = 'compare-grid';
				[[VIEW_TEXT.compareRead, page.read, 'compare-read', VIEW_TEXT.compareReadDiff], [VIEW_TEXT.compareTruth, page.truth, 'compare-truth', VIEW_TEXT.compareTruthDiff]].forEach(function(side) {
					var column = document.createElement('div');
					var label = document.createElement('div');
					label.className = 'compare-label';
					label.textContent = side[0];
					column.appendChild(label);
					column.appendChild(compareTextNode(side[1], side[2], side[3]));
					grid.appendChild(column);
				});
				item.appendChild(head);
				item.appendChild(grid);
				box.appendChild(item);
			});
			var win = box.closest('.lens-window');
			if (win) { contentLensFill(win); }
		}
		function renderCompareView(view, msg) {
			view.viewData = msg;
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			if (!msg.found || !msg.comparison) {
				status.textContent = msg.error || view.dataset.empty;
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var all = msg.comparison;
			fillStatus(status, hasCounts(all) ? VIEW_TEXT.comparedCounts : VIEW_TEXT.compared, { '0': rateText(all.cer), '1': rateText(all.wer), '2': String(all.pages.length), '3': msg.name || '',
				'4': numberText(all.characterErrors), '5': numberText(all.characters), '6': numberText(all.wordErrors), '7': numberText(all.words) }, ['3']);
			// Each page left out, on a line of its own under the rates
			(msg.comparison.leftOut || []).forEach(function(page) {
				var line = document.createElement('div');
				line.className = 'compare-left-out';
				line.textContent = fillText(VIEW_TEXT.comparedLeftOut, { '0': page.name, '1': numberText(page.transcribed), '2': numberText(page.lines) });
				status.appendChild(line);
			});
			status.classList.remove('missing');
			renderCompare(view);
			body.hidden = false;
		}
		// The notes of a window's characters, numbered N1, N2... in the order of the code points of the first character of
		// each, characters with the same note sharing its number, listed under its table
		function renderAlphabetNotes(pane) {
			var box = pane.querySelector('.alpha-notes');
			box.textContent = '';
			var point = function(row) { return parseInt(String((row.codepoints || [])[0] || 'U+0').slice(2), 16) || 0; };
			var notes = [];
			(pane.alphabetRows || []).filter(function(row) { return row.note; }).sort(function(a, b) { return point(a) - point(b); }).forEach(function(row) {
				var index = notes.indexOf(row.note);
				if (index < 0) {
					notes.push(row.note);
					index = notes.length - 1;
				}
				row.noteMark = 'N' + (index + 1);
			});
			notes.forEach(function(note, index) {
				var line = document.createElement('div');
				var mark = document.createElement('span');
				mark.className = 'alpha-note-mark';
				mark.textContent = 'N' + (index + 1) + ':';
				line.append(mark, note);
				box.appendChild(line);
			});
		}
		// The characters wanted of a transcription, in a table
		function renderAlphabetView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			var forms = msg.found && msg.alphabet ? msg.alphabet.forms || [] : [];
			if (!forms.length) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			// Each form in the window of its name; a form without a name, of a file of one form alone, in the first
			var panes = Array.prototype.slice.call(view.querySelectorAll('.model-alphabet'));
			panes.forEach(function(pane, index) {
				var form = forms.find(function(f) { return f.form === pane.dataset.form; }) || (index === 0 ? forms.find(function(f) { return !f.form; }) : null);
				pane.closest('.detail-window').hidden = !form;
				pane.alphabetRows = form ? form.characters : null;
				pane.alphabetTotal = form ? (typeof form.total === 'number' ? form.total : form.characters.reduce(function(sum, row) { return sum + (row.count || 0); }, 0)) : 0;
				renderAlphabetNotes(pane);
			});
			fillStatus(status, VIEW_TEXT.alphabetFound, { '0': msg.name || '' }, ['0']);
			status.classList.remove('missing');
			renderAlphabet(view);
			body.hidden = false;
		}
		// A network from its VGSL alone: its layers listed and drawn side by side, nothing of a model's weights
		function renderArchitectureView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			var model = msg.found ? msg.model : null;
			if (!model) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var shown = model.layers.filter(function(layer) { return layer.kind !== 'dropout'; }).length;
			fillStatus(status, VIEW_TEXT.architecture, { '0': numberText(shown), '1': numberText(model.weights), '3': msg.name || '' }, ['3']);
			status.classList.remove('missing');
			renderLayers(view, model);
			renderDiagram(view, model);
			body.hidden = false;
			view.querySelectorAll('.lens-window').forEach(contentLensFill);
		}
		// The Layers List and the Layers Diagram scroll together, each at the same share of its height: the one scrolled
		// leads, the other follows, and its own scroll, so caused, moves nothing back
		stepViewBoxes.forEach(function(view) {
			if (view.dataset.kind !== 'architecture') { return; }
			var boxes = Array.prototype.slice.call(view.querySelectorAll('.architecture-scroll'));
			var leader = null;
			var timer = 0;
			boxes.forEach(function(box) {
				box.addEventListener('scroll', function() {
					if (leader && leader !== box) { return; }
					leader = box;
					clearTimeout(timer);
					timer = setTimeout(function() { leader = null; }, 150);
					var share = box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight);
					boxes.forEach(function(other) {
						if (other !== box) { other.scrollTop = share * (other.scrollHeight - other.clientHeight); }
					});
				}, { passive: true });
			});
		});
		function renderStepView(msg) {
			var view = stepViewBoxes.find(function(v) { return v.dataset.view === msg.key; });
			if (!view) { return; }
			if (view.dataset.kind === 'weights') {
				renderWeightsView(view, msg);
				return;
			}
			if (view.dataset.kind === 'model') {
				renderModelView(view, msg);
				return;
			}
			if (view.dataset.kind === 'rules') {
				renderRulesView(view, msg);
				return;
			}
			if (view.dataset.kind === 'tensors') {
				renderTensorsView(view, msg);
				return;
			}
			if (view.dataset.kind === 'graph') {
				renderGraphView(view, msg);
				return;
			}
			if (view.dataset.kind === 'systems') {
				renderSystemsView(view, msg);
				return;
			}
			if (view.dataset.kind === 'training') {
				renderTrainingView(view, msg);
				return;
			}
			if (view.dataset.kind === 'text') {
				renderTextFileView(view, msg);
				return;
			}
			if (view.dataset.kind === 'markdown') {
				renderMarkdownView(view, msg);
				return;
			}
			if (view.dataset.kind === 'architecture') {
				renderArchitectureView(view, msg);
				return;
			}
			if (view.dataset.kind === 'alphabet') {
				renderAlphabetView(view, msg);
				return;
			}
			if (view.dataset.kind === 'textCompare') {
				renderCompareView(view, msg);
				return;
			}
			view.viewData = msg;
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			// A layout of regions alone, as those of a layout analysis model, is counted by its regions
			var regionCount = view.dataset.kind === 'layout' ? (msg.regions || []).length : 0;
			var count = (msg.shapes || []).length || regionCount;
			var message = msg.error || (!msg.found ? view.dataset.empty
				: view.dataset.kind === 'layout' ? ((msg.shapes || []).length ? VIEW_TEXT.lines : regionCount ? VIEW_TEXT.regions : VIEW_TEXT.noLines) : VIEW_TEXT.read);
			var nameFirst = msg.found && view.dataset.kind === 'layout' && !count;
			fillStatus(status, message, { '0': nameFirst ? msg.name : String(count), '1': msg.name || '' }, nameFirst ? ['0', '1'] : ['1']);
			status.classList.toggle('missing', !!msg.error || (msg.found && !count));
			body.hidden = !msg.found || !msg.image;
			if (view.dataset.kind === 'lineText') {
				var list = view.querySelector('.view-lines');
				list.textContent = '';
				view.querySelector('.view-lines-frame').hidden = true;
				(msg.lines || []).forEach(function(line, index) {
					var item = document.createElement('li');
					item.dataset.index = String(index);
					var read = document.createElement('div');
					read.className = line.text ? 'view-text' : 'view-text view-unread';
					// The words in red ink on the page in red, and those struck through in red struck through, when the
					// transcription tells the colour of each
					var runs = (line.runs || []).filter(function(run) { return run.text; });
					if (line.text && runs.some(function(run) { return run.red || run.struck; }) && runs.map(function(run) { return run.text; }).join('') === line.text) {
						runs.forEach(function(run) {
							if (run.red || run.struck) {
								var marked = document.createElement('span');
								marked.className = run.red ? 'view-red' : 'view-struck';
								marked.title = run.red ? VIEW_TEXT.redInk : VIEW_TEXT.struckInk;
								marked.textContent = run.text;
								read.appendChild(marked);
							} else {
								read.appendChild(document.createTextNode(run.text));
							}
						});
					} else {
						read.textContent = line.text || VIEW_TEXT.unread;
					}
					item.appendChild(read);
					if (line.transcription && line.transcription.trim()) {
						var inFile = document.createElement('div');
						inFile.className = 'view-file';
						inFile.textContent = VIEW_TEXT.inFile + ' ' + line.transcription.trim();
						item.appendChild(inFile);
					}
					item.addEventListener('mouseenter', function() { viewHighlight(view, index, true, 'image'); });
					item.addEventListener('mouseleave', function() { viewHighlight(view, index, false, null); });
					list.appendChild(item);
				});
			}
			var img = view.querySelector('.view-frame img');
			if (msg.image) {
				img.onload = function() { drawView(view); };
				img.setAttribute('src', msg.image + (msg.image.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now());
			} else {
				img.removeAttribute('src');
				drawView(view);
			}
		}
		window.addEventListener('message', function(event) {
			var msg = event.data;
			if (!msg) { return; }
			if (msg.command === 'fileTaken' && typeof msg.input === 'string') {
				if (msg.downloading) {
					fileStatus(msg.input, '', false);
					var downloading = document.querySelector('[data-file-status="' + msg.input + '"]');
					if (downloading) { fillStatus(downloading, VIEW_TEXT.downloading, { '0': msg.name || '' }, ['0']); }
					return;
				}
				fileStatus(msg.input, msg.error || '', !!msg.error);
				// OK, or a file chosen, shows the input's window again if it was hidden
				if (!msg.error) { detailShowIn(document.querySelector('[data-file-preview="' + msg.input + '"]')); }
				filePreview(msg.input, msg.error ? '' : msg.image);
				if (!msg.error && msg.fill) {
					var field = document.getElementById('in-' + msg.input);
					if (field) { field.value = msg.path; noteChosen(field); }
				}
				// The pages taken, the first shown; under the field, how many a folder has, its name in yellow
				delete filePages[msg.input];
				if (!msg.error && Array.isArray(msg.pages) && msg.pages.length) {
					filePages[msg.input] = { taken: inputRaw(msg.input), pages: msg.pages, at: 0 };
					if (msg.folder) {
						var pagesStatus = document.querySelector('[data-file-status="' + msg.input + '"]');
						if (pagesStatus) { fillStatus(pagesStatus, VIEW_TEXT.pages, { '0': String(msg.pages.length), '1': msg.name || '' }, ['1']); }
					}
				}
				if (!msg.error && msg.fill) { onInputsChanged(); } else { refreshStepViews(); }
				// Taken with OK, Enter or Choose... of an input that runs its step: the step runs with the file, its code
				// written again first
				var runNow = runWhenTaken[msg.input];
				runWhenTaken[msg.input] = false;
				if (!msg.error && runNow) { runStepOf(document.getElementById('in-' + msg.input)); }
			}
			// The pages of a default folder, known by name before OK takes it: the views follow its first page
			if (msg.command === 'setInputPages' && typeof msg.input === 'string' && Array.isArray(msg.pages) && msg.pages.length && !pagesOf(msg.input)) {
				filePages[msg.input] = { taken: inputRaw(msg.input), pages: msg.pages, at: 0 };
				refreshStepViews();
			}
			if (msg.command === 'stepViewData' && typeof msg.key === 'string') { renderStepView(msg); }
			// Junicode and its supplement, from Pollis's own files, for the text read and the characters of a character set; once
			// Junicode is loaded, the character sets are drawn again, their characters of no width on a dotted circle
			if (msg.command === 'viewFont' && typeof msg.url === 'string' && !document.getElementById('view-font')) {
				var face = document.createElement('style');
				face.id = 'view-font';
				face.textContent = '@font-face { font-family: "Junicode Pollis"; src: url("' + msg.url.replace(/["\\\\]/g, '') + '") format("woff2"); font-weight: 300 700; font-display: swap; }'
					+ (typeof msg.supplement === 'string' ? '@font-face { font-family: "Pollis Medieval Supplement"; src: url("' + msg.supplement.replace(/["\\\\]/g, '') + '") format("woff2"); font-display: swap; }'
						// U+F1AC, the abbreviation sign of -bus, -que and sed, in the supplement's 3 rather than Junicode's semicolon:
						// a face of "Junicode Pollis" for it alone, declared after Junicode's, which the browser tries first
						+ '@font-face { font-family: "Junicode Pollis"; src: url("' + msg.supplement.replace(/["\\\\]/g, '') + '") format("woff2"); unicode-range: U+F1AC; font-weight: 300 700; font-display: swap; }' : '');
				document.head.appendChild(face);
				document.fonts.load('40px "Junicode Pollis"').then(function() {
					junicodeLoaded = true;
					stepViewBoxes.forEach(function(view) {
						if (view.dataset.kind === 'model' || view.dataset.kind === 'alphabet') { renderAlphabet(view); }
					});
				}, function() { });
			}
		});
		refreshStepViews();
`;
}
