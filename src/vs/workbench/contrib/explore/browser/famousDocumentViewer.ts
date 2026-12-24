/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { asWebviewUri } from '../../webview/common/webview.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// The page viewer of Famous Documents (famousDocumentsPage.ts): the pages of a document, as they were published, from
// where Pollis keeps them, in a tab of their own, one at a time, fitted to the tab; the buttons or the arrow keys go from one
// page to the next, and a magnifying glass, as the one of Transcribe a Document (scaffoldViews.ts), shows the page larger
// under the pointer: its button or a click on the page brings it and takes it away, and the scroll wheel zooms it.

/** The viewers open, by the folder of their pages, so that a second click on a document shows its viewer again. */
const viewers = new Map<string, WebviewInput>();

/**
 * Opens the pages `files` of the folder `folder` in a tab named `title`, on the page `first`, counted from 0, or shows the
 * tab again when it is open, on that page. `caption` is written beside the page.
 */
export function openPageViewer(webviewWorkbenchService: IWebviewWorkbenchService, title: string, folder: URI, files: readonly string[], first: number, caption: string): void {
	const key = folder.toString();
	const open = viewers.get(key);
	if (open && !open.isDisposed()) {
		webviewWorkbenchService.revealWebview(open, open.group ?? -1, false);
		open.webview.postMessage({ page: first });
		return;
	}
	const input = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [folder] },
			extension: undefined,
		},
		'pollis.transcription.famousDocumentPages',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	viewers.set(key, input);
	const listener = input.webview.onDidDispose(() => {
		viewers.delete(key);
		listener.dispose();
	});
	const pages = files.map(file => ({ name: file, src: asWebviewUri(joinPath(folder, file)).toString(true) }));
	input.webview.setHtml(viewerHtml(title, pages, Math.min(Math.max(first, 0), pages.length - 1), caption));
}

/** The viewer's page: its buttons, its count of pages and the page shown, which its script changes, with the document's name and `caption` beside it. */
function viewerHtml(title: string, pages: readonly { readonly name: string; readonly src: string }[], first: number, caption: string): string {
	const text = {
		pageOf: localize('famousDocumentViewer.pageOf', "Page {0} of {1}"),
		previous: localize('famousDocumentViewer.previous', "Previous Page (Left Arrow)"),
		next: localize('famousDocumentViewer.next', "Next Page (Right Arrow)"),
		lensOn: localize('famousDocumentViewer.lensOn', "Magnify Under the Pointer"),
		lensOff: localize('famousDocumentViewer.lensOff', "Stop Magnifying (Escape)"),
	};
	// The data of the script, with no < that could end it
	const data = JSON.stringify({ pages, first, text }).replace(/</g, '\\u003c');
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https://*.vscode-resource.vscode-cdn.net;">
	<title>${htmlEsc(title)}</title>
	<style>
		html, body { height: 100%; margin: 0; }
		body { display: flex; flex-direction: column; background: var(--vscode-editor-background); color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: 13px; }
		.bar { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 8px; border-bottom: 1px solid var(--vscode-widget-border, transparent); flex-shrink: 0; }
		.bar button { min-width: 36px; padding: 3px 10px; font-size: 15px; line-height: 18px; border: 1px solid var(--vscode-button-border, transparent); border-radius: 2px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); cursor: pointer; }
		.bar button:hover:not(:disabled) { background: var(--vscode-button-secondaryHoverBackground); }
		.bar button:disabled { opacity: 0.4; cursor: default; }
		.bar button:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }
		.count { min-width: 90px; text-align: center; }
		.name { color: var(--vscode-descriptionForeground); }
		.bar .lens-button { display: flex; align-items: center; justify-content: center; min-width: 28px; width: 28px; height: 28px; padding: 4px; box-sizing: border-box; color: var(--vscode-icon-foreground); background: none; border: none; border-radius: 5px; }
		.bar .lens-button:hover { background: var(--vscode-toolbar-hoverBackground); }
		.bar .lens-button[aria-pressed="true"] { color: var(--vscode-inputOption-activeForeground, var(--vscode-icon-foreground)); background: var(--vscode-inputOption-activeBackground); box-shadow: inset 0 0 0 1px var(--vscode-inputOption-activeBorder, transparent); }
		/* The page whole, as large as it fits, and its caption beside it, or under it in a narrow tab */
		.view { flex: 1; min-height: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; gap: 24px; }
		.view > img { flex: 0 1 auto; min-width: 0; max-width: calc(100% - 288px); max-height: 100%; cursor: zoom-in; }
		.caption { flex: 0 0 240px; padding-right: 24px; line-height: 1.5; }
		.caption h1 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
		.caption p { margin: 0; }
		@media (max-width: 700px) {
			.view { flex-direction: column; gap: 12px; }
			.view > img { max-width: 100%; max-height: calc(100% - 132px); }
			.caption { flex: 0 0 120px; box-sizing: border-box; width: 100%; padding: 0 16px; overflow: auto; }
		}
		.view.lens-on > img { cursor: none; }
		/* The magnifying glass: round, under the pointer, the page larger in it */
		.lens { position: fixed; z-index: 40; width: 320px; height: 320px; box-sizing: border-box; border-radius: 50%; overflow: hidden; pointer-events: none; border: 2px solid var(--vscode-focusBorder); box-shadow: 0 2px 10px var(--vscode-widget-shadow); background: var(--vscode-editor-background); }
		.lens[hidden] { display: none; }
		.lens img { position: absolute; max-width: none; max-height: none; }
	</style>
</head>
<body>
	<div class="bar">
		<button id="previous">&larr;</button>
		<span class="count" id="count"></span>
		<button id="next">&rarr;</button>
		<button class="lens-button" id="lensButton" aria-pressed="false"><svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 10l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>
		<span class="name" id="name"></span>
	</div>
	<div class="view" id="view"><img id="page" alt=""><div class="caption"><h1>${htmlEsc(title)}</h1><p>${htmlEsc(caption)}</p></div></div>
	<div class="lens" id="lens" hidden><img id="lensPage" alt=""></div>
	<script>
		(function() {
			var data = ${data};
			var index = data.first;
			var view = document.getElementById('view');
			var image = document.getElementById('page');
			var previous = document.getElementById('previous');
			var next = document.getElementById('next');
			var lens = document.getElementById('lens');
			var lensPage = document.getElementById('lensPage');
			var lensButton = document.getElementById('lensButton');
			// Half the glass inside its border, in pixels, and how many times larger the page is in it: 2 to 6, 3 at first
			var LENS_RADIUS = 158;
			var LENS_BORDER = 2;
			var lensOn = false;
			var lensZoom = 3;
			// The glass at the pointer, the point of the page under it in its middle; hidden while the pointer is off the page
			function lensMove(event) {
				var rect = image.getBoundingClientRect();
				var x = event.clientX - rect.left;
				var y = event.clientY - rect.top;
				if (!lensOn || !image.naturalWidth || x < 0 || y < 0 || x > rect.width || y > rect.height) {
					lens.hidden = true;
					return;
				}
				lens.hidden = false;
				lensPage.style.width = (rect.width * lensZoom) + 'px';
				lensPage.style.height = (rect.height * lensZoom) + 'px';
				lensPage.style.left = (LENS_RADIUS - x * lensZoom) + 'px';
				lensPage.style.top = (LENS_RADIUS - y * lensZoom) + 'px';
				lens.style.left = (event.clientX - LENS_RADIUS - LENS_BORDER) + 'px';
				lens.style.top = (event.clientY - LENS_RADIUS - LENS_BORDER) + 'px';
			}
			function lensSwitch(on) {
				lensOn = on;
				lensButton.setAttribute('aria-pressed', on ? 'true' : 'false');
				lensButton.title = on ? data.text.lensOff : data.text.lensOn;
				lensButton.setAttribute('aria-label', lensButton.title);
				view.classList.toggle('lens-on', on);
				if (!on) { lens.hidden = true; }
			}
			lensSwitch(false);
			previous.title = data.text.previous;
			next.title = data.text.next;
			function show(to) {
				index = Math.min(Math.max(to, 0), data.pages.length - 1);
				var page = data.pages[index];
				image.src = page.src;
				image.alt = page.name;
				lensPage.src = page.src;
				// The pointer brings the glass again over the page shown now
				lens.hidden = true;
				document.getElementById('count').textContent = data.text.pageOf.replace('{0}', String(index + 1)).replace('{1}', String(data.pages.length));
				document.getElementById('name').textContent = page.name;
				previous.disabled = index === 0;
				next.disabled = index === data.pages.length - 1;
			}
			previous.addEventListener('click', function() { show(index - 1); });
			next.addEventListener('click', function() { show(index + 1); });
			lensButton.addEventListener('click', function() { lensSwitch(!lensOn); });
			image.addEventListener('click', function(event) {
				if (!image.naturalWidth) { return; }
				lensSwitch(!lensOn);
				lensMove(event);
			});
			image.addEventListener('mousemove', lensMove);
			image.addEventListener('mouseleave', function() { lens.hidden = true; });
			view.addEventListener('wheel', function(event) {
				if (!lensOn) { return; }
				event.preventDefault();
				lensZoom = Math.min(6, Math.max(2, lensZoom + (event.deltaY < 0 ? 0.5 : -0.5)));
				lensMove(event);
			}, { passive: false });
			document.addEventListener('keydown', function(event) {
				if (event.key === 'ArrowLeft') { show(index - 1); event.preventDefault(); }
				else if (event.key === 'ArrowRight') { show(index + 1); event.preventDefault(); }
				else if (event.key === 'Escape' && lensOn) { lensSwitch(false); event.preventDefault(); }
				else if (event.key === 'Home') { show(0); event.preventDefault(); }
				else if (event.key === 'End') { show(data.pages.length - 1); event.preventDefault(); }
			});
			// The page asked for when the tab, already open, is shown again
			window.addEventListener('message', function(event) {
				if (event.data && typeof event.data.page === 'number') { show(event.data.page); }
			});
			show(index);
		})();
	</script>
</body>
</html>`;
}
