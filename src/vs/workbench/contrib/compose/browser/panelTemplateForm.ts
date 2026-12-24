/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The form of a template of the user's on Panel Templates (panelTemplatesPage.ts), above its table while a template is
// made or changed: its name, the template of Pollis it starts from, what each level of headings becomes, what is open
// when a panel opens, the skin of the page, whether code comes before its text, and the parts shown, with a drawing of its panels
// that follows what is chosen. The page's handler draws, checks and saves what the form sends, the tables of the
// template's TOML (ownTemplates.ts). Beside the Skin, Make My Own... and Edit... open the form of a skin of the user's
// (panelSkinForm.ts) in its place, and come back to it with the skin chosen.

import { localize } from '../../../../nls.js';
import { panelSkinWords } from '../../model/browser/common/ownSkins.js';
import { allHeadingChoices, HEADING_LEVELS, headingRoleName, HeadingRole, newOwnTemplate, panelPartName } from '../../model/browser/common/ownTemplates.js';
import { panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { PANEL_PARTS, PANEL_SKINS } from '../../model/browser/common/tomlPanelData.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { formRowHtml, formSelectHtml } from './panelFormParts.js';
import { skinFormCss, skinFormHtml, skinFormJs } from './panelSkinForm.js';

/** The styles of the form. */
export const templateFormCss = `
		/* A form is taller than a line of filters: while one is open, it scrolls with the page */
		.stickyBand:has(> .templateForm:not([hidden])) { position: static; }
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
		.templateForm .formProblem { margin: 10px 0 0 0; font-size: 12px; color: var(--vscode-errorForeground); }${skinFormCss}`;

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
					${formRowHtml('formName', localize('panelTemplateForm.name', "Name"), `<input type="text" id="formName" spellcheck="false">`)}
					${formRowHtml('formBase', localize('panelTemplateForm.base', "Starts From"), formSelectHtml('formBase', bases))}
					${formRowHtml('formSuits', localize('panelTemplateForm.suits', "Suits"), `<input type="text" id="formSuits" placeholder="${htmlEsc(localize('panelTemplateForm.suitsHint', "The notebooks it is for, as the lessons of a course"))}">`)}
					<h3>${htmlEsc(localize('panelTemplateForm.headings', "What the Headings below the Title Become"))}</h3>
					${Array.from({ length: HEADING_LEVELS }, (_, level) => formRowHtml(`formLevel${level}`, levelName(level), formSelectHtml(`formLevel${level}`))).join('\n\t\t\t\t\t')}
					<h3>${htmlEsc(localize('panelTemplateForm.opening', "When the Panel Opens"))}</h3>
					${formRowHtml('formOpen', '', formSelectHtml('formOpen', [['all', localize('panelTemplateForm.allOpen', "All Open")], ['first', localize('panelTemplateForm.firstOpen', "The First Open")], ['none', localize('panelTemplateForm.allClosed', "All Closed")]]))}
					${formRowHtml('formGroups', '', formSelectHtml('formGroups', [['open', localize('panelTemplateForm.open', "Open")], ['closed', localize('panelTemplateForm.closed', "Closed")]]))}
					<h3>${htmlEsc(localize('panelTemplateForm.page', "The Page"))}</h3>
					${formRowHtml('formSkin', localize('panelTemplateForm.skin', "Skin"), `<span class="formSkin">${formSelectHtml('formSkin', skins)}<button class="action" id="formOwnSkin" title="${htmlEsc(localize('panelTemplateForm.ownSkinHint', "Make a skin of your own that starts from this one, or change this one when it is yours"))}"></button><span id="formSkinAbout"></span></span>`)}
					${formRowHtml('formCode', localize('panelTemplateForm.code', "Code"), formSelectHtml('formCode', [['after', localize('panelTemplateForm.codeAfter', "After Its Text")], ['first', localize('panelTemplateForm.codeBefore', "Before Its Text")]]))}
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
		</div>${skinFormHtml()}`;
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
		makeSkin: localize('panelTemplateForm.makeSkin', "Make My Own..."),
		editSkin: localize('panelTemplateForm.editSkin', "Edit..."),
		mySkins: localize('panelTemplateForm.mySkins', "My Own"),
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
		// The skins of the user's, { id, about, file: { id, base, skin } }, and the one the template holds that is not among them:
		// its file deleted, or the template someone else's. In the list, own: and the id of the first, own: alone for the other
		let ownSkins = [], heldSkin;
		const chosenSkin = () => {
			const value = field('formSkin').value;
			return value === 'own:' ? heldSkin : value.startsWith('own:') ? ownSkins.find(skin => 'own:' + skin.id === value) : undefined;
		};
		// The list of the skins, with 'value' chosen
		function showSkins(value) {
			const list = field('formSkin');
			list.querySelector('optgroup')?.remove();
			const own = [...ownSkins, ...(heldSkin ? [heldSkin] : [])];
			if (own.length) {
				const group = document.createElement('optgroup');
				group.label = FORM_TEXT.mySkins;
				group.append(...own.map(skin => new Option(skin.file.skin.name, 'own:' + skin.id)));
				list.append(group);
			}
			list.value = value;
			aboutSkin();
		}
		// The value in the list of the skin of a layout; that of the user's found by its name
		function skinValue(layout, about) {
			const own = layout.ownSkin && ownSkins.find(skin => skin.file.skin.name === layout.ownSkin.name);
			heldSkin = layout.ownSkin && !own ? { id: '', about, file: { id: '', base: layout.skin, skin: layout.ownSkin } } : undefined;
			return own ? 'own:' + own.id : heldSkin ? 'own:' : layout.skin || '';
		}
		// The fields of the layout that give the panels the skin chosen
		function skinOfLayout() {
			const own = chosenSkin();
			return own ? { skin: own.file.base || '', ownSkin: own.file.skin } : { skin: field('formSkin').value };
		}
		// The tables of the TOML the form says
		function formFields() {
			return {
				template: { name: field('formName').value, base: field('formBase').value, suits: field('formSuits').value, headings: levels.map(select => select.value), flowchart: field('formFlowchart').checked },
				layout: { ...skinOfLayout(), open: field('formOpen').value, groups: field('formGroups').value, code: field('formCode').value, hidden: partTicks.filter(tick => !tick.checked).map(tick => tick.dataset.part) },
			};
		}
		const draw = () => vscode.postMessage({ command: 'drawTemplate', id: formId, fields: formFields() });
		const say = text => { field('formProblem').textContent = text; field('formProblem').hidden = !text; };

		function aboutSkin() {
			const own = chosenSkin();
			field('formSkinAbout').textContent = own ? own.about : SKIN_ABOUT[field('formSkin').value];
			field('formOwnSkin').textContent = own ? FORM_TEXT.editSkin : FORM_TEXT.makeSkin;
		}
${skinFormJs()}

		function fillForm(template, drawing, skinAbout) {
			formId = template.id;
			field('formTitle').textContent = formId ? FORM_TEXT.editTitle : FORM_TEXT.newTitle;
			field('formName').value = template.name;
			field('formBase').value = template.base;
			field('formSuits').value = template.suits;
			field('formOpen').value = template.layout.open || 'all';
			field('formGroups').value = template.layout.groups || (template.base === 'timeArrow' ? 'open' : 'closed');
			showSkins(skinValue(template.layout, skinAbout));
			field('formCode').value = template.layout.code || 'after';
			field('formFlowchart').checked = template.flowchart;
			partTicks.forEach(tick => { tick.checked = !(template.layout.hidden || []).includes(tick.dataset.part); });
			showHeadings(template.headings);
			field('formShow').hidden = field('formDelete').hidden = !formId;
			field('formDrawing').src = drawing;
			say('');
		}
		function openForm(template, drawing, skinAbout) {
			fillForm(template, drawing, skinAbout);
			skinForm.hidden = true;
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
		field('formOwnSkin').addEventListener('click', () => {
			const own = chosenSkin();
			openSkinForm(own ? own.file : { id: '', base: field('formSkin').value, skin: { name: '' } }, field('formBase').value === 'timeArrow' ? 'timeArrow' : 'wild');
		});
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
				case 'templateForm': openForm(message.template, message.drawing, message.skinAbout); break;
				case 'templateChanged': if (!form.hidden && formId === message.template.id) { fillForm(message.template, message.drawing, message.skinAbout); } break;
				case 'skins': {
					// The skin chosen stays chosen; when its file is gone, the template still holds it
					const value = field('formSkin').value;
					const chosen = chosenSkin();
					ownSkins = message.skins;
					const kept = !chosen || ownSkins.some(skin => skin.id === chosen.id);
					showSkins(kept ? value : skinValue({ skin: chosen.file.base, ownSkin: chosen.file.skin }, chosen.about));
					break;
				}
				case 'skinSample': field('skinSampleStyle').textContent = message.css; break;
				case 'skinProblem': saySkin(message.text); break;
				case 'skinSaved':
					// Back to the template, with the skin saved, or, after one is deleted, the skin it started from
					heldSkin = undefined;
					showSkins(message.chosen);
					closeSkinForm();
					draw();
					break;
				case 'templateDrawing': field('formDrawing').src = message.drawing; break;
				case 'templateProblem': say(message.text); break;
				case 'templateSaved': form.hidden = true; break;
			}
		});
	}`;
}
