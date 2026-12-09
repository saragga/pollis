/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { joinPath } from '../../../../base/common/resources.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { findPollisCabinet } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';

// Spreadsheets (Compose), whose page Create a Julia Excel Add-On is the panel excelSetup.toml: here the command of its button
// Edit Startup File, in Step 2.

export const EDIT_EXCEL_STARTUP_COMMAND_ID = 'pollis.excel.editStartupFile';

registerAction2(class extends Action2 {
	constructor() {
		super({ id: EDIT_EXCEL_STARTUP_COMMAND_ID, title: localize2('excelLab.editStartup', "Edit Startup File"), category: localize2('excelLab.category', "Spreadsheets"), f1: true });
	}
	/**
	 * Opens the startup file of Pollis in Excel in the editor: startup.jl in the folder excel of the Pollis Cabinet, else
	 * of ~/.pollis, where Step 2 of Create a Julia Excel Add-On reads it (from POLLIS_CABINET in the Julia REPL). PollisSpreadsheets writes it
	 * the first time the server starts, so until then this says to start it.
	 */
	async run(accessor: ServicesAccessor): Promise<void> {
		const contextService = accessor.get(IWorkspaceContextService);
		const fileService = accessor.get(IFileService);
		const configurationService = accessor.get(IConfigurationService);
		const pathService = accessor.get(IPathService);
		const editorService = accessor.get(IEditorService);
		const notificationService = accessor.get(INotificationService);
		const cabinet = await findPollisCabinet(contextService, fileService, configurationService);
		const root = cabinet ?? joinPath(await pathService.userHome({ preferLocal: true }), '.pollis');
		const file = joinPath(root, 'excel', 'startup.jl');
		if (!await fileService.exists(file)) {
			notificationService.info(localize('excelLab.noStartup', "The startup file is written the first time the server starts: run Step 2 of Create a Julia Excel Add-On, then Edit Startup File."));
			return;
		}
		await editorService.openEditor({ resource: file });
	}
});
