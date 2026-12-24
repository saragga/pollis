/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The page of a Wild panel, a notebook from anywhere in the Standard Wild template (wildNotebook.ts): its title, the
// introduction, then each section, a pane opened and closed by its title, as a Time Arrow step is, with its text and its
// code boxes in the notebook's order, and under them its groups, each a blue icon that opens the pane under their row, as Next Steps
// do theirs, on the group's text and code, or on its cards. Every code box and card runs after the code before it in
// the notebook that has not run as it is now, as the steps of a Time Arrow panel do (scaffoldSteps.ts). The formulas of
// the text are typeset by Tectonic, through the Julia extension, and filled in as they come.

import { IModelInput, IScaffoldPanelData, IWildBlock } from '../common/model.types.js';
import { codeLinesJs, htmlEsc, jsEscape } from './scaffoldShared.js';
import { stepCodeBoxHtml, stepCodeCss, stepCodeJs } from './scaffoldSteps.js';
import { buildWebviewHtml, codiconSvg } from './webviewScaffold.js';
import { IWildFormula, wildMarkdownHtml, wildTitleHtml } from './wildMarkdown.js';

/** The styles of a Wild panel: its text as a notebook shows it, its formulas, and the row of its groups' icons. */
const WILD_CSS = `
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
		.wild-math-source { background: none; color: var(--vscode-terminal-ansiMagenta); }
		/* The sections are not numbered: a notebook's headings are not steps */
		.step-pane .step-number { display: none; }
		.step-pane .step-code { margin-top: 8px; }
		.wild-groups { list-style: none; padding: 0; margin: 12px 0 4px 0; display: flex; flex-wrap: wrap; gap: 2px 22px; }
		.wild-groups li { margin: 0; }
		.wild-groups .list-btn { width: auto; }
		/* The pane opens under the row of icons whose icon opened it, in its section */
		.step-pane .right-panel { border-left: none; border-top: 1px solid var(--vscode-widget-border); padding: 10px 0 0 0; margin: 10px 0 6px 0; }
		.right-panel .panel-code-desc.wild-text, .right-panel .panel-code-desc .wild-text { max-width: none; }
`;

/** A card of the pane on the right, as the page's script has it: a group's own text and code, or a card's. */
interface IWildPaneCard {
	readonly key: string;
	readonly title: string;
	readonly blocks: readonly IWildBlock[];
	/** The title of its code's box, when not its title. */
	readonly codeTitle?: string;
}

/** The first words of a text, plain, for a card in the list of its group: at most about a line. */
function shortText(markdown: string): string {
	const plain = markdown.replace(/\$\$?[^$]*\$\$?/g, '').replace(/[`*_#>|[\]()!]/g, '').replace(/\s+/g, ' ').trim();
	return plain.length > 140 ? `${plain.slice(0, 137).replace(/\s+\S*$/, '')}\u2026` : plain;
}

/**
 * The HTML of the page of the Wild panel `panelId`, whose data is `data`, titled `title`. `inputsHtml` draws the inputs
 * of a section's code, as those of a Time Arrow step are drawn.
 */
export function buildWildHtml(panelId: string, data: IScaffoldPanelData, title: string, inputsHtml: (inputs: readonly IModelInput[]) => string): string {
	const formulas: IWildFormula[] = [];
	const markdown = (text: string) => wildMarkdownHtml(text, formulas);
	const sections = data.sections ?? [];
	// Every piece of code in the order of the notebook, each with its place, which the code after it runs first
	const entries: string[] = [];
	const entry = (key: string, label: string, code: string) => {
		entries.push(`\t\t\t{ key: '${jsEscape(key)}', step: ${entries.length + 1}, label: '${jsEscape(label)}', own: true, group: '', needs: null, name: '${jsEscape(label)}', when: '', sets: '', alone: false, firstFor: [], optional: false, always: false, runWhen: [], with: '', code: function() { return ${codeLinesJs(code)}; } }`);
		return entries.length;
	};
	const groupsJs: string[] = [];
	const wiringJs: string[] = [];

	const steps = sections.map(section => {
		let codeIndex = 0;
		const body = section.blocks.map(block => {
			if (block.text) {
				return `<div class="wild-text">${markdown(block.text)}</div>`;
			}
			const key = `${section.id}-code${++codeIndex}`;
			entry(key, section.title, block.code ?? '');
			return `${block.inputs?.length ? inputsHtml(block.inputs) : ''}${stepCodeBoxHtml(key, htmlEsc(block.codeTitle ?? ''), '')}`;
		});
		const buttons = section.groups.map(group => {
			const cards: IWildPaneCard[] = [
				...(group.blocks.length ? [{ key: group.id, title: group.title, blocks: group.blocks, codeTitle: group.codeTitle }] : []),
				...group.cards.map(card => ({ key: card.id, title: card.title, blocks: card.blocks, codeTitle: card.codeTitle })),
			];
			const actions = cards.map(card => {
				const texts = card.blocks.flatMap(block => block.text ? [block.text] : []);
				const code = card.blocks.flatMap(block => block.code ? [block.code] : []).join('\n\n');
				const place = code.trim() ? entry(card.key, card.title, code) : undefined;
				const descHtml = `<div class="wild-text">${markdown(texts.join('\n\n'))}</div>`;
				return `{ id: '${jsEscape(card.key)}', label: '${jsEscape(card.title)}', ${card.codeTitle !== undefined ? `codeTitle: '${jsEscape(card.codeTitle)}', ` : ''}desc: '${jsEscape(shortText(texts.join(' ')))}', descHtml: ${JSON.stringify(descHtml).replace(/</g, '\\u003c')}, textOnly: ${!code.trim()}, ${place ? `place: ${place}, ` : ''}code: function() { return ${code.trim() ? codeLinesJs(code) : `''`}; } }`;
			});
			const button = `btn-wild-${group.id}`;
			groupsJs.push(`\t\t\t'${jsEscape(group.id)}': [${actions.join(', ')}]`);
			wiringJs.push(`\t\tdocument.getElementById('${button}').addEventListener('click', function() { showWildGroup(this, WILD_GROUPS['${jsEscape(group.id)}'], '${jsEscape(group.title)}'); });`);
			return `<li><button class="list-btn panel-toggle" id="${button}">${codiconSvg(group.cards.length ? 'list-tree' : 'list-flat')}<span>${wildTitleHtml(group.title, formulas)}</span></button></li>`;
		});
		const groupsHtml = buttons.length ? `<ul class="wild-groups">${buttons.join('')}</ul>` : '';
		return { id: `step-${section.id}`, title: wildTitleHtml(section.title, formulas), bodyHtml: body.join('\n') + groupsHtml };
	});

	const introHtml = data.intro?.trim() ? `<div class="wild-text wild-intro">${markdown(data.intro)}</div>` : '';
	const hasCode = entries.length > 0;
	// What Run in the pane sends: the code before the card in the notebook, and that the card's code is now run
	const stepSetupJs = `before: stepsBefore(typeof action.place === 'number' ? action.place : Infinity), stepCode: typeof action.place === 'number', box: 'panel', name: action.label`;
	const scriptJs = `
		var STEP_CODE = [
${entries.join(',\n')}
		];
${hasCode ? stepCodeJs(true) : ''}
		var WILD_GROUPS = {
${groupsJs.join(',\n')}
		};
		// A group with one card opens on it; one with several on their list, as Next Steps do. The pane moves under the
		// row of icons of the group, in its section
		function showWildGroup(button, actions, title) {
			if (panelEditing) { return; }
			var row = button.closest('.wild-groups');
			if (row && row.nextElementSibling !== rightPanel) { row.after(rightPanel); }
			if (actions.length !== 1) { showRightPanel(actions, title, button.id); return; }
			if (currentPanelId === button.id) { hideRightPanel(); return; }
			currentPanelId = button.id;
			document.querySelectorAll('.panel-toggle').forEach(function(b) { b.classList.remove('panel-active'); });
			button.classList.add('panel-active');
			renderRightCode(actions[0], actions, title);
			rightPanel.style.display = 'block';
		}
${wiringJs.join('\n')}
		// The formulas of the text, typeset by Tectonic: each filled in with its SVG as it comes, in the pane too
		var WILD_FORMULAS = ${JSON.stringify(formulas).replace(/</g, '\\u003c')};
		var wildSvgs = {};
		function fillFormulas(root) {
			root.querySelectorAll('.wild-math[data-formula]').forEach(function(element) {
				var svg = wildSvgs[element.dataset.formula];
				if (svg && !element.dataset.typeset) { element.innerHTML = svg; element.dataset.typeset = 'yes'; }
			});
		}
		function rightPanelDrawn() { fillFormulas(rightPanel); }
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
		omitLearnMore: !data.references.length,
		introHtml: '',
		beforeStepsHtml: introHtml,
		steps,
		// The images of a notebook are on the web, where the page may load them
		imgSrc: 'https:',
		extraCss: WILD_CSS + (hasCode ? stepCodeCss : ''),
		...(hasCode ? { stepSetupJs, inputsChangedJs: '\t\t\trefreshStepCode();\n' } : {}),
		extraJs: scriptJs,
		pageScriptJs: '',
	});
}
