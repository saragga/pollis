/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { compareCss } from '../../../compose/browser/compareShared.js';
import { stepCodeBoxHtml, stepCodeCss, stepCodeJs, stepSetupJs } from './scaffoldSteps.js';
import { commandButtonHtml, fileInputHtml, filePreviewHtml, runInputHtml, stepViewCss, stepViewHtml, stepViewJs, typedInputHtml } from './scaffoldViews.js';
import { connectionInputCss, connectionInputHtml, connectionInputJs, isConnectionInput } from './scaffoldConnections.js';
import { buildWebviewHtml, nextStepIcon, ONE_BLUE_BUTTON_JS, settingsBoxHtml, WebviewParts } from './webviewScaffold.js';
import { codeLinesJs, htmlEsc, jsEscape, stepChevronHtml, stepNumberHtml, writtenLinesJs } from './scaffoldShared.js';
import { buildWildHtml, startsClosed } from './scaffoldWild.js';
import { panelSkinCss } from './panelSkins.js';
import { mapButtonHtml, mapPaneHtml } from './mapInput.js';
import { sliderPlayHtml } from './liveResults.js';
import { stepsFlowchartCss, stepsFlowchartHtml, stepsFlowchartJs, substepNumbers } from './stepsFlowchart.js';
import { IModelInput, IModelInputOption, IModelMatrix, IModelRow, IModelStep, IModelStepTable, IModelStepView, IModelToggle, IPanelLayout, IScaffoldPanelData } from '../common/model.types.js';
import { codeFollowsJs, ICodePiece } from '../common/codeFollows.js';
import { foldParts } from '../common/foldOuts.js';
import { openingInputValues } from '../common/panelUserCode.js';
import { runPlaces } from '../common/runOrder.js';
import { matrixOf, matrixText, panelSteps, rangeText } from '../common/tomlPanelData.js';

/**
 * The parts of a scaffold panel that are not in its TOML data: at least the title and the
 * default model. Any other {@link WebviewParts} field given here replaces the generated one.
 */
export type ScaffoldPanelOptions = Partial<WebviewParts> & { readonly title: string; readonly defaultModel: string };

/** The five default Next Steps groups, in their standard order. */
const STANDARD_GROUPS = ['visualise', 'diagnose', 'predict', 'compare', 'interpret'];
/** The optional action group of queries, last among the groups: Query in SQL, with the database codicon. */
const SQL_GROUP = 'sql';


// Escape HTML special characters: in scaffoldShared.ts, which the builder of the Wild style shares, and kept here for the pages that import it from here
export { htmlEsc };

function actionsVar(groupId: string): string {
	return groupId.toUpperCase().replace(/-/g, '_') + '_ACTIONS';
}

function panelModels(data: IScaffoldPanelData): IModelToggle[] {
	if (data.models?.length) {
		return data.models;
	}
	return (data.codeBranches ?? []).filter(b => b.model !== '*').map(b => ({ id: b.model, label: b.model.charAt(0).toUpperCase() + b.model.slice(1) }));
}

function buildBulletsHtml(data: IScaffoldPanelData): string {
	if (!data.bullets?.length) { return ''; }
	// A Key Point without a detail is a sentence of its own: plain text, no dash.
	return '\n' + data.bullets.map(b => b.detail?.trim()
		? `\t\t\t\t\t<li><strong>${htmlEsc(b.text)}</strong> &#8212; ${b.detail}</li>`
		: `\t\t\t\t\t<li>${htmlEsc(b.text)}</li>`).join('\n') + '\n\t\t\t\t';
}

function buildDecisionRowsHtml(data: IScaffoldPanelData): string {
	if (!data.decisionRows?.length) { return ''; }
	return '\n' + data.decisionRows.map(r => `\t\t\t\t\t<tr><td>${htmlEsc(r.task)}</td><td>${htmlEsc(r.context)}</td><td>${htmlEsc(r.purpose)}</td></tr>`).join('\n') + '\n\t\t\t\t';
}

function buildTogglesHtml(models: IModelToggle[], defaultModel: string): string {
	return models.map(m => `\t\t\t\t<button class="toggle-btn${m.id === defaultModel ? ' active' : ''}" data-model="${m.id}">${htmlEsc(m.label)}</button>`).join('\n');
}

function buildCodeBranchesJs(data: IScaffoldPanelData): string {
	const branches = data.codeBranches ?? [];
	const specific = branches.filter(b => b.model !== '*');
	const fallback = branches.find(b => b.model === '*');
	const cases = specific.map((b, i) => `\t\t\t${i === 0 ? '' : 'else '}if (currentModel === '${b.model}') { c += ${codeLinesJs(b.code)}; }`);
	if (fallback) {
		cases.push(specific.length ? `\t\t\telse { c += ${codeLinesJs(fallback.code)}; }` : `\t\t\tc += ${codeLinesJs(fallback.code)};`);
	}
	return cases.join('\n');
}

function buildActionsJs(data: IScaffoldPanelData): string {
	return (data.actionGroups ?? []).map(g => {
		const actions = g.actions.map(a => {
			const models = a.models?.length ? `, models: [${a.models.map(m => `'${jsEscape(m)}'`).join(', ')}]` : '';
			const when = a.when ? `, when: '${jsEscape(a.when)}'` : '';
			// Code that depends on the tab is not offered in a tab the user added
			const perModel = /\{\{\??!?model\b/.test(a.code) ? ', perModel: true' : '';
			// The group sql holds queries of Pollis's databases, which the panel shows with DuckDB REPL in place of Julia REPL
			const language = g.id === SQL_GROUP ? `, language: 'sql'` : '';
			// The title of its code box, when not its label
			const codeTitle = a.codeTitle !== undefined ? `, codeTitle: '${jsEscape(a.codeTitle)}'` : '';
			// A card that runs a command of Pollis, as one opening another panel, has no code
			if (a.command) {
				return `\t\t\t{ id: '${jsEscape(a.id)}', label: '${jsEscape(a.label)}', desc: '${jsEscape(a.desc)}'${models}${when}, command: '${jsEscape(a.command)}'${a.commandInput ? `, commandInput: '${jsEscape(a.commandInput)}'` : ''}, code: function() { return ''; } }`;
			}
			return `\t\t\t{ id: '${jsEscape(a.id)}', label: '${jsEscape(a.label)}', desc: '${jsEscape(a.desc)}'${models}${when}${perModel}${language}${codeTitle}, code: function() { return ${codeLinesJs(a.code)}; } }`;
		}).join(',\n');
		return `\t\tvar ${actionsVar(g.id)} = [\n${actions}\n\t\t];`;
	}).join('\n');
}

/** Custom Next Steps buttons, unless a Classical panel's groups are exactly the five standard ones, which the scaffold draws. */
function buildNextSteps(panelId: string, data: IScaffoldPanelData): Pick<WebviewParts, 'nextStepsHtml' | 'nextStepsWiringJs'> {
	const groups = data.actionGroups ?? [];
	if (data.style !== 'timeArrow' && groups.map(g => g.id).join() === STANDARD_GROUPS.join()) {
		return {};
	}
	const btnId = (id: string) => `btn-${panelId}-${id}`;
	// A group none of whose actions the current tab and inputs offer is hidden, as a group made for one tab (e.g. Advanced Methods) would open empty on the others
	const groupButtons = groups.map(g => `['${btnId(g.id)}', ${actionsVar(g.id)}]`).join(', ');
	return {
		nextStepsHtml: groups.map(g => `\t\t\t\t\t<li><button class="list-btn panel-toggle" id="${btnId(g.id)}">${nextStepIcon(g.id)}${htmlEsc(g.label)}</button></li>`).join('\n'),
		nextStepsWiringJs: groups.map(g => `\t\tdocument.getElementById('${btnId(g.id)}').addEventListener('click', function() { showRightPanel(${actionsVar(g.id)}, '${jsEscape(g.label)}', '${btnId(g.id)}'); });`).join('\n')
			+ `\n\t\tfunction refreshStepGroups() { [${groupButtons}].forEach(function(g) { var none = !g[1].some(actionShown); document.getElementById(g[0]).parentElement.hidden = none; if (none && currentPanelId === g[0]) { hideRightPanel(); } }); }\n\t\trefreshStepGroups();`,
	};
}

function modelsAttr(models: string[] | undefined, when?: string): string {
	return (models?.length ? ` data-models="${htmlEsc(models.join(' '))}"` : '') + (when ? ` data-when="${htmlEsc(when)}"` : '');
}

/** A choice that is the example of some tabs (`defaultFor`): chosen as one of those tabs is chosen. */
function defaultForAttr(option: IModelInputOption): string {
	return option.defaultFor?.length ? ` data-default-for="${htmlEsc(option.defaultFor.join(' '))}"` : '';
}

/**
 * A `radio` input: its choices one below the other, each with a radio button before it and, when the choice names
 * an `input` of `inputs`, that input beside it, over a hidden select that holds the value, so that the input is read,
 * shown for its models and conditions, and falls back as any select does.
 */
function radioGroupHtml(input: IModelInput, inputs: readonly IModelInput[], previewBeside: boolean): string {
	const options = input.options ?? [];
	const chosen = options.find(o => o.value === input.default && !o.disabled) ?? options.find(o => !o.disabled);
	const select = `<select id="in-${input.id}" hidden>\n${options.map(o => `\t\t\t\t\t\t<option value="${htmlEsc(o.value)}"${modelsAttr(o.models, o.when)}${defaultForAttr(o)}${o.disabled ? ' data-disabled disabled' : ''}${o === chosen ? ' selected' : ''}>${htmlEsc(o.label.replace(/`/g, ''))}</option>`).join('\n')}\n\t\t\t\t\t</select>`;
	const radios = options.map(o => {
		const beside = o.input ? inputs.find(i => i.id === o.input && i.kind !== 'radio') : undefined;
		// A label that is its citation links to the work, with no citation after it
		const label = o.citeAsLabel && o.citation?.url
			? `<a class="cite-link" href="${htmlEsc(o.citation.url)}" title="${htmlEsc(o.citation.url)}">${htmlEsc(o.label)}</a>`
			: namesLabelHtml(o.label);
		const cited = o.citation && !(o.citeAsLabel && o.citation.url) ? ` ${citationHtml(o.citation)}` : '';
		return `\t\t\t\t\t<div class="radio-line"><label class="radio-option"><input type="radio" name="radio-${input.id}" value="${htmlEsc(o.value)}"${o === chosen ? ' checked' : ''}${o.disabled ? ' disabled' : ''}><span class="radio-label">${label}</span>${cited}</label>${beside ? buildInputHtml(beside, inputs, previewBeside, false) : ''}</div>`;
	}).join('\n');
	return `<div class="radio-group" role="radiogroup" aria-label="${htmlEsc(input.label)}">
					${select}
${radios}
				</div>`;
}

/**
 * A `checkbox` input: a tick box with its label beside it, over a hidden select of `no` and `yes` that holds the value,
 * so that the input is read, and its conditions hold, as those of any select.
 */
function checkboxInputHtml(input: IModelInput, tooltip: string): string {
	const ticked = input.default === 'yes';
	return `\t\t\t<div class="form-group scaffold-input checkbox-input"${modelsAttr(input.models, input.when)}>
				<select id="in-${input.id}" hidden><option value="no"${ticked ? '' : ' selected'}>no</option><option value="yes"${ticked ? ' selected' : ''}>yes</option></select>
				<label class="form-label form-label-with-tooltip checkbox-option"><input type="checkbox"${ticked ? ' checked' : ''}><span class="checkbox-label">${namesLabelHtml(input.label)}</span>${tooltip}
				</label>
			</div>`;
}

/**
 * A `slider` input, with its value beside it, or a `number` input, a field of numbers, each from `min` to `max` by
 * `increment`, its default in it. The slider's Play button is shown where the code of the page can be live.
 */
function numberInputHtml(input: IModelInput): string {
	const bounds = `${input.min !== undefined ? ` min="${input.min}"` : ''}${input.max !== undefined ? ` max="${input.max}"` : ''}${input.increment !== undefined ? ` step="${input.increment}"` : ' step="any"'}`;
	const value = htmlEsc(input.default ?? '');
	if (input.kind === 'number') {
		return `<input type="number" id="in-${input.id}" class="form-input number-input"${bounds} value="${value}" data-default="${value}">`;
	}
	const play = `${input.playInterval !== undefined ? ` data-play-interval="${input.playInterval}"` : ''}${input.playRepeat ? ' data-play-repeat' : ''}`;
	return `<div class="slider-input">${sliderPlayHtml()}<input type="range" id="in-${input.id}"${bounds}${play} value="${value}" data-default="${value}"><output class="slider-value" for="in-${input.id}">${value}</output></div>`;
}

/**
 * A `range` input: a slider with two ends, `default` between them at first, over a hidden field that holds the range of
 * Julia from one to the other, so that the input is read as any other. Its value is beside it, in a place as wide as the
 * longest, so that the slider keeps its length.
 */
function rangeInputHtml(input: IModelInput): string {
	const { min = 0, max = 100, increment = 1 } = input;
	const value = input.default ?? rangeText(min, max, increment);
	const ends = value.split(':');
	const end = (at: string, label: string) => `<input type="range" min="${min}" max="${max}" step="${increment}" value="${htmlEsc(at)}" aria-label="${htmlEsc(label)}">`;
	const digits = Math.max(...[min, max, min + increment].map(number => String(Number(number.toPrecision(12))).length));
	return `<div class="range-input" data-step="${increment}"><input type="hidden" id="in-${input.id}" value="${htmlEsc(value)}" data-default="${htmlEsc(value)}"><div class="range-track"><span class="range-chosen" title="${htmlEsc(localize('scaffoldParts.rangeChosen', "Drag to Move Both Ends"))}"></span>${end(ends[0], localize('scaffoldParts.rangeOneEnd', "{0}, One End", input.label))}${end(ends[ends.length - 1], localize('scaffoldParts.rangeOtherEnd', "{0}, the Other End", input.label))}</div><output class="slider-value" style="min-width: ${2 * digits + 3}ch"></output></div>`;
}

/**
 * A `matrix` input: a field for each of its numbers, between the brackets of a matrix, over a hidden field that holds the
 * matrix as Julia writes it. Without an `increment`, a drag or an arrow changes a whole number by 1 and a decimal by
 * 0.1, or by 0.01 when one of them has two decimals or more, or is a fraction.
 */
function matrixInputHtml(input: IModelInput): string {
	const matrix = matrixOf(input.default ?? '', input.increment) ?? matrixOf('[0 0; 0 0]', input.increment)!;
	const { rows, vector, decimal } = matrix;
	const increment = input.increment ?? (!decimal ? 1 : rows.some(row => row.some(number => /\.\d\d|[eE/]/.test(number))) ? 0.01 : 0.1);
	const value = htmlEsc(matrixText(matrix));
	const hint = htmlEsc(localize('scaffoldParts.matrixHint', "Drag to Change, Click to Type"));
	const place = (row: number, column: number) => vector
		? localize('scaffoldParts.vectorPlace', "{0}, Element {1}", input.label, row + 1)
		: localize('scaffoldParts.matrixPlace', "{0}, Row {1}, Column {2}", input.label, row + 1, column + 1);
	const cells = rows.map((row, rowIndex) => row.map((number, column) =>
		`<input type="text" class="matrix-cell" value="${htmlEsc(number)}" data-value="${htmlEsc(number)}" aria-label="${htmlEsc(place(rowIndex, column))}" title="${hint}" spellcheck="false" autocomplete="off">`).join('')).join('');
	return `<div class="matrix-input" role="group" aria-label="${htmlEsc(input.label)}" data-columns="${rows[0].length}" data-step="${increment}"${input.min !== undefined ? ` data-min="${input.min}"` : ''}${input.max !== undefined ? ` data-max="${input.max}"` : ''}${decimal ? ' data-decimal' : ''}${vector ? ' data-vector' : ''}><input type="hidden" id="in-${input.id}" value="${value}" data-default="${value}"><div class="matrix-cells" style="grid-template-columns: repeat(${rows[0].length}, auto)">${cells}</div></div>`;
}

/** The values `default` lists of a `multiple` or `tags` input, joined by commas: the longest choice at each place, as a choice may have a comma in it. */
function pickedValues(input: IModelInput): string[] {
	const values = (input.options ?? []).filter(option => !option.disabled && option.value).map(option => option.value).sort((a, b) => b.length - a.length);
	const picked: string[] = [];
	for (let text = (input.default ?? '').trim(); text;) {
		const value = values.find(value => text.startsWith(value) && /^\s*(?:,|$)/.test(text.slice(value.length)));
		if (value !== undefined && !picked.includes(value)) {
			picked.push(value);
		}
		text = text.slice(value?.length ?? 0).replace(/^[^,]*,?\s*/, '');
	}
	return picked;
}

/**
 * A `tags` input: the choices picked, each a tag that can be taken away, then a field that finds the others as one types,
 * in a list under it, over a hidden field that holds the values picked, joined by `, `, as that of a `multiple` input.
 */
function tagsInputHtml(input: IModelInput): string {
	const options = (input.options ?? []).filter(option => !option.disabled && option.value);
	const value = htmlEsc(pickedValues(input).join(', '));
	const search = localize('scaffoldParts.searchChoices', "Search {0} Choices", options.length.toLocaleString('en'));
	return `<div class="tags-input" data-choices="${htmlEsc(JSON.stringify(options.map(option => [option.value, option.label || option.value])))}"><input type="hidden" id="in-${input.id}" value="${value}"><input type="text" class="tags-search" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="tags-list" aria-label="${htmlEsc(`${input.label}: ${search}`)}" placeholder="${htmlEsc(search)}" spellcheck="false" autocomplete="off"></div>`;
}

/**
 * A `multiple` input: a tick box for each of its choices, over a hidden field that holds the values of those ticked,
 * joined by `, `, so that the input is read as any other; `default` lists those ticked first, the same way.
 */
function multipleInputHtml(input: IModelInput): string {
	const ticked = pickedValues(input);
	const options = (input.options ?? []).filter(option => !option.disabled);
	const value = options.filter(option => ticked.includes(option.value)).map(option => option.value).join(', ');
	return `<div class="multiple-input"><input type="hidden" id="in-${input.id}" value="${htmlEsc(value)}">${options.map(option =>
		`<label class="checkbox-option"><input type="checkbox" data-value="${htmlEsc(option.value)}"${ticked.includes(option.value) ? ' checked' : ''}><span class="checkbox-label">${namesLabelHtml(option.label)}</span></label>`).join('')}</div>`;
}

/** The ids of the inputs that `radio` inputs show beside one of their choices. */
function inputsBesideChoices(inputs: readonly IModelInput[]): Set<string> {
	return new Set(inputs.flatMap(input => input.kind === 'radio' ? (input.options ?? []).flatMap(o => o.input ? [o.input] : []) : []));
}

/** A choice's label or a paragraph of a step's introduction, each name of a file, format or package written in backticks shown in their yellow. */
export function namesLabelHtml(label: string): string {
	return htmlEsc(label).replace(/`(?<name>[^`]+)`/g, '<span class="label-name">$<name></span>');
}

/**
 * The text of a panel as HTML, its fold-out boxes, written as <details> and <summary>, opened by their titles, and the
 * rest drawn by `textHtml`. In a box, a paragraph for each part between blank lines, and its fenced code as written.
 */
function foldedTextHtml(text: string, textHtml: (text: string, index: number) => string): string {
	const insideHtml = (inside: string): string => foldedTextHtml(inside, written => written.split(/(^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$)/m).map((part, index) => index % 2
		? `<pre><code>${htmlEsc(part.trim().replace(/^```[^\n]*\n|\n?[ \t]*```$/g, ''))}</code></pre>`
		: part.split(/\n\s*\n/).map(paragraph => paragraph.trim()).filter(Boolean).map(paragraph => `<p class="hint">${namesLabelHtml(paragraph)}</p>`).join('\n')).join('\n'));
	return foldParts(text).map((part, index) => part.kind === 'text' ? textHtml(part.text, index)
		: `<details class="fold-out"${part.open ? ' open' : ''}><summary>${namesLabelHtml(part.title.replace(/<\/?code>/gi, '`'))}</summary>${insideHtml(part.text)}</details>`).join('\n');
}

/** An input with its label above it, or, `withLabel` false, beside a choice of a `radio` input, which names it. */
function buildInputHtml(input: IModelInput, inputs: readonly IModelInput[], previewBeside = false, withLabel = true): string {
	const tooltip = input.tooltip ? `\n\t\t\t\t\t<span class="tooltip-icon">?</span>\n\t\t\t\t\t<span class="tooltip-text">${htmlEsc(input.tooltip)}</span>` : '';
	if (input.kind === 'checkbox') {
		return checkboxInputHtml(input, tooltip);
	}
	// A text area beside a choice is one line with OK (typedInputHtml); under a label, its default written in it, with a line more
	const field = input.okRuns
		? runInputHtml(input)
		: input.kind === 'textarea' && !withLabel
		? typedInputHtml(input)
		: input.kind === 'textarea'
		? `<textarea id="in-${input.id}" class="form-input multiline${input.wrap ? ' wraps' : ''}" rows="${(input.default ?? '').split('\n').length + 1}" spellcheck="false"${input.placeholder ? ` placeholder="${htmlEsc(input.placeholder)}"` : ''} data-default="${htmlEsc(input.default ?? '')}"${input.remember ? ' data-remember' : ''}>${htmlEsc(input.default ?? '')}</textarea>`
		: input.kind === 'select'
		? `<select id="in-${input.id}" class="form-input">\n${(input.options ?? []).map(o => `\t\t\t\t\t<option value="${htmlEsc(o.value)}"${modelsAttr(o.models, o.when)}${defaultForAttr(o)}${o.disabled ? ' data-disabled disabled' : ''}${o.value === input.default && !o.disabled ? ' selected' : ''}>${htmlEsc(o.label)}</option>`).join('\n')}\n\t\t\t\t</select>`
		: input.kind === 'radio'
		? radioGroupHtml(input, inputs, previewBeside)
		: input.kind === 'slider' || input.kind === 'number'
		? numberInputHtml(input)
		: input.kind === 'range'
		? rangeInputHtml(input)
		: input.kind === 'tags'
		? tagsInputHtml(input)
		: input.kind === 'matrix'
		? matrixInputHtml(input)
		: input.kind === 'multiple'
		? multipleInputHtml(input)
		: input.kind === 'date' || input.kind === 'time' || input.kind === 'color'
		? `<input type="${input.kind}" id="in-${input.id}" class="form-input ${input.kind}-input" value="${htmlEsc(input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}">`
		: isConnectionInput(input)
		? connectionInputHtml(input)
		: `<input type="text" id="in-${input.id}" class="form-input" spellcheck="false" placeholder="${htmlEsc(input.placeholder ?? input.default ?? '')}" data-default="${htmlEsc(input.default ?? '')}"${input.remember ? ' data-remember' : ''}>`;
	// A symbol (or company) input with Alert Me... beside it, which opens Add Alert with its value
	const alertTitle = input.alertMe === 'filings'
		? 'Open Add Alert with this company: Pollis looks at its filings at the SEC while it is open, and tells you when a new one of the forms you choose is published'
		: input.alertMe === 'quote'
		? 'Open Add Alert with this symbol: Pollis looks up its quote while it is open, and warns when it crosses a level you set'
		: 'Open Add Alert with this series: Pollis looks it up every hour while it is open, and tells you when a new value is published';
	const alertValue = input.alertValue ? ` data-value="${htmlEsc(input.alertValue)}"` : '';
	// A local model input with Choose... beside it, which opens the picker of models
	const modelTitle = input.modelFile === 'embedding'
		? 'Choose an embedding model on this computer or from Hugging Face, or a GGUF file'
		: 'Choose a chat model on this computer or from Hugging Face, or a GGUF file';
	const fieldWithAction = input.fileTypes?.length && !input.kind
		? fileInputHtml(input, previewBeside)
		: input.alertMe && !input.kind
		? `<div class="input-with-action">${field}<button class="input-action-btn alert-me-btn" data-input="${input.id}" data-alert="${input.alertMe}"${alertValue} title="${alertTitle}">Alert Me...</button></div>`
		: input.modelFile && !input.kind
		? `<div class="input-with-action">${field}<button class="input-action-btn choose-model-btn" data-input="${input.id}" data-model-kind="${input.modelFile}" title="${modelTitle}">Choose...</button></div>`
		: input.folder && !input.kind && input.chooseFolder !== false
		? `<div class="input-with-action">${field}<button class="input-action-btn choose-folder-btn" data-input="${input.id}" title="Choose the folder">Choose...</button></div>`
		: hasMapPane(input) && withLabel
		? `<div class="input-with-action">${field}${mapButtonHtml(input)}</div>`
		: field;
	if (!withLabel) {
		return `<div class="form-group scaffold-input radio-option-input"${modelsAttr(input.models, input.when)}${input.tooltip ? ` title="${htmlEsc(input.tooltip)}"` : ''}>
					${fieldWithAction}
				</div>`;
	}
	return `\t\t\t<div class="form-group scaffold-input"${modelsAttr(input.models, input.when)}>
				<label class="form-label form-label-with-tooltip" for="in-${input.id}">${htmlEsc(input.label)}${tooltip}
				</label>
				${fieldWithAction}
			</div>`;
}

/** Whether the input has Map beside its field, and the map under its row: a field to type in, of text or a number. */
function hasMapPane(input: IModelInput): boolean {
	return input.map !== undefined && (!input.kind || input.kind === 'text' || input.kind === 'number');
}

function buildInputsHtml(inputs: readonly IModelInput[], previewBeside = false, after?: { readonly input: string; readonly html: string }): string {
	const rows: IModelInput[][] = [];
	// An input shown beside a choice of a radio input has no row of its own
	const beside = inputsBesideChoices(inputs);
	for (const input of inputs.filter(i => i.kind !== 'tabs' && !beside.has(i.id))) {
		if (!rows.length || input.newRow || input.separator) {
			rows.push([]);
		}
		rows[rows.length - 1].push(input);
	}
	// A row whose first input asks for a separator has a line above it
	// What is shown after the row of the input `after.input`, as the table of a step
	return rows.map(r => `\t\t<div class="form-row${r[0].separator ? ' separated' : ''}">\n${r.map(input => buildInputHtml(input, inputs, previewBeside)).join('\n')}\n\t\t</div>`
		+ r.filter(hasMapPane).map(input => `\n${mapPaneHtml(input)}`).join('')
		+ (after && r.some(input => input.id === after.input) ? `\n${after.html}` : '')).join('\n');
}

/** The table of a step: shown while its condition holds, the names in backticks in their yellow, each row's citation in its column. */
function stepTableHtml(table: IModelStepTable): string {
	const head = table.columns.map(column => `<th>${htmlEsc(column)}</th>`).join('');
	const body = table.rows.map(row => `<tr${row.tooltip ? ` title="${htmlEsc(row.tooltip)}"` : ''}${row.when ? ` data-step-when="${htmlEsc(row.when)}"` : ''}>${row.cells.map((cell, index) =>
		`<td>${namesLabelHtml(cell)}${row.citation && index === table.citeColumn - 1 ? ` ${citationHtml(row.citation)}` : ''}</td>`).join('')}</tr>`).join('\n');
	return `<table class="matrix step-table"${table.when ? ` data-step-when="${htmlEsc(table.when)}"` : ''}><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table>`;
}

/** The `tabs` inputs: a hidden select (read like any other) driven by a row of tabs above the code box. */
function buildSubtabsHtml(data: IScaffoldPanelData): string {
	return (data.inputs ?? []).filter(i => i.kind === 'tabs').map(input => {
		const options = (input.options ?? []).map(o => `\t\t\t\t<option value="${htmlEsc(o.value)}"${modelsAttr(o.models, o.when)}${defaultForAttr(o)}${o.value === input.default ? ' selected' : ''}>${htmlEsc(o.label)}</option>`).join('\n');
		const buttons = (input.options ?? []).map(o => `\t\t\t\t<button class="subtab-btn" data-value="${htmlEsc(o.value)}">${htmlEsc(o.label)}</button>`).join('\n');
		return `\t\t<div class="scaffold-input scaffold-subtabs"${modelsAttr(input.models, input.when)} aria-label="${htmlEsc(input.label)}">
			<select id="in-${input.id}" hidden>
${options}
			</select>
${buttons}
		</div>`;
	}).join('\n');
}

/** A flow of a step's section: its boxes from left to right, joined by arrows, each arrow with its word or two when there is one. */
function stepFlowHtml(boxes: readonly string[], arrows: readonly string[]): string {
	const arrow = (index: number) => `<span class="flow-chain-arrow">${arrows[index] ? `<span class="flow-chain-word">${htmlEsc(arrows[index])}</span>` : ''}<span class="flow-chain-line" aria-hidden="true"></span></span>`;
	return `<div class="flow-chain">${boxes.map((box, index) => `${index ? arrow(index - 1) : ''}<span class="flow-chain-box">${htmlEsc(box)}</span>`).join('')}</div>`;
}

/** The CSS of a Time Arrow panel drawn from its TOML, beside the CSS the Time Arrow pages share. */
const TIME_ARROW_CSS = `${compareCss}
		table.matrix { border-collapse: collapse; margin: 4px 0 18px 0; font-size: 12px; }
		table.matrix th, table.matrix td { text-align: left; vertical-align: top; padding: 4px 12px 4px 0; border-bottom: 1px solid var(--vscode-widget-border); }
		table.matrix th { font-weight: 600; color: var(--vscode-descriptionForeground); }
		/* A step's table among its inputs, as the models a step runs */
		table.step-table { margin: 2px 0 10px 0; }
		.step-pane h4 { font-size: 13px; font-weight: 600; margin: 14px 0 4px 0; }
		.step-pane ul { margin: 0; padding-left: 20px; }
		.step-pane li { margin: 3px 0; line-height: 1.45; }
		/* A section's flow: boxes joined by arrows, each arrow with its word or two above it */
		.flow-chain { display: flex; align-items: stretch; flex-wrap: wrap; row-gap: 10px; margin: 8px 0 10px 0; }
		.flow-chain-box { display: flex; align-items: center; max-width: 190px; padding: 8px 12px; font-size: 12px; line-height: 1.35; border: 1px solid var(--vscode-widget-border); border-radius: 6px; background: var(--vscode-textCodeBlock-background); }
		.flow-chain-arrow { display: flex; flex-direction: column; justify-content: center; align-items: center; min-width: 44px; padding: 0 4px; }
		.flow-chain-word { font-size: 11px; color: var(--vscode-descriptionForeground); margin-bottom: 2px; white-space: nowrap; }
		.flow-chain-line { position: relative; width: 100%; min-width: 36px; height: 1px; background: var(--vscode-descriptionForeground); }
		.flow-chain-line::after { content: ''; position: absolute; right: -1px; top: -4px; border: 4.5px solid transparent; border-left: 7px solid var(--vscode-descriptionForeground); border-right: 0; }
		/* A sub-step inside its step's pane: a smaller title, its number (2.1) on the yellow of the steps */
		.substep-pane { margin: 14px 0 0 0; }
		.substep-pane > .step-head .section-toggle { font-size: 14px; }
		.substep-pane .step-number { width: auto; min-width: 30px; padding: 0 6px; border-radius: 11px; }
		p.dataset { margin: 4px 0; }
		p.dataset .label { font-weight: 600; }
		button.link { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; text-align: left; }
		button.link:hover { text-decoration: underline; }
`;

/**
 * The script of a Time Arrow panel drawn from its TOML: one blue button in each row of buttons (OK and Choose... of a
 * file input), and a step's dataset link, which the scaffold's handler answers.
 */
const TIME_ARROW_JS = `
	${ONE_BLUE_BUTTON_JS}
	document.addEventListener('click', event => {
		const link = event.target.closest('button[data-dataset]');
		if (link) {
			vscode.postMessage({ command: 'openDataset', id: link.dataset.dataset });
		}
	});
`;

/** The table between the introduction and the steps, or nothing for a table without columns. */
function buildMatrixHtml(matrix: IModelMatrix | undefined): string {
	if (!matrix?.columns.length) {
		return '';
	}
	const head = matrix.columns.map(column => `<th>${htmlEsc(column)}</th>`).join('');
	const body = matrix.rows.map(cells => `<tr>${cells.map(cell => `<td>${htmlEsc(cell)}</td>`).join('')}</tr>`).join('\n');
	return `<table class="matrix"><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table>`;
}

/** A work cited, in brackets: its authors and year, a link to its DOI or address when it has one. */
function citationHtml(citation: { readonly text: string; readonly url?: string }): string {
	const text = htmlEsc(citation.text);
	return `<span class="citation">(${citation.url ? `<a class="cite-link" href="${htmlEsc(citation.url)}" title="${htmlEsc(citation.url)}">${text}</a>` : text})</span>`;
}

/**
 * The introduction of a step, from its TOML: a paragraph for each part between blank lines, the names in backticks in
 * their yellow, its fold-out boxes, and the work it cites (`cite`) at the end of its last sentence. A Time Arrow page made in TypeScript
 * puts it before the controls of its step.
 */
export function stepIntroHtml(step: IModelStep): string {
	const lastText = foldParts(step.intro).map(part => part.kind).lastIndexOf('text');
	return foldedTextHtml(step.intro, (text, part) => {
		const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
		return paragraphs.map((paragraph, index) => {
			let html = namesLabelHtml(paragraph);
			if (step.citation && part === lastText && index === paragraphs.length - 1) {
				const cited = citationHtml(step.citation);
				html = html.endsWith('.') ? `${html.slice(0, -1)} ${cited}.` : `${html} ${cited}`;
			}
			return `<p class="hint">${html}</p>`;
		}).join('\n');
	});
}

/**
 * The body of step `number` (3, or 2.1 of a sub-step): its text, its dataset, its sections, its inputs, its code (in the
 * box `key`), views and actions, then its sub-steps. With a `layout` that puts the code first, its text is under its code.
 */
function buildStepBodyHtml(step: IModelStep, number: number | string, key = stepKey(step), inputIds: ReadonlySet<string> = new Set(), layout?: IPanelLayout): string {
	const parts: string[] = [];
	const textBelow = layout?.code === 'first' && !!step.code.trim();
	if (step.intro && !textBelow) {
		parts.push(stepIntroHtml(step));
	}
	if (step.buttons?.length) {
		parts.push(`<div class="step-buttons"><span class="bar">${step.buttons.map((button, index) => commandButtonHtml(button, index === 0)).join('')}</span></div>`);
	}
	if (step.dataset || step.datasetText) {
		const name = htmlEsc(step.datasetText || step.dataset);
		const link = step.dataset
			? `<button class="link" data-dataset="${htmlEsc(step.dataset)}" title="${htmlEsc(localize('scaffold.timeArrow.openDataset', "Open in Manage Challenge Datasets"))}">${name}</button>`
			: name;
		parts.push(`<p class="dataset"><span class="label">${htmlEsc(localize('scaffold.timeArrow.dataset', "Dataset:"))}</span> ${link}</p>`);
	}
	for (const section of step.sections) {
		const html: string[] = [`<h4>${htmlEsc(section.heading)}</h4>`];
		if (section.flow?.length) {
			html.push(stepFlowHtml(section.flow, section.arrows ?? []));
		}
		if (section.text) {
			html.push(`<p>${htmlEsc(section.text)}</p>`);
		}
		if (section.items.length) {
			html.push(`<ul>${section.items.map(item => `<li>${htmlEsc(item)}</li>`).join('')}</ul>`);
		}
		parts.push(section.when ? `<div class="step-section" data-step-when="${htmlEsc(section.when)}">${html.join('')}</div>` : html.join(''));
	}
	// An image file input's preview, and the views shown beside the inputs, take the right half of the card, the inputs the left
	const previewInput = step.inputs.find(input => input.preview && input.fileTypes?.length && !input.kind);
	const views = (step.views ?? []).map((view, index) => ({ view, html: stepViewHtml(view, `${key}-view-${index + 1}`) }));
	const beside = [...previewInput ? [filePreviewHtml(previewInput)] : [], ...views.filter(({ view }) => view.beside).map(({ html }) => html)];
	// The step's table, after the row of its input, else before the inputs
	const table = step.table ? stepTableHtml(step.table) : '';
	const tableAfter = step.table?.after;
	const after = tableAfter && step.inputs.some(input => input.id === tableAfter) ? { input: tableAfter, html: table } : undefined;
	if (table && !after) {
		parts.push(table);
	}
	if (beside.length) {
		parts.push(settingsBoxHtml(`\n<div class="scaffold-inputs-fields">\n${buildInputsHtml(step.inputs, !!previewInput, after)}\n</div>\n<div class="scaffold-inputs-beside">\n${beside.join('\n')}\n</div>\n`, { bodyClass: 'scaffold-inputs with-preview' }));
	} else if (step.inputs.length) {
		parts.push(settingsBoxHtml(`\n${buildInputsHtml(step.inputs, false, after)}\n`, { bodyClass: 'scaffold-inputs' }));
	}
	// What the inputs give at once, between the inputs and the code: a network's layers from the VGSL written, the
	// characters of a transcription counted
	const aboveCode = (view: IModelStepView) => view.kind === 'architecture' || view.kind === 'alphabet';
	views.filter(({ view }) => !view.beside && aboveCode(view)).forEach(({ html }) => parts.push(html));
	if (step.code.trim()) {
		parts.push(stepCodeBoxHtml(htmlEsc(key), htmlEsc(step.codeTitle ?? localize('scaffold.timeArrow.code', "Step {0}", number)), '', step.language));
	}
	if (step.intro && textBelow) {
		parts.push(stepIntroHtml(step));
	}
	// The files the step's code writes, drawn under it
	views.filter(({ view }) => !view.beside && !aboveCode(view)).forEach(({ html }) => parts.push(html));
	for (const action of step.actions) {
		parts.push(stepCodeBoxHtml(htmlEsc(action.id), htmlEsc(action.codeTitle ?? action.label), htmlEsc(action.desc)));
	}
	if (step.substeps?.length) {
		parts.push(routeInputsHtml(step.substeps, inputIds), substepsHtml(step.substeps, number, key, layout));
	}
	return parts.join('\n');
}

/**
 * The hidden inputs of the routes of sub-steps (`sets = "id=value"`), one select an input with a choice a value, the
 * first chosen: running a sub-step's code chooses its route. A route that an input of the panel holds (`inputIds`), a
 * radio input of a later step, say, which chooses it, has none.
 */
function routeInputsHtml(substeps: readonly IModelStep[], inputIds: ReadonlySet<string>): string {
	const routes = new Map<string, string[]>();
	for (const [id, value] of substeps.flatMap(substep => substep.sets ? [substep.sets.split('=')] : []).filter(([id]) => !inputIds.has(id))) {
		const values = routes.get(id) ?? [];
		if (!values.includes(value)) {
			values.push(value);
		}
		routes.set(id, values);
	}
	return [...routes].map(([id, values]) => `<select id="in-${htmlEsc(id)}" class="route-input" hidden>${values.map(value => `<option value="${htmlEsc(value)}">${htmlEsc(value)}</option>`).join('')}</select>`).join('\n');
}

/** The badges of a step beside its title, each shown while its condition holds. */
function stepBadgesHtml(step: IModelStep): string {
	return (step.badges ?? []).map(badge => `<span class="step-badge" data-step-when="${htmlEsc(badge.when)}">${htmlEsc(badge.label)}</span>`).join('');
}

/** The tooltip of the number of a step or sub-step that may be skipped: why, as the step says (`optionalNote`), or that its work may be done already. */
function optionalStepTitle(step: IModelStep): string {
	return htmlEsc(step.optionalNote ?? localize('scaffoldParts.optionalStep', "Optional: needed only when its work is not already done."));
}

/** The key of the code of a sub-step, inside that of its step. */
function substepKey(key: string, substep: IModelStep): string {
	return `${key}-${substep.id}`;
}

/** The sub-steps of step `number`, numbered 2.1, 2.2... inside its pane, which open and close as the steps do. */
function substepsHtml(substeps: readonly IModelStep[], number: number | string, key: string, layout?: IPanelLayout): string {
	const numbers = substepNumbers(substeps);
	return substeps.map((substep, index) => {
		const label = `${number}.${numbers[index]}`;
		const id = substepKey(key, substep);
		return `<div class="section step-pane substep-pane${layout?.groups === 'closed' ? ' collapsed' : ''}" id="${htmlEsc(id)}"${substep.when ? ` data-step-when="${htmlEsc(substep.when)}"` : ''}>
			<div class="step-head">
				<button class="section-toggle">${stepChevronHtml}${stepNumberHtml(label, substep.optional ? optionalStepTitle(substep) : undefined)}<span class="step-title">${htmlEsc(substep.title)}</span></button>
			</div>
			<div class="section-body">${buildStepBodyHtml(substep, label, id, undefined, layout)}</div>
		</div>`;
	}).join('\n');
}

/** The key of the code of a step, beside those of the actions, which are their ids. */
function stepKey(step: IModelStep): string {
	return `step-${step.id}`;
}

/**
 * The entries of `STEP_CODE` of the steps, as `stepCodeJs` reads them: those of a Time Arrow panel, or those of a row of
 * a Minimal panel, whose `group` is the row's id and whose code boxes have `keyOf` their keys. The code of each is added
 * to `pieces`.
 */
function stepCodeEntries(steps: readonly IModelStep[], group = '', keyOf: (step: IModelStep) => string = stepKey, pieces: ICodePiece[] = []): string[] {
	// Each step followed by its sub-steps, in the order of the page: `order` places them, `label` names them (3, 2.1)
	// `shown`: the conditions under which the step is on the page, its step's and its own
	const conditions = (...whens: (string | undefined)[]) => whens.filter(Boolean).join('&');
	const flat = steps.flatMap((step, index) => [
		{ step, label: String(index + 1), key: keyOf(step), shown: conditions(step.when), optional: !!step.optional },
		...(step.substeps ?? []).map((substep, subIndex) => ({ step: substep, label: `${index + 1}.${substepNumbers(step.substeps ?? [])[subIndex]}`, key: substepKey(keyOf(step), substep), shown: conditions(step.when, substep.when), optional: !!(step.optional || substep.optional) })),
	]);
	// The places in which their code runs, those of the page unless the steps say otherwise (runOrder)
	const places = runPlaces(flat.map(({ step }) => step.runOrder));
	return flat.flatMap(({ step, label, key, shown, optional }, index) => {
		const order = index + 1;
		// The places of the steps it needs, when it names them; its actions need it too
		const needed = step.needs?.map(id => flat.findIndex(other => other.step.id === id) + 1).filter(number => number > 0 && places[number - 1] < places[index]);
		const needs = (own: boolean) => needed ? `[${(own ? needed : [...needed, order]).join(', ')}]` : 'null';
		// The places of the later steps that run it first, though it runs alone
		const firstFor = `[${(step.runFirstFor ?? []).map(id => flat.findIndex(other => other.step.id === id) + 1).filter(number => number > order).join(', ')}]`;
		// What the flowchart's Run takes it with: `optional` (its own or its step's), left out when its step is not chosen
		// unless `always`; `runWhen`, conditions one of which must hold for it to run first; `with`, the name of the switch
		// it needs
		const runAll = `optional: ${optional}, always: ${step.runAllAlways === true}, runWhen: ${JSON.stringify(step.runWhen ?? []).replace(/</g, '\\u003c')}, with: '${jsEscape(step.runAllWith ?? '')}'`;
		const entry = (entryKey: string, own: boolean, name: string, code: string, when = '', language?: string, live?: boolean) => {
			pieces.push({ key: entryKey, code, language, order: places[index], own });
			return `\t\t\t{ key: '${jsEscape(entryKey)}', step: ${order}, order: ${places[index]}, label: '${jsEscape(label)}', own: ${own}, group: '${jsEscape(group)}', needs: ${needs(own)}, name: '${jsEscape(name)}', when: '${jsEscape(when)}', sets: '${jsEscape(step.sets ?? '')}', alone: ${step.runFirst === false}, firstFor: ${firstFor}, ${runAll},${live ? ' live: true,' : ''}${language ? ` language: '${jsEscape(language)}',` : ''} code: function() { return ${language ? writtenLinesJs(code) : codeLinesJs(code)}; } }`;
		};
		return [
			...(step.code.trim() ? [entry(key, true, `Step ${label}`, step.code, shown, step.language, step.live)] : []),
			...step.actions.map(action => entry(action.id, false, action.label, action.code, conditions(shown, action.when), undefined, action.live)),
		];
	});
}

/** `STEP_CODE`, the code boxes of the steps as `stepCodeJs` reads them. */
function buildStepCodeJs(steps: readonly IModelStep[]): string {
	const pieces: ICodePiece[] = [];
	return `\t\tvar STEP_CODE = [\n${stepCodeEntries(steps, '', stepKey, pieces).join(',\n')}\n\t\t];\n${codeFollowsJs(pieces)}`;
}

/** The codicon notebook, as VS Code shows notebooks. */
const NOTEBOOK_SVG = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.75 3C4.33579 3 4 3.33579 4 3.75V5.25C4 5.66421 4.33579 6 4.75 6H10.25C10.6642 6 11 5.66421 11 5.25V3.75C11 3.33579 10.6642 3 10.25 3H4.75ZM5 5V4H10V5H5ZM2 2.75C2 1.7835 2.7835 1 3.75 1H11.25C12.2165 1 13 1.7835 13 2.75V13.25C13 14.2165 12.2165 15 11.25 15H3.75C2.7835 15 2 14.2165 2 13.25V2.75ZM3.75 2C3.33579 2 3 2.33579 3 2.75V13.25C3 13.6642 3.33579 14 3.75 14H11.25C11.6642 14 12 13.6642 12 13.25V2.75C12 2.33579 11.6642 2 11.25 2H3.75ZM14.625 4H14V6H14.625C14.8321 6 15 5.83211 15 5.625V4.375C15 4.16789 14.8321 4 14.625 4ZM14 7H14.625C14.8321 7 15 7.16789 15 7.375V8.625C15 8.83211 14.8321 9 14.625 9H14V7ZM14.625 10H14V12H14.625C14.8321 12 15 11.8321 15 11.625V10.375C15 10.1679 14.8321 10 14.625 10Z"/></svg>';

/**
 * Open as Notebook, on the Julia Environment line of a Time Arrow panel whose steps have code (a Jupyter notebook of the
 * steps shown), of a Classical panel (of the tab chosen and its Next Steps) or of a Minimal panel whose rows have code
 * (of the rows the search leaves); on a Catalogue page, a notebook of SQL of its table.
 */
export function openAsNotebookHtml(style: 'timeArrow' | 'classical' | 'minimal' | 'catalogue' = 'timeArrow'): string {
	const label = localize('scaffold.timeArrow.openAsNotebook', "Open as Notebook");
	const tip = style === 'classical'
		? localize('scaffold.classical.openAsNotebookTip', "A Jupyter notebook of the tab chosen: its Example Code with the inputs chosen, then the Next Steps it offers, each with its code")
		: style === 'minimal'
			? localize('scaffold.minimal.openAsNotebookTip', "A Jupyter notebook of the rows the search leaves: the text and values of each row, then its code or its steps, as their boxes show them")
			: style === 'catalogue'
				? localize('scaffold.catalogue.openAsNotebookTip', "A notebook of SQL for DuckDB SQL (Pollis): the whole table as a table of DuckDB, then a SELECT of the rows shown, with the search, filters and sort chosen")
				: localize('scaffold.timeArrow.openAsNotebookTip', "A Jupyter notebook of the steps shown: the text of each step, then its code as its box shows it, with the inputs chosen");
	return `<button class="link panel-line-link" id="open-as-notebook" title="${htmlEsc(tip)}">${NOTEBOOK_SVG}<span>${htmlEsc(label)}</span></button>`;
}

/** A screen on its stand, for slides. */
const SLIDES_SVG = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 2H15V3H14V10H2V3H1V2ZM3 3V9H13V3H3ZM7.5 10H8.5V12.25L10.85 14.01L10.25 14.81L8 13.13L5.75 14.81L5.15 14.01L7.5 12.25V10Z"/></svg>';

/**
 * Open as Slides, beside Open as Notebook on a Time Arrow panel: beamer slides of the steps shown, in a style of
 * PollisTeX, written to the reports folder of the Pollis Cabinet.
 */
function openAsSlidesHtml(): string {
	const label = localize('scaffold.timeArrow.openAsSlides', "Open as Slides");
	const tip = localize('scaffold.timeArrow.openAsSlidesTip', "Beamer slides of the steps shown, in a style of PollisTeX: a slide for each step, its code as its box shows it, then the Next Steps, Learn More and the references");
	return `<button class="link panel-line-link" id="open-as-slides" title="${htmlEsc(tip)}">${SLIDES_SVG}<span>${htmlEsc(label)}</span></button>`;
}

/**
 * `slidesActions()`, in the script of a Time Arrow panel with Next Steps: the Next Steps the inputs offer, each by its
 * group's id and its own, a card that opens another panel among them.
 */
function slidesActionsJs(data: IScaffoldPanelData): string {
	const groups = (data.actionGroups ?? []).map(group => `['${jsEscape(group.id)}', ${actionsVar(group.id)}]`).join(', ');
	return `
		function slidesActions() {
			var actions = [];
			[${groups}].forEach(function(group) {
				group[1].filter(actionShown).forEach(function(a) { actions.push({ group: group[0], id: a.id }); });
			});
			return actions;
		}
`;
}

/**
 * Build the HTML of a Time Arrow panel from its TOML data: introduction, table, numbered steps, and Next Steps when
 * it has action groups. The script of the steps is there only when they have inputs or code, or there are Next Steps.
 */
function buildTimeArrowHtml(panelId: string, data: IScaffoldPanelData, title: string): string {
	const steps = data.steps ?? [];
	// A route chosen by an input of the panel, a radio input say, has no hidden input of its own
	const inputIds = new Set(panelSteps(data).flatMap(step => step.inputs.map(input => input.id)));
	const hasNextSteps = !!data.actionGroups?.length;
	// Sub-steps count: a panel whose steps hold all their code in sub-steps still has code boxes
	const hasCode = hasNextSteps || panelSteps(data).some(step => step.inputs.length || step.code.trim() || step.actions.length);
	// Open as Notebook only when a step or sub-step has code of its own to put in it
	const hasStepCode = panelSteps(data).some(step => step.code.trim());
	const hidden = new Set(data.layout?.hidden);
	return buildWebviewHtml({
		title: htmlEsc(title),
		omitPoweredBy: !data.packages.length,
		poweredByWhenMissing: hidden.has('poweredBy'),
		omitJuliaEnvironment: hidden.has('juliaEnvironment'),
		omitLearnMore: hidden.has('learnMore'),
		...(hasNextSteps ? { actionsJs: buildActionsJs(data), ...buildNextSteps(panelId, data) } : { omitNextSteps: true }),
		introHtml: hidden.has('introduction') ? '' : foldedTextHtml(data.intro ?? '', namesLabelHtml),
		beforeStepsHtml: buildMatrixHtml(data.matrix) + (data.flowchart ? stepsFlowchartHtml(steps, { step: stepKey, substep: (step, substep) => substepKey(stepKey(step), substep) }, hasCode, !!data.timings) : ''),
		...(hasStepCode ? { panelLinkHtml: openAsNotebookHtml() + openAsSlidesHtml() } : {}),
		steps: steps.map((step, index) => ({ id: `step-${index + 1}`, title: htmlEsc(step.title), bodyHtml: buildStepBodyHtml(step, index + 1, stepKey(step), inputIds, data.layout), closed: startsClosed(data.layout, index), ...(step.part ? { partHtml: htmlEsc(step.part) } : {}), ...(step.optional ? { optionalTitle: optionalStepTitle(step) } : {}), ...(step.when ? { when: htmlEsc(step.when) } : {}), ...(step.badges?.length ? { headHtml: stepBadgesHtml(step) } : {}) })),
		openingInputs: openingInputValues(data),
		extraCss: (hasCode ? TIME_ARROW_CSS + stepCodeCss + stepViewCss + connectionInputCss : TIME_ARROW_CSS) + (data.flowchart ? stepsFlowchartCss : ''),
		skinCss: panelSkinCss(data.layout),
		...(hasCode ? {
			stepSetupJs,
			inputsChangedJs: '\t\t\trefreshStepCode();\n\t\t\trefreshStepViews();\n',
			extraJs: `${buildStepCodeJs(steps)}\n${stepCodeJs(false, true)}\n${stepViewJs()}\n${connectionInputJs()}${hasNextSteps ? slidesActionsJs(data) : ''}`,
		} : {}),
		pageScriptJs: TIME_ARROW_JS + (data.flowchart ? stepsFlowchartJs : ''),
	});
}

const MINIMAL_CSS = `${compareCss}
		.minimal-search { width: 100%; max-width: 420px; margin: 4px 0 8px 0; padding: 4px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
		.minimal-search:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		table.minimal-table { border-collapse: collapse; width: 100%; margin: 4px 0 18px 0; font-size: 13px; }
		table.minimal-table th, table.minimal-table td { text-align: left; vertical-align: top; padding: 6px 12px 6px 0; border-bottom: 1px solid var(--vscode-widget-border); }
		table.minimal-table th { font-size: 12px; font-weight: 600; color: var(--vscode-descriptionForeground); }
		.row-title { font: inherit; font-weight: 600; color: var(--vscode-foreground); background: none; border: none; padding: 0; text-align: left; }
		button.row-title { color: var(--vscode-textLink-foreground); cursor: pointer; }
		button.row-title:hover { text-decoration: underline; }
		.row-sub { color: var(--vscode-descriptionForeground); margin: 2px 0 0 0; }
		.row-desc { color: var(--vscode-descriptionForeground); margin: 4px 0 0 0; line-height: 1.4; max-width: 720px; }
		tr.row-details > td { padding: 0 0 12px 0; }
		.row-step { margin: 10px 0 0 0; }
		.row-step-head { display: flex; align-items: center; gap: 8px; margin: 0 0 4px 0; padding: 0; font: inherit; font-weight: 600; color: var(--vscode-foreground); background: none; border: none; cursor: pointer; text-align: left; }
		.row-step-head:hover .row-step-title { text-decoration: underline; }
		.row-step-head .illus-chevron { color: var(--vscode-descriptionForeground); }
		.row-step-head[aria-expanded="false"] .illus-chevron { transform: rotate(-90deg); }
		.row-step-number { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; border-radius: 10px; font-size: 11px; color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); }
		.row-step .settings-box { margin: 4px 0 6px 0; }
		.see-also { margin: 8px 0 20px 0; }
		.see-also-title { font-size: 15px; font-weight: 500; margin: 0 0 8px 0; }
`;

/** The script of a Minimal panel: the search, a row's code opened under it, and the cards of See Also. */
const MINIMAL_JS = `
	document.addEventListener('click', event => {
		const sister = event.target.closest('button[data-see-also]');
		if (sister) {
			vscode.postMessage({ command: 'openSeeAlso', target: sister.dataset.seeAlso });
			return;
		}
		const stepHead = event.target.closest('button[data-row-step]');
		if (stepHead) {
			showRowStep(stepHead.closest('.row-step'), stepHead.getAttribute('aria-expanded') !== 'true');
			return;
		}
		const title = event.target.closest('button[data-row]');
		const details = title && document.querySelector('tr.row-details[data-details="' + CSS.escape(title.dataset.row) + '"]');
		if (!details) {
			return;
		}
		// A row with steps, always shown under it, runs its first step and shows it; a row's code opens and closes
		const first = details.querySelector('.row-step');
		if (first) {
			showRowStep(first, true);
			const run = first.querySelector('.step-code [data-step-act="juliaRepl"]');
			if (run) { run.click(); }
			return;
		}
		details.hidden = !details.hidden;
		title.setAttribute('aria-expanded', String(!details.hidden));
	});
	// A step of a row, folded under its title or shown
	function showRowStep(step, shown) {
		const head = step.querySelector('button[data-row-step]');
		step.querySelector('.row-step-body').hidden = !shown;
		head.setAttribute('aria-expanded', String(shown));
	}
	// A table's link to a step (Pollis.step_links) shows the step, its row open, while the step's code runs
	window.addEventListener('message', event => {
		const msg = event.data;
		const field = msg && msg.command === 'runStepWith' ? document.getElementById('in-' + msg.input) : null;
		const step = field && field.closest('.row-step');
		const details = step && step.closest('tr.row-details');
		if (!details) {
			return;
		}
		details.hidden = false;
		showRowStep(step, true);
	});
	const minimalSearch = document.querySelector('.minimal-search');
	if (minimalSearch) {
		minimalSearch.addEventListener('input', () => {
			const query = minimalSearch.value.trim().toLowerCase();
			let shown = 0;
			document.querySelectorAll('tr.minimal-row').forEach(row => {
				const match = !query || row.dataset.search.includes(query);
				row.hidden = !match;
				shown += match ? 1 : 0;
				const details = row.nextElementSibling;
				if (details && details.classList.contains('row-details') && details.querySelector('.row-step')) {
					details.hidden = !match;
				} else if (!match && details && details.classList.contains('row-details')) {
					details.hidden = true;
					const title = row.querySelector('button[data-row]');
					if (title) { title.setAttribute('aria-expanded', 'false'); }
				}
			});
			document.querySelector('.minimal-none').hidden = shown > 0;
		});
	}
`;

/** The key of a row's code box, apart from those of steps and actions. */
function rowKey(row: IModelRow): string {
	return `row-${row.id}`;
}

/** The key of the code box of a step of a row. */
function rowStepKey(row: IModelRow, step: IModelStep): string {
	return `row-${row.id}-step-${step.id}`;
}

/** The steps of a row, numbered, each with its body as a step of a Time Arrow panel, folded under its title at first. */
function buildRowStepsHtml(row: IModelRow): string {
	return row.steps.map((step, index) => `<div class="row-step">
				<button class="row-step-head" data-row-step aria-expanded="false"><span class="illus-chevron" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M7.976 10.072l-4.054-4.014-.92.92 4.49 4.45.978.01 4.525-4.46-.918-.92-4.101 4.014z"/></svg></span><span class="row-step-number">${index + 1}</span><span class="row-step-title">${htmlEsc(step.title)}</span></button>
				<div class="row-step-body" hidden>${buildStepBodyHtml(step, index + 1, rowStepKey(row, step))}</div>
			</div>`).join('\n');
}

/**
 * The table of a Minimal panel: a search box, then a row per `[[rows]]`, its title (which opens its code under it, in
 * a code box as that of a step, or runs the first of its steps, which are always shown under it), the line under it and
 * its description, and its values in the columns.
 */
function buildRowsHtml(data: IScaffoldPanelData): string {
	const rows = data.rows ?? [];
	if (!rows.length) {
		return '';
	}
	const columns = data.columns ?? [];
	const search = htmlEsc(localize('scaffold.minimal.search', "Search"));
	const head = `<tr><th>${htmlEsc(data.rowTitle || localize('scaffold.minimal.name', "Name"))}</th>${columns.map(column => `<th>${htmlEsc(column.label)}</th>`).join('')}</tr>`;
	const body = rows.map(row => {
		const searched = [row.title, row.subtitle, row.description, ...row.cells].join(' ').toLowerCase();
		const opens = row.code || row.steps.length;
		const title = opens
			? `<button class="row-title" data-row="${htmlEsc(row.id)}"${row.steps.length ? '' : ' aria-expanded="false"'}>${htmlEsc(row.title)}</button>`
			: `<span class="row-title">${htmlEsc(row.title)}</span>`;
		const name = `<td>${title}${row.subtitle ? `<div class="row-sub">${htmlEsc(row.subtitle)}</div>` : ''}${row.description ? `<p class="row-desc">${htmlEsc(row.description)}</p>` : ''}</td>`;
		const cells = row.cells.map(cell => `<td>${htmlEsc(cell)}</td>`).join('');
		const inside = row.steps.length ? buildRowStepsHtml(row) : stepCodeBoxHtml(htmlEsc(rowKey(row)), htmlEsc(row.codeTitle ?? localize('scaffold.minimal.code', "Code")), '');
		const details = opens
			? `\n\t\t\t<tr class="row-details" data-details="${htmlEsc(row.id)}"${row.steps.length ? '' : ' hidden'}><td colspan="${columns.length + 1}">${inside}</td></tr>`
			: '';
		return `\t\t\t<tr class="minimal-row" data-search="${htmlEsc(searched)}">${name}${cells}</tr>${details}`;
	});
	return `<input class="minimal-search" type="search" placeholder="${search}" aria-label="${search}">
		<table class="minimal-table">
			<thead>${head}</thead>
			<tbody>
${body.join('\n')}
			</tbody>
		</table>
		<p class="hint minimal-none" hidden>${htmlEsc(localize('scaffold.minimal.noMatch', "Nothing matches the search."))}</p>`;
}

/** See Also of a Minimal panel: a card per sister panel, each with its introduction, which opens it. */
function buildSeeAlsoHtml(data: IScaffoldPanelData): string {
	if (!data.seeAlso?.length) {
		return '';
	}
	const cards = data.seeAlso.map(sister => `<button class="nb-card" data-see-also="${htmlEsc(sister.command)}"><span class="nb-label">${htmlEsc(sister.title)}</span>${sister.description ? `<span class="nb-desc">${htmlEsc(sister.description)}</span>` : ''}</button>`);
	return `
		<div class="see-also">
			<div class="see-also-title">${htmlEsc(localize('scaffold.minimal.seeAlso', "See Also"))}</div>
			<div class="right-action-grid">${cards.join('')}</div>
		</div>`;
}

/**
 * Build the HTML of a Minimal panel from its TOML data: introduction and table, then Next Steps when it has action
 * groups and Learn More when it has wikis, notebooks, references or questions. A row's code box sends its code alone.
 */
function buildMinimalHtml(panelId: string, data: IScaffoldPanelData, title: string): string {
	const rows = (data.rows ?? []).filter(row => row.code || row.steps.length);
	const hasNextSteps = !!data.actionGroups?.length;
	const hasLearnMore = !!(data.wikis.length || data.notebooks.length || data.references.length || data.faq?.length);
	const hasCode = hasNextSteps || rows.length > 0;
	// A row's code, or its steps, which run the row's steps before them first
	const entries = rows.flatMap(row => row.steps.length
		? stepCodeEntries(row.steps, row.id, step => rowStepKey(row, step))
		: [`\t\t\t{ key: '${jsEscape(rowKey(row))}', step: 0, order: 0, own: false, group: '${jsEscape(row.id)}', name: '${jsEscape(row.title)}', when: '', code: function() { return ${codeLinesJs(row.code)}; } }`]);
	return buildWebviewHtml({
		title: htmlEsc(title),
		omitPoweredBy: !data.packages.length,
		...(hasNextSteps ? { actionsJs: buildActionsJs(data), ...buildNextSteps(panelId, data) } : { omitNextSteps: true }),
		omitLearnMore: !hasLearnMore,
		introHtml: foldedTextHtml(data.intro ?? '', namesLabelHtml),
		bodyHtml: buildRowsHtml(data) + buildSeeAlsoHtml(data),
		// Open as Notebook only when a row has code to put in it
		...(rows.length ? { panelLinkHtml: openAsNotebookHtml('minimal') } : {}),
		openingInputs: openingInputValues(data),
		extraCss: hasCode ? MINIMAL_CSS + stepCodeCss : MINIMAL_CSS,
		...(hasCode ? {
			stepSetupJs,
			inputsChangedJs: '\t\t\trefreshStepCode();\n',
			extraJs: `\t\tvar STEP_CODE = [\n${entries.join(',\n')}\n\t\t];\n${stepCodeJs()}${rows.length ? minimalNotebookJs(data) : ''}`,
		} : {}),
		pageScriptJs: MINIMAL_JS,
	});
}

/**
 * Build the HTML of a panel on the shared scaffold from its TOML data, in the style it names. Classical, the default:
 * key points, decision table, model toggles, parameter inputs, declarative code and Next Steps. Time Arrow
 * (`style = "timeArrow"`): introduction, table, numbered steps with their inputs and code, and Next Steps. Minimal
 * (`style = "minimal"`): introduction and a table of rows, each with its code, Next Steps and Learn More only when the
 * TOML has them. Wild (`style = "wild"`): a notebook's introduction and sections, each with its text, code and
 * groups (scaffoldWild.ts). Time Arrow, Minimal and Wild use only the title of `options`.
 */
/**
 * `notebookActions()`, in the script of a page with Open as Notebook: the Next Steps the tab and inputs offer, each
 * with its code as its box would show it, or the user's version; a card that opens another panel has no code and is
 * left out.
 */
function notebookActionsJs(data: IScaffoldPanelData): string {
	const groups = (data.actionGroups ?? []).map(group => `['${jsEscape(group.id)}', ${actionsVar(group.id)}]`).join(', ');
	return `
		function notebookActions() {
			var actions = [];
			[${groups}].forEach(function(group) {
				group[1].filter(actionShown).forEach(function(a) {
					if (a.command) { return; }
					var own = customSteps[a.id];
					var holder = document.createElement('div');
					holder.innerHTML = a.code();
					var code = Array.from(holder.querySelectorAll('.code-line, .code-blank')).map(function(l) { return l.textContent || ''; }).join('\\n');
					actions.push({ group: group[0], id: a.id, code: typeof own === 'string' ? own : code });
				});
			});
			return actions;
		}
		function notebookValues() {
			var values = {};
			document.querySelectorAll('[id^="in-"]').forEach(function(field) { values[field.id.slice(3)] = inputRaw(field.id.slice(3)); });
			return values;
		}
`;
}

/**
 * The script of Open as Notebook on a Classical panel: the tab chosen, its Example Code as its box shows it (the user's
 * version where there is one), the inputs' values, the Next Steps the tab and inputs offer, the headings of the
 * Decision Table and the texts above and below it, and the panel's [meta].
 */
function classicalNotebookJs(data: IScaffoldPanelData, options: ScaffoldPanelOptions): string {
	// The tab the panel opens on and the Decision Table's first heading, as its [meta] gives them, for Open as Panel to make the same panel again
	const meta = JSON.stringify({ defaultModel: options.defaultModel, decisionFirstColumn: options.decisionFirstColumn ?? '' }).replace(/</g, '\\u003c');
	return `${notebookActionsJs(data)}
		(function() {
			var link = document.getElementById('open-as-notebook');
			if (!link) { return; }
			link.addEventListener('click', function() {
				// The Decision Table's headings and the texts above and below it, as the page shows them; its rows come from the panel
				var table = document.getElementById('sec-table');
				var headers = table ? Array.from(table.querySelectorAll('thead th')).map(function(th) { return th.textContent.trim(); }) : [];
				var intro = table ? table.querySelector('.pane-intro') : null;
				var footnote = table ? table.querySelector('.pane-note') : null;
				vscode.postMessage({ command: 'openClassicalAsNotebook', model: currentModel, code: extractCode(), values: notebookValues(), actions: notebookActions(), tabs: notebookTabs(), decisionHeaders: headers, decisionIntro: intro ? intro.innerHTML : '', decisionFootnote: footnote ? footnote.innerHTML : '', meta: ${meta} });
			});
		})();
		// Every tab, the panel's and those the user added, as the page would show it when chosen, for Whole Panel: its
		// Example Code (the user's version where there is one), the inputs' values and the Next Steps it offers; the
		// tab shown as it is. The page is left as it was: its code box is not drawn again.
		function notebookTabs() {
			var shown = currentModel;
			var fields = Array.from(document.querySelectorAll('[id^="in-"]')).map(function(field) { return [field, field.value]; });
			function restore() { fields.forEach(function(field) { field[0].value = field[1]; }); }
			var tabs = MODELS.concat(addedOrder.map(function(name) { return '+' + name; })).map(function(model) {
				if (model === shown) { return { model: model, code: extractCode(), values: notebookValues(), actions: notebookActions() }; }
				currentModel = model;
				// As choosing the tab does: a choice that is its example (defaultFor) is chosen
				document.querySelectorAll('.scaffold-input option[data-default-for]').forEach(function(o) {
					if (o.dataset.defaultFor.split(' ').indexOf(model) >= 0) { o.selected = true; }
				});
				applyInputsForModel();
				var code;
				if (isAddedTab(model)) {
					code = addedTabs[model.slice(1)] || '';
				} else if (typeof customExamples[model] === 'string') {
					code = customExamples[model];
				} else {
					var holder = document.createElement('div');
					holder.innerHTML = generatedCode();
					code = Array.from(holder.querySelectorAll('.code-line, .code-blank')).map(function(l) { return l.textContent || ''; }).join('\\n');
				}
				var tab = { model: model, code: code, values: notebookValues(), actions: notebookActions() };
				restore();
				return tab;
			});
			currentModel = shown;
			restore();
			applyInputsForModel();
			return tabs;
		}
`;
}

/**
 * The script of Open as Notebook on a Minimal panel: the rows the search leaves, each with its code box or those of
 * its steps and sub-steps that their conditions show, with the code as each box shows it (the user's version where
 * there is one), the inputs' values, and the Next Steps the inputs offer.
 */
function minimalNotebookJs(data: IScaffoldPanelData): string {
	return `${notebookActionsJs(data)}
		(function() {
			var link = document.getElementById('open-as-notebook');
			if (!link) { return; }
			link.addEventListener('click', function() {
				var rows = [];
				document.querySelectorAll('tr.minimal-row').forEach(function(tr) {
					var title = tr.querySelector('button[data-row]');
					if (tr.hidden || !title) { return; }
					var id = title.dataset.row;
					var boxes = stepBoxes.filter(function(b) { return b.entry.group === id && b.root && !b.root.hidden && (b.entry.own || b.entry.key === 'row-' + id); });
					rows.push({ row: id, code: boxes.map(function(b) { return { key: b.entry.key, code: currentStepCode(b.entry) }; }) });
				});
				vscode.postMessage({ command: 'openMinimalAsNotebook', rows: rows, values: notebookValues(), actions: notebookActions() });
			});
		})();
`;
}

/** The tab each Classical panel opens on and its Decision Table's first heading, as its page was last built: Save Panel As writes them in its `[meta]`. */
const pageOptions = new Map<string, { readonly defaultModel: string; readonly decisionFirstColumn?: string }>();

/** The tab the panel `panelId` opens on and its Decision Table's first heading, as its page was last built; undefined before. */
export function scaffoldPageOptions(panelId: string): { readonly defaultModel: string; readonly decisionFirstColumn?: string } | undefined {
	return pageOptions.get(panelId);
}

export function buildScaffoldHtml(panelId: string, data: IScaffoldPanelData, options: ScaffoldPanelOptions): string {
	pageOptions.set(panelId, { defaultModel: options.defaultModel, ...(options.decisionFirstColumn ? { decisionFirstColumn: options.decisionFirstColumn } : {}) });
	if (data.style === 'timeArrow') {
		return buildTimeArrowHtml(panelId, data, options.title);
	}
	if (data.style === 'minimal') {
		return buildMinimalHtml(panelId, data, options.title);
	}
	if (data.style === 'wild') {
		return buildWildHtml(panelId, data, options.title, inputs => settingsBoxHtml(`\n${buildInputsHtml(inputs)}\n`, { bodyClass: 'scaffold-inputs' }));
	}
	const models = panelModels(data);
	return buildWebviewHtml({
		modelsLiteral: `[${models.map(m => `'${m.id}'`).join(', ')}]`,
		codeTitlesLiteral: JSON.stringify(Object.fromEntries(models.filter(m => m.codeTitle).map(m => [m.id, m.codeTitle]))).replace(/</g, '\\u003c'),
		togglesJs: buildTogglesHtml(models, options.defaultModel),
		bullets: buildBulletsHtml(data),
		decisionRows: buildDecisionRowsHtml(data),
		codeBranchesJs: buildCodeBranchesJs(data),
		actionsJs: buildActionsJs(data),
		inputsHtml: buildInputsHtml(data.inputs ?? []),
		subtabsHtml: buildSubtabsHtml(data),
		openingInputs: openingInputValues(data),
		...buildNextSteps(panelId, data),
		panelLinkHtml: openAsNotebookHtml('classical'),
		...options,
		extraJs: (options.extraJs ?? '') + classicalNotebookJs(data, options),
	});
}
