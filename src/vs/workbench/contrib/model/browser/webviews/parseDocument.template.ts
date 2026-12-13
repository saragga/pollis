/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IScaffoldPanelData } from '../common/model.types.js';
import { buildScaffoldHtml } from './scaffoldParts.js';

/** The page of Parse a Document, from `data`: its TOML's (parseDocument.toml). */
export function getParseDocumentHtml(data: IScaffoldPanelData): string {
	return buildScaffoldHtml('parseDocument', data, { title: 'Parse a Document', defaultModel: '' });
}
