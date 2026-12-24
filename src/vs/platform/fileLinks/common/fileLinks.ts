/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { URI } from '../../../base/common/uri.js';
import { createDecorator } from '../../instantiation/common/instantiation.js';

// Pollis: links to files, which IFileService does not make, made in the main process (../node/fileLinksService.ts).

export const IFileLinksService = createDecorator<IFileLinksService>('fileLinksService');

export const FILE_LINKS_CHANNEL = 'fileLinks';

export interface IFileLinksService {
	readonly _serviceBrand: undefined;

	/**
	 * Makes `link` a symbolic link to the file `target`, making its folder when it is not there. A link there already is
	 * made again when it leads elsewhere; a file or folder there is left as it is, and is an error. Rejects where links
	 * are not allowed, as in Windows without its Developer Mode.
	 */
	linkFile(target: URI, link: URI): Promise<void>;
}
