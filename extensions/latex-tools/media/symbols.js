/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The script of the Symbols view (src/symbolsView.ts): the row of Character Foundry, then a row for each group of
// symbols, which opens and closes, all closed at first. An open group has the list of its sections, All first, and the
// symbols of the one chosen, as LaTeX Workshop draws its Math Symbols, whose drawings are read from their files when they
// are first needed. Search Symbols shows a search field in place of the rows, with the symbols of every group that have
// all its words. Which groups are open and the section chosen in each are kept; a symbol clicked goes to the extension.

// @ts-check
/* global acquireVsCodeApi, TEXT */

(() => {
	/** @typedef {{ glyph: string; name: string; command: string }} Symbol */
	/** @typedef {{ id: string; title: string; font: string; packages: string[]; symbols: Symbol[] }} Section */
	/** @typedef {{ id: string; title: string; icon: string; sections: Section[] }} Group */
	/** @typedef {{ svg: string; shrink?: boolean; keywords?: string }} Drawing */
	/** @typedef {{ section: Section; symbol: Symbol; index: number }} Entry */

	const vscode = acquireVsCodeApi();
	/** @type {{ open?: Record<string, boolean>; chosen?: Record<string, string> }} */
	const state = vscode.getState() ?? {};
	const open = state.open ?? {};
	const chosen = state.chosen ?? {};
	const save = () => vscode.setState({ open, chosen });

	const searchPane = /** @type {HTMLElement} */ (document.getElementById('search'));
	const rows = /** @type {HTMLElement} */ (document.getElementById('symbols'));
	/** @type {Group[]} */
	let groups = [];
	/** @type {Group | undefined} */
	let characters;

	/** The drawings of Math Symbols, by the id of their section; none of a file that cannot be read. */
	/** @type {Promise<Map<string, Drawing[]>> | undefined} */
	let loading;
	const drawings = () => loading ??= (async () => {
		const files = await Promise.all(TEXT.drawings.map(async file => {
			try {
				const { mathSymbols } = await (await fetch(file)).json();
				return Object.entries(mathSymbols);
			} catch {
				return [];
			}
		}));
		return new Map(files.flat().map(([key, list]) => [`math.${key}`, list]));
	})();

	/**
	 * @param {string} tag
	 * @param {string} className
	 * @param {string} [text]
	 */
	const make = (tag, className, text) => {
		const element = document.createElement(tag);
		element.className = className;
		if (text !== undefined) {
			element.textContent = text;
		}
		return element;
	};

	/**
	 * A symbol: its drawing, or its character in the font of its section; its command and name on hover.
	 * @param {Entry} entry
	 * @param {Map<string, Drawing[]>} drawn
	 */
	const drawSymbol = ({ section, symbol, index }, drawn) => {
		const element = make('button', `symbol font-${section.font}`);
		const drawing = drawn.get(section.id)?.[index];
		if (drawing) {
			element.innerHTML = drawing.svg;
			// The drawing's own title would show on hover in place of the symbol's
			element.querySelector('title')?.remove();
			const svg = element.querySelector('svg');
			svg?.removeAttribute('aria-labelledby');
			svg?.setAttribute('aria-hidden', 'true');
			svg?.classList.toggle('shrink', !!drawing.shrink);
		} else {
			element.textContent = symbol.glyph || symbol.command;
			element.classList.toggle('command', !symbol.glyph);
		}
		const needs = section.packages.length ? TEXT.needs.replace('{0}', section.packages.join(', ')) : '';
		element.title = [symbol.command, symbol.name, needs].filter(line => line).join('\n');
		element.setAttribute('aria-label', `${symbol.name}: ${symbol.command}`);
		element.addEventListener('click', () => vscode.postMessage({ command: 'insert', section: section.id, index }));
		return element;
	};

	/** @param {Section[]} sections @returns {Entry[]} */
	const entriesOf = sections => sections.flatMap(section => section.symbols.map((symbol, index) => ({ section, symbol, index })));

	/** The drawings, when a section of `sections` has them. @param {Section[]} sections */
	const drawingsFor = async sections => sections.some(section => section.font === 'drawing') ? drawings() : new Map();

	/**
	 * What an open group shows: the list of its sections, when it has more than one, and the symbols of the one chosen.
	 * @param {Group} group
	 */
	const drawBody = group => {
		const body = make('div', 'body');
		const grid = make('div', 'grid');
		const drawGrid = async () => {
			const sections = group.sections.filter(section => !chosen[group.id] || section.id === chosen[group.id]);
			const drawn = await drawingsFor(sections);
			grid.replaceChildren(...entriesOf(sections).map(entry => drawSymbol(entry, drawn)));
		};
		if (!group.sections.some(section => section.id === chosen[group.id])) {
			delete chosen[group.id];
		}
		if (group.sections.length > 1) {
			const select = /** @type {HTMLSelectElement} */ (make('select', 'sections'));
			select.setAttribute('aria-label', `${TEXT.sections}: ${group.title}`);
			select.append(new Option(TEXT.all, ''), ...group.sections.map(section => new Option(section.title, section.id)));
			select.value = chosen[group.id] ?? '';
			select.addEventListener('change', () => {
				if (select.value) {
					chosen[group.id] = select.value;
				} else {
					delete chosen[group.id];
				}
				save();
				void drawGrid();
			});
			body.append(select);
		}
		body.append(grid);
		void drawGrid();
		return body;
	};

	/**
	 * A row, as those of a tree: the place of its chevron, its icon and its label.
	 * @param {string} icon
	 * @param {string} label
	 */
	const makeRow = (icon, label) => {
		const row = make('button', 'row');
		row.append(make('span', 'twistie'), make('span', `icon icon-${icon}`), make('span', 'label', label));
		return row;
	};

	/** The row of a group and, when it is open, what it shows. @param {Group} group */
	const drawGroup = group => {
		const element = make('div', 'group');
		element.dataset.group = group.id;
		const row = makeRow(group.icon, group.title);
		row.classList.add('collapsible');
		/** @param {boolean} opened */
		const set = opened => {
			row.setAttribute('aria-expanded', String(opened));
			element.querySelector('.body')?.remove();
			if (opened) {
				element.append(drawBody(group));
			}
		};
		/** @param {boolean} opened */
		const toggle = opened => {
			open[group.id] = opened;
			save();
			set(opened);
		};
		row.addEventListener('click', () => toggle(!open[group.id]));
		row.addEventListener('keydown', event => {
			if ((event.key === 'ArrowRight' && !open[group.id]) || (event.key === 'ArrowLeft' && open[group.id])) {
				event.preventDefault();
				toggle(!open[group.id]);
			}
		});
		element.append(row);
		set(!!open[group.id]);
		return element;
	};

	const draw = () => {
		const foundry = makeRow('key', TEXT.foundry);
		foundry.title = TEXT.foundryHint;
		foundry.addEventListener('click', () => vscode.postMessage({ command: 'foundry' }));
		rows.replaceChildren(foundry, ...groups.map(drawGroup));
		drawCharacters();
	};

	/** My Characters, the last group, which changes with the document. */
	const drawCharacters = () => {
		rows.querySelector('[data-group="mine"]')?.remove();
		if (characters) {
			rows.append(drawGroup(characters));
		}
	};

	// The up and down arrows go from row to row, as in a tree
	rows.addEventListener('keydown', event => {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
			return;
		}
		const all = /** @type {HTMLElement[]} */ ([...rows.querySelectorAll('.row')]);
		const at = all.indexOf(/** @type {HTMLElement} */ (document.activeElement));
		if (at >= 0) {
			event.preventDefault();
			all[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
		}
	});

	// --- Search Symbols

	const input = /** @type {HTMLInputElement} */ (make('input', 'field'));
	input.type = 'text';
	input.spellcheck = false;
	input.placeholder = TEXT.search;
	input.setAttribute('aria-label', TEXT.search);
	const found = make('div', 'found');
	searchPane.append(input, found);

	const find = async () => {
		const words = input.value.toLowerCase().split(/\s+/).filter(word => word);
		if (!words.length) {
			found.replaceChildren();
			return;
		}
		const searched = input.value;
		const drawn = await drawings();
		if (input.value !== searched || searchPane.hidden) {
			return;
		}
		const parts = [];
		for (const group of [...groups, ...characters ? [characters] : []]) {
			const entries = entriesOf(group.sections).filter(({ section, symbol, index }) => {
				// LaTeX Workshop leaves out of its search the names of its categories that begin with a dash
				const title = section.id.startsWith('math.-') ? '' : section.title;
				const text = `${symbol.name} ${symbol.command} ${drawn.get(section.id)?.[index]?.keywords ?? ''} ${title}`.toLowerCase();
				return words.every(word => text.includes(word));
			});
			if (entries.length) {
				const grid = make('div', 'grid');
				grid.append(...entries.map(entry => drawSymbol(entry, drawn)));
				parts.push(make('div', 'heading', group.title), grid);
			}
		}
		found.replaceChildren(...parts.length ? parts : [make('div', 'heading', TEXT.none)]);
	};
	input.addEventListener('input', () => void find());

	/** @param {boolean} shown */
	const showSearch = shown => {
		searchPane.hidden = !shown;
		rows.hidden = shown;
		if (shown) {
			input.focus();
			input.select();
		} else {
			input.value = '';
			found.replaceChildren();
			/** @type {HTMLElement | null} */ (rows.querySelector('.row'))?.focus();
		}
	};
	searchPane.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			showSearch(false);
		}
	});

	window.addEventListener('message', event => {
		const message = event.data;
		if (message?.command === 'groups') {
			groups = message.groups;
			draw();
		} else if (message?.command === 'characters') {
			characters = message.group;
			drawCharacters();
		} else if (message?.command === 'search') {
			// The button of the title bar opens the search and closes it
			showSearch(searchPane.hidden);
		}
	});
	vscode.postMessage({ command: 'ready' });
})();
