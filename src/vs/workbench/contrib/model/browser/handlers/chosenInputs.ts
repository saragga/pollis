/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The values chosen in the inputs of each open panel, as its page tells them whenever one changes, which Save Panel As
// writes in the panel's TOML.

import { WebviewInput } from '../../../webviewPanel/browser/webviewEditorInput.js';
import { IChosenInputs } from '../common/panelUserCode.js';

/** What a page sends when the values chosen in its inputs, or the tab shown, change: all of them, null for a field left empty. */
export interface IChosenInputsMessage {
	readonly command: 'chosenInputs';
	readonly model?: unknown;
	readonly values?: unknown;
}

const chosenInputs = new WeakMap<WebviewInput, IChosenInputs>();

/** Keeps the values `message` tells of the panel in the tab `input`, in place of those it told before. */
export function keepChosenInputs(input: WebviewInput, message: IChosenInputsMessage): void {
	const values = typeof message.values === 'object' && message.values !== null ? Object.entries(message.values) : [];
	chosenInputs.set(input, {
		...(typeof message.model === 'string' && message.model ? { model: message.model } : {}),
		values: new Map(values.filter((entry): entry is [string, string | null] => typeof entry[1] === 'string' || entry[1] === null)),
	});
}

/** The values chosen in the inputs of the panel in the tab `input`, when there are some. */
export function chosenInputsOf(input: WebviewInput): IChosenInputs | undefined {
	const chosen = chosenInputs.get(input);
	return chosen?.values.size ? chosen : undefined;
}
