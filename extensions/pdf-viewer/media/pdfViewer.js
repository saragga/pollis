/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pollis in the viewer of pdf.js: its options before it starts, the PDF from the extension, saving through it, the
// modes of Explore > PDF Files, the toolbar (the sidebars' toggles, the zoom over the pages), the left sidebar with Pages,
// Outline and Search, and the tools sidebar at the right: Select Area, the markup tools, Print, Save and More on top,
// then the text, the table and the picture of an area, and the Poppler tools (poppler.js). Runs after pdf.mjs, before
// viewer.mjs.

import { areaCells, areaText, cellsCsv, cellsTabbed, pageWords } from './cells.js';
import { popplerTools } from './poppler.js';

const vscode = acquireVsCodeApi();
const config = JSON.parse(document.getElementById('pollis-config').textContent);
const T = config.text;

/** How many rows of a table the sidebar shows. */
const MAX_ROWS = 60;
/** The scale of the picture of an area: two pixels to a point. */
const AREA_SCALE = 2;

const post = message => vscode.postMessage(message);
const app = () => window.PDFViewerApplication;
const format = (template, ...values) => template.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)]));
const round = value => Math.round(value * 10) / 10;

function element(tag, className, text) {
	const node = document.createElement(tag);
	if (className) {
		node.className = className;
	}
	if (text !== undefined) {
		node.textContent = text;
	}
	return node;
}

function button(label, title, onClick) {
	const node = element('button', 'pollisButton', label);
	node.type = 'button';
	if (title) {
		node.title = title;
	}
	node.addEventListener('click', onClick);
	return node;
}

// ---- The colours of the theme of Pollis: pdf.js draws in light or dark as the theme is

function applyTheme() {
	const classes = document.body.classList;
	const dark = classes.contains('vscode-dark') || (classes.contains('vscode-high-contrast') && !classes.contains('vscode-high-contrast-light'));
	document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
new MutationObserver(applyTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
applyTheme();

// ---- The options of the viewer, before it starts

let optionsSet = false;
function setOptions(event) {
	if (optionsSet || event.detail?.source !== window) {
		return;
	}
	optionsSet = true;
	const options = window.PDFViewerApplicationOptions;
	options.set('disablePreferences', true);
	options.set('defaultUrl', '');
	options.set('disableHistory', true);
	// The scripts of forms need a sandbox that a webview does not give; the fields are filled in without them
	options.set('enableScripting', false);
	options.set('fontExtraProperties', true);
	options.set('cMapUrl', config.urls.cmaps);
	options.set('standardFontDataUrl', config.urls.standardFonts);
	options.set('wasmUrl', config.urls.wasm);
	options.set('iccUrl', config.urls.iccs);
	options.set('localeProperties', { lang: config.language });
	window.PDFViewerApplication.initializedPromise.then(onInitialized);
}
// The viewer announces itself on the document of the frame around it when it can reach it, else on its own
document.addEventListener('webviewerloaded', setOptions);
try {
	parent.document.addEventListener('webviewerloaded', setOptions);
} catch {
	// The frame around is of another origin
}

/**
 * Once the viewer has started: the box of the area follows the pages, a new document drops what was read of the one
 * before, and a mode waits for the markup tools and the outline of the document. Select Area and a markup tool of
 * pdf.js are not on together.
 */
function onInitialized() {
	const { eventBus } = app();
	for (const name of ['pagerendered', 'scalechanging', 'rotationchanging', 'pagesinit']) {
		eventBus.on(name, () => setTimeout(redrawBox));
	}
	eventBus.on('documentloaded', () => wordsCache.clear());
	eventBus.on('annotationeditoruimanager', () => {
		editorReady = true;
		setTimeout(applyMode);
	});
	eventBus.on('outlineloaded', event => {
		outlineCount = event.outlineCount ?? 0;
		setTimeout(applyMode);
	});
	// The tabs of the left sidebar follow the view pdf.js shows
	eventBus.on('sidebarviewchanged', event => {
		if (event.view === THUMBS_VIEW || event.view === OUTLINE_VIEW) {
			leftView = event.view;
			markLeftTabs();
		}
	});
	eventBus.on('annotationeditormodechanged', event => {
		editorMode = event.mode;
		if (editorMode > 0 && selecting) {
			setSelecting(false);
		}
	});
}

// ---- The modes of Explore > PDF Files

/** The markup tools of pdf.js (AnnotationEditorType), by mode: Highlight, Add or Edit Text, Add or Edit Images, and Draw. */
const EDITOR_MODES = { highlight: 9, text: 3, image: 13, draw: 15 };
/** The tools of the sidebar, by mode, and for Extract Pages what it saves as: One File. */
const TOOL_MODES = { extract: ['split', 'one'], merge: ['merge'], convert: ['convert'] };
/** No markup tool (AnnotationEditorType.NONE). */
const NO_EDITOR = 0;
/** The pages and the outline in the left sidebar of pdf.js (SidebarView.THUMBS and SidebarView.OUTLINE). */
const THUMBS_VIEW = 1;
const OUTLINE_VIEW = 2;

/** Whether the markup tools of pdf.js are ready for the document open, and the one that is on. */
let editorReady = false;
let editorMode = NO_EDITOR;
/** The number of entries of the document's outline, once pdf.js has read it. */
let outlineCount;
/** The mode asked for, until the document is ready for it. */
let pendingMode;

function setMode(mode) {
	pendingMode = mode;
	applyMode();
}

/** Puts the viewer in the mode asked for, once the document has what the mode needs. */
function applyMode() {
	const mode = pendingMode;
	// A file that forbids changes has no markup tools: only their modes wait for them
	if (!mode || !app()?.pdfDocument || (mode in EDITOR_MODES && !editorReady) || (mode === 'read' && outlineCount === undefined)) {
		return;
	}
	pendingMode = undefined;
	const { eventBus } = app();
	const editor = EDITOR_MODES[mode] ?? NO_EDITOR;
	if (editorReady && editor !== editorMode) {
		eventBus.dispatch('switchannotationeditormode', { source: window, mode: editor });
	}
	setSelecting(mode === 'crop');
	if (mode === 'read') {
		setToolsShown(false, true);
		// The outline, else the thumbnails of the pages
		showLeftView(outlineCount ? OUTLINE_VIEW : THUMBS_VIEW);
	} else if (TOOL_MODES[mode]) {
		setToolsShown(true, true);
		poppler.openTool(...TOOL_MODES[mode]);
	} else {
		// Select Area and the markup tools are on top of the tools sidebar
		setToolsShown(true, true);
	}
}

/** The worker of pdf.js, made from its text: a webview cannot start a worker from the extension's files, another origin. */
let workerPort;
async function getWorkerPort() {
	workerPort ??= (async () => {
		const code = await (await fetch(config.urls.worker)).text();
		return new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
	})();
	return workerPort;
}

/** The name of the file without .pdf, for the names of what is saved from it. */
let fileName = config.name;
const stem = () => fileName.replace(/\.pdf$/i, '');

/** Opens the bytes of the PDF; when it is written again, keeps the page and the zoom. */
async function openDocument(message) {
	const viewer = app();
	await viewer.initializedPromise;
	takeOverSaving(viewer);
	window.PDFViewerApplicationOptions.set('workerPort', await getWorkerPort());
	fileName = message.name;
	// The markup tools and the outline are the new document's
	editorReady = false;
	outlineCount = undefined;
	if (message.mode) {
		pendingMode = message.mode;
	}
	const keep = message.reload && viewer.pdfDocument ? { page: viewer.page, scale: viewer.pdfViewer.currentScaleValue, top: viewer.pdfViewer.container.scrollTop } : undefined;
	if (keep) {
		viewer.eventBus.on('pagesinit', () => {
			viewer.pdfViewer.currentScaleValue = keep.scale;
			viewer.page = Math.min(keep.page, viewer.pagesCount);
			viewer.pdfViewer.container.scrollTop = keep.top;
		}, { once: true });
	}
	if (message.page) {
		viewer.eventBus.on('pagesinit', () => showPage(message.page), { once: true });
	}
	if (message.place) {
		viewer.eventBus.on('pagesinit', () => showPlace(message.place), { once: true });
	}
	setAddLabel(message.addLabel);
	try {
		await viewer.open({ data: message.data, filename: message.name, isEvalSupported: false, useWorkerFetch: false });
	} catch (error) {
		post({ command: 'warn', text: format(T.openFailed, message.name, error?.message ?? String(error)) });
		return;
	}
	poppler.documentOpened();
	sendSource(viewer.pdfDocument);
	applyMode();
	if (message.caption) {
		await showCaption(message.caption);
	}
	if (area && area.page > viewer.pagesCount) {
		clearArea();
	} else if (area) {
		await computeArea();
	}
}

/**
 * Tells the extension the LaTeX source the PDF names, PollisSource in its document information, which Pollis writes in
 * the PDFs it compiles, for Edit the LaTeX Source in the title bar; or that it names none.
 */
async function sendSource(documentProxy) {
	const metadata = await documentProxy?.getMetadata().catch(() => undefined);
	// A Map in this pdf.js, an object in earlier ones
	const custom = metadata?.info?.Custom;
	const source = custom instanceof Map ? custom.get('PollisSource') : custom?.PollisSource;
	post({ command: 'source', source: typeof source === 'string' && source ? source : undefined });
}

/** Goes to page `page` (from 1), or to the last one; once the pages are laid out, when the document is still opening. */
function showPage(page) {
	const viewer = app();
	if (viewer.pagesCount) {
		viewer.page = Math.min(Math.max(1, page), viewer.pagesCount);
	} else {
		viewer.eventBus.on('pagesinit', () => showPage(page), { once: true });
	}
}

/**
 * Goes to the page where a line starts with `caption`, such as `Table 2`: a caption ("Table 2." or "Table 2:") first,
 * else a line that starts with it, else any mention; stays on the page shown when there is none.
 */
async function showCaption(caption) {
	const documentProxy = app().pdfDocument;
	const words = caption.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
	// Not followed by a digit: Table 2 is not Table 21, nor Table 2.1
	const patterns = [
		new RegExp('(^|\\n)\\s*' + words + '\\s*[.:](?!\\d)', 'i'),
		new RegExp('(^|\\n)\\s*' + words + '(?![\\d.])', 'i'),
		new RegExp(words + '(?![\\d.])', 'i'),
	];
	const found = [];
	for (let n = 1; n <= documentProxy.numPages && !found[0]; n++) {
		const items = (await (await documentProxy.getPage(n)).getTextContent()).items;
		const text = items.map(item => item.str + (item.hasEOL ? '\n' : '')).join('');
		patterns.forEach((pattern, i) => {
			if (found[i] === undefined && pattern.test(text)) {
				found[i] = n;
			}
		});
	}
	const page = found.find(n => n !== undefined);
	// The whole page shows, so that a table at its foot is in view
	app().pdfViewer.currentScaleValue = 'page-fit';
	if (page) {
		showPage(page);
	}
}

/**
 * Save, and the files of the viewer's attachments, go to a dialog of Pollis: a webview cannot download. An attachment
 * of a kind the tools show, such as a CSV file, is shown in the tools sidebar, with Save... beside it.
 */
let savingTaken = false;
function takeOverSaving(viewer) {
	if (savingTaken || !viewer.downloadManager) {
		return;
	}
	savingTaken = true;
	viewer.downloadManager.download = (data, _url, filename) => post({ command: 'saveAs', kind: 'pdf', name: filename || fileName, data });
	viewer.downloadManager.openOrDownloadData = (data, filename) => {
		if (poppler.shows(filename)) {
			setToolsShown(true, false);
			poppler.showAttachment(filename, data);
			return false;
		}
		post({ command: 'saveAs', kind: /\.pdf$/i.test(filename) ? 'pdf' : 'other', name: filename, data });
		return false;
	};
}

window.addEventListener('message', event => {
	const message = event.data;
	if (message?.command === 'open') {
		openDocument(message);
	} else if (message?.command === 'page') {
		showPage(message.page);
	} else if (message?.command === 'place') {
		showPlace(message.place);
	} else if (message?.command === 'mode') {
		setMode(message.mode);
	} else if (message?.command === 'caption') {
		showCaption(message.caption);
	} else if (message?.command === 'addTable') {
		setAddLabel(message.label);
	} else if (message?.command === 'normalised') {
		normalised(message);
	} else if (['popplerResult', 'popplerStatus', 'fileRead', 'colorized'].includes(message?.command)) {
		poppler.received(message);
	} else if (message?.command === 'themeChanged') {
		poppler.recolor();
	} else if (message?.command === 'menuChoice') {
		menuChosen(message);
	}
});

// ---- The menus of pdf.js (the >> menu and the menus of the Pages pane) as Pollis' menus: native on macOS, with check
// marks for what is on and greyed-out items for what cannot be done. Each item is pdf.js' own button, clicked when chosen

let menuToken = 0;
let openMenu;

/** Whether an element is shown: pdf.js hides what does not apply with display none, the hidden class or attribute. */
const isShown = element => !element.hidden && !element.classList.contains('hidden') && getComputedStyle(element).display !== 'none';

/** The items of a pdf.js menu: its buttons, also those inside its groups (tools, scrolling, spreads), with lines between the groups. */
function menuItems(container) {
	const items = [];
	addMenuItems(container, items);
	while (items.length && items[items.length - 1].separator) {
		items.pop();
	}
	return items;
}

function addMenuItems(container, items) {
	for (const child of container.children) {
		if (!isShown(child)) {
			continue;
		}
		if (child.classList.contains('horizontalToolbarSeparator')) {
			if (items.length && !items[items.length - 1].separator) {
				items.push({ separator: true });
			}
		} else if (child.tagName === 'BUTTON' && child.id) {
			const label = child.textContent.trim() || child.title;
			if (label) {
				const checked = child.classList.contains('toggled') || child.getAttribute('aria-checked') === 'true' || child.getAttribute('aria-selected') === 'true';
				items.push({ id: child.id, label, checked, enabled: !child.disabled });
			}
		} else if (child.tagName === 'DIV') {
			addMenuItems(child, items);
		}
	}
}

function showMenu(trigger, container) {
	postMenu(trigger, menuItems(container));
}

/** Shows `items` below `trigger`; the chosen item's id goes to `choose`, else its pdf.js button of that id is clicked. */
function postMenu(trigger, items, choose) {
	if (!items.length) {
		return;
	}
	const bounds = trigger.getBoundingClientRect();
	// aria-expanded stays false: pdf.js shows its own menu where it is true
	openMenu = { token: ++menuToken, trigger, choose };
	post({ command: 'menu', token: openMenu.token, menu: { items, anchor: { x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height } } });
}

function menuChosen(message) {
	if (!openMenu || message.token !== openMenu.token) {
		return;
	}
	const { trigger, choose } = openMenu;
	openMenu = undefined;
	if (choose && message.id) {
		choose(message.id);
		return;
	}
	const button = !choose && message.id && document.getElementById(message.id);
	if (button && !button.disabled) {
		button.click();
	} else {
		trigger.focus({ preventScroll: true });
	}
}

/** The menu a click or a key opens: the >> menu, or a menu of the Pages pane. */
function menuOf(target) {
	const trigger = target.closest?.('#secondaryToolbarToggleButton, button.hasPopupMenu');
	if (!trigger) {
		return undefined;
	}
	const container = trigger.id === 'secondaryToolbarToggleButton'
		? document.getElementById('secondaryToolbarButtonContainer')
		: document.getElementById(trigger.getAttribute('aria-controls'));
	return container ? { trigger, container } : undefined;
}

window.addEventListener('click', event => {
	const menu = menuOf(event.target);
	if (menu) {
		event.preventDefault();
		event.stopImmediatePropagation();
		showMenu(menu.trigger, menu.container);
	}
}, true);

window.addEventListener('keydown', event => {
	if (!['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
		return;
	}
	const menu = menuOf(event.target);
	if (menu) {
		event.preventDefault();
		event.stopImmediatePropagation();
		showMenu(menu.trigger, menu.container);
	}
}, true);

// ---- The toolbar: the toggles of the two sidebars at the left, and the page number and the zoom over the pages

const outer = document.getElementById('outerContainer');
const viewerContainer = document.getElementById('viewerContainer');

// The arrows to the previous and the next page go; the page number moves beside the zoom, the two in the middle
for (const id of ['previous', 'next']) {
	document.getElementById(id).parentElement.hidden = true;
}
const pageGroup = document.getElementById('numPages').parentElement;
pageGroup.classList.add('pollisPageGroup');
document.getElementById('toolbarViewerMiddle').prepend(pageGroup);

const selectButton = element('button', 'toolbarButton pollisSelectArea');
selectButton.type = 'button';
selectButton.title = T.selectAreaTitle;
selectButton.setAttribute('aria-pressed', 'false');
selectButton.appendChild(element('span', '', T.selectArea));

// The menu of >> is More: pdf.js calls it Tools, the name of the sidebar. Without its l10n ids, pdf.js leaves it as it is
const moreButton = document.getElementById('secondaryToolbarToggleButton');
moreButton.removeAttribute('data-l10n-id');
moreButton.title = T.more;
const moreLabel = moreButton.querySelector('span');
moreLabel.removeAttribute('data-l10n-id');
moreLabel.textContent = T.more;

// The toggle of the tools sidebar, beside that of the left sidebar
const toolsToggle = element('button', 'toolbarButton pollisToolsToggle');
toolsToggle.type = 'button';
toolsToggle.setAttribute('aria-controls', 'pollisTools');
toolsToggle.appendChild(element('span', '', T.showTools));
toolsToggle.addEventListener('click', () => setToolsShown(tools.hidden, true));

// ---- The left sidebar: Pages, Outline and Search, as tabs in place of the menu of pdf.js's views

const viewsManager = document.getElementById('viewsManager');
const outlineMenuItem = document.getElementById('outlinesViewMenu');
const leftTabs = element('div', 'pollisLeftTabs');
leftTabs.setAttribute('role', 'tablist');
const leftTab = (label, view) => {
	const tab = element('button', 'pollisLeftTab', label);
	tab.type = 'button';
	tab.setAttribute('role', 'tab');
	tab.addEventListener('click', () => showLeftView(view));
	leftTabs.appendChild(tab);
	return tab;
};
const LEFT_TABS = { [THUMBS_VIEW]: leftTab(T.pages, THUMBS_VIEW), [OUTLINE_VIEW]: leftTab(T.outline, OUTLINE_VIEW), search: leftTab(T.search, 'search') };
document.getElementById('viewsManagerTitle').prepend(leftTabs);

// Search: the find bar of pdf.js, moved from below the magnifying glass into the left sidebar
const searchPane = element('div', 'pollisSearchPane');
searchPane.id = 'pollisSearchPane';
document.getElementById('viewsManagerContent').appendChild(searchPane);
const findButton = document.getElementById('viewFindButton');
searchPane.appendChild(document.getElementById('findbar'));
findButton.parentElement.hidden = true;

/** The view of the left sidebar shown: pdf.js's Pages or Outline, or Search. */
let leftView = THUMBS_VIEW;
function markLeftTabs() {
	viewsManager.classList.toggle('pollisSearching', leftView === 'search');
	for (const [view, tab] of Object.entries(LEFT_TABS)) {
		const selected = String(leftView) === view;
		tab.classList.toggle('selected', selected);
		tab.setAttribute('aria-selected', String(selected));
	}
}

// Ctrl+F (Cmd+F on macOS) opens Search, as the magnifying glass of pdf.js did
window.addEventListener('keydown', event => {
	if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
		event.preventDefault();
		event.stopImmediatePropagation();
		showLeftView('search');
	}
}, true);

/** Shows a view of the left sidebar, opening it; Search puts the cursor in the field to search. */
function showLeftView(view) {
	const manager = app()?.viewsManager;
	if (!manager) {
		return;
	}
	if (view === 'search') {
		leftView = 'search';
		markLeftTabs();
		manager.open();
		app().findBar?.open();
	} else {
		leftView = view;
		markLeftTabs();
		manager.switchView(view, true);
	}
}

// Outline is off for a PDF without one, as its item of pdf.js's menu is
new MutationObserver(() => {
	LEFT_TABS[OUTLINE_VIEW].disabled = outlineMenuItem.disabled;
}).observe(outlineMenuItem, { attributes: true, attributeFilter: ['disabled'] });
markLeftTabs();

/** A button of the tools sidebar that turns every page a quarter turn, as Rotate of pdf.js's More menu did. */
function rotateButton(label, className, eventName) {
	const button = element('button', `toolbarButton ${className}`);
	button.type = 'button';
	button.title = label;
	button.appendChild(element('span', '', label));
	button.addEventListener('click', () => app()?.eventBus.dispatch(eventName, { source: window }));
	return button;
}
const rotateGroup = element('div', 'toolbarHorizontalGroup pollisRotateGroup');
rotateGroup.append(rotateButton(T.rotateCcw, 'pollisRotateCcw', 'rotateccw'), rotateButton(T.rotateCw, 'pollisRotateCw', 'rotatecw'));
// Rotate is in the sidebar, so the More menu no longer lists it
for (const id of ['pageRotateCw', 'pageRotateCcw']) {
	document.getElementById(id).hidden = true;
}

/**
 * The sidebar at the right of the pages: on top, Select Area, the markup tools of pdf.js, moved from the toolbar, and
 * Rotate; below, the Area of Select Area and the Poppler tools, which scroll. Print, Save and the More menu (>>), which
 * act on the whole document, stay at the right of the toolbar.
 */
const tools = element('aside', 'pollisTools');
tools.id = 'pollisTools';
tools.hidden = true;
const toolsBar = element('div', 'pollisToolsBar');
toolsBar.append(selectButton, document.getElementById('editorModeButtons'), document.getElementById('editorModeSeparator'), rotateGroup);
document.getElementById('viewsManagerToggleButton').after(toolsToggle);
const toolsBody = element('div', 'pollisToolsBody');
tools.append(toolsBar, toolsBody);

// In each row of buttons of the sidebar, the blue moves to the enabled button the pointer goes onto, and stays there
tools.addEventListener('mouseover', event => {
	const target = event.target instanceof Element ? event.target.closest('.pollisButton') : null;
	const row = target?.parentElement;
	if (!target || target.disabled || !row?.classList.contains('pollisButtons')) {
		return;
	}
	row.classList.add('pollisTouched');
	for (const other of row.children) {
		other.classList.toggle('pollisCurrent', other === target);
	}
});

/** Gives the blue of a row back to its first button, as when the button that had it is hidden. */
function resetBlue(row) {
	row.classList.remove('pollisTouched');
	for (const other of row.children) {
		other.classList.remove('pollisCurrent');
	}
}
document.getElementById('mainContainer').appendChild(tools);
const popplerPage = element('div', 'pollisPage');

/** Shows or hides the sidebar; `remember` keeps the choice for the next PDF. */
function setToolsShown(shown, remember) {
	tools.hidden = !shown;
	outer.classList.toggle('pollisToolsOpen', shown);
	toolsToggle.classList.toggle('toggled', shown);
	toolsToggle.setAttribute('aria-expanded', String(shown));
	toolsToggle.title = shown ? T.hideTools : T.showTools;
	toolsToggle.firstChild.textContent = toolsToggle.title;
	if (remember) {
		post({ command: 'toolsShown', shown });
	}
	// The pages fit the narrower view
	window.dispatchEvent(new Event('resize'));
}

/**
 * The Area section: the area once drawn; else, while Select Area is off, how to draw one. While Select Area is on and
 * no area is drawn, it would only repeat what the button says.
 */
function showAreaSection() {
	areaSection.hidden = selecting && !area;
}

/** Select Area: dragging on a page draws an area, shown in the sidebar once drawn. A markup tool of pdf.js goes off. */
let selecting = false;
function setSelecting(on) {
	selecting = on;
	viewerContainer.classList.toggle('pollisSelecting', on);
	selectButton.classList.toggle('toggled', on);
	selectButton.setAttribute('aria-pressed', String(on));
	if (on && editorMode > 0 && editorReady) {
		app().eventBus.dispatch('switchannotationeditormode', { source: window, mode: NO_EDITOR });
	}
	showAreaSection();
}
selectButton.addEventListener('click', () => setSelecting(!selecting));
// Escape clears the area, and then switches Select Area off
document.addEventListener('keydown', event => {
	if (event.key !== 'Escape' || drag) {
		return;
	}
	if (area) {
		clearArea();
	} else if (selecting) {
		setSelecting(false);
	}
});

// ---- The sections of the sidebar

function section(title, parent = toolsBody) {
	const box = element('section', 'pollisSection');
	box.appendChild(element('h2', '', title));
	parent.appendChild(box);
	return box;
}

// The area
const areaSection = section(T.area);
// The hint, with the icon of Select Area in place of {0}
const areaHint = element('p', 'pollisHint');
for (const [i, part] of T.areaHint.split('{0}').entries()) {
	if (i) {
		const icon = element('span', 'pollisInlineIcon pollisSelectAreaIcon');
		icon.setAttribute('aria-hidden', 'true');
		areaHint.appendChild(icon);
	}
	areaHint.append(part);
}
const areaBody = element('div', 'pollisAreaBody');
areaBody.hidden = true;
areaSection.append(areaHint, areaBody);

const areaHeader = element('div', 'pollisAreaHeader');
const areaNumbers = element('span', 'pollisNumbers');
const clearButton = element('button', 'pollisIconButton', '×');
clearButton.type = 'button';
clearButton.title = T.clearArea;
clearButton.setAttribute('aria-label', T.clearArea);
clearButton.addEventListener('click', () => clearArea());
areaHeader.append(areaNumbers, clearButton);

const areaPicture = element('div', 'pollisPicture');
const tableBox = element('div', 'pollisTableBox');
const tableNote = element('p', 'pollisHint');

const settings = element('div', 'pollisSettings');
function numberInput(label, title, value) {
	const wrapper = element('label', 'pollisField');
	wrapper.title = title;
	wrapper.appendChild(element('span', '', label));
	const input = element('input');
	input.type = 'number';
	input.min = '0';
	input.step = '0.5';
	input.value = String(value);
	input.addEventListener('change', () => showTable());
	wrapper.appendChild(input);
	settings.appendChild(wrapper);
	return input;
}
const gapInput = numberInput(T.gap, T.gapTitle, 8);
const rowToleranceInput = numberInput(T.rowTolerance, T.rowToleranceTitle, 3);

// The section the workbench asked for, as Send to Target Tables on the page of a method, with its one button, Table,
// laid out as Send to Ask Pollis: hidden until then
const addTitle = element('h3');
const addButton = button(T.sendTable, T.addTableTitle, () => post({ command: 'addTable', cells: result.cells, page: area.page }));
const addActions = element('div', 'pollisButtons');
addActions.appendChild(addButton);
addTitle.hidden = addActions.hidden = addButton.hidden = true;
function setAddLabel(label) {
	if (label) {
		addTitle.textContent = label;
		addTitle.hidden = addActions.hidden = addButton.hidden = false;
		renderTable();
	}
}

// Normalise Table: the cells rewritten by the rules, in the extension; Undo puts them back
let normaliseToken = 0;
const normaliseButton = button(T.normalise, T.normaliseTitle, () => {
	normaliseButton.disabled = true;
	post({ command: 'normalise', token: ++normaliseToken, cells: result.cells });
});
const undoButton = button(T.undoNormalise, T.undoNormaliseTitle, () => {
	if (result.before) {
		result.cells = result.before;
		result.before = undefined;
		result.marks = undefined;
		renderTable();
	}
});
undoButton.hidden = true;
function normalised(message) {
	if (message.token !== normaliseToken) {
		return;
	}
	normaliseButton.disabled = false;
	if (message.error) {
		post({ command: 'warn', text: message.error });
		return;
	}
	result.before = result.cells.map(row => row.slice());
	result.cells = message.cells;
	result.marks = { changed: new Set(message.changed.map(([i, j]) => `${i},${j}`)), flagged: new Set(message.flagged.map(([i, j]) => `${i},${j}`)) };
	const notes = [message.changed.length ? format(T.normalised, message.changed.length) : T.normalisedNone];
	if (message.flagged.length) {
		notes.push(format(T.cutPowers, message.flagged.length));
	}
	if (message.notNumbers) {
		notes.push(format(T.notNumbers, message.notNumbers));
	}
	renderTable(notes.join(' '));
}

const areaActions = element('div', 'pollisButtons');
areaActions.append(
	normaliseButton,
	undoButton,
	button(T.editRules, T.editRulesTitle, () => post({ command: 'editRules' })),
	button(T.copyText, undefined, () => post({ command: 'copy', text: result.text })),
	button(T.copyTable, T.copyTableTitle, () => post({ command: 'copy', text: cellsTabbed(result.cells) })),
	button(T.saveCsv, undefined, () => post({ command: 'saveAs', kind: 'csv', name: `${areaName()} table.csv`, data: new TextEncoder().encode(cellsCsv(result.cells) + '\n') })),
	button(T.savePng, undefined, async () => post({ command: 'saveAs', kind: 'png', name: `${areaName()} area.png`, data: await pngBytes(result.picture) })),
);
const askTitle = element('h3', '', T.sendToAsk);
const askActions = element('div', 'pollisButtons');
askActions.append(
	button(T.sendText, T.sendTextTitle, () => post({ command: 'ask', kind: 'file', name: `${areaName()} area.txt`, content: result.text })),
	button(T.sendTable, T.sendTableTitle, () => post({ command: 'ask', kind: 'file', name: `${areaName()} table.csv`, content: cellsCsv(result.cells) })),
	button(T.sendImage, T.sendImageTitle, () => post({ command: 'ask', kind: 'image', name: `${areaName()} area.png`, content: result.picture.toDataURL('image/png') })),
);
areaBody.append(areaHeader, areaPicture, tableBox, tableNote, settings, areaActions, addTitle, addActions, askTitle, askActions);

// ---- Select Area: a box dragged on a page, in points from the top left corner of the page

/** The area: its page and its box in points; and what was taken from it. */
let area;
let result = { text: '', cells: [], picture: undefined };
let drag;
const areaBox = element('div', 'pollisAreaBox');

const areaName = () => `${stem()} p${area.page}`;

// The Poppler tools, the other page of the sidebar
toolsBody.appendChild(popplerPage);
const poppler = popplerTools(popplerPage, { T, config, post, app, element, button, format, table, stem, getArea: () => area });
showAreaSection();
setToolsShown(!!config.toolsShown, false);

/** The width of the sidebar, in pixels, kept between 240 and all but 200 pixels of the editor. */
function setToolsWidth(width) {
	const clamped = Math.round(Math.min(Math.max(width, 240), Math.max(240, window.innerWidth - 200)));
	document.documentElement.style.setProperty('--pollis-tools-width', `${clamped}px`);
	return clamped;
}
if (Number(config.toolsWidth) > 0) {
	setToolsWidth(Number(config.toolsWidth));
}

// The left edge of the sidebar is dragged to make it wider or narrower; the width is kept for the next PDF
const toolsSash = element('div', 'pollisToolsSash');
toolsSash.title = T.resizeTools;
tools.appendChild(toolsSash);
toolsSash.addEventListener('pointerdown', event => {
	event.preventDefault();
	toolsSash.setPointerCapture(event.pointerId);
	toolsSash.classList.add('active');
	const right = tools.getBoundingClientRect().right;
	let width = tools.offsetWidth;
	const move = moveEvent => {
		width = setToolsWidth(right - moveEvent.clientX);
	};
	const end = () => {
		toolsSash.removeEventListener('pointermove', move);
		toolsSash.classList.remove('active');
		post({ command: 'toolsWidth', width });
	};
	toolsSash.addEventListener('pointermove', move);
	toolsSash.addEventListener('pointerup', end, { once: true });
	toolsSash.addEventListener('pointercancel', end, { once: true });
});

/** The page view of pdf.js of page `n`, from 1. */
const pageView = n => app().pdfViewer.getPageView(n - 1);

/** A point of the page's box on the screen, in points from the top left corner of the page. */
function toPoints(view, x, y) {
	const [px, py] = view.viewport.convertToPdfPoint(x, y);
	const box = view.pdfPage.view;
	return [px - box[0], box[3] - py];
}

/** The box of an area in the pixels of `viewport`, from two opposite corners, which a rotated page swaps. */
function viewportRectangle(viewport, pageBox, taken) {
	const [x1, y1] = viewport.convertToViewportPoint(pageBox[0] + taken.x, pageBox[3] - taken.y);
	const [x2, y2] = viewport.convertToViewportPoint(pageBox[0] + taken.x + taken.W, pageBox[3] - taken.y - taken.H);
	return { left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
}

/** The box of the area on the page, in pixels of the page's box on the screen. */
function areaRectangle(view) {
	return viewportRectangle(view.viewport, view.pdfPage.view, area);
}

function placeBox(view, rectangle) {
	if (areaBox.parentElement !== view.div) {
		view.div.appendChild(areaBox);
	}
	Object.assign(areaBox.style, { left: `${rectangle.left}px`, top: `${rectangle.top}px`, width: `${rectangle.width}px`, height: `${rectangle.height}px` });
}

/** The box again where pdf.js has drawn the page anew, at another zoom or rotation. */
function redrawBox() {
	if (!area || drag) {
		return;
	}
	const view = pageView(area.page);
	if (view?.pdfPage) {
		placeBox(view, areaRectangle(view));
	}
}

/** The pixels of a pointer event in the page's box on the screen, which starts inside the page's border. */
function inPage(div, event) {
	const bounds = div.getBoundingClientRect();
	return [event.clientX - bounds.left - div.clientLeft, event.clientY - bounds.top - div.clientTop];
}

viewerContainer.addEventListener('pointerdown', event => {
	if (!selecting || event.button !== 0) {
		return;
	}
	const div = event.target.closest('.page');
	if (!div) {
		return;
	}
	event.preventDefault();
	event.stopPropagation();
	// Without the default of the press the pages take no focus, which Escape needs to reach this page
	viewerContainer.focus({ preventScroll: true });
	const page = Number(div.dataset.pageNumber);
	const [x, y] = inPage(div, event);
	drag = { div, page, x, y };
	viewerContainer.setPointerCapture(event.pointerId);
	const view = pageView(page);
	placeBox(view, { left: x, top: y, width: 0, height: 0 });
	areaBox.classList.remove('flash');
}, true);

viewerContainer.addEventListener('pointermove', event => {
	if (!drag) {
		return;
	}
	const [x, y] = inPage(drag.div, event);
	const width = drag.div.clientWidth;
	const height = drag.div.clientHeight;
	const cx = Math.max(0, Math.min(width, x));
	const cy = Math.max(0, Math.min(height, y));
	placeBox(pageView(drag.page), { left: Math.min(drag.x, cx), top: Math.min(drag.y, cy), width: Math.abs(cx - drag.x), height: Math.abs(cy - drag.y) });
}, true);

viewerContainer.addEventListener('pointerup', async event => {
	if (!drag) {
		return;
	}
	const started = drag;
	drag = undefined;
	viewerContainer.releasePointerCapture(event.pointerId);
	const [x, y] = inPage(started.div, event);
	const cx = Math.max(0, Math.min(started.div.clientWidth, x));
	const cy = Math.max(0, Math.min(started.div.clientHeight, y));
	if (Math.abs(cx - started.x) < 4 || Math.abs(cy - started.y) < 4) {
		// A click, not a drag, clears the area
		clearArea();
		return;
	}
	const view = pageView(started.page);
	const [ax, ay] = toPoints(view, started.x, started.y);
	const [bx, by] = toPoints(view, cx, cy);
	area = { page: started.page, x: round(Math.min(ax, bx)), y: round(Math.min(ay, by)), W: round(Math.abs(bx - ax)), H: round(Math.abs(by - ay)) };
	redrawBox();
	areaBox.classList.add('flash');
	poppler.areaChanged(area);
	// The area's text, table and picture are in the sidebar, which shows them once the area is drawn
	showAreaSection();
	setToolsShown(true, false);
	await computeArea();
}, true);

function clearArea() {
	area = undefined;
	result = { text: '', cells: [], picture: undefined };
	areaBox.remove();
	areaBody.hidden = true;
	areaHint.hidden = false;
	poppler.areaChanged(undefined);
	showAreaSection();
}

/** The words of page `n`, kept while the document is open. */
const wordsCache = new Map();
async function wordsOf(n) {
	const documentProxy = app().pdfDocument;
	const key = `${documentProxy.fingerprints[0]}:${n}`;
	if (!wordsCache.has(key)) {
		const page = await documentProxy.getPage(n);
		wordsCache.set(key, pageWords((await page.getTextContent()).items, page.view));
	}
	return wordsCache.get(key);
}

/** The text, the cells and the picture of the area, shown in the sidebar. */
async function computeArea() {
	const taken = area;
	areaHint.hidden = true;
	areaBody.hidden = false;
	areaNumbers.textContent = format(T.areaNumbers, taken.page, taken.x, taken.y, taken.W, taken.H);
	areaPicture.textContent = T.working;
	const words = await wordsOf(taken.page);
	const picture = await areaPictureOf(taken);
	if (taken !== area) {
		return;
	}
	result = { words, text: areaText(words, taken, Number(rowToleranceInput.value) || 0), cells: [], picture };
	areaPicture.textContent = '';
	const shown = element('img');
	shown.src = picture.toDataURL('image/png');
	shown.alt = T.area;
	areaPicture.appendChild(shown);
	showTable();
}

/** The table of the area, with the gap and the tolerance given. */
function showTable() {
	if (!area || !result.words) {
		return;
	}
	const rowTolerance = Number(rowToleranceInput.value) || 0;
	result.text = areaText(result.words, area, rowTolerance);
	result.cells = areaCells(result.words, area, Number(gapInput.value) || 0, rowTolerance);
	result.before = undefined;
	result.marks = undefined;
	normaliseToken++;
	normaliseButton.disabled = false;
	renderTable();
}

/**
 * Draws the cells of the area, as they are: each can be corrected, and the correction goes into the table copied,
 * saved or sent to the page that asked for it. With a page to send it to, every row shows; otherwise the first
 * MAX_ROWS. The cells Normalise Table changed are highlighted, and those it flagged marked; `note` says what it did.
 */
function renderTable(note) {
	if (!area || !result.words) {
		return;
	}
	tableBox.textContent = '';
	if (!result.before && undoButton.classList.contains('pollisCurrent')) {
		resetBlue(areaActions);
	}
	undoButton.hidden = !result.before;
	if (!result.cells.length) {
		tableNote.textContent = T.noText;
		return;
	}
	const sending = !addButton.hidden;
	const table = element('table', 'pollisTable pollisEditable');
	for (const [i, row] of (sending ? result.cells : result.cells.slice(0, MAX_ROWS)).entries()) {
		const tr = element('tr');
		for (const [j, cell] of row.entries()) {
			const td = element('td', '', cell);
			if (result.marks?.flagged.has(`${i},${j}`)) {
				td.classList.add('pollisFlagged');
			} else if (result.marks?.changed.has(`${i},${j}`)) {
				td.classList.add('pollisChanged');
			}
			td.contentEditable = 'plaintext-only';
			td.spellcheck = false;
			td.addEventListener('input', () => { result.cells[i][j] = td.textContent ?? ''; });
			td.addEventListener('keydown', event => {
				if (event.key === 'Enter') {
					event.preventDefault();
					td.blur();
				}
			});
			tr.appendChild(td);
		}
		table.appendChild(tr);
	}
	tableBox.appendChild(table);
	const size = format(T.tableSize, result.cells.length, result.cells[0].length);
	const shown = !sending && result.cells.length > MAX_ROWS ? ` ${format(T.tableShown, MAX_ROWS)}` : '';
	tableNote.textContent = `${size}.${shown} ${note ?? (sending ? T.editCellsAdd : T.editCells)}`;
	tableNote.title = T.editCellsTitle;
}

/** The picture of an area, drawn by pdf.js at two pixels to a point. */
async function areaPictureOf(taken) {
	const page = await app().pdfDocument.getPage(taken.page);
	const viewport = page.getViewport({ scale: AREA_SCALE });
	const rectangle = viewportRectangle(viewport, page.view, taken);
	const left = Math.floor(rectangle.left);
	const top = Math.floor(rectangle.top);
	const width = Math.max(1, Math.ceil(rectangle.width));
	const height = Math.max(1, Math.ceil(rectangle.height));
	const canvas = element('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	context.fillStyle = '#ffffff';
	context.fillRect(0, 0, width, height);
	// Only the area is drawn: the page moves so that the area's corner is at the canvas' origin
	await page.render({ canvas, canvasContext: context, viewport, transform: [1, 0, 0, 1, -left, -top] }).promise;
	return canvas;
}

async function pngBytes(canvas) {
	const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
	return new Uint8Array(await blob.arrayBuffer());
}

/** A table that scrolls sideways when it is wider than the sidebar; with `wrap`, its long values wrap instead. */
function table(rows, header, wrap = false) {
	const scroll = element('div', 'pollisTableScroll');
	const node = element('table', wrap ? 'pollisTable pollisList' : 'pollisTable');
	scroll.appendChild(node);
	if (header) {
		const tr = element('tr');
		for (const cell of header) {
			tr.appendChild(element('th', '', cell));
		}
		node.appendChild(tr);
	}
	for (const row of rows) {
		const tr = element('tr');
		for (const cell of row) {
			tr.appendChild(cell instanceof Node ? (() => { const td = element('td'); td.appendChild(cell); return td; })() : element('td', '', cell));
		}
		node.appendChild(tr);
	}
	return scroll;
}

post({ command: 'ready' });

// --- SyncTeX, as LaTeX Workshop's viewer has it: a place of a page shown and marked (SyncTeX from Cursor of LaTeX
// Tools), and a page clicked with Cmd (macOS) or Ctrl held sent back, for LaTeX Tools to open the line of the source

const syncMarker = element('div', 'pollisSyncMarker');

/**
 * Shows a place of a page, `{ page, x, y }` in points from the top left corner of the page, a little above the middle
 * of the view, and marks it for a moment; once the pages are laid out, when the document is still opening.
 */
async function showPlace(place) {
	const viewer = app();
	if (!viewer.pagesCount) {
		viewer.eventBus.on('pagesinit', () => showPlace(place), { once: true });
		return;
	}
	const page = Math.min(Math.max(1, place.page), viewer.pagesCount);
	const pdfPage = await viewer.pdfDocument.getPage(page);
	const box = pdfPage.view;
	viewer.pdfViewer.scrollPageIntoView({ pageNumber: page, destArray: [null, { name: 'XYZ' }, box[0], box[3] - place.y, null], allowNegativeOffset: true });
	const container = viewer.pdfViewer.container;
	container.scrollTop = Math.max(0, container.scrollTop - container.clientHeight * 0.4);
	const view = pageView(page);
	const viewport = pdfPage.getViewport({ scale: view.viewport.scale, rotation: view.viewport.rotation });
	const [left, top] = viewport.convertToViewportPoint(box[0] + place.x, box[3] - place.y);
	view.div.appendChild(syncMarker);
	Object.assign(syncMarker.style, { left: `${left}px`, top: `${top}px` });
	// The animation again, from its start
	syncMarker.classList.remove('show');
	void syncMarker.offsetWidth;
	syncMarker.classList.add('show');
}

viewerContainer.addEventListener('click', event => {
	if (selecting || event.button !== 0 || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) {
		return;
	}
	const div = event.target.closest?.('.page');
	const page = Number(div?.dataset.pageNumber);
	const view = page ? pageView(page) : undefined;
	if (!view?.pdfPage) {
		return;
	}
	const [x, y] = toPoints(view, ...inPage(div, event));
	// The text on both sides of the click, by which the column is found in the line SyncTeX gives
	let before = '';
	let after = '';
	const selection = window.getSelection();
	if (selection?.anchorNode?.nodeName === '#text') {
		const text = selection.anchorNode.textContent ?? '';
		before = text.substring(0, selection.anchorOffset);
		after = text.substring(selection.anchorOffset);
	}
	post({ command: 'synctex', page, x, y, before, after });
});
