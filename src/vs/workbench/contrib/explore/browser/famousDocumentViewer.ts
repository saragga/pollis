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

// The page viewer of Famous Documents (famousDocumentsPage.ts): the pages of a document, from its folder of data/examples
// in the Pollis Cabinet, in a tab of their own, one at a time, fitted to the tab; the buttons or the arrow keys go from one
// page to the next, and a click on a page shows it at full size, another fitting it to the tab again.

/** The viewers open, by the folder of their pages, so that a second click on a document shows its viewer again. */
const viewers = new Map<string, WebviewInput>();

/**
 * Opens the pages `files` of the folder `folder` in a tab named `title`, on the page `first`, counted from 0, or shows the
 * tab again when it is open, on that page.
 */
export function openPageViewer(webviewWorkbenchService: IWebviewWorkbenchService, title: string, folder: URI, files: readonly string[], first: number): void {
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
	input.webview.setHtml(viewerHtml(title, pages, Math.min(Math.max(first, 0), pages.length - 1)));
}

/** The viewer's page: its buttons, its count of pages and the page shown, which its script changes. */
function viewerHtml(title: string, pages: readonly { readonly name: string; readonly src: string }[], first: number): string {
	const text = {
		pageOf: localize('famousDocumentViewer.pageOf', "Page {0} of {1}"),
		previous: localize('famousDocumentViewer.previous', "Previous Page (Left Arrow)"),
		next: localize('famousDocumentViewer.next', "Next Page (Right Arrow)"),
		fullSize: localize('famousDocumentViewer.fullSize', "Click to see the page at full size"),
		fit: localize('famousDocumentViewer.fit', "Click to fit the page to the tab"),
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
		.view { flex: 1; min-height: 0; overflow: auto; display: flex; }
		.view img { margin: auto; display: block; cursor: zoom-in; }
		.view.fit img { max-width: 100%; max-height: 100%; object-fit: contain; }
		.view:not(.fit) img { cursor: zoom-out; }
	</style>
</head>
<body>
	<div class="bar">
		<button id="previous">&larr;</button>
		<span class="count" id="count"></span>
		<button id="next">&rarr;</button>
		<span class="name" id="name"></span>
	</div>
	<div class="view fit" id="view"><img id="page" alt=""></div>
	<script>
		(function() {
			var data = ${data};
			var index = data.first;
			var view = document.getElementById('view');
			var image = document.getElementById('page');
			var previous = document.getElementById('previous');
			var next = document.getElementById('next');
			previous.title = data.text.previous;
			next.title = data.text.next;
			function show(to) {
				index = Math.min(Math.max(to, 0), data.pages.length - 1);
				var page = data.pages[index];
				image.src = page.src;
				image.alt = page.name;
				document.getElementById('count').textContent = data.text.pageOf.replace('{0}', String(index + 1)).replace('{1}', String(data.pages.length));
				document.getElementById('name').textContent = page.name;
				previous.disabled = index === 0;
				next.disabled = index === data.pages.length - 1;
				view.classList.add('fit');
				image.title = data.text.fullSize;
				view.scrollTo(0, 0);
			}
			previous.addEventListener('click', function() { show(index - 1); });
			next.addEventListener('click', function() { show(index + 1); });
			image.addEventListener('click', function() {
				var fit = view.classList.toggle('fit');
				image.title = fit ? data.text.fullSize : data.text.fit;
			});
			document.addEventListener('keydown', function(event) {
				if (event.key === 'ArrowLeft') { show(index - 1); event.preventDefault(); }
				else if (event.key === 'ArrowRight') { show(index + 1); event.preventDefault(); }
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
