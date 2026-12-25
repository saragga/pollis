/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';

/** The one row of a view with nothing to list, which says so in the muted colour of descriptions. */
export function mutedRow(text: string): vscode.TreeItem {
	const item = new vscode.TreeItem('');
	item.description = text;
	item.tooltip = text;
	return item;
}
