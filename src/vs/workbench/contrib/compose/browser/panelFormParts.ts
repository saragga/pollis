/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// What the two forms of Panel Templates share, that of a template (panelTemplateForm.ts) and that of a skin
// (panelSkinForm.ts).

import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';

/** A row of a form: its label and its control. */
export function formRowHtml(id: string, label: string, control: string): string {
	return `<label class="formLabel" for="${id}" id="${id}Label">${htmlEsc(label)}</label>${control}`;
}

/** A list of a form, `options` its values with their names. */
export function formSelectHtml(id: string, options: readonly (readonly [string, string])[] = []): string {
	return `<select id="${id}">${options.map(([value, name]) => `<option value="${value}">${htmlEsc(name)}</option>`).join('')}</select>`;
}
