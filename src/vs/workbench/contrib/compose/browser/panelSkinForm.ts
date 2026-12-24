/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The form of a skin of the user's on Panel Templates (panelTemplatesPage.ts), which takes the place of the form of the
// template (panelTemplateForm.ts) while a skin is made or changed: its name, the skin of Pollis it starts from, and what
// it changes in it, the fonts, the size of the text, the accent colour, the width of the page and the looks of tables and
// code. Under it is a piece of a panel of the template's style in the skin, at its true size, with the styles the panels
// have (panelSkins.ts), which the page's handler sends again whenever something is chosen. The handler checks and saves
// what the form sends, the table of the skin's TOML (ownSkins.ts).

import { localize } from '../../../../nls.js';
import type { IPanelLayout } from '../../model/browser/common/model.types.js';
import { panelSkinWords, skinCodeName, skinFontName, skinTablesName, skinWidthName } from '../../model/browser/common/ownSkins.js';
import { PANEL_SKINS, SKIN_CODE, SKIN_FONTS, SKIN_TABLES, SKIN_WIDTHS } from '../../model/browser/common/tomlPanelData.js';
import { panelSkinCss } from '../../model/browser/webviews/panelSkins.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { stepChevronHtml } from '../../model/browser/webviews/scaffoldShared.js';
import { wildTextCss } from '../../model/browser/webviews/scaffoldWild.js';
import { formRowHtml, formSelectHtml } from './panelFormParts.js';

/** The sizes of text the form offers, in pixels. */
const TEXT_SIZES: readonly number[] = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28];

/** The colour the form starts with when the skin has none of its own. */
const FIRST_ACCENT = '#2a7f62';

/** The styles of the form and of its sample, but for the skin's, which come in a message. */
export const skinFormCss = `
		.skinForm input[type=color] { width: 52px; height: 24px; padding: 1px 2px; border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; background: var(--vscode-input-background); cursor: pointer; }
		.skinForm input[type=color]::-webkit-color-swatch-wrapper { padding: 0; }
		.skinForm input[type=color]::-webkit-color-swatch { border: none; border-radius: 1px; }
		.skinSampleFrame { margin: 14px 0 0 0; border: 1px solid var(--vscode-widget-border); background: var(--vscode-editor-background); overflow-x: auto; }
		.skinSample { color: var(--vscode-foreground); }
		.skinSample .container { max-width: 900px; padding: 20px 24px; }
		.skinSample .section { margin: 14px 0 0 0; }
		.skinSample .section-toggle, .skinSample .wild-group-toggle { cursor: default; }
		.skinSample .code-preview-wrapper { margin: 12px 0; }
		.skinSample .code-preview { margin: 0; white-space: pre; }
		.skinSample .code-head { padding-left: 20px; }
		.skinSample.wild .timeArrowOnly, .skinSample.timeArrow .wildOnly { display: none; }
		/* Its tables as those of a panel, not of a catalogue */
		.skinSample table th, .skinSample table td { font-size: inherit; line-height: inherit; letter-spacing: normal; text-transform: none; vertical-align: top; }
		.skinSample .wild-text table { width: auto; margin: 6px 0 12px 0; }
		.skinSample .wild-text th, .skinSample .wild-text td { padding: 4px 10px; color: inherit; border: 1px solid var(--vscode-widget-border); }
		.skinSample .wild-text th { font-weight: 700; }
		.skinSample table.matrix { width: auto; margin: 2px 0 10px 0; font-size: 12px; }
		.skinSample table.matrix th, .skinSample table.matrix td { padding: 4px 12px 4px 0; }${wildTextCss}`;

/** The styles of a skin for the sample alone: each of its selectors within the sample, whose element is the page, and its themes those of the page. */
export function skinSampleCss(layout: Pick<IPanelLayout, 'skin' | 'ownSkin'>): string {
	return panelSkinCss(layout).replace(/(?<selectors>[^{}]+)\{(?<rules>[^{}]*)\}/g, (all: string, selectors: string, rules: string) => {
		if (selectors.trim().startsWith('@')) {
			return all;
		}
		const within = selectors.split(',').map(selector => {
			const { theme = '', rest = '' } = /^(?<theme>body(?:\.[\w-]+)?)?(?<rest>.*)$/s.exec(selector.trim())?.groups ?? {};
			return `${theme} .skinSample ${rest.trim()}`.trim();
		});
		return `\n${within.join(', ')} {${rules}}`;
	});
}

/** The piece of a panel the skin is shown on, of both styles: its text and headings, a table, code, and a group and a theorem in Wild. */
function sampleHtml(): string {
	const cells = (tag: string, texts: readonly string[]) => `<tr>${texts.map(text => `<${tag}>${htmlEsc(text)}</${tag}>`).join('')}</tr>`;
	const table = `<thead>${cells('th', [localize('panelSkinForm.polygon', "Polygon"), localize('panelSkinForm.sides', "Sides"), localize('panelSkinForm.sum', "Sum of the Angles")])}</thead>
							<tbody>${cells('td', [localize('panelSkinForm.triangle', "Triangle"), '3', '180\u00b0'])}${cells('td', [localize('panelSkinForm.square', "Square"), '4', '360\u00b0'])}${cells('td', [localize('panelSkinForm.hexagon', "Hexagon"), '6', '720\u00b0'])}</tbody>`;
	const text = localize('panelSkinForm.text', "Diagonals from one corner cut a polygon into triangles, and the angles of each triangle add up to 180\u00b0.");
	return `
				<div class="container">
					<h1>${htmlEsc(localize('panelSkinForm.title', "The Angles of a Polygon"))}</h1>
					<div class="wild-text">${htmlEsc(localize('panelSkinForm.intro', "How the angles inside a polygon follow from the number of its sides."))}</div>
					<div class="section step-pane">
						<div class="step-head"><div class="section-toggle">${stepChevronHtml}<span class="step-number timeArrowOnly">1</span><span class="step-title">${htmlEsc(localize('panelSkinForm.section', "Cutting It into Triangles"))}</span></div></div>
						<div class="section-body">
							<div class="wild-text"><p>${htmlEsc(text)} <em>${htmlEsc(localize('panelSkinForm.emphasis', "The corner chosen makes no difference."))}</em> <a>${htmlEsc(localize('panelSkinForm.link', "A link"))}</a></p></div>
							<div class="wild-text wildOnly"><div class="wild-theorem wild-theorem-italic"><p><span class="wild-theorem-title">${htmlEsc(localize('panelSkinForm.theorem', "Theorem 1."))}</span> ${htmlEsc(localize('panelSkinForm.theoremText', "The angles of a polygon of n sides add up to n \u2212 2 times 180\u00b0."))}</p></div>
							<table>${table}</table></div>
							<table class="matrix step-table timeArrowOnly">${table}</table>
							<div class="code-preview-wrapper"><div class="code-head"><span class="code-head-title">${htmlEsc(localize('panelSkinForm.code', "Code:"))}</span></div><pre class="code-preview">angles(sides) = (sides - 2) * 180
angles(6)</pre></div>
							<div class="wild-group wildOnly"><div class="list-btn wild-group-toggle"><span>${htmlEsc(localize('panelSkinForm.group', "A Closed Group"))}</span></div></div>
						</div>
					</div>
				</div>`;
}

/** The form, hidden until a skin is made or changed. */
export function skinFormHtml(): string {
	const bases = [undefined, ...PANEL_SKINS].map(skin => [skin ?? 'pollis', panelSkinWords(skin).name] as const);
	// The first choice of each list is what the skin it starts from has, whose name the script writes
	const as = ['', ''] as const;
	const fonts = [as, ...SKIN_FONTS.map(font => [font, skinFontName(font)] as const)];
	const row = (id: string, label: string, options: readonly (readonly [string, string])[]) => formRowHtml(id, label, formSelectHtml(id, options));
	return `
		<div class="templateForm skinForm" id="skinForm" hidden>
			<h2 id="skinFormTitle"></h2>
			<div class="formFields">
				${formRowHtml('skinName', localize('panelSkinForm.name', "Name"), `<input type="text" id="skinName" spellcheck="false">`)}
				${formRowHtml('skinBase', localize('panelSkinForm.base', "Starts From"), `<span class="formSkin">${formSelectHtml('skinBase', bases)}<span id="skinBaseAbout"></span></span>`)}
				<h3>${htmlEsc(localize('panelSkinForm.changes', "What It Changes"))}</h3>
				${row('skinTitleFont', localize('panelSkinForm.titleFont', "Font of the Titles"), fonts)}
				${row('skinTextFont', localize('panelSkinForm.textFont', "Font of the Text"), fonts)}
				${formRowHtml('skinTextSize', localize('panelSkinForm.textSize', "Size of the Text"), `<span class="formSkin">${formSelectHtml('skinTextSize', [as, ...TEXT_SIZES.map(size => [String(size), localize('panelSkinForm.pixels', "{0} Pixels", size)] as const)])}<span>${htmlEsc(localize('panelSkinForm.sizeAbout', "The titles, tables and formulas follow it"))}</span></span>`)}
				${formRowHtml('skinAccentKind', localize('panelSkinForm.accent', "Accent Colour"), `<span class="formSkin">${formSelectHtml('skinAccentKind', [as, ['own', localize('panelSkinForm.ownColour', "A Colour of My Own")]])}<input type="color" id="skinAccent" aria-label="${htmlEsc(localize('panelSkinForm.accentPick', "The accent colour"))}" hidden><span>${htmlEsc(localize('panelSkinForm.accentAbout', "Of links and of what opens; made lighter in dark themes and darker in light ones where it could not be read"))}</span></span>`)}
				${row('skinWidth', localize('panelSkinForm.width', "Width of the Page"), [as, ...SKIN_WIDTHS.map(width => [width, skinWidthName(width)] as const)])}
				${row('skinTables', localize('panelSkinForm.tables', "Tables"), [as, ...SKIN_TABLES.map(tables => [tables, skinTablesName(tables)] as const)])}
				${row('skinCode', localize('panelSkinForm.codeBoxes', "Code"), [as, ...SKIN_CODE.map(code => [code, skinCodeName(code)] as const)])}
			</div>
			<style id="skinSampleStyle"></style>
			<div class="skinSampleFrame" role="img" aria-label="${htmlEsc(localize('panelSkinForm.sample', "A piece of a panel in the skin"))}"><div class="skinSample" id="skinSample">${sampleHtml()}
			</div></div>
			<p class="formProblem" id="skinProblem" role="alert" hidden></p>
			<div class="bar formEnd">
				<button class="action current" id="skinSave">${htmlEsc(localize('panelSkinForm.save', "Save Skin"))}</button>
				<button class="action" id="skinCancel">${htmlEsc(localize('panelSkinForm.cancel', "Cancel"))}</button>
				<button class="action" id="skinShow" title="${htmlEsc(localize('panelSkinForm.showHint', "Open the file of the skin, as it was last saved, to send it to someone or to change it by hand"))}">${htmlEsc(localize('panelSkinForm.show', "Show the File"))}</button>
				<button class="action" id="skinDelete">${htmlEsc(localize('panelSkinForm.delete', "Delete..."))}</button>
			</div>
		</div>`;
}

/**
 * The script of the form, for that of the form of the template, whose names it uses: `openSkinForm(skin, style)` opens it
 * on `skin`, `{ id, base, skin }`, with the sample of a panel of `style`; `closeSkinForm()` shows the template again.
 */
export function skinFormJs(): string {
	const literal = (value: object) => JSON.stringify(value).replace(/</g, '\\u003c');
	return `
		const SKIN_BASES = ${literal(Object.fromEntries([undefined, ...PANEL_SKINS].map(skin => [skin ?? 'pollis', panelSkinWords(skin)])))};
		const SKIN_TEXT = ${literal({
		newTitle: localize('panelSkinForm.newTitle', "A Skin of My Own"),
		editTitle: localize('panelSkinForm.editTitle', "Edit the Skin"),
		as: localize('panelSkinForm.as', "As in {0}"),
	})};
		const skinForm = field('skinForm');
		// The lists of the form, each with the field of the skin's TOML it says
		const skinLists = [['skinTitleFont', 'titleFont'], ['skinTextFont', 'textFont'], ['skinTextSize', 'textSize'], ['skinWidth', 'width'], ['skinTables', 'tables'], ['skinCode', 'code']];
		let skinId = '';

		// The first choice of each list: as in the skin it starts from
		function showSkinBase() {
			const base = SKIN_BASES[field('skinBase').value];
			field('skinBaseAbout').textContent = base.about;
			for (const id of [...skinLists.map(([id]) => id), 'skinAccentKind']) {
				field(id).options[0].textContent = SKIN_TEXT.as.replace('{0}', () => base.name);
			}
		}
		// The table of the TOML the form says; a list left as in the skin it starts from says nothing
		function skinFields() {
			const skin = { name: field('skinName').value, base: field('skinBase').value };
			for (const [id, name] of skinLists) {
				if (field(id).value) { skin[name] = name === 'textSize' ? Number(field(id).value) : field(id).value; }
			}
			if (field('skinAccentKind').value) { skin.accent = field('skinAccent').value; }
			return { skin };
		}
		const drawSkin = () => vscode.postMessage({ command: 'drawSkin', id: skinId, fields: skinFields() });
		const saySkin = text => { field('skinProblem').textContent = text; field('skinProblem').hidden = !text; };

		function openSkinForm(file, style) {
			skinId = file.id;
			field('skinFormTitle').textContent = skinId ? SKIN_TEXT.editTitle : SKIN_TEXT.newTitle;
			field('skinName').value = file.skin.name;
			field('skinBase').value = file.base || 'pollis';
			for (const [id, name] of skinLists) {
				const value = String(file.skin[name] ?? '');
				// A size written in the file by hand, that the list does not have
				if (![...field(id).options].some(option => option.value === value)) { field(id).append(new Option(value, value)); }
				field(id).value = value;
			}
			field('skinAccentKind').value = file.skin.accent ? 'own' : '';
			field('skinAccent').value = file.skin.accent || '${FIRST_ACCENT}';
			field('skinAccent').hidden = !file.skin.accent;
			field('skinShow').hidden = field('skinDelete').hidden = !skinId;
			field('skinSample').className = 'skinSample ' + style;
			showSkinBase();
			saySkin('');
			drawSkin();
			form.hidden = true;
			skinForm.hidden = false;
			skinForm.scrollIntoView({ block: 'start' });
			field('skinName').focus();
		}
		function closeSkinForm() {
			if (!skinForm.hidden) {
				skinForm.hidden = true;
				form.hidden = false;
				field('formSkin').focus();
			}
		}
		field('skinBase').addEventListener('change', showSkinBase);
		field('skinAccentKind').addEventListener('change', () => { field('skinAccent').hidden = !field('skinAccentKind').value; });
		skinForm.addEventListener('change', event => { if (event.target.type !== 'text') { drawSkin(); } });
		field('skinAccent').addEventListener('input', drawSkin);
		field('skinName').addEventListener('input', () => saySkin(''));
		field('skinSave').addEventListener('click', () => { saySkin(''); vscode.postMessage({ command: 'saveSkin', id: skinId, fields: skinFields() }); });
		field('skinCancel').addEventListener('click', closeSkinForm);
		field('skinShow').addEventListener('click', () => vscode.postMessage({ command: 'showSkin', id: skinId }));
		field('skinDelete').addEventListener('click', () => vscode.postMessage({ command: 'deleteSkin', id: skinId }));`;
}
