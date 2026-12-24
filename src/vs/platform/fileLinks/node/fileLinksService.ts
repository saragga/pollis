/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { dirname } from '../../../base/common/path.js';
import { URI } from '../../../base/common/uri.js';
import { IFileLinksService } from '../common/fileLinks.js';

export class FileLinksService implements IFileLinksService {

	declare readonly _serviceBrand: undefined;

	async linkFile(target: URI, link: URI): Promise<void> {
		const there = await fs.lstat(link.fsPath).catch(() => undefined);
		if (there && !there.isSymbolicLink()) {
			throw new Error(`${link.fsPath} is there already, and is not a link.`);
		}
		if (there) {
			if (await fs.readlink(link.fsPath) === target.fsPath) {
				return;
			}
			await fs.unlink(link.fsPath);
		}
		await fs.mkdir(dirname(link.fsPath), { recursive: true });
		await fs.symlink(target.fsPath, link.fsPath, 'file');
	}
}
