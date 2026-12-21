/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CommandsRegistry } from '../../../../../platform/commands/common/commands.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IUntitledTextResourceEditorInput } from '../../../../common/editor.js';

/**
 * Registers `pollis.action.newJuliaFile`, New Julia Script, internal to Pollis so that it does not depend on the Julia
 * extension: a new untitled editor in Julia (the `julia` language of the bundled Julia grammar). Its menu items are
 * in the list of new files of welcomeViews/common/newFile.contribution.ts.
 */
export function registerNewJuliaFileCommand(): void {
	CommandsRegistry.registerCommand('pollis.action.newJuliaFile', async (accessor: ServicesAccessor) => {
		const editorService = accessor.get(IEditorService);
		const input: IUntitledTextResourceEditorInput = { resource: undefined, languageId: 'julia' };
		await editorService.openEditor(input);
	});
}
