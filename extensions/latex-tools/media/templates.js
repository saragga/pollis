/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The script of the Templates page (src/templatesPage.ts), which gives it DATA: the kinds with their styles and the
// citation styles, with their labels, those chosen at first, the folder of the pictures and the texts.
(function () {
	const vscode = acquireVsCodeApi();
	const { kinds, citations, first, pictures, text } = DATA;
	const byId = id => document.getElementById(id);
	const format = (message, ...values) => message.replace(/\{(\d)\}/g, (_, i) => values[Number(i)]);
	const stylesOf = kind => kinds.find(item => item.id === kind)?.styles ?? [];
	const labelOf = (list, id) => list.find(item => item.id === id)?.label ?? id;
	/** The document in use, as the extension last told. */
	let inUse;

	function element(tag, className, content) {
		const node = document.createElement(tag);
		if (className) {
			node.className = className;
		}
		if (content !== undefined) {
			node.textContent = content;
		}
		return node;
	}

	function picture(name, alt) {
		const image = element('img');
		image.src = `${pictures}/${name}.webp`;
		image.alt = alt;
		image.draggable = false;
		return image;
	}

	/** A card: a radio button under its pictures, its label and a magnifying glass that enlarges them, as a double click does. */
	function card(group, value, label, detail, names, className, title = label) {
		const node = element('div', `card ${className}`);
		const choice = element('label');
		choice.title = detail;
		const radio = element('input');
		radio.type = 'radio';
		radio.name = group;
		radio.value = value;
		radio.setAttribute('aria-label', title);
		radio.addEventListener('change', update);
		const pages = element('span', 'pages');
		names.forEach((name, i) => pages.append(picture(name, i ? '' : label)));
		choice.append(radio, pages, element('span', 'label', label));
		const enlarge = element('button', 'enlarge');
		enlarge.type = 'button';
		enlarge.title = text.enlarge;
		enlarge.setAttribute('aria-label', `${text.enlarge}: ${title}`);
		enlarge.append(glass());
		enlarge.addEventListener('click', () => show(names, className, title, detail));
		choice.addEventListener('dblclick', () => show(names, className, title, detail));
		node.append(choice, enlarge);
		return node;
	}

	function glass() {
		const ns = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 16 16');
		const path = document.createElementNS(ns, 'path');
		path.setAttribute('d', 'M6.5 2a4.5 4.5 0 1 0 2.8 8l4 4 .7-.7-4-4A4.5 4.5 0 0 0 6.5 2Zm0 1a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM6 4.5V6H4.5v1H6v1.5h1V7h1.5V6H7V4.5Z');
		svg.append(path);
		return svg;
	}

	/** The pictures of a card, large, over the page: whole, and at their full size where one is clicked, and whole again. */
	function show(names, className, label, detail) {
		const dialog = byId('enlarged');
		const close = element('button', 'secondary', text.close);
		close.addEventListener('click', () => dialog.close());
		const pages = element('div', 'pages');
		for (const name of names) {
			const image = picture(name, label);
			image.title = text.larger;
			image.addEventListener('click', event => {
				const { left, top, width, height } = image.getBoundingClientRect();
				const [x, y] = [(event.clientX - left) / width, (event.clientY - top) / height];
				const isFull = dialog.classList.toggle('full');
				for (const each of pages.children) {
					each.title = isFull ? text.whole : text.larger;
				}
				// The place clicked in the middle
				const [now, frame] = [image.getBoundingClientRect(), pages.getBoundingClientRect()];
				pages.scrollBy(now.left + x * now.width - frame.left - frame.width / 2, now.top + y * now.height - frame.top - frame.height / 2);
			});
			pages.append(image);
		}
		const heading = element('div', 'heading');
		const title = element('div');
		title.append(element('strong', '', label), element('div', 'detail', detail));
		heading.append(title, close);
		dialog.className = className;
		dialog.replaceChildren(heading, pages);
		dialog.showModal();
	}

	const checked = group => document.querySelector(`input[name="${group}"]:checked`)?.value;
	function check(group, value) {
		const radio = document.querySelector(`input[name="${group}"][value="${value}"]`);
		if (radio) {
			radio.checked = true;
		}
		return radio;
	}

	/** Draws what follows the choices: the sentence beside Create Document, and the button of the document in use. */
	function update() {
		const [kind, style] = checked('template').split('-');
		const cites = checked('citations');
		byId('chosen').textContent = format(text.chosen, labelOf(kinds, kind), labelOf(stylesOf(kind), style), labelOf(citations, cites));
		const apply = byId('apply');
		apply.hidden = !inUse?.citations || inUse.citations === cites;
		apply.textContent = inUse ? format(text.apply, inUse.name) : '';
		byId('cites').textContent = !inUse ? '' : inUse.citations ? format(text.cites, inUse.name, labelOf(citations, inUse.citations)) : format(text.otherClass, inUse.name);
	}

	for (const kind of kinds) {
		const group = element('div', 'kind');
		group.id = `kind-${kind.id}`;
		const cards = element('div', 'cards');
		for (const style of kind.styles) {
			const name = `${kind.id}-${style.id}`;
			cards.append(card('template', name, style.label, `${kind.detail}. ${style.detail}.`, [`${name}-1`, `${name}-2`], kind.id === 'slides' || kind.id === 'beamer' ? 'slides' : 'paper', format(text.template, kind.label, style.label)));
		}
		group.append(element('h3', '', kind.label), cards);
		byId('kinds').append(group);
	}
	for (const style of citations) {
		byId('citations').append(card('citations', style.id, style.label, style.detail, [`citations-${style.id}`], 'citation'));
	}
	check('template', `${kinds[0].id}-${first.style}`);
	check('citations', first.citations);
	update();

	function status(message, error) {
		byId('status').textContent = message;
		byId('status').classList.toggle('error', !!error);
	}

	function create() {
		const [kind, style] = checked('template').split('-');
		status('');
		vscode.postMessage({ command: 'create', kind, style, citations: checked('citations'), name: byId('name').value.trim() });
	}
	byId('create').addEventListener('click', create);
	byId('name').addEventListener('keydown', event => event.key === 'Enter' && create());
	byId('browse').addEventListener('click', () => vscode.postMessage({ command: 'folder' }));
	byId('apply').addEventListener('click', () => vscode.postMessage({ command: 'apply', citations: checked('citations') }));
	byId('enlarged').addEventListener('click', event => event.target === byId('enlarged') && byId('enlarged').close());

	window.addEventListener('message', ({ data }) => {
		if (data.command === 'folder') {
			byId('folder').textContent = byId('folder').title = data.folder ?? '';
			status('');
		} else if (data.command === 'document') {
			inUse = data.document;
			update();
		} else if (data.command === 'status') {
			status(data.text, data.error);
		} else if (data.command === 'place') {
			const [kindNow, styleNow] = checked('template').split('-');
			const kind = data.kind ?? kindNow;
			// The same style in another kind of document; the themes of Beamer are its own
			const style = [data.style, styleNow, first.style].find(id => stylesOf(kind).some(item => item.id === id)) ?? stylesOf(kind)[0].id;
			check('template', `${kind}-${style}`);
			// At the references, the style of the document in use is the one chosen
			const cites = data.references && inUse?.citations || data.citations;
			if (cites) {
				check('citations', cites);
			}
			update();
			const at = data.references ? byId('references') : data.kind && byId(`kind-${data.kind}`);
			if (at) {
				at.scrollIntoView({ block: data.references ? 'start' : 'nearest' });
			} else {
				document.querySelector('main').scrollTo(0, 0);
			}
		}
	});
	vscode.postMessage({ command: 'ready' });
})();
