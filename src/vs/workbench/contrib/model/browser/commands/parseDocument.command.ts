/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { IScaffoldPanel } from './scaffold.command.js';
import { openWithPortedModels } from './transcription.command.js';
import { PARSEDOCUMENT_METADATA } from '../webviews/parseDocument.data.js';
import { getParseDocumentHtml } from '../webviews/parseDocument.template.js';

/** The command that opens Parse a Document, from Explore > Automatic Text Transcription > Parse a Document.... */
export const PARSE_DOCUMENT_COMMAND_ID = 'pollis.parseDocument';

/** Parse a Document, from Explore > Automatic Text Transcription: pages read region by region and written as Markdown, with Seshat.jl in the Julia REPL. */
const PARSE_DOCUMENT_PANEL: IScaffoldPanel = {
	id: 'parseDocument',
	viewType: 'pollis.parseDocument',
	title: 'Parse a Document',
	data: PARSEDOCUMENT_METADATA.parseDocument,
	html: () => getParseDocumentHtml(PARSEDOCUMENT_METADATA.parseDocument),
};

/**
 * Open Parse a Document with the choices of Step 2.1 made from PollisATR: PP-DocLayoutV4 and the models fine-tuned from
 * it; with some of its inputs set, by their ids, when given.
 */
export function openParseDocument(accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>): Promise<void> {
	return openWithPortedModels(accessor, PARSE_DOCUMENT_PANEL, getParseDocumentHtml, { layoutModel: 'layout' }, inputs);
}
