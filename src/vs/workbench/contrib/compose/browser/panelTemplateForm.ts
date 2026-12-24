/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The form of a template of the user's on Panel Templates (panelTemplatesPage.ts), above its table while a template is
// made or changed: its name, the template of Pollis it starts from, what each level of headings becomes, what is open
// when a panel opens, the skin of the page, whether code comes before its text, and the parts shown, with a drawing of its panels
// that follows what is chosen. The page's handler draws, checks and saves what the form sends, the tables of the
// template's TOML (ownTemplates.ts).

import { localize } from '../../../../nls.js';
import { allHeadingChoices, HEADING_LEVELS, headingRoleName, HeadingRole, newOwnTemplate, panelPartName, panelSkinWords } from '../../model/browser/common/ownTemplates.js';
import { panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { PANEL_PARTS, PANEL_SKINS } from '../../model/browser/common/tomlPanelData.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';

/** The styles of the form. */
export const templateFormCss = `
		.templateForm { margin: 12px 0 20px 0; padding: 12px 16px 14px 16px; border: 1px solid var(--vscode-widget-border); border-radius: 4px; }
		.templateForm h2 { margin: 0 0 12px 0; font-size: 15px; font-weight: 500; }
		.templateForm .formColumns { display: flex; flex-wrap: wrap; gap: 20px 32px; align-items: flex-start; }
		.templateForm .formFields { flex: 1 1 420px; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 8px 14px; align-items: center; font-size: 13px; }
		.templateForm .formFields > .formLabel { font-size: 12px; color: var(--vscode-descriptionForeground); }
		.templateForm .formFields > h3 { grid-column: 1 / -1; margin: 10px 0 0 0; font-size: 12px; font-weight: 600; color: var(--vscode-descriptionForeground); }
		.templateForm input[type=text] { width: 100%; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; padding: 3px 6px; }
		.templateForm input[type=text]:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.templateForm select { justify-self: start; min-width: 200px; }
		.templateForm .formSkin { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
		.templateForm .formSkin > span { font-size: 12px; color: var(--vscode-descriptionForeground); }
		.templateForm .formParts { display: flex; flex-wrap: wrap; gap: 6px 18px; }
		.templateForm .formParts label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
		.templateForm img { flex: 0 0 auto; width: 320px; max-width: 100%; border: 1px solid var(--vscode-widget-border); background: var(--vscode-editor-background); }
		.templateForm .formEnd { margin: 14px 0 0 0; flex-wrap: wrap; }
		.templateForm .formProblem { margin: 10px 0 0 0; font-size: 12px; color: var(--vscode-errorForeground); }`;

/** A row of the form: its label and its control. */
function rowHtml(id: string, label: string, control: string): string {
	return `<label class="formLabel" for="${id}" id="${id}Label">${htmlEsc(label)}</label>${control}`;
}

/** A list of the form, `options` its values with their names. */
function selectHtml(id: string, options: readonly (readonly [string, string])[] = []): string {
	return `<select id="${id}">${options.map(([value, name]) => `<option value="${value}">${htmlEsc(name)}</option>`).join('')}</select>`;
}

/** The name of a level of headings below the title. */
function levelName(level: number): string {
	switch (level) {
		case 0: return localize('panelTemplateForm.first', "First Level");
		case 1: return localize('panelTemplateForm.second', "Second Level");
		default: return localize('panelTemplateForm.third', "Third Level");
	}
}

/** The form, hidden until a template is made or changed. */
export function templateFormHtml(): string {
	const bases = panelTemplates().map(({ id, name }) => [id, name] as const);
	const skins = [undefined, ...PANEL_SKINS].map(skin => [skin ?? '', panelSkinWords(skin).name] as const);
	const parts = PANEL_PARTS.map(part => `<label><input type="checkbox" data-part="${part}">${htmlEsc(panelPartName(part))}</label>`);
	return `
		<div class="templateForm" id="templateForm" hidden>
			<h2 id="formTitle"></h2>
			<div class="formColumns">
				<div class="formFields">
					${rowHtml('formName', localize('panelTemplateForm.name', "Name"), `<input type="text" id="formName" spellcheck="false">`)}
					${rowHtml('formBase', localize('panelTemplateForm.base', "Starts From"), selectHtml('formBase', bases))}
					${rowHtml('formSuits', localize('panelTemplateForm.suits', "Suits"), `<input type="text" id="formSuits" placeholder="${htmlEsc(localize('panelTemplateForm.suitsHint', "The notebooks it is for, as the lessons of a course"))}">`)}
					<h3>${htmlEsc(localize('panelTemplateForm.headings', "What the Headings below the Title Become"))}</h3>
					${Array.from({ length: HEADING_LEVELS }, (_, level) => rowHtml(`formLevel${level}`, levelName(level), selectHtml(`formLevel${level}`))).join('\n\t\t\t\t\t')}
					<h3>${htmlEsc(localize('panelTemplateForm.opening', "When the Panel Opens"))}</h3>
					${rowHtml('formOpen', '', selectHtml('formOpen', [['all', localize('panelTemplateForm.allOpen', "All Open")], ['first', localize('panelTemplateForm.firstOpen', "The First Open")], ['none', localize('panelTemplateForm.allClosed', "All Closed")]]))}
					${rowHtml('formGroups', '', selectHtml('formGroups', [['open', localize('panelTemplateForm.open', "Open")], ['closed', localize('panelTemplateForm.closed', "Closed")]]))}
					<h3>${htmlEsc(localize('panelTemplateForm.page', "The Page"))}</h3>
					${rowHtml('formSkin', localize('panelTemplateForm.skin', "Skin"), `<span class="formSkin">${selectHtml('formSkin', skins)}<span id="formSkinAbout"></span></span>`)}
					${rowHtml('formCode', localize('panelTemplateForm.code', "Code"), selectHtml('formCode', [['after', localize('panelTemplateForm.codeAfter', "After Its Text")], ['first', localize('panelTemplateForm.codeBefore', "Before Its Text")]]))}
					<span class="formLabel">${htmlEsc(localize('panelTemplateForm.shown', "Shown"))}</span>
					<span class="formParts">${parts.join('')}<label id="formFlowchartLabel"><input type="checkbox" id="formFlowchart">${htmlEsc(localize('panelTemplateForm.flowchart', "Flowchart of the Steps"))}</label></span>
				</div>
				<img id="formDrawing" alt="${htmlEsc(localize('panelTemplateForm.drawing', "A drawing of the panels of the template"))}">
			</div>
			<p class="formProblem" id="formProblem" role="alert" hidden></p>
			<div class="bar formEnd">
				<button class="action current" id="formSave">${htmlEsc(localize('panelTemplateForm.save', "Save Template"))}</button>
				<button class="action" id="formCancel">${htmlEsc(localize('panelTemplateForm.cancel', "Cancel"))}</button>
				<button class="action" id="formShow" title="${htmlEsc(localize('panelTemplateForm.showHint', "Open the file of the template, as it was last saved, to send it to someone or to change it by hand"))}">${htmlEsc(localize('panelTemplateForm.show', "Show the File"))}</button>
				<button class="action" id="formDelete">${htmlEsc(localize('panelTemplateForm.delete', "Delete..."))}</button>
			</div>
		</div>`;
}

/** The script of the form, whose template and drawing come in the messages of the page's handler. */
export function templateFormJs(): string {
	const roles: readonly HeadingRole[] = ['section', 'group', 'card', 'part', 'step', 'substep', 'text'];
	const literal = (value: object) => JSON.stringify(value).replace(/</g, '\\u003c');
	return `
	{
		// What each level may become, by the template it starts from and what the levels above it become
		const HEADING_CHOICES = ${literal(allHeadingChoices())};
		const ROLE_NAMES = ${literal(Object.fromEntries(roles.map(role => [role, headingRoleName(role)])))};
		const SKIN_ABOUT = ${literal(Object.fromEntries([undefined, ...PANEL_SKINS].map(skin => [skin ?? '', panelSkinWords(skin).about])))};
		const DEFAULT_HEADINGS = ${literal({ standardWild: newOwnTemplate('standardWild').headings, timeArrow: newOwnTemplate('timeArrow').headings })};
		const FORM_TEXT = ${literal({
		newTitle: localize('panelTemplateForm.newTitle', "A Template of My Own"),
		editTitle: localize('panelTemplateForm.editTitle', "Edit the Template"),
		sections: localize('panelTemplateForm.sections', "Sections"),
		steps: localize('panelTemplateForm.steps', "Steps"),
		groups: localize('panelTemplateForm.groups', "Groups and Cards"),
		substeps: localize('panelTemplateForm.substeps', "Sub-Steps"),
	})};
		const field = id => document.getElementById(id);
		const form = field('templateForm');
		const levels = Array.from({ length: ${HEADING_LEVELS} }, (_, level) => field('formLevel' + level));
		const partTicks = [...form.querySelectorAll('[data-part]')];
		let formId = '';

		// The lists of the levels, each with what it may become below those above it, 'wanted' chosen where it may be
		function showHeadings(wanted) {
			const base = field('formBase').value;
			const above = [];
			levels.forEach((select, level) => {
				const choices = HEADING_CHOICES[base + ':' + above.join(',')];
				select.replaceChildren(...choices.map(role => new Option(ROLE_NAMES[role], role)));
				select.value = [wanted[level], DEFAULT_HEADINGS[base][level], choices[0]].find(role => choices.includes(role));
				above.push(select.value);
			});
			const wild = base === 'standardWild';
			field('formOpenLabel').textContent = wild ? FORM_TEXT.sections : FORM_TEXT.steps;
			field('formGroupsLabel').textContent = wild ? FORM_TEXT.groups : FORM_TEXT.substeps;
			const nested = above.includes('group') || above.includes('substep');
			field('formGroups').hidden = field('formGroupsLabel').hidden = !nested;
			field('formFlowchartLabel').hidden = wild;
		}
		// The tables of the TOML the form says
		function formFields() {
			return {
				template: { name: field('formName').value, base: field('formBase').value, suits: field('formSuits').value, headings: levels.map(select => select.value), flowchart: field('formFlowchart').checked },
				layout: { skin: field('formSkin').value, open: field('formOpen').value, groups: field('formGroups').value, code: field('formCode').value, hidden: partTicks.filter(tick => !tick.checked).map(tick => tick.dataset.part) },
			};
		}
		const draw = () => vscode.postMessage({ command: 'drawTemplate', id: formId, fields: formFields() });
		const say = text => { field('formProblem').textContent = text; field('formProblem').hidden = !text; };

		const aboutSkin = () => { field('formSkinAbout').textContent = SKIN_ABOUT[field('formSkin').value]; };

		function fillForm(template, drawing) {
			formId = template.id;
			field('formTitle').textContent = formId ? FORM_TEXT.editTitle : FORM_TEXT.newTitle;
			field('formName').value = template.name;
			field('formBase').value = template.base;
			field('formSuits').value = template.suits;
			field('formOpen').value = template.layout.open || 'all';
			field('formGroups').value = template.layout.groups || (template.base === 'timeArrow' ? 'open' : 'closed');
			field('formSkin').value = template.layout.skin || '';
			aboutSkin();
			field('formCode').value = template.layout.code || 'after';
			field('formFlowchart').checked = template.flowchart;
			partTicks.forEach(tick => { tick.checked = !(template.layout.hidden || []).includes(tick.dataset.part); });
			showHeadings(template.headings);
			field('formShow').hidden = field('formDelete').hidden = !formId;
			field('formDrawing').src = drawing;
			say('');
		}
		function openForm(template, drawing) {
			fillForm(template, drawing);
			form.hidden = false;
			form.scrollIntoView({ block: 'nearest' });
			field('formName').focus();
		}

		field('formBase').addEventListener('change', () => {
			// Another template to start from: its own headings and groups
			field('formGroups').value = field('formBase').value === 'timeArrow' ? 'open' : 'closed';
			showHeadings([]);
		});
		field('formSkin').addEventListener('change', aboutSkin);
		levels.forEach(select => select.addEventListener('change', () => showHeadings(levels.map(level => level.value))));
		form.addEventListener('change', event => { if (event.target.type !== 'text') { draw(); } });
		field('formName').addEventListener('input', () => say(''));
		field('formSave').addEventListener('click', () => { say(''); vscode.postMessage({ command: 'saveTemplate', id: formId, fields: formFields() }); });
		field('formCancel').addEventListener('click', () => { form.hidden = true; });
		field('formShow').addEventListener('click', () => vscode.postMessage({ command: 'showTemplate', id: formId }));
		field('formDelete').addEventListener('click', () => vscode.postMessage({ command: 'deleteTemplate', id: formId }));
		window.addEventListener('message', event => {
			const message = event.data;
			switch (message.command) {
				case 'templateForm': openForm(message.template, message.drawing); break;
				case 'templateChanged': if (!form.hidden && formId === message.template.id) { fillForm(message.template, message.drawing); } break;
				case 'templateDrawing': field('formDrawing').src = message.drawing; break;
				case 'templateProblem': say(message.text); break;
				case 'templateSaved': form.hidden = true; break;
			}
		});
	}`;
}
