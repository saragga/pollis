/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The script of the Symbols view (src/symbolsView.ts): draws the groups of symbols as tiles, filters them by the
// search box, keeps which groups and sections are open, and sends the symbol clicked to the extension.

// @ts-check
/* global acquireVsCodeApi, TEXT */

(() => {
	const vscode = acquireVsCodeApi();
	/** @type {{ open?: Record<string, boolean>; search?: string }} */
	const state = vscode.getState() ?? {};
	const open = state.open ?? {};
	const search = /** @type {HTMLInputElement} */ (document.getElementById('search'));
	const container = /** @type {HTMLElement} */ (document.getElementById('groups'));
	const none = /** @type {HTMLElement} */ (document.getElementById('none'));

	const save = () => vscode.setState({ open, search: search.value });

	/**
	 * A collapsible group or section, open as it was left: groups closed at first, sections open.
	 * @param {string} id
	 * @param {string} title
	 * @param {string} className
	 * @param {boolean} openAtFirst
	 */
	const details = (id, title, className, openAtFirst) => {
		const element = document.createElement('details');
		element.className = className;
		element.dataset.id = id;
		element.open = open[id] ?? openAtFirst;
		const summary = document.createElement('summary');
		summary.textContent = title;
		element.appendChild(summary);
		element.addEventListener('toggle', () => {
			if (!search.value.trim()) {
				open[id] = element.open;
				save();
			}
		});
		return element;
	};

	/** @param {{ id: string; title: string; sections: { id: string; title: string; font: string; packages: string[]; foundry?: boolean; symbols: { glyph: string; name: string; command: string }[] }[] }[]} groups */
	const draw = groups => {
		container.textContent = '';
		for (const group of groups) {
			const groupElement = details(group.id, group.title, 'group', false);
			for (const section of group.sections) {
				const sectionElement = details(section.id, section.title, 'section', true);
				const tiles = document.createElement('div');
				tiles.className = 'tiles';
				const needs = section.packages.length ? TEXT.needs.replace('{0}', section.packages.join(', ')) : '';
				if (section.foundry) {
					// The first tile of My Characters opens the Character Foundry
					const tile = document.createElement('button');
					tile.className = 'tile foundry';
					tile.textContent = '+';
					tile.title = TEXT.foundry;
					tile.setAttribute('aria-label', TEXT.foundry);
					tile.dataset.search = TEXT.foundry.toLowerCase();
					tile.addEventListener('click', () => vscode.postMessage({ command: 'foundry' }));
					tiles.appendChild(tile);
				}
				section.symbols.forEach((symbol, index) => {
					const tile = document.createElement('button');
					tile.className = `tile font-${section.font}`;
					tile.textContent = symbol.glyph;
					tile.title = [symbol.command, symbol.name, needs].filter(line => line).join('\n');
					tile.setAttribute('aria-label', `${symbol.name}: ${symbol.command}`);
					tile.dataset.search = `${symbol.name} ${symbol.command} ${section.title}`.toLowerCase();
					tile.addEventListener('click', () => vscode.postMessage({ command: 'insert', section: section.id, index }));
					tiles.appendChild(tile);
				});
				sectionElement.appendChild(tiles);
				groupElement.appendChild(sectionElement);
			}
			container.appendChild(groupElement);
		}
		filter();
	};

	/** Shows only the tiles whose name, command or section has every word of the search, opening what holds them. */
	const filter = () => {
		const words = search.value.toLowerCase().split(/\s+/).filter(word => word);
		let shown = 0;
		for (const groupElement of /** @type {NodeListOf<HTMLDetailsElement>} */ (container.querySelectorAll('details.group'))) {
			let inGroup = 0;
			for (const sectionElement of /** @type {NodeListOf<HTMLDetailsElement>} */ (groupElement.querySelectorAll('details.section'))) {
				let inSection = 0;
				for (const tile of /** @type {NodeListOf<HTMLElement>} */ (sectionElement.querySelectorAll('.tile'))) {
					const match = words.every(word => (tile.dataset.search ?? '').includes(word));
					tile.hidden = !match;
					inSection += match ? 1 : 0;
				}
				sectionElement.hidden = inSection === 0;
				sectionElement.open = words.length ? inSection > 0 : open[sectionElement.dataset.id ?? ''] ?? true;
				inGroup += inSection;
			}
			groupElement.hidden = inGroup === 0;
			groupElement.open = words.length ? inGroup > 0 : open[groupElement.dataset.id ?? ''] ?? false;
			shown += inGroup;
		}
		none.hidden = shown > 0;
	};

	search.value = state.search ?? '';
	search.addEventListener('input', () => {
		filter();
		save();
	});

	window.addEventListener('message', event => {
		const message = event.data;
		if (message?.command === 'groups') {
			draw(message.groups);
		}
	});
	vscode.postMessage({ command: 'ready' });
})();
