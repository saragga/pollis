/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The LaTeX document that the Symbols view, the Character Foundry and the Templates page work on, and a new one when
// none is open. A document not saved yet has a file name here too, in the folder it would be saved in, by which the
// structure and the references know it as they know a saved one.

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { rootFile } from './structure';

/** A LaTeX editor and the root file of its document. */
export interface ILatexTarget {
	readonly editor: vscode.TextEditor;
	readonly root: string;
}

/** A document with nothing in it but what it takes to compile, the cursor going in its empty line. */
export const BARE_DOCUMENT = '\\documentclass{pollis}\n\n\\begin{document}\n\n\\end{document}\n';

/** The line of BARE_DOCUMENT its text goes in, from 0. */
const BARE_LINE = 3;

/** The LaTeX document in use: that of the active editor, else of one visible, else of one open in a tab. */
export function latexDocument(): vscode.TextDocument | undefined {
	const editors = [vscode.window.activeTextEditor, ...vscode.window.visibleTextEditors];
	const editor = editors.find(e => e?.document.languageId === 'latex');
	if (editor) {
		return editor.document;
	}
	const tabs = new Set(vscode.window.tabGroups.all.flatMap(group => group.tabs)
		.map(tab => tab.input instanceof vscode.TabInputText ? tab.input.uri.toString() : undefined));
	return vscode.workspace.textDocuments.find(document => document.languageId === 'latex' && tabs.has(document.uri.toString()));
}

/** The folder a new document goes in by default: the first folder of the workspace, else Documents, else the home folder. */
export function defaultFolder(): vscode.Uri {
	const workspace = vscode.workspace.workspaceFolders?.[0]?.uri;
	if (workspace?.scheme === 'file') {
		return workspace;
	}
	const documents = path.join(os.homedir(), 'Documents');
	return vscode.Uri.file(fs.existsSync(documents) ? documents : os.homedir());
}

/** The file name of a document; of one not saved yet, its name (Untitled-1) in the folder it would be saved in. */
export function fileOf(document: vscode.TextDocument): string {
	const file = document.uri.fsPath;
	return document.uri.scheme === 'untitled' && !path.isAbsolute(file) ? path.join(defaultFolder().fsPath, file) : file;
}

/** The document open now whose file name is `file`, saved or not. */
function openDocument(file: string): vscode.TextDocument | undefined {
	return vscode.workspace.textDocuments.find(document => (document.uri.scheme === 'file' || document.uri.scheme === 'untitled') && !document.isClosed && fileOf(document) === file);
}

/** Whether `file` is the name of a document open now that is not saved yet. */
export function isUnsaved(file: string): boolean {
	return openDocument(file)?.isUntitled ?? false;
}

/** The address of `file`: that of its open document, else of the file on the disk. */
export function uriOf(file: string): vscode.Uri {
	return openDocument(file)?.uri ?? vscode.Uri.file(file);
}

/** The document of `file`, opened when it is not open yet. */
export async function openFile(file: string): Promise<vscode.TextDocument> {
	return openDocument(file) ?? vscode.workspace.openTextDocument(vscode.Uri.file(file));
}

/** The text of `file`: from its open document, so that unsaved edits count, else from the disk; undefined when it cannot be read. */
export function readText(file: string): string | undefined {
	const document = openDocument(file);
	if (document) {
		return document.getText();
	}
	try {
		return fs.readFileSync(file, 'utf8');
	} catch {
		return undefined;
	}
}

/** The root file of a document. */
export function rootOf(document: vscode.TextDocument): string {
	return rootFile(fileOf(document), document.getText());
}

/** The LaTeX document in use, shown and given the focus; undefined when none is open. */
export async function openTarget(): Promise<ILatexTarget | undefined> {
	const document = latexDocument();
	if (!document) {
		return undefined;
	}
	const viewColumn = vscode.window.visibleTextEditors.find(editor => editor.document === document)?.viewColumn
		?? vscode.window.tabGroups.all.find(group => group.tabs.some(tab => tab.input instanceof vscode.TabInputText && tab.input.uri.toString() === document.uri.toString()))?.viewColumn;
	const editor = await vscode.window.showTextDocument(document, { viewColumn, preserveFocus: false });
	return { editor, root: rootOf(document) };
}

/** A new document, not saved yet, with BARE_DOCUMENT in it, or `editor` with it when its document is empty; the cursor in its empty line. */
export async function bareTarget(editor?: vscode.TextEditor): Promise<ILatexTarget> {
	if (editor) {
		const all = new vscode.Range(new vscode.Position(0, 0), editor.document.lineAt(editor.document.lineCount - 1).range.end);
		await editor.edit(builder => builder.replace(all, BARE_DOCUMENT));
	} else {
		editor = await vscode.window.showTextDocument(await vscode.workspace.openTextDocument({ language: 'latex', content: BARE_DOCUMENT }));
	}
	const position = new vscode.Position(BARE_LINE, 0);
	editor.selection = new vscode.Selection(position, position);
	return { editor, root: rootOf(editor.document) };
}
