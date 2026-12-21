/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// New LaTeX Document: asks for the kind of document (unless File > New LaTeX Document or the Commands view gave it),
// its style and citation style, the folder and the name of its files, writes the template (templates.ts) there, never
// over a file, and opens it. An empty document is an untitled editor in LaTeX.

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { CITATION_STYLES, DOCUMENT_KINDS, DocumentKind, STYLES, templateFiles } from './templates';

/** An item of a picker with the value it stands for. */
interface IValueItem<T> extends vscode.QuickPickItem {
	readonly value: T;
}

/** The command of Pollis that opens an empty document, an untitled editor in LaTeX. */
const EMPTY_DOCUMENT_COMMAND = 'pollis.action.newTexFile';

/** The kinds of document, as the picker shows them: an empty document, then the templates. */
function kindItems(): IValueItem<DocumentKind | 'empty'>[] {
	const details: Record<DocumentKind, string> = {
		article: vscode.l10n.t("Sections, mathematics, a figure, a table, a citation and the list of references"),
		report: vscode.l10n.t("An article's parts in chapters, with a Contents of its own page"),
		book: vscode.l10n.t("Front matter numbered i, ii, parts, chapters, an appendix and the references"),
		thesis: vscode.l10n.t("A title page with the degree and the supervisor, a declaration, an abstract, acknowledgements and chapters"),
		slides: vscode.l10n.t("A title slide, slides of text, mathematics and a figure, and the references"),
	};
	const labels: Record<DocumentKind, string> = {
		article: vscode.l10n.t("Article"),
		report: vscode.l10n.t("Report"),
		book: vscode.l10n.t("Book"),
		thesis: vscode.l10n.t("Thesis"),
		slides: vscode.l10n.t("Slides"),
	};
	return [
		{ value: 'empty', label: vscode.l10n.t("Empty Document"), detail: vscode.l10n.t("An untitled editor in LaTeX, with nothing in it") },
		...DOCUMENT_KINDS.map(value => ({ value, label: labels[value], detail: details[value] })),
	];
}

/** The kinds of document as File > New LaTeX Document lists them, each with its command: Empty Document, Article... */
export function newDocumentChoices(): { label: string; detail: string; command: string }[] {
	return kindItems().map(item => item.value === 'empty'
		? { label: item.label, detail: item.detail ?? '', command: EMPTY_DOCUMENT_COMMAND }
		: { label: `${item.label}...`, detail: item.detail ?? '', command: `pollis.latex.new${item.value[0].toUpperCase()}${item.value.slice(1)}` });
}

/** The styles of PollisTeX, as styles/styles.toml describes them. */
function styleItems(): IValueItem<string>[] {
	const descriptions: Record<string, [string, string]> = {
		pollis: [vscode.l10n.t("Pollis"), vscode.l10n.t("The look of the Pollis vignettes: Source Sans Pro on one column, headings in navy with amber numbers")],
		classic: [vscode.l10n.t("Classic"), vscode.l10n.t("The classic LaTeX textbook: Latin Modern on one centred column, numbered headings in bold")],
		discreet: [vscode.l10n.t("Discreet"), vscode.l10n.t("A quiet, modern look: Libertinus, wide margins, headings in Source Sans Pro")],
	};
	return STYLES.map(value => ({ value, label: descriptions[value][0], detail: descriptions[value][1] }));
}

/** The citation styles of PollisTeX, as styles/citations.toml describes them. */
function citationItems(): IValueItem<string>[] {
	const descriptions: Record<string, [string, string]> = {
		pollis: [vscode.l10n.t("Pollis"), vscode.l10n.t("Author and year, as the Pollis vignettes cite")],
		aer: [vscode.l10n.t("American Economic Review"), vscode.l10n.t("Author and year")],
		apa: [vscode.l10n.t("APA, 7th edition"), vscode.l10n.t("Author and year")],
		chicago: [vscode.l10n.t("Chicago, author-date"), vscode.l10n.t("Author and year, with no comma")],
		econometrica: [vscode.l10n.t("Econometrica"), vscode.l10n.t("Author and year, the names in small capitals")],
		ieee: [vscode.l10n.t("IEEE, numbered"), vscode.l10n.t("Numbered in the order cited: [1]")],
		jf: [vscode.l10n.t("The Journal of Finance"), vscode.l10n.t("Author and year")],
		jfe: [vscode.l10n.t("Journal of Financial Economics"), vscode.l10n.t("Author and year")],
	};
	return CITATION_STYLES.map(value => ({ value, label: descriptions[value][0], description: value, detail: descriptions[value][1] }));
}

/**
 * The example of a style that PollisTeX's vignette typesets (vignette/resources/gallery/example-NAME.pdf, or
 * slides-NAME.pdf), in the newest copy of PollisTeX in the Julia depot; undefined when there is none.
 */
function exampleOf(style: string, kind: DocumentKind): string | undefined {
	const depot = (process.env.JULIA_DEPOT_PATH ?? '').split(path.delimiter).find(folder => folder) ?? path.join(os.homedir(), '.julia');
	const packages = path.join(depot, 'packages', 'PollisTeX');
	const name = `${kind === 'slides' ? 'slides' : 'example'}-${style}.pdf`;
	let best: { file: string; time: number } | undefined;
	try {
		for (const copy of fs.readdirSync(packages)) {
			const file = path.join(packages, copy, 'vignette', 'resources', 'gallery', name);
			if (fs.existsSync(file)) {
				const time = fs.statSync(path.join(packages, copy)).mtimeMs;
				if (!best || time > best.time) {
					best = { file, time };
				}
			}
		}
	} catch {
		return undefined;
	}
	return best?.file;
}

/** The kind of document as the titles of the pickers name it: LaTeX Article, LaTeX Report... */
function kindTitle(kind: DocumentKind): string {
	const titles: Record<DocumentKind, string> = {
		article: vscode.l10n.t("LaTeX Article"),
		report: vscode.l10n.t("LaTeX Report"),
		book: vscode.l10n.t("LaTeX Book"),
		thesis: vscode.l10n.t("LaTeX Thesis"),
		slides: vscode.l10n.t("LaTeX Slides"),
	};
	return titles[kind];
}

/** Asks for one of `items`; undefined when the picker is closed. A style's item may show its example beside. */
function pick<T>(items: IValueItem<T>[], title: string, step: number, steps: number, example?: (value: T) => string | undefined): Promise<T | undefined> {
	return new Promise(resolve => {
		const picker = vscode.window.createQuickPick<IValueItem<T>>();
		const show: vscode.QuickInputButton = { iconPath: new vscode.ThemeIcon('eye'), tooltip: vscode.l10n.t("Show an Example") };
		picker.title = title;
		picker.step = step;
		picker.totalSteps = steps;
		picker.matchOnDetail = true;
		picker.ignoreFocusOut = !!example;
		picker.items = items.map(item => example?.(item.value) ? { ...item, buttons: [show] } : item);
		let done = false;
		const finish = (value: T | undefined) => {
			if (!done) {
				done = true;
				resolve(value);
				picker.dispose();
			}
		};
		picker.onDidAccept(() => finish(picker.selectedItems[0]?.value));
		picker.onDidHide(() => finish(undefined));
		picker.onDidTriggerItemButton(event => {
			const file = example?.(event.item.value);
			if (file) {
				void vscode.commands.executeCommand('pollis.pdfViewer.open', vscode.Uri.file(file), { toSide: true });
			}
		});
		picker.show();
	});
}

/** The folder a new document goes in by default: the first folder of the workspace, else Documents, else the home folder. */
function defaultFolder(): vscode.Uri {
	const workspace = vscode.workspace.workspaceFolders?.[0]?.uri;
	if (workspace?.scheme === 'file') {
		return workspace;
	}
	const documents = path.join(os.homedir(), 'Documents');
	return vscode.Uri.file(fs.existsSync(documents) ? documents : os.homedir());
}

/** New LaTeX Document: the template of `given`, or of the kind asked for, written in the folder chosen and opened. */
export async function newDocument(given?: DocumentKind): Promise<void> {
	const steps = given ? 3 : 4;
	const first = given ?? await pick(kindItems(), vscode.l10n.t("New LaTeX Document: the Kind of Document"), 1, steps);
	if (!first) {
		return;
	}
	if (first === 'empty') {
		await vscode.commands.executeCommand(EMPTY_DOCUMENT_COMMAND);
		return;
	}
	const kind = first;
	const step = given ? 0 : 1;
	const style = await pick(styleItems(), vscode.l10n.t("New {0}: the Style", kindTitle(kind)), step + 1, steps, value => exampleOf(value, kind));
	if (!style) {
		return;
	}
	const citations = await pick(citationItems(), vscode.l10n.t("New {0}: the Citation Style", kindTitle(kind)), step + 2, steps);
	if (!citations) {
		return;
	}
	const folders = await vscode.window.showOpenDialog({
		title: vscode.l10n.t("The Folder of the New Document"),
		canSelectFiles: false,
		canSelectFolders: true,
		canSelectMany: false,
		openLabel: vscode.l10n.t("Create Here"),
		defaultUri: defaultFolder(),
	});
	const folder = folders?.[0];
	if (!folder) {
		return;
	}
	const name = await vscode.window.showInputBox({
		title: vscode.l10n.t("New {0}: the Name of Its Files", kindTitle(kind)),
		prompt: vscode.l10n.t("The document is NAME.tex and its bibliography NAME.bib"),
		value: 'main',
		validateInput: value => /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value) ? undefined : vscode.l10n.t("Letters, digits, - and _ only, without spaces"),
	});
	if (!name) {
		return;
	}
	const files = templateFiles({ kind, style, citations, name });
	const taken = files.filter(file => fs.existsSync(path.join(folder.fsPath, file.path))).map(file => file.path);
	if (taken.length) {
		void vscode.window.showErrorMessage(vscode.l10n.t("{0} already has {1}: choose another folder or name.", folder.fsPath, taken.join(', ')));
		return;
	}
	for (const file of files) {
		const target = path.join(folder.fsPath, file.path);
		await fs.promises.mkdir(path.dirname(target), { recursive: true });
		await fs.promises.writeFile(target, file.text, 'utf8');
	}
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(path.join(folder.fsPath, files[0].path)));
	await vscode.window.showTextDocument(document);
}
