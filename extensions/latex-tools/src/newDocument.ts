/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// What the Templates page offers and does (templatesPage.ts): the kinds of document, the styles and the citation styles
// with their names; the template chosen written in a folder, never over a file, and opened; and the citation style of
// the document in use changed.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { latexDocument, openFile, rootOf } from './target';
import { CITATION_STYLES, citationsEdit, citationsOf, DOCUMENT_KINDS, DocumentKind, ITemplateChoice, stylesOf, templateFiles } from './templates';

/** A choice of the page: its name in PollisTeX, and its label and what it is for the reader. */
export interface INamed<T extends string = string> {
	readonly id: T;
	readonly label: string;
	readonly detail: string;
}

/** A kind of document, with its styles. */
export interface IDocumentKind extends INamed<DocumentKind> {
	readonly styles: readonly INamed[];
}

/** The kinds of document, in the order of DOCUMENT_KINDS. */
export function documentKinds(): IDocumentKind[] {
	const kinds: Record<DocumentKind, [string, string]> = {
		article: [vscode.l10n.t("Article"), vscode.l10n.t("Sections, mathematics, a figure, a table, a citation and the list of references")],
		report: [vscode.l10n.t("Report"), vscode.l10n.t("An article's parts in chapters, with a Contents of its own page")],
		book: [vscode.l10n.t("Book"), vscode.l10n.t("Front matter numbered i, ii, parts, chapters, an appendix and the references")],
		thesis: [vscode.l10n.t("Thesis"), vscode.l10n.t("A title page with the degree and the supervisor, a declaration, an abstract, acknowledgements and chapters")],
		slides: [vscode.l10n.t("Slides"), vscode.l10n.t("A title slide, slides of text, mathematics and a figure, and the references")],
		beamer: [vscode.l10n.t("Beamer"), vscode.l10n.t("The same slides in a theme of Beamer's own")],
	};
	return DOCUMENT_KINDS.map(id => ({ id, label: kinds[id][0], detail: kinds[id][1], styles: documentStyles(id) }));
}

/** The styles of a document of `kind`: those of PollisTeX, as styles/styles.toml describes them, or themes of Beamer. */
function documentStyles(kind: DocumentKind): INamed[] {
	const descriptions: Record<string, [string, string]> = {
		pollis: [vscode.l10n.t("Pollis"), vscode.l10n.t("The look of the Pollis vignettes: Source Sans Pro on one column, headings in navy with amber numbers")],
		classic: [vscode.l10n.t("Classical"), vscode.l10n.t("The classic LaTeX textbook: Latin Modern on one centred column, numbered headings in bold")],
		simple: [vscode.l10n.t("Simple"), vscode.l10n.t("A quiet, modern look: Libertinus, wide margins, headings in Source Sans Pro")],
		default: [vscode.l10n.t("Default"), vscode.l10n.t("Beamer's own look: a white ground, titles in blue and no bars")],
		Madrid: [vscode.l10n.t("Madrid"), vscode.l10n.t("Blue bars, with the title above, and the author, the talk, the date and the page below")],
		metropolis: [vscode.l10n.t("Metropolis"), vscode.l10n.t("Modern and plain: a dark bar for the title and a thin orange line")],
	};
	return stylesOf(kind).map(id => ({ id, label: descriptions[id][0], detail: descriptions[id][1] }));
}

/** The citation styles of PollisTeX, as styles/citations.toml describes them. */
export function citationStyles(): INamed[] {
	const descriptions: Record<string, [string, string]> = {
		aer: [vscode.l10n.t("American Economic Review"), vscode.l10n.t("Author and year")],
		apa: [vscode.l10n.t("APA, 7th edition"), vscode.l10n.t("Author and year")],
		chicago: [vscode.l10n.t("Chicago, author-date"), vscode.l10n.t("Author and year, with no comma")],
		econometrica: [vscode.l10n.t("Econometrica"), vscode.l10n.t("Author and year, the names in small capitals")],
		ieee: [vscode.l10n.t("IEEE, numbered"), vscode.l10n.t("Numbered in the order cited: [1]")],
		jf: [vscode.l10n.t("The Journal of Finance"), vscode.l10n.t("Author and year")],
		jfe: [vscode.l10n.t("Journal of Financial Economics"), vscode.l10n.t("Author and year")],
		nature: [vscode.l10n.t("Nature"), vscode.l10n.t("Numbered in the order cited, the numbers raised")],
		pollis: [vscode.l10n.t("Pollis"), vscode.l10n.t("Author and year, as the Pollis vignettes cite")],
	};
	return CITATION_STYLES.map(id => ({ id, label: descriptions[id][0], detail: descriptions[id][1] }));
}

/** Why `name` cannot name the files of a document; undefined when it can. */
export function nameProblem(name: string): string | undefined {
	return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name) ? undefined : vscode.l10n.t("The name of the files takes letters, digits, - and _ only, without spaces.");
}

/** Writes the template of `choice` in `folder` and opens it; gives what stopped it, when a file of its is there already. */
export async function createDocument(choice: ITemplateChoice, folder: string): Promise<string | undefined> {
	const files = templateFiles(choice);
	const taken = files.filter(file => fs.existsSync(path.join(folder, file.path))).map(file => file.path);
	if (taken.length) {
		return vscode.l10n.t("{0} already has {1}: choose another folder or name.", folder, taken.join(', '));
	}
	for (const file of files) {
		const target = path.join(folder, file.path);
		await fs.promises.mkdir(path.dirname(target), { recursive: true });
		await fs.promises.writeFile(target, file.text, 'utf8');
	}
	await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(path.join(folder, files[0].path))));
	return undefined;
}

/** The document in use, as the page names it, and its citation style: undefined when it has none of PollisTeX's. */
export interface IDocumentInUse {
	readonly name: string;
	readonly citations?: string;
}

/** The root file of the document in use, opened; undefined when no LaTeX document is open. */
async function rootDocument(): Promise<vscode.TextDocument | undefined> {
	const document = latexDocument();
	if (!document) {
		return undefined;
	}
	try {
		return await openFile(rootOf(document));
	} catch {
		// It names a root that is not there
		return document;
	}
}

/** The document in use; undefined when none is open. */
export async function documentInUse(): Promise<IDocumentInUse | undefined> {
	const document = await rootDocument();
	return document && { name: path.basename(document.uri.fsPath), citations: citationsOf(document.getText()) };
}

/** Gives the document in use the citation style `citations`, an edit that Undo takes back; gives what stopped it. */
export async function setCitations(citations: string): Promise<string | undefined> {
	const document = await rootDocument();
	if (!document) {
		return vscode.l10n.t("No LaTeX document is open.");
	}
	const change = citationsEdit(document.getText(), citations);
	if (!change) {
		return vscode.l10n.t("{0} is not a document of PollisTeX: its class is not pollis or pollisslides, which have the citation styles, and it reads none of them.", path.basename(document.uri.fsPath));
	}
	const edit = new vscode.WorkspaceEdit();
	edit.replace(document.uri, new vscode.Range(document.positionAt(change.offset), document.positionAt(change.offset + change.length)), change.text);
	await vscode.workspace.applyEdit(edit);
	return undefined;
}
