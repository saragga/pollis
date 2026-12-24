/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The page of a Wild panel, a notebook from anywhere in the Standard Wild template (wildNotebook.ts): its title, the
// introduction, then each section, a pane opened and closed by its title, as a Time Arrow step is, with its text and its
// code boxes in the notebook's order, and under them its groups, each on a line of its own, a blue icon and its title,
// which opens and closes its text, its code boxes and its cards under it, whatever others are open; a card does the same
// in its group. Every code box runs after the code before it in the notebook that has not run as it is now, as the steps
// of a Time Arrow panel do (scaffoldSteps.ts), that is, the code in its own language, Julia or SQL. The panel's layout,
// which a template of the user's gives, says what is open when the page opens, whether code comes before its text, and
// the parts left out. The formulas of the text are typeset by Tectonic, through the Julia
// extension, and filled in as they come.

import { IModelInput, IPanelLayout, IScaffoldPanelData, IWildBlock } from '../common/model.types.js';
import { codeFollowsJs, ICodePiece } from '../common/codeFollows.js';
import { openingInputValues } from '../common/panelUserCode.js';
import { runPlaces } from '../common/runOrder.js';
import { codeLinesJs, htmlEsc, jsEscape, writtenLinesJs } from './scaffoldShared.js';
import { panelSkinCss } from './panelSkins.js';
import { stepCodeBoxHtml, stepCodeCss, stepCodeJs } from './scaffoldSteps.js';
import { buildWebviewHtml, codiconSvg } from './webviewScaffold.js';
import { WildTexts } from './wildLatex.js';
import { wildMarkdownHtml, wildTitleHtml } from './wildMarkdown.js';

/** The styles of the text of a Wild panel, as a notebook shows it, with its formulas and theorems, and of the lines of its groups and cards. */
export const wildTextCss = `
		.wild-text { line-height: 1.55; max-width: 780px; }
		.wild-text p { margin: 6px 0 10px 0; }
		.wild-text h4, .wild-text h5, .wild-text h6 { font-size: 13px; font-weight: 600; margin: 14px 0 4px 0; }
		.wild-text ul, .wild-text ol { margin: 4px 0 10px 0; padding-left: 22px; }
		.wild-text li { margin: 3px 0; }
		.wild-text pre { margin: 6px 0 10px 0; padding: 8px 10px; overflow-x: auto; border-radius: 4px; background: var(--vscode-textCodeBlock-background); }
		.wild-text code { font-family: var(--vscode-editor-font-family); font-size: 0.95em; }
		.wild-text blockquote { margin: 6px 0; padding: 2px 12px; border-left: 3px solid var(--vscode-textBlockQuote-border); color: var(--vscode-descriptionForeground); }
		.wild-text table { border-collapse: collapse; margin: 6px 0 12px 0; }
		.wild-text th, .wild-text td { padding: 4px 10px; border: 1px solid var(--vscode-widget-border); text-align: left; vertical-align: top; }
		.wild-text img { max-width: 100%; }
		.wild-text a { color: var(--vscode-textLink-foreground); }
		.wild-intro { margin: 8px 0 18px 0; }
		/* Latin Modern's x-height is about 0.43em, the system font's about 0.52em: the formulas are made as tall as the text */
		.wild-math svg { font-size: 1.2em; }
		.wild-math-display { display: block; margin: 0.8em 0; text-align: center; overflow-x: auto; overflow-y: hidden; }
		.wild-math-display svg { max-width: none; }
		/* A numbered equation: the formula in the middle, its number at the right, on its line */
		.wild-equation { display: grid; grid-template-columns: minmax(3em, 1fr) minmax(0, auto) minmax(3em, 1fr); align-items: baseline; margin: 0.8em 0; font-style: normal; }
		.wild-equation > .wild-math { grid-column: 2; margin: 0; }
		.wild-equation-numbers { grid-column: 3; justify-self: end; }
		.wild-equation-numbers > span + span { margin-left: 6px; }
		.wild-equation-lines > .wild-equation-numbers { position: relative; align-self: stretch; min-width: 3em; }
		.wild-equation-lines > .wild-equation-numbers > span { position: absolute; right: 0; margin: 0; line-height: 1; transform: translateY(-0.85em); white-space: nowrap; }
		.wild-theorem { margin: 12px 0 14px 0; }
		.wild-theorem-title { font-weight: 600; font-style: normal; }
		.wild-theorem-name { font-weight: normal; }
		.wild-theorem-italic { font-style: italic; }
		.wild-theorem-italic .wild-theorem, .wild-theorem-italic code { font-style: normal; }
		.wild-theorem-proof > p > .wild-theorem-title { font-weight: normal; font-style: italic; }
		.wild-theorem-end { float: right; font-style: normal; }
		.wild-reference { text-decoration: none; }
		.wild-labelled-shown { animation: wildLabelled 1.6s ease-out; }
		@keyframes wildLabelled { from { background: var(--vscode-editor-findMatchHighlightBackground); } }
		.wild-math-source { background: none; color: var(--vscode-terminal-ansiMagenta); }
		/* A group or card: its line, and under it, in line with its title, what it opens */
		.wild-groups { margin: 12px 0 4px 0; }
		.wild-group { margin: 4px 0; }
		.wild-group > .list-btn { width: auto; white-space: normal; }
		.wild-group-body { padding: 4px 0 10px 22px; }
`;

/** The styles of a Wild panel: those of its text, and its sections, which are not numbered, as a notebook's headings are not steps. */
const WILD_CSS = `${wildTextCss}		.step-pane .step-number { display: none; }
		.step-pane .step-code { margin-top: 8px; }
`;

/** The blocks of a section, group or card with the code cells that follow a text put before it. */
function codeBeforeText(blocks: readonly IWildBlock[]): readonly IWildBlock[] {
	const ordered: IWildBlock[] = [];
	let texts: IWildBlock[] = [];
	blocks.forEach((block, index) => {
		if (block.text) {
			texts.push(block);
			return;
		}
		ordered.push(block);
		if (index === blocks.length - 1 || blocks[index + 1].text) {
			ordered.push(...texts);
			texts = [];
		}
	});
	return [...ordered, ...texts];
}

/** Whether the section, or step, at `index` is closed when the page opens. */
export function startsClosed(layout: IPanelLayout | undefined, index: number): boolean {
	return layout?.open === 'none' || (layout?.open === 'first' && index > 0);
}

/**
 * The HTML of the page of the Wild panel `panelId`, whose data is `data`, titled `title`. `inputsHtml` draws the inputs
 * of its code, as those of a Time Arrow step are drawn.
 */
export function buildWildHtml(panelId: string, data: IScaffoldPanelData, title: string, inputsHtml: (inputs: readonly IModelInput[]) => string): string {
	const texts = new WildTexts();
	const markdown = (text: string) => wildMarkdownHtml(text, texts);
	const { layout } = data;
	const hidden = new Set(layout?.hidden);
	// Read first, as its equations and theorems are the first numbered, even when it is not shown
	const introRead = data.intro?.trim() ? `<div class="wild-text wild-intro">${markdown(data.intro)}</div>` : '';
	const introText = hidden.has('introduction') ? '' : introRead;
	const sections = data.sections ?? [];
	// Every piece of code in the order of the notebook, each with its place, which the code after it runs first
	const entries: string[] = [];
	const pieces: ICodePiece[] = [];
	const blocksOf = (part: { readonly blocks: readonly IWildBlock[] }) => part.blocks;
	const places = runPlaces(sections.flatMap(section => [section, ...section.groups.flatMap(group => [group, ...group.cards])]).flatMap(blocksOf).filter(block => !block.text).map(block => block.runOrder));
	const entry = (key: string, label: string, { code = '', language, live }: IWildBlock) => {
		pieces.push({ key, code, language, order: places[entries.length], own: true });
		entries.push(`\t\t\t{ key: '${jsEscape(key)}', step: ${entries.length + 1}, order: ${places[entries.length]}, label: '${jsEscape(label)}', own: true, group: '', needs: null, name: '${jsEscape(label)}', when: '', sets: '', alone: false, firstFor: [], optional: false, always: false, runWhen: [], with: '',${live ? ' live: true,' : ''}${language ? ` language: '${jsEscape(language)}',` : ''} code: function() { return ${language ? writtenLinesJs(code) : codeLinesJs(code)}; } }`);
	};
	// The text and code boxes of a section, group or card, in the notebook's order: its n-th code has the key <id>-code<n>
	const blocksHtml = (id: string, title: string, blocks: readonly IWildBlock[]) => {
		let codeIndex = 0;
		return (layout?.code === 'first' ? codeBeforeText(blocks) : blocks).map(block => {
			if (block.text) {
				return `<div class="wild-text">${markdown(block.text)}</div>`;
			}
			const key = `${id}-code${++codeIndex}`;
			entry(key, title, block);
			return `${block.inputs?.length ? inputsHtml(block.inputs) : ''}${stepCodeBoxHtml(key, htmlEsc(block.codeTitle ?? ''), '', block.language)}`;
		}).join('\n');
	};
	// The line of a group or card, closed at first unless the layout opens it, with what it opens
	const groupsOpen = layout?.groups === 'open';
	const groupHtml = (id: string, title: string, icon: string, bodyHtml: string) => `<div class="wild-group">
				<button class="list-btn wild-group-toggle${groupsOpen ? ' panel-active' : ''}" aria-expanded="${groupsOpen}" aria-controls="wild-${id}">${codiconSvg(icon)}<span>${wildTitleHtml(title, texts)}</span></button>
				<div class="wild-group-body" id="wild-${id}"${groupsOpen ? '' : ' hidden'}>${bodyHtml}</div>
			</div>`;

	const steps = sections.map((section, index) => {
		const body = blocksHtml(section.id, section.title, section.blocks);
		const groups = section.groups.map(group => {
			const own = blocksHtml(group.id, group.title, group.blocks);
			const cards = group.cards.map(card => groupHtml(card.id, card.title, 'list-flat', blocksHtml(card.id, card.title, card.blocks)));
			return groupHtml(group.id, group.title, cards.length ? 'list-tree' : 'list-flat', [own, ...cards].join('\n'));
		});
		return { id: `step-${section.id}`, title: wildTitleHtml(section.title, texts), bodyHtml: body + (groups.length ? `<div class="wild-groups">${groups.join('\n')}</div>` : ''), closed: startsClosed(layout, index) };
	});

	// A reference may come before what it names: written once all the text is read
	const introHtml = texts.withReferences(introText);
	const stepsHtml = steps.map(step => ({ ...step, title: texts.withReferences(step.title), bodyHtml: texts.withReferences(step.bodyHtml) }));
	const hasCode = entries.length > 0;
	const scriptJs = `
		var STEP_CODE = [
${entries.join(',\n')}
		];
${codeFollowsJs(pieces)}
${hasCode ? stepCodeJs(true, true) : ''}
		// A click on the line of a group or card opens it under its line, or closes it, and leaves the others as they are
		function wildGroupTip(button) { button.title = button.getAttribute('aria-expanded') === 'true' ? STEP_TITLE_TEXT.open : STEP_TITLE_TEXT.collapsed; }
		document.querySelectorAll('.wild-group-toggle').forEach(function(button) {
			wildGroupTip(button);
			button.addEventListener('click', function() {
				var open = button.getAttribute('aria-expanded') !== 'true';
				button.setAttribute('aria-expanded', String(open));
				button.classList.toggle('panel-active', open);
				document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
				wildGroupTip(button);
			});
		});
		// The formulas of the text, typeset by Tectonic: each filled in with its SVG as it comes
		var WILD_FORMULAS = ${JSON.stringify(texts.formulas.map(({ tex, display, marks }) => ({ tex, display, ...(marks ? { marks } : {}) }))).replace(/</g, '\\u003c')};
		var wildSvgs = {};
		function fillFormulas(root) {
			root.querySelectorAll('.wild-math[data-formula]').forEach(function(element) {
				var svg = wildSvgs[element.dataset.formula];
				if (svg && !element.dataset.typeset) { element.innerHTML = svg; element.dataset.typeset = 'yes'; placeNumbers(element); }
			});
		}
		// The numbers of an equation of several lines, each at the height of its line, which its SVG gives in em (data-marks)
		function placeNumbers(element) {
			var equation = element.closest('.wild-equation');
			var marks = element.firstElementChild && element.firstElementChild.dataset.marks;
			if (!equation || !marks) { return; }
			var heights = marks.split(' ');
			equation.classList.add('wild-equation-lines');
			equation.querySelectorAll('.wild-equation-numbers > span').forEach(function(number, index) { number.style.top = (heights[index] * 1.2) + 'em'; });
		}
		// A reference to an equation or a theorem goes to it, and opens the section, group, card and fold-out box it is in
		document.querySelectorAll('.wild-reference').forEach(function(link) {
			link.addEventListener('click', function(event) {
				event.preventDefault();
				event.stopPropagation();
				var target = document.getElementById(link.dataset.labelled);
				if (!target) { return; }
				for (var body = target.closest('.wild-group-body'); body; body = body.parentElement.closest('.wild-group-body')) {
					if (body.hidden) { document.querySelector('.wild-group-toggle[aria-controls="' + body.id + '"]').click(); }
				}
				for (var fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) { fold.open = true; }
				var section = target.closest('.step-pane');
				if (section && stepState(section) === 'collapsed') { setStepState(section, 'open'); }
				target.scrollIntoView({ block: 'center', behavior: 'smooth' });
				target.classList.remove('wild-labelled-shown');
				void target.offsetWidth;
				target.classList.add('wild-labelled-shown');
			});
		});
		window.addEventListener('message', function(event) {
			var msg = event.data;
			if (!msg || msg.command !== 'typesetMath') { return; }
			(msg.results || []).forEach(function(result) { if (typeof result.svg === 'string') { wildSvgs[result.id] = result.svg; } });
			fillFormulas(document);
		});
		if (WILD_FORMULAS.length) { vscode.postMessage({ command: 'typesetMath', formulas: WILD_FORMULAS }); }
`;
	return buildWebviewHtml({
		title: htmlEsc(title),
		omitPoweredBy: !data.packages.length,
		omitNextSteps: true,
		poweredByWhenMissing: hidden.has('poweredBy'),
		omitJuliaEnvironment: hidden.has('juliaEnvironment'),
		omitLearnMore: hidden.has('learnMore') || !data.references.length && !data.wikis.length && !data.notebooks.length,
		introHtml: '',
		beforeStepsHtml: introHtml,
		steps: stepsHtml,
		// The images of a notebook are on the web, where the page may load them, or in its text
		imgSrc: 'https:',
		openingInputs: openingInputValues(data),
		extraCss: WILD_CSS + (hasCode ? stepCodeCss : ''),
		skinCss: panelSkinCss(layout),
		...(hasCode ? { inputsChangedJs: '\t\t\trefreshStepCode();\n' } : {}),
		extraJs: scriptJs,
		pageScriptJs: '',
	});
}
