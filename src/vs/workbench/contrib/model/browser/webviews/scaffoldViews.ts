/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelInput, IModelStepView } from '../common/model.types.js';
import { sortHeadingsCss, sortHeadingsScript, sortHint, stickyHeadCss } from './webviewPager.js';

/**
 * The file inputs and the views of the steps of a Time Arrow panel. A file input has OK and Choose... beside it, and
 * an image file input shows the image it takes, small and framed, under it. A view draws a file the step's code writes
 * on the page image the file names, as soon as the Julia REPL writes it: the lines of an ALTO or PAGE file, or the text
 * read on each line beside the image, or the layers and alphabet of a recognition model. The image of a file input and
 * every view are shown in a window, which fills the panel or hides. The scaffold's handler
 * (handlers/scaffoldViews.ts) reads and watches the files.
 */

/** Escape HTML special characters. */
function htmlEsc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * The field of a file input, with OK and Choose... beside it, one blue at a time, and its status under it. Its preview
 * follows, unless `previewBeside`: a step's inputs then take the left half of their card and the preview the right.
 * With `okRuns`, the file taken by OK, Enter or Choose... is also given to the code of its step, which runs.
 */
export function fileInputHtml(input: IModelInput, previewBeside = false): string {
	const ok = htmlEsc(localize('scaffoldViews.ok', "OK"));
	const okTip = htmlEsc(input.okRuns
		? localize('scaffoldViews.okRunsTip', "Take the file written, a path or a name alone in the folder of the default, and run the code of this step with it")
		: localize('scaffoldViews.okTip', "Take the file written: a path, or a name alone in the folder of the default"));
	const runs = input.okRuns ? ' data-ok-runs="true"' : '';
	const choose = htmlEsc(input.chooseLabel || localize('scaffoldViews.choose', "Choose..."));
	const chooseFolder = input.folders
		? `<button class="action choose-file-btn" data-input="${input.id}" data-folder="true"${runs}>${htmlEsc(input.chooseFolderLabel || localize('scaffoldViews.chooseFolder', "Choose a Folder..."))}</button>`
		: '';
	return `<div class="input-with-action file-input">
					<input type="text" id="in-${input.id}" class="form-input" spellcheck="false" placeholder="${htmlEsc(input.placeholder ?? input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}" data-file-input="${input.id}"${runs}>
					<span class="bar"><button class="action current file-ok-btn" data-input="${input.id}" title="${okTip}"${runs}>${ok}</button><button class="action choose-file-btn" data-input="${input.id}"${runs}>${choose}</button>${chooseFolder}</span>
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
	const okTip = htmlEsc(localize('scaffoldViews.typedOkTip', "Take the characters typed, or the default if none are, and count them"));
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
	const okTip = htmlEsc(localize('scaffoldViews.runOkTip', "Run the code of this step with the text written, or with the default if none is"));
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
function lensButtonHtml(): string {
	const title = htmlEsc(localize('scaffoldViews.lensOn', "Magnify Under the Pointer"));
	return `<button class="detail-icon view-lens-btn" aria-pressed="false" data-tip="${title}" aria-label="${title}"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 10l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>`;
}

// The codicon close, as the terminal's Hide Panel shows it
const CLOSE_SVG = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 8.707l3.646 3.647.708-.707L8.707 8l3.647-3.646-.707-.708L8 7.293 4.354 3.646l-.707.708L7.293 8l-3.646 3.646.707.708L8 8.707z"/></svg>';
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
 * button has its tooltip (`data-tip`).
 */
function detailWindowHtml(title: string, bodyHtml: string, tabs: readonly { readonly id: string; readonly label: string }[] = [], lens = false, pager = false): string {
	const maximise = htmlEsc(localize('scaffoldViews.maximiseViewer', "Maximise Viewer"));
	const hide = htmlEsc(localize('scaffoldViews.hideViewer', "Hide Viewer"));
	const tabsHtml = tabs.length
		? `<span class="detail-tabs" role="tablist">${tabs.map((tab, index) => `<button class="detail-tab" role="tab" data-tab="${htmlEsc(tab.id)}" aria-selected="${index === 0}">${htmlEsc(tab.label)}</button>`).join('')}</span>`
		: '';
	return `<div class="detail-window">
					<div class="detail-bar${pager ? ' with-pager' : ''}">
						<span class="detail-start"><span class="detail-title">${htmlEsc(title)}</span>${tabsHtml}</span>${pager ? pagerHtml() : ''}
						<span class="detail-actions">${lens ? lensButtonHtml() : ''}<button class="detail-icon detail-max" aria-pressed="false" data-tip="${maximise}" aria-label="${maximise}">${MAXIMISE_SVG}${RESTORE_SVG}</button><button class="detail-icon detail-hide" data-tip="${hide}" aria-label="${hide}">${CLOSE_SVG}</button></span>
					</div>
					<div class="detail-body">${bodyHtml}</div>
				</div>`;
}

/**
 * The two windows of a model, side by side: on the left its layers one after the other and the same as a diagram of
 * nodes and links, in two tabs; on the right, for a recognition model, its alphabet in a table that sorts and filters,
 * for a segmentation model the kinds of object it finds, which the script shows once it knows the model's kind.
 */
function modelViewHtml(title: string): string {
	const filter = htmlEsc(localize('scaffoldViews.alphabetFilter', "Filter: a character, a code point (U+0061), a category or a kind"));
	const sort = htmlEsc(sortHint());
	const heading = (key: string, label: string) => `<th class="sortable" data-sort="${key}" data-label="${htmlEsc(label)}" title="${sort}">${htmlEsc(label)}</th>`;
	const plain = (label: string) => `<th>${htmlEsc(label)}</th>`;
	const layers = `<div class="model-pane" data-pane="layers"><div class="model-layers"></div><div class="small model-total"></div></div>
					<div class="model-pane" data-pane="diagram" hidden><svg class="model-diagram" role="img" aria-label="${htmlEsc(localize('scaffoldViews.diagram', "Layers Diagram"))}"></svg></div>`;
	const side = `<div class="model-alphabet">
						<input type="search" class="model-filter" placeholder="${filter}" aria-label="${filter}">
						<div class="model-table-box"><table class="model-table stickyHead"><thead><tr>${heading('label', localize('scaffoldViews.label', "Label"))}${heading('text', localize('scaffoldViews.character', "Character"))}${heading('codepoints', localize('scaffoldViews.codePoints', "Code Points"))}${heading('category', localize('scaffoldViews.category', "Category"))}${heading('kind', localize('scaffoldViews.kind', "Kind"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-count"></div>
					</div>
					<div class="model-classes" hidden>
						<div class="model-table-box"><table class="model-table classes-table stickyHead"><thead><tr>${plain(localize('scaffoldViews.channel', "Channel"))}${plain(localize('scaffoldViews.objectName', "Name"))}${plain(localize('scaffoldViews.objectGroup', "Kind of Object"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-classes-note"></div>
					</div>`;
	const tabs = [{ id: 'layers', label: localize('scaffoldViews.layers', "Layers List") }, { id: 'diagram', label: localize('scaffoldViews.diagram', "Layers Diagram") }];
	return `<div class="model-windows">
					<div class="model-main">${detailWindowHtml(title, layers, tabs)}</div>
					<div class="model-side">${detailWindowHtml(localize('scaffoldViews.alphabet', "Alphabet"), side)}</div>
				</div>`;
}

/**
 * The characters wanted of a transcription in one window: a table of each character, its code points, its count, its
 * Unicode category and its kind, which sorts by any heading and filters as one writes, the most frequent first.
 */
function alphabetViewHtml(title: string): string {
	const filter = htmlEsc(localize('scaffoldViews.alphabetFilter', "Filter: a character, a code point (U+0061), a category or a kind"));
	const sort = htmlEsc(sortHint());
	const heading = (key: string, label: string) => `<th class="sortable" data-sort="${key}" data-label="${htmlEsc(label)}" title="${sort}">${htmlEsc(label)}</th>`;
	return detailWindowHtml(title, `<div class="model-alphabet">
						<input type="search" class="model-filter" placeholder="${filter}" aria-label="${filter}">
						<div class="model-table-box"><table class="model-table stickyHead"><thead><tr>${heading('text', localize('scaffoldViews.character', "Character"))}${heading('codepoints', localize('scaffoldViews.codePoints', "Code Points"))}${heading('count', localize('scaffoldViews.charCount', "Count"))}${heading('category', localize('scaffoldViews.category', "Category"))}${heading('kind', localize('scaffoldViews.kind', "Kind"))}</tr></thead><tbody></tbody></table></div>
						<div class="small model-count"></div>
					</div>`);
}

/**
 * A network's layers from its VGSL alone, in two windows of the same size side by side: the Layers List and the Layers
 * Diagram, drawn from top to bottom, a layer of the one level with the same layer of the other as they scroll together.
 */
function architectureViewHtml(): string {
	const diagram = localize('scaffoldViews.diagram', "Layers Diagram");
	return `<div class="model-windows architecture-windows">
					${detailWindowHtml(localize('scaffoldViews.layers', "Layers List"), '<div class="model-layers architecture-scroll"></div>')}
					${detailWindowHtml(diagram, `<div class="architecture-scroll"><svg class="model-diagram vertical" role="img" aria-label="${htmlEsc(diagram)}"></svg></div>`)}
				</div>`;
}

/** A view of a step, `key` naming it: its status, then the image with the lines drawn on it, and the text beside it. */
export function stepViewHtml(view: IModelStepView, key: string): string {
	const empty = view.empty || localize('scaffoldViews.empty', "Shown here once the code of this step has run in the Julia REPL.");
	const title = view.title || (view.kind === 'layout' ? localize('scaffoldViews.layoutTitle', "Lines on the Page")
		: view.kind === 'model' ? localize('scaffoldViews.modelTitle', "Recognition Model")
		: view.kind === 'alphabet' ? localize('scaffoldViews.alphabet', "Alphabet")
		: view.kind === 'textCompare' ? localize('scaffoldViews.compareTitle', "Text Read and Ground Truth") : localize('scaffoldViews.textTitle', "Text Read"));
	const frame = imageFrameHtml('view-img', true);
	const body = view.kind === 'model' ? modelViewHtml(title)
		: view.kind === 'architecture' ? architectureViewHtml()
		: view.kind === 'alphabet' ? alphabetViewHtml(title)
		: view.kind === 'textCompare' ? detailWindowHtml(title, '<div class="compare-pages"></div>', [], false, true)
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
		.scaffold-inputs.with-preview .file-preview .view-frame { max-width: calc(420px * var(--aspect, 1)); }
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
		.layer-block { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 5px 8px; border: 1px solid var(--vscode-widget-border); border-left: 4px solid var(--kind-colour); border-radius: 3px; }
		.layer-block .layer-name { font-weight: 600; }
		.layer-block .layer-detail { grid-column: 1; color: var(--vscode-descriptionForeground); font-size: 12px; }
		.layer-block .layer-shape { grid-column: 2; grid-row: 1 / span 2; align-self: center; text-align: right; font-size: 12px; color: var(--vscode-descriptionForeground); white-space: nowrap; }
		.layer-tag { margin-left: 8px; padding: 0 5px; font-size: 11px; font-weight: normal; border-radius: 8px; color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); }
		.layer-arrow { height: 12px; margin-left: 18px; border-left: 2px solid var(--vscode-widget-border); }
		/* The diagram of the layers, as the card Build Neural Networks of Discover Pollis draws a network, in the colours of the list: a column in its layer's, the links into it too */
		.model-diagram { display: block; width: 100%; max-height: 280px; }
		.detail-window.maximised .model-diagram { max-height: calc(100vh - 60px); }
		.model-diagram .nn-edge { fill: none; stroke: var(--kind-colour); }
		.model-diagram .nn-node { fill: var(--kind-colour); stroke: var(--kind-colour); stroke-width: 1.5; }
		.model-diagram .nn-loop { fill: none; stroke: var(--kind-colour); stroke-width: 1.3; }
		.model-diagram .nn-name { font-size: 10px; font-weight: 600; fill: var(--vscode-foreground); text-anchor: middle; }
		.model-diagram .nn-size { font-size: 9.5px; fill: var(--vscode-descriptionForeground); text-anchor: middle; }
		.model-diagram .nn-column:hover .nn-name { fill: var(--vscode-textLink-foreground); }
		.model-total, .model-count { margin-top: 6px; color: var(--vscode-descriptionForeground); }
		/* A model's alphabet: the table scrolls in its box, its headings staying on top */
		.model-filter { width: 100%; margin: 0 0 6px 0; padding: 3px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
		.model-filter:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.model-table-box { max-height: 250px; overflow: auto; }
		table.model-table { width: 100%; border-collapse: collapse; font-size: 12px; }
		table.model-table th { text-align: left; font-weight: 600; padding: 4px 8px 4px 0; color: var(--vscode-descriptionForeground); }
		table.model-table td { padding: 2px 8px 2px 0; border-bottom: 1px solid var(--vscode-widget-border); vertical-align: middle; }
		table.model-table td.alpha-label { text-align: right; color: var(--vscode-descriptionForeground); font-variant-numeric: tabular-nums; }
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
		table.classes-table td.class-name { font-family: var(--vscode-editor-font-family); }
		.model-classes-note { margin-top: 6px; color: var(--vscode-descriptionForeground); }
		${stickyHeadCss}
		${sortHeadingsCss}
		.step-view { margin: 4px 0 12px 0; max-width: 900px; }
		/* The lines on a page, alone in their card: a narrower window, in the middle */
		.step-view[data-kind="layout"] { max-width: 600px; margin-inline: auto; }
		/* A model under the code, some space below its buttons: its layers on the left half, its alphabet or kinds of object on the right */
		.step-view[data-kind="model"] { max-width: none; margin-top: 24px; }
		.scaffold-inputs-beside .step-view[data-kind="model"] { margin-top: 0; }
		.model-windows { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
		.scaffold-inputs-beside .model-windows { grid-template-columns: minmax(0, 1fr); }
		/* A network from its VGSL alone, above the code: the Layers List and the Layers Diagram side by side, of the same size,
		   each scrolling in its window */
		.step-view[data-kind="architecture"] { max-width: none; margin: 12px 0 16px 0; }
		/* The characters wanted, between the inputs and the code: a window of its own, its table scrolling */
		.step-view[data-kind="alphabet"] { max-width: 640px; margin: 12px 0 16px 0; }
		.step-view[data-kind="alphabet"] .model-table-box { max-height: 360px; }
		.detail-window.maximised .model-alphabet .model-table-box { max-height: calc(100vh - 110px); }
		.model-windows.architecture-windows { align-items: stretch; }
		.architecture-scroll, .architecture-windows .model-layers { height: 360px; max-height: none; overflow: auto; }
		.detail-window.maximised .architecture-scroll { height: calc(100vh - 50px); }
		.model-diagram.vertical { width: auto; max-width: none; max-height: none; margin: 0 auto; }
		.model-diagram.vertical .nn-name, .model-diagram.vertical .nn-size { text-anchor: start; }
		.model-main, .model-side { min-width: 0; }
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
		/* The text read beside its ground truth, page by page, what differs in either marked */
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
		read: localize('scaffoldViews.read', "{0} lines read, in {1}"),
		unread: localize('scaffoldViews.unread', "(not read)"),
		inFile: localize('scaffoldViews.inFile', "In the lines file:"),
		redInk: localize('scaffoldViews.redInk', "In red ink on the page: most of the ink under this word is red"),
		struckInk: localize('scaffoldViews.struckInk', "Struck through with a red line on the page: a correction, which cancels the word"),
		maximise: localize('scaffoldViews.maximiseViewer', "Maximise Viewer"),
		restore: localize('scaffoldViews.restoreViewer', "Restore Viewer Size"),
		lensOn: localize('scaffoldViews.lensOn', "Magnify Under the Pointer"),
		lensOff: localize('scaffoldViews.lensOff', "Stop Magnifying"),
		model: localize('scaffoldViews.model', "{0} layers, {1} weights and {2} labels, in {3}"),
		segmenter: localize('scaffoldViews.segmenter', "{0} layers, {1} weights and {2} kinds of object, in {3}"),
		architecture: localize('scaffoldViews.architecture', "{0} layers and {1} weights to load, from the VGSL alone, in {3}"),
		alphabetTitle: localize('scaffoldViews.alphabet', "Alphabet"),
		classesTitle: localize('scaffoldViews.classesTitle', "Kinds of Object"),
		groups: {
			aux: localize('scaffoldViews.groupAux', "Start or End of a Line"),
			baselines: localize('scaffoldViews.groupBaselines', "Line"),
			regions: localize('scaffoldViews.groupRegions', "Region"),
		},
		toplines: localize('scaffoldViews.toplines', "Its lines are traced along the tops of the letters."),
		centrelines: localize('scaffoldViews.centrelines', "Its lines are traced through the middle of the letters."),
		baselines: localize('scaffoldViews.baselines', "Its lines are traced along their baselines."),
		bounding: localize('scaffoldViews.bounding', "The outlines of the lines stop at the edges of: {0}."),
		pageInput: localize('scaffoldViews.pageInput', "Page Image"),
		pageInputDetail: localize('scaffoldViews.pageInputDetail', "scaled to {0} pixels high, any width, {1}"),
		output: localize('scaffoldViews.output', "Output"),
		segmenterOutputDetail: localize('scaffoldViews.segmenterOutputDetail', "the probability of each kind of object at each point"),
		maps: localize('scaffoldViews.maps', "height {0}, {1} maps"),
		total: localize('scaffoldViews.total', "{0} weights in all."),
		weights: localize('scaffoldViews.weights', "{0} weights"),
		count: localize('scaffoldViews.count', "{0} of {1} labels."),
		characterCount: localize('scaffoldViews.characterCount', "{0} of {1} characters."),
		alphabetFound: localize('scaffoldViews.alphabetFound', "{0} different characters, {1} in all, in {2}"),
		input: localize('scaffoldViews.input', "Line Image"),
		inputDetail: localize('scaffoldViews.inputDetail', "{0} pixels high, any width, {1}"),
		grey: localize('scaffoldViews.grey', "in grey"),
		colour: localize('scaffoldViews.colour', "in colour"),
		convolution: localize('scaffoldViews.convolution', "Convolution"),
		convolutionDetail: localize('scaffoldViews.convolutionDetail', "{0} kernel, {1} filters"),
		groupnorm: localize('scaffoldViews.groupnorm', "Group Normalisation"),
		groupnormDetail: localize('scaffoldViews.groupnormDetail', "{0} groups"),
		maxpool: localize('scaffoldViews.maxpool', "Max Pooling"),
		maxpoolDetail: localize('scaffoldViews.maxpoolDetail', "{0} window"),
		reshape: localize('scaffoldViews.reshape', "Reshape"),
		reshapeDetail: localize('scaffoldViews.reshapeDetail', "each column of the line becomes one vector"),
		lstm: localize('scaffoldViews.lstm', "Horizontal Bidirectional LSTM"),
		lstmDetail: localize('scaffoldViews.lstmDetail', "{0} units each way, along the rows"),
		verticalLstm: localize('scaffoldViews.verticalLstm', "Vertical Bidirectional LSTM"),
		verticalLstmDetail: localize('scaffoldViews.verticalLstmDetail', "{0} units each way, down the columns"),
		linear: localize('scaffoldViews.linear', "Output"),
		linearDetail: localize('scaffoldViews.linearDetail', "the probability of each label at each column"),
		dropout: localize('scaffoldViews.dropout', "dropout {0}"),
		short: {
			input: localize('scaffoldViews.shortInput', "Input"),
			convolution: localize('scaffoldViews.shortConvolution', "Conv"),
			groupnorm: localize('scaffoldViews.shortGroupnorm', "Norm"),
			maxpool: localize('scaffoldViews.shortMaxpool', "Pool"),
			reshape: localize('scaffoldViews.shortReshape', "Reshape"),
			lstm: localize('scaffoldViews.shortLstm', "BiLSTM \u2194"),
			verticalLstm: localize('scaffoldViews.shortVerticalLstm', "BiLSTM \u2195"),
			linear: localize('scaffoldViews.shortLinear', "Output"),
		},
		shape: localize('scaffoldViews.shape', "height {0}, {1} channels"),
		features: localize('scaffoldViews.features', "{0} features"),
		labels: localize('scaffoldViews.labels', "{0} labels"),
		width: localize('scaffoldViews.width', "width ÷ {0}"),
		blank: localize('scaffoldViews.blank', "blank: no character"),
		space: localize('scaffoldViews.space', "a space"),
		compared: localize('scaffoldViews.compared', "Character error rate {0}, word error rate {1}, on {2} pages, in {3}"),
		comparedPage: localize('scaffoldViews.comparedPage', "Character error rate {0}, word error rate {1}"),
		compareRead: localize('scaffoldViews.compareRead', "Text Read"),
		compareTruth: localize('scaffoldViews.compareTruth', "Ground Truth"),
		compareReadDiff: localize('scaffoldViews.compareReadDiff', "Not in the ground truth: read in place of what is there, or read where nothing is"),
		compareTruthDiff: localize('scaffoldViews.compareTruthDiff', "Not in the text read: read otherwise, or not read"),
		noRate: localize('scaffoldViews.noRate', "none"),
		kinds: {
			blank: localize('scaffoldViews.kindBlank', "Blank"),
			latin: localize('scaffoldViews.kindLatin', "Latin Letter"),
			letter: localize('scaffoldViews.kindLetter', "Other Letter"),
			mark: localize('scaffoldViews.kindMark', "Combining Mark"),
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
		function detailMaximise(win, on) {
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
			win.querySelector('.detail-max').addEventListener('click', function() { detailMaximise(win, !win.classList.contains('maximised')); });
			win.querySelector('.detail-hide').addEventListener('click', function() { detailHide(win, true); });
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
			(host.dataset.file || '').replace(/[{][{]([\\w-]+)(:stem|:dir)?[}][}]/g, function(_, id) {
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
		// ── A text with OK that runs its step: OK, or Enter, clicks the step's own Run ──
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
		// its last extension, {{id:dir}} its folder
		function viewPath(template) {
			return template.replace(/[{][{]([\\w-]+)(:stem|:dir)?[}][}]/g, function(_, id, filter) {
				var taken = pagesOf(id);
				var value = taken ? taken.pages[taken.at].path : inputRaw(id);
				return filter === ':stem' ? value.replace(/[.][^./\\\\]*$/, '') : filter === ':dir' ? value.replace(/[\\/\\\\][^/\\\\]*$/, '') : value;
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
		// Esc takes the lens away
		document.addEventListener('keydown', function(event) {
			if (event.key === 'Escape') {
				lensHosts.forEach(function(view) { if (view.lensOn) { lensSwitch(view, false); } });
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
		// ── A model's window: its layers one after the other, and its alphabet ──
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
				default: return described(String(layer.kind || ''), '');
			}
		}
		// The input: a line image for a recognition model, the page scaled for a segmentation model
		function inputDescription(model) {
			var input = model.input || {};
			var colour = input.channels === 3 ? VIEW_TEXT.colour : VIEW_TEXT.grey;
			return isSegmenter(model)
				? [VIEW_TEXT.pageInput, fillText(VIEW_TEXT.pageInputDetail, { '0': input.height, '1': colour })]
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
		// pooling or a normalisation links each node to its own; the other layers link every node to every one. The
		// number of nodes grows with the size of the layer, from 3 to 7; the links' strengths are drawn, not the weights'.
		function svgElement(name, attributes, parent) {
			var element = document.createElementNS(SVG_NS, name);
			Object.keys(attributes).forEach(function(key) { element.setAttribute(key, String(attributes[key])); });
			if (parent) { parent.appendChild(element); }
			return element;
		}
		function renderDiagram(view, model) {
			var svg = view.querySelector('.model-diagram');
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
			var nodes = function(size) { return Math.min(7, Math.max(3, Math.round(Math.log2(Math.max(2, size || 2))))); };
			// From left to right, the names under the columns; or, in the window of a VGSL, from top to bottom, a row of
			// nodes for each layer, as high as its block in the list beside it, the names on the right
			var vertical = svg.classList.contains('vertical');
			var step = vertical ? 58 : 56, gap = 24, radius = 7, top = 22, rows = 7, start = vertical ? 30 : 40;
			var across = top + (rows - 1) * gap + (vertical ? 0 : 52);
			var width = vertical ? across + 140 : start + (columns.length - 1) * step + 40;
			var height = vertical ? start + (columns.length - 1) * step + 30 : across;
			svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
			if (vertical) { svg.setAttribute('width', String(width)); svg.setAttribute('height', String(height)); }
			// A pseudo-random draw, the same every time, for the strengths of the links and the shades of the nodes
			var seed = 7;
			var random = function() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
			var places = columns.map(function(column, index) {
				var count = column.kind === 'maxpool' || column.kind === 'groupnorm' ? null : nodes(column.size);
				return { column: column, count: count, along: start + index * step };
			});
			// A pooling and a normalisation keep the nodes of the layer before them
			places.forEach(function(place, index) { if (place.count === null) { place.count = places[index - 1].count; } });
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
					svgElement('circle', { class: 'nn-node', cx: centre[0], cy: centre[1], r: radius, 'fill-opacity': (0.25 + random() * 0.75).toFixed(2) }, group);
				}
				// An LSTM feeds its state back to itself, from one column of the line to the next: a loop on its first node
				if (place.column.kind === 'lstm') {
					var first = point(place, 0);
					if (vertical) {
						var x0 = first[0] - radius;
						svgElement('path', { class: 'nn-loop', d: 'M' + x0 + ' ' + (first[1] - 5) + ' C' + (x0 - 14) + ' ' + (first[1] - 12) + ' ' + (x0 - 14) + ' ' + (first[1] + 12) + ' ' + x0 + ' ' + (first[1] + 5) }, group);
					} else {
						var y0 = first[1] - radius;
						svgElement('path', { class: 'nn-loop', d: 'M' + (first[0] - 5) + ' ' + y0 + ' C' + (first[0] - 12) + ' ' + (y0 - 14) + ' ' + (first[0] + 12) + ' ' + (y0 - 14) + ' ' + (first[0] + 5) + ' ' + y0 }, group);
					}
				}
				var nameAt = vertical ? [across + 16, place.along - 2] : [place.along, height - 26];
				var sizeAt = vertical ? [across + 16, place.along + 11] : [place.along, height - 12];
				svgElement('text', { class: 'nn-name', x: nameAt[0], y: nameAt[1] }, group).textContent = place.column.short;
				svgElement('text', { class: 'nn-size', x: sizeAt[0], y: sizeAt[1] }, group).textContent = String(place.column.label == null ? '' : place.column.label);
			});
		}
		// The alphabet, sorted by the heading clicked and filtered by what is written: one character finds the labels
		// that begin with it, anything longer a code point, a category or a kind
		function alphabetKey(row, key) {
			return key === 'label' || key === 'count' ? row[key] : key === 'codepoints' ? (row.codepoints || []).join(' ')
				: key === 'kind' ? row.kindText || VIEW_TEXT.kinds[row.kind] || row.kind : String(row[key] || '');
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
		// The rows of a window's alphabet: a recognition model's labels, or the characters wanted of a transcription
		function alphabetRows(view) {
			if (view.dataset.kind === 'alphabet') { return view.alphabetData ? view.alphabetData.characters : null; }
			return view.modelData && !isSegmenter(view.modelData) ? view.modelData.labels : null;
		}
		function renderAlphabet(view) {
			var all = alphabetRows(view);
			if (!all) { return; }
			var query = view.querySelector('.model-filter').value.trim().toLowerCase();
			var single = Array.from(query).length === 1;
			var rows = all.filter(function(row) {
				if (!query) { return true; }
				var text = String(row.text || '');
				if (single) { return text.normalize('NFD').toLowerCase().indexOf(query.normalize('NFD')) === 0; }
				return [String(row.label == null ? '' : row.label), text, alphabetKey(row, 'codepoints'), String(row.category || ''), alphabetKey(row, 'kind')].join(' ').toLowerCase().indexOf(query) >= 0;
			});
			var key = view.alphabetSort;
			var sign = view.alphabetDescending ? -1 : 1;
			rows.sort(function(a, b) {
				var x = alphabetKey(a, key);
				var y = alphabetKey(b, key);
				var order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
				return (order || (a.label || 0) - (b.label || 0)) * sign;
			});
			view.querySelectorAll('table.model-table th[data-sort]').forEach(function(heading) {
				setSortArrow(heading, heading.dataset.label, heading.dataset.sort === key, view.alphabetDescending);
			});
			var body = view.querySelector('table.model-table tbody');
			body.textContent = '';
			// A cell for each heading of the table, in its order
			var keys = Array.prototype.map.call(view.querySelectorAll('table.model-table th[data-sort]'), function(heading) { return heading.dataset.sort; });
			rows.forEach(function(row) {
				var tr = document.createElement('tr');
				keys.forEach(function(key) { tr.appendChild(alphabetCell(row, key)); });
				body.appendChild(tr);
			});
			view.querySelector('.model-count').textContent = fillText(view.dataset.kind === 'alphabet' ? VIEW_TEXT.characterCount : VIEW_TEXT.count, { '0': numberText(rows.length), '1': numberText(all.length) });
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
			cell.className = row.kind === 'blank' || !text.trim() ? 'alpha-char alpha-blank' : 'alpha-char';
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
				cell.textContent = row.kind === 'blank' ? VIEW_TEXT.blank : !text.trim() ? VIEW_TEXT.space : text;
			}
			return cell;
		}
		stepViewBoxes.forEach(function(view) {
			if (view.dataset.kind !== 'model' && view.dataset.kind !== 'alphabet') { return; }
			// A model's labels in their order; the characters wanted the most frequent first
			view.alphabetSort = view.dataset.kind === 'alphabet' ? 'count' : 'label';
			view.alphabetDescending = view.dataset.kind === 'alphabet';
			view.querySelector('.model-filter').addEventListener('input', function() { renderAlphabet(view); });
			view.querySelectorAll('table.model-table th[data-sort]').forEach(function(heading) {
				heading.addEventListener('click', function() {
					view.alphabetDescending = view.alphabetSort === heading.dataset.sort ? !view.alphabetDescending : false;
					view.alphabetSort = heading.dataset.sort;
					renderAlphabet(view);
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
				var name = document.createElement('td');
				name.className = 'class-name';
				name.textContent = String(row.name || '');
				var group = document.createElement('td');
				group.textContent = VIEW_TEXT.groups[row.group] || String(row.group || '');
				tr.append(channel, name, group);
				body.appendChild(tr);
			});
			var note = model.topline === true ? VIEW_TEXT.toplines : model.topline === null ? VIEW_TEXT.centrelines : VIEW_TEXT.baselines;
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
			body.hidden = false;
		}
		// A rate as a percentage, one decimal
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
				rates.textContent = fillText(VIEW_TEXT.comparedPage, { '0': rateText(page.cer), '1': rateText(page.wer) });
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
			fillStatus(status, VIEW_TEXT.compared, { '0': rateText(msg.comparison.cer), '1': rateText(msg.comparison.wer), '2': String(msg.comparison.pages.length), '3': msg.name || '' }, ['3']);
			status.classList.remove('missing');
			renderCompare(view);
			body.hidden = false;
		}
		// The characters wanted of a transcription, in a table
		function renderAlphabetView(view, msg) {
			var status = view.querySelector('.step-view-status');
			var body = view.querySelector('.step-view-body');
			view.alphabetData = msg.found ? msg.alphabet : null;
			if (!view.alphabetData) {
				fillStatus(status, msg.error || view.dataset.empty, {}, []);
				status.classList.toggle('missing', !!msg.error);
				body.hidden = true;
				return;
			}
			var characters = view.alphabetData.characters;
			var total = typeof view.alphabetData.total === 'number' ? view.alphabetData.total : characters.reduce(function(sum, row) { return sum + (row.count || 0); }, 0);
			fillStatus(status, VIEW_TEXT.alphabetFound, { '0': numberText(characters.length), '1': numberText(total), '2': msg.name || '' }, ['2']);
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
			if (view.dataset.kind === 'model') {
				renderModelView(view, msg);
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
			var count = (msg.shapes || []).length;
			var message = msg.error || (!msg.found ? view.dataset.empty
				: view.dataset.kind === 'layout' ? (count ? VIEW_TEXT.lines : VIEW_TEXT.noLines) : VIEW_TEXT.read);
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
					if (field) { field.value = msg.path; }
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
			// Junicode and its supplement, from Pollis's own files, for the text read and the characters of an alphabet; once
			// Junicode is loaded, the alphabets are drawn again, their characters of no width on a dotted circle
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
