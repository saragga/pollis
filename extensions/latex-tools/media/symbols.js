/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The script of the Symbols view (src/symbolsView.ts): draws each group of symbols, which opens and closes, with a
// search box and a list of its sections, and the tiles of the section chosen, or, while the search box has words, the
// tiles of every section of the group that have them all; keeps which groups are open, the section chosen and the
// search of each group, and sends the symbol clicked to the extension.

// @ts-check
/* global acquireVsCodeApi, TEXT */

(() => {
	const vscode = acquireVsCodeApi();
	/** @type {{ open?: Record<string, boolean>; chosen?: Record<string, string>; searches?: Record<string, string> }} */
	const state = vscode.getState() ?? {};
	const open = state.open ?? {};
	const chosen = state.chosen ?? {};
	const searches = state.searches ?? {};
	const container = /** @type {HTMLElement} */ (document.getElementById('groups'));

	const save = () => vscode.setState({ open, chosen, searches });

	/**
	 * The tiles of a group: those of the section chosen, or, while the search has words, those of every section that
	 * have every word in their name, command or section; the line No symbol matches when none does.
	 * @param {HTMLElement} tiles
	 * @param {HTMLElement} none
	 * @param {string} section
	 * @param {string} search
	 */
	const filter = (tiles, none, section, search) => {
		const words = search.toLowerCase().split(/\s+/).filter(word => word);
		let shown = 0;
		for (const tile of /** @type {NodeListOf<HTMLElement>} */ (tiles.querySelectorAll('.tile'))) {
			const match = words.length
				? words.every(word => (tile.dataset.search ?? '').includes(word))
				: tile.dataset.section === section;
			tile.hidden = !match;
			shown += match ? 1 : 0;
		}
		none.hidden = shown > 0;
	};

	/** @typedef {{ id: string; title: string; font: string; packages: string[]; foundry?: boolean; symbols: { glyph: string; name: string; command: string }[] }} Section */

	/**
	 * A group: its title, which opens and closes it (closed at first), its search box, the list of its sections when
	 * it has more than one, and its tiles.
	 * @param {{ id: string; title: string; sections: Section[] }} group
	 */
	const drawGroup = group => {
		const element = document.createElement('details');
		element.className = 'group';
		element.open = open[group.id] ?? false;
		const summary = document.createElement('summary');
		summary.textContent = group.title;
		element.appendChild(summary);
		element.addEventListener('toggle', () => {
			open[group.id] = element.open;
			save();
		});

		const search = document.createElement('input');
		search.type = 'search';
		search.className = 'search';
		search.spellcheck = false;
		search.placeholder = TEXT.search;
		search.setAttribute('aria-label', `${TEXT.search}: ${group.title}`);
		search.value = searches[group.id] ?? '';
		element.appendChild(search);

		const ids = group.sections.map(section => section.id);
		let section = ids.includes(chosen[group.id]) ? chosen[group.id] : ids[0];
		const select = document.createElement('select');
		select.className = 'sections';
		select.setAttribute('aria-label', `${TEXT.sections}: ${group.title}`);
		for (const each of group.sections) {
			const option = document.createElement('option');
			option.value = each.id;
			option.textContent = each.title;
			select.appendChild(option);
		}
		select.value = section;
		select.hidden = group.sections.length < 2;
		element.appendChild(select);

		const tiles = document.createElement('div');
		tiles.className = 'tiles';
		for (const each of group.sections) {
			const needs = each.packages.length ? TEXT.needs.replace('{0}', each.packages.join(', ')) : '';
			if (each.foundry) {
				// The first tile of My Characters opens the Character Foundry
				const tile = document.createElement('button');
				tile.className = 'tile foundry';
				tile.textContent = '+';
				tile.title = TEXT.foundry;
				tile.setAttribute('aria-label', TEXT.foundry);
				tile.dataset.section = each.id;
				tile.dataset.search = TEXT.foundry.toLowerCase();
				tile.addEventListener('click', () => vscode.postMessage({ command: 'foundry' }));
				tiles.appendChild(tile);
			}
			each.symbols.forEach((symbol, index) => {
				const tile = document.createElement('button');
				tile.className = `tile font-${each.font}`;
				tile.textContent = symbol.glyph;
				tile.title = [symbol.command, symbol.name, needs].filter(line => line).join('\n');
				tile.setAttribute('aria-label', `${symbol.name}: ${symbol.command}`);
				tile.dataset.section = each.id;
				tile.dataset.search = `${symbol.name} ${symbol.command} ${each.title}`.toLowerCase();
				tile.addEventListener('click', () => vscode.postMessage({ command: 'insert', section: each.id, index }));
				tiles.appendChild(tile);
			});
		}
		element.appendChild(tiles);

		const none = document.createElement('p');
		none.className = 'none';
		none.textContent = TEXT.none;
		element.appendChild(none);

		search.addEventListener('input', () => {
			searches[group.id] = search.value;
			filter(tiles, none, section, search.value);
			save();
		});
		select.addEventListener('change', () => {
			section = select.value;
			chosen[group.id] = section;
			// A section chosen shows its tiles, so the search that hid them is cleared
			search.value = '';
			searches[group.id] = '';
			filter(tiles, none, section, '');
			save();
		});
		filter(tiles, none, section, search.value);
		return element;
	};

	/** @param {{ id: string; title: string; sections: Section[] }[]} groups */
	const draw = groups => {
		container.textContent = '';
		for (const group of groups) {
			container.appendChild(drawGroup(group));
		}
	};

	window.addEventListener('message', event => {
		const message = event.data;
		if (message?.command === 'groups') {
			draw(message.groups);
		}
	});
	vscode.postMessage({ command: 'ready' });
})();
