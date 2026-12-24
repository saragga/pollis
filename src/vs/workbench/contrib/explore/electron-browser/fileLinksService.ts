/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { FILE_LINKS_CHANNEL, IFileLinksService } from '../../../../platform/fileLinks/common/fileLinks.js';
import { registerMainProcessRemoteService } from '../../../../platform/ipc/electron-browser/services.js';

// The links to the pages of Famous Documents (../browser/famousDocumentsPage.ts), made by the main process.
registerMainProcessRemoteService(IFileLinksService, FILE_LINKS_CHANNEL);
