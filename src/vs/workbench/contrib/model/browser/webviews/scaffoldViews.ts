/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelInput, IModelStepView } from '../common/model.types.js';

/**
 * The file inputs and the views of the steps of a Time Arrow panel. A file input has OK and Choose... beside it, and
 * an image file input shows the image it takes, small and framed, under it. A view draws a file the step's code writes
 * on the page image the file names, as soon as the Julia REPL writes it: the lines of an ALTO or PAGE file, or the text
 * read on each line beside the image. The scaffold's handler (handlers/scaffoldViews.ts) reads and watches the files.
 */

/** Escape HTML special characters. */
function htmlEsc(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * The field of a file input, with OK and Choose... beside it, one blue at a time, and its status under it. Its preview
 * follows, unless `previewBeside`: a step's inputs then take the left half of their card and the preview the right.
 */
export function fileInputHtml(input: IModelInput, previewBeside = false): string {
	const ok = htmlEsc(localize('scaffoldViews.ok', "OK"));
	const okTip = htmlEsc(localize('scaffoldViews.okTip', "Take the file written: a path, or a name alone in the folder of the default"));
	const choose = htmlEsc(input.chooseLabel || localize('scaffoldViews.choose', "Choose..."));
	return `<div class="input-with-action file-input">
					<input type="text" id="in-${input.id}" class="form-input" spellcheck="false" placeholder="${htmlEsc(input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}" data-file-input="${input.id}">
					<span class="bar"><button class="action current file-ok-btn" data-input="${input.id}" title="${okTip}">${ok}</button><button class="action choose-file-btn" data-input="${input.id}">${choose}</button></span>
				</div>
				<div class="small file-status" data-file-status="${input.id}"></div>${input.preview && !previewBeside ? `
				${filePreviewHtml(input)}` : ''}`;
}

/** The preview of an image file input, small and framed, hidden until it has an image. */
export function filePreviewHtml(input: IModelInput): string {
	return `<div class="file-preview" data-file-preview="${input.id}" hidden><img alt=""></div>`;
}

/** A view of a step, `key` naming it: its status, then the image with the lines drawn on it, and the text beside it. */
export function stepViewHtml(view: IModelStepView, key: string): string {
	const empty = view.empty || localize('scaffoldViews.empty', "Shown here once the code of this step has run in the Julia REPL.");
	const lensTitle = htmlEsc(localize('scaffoldViews.lens', "Magnifying Glass: on or off, as a click on the page image. While it is on, the scroll wheel changes the zoom, and a click or Esc turns it off."));
	const lensIcon = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 10l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
	const frame = `<div class="view-image-wrap"><button class="view-lens-btn" aria-pressed="false" title="${lensTitle}" aria-label="${lensTitle}">${lensIcon}</button><div class="view-image"><div class="view-frame"><img alt=""><svg preserveAspectRatio="none"></svg><div class="view-lens" hidden><div class="view-lens-inner"></div></div></div></div></div>`;
	const body = view.kind === 'layout' ? frame : `<div class="view-grid">${frame}<div class="view-lines-box"><ol class="view-lines"></ol><div class="view-lines-frame" hidden></div></div></div>`;
	return `<div class="step-view" data-view="${htmlEsc(key)}" data-kind="${view.kind}" data-file="${htmlEsc(view.file)}" data-empty="${htmlEsc(empty)}"${view.when ? ` data-when="${htmlEsc(view.when)}"` : ''}>
			<div class="small status step-view-status">${htmlEsc(empty)}</div>
			<div class="step-view-body" hidden>${body}</div>
		</div>`;
}

/** The styles of the file inputs and of the views. */
export const stepViewCss = `
		.file-input .bar { gap: 4px; align-items: stretch; }
		.file-input .bar > button.action { font-size: 12px; padding: 0 12px; }
		.file-status:empty { display: none; }
		.file-status { margin-top: 4px; }
		.file-status.missing, .step-view-status.missing { color: var(--vscode-errorForeground); }
		.file-preview { align-self: flex-start; margin-top: 8px; padding: 4px; border: 1px solid var(--vscode-widget-border); border-radius: 3px; background: var(--vscode-editor-background); }
		.file-preview img { display: block; max-height: 280px; max-width: min(100%, 420px); }
		/* A step with an image file input: its inputs on the left half of the card, the image on the right */
		.scaffold-inputs.with-preview { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; padding-bottom: 16px; }
		.scaffold-inputs.with-preview .file-preview { margin-top: 0; justify-self: start; }
		.scaffold-inputs.with-preview .file-preview img { max-width: 100%; max-height: 420px; }
		.step-view { margin: 4px 0 12px 0; max-width: 900px; }
		.step-view-body { margin-top: 8px; }
		.view-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; max-width: none; }
		.view-image { max-height: 75vh; overflow: auto; border: 1px solid var(--vscode-widget-border); border-radius: 3px; }
		.view-frame { position: relative; }
		/* The magnifying glass, turned on and off by the button in the image's top-right corner, which stays there as the image scrolls */
		.view-image-wrap { position: relative; min-width: 0; }
		.view-lens-btn { position: absolute; top: 8px; right: 8px; z-index: 5; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; cursor: pointer; border-radius: 4px; color: var(--vscode-foreground); background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-widget-border); opacity: 0.85; }
		.view-lens-btn:hover { opacity: 1; color: var(--vscode-button-foreground); background: var(--vscode-button-hoverBackground); }
		.view-lens-btn[aria-pressed="true"] { opacity: 1; color: var(--vscode-button-foreground); background: var(--vscode-button-background); border-color: var(--vscode-button-background); }
		/* A click on the page image brings the lens, and a click on the lens takes it away */
		.view-image-wrap.has-image .view-frame { cursor: zoom-in; }
		.view-image-wrap.lens-on .view-frame { cursor: none; }
		/* The lens: round, under the pointer, the page and its lines larger in it */
		.view-lens { position: fixed; z-index: 20; width: 220px; height: 220px; border-radius: 50%; overflow: hidden; pointer-events: none; border: 2px solid var(--vscode-focusBorder); box-shadow: 0 2px 10px var(--vscode-widget-shadow); background: var(--vscode-editor-background); }
		.view-lens[hidden] { display: none; }
		.view-lens-inner { position: absolute; }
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
		.step-view:has(.view-grid) { max-width: none; }
		@media (max-width: 800px) { .view-grid { grid-template-columns: 1fr; } }
`;

/**
 * The script of the file inputs and the views, inside that of the scaffold, whose `inputRaw`, `whenHolds` and
 * `onInputsChanged` it uses. `refreshStepViews()` runs whenever the inputs change.
 */
export function stepViewJs(): string {
	// '</' cannot end the script element from inside a JSON text
	const text = JSON.stringify({
		downloading: localize('scaffoldViews.downloading', "Downloading {0}..."),
		lines: localize('scaffoldViews.lines', "{0} lines in {1}."),
		noLines: localize('scaffoldViews.noLines', "{0} has no text lines."),
		read: localize('scaffoldViews.read', "{0} lines read, in {1}."),
		unread: localize('scaffoldViews.unread', "(not read)"),
		inFile: localize('scaffoldViews.inFile', "In the lines file:"),
	}).replace(/</g, '\\u003c');
	return `
		var VIEW_TEXT = ${text};
		var SVG_NS = 'http://www.w3.org/2000/svg';

		// ── File inputs: OK takes the path written, Choose... the file picked; the handler answers with fileTaken ──
		function takeFile(id) {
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
				return;
			}
			img.onload = function() { preview.hidden = false; };
			img.onerror = function() { preview.hidden = true; };
			// The same file written again is loaded again
			img.setAttribute('src', image + (image.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now());
		}
		document.querySelectorAll('.file-ok-btn').forEach(function(button) {
			button.addEventListener('click', function() { takeFile(button.dataset.input); });
		});
		document.querySelectorAll('.choose-file-btn').forEach(function(button) {
			button.addEventListener('click', function() {
				vscode.postMessage({ command: 'chooseFile', input: button.dataset.input, value: inputRaw(button.dataset.input) });
			});
		});
		document.querySelectorAll('[data-file-input]').forEach(function(field) {
			field.addEventListener('keydown', function(event) {
				if (event.key === 'Enter') { takeFile(field.dataset.fileInput); }
			});
			// A path being written is not the one shown under it
			field.addEventListener('input', function() {
				fileStatus(field.dataset.fileInput, '', false);
				filePreview(field.dataset.fileInput, '');
			});
		});

		// ── Views: the files they draw, sent to the handler whenever their paths change ──
		var stepViewBoxes = Array.prototype.slice.call(document.querySelectorAll('.step-view'));
		var stepViewsSent = '';
		var stepViewsTimer = null;
		// A view's path: {{id}} the input's value, {{id:stem}} that value without its last extension
		function viewPath(template) {
			return template.replace(/[{][{]([\\w-]+)(:stem)?[}][}]/g, function(_, id, stem) {
				var value = inputRaw(id);
				return stem ? value.replace(/[.][^./\\\\]*$/, '') : value;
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
			inner.appendChild(frame.querySelector('svg').cloneNode(true));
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
			view.querySelector('.view-image-wrap').classList.toggle('lens-on', on);
			if (!on) { view.querySelector('.view-lens').hidden = true; }
		}
		stepViewBoxes.forEach(function(view) {
			var frame = view.querySelector('.view-frame');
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
		document.addEventListener('keydown', function(event) {
			if (event.key === 'Escape') {
				stepViewBoxes.forEach(function(view) { if (view.lensOn) { lensSwitch(view, false); } });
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
		function renderStepView(msg) {
			var view = stepViewBoxes.find(function(v) { return v.dataset.view === msg.key; });
			if (!view) { return; }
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
					read.textContent = line.text || VIEW_TEXT.unread;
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
				filePreview(msg.input, msg.error ? '' : msg.image);
				if (!msg.error && msg.fill) {
					var field = document.getElementById('in-' + msg.input);
					if (field) { field.value = msg.path; onInputsChanged(); }
				}
			}
			if (msg.command === 'stepViewData' && typeof msg.key === 'string') { renderStepView(msg); }
		});
		refreshStepViews();
`;
}
