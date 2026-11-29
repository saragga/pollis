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
	const frame = '<div class="view-image"><div class="view-frame"><img alt=""><svg preserveAspectRatio="none"></svg></div></div>';
	const body = view.kind === 'layout' ? frame : `<div class="view-grid">${frame}<ol class="view-lines"></ol></div>`;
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
		.view-frame img { display: block; width: 100%; height: auto; }
		.view-frame svg { position: absolute; inset: 0; width: 100%; height: 100%; }
		.view-frame polygon { fill: transparent; stroke: var(--vscode-focusBorder); stroke-width: 1.5; stroke-opacity: 0.5; vector-effect: non-scaling-stroke; }
		.view-frame polygon.on { fill: var(--vscode-focusBorder); fill-opacity: 0.2; stroke-opacity: 1; stroke-width: 2.5; }
		.view-frame polyline { fill: none; stroke: #e8a33d; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
		body.vscode-light .view-frame polyline { stroke: #a8650d; }
		.view-lines { max-height: 75vh; overflow: auto; margin: 0; padding-left: 3.2em; }
		.view-lines li { padding: 3px 6px; border-radius: 3px; cursor: default; }
		.view-lines li.on { background: var(--vscode-list-hoverBackground); }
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
	// `</` cannot end the script element from inside a JSON text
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
		function viewHighlight(view, index, on, scroll) {
			var item = view.querySelector('.view-lines li[data-index="' + index + '"]');
			var polygon = view.querySelector('svg polygon[data-index="' + index + '"]');
			if (item) { item.classList.toggle('on', on); if (on && scroll) { item.scrollIntoView({ block: 'nearest' }); } }
			if (polygon) { polygon.classList.toggle('on', on); }
		}
		function points(list) { return list.map(function(p) { return p[0] + ',' + p[1]; }).join(' '); }
		// The outlines (and, for a layout, the baselines) on the image, once it has loaded
		function drawView(view) {
			var img = view.querySelector('.view-frame img');
			var svg = view.querySelector('.view-frame svg');
			svg.textContent = '';
			var data = view.viewData;
			if (!img.naturalWidth || !data) { return; }
			svg.setAttribute('viewBox', '0 0 ' + img.naturalWidth + ' ' + img.naturalHeight);
			(data.shapes || []).forEach(function(shape, index) {
				if (shape.outline && shape.outline.length) {
					var polygon = document.createElementNS(SVG_NS, 'polygon');
					polygon.setAttribute('points', points(shape.outline));
					polygon.dataset.index = String(index);
					if (view.dataset.kind === 'lineText') {
						polygon.addEventListener('mouseenter', function() { viewHighlight(view, index, true, true); });
						polygon.addEventListener('mouseleave', function() { viewHighlight(view, index, false, false); });
					}
					svg.appendChild(polygon);
				}
				if (shape.baseline && shape.baseline.length && view.dataset.kind === 'layout') {
					var line = document.createElementNS(SVG_NS, 'polyline');
					line.setAttribute('points', points(shape.baseline));
					svg.appendChild(line);
				}
			});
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
			status.textContent = message.replace('{0}', msg.found && view.dataset.kind === 'layout' && !count ? msg.name : String(count)).replace('{1}', msg.name || '');
			status.classList.toggle('missing', !!msg.error || (msg.found && !count));
			body.hidden = !msg.found || !msg.image;
			if (view.dataset.kind === 'lineText') {
				var list = view.querySelector('.view-lines');
				list.textContent = '';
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
					item.addEventListener('mouseenter', function() { viewHighlight(view, index, true, false); });
					item.addEventListener('mouseleave', function() { viewHighlight(view, index, false, false); });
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
					fileStatus(msg.input, VIEW_TEXT.downloading.replace('{0}', msg.name || ''), false);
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
