/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../base/common/lifecycle.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';

/**
 * The indent of a tree whose rows begin with their icon, as the SQL Workspace's and the Julia Workspace's do: the
 * chevron of a row starts under the icon of the row above it, a level up. A row's icon starts 22 pixels after its
 * chevron's box (16 of the box, 6 of its padding), and the chevron's mark 3 pixels into its box, moved right 3 more.
 */
const ICON_ALIGNED_INDENT = 16;

/** The views of extensions whose trees are indented so, by id: the Julia Workspace. */
export const ICON_ALIGNED_TREE_VIEWS: ReadonlySet<string> = new Set(['REPLVariables']);

/**
 * Indents `tree` so that the chevron of each row starts under the icon of its parent's row, and keeps it so when
 * the setting of the indent of trees changes, which sets every tree's.
 */
export function alignTreeIndentToIcons(tree: { updateOptions(options: { readonly indent?: number }): void }, configurationService: IConfigurationService): IDisposable {
	tree.updateOptions({ indent: ICON_ALIGNED_INDENT });
	// After the tree's own listener, which sets the indent of the setting
	return configurationService.onDidChangeConfiguration(e => {
		if (e.affectsConfiguration('workbench.tree.indent')) {
			tree.updateOptions({ indent: ICON_ALIGNED_INDENT });
		}
	});
}
