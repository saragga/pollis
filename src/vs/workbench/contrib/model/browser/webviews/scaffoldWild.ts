/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The page of a Wild panel, a notebook from anywhere in the Standard Wild template (wildNotebook.ts): its title, the
// introduction, then each section, a pane opened and closed by its title, as a Time Arrow step is, with its text and its
// code boxes in the notebook's order, and under them its groups, each on a line of its own, a blue icon and its title,
// which opens and closes its text, its code boxes and its cards under it, whatever others are open; a card does the same
// in its group. Every code box runs after the code before it in the notebook that has not run as it is now, as the steps
// of a Time Arrow panel do (scaffoldSteps.ts). The formulas of the text are typeset by Tectonic, through the Julia
// extension, and filled in as they come.

import { IModelInput, IScaffoldPanelData, IWildBlock } from '../common/model.types.js';
import { codeLinesJs, htmlEsc, jsEscape } from './scaffoldShared.js';
import { stepCodeBoxHtml, stepCodeCss, stepCodeJs } from './scaffoldSteps.js';
import { buildWebviewHtml, codiconSvg } from './webviewScaffold.js';
import { IWildFormula, wildMarkdownHtml, wildTitleHtml } from './wildMarkdown.js';

/** The styles of a Wild panel: its text as a notebook shows it, its formulas, and the lines of its groups and cards. */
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
		/* A group or card: its line, and under it, in line with its title, what it opens */
		.wild-groups { margin: 12px 0 4px 0; }
		.wild-group { margin: 4px 0; }
		.wild-group > .list-btn { width: auto; white-space: normal; }
		.wild-group-body { padding: 4px 0 10px 22px; }
`;

/**
 * The HTML of the page of the Wild panel `panelId`, whose data is `data`, titled `title`. `inputsHtml` draws the inputs
 * of its code, as those of a Time Arrow step are drawn.
 */
export function buildWildHtml(panelId: string, data: IScaffoldPanelData, title: string, inputsHtml: (inputs: readonly IModelInput[]) => string): string {
	const formulas: IWildFormula[] = [];
	const markdown = (text: string) => wildMarkdownHtml(text, formulas);
	const sections = data.sections ?? [];
	// Every piece of code in the order of the notebook, each with its place, which the code after it runs first
	const entries: string[] = [];
	const entry = (key: string, label: string, code: string) => {
		entries.push(`\t\t\t{ key: '${jsEscape(key)}', step: ${entries.length + 1}, label: '${jsEscape(label)}', own: true, group: '', needs: null, name: '${jsEscape(label)}', when: '', sets: '', alone: false, firstFor: [], optional: false, always: false, runWhen: [], with: '', code: function() { return ${codeLinesJs(code)}; } }`);
	};
	// The text and code boxes of a section, group or card, in the notebook's order: its n-th code has the key <id>-code<n>
	const blocksHtml = (id: string, title: string, blocks: readonly IWildBlock[]) => {
		let codeIndex = 0;
		return blocks.map(block => {
			if (block.text) {
				return `<div class="wild-text">${markdown(block.text)}</div>`;
			}
			const key = `${id}-code${++codeIndex}`;
			entry(key, title, block.code ?? '');
			return `${block.inputs?.length ? inputsHtml(block.inputs) : ''}${stepCodeBoxHtml(key, htmlEsc(block.codeTitle ?? ''), '')}`;
		}).join('\n');
	};
	// The line of a group or card, closed at first, with what it opens
	const groupHtml = (id: string, title: string, icon: string, bodyHtml: string) => `<div class="wild-group">
				<button class="list-btn wild-group-toggle" aria-expanded="false" aria-controls="wild-${id}">${codiconSvg(icon)}<span>${wildTitleHtml(title, formulas)}</span></button>
				<div class="wild-group-body" id="wild-${id}" hidden>${bodyHtml}</div>
			</div>`;

	const steps = sections.map(section => {
		const body = blocksHtml(section.id, section.title, section.blocks);
		const groups = section.groups.map(group => {
			const own = blocksHtml(group.id, group.title, group.blocks);
			const cards = group.cards.map(card => groupHtml(card.id, card.title, 'list-flat', blocksHtml(card.id, card.title, card.blocks)));
			return groupHtml(group.id, group.title, cards.length ? 'list-tree' : 'list-flat', [own, ...cards].join('\n'));
		});
		return { id: `step-${section.id}`, title: wildTitleHtml(section.title, formulas), bodyHtml: body + (groups.length ? `<div class="wild-groups">${groups.join('\n')}</div>` : '') };
	});

	const introHtml = data.intro?.trim() ? `<div class="wild-text wild-intro">${markdown(data.intro)}</div>` : '';
	const hasCode = entries.length > 0;
	const scriptJs = `
		var STEP_CODE = [
${entries.join(',\n')}
		];
${hasCode ? stepCodeJs(true) : ''}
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
		var WILD_FORMULAS = ${JSON.stringify(formulas).replace(/</g, '\\u003c')};
		var wildSvgs = {};
		function fillFormulas(root) {
			root.querySelectorAll('.wild-math[data-formula]').forEach(function(element) {
				var svg = wildSvgs[element.dataset.formula];
				if (svg && !element.dataset.typeset) { element.innerHTML = svg; element.dataset.typeset = 'yes'; }
			});
		}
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
		...(hasCode ? { inputsChangedJs: '\t\t\trefreshStepCode();\n' } : {}),
		extraJs: scriptJs,
		pageScriptJs: '',
	});
}
