/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Character Foundry of LaTeX Tools: a character of Unicode, given as itself or by its code point, that the font of
// a document lacks, typed from then on as it is. It lists the fonts of Tectonic's bundle that draw it (fontCoverage.ts),
// the font of the document's style and its kind first, and adds to the preamble the font chosen and a \newunicodechar
// line, by which XeTeX sets the character in that font wherever it is typed. The document's characters made so are
// the My Characters group of the Symbols view.

import * as vscode from 'vscode';
import { COVERAGE_FONTS, ICoverageFont } from './fontCoverage';
import { addToPreamble, readPreamble } from './insert';
import { BARE_DOCUMENT, bareTarget, ILatexTarget, openTarget, readText } from './target';

/** The kind of a font of the table, by which the fonts like the document's text are listed first. */
type FontKind = 'serif' | 'sans' | 'phonetic' | 'medieval' | 'math' | 'emoji';

/** The kind of each font of the table. */
const KINDS: Readonly<Record<string, FontKind>> = {
	'SourceSansPro-Regular.otf': 'sans', 'lmroman10-regular.otf': 'serif', 'LibertinusSerif-Regular.otf': 'serif',
	'LibertinusSans-Regular.otf': 'sans', 'NewCM10-Book.otf': 'serif', 'NewCMSans10-Book.otf': 'sans',
	'STIXTwoText-Regular.otf': 'serif', 'NotoSerif-Regular.ttf': 'serif', 'NotoSans-Regular.ttf': 'sans',
	'DejaVuSerif.ttf': 'serif', 'DejaVuSans.ttf': 'sans', 'FreeSerif.otf': 'serif', 'FreeSans.otf': 'sans',
	'EBGaramond-Regular.otf': 'serif', 'FiraSans-Regular.otf': 'sans', 'CharisSIL-Regular.ttf': 'phonetic',
	'GentiumPlus-R.ttf': 'phonetic', 'Andika-Regular.ttf': 'sans', 'Junicode.ttf': 'medieval',
	'STIXTwoMath-Regular.otf': 'math', 'NewCMMath-Book.otf': 'math', 'LibertinusMath-Regular.otf': 'math',
	'latinmodern-math.otf': 'math', 'FiraMath-Regular.otf': 'math', 'NotoEmoji-Regular.ttf': 'emoji',
};

/** The font each style of PollisTeX sets its text in; Latin Modern, fontspec's own, for any other document. */
const TEXT_FONTS: Readonly<Record<string, string>> = {
	pollis: 'SourceSansPro-Regular.otf', classic: 'lmroman10-regular.otf', discreet: 'LibertinusSerif-Regular.otf',
};
const DEFAULT_TEXT_FONT = 'lmroman10-regular.otf';

/** A font of the table with its runs of code points read, [first, last] each. */
interface IReadFont extends ICoverageFont {
	readonly ranges: readonly (readonly [number, number])[];
}

let readFonts: IReadFont[] | undefined;

/** The fonts of the table with their runs read, once. */
function fonts(): IReadFont[] {
	readFonts ??= COVERAGE_FONTS.map(font => {
		const numbers = font.runs.split(',').map(part => parseInt(part, 36));
		const ranges: [number, number][] = [];
		let end = 0;
		for (let i = 0; i + 1 < numbers.length; i += 2) {
			const first = end + numbers[i];
			end = first + numbers[i + 1];
			ranges.push([first, end - 1]);
		}
		return { ...font, ranges };
	});
	return readFonts;
}

/** Whether `font` draws the character `code`. */
function draws(font: IReadFont, code: number): boolean {
	let low = 0;
	let high = font.ranges.length - 1;
	while (low <= high) {
		const middle = (low + high) >> 1;
		const [first, last] = font.ranges[middle];
		if (code < first) {
			high = middle - 1;
		} else if (code > last) {
			low = middle + 1;
		} else {
			return true;
		}
	}
	return false;
}

/** U+XXXX, as Unicode writes a code point. */
export function codePointName(code: number): string {
	return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/** A character given as itself or by its code point (U+A751, A751, 0xA751, \u{A751}, &#xA751;); undefined when it is neither. */
function codePointOf(input: string): number | undefined {
	const text = input.trim();
	const characters = [...text];
	if (characters.length === 1) {
		return text.codePointAt(0);
	}
	const hex = /^(?:U\+|u\+|0x|\\u\{|&#x)?(?<hex>[0-9A-Fa-f]{2,6})(?:\}|;)?$/.exec(text)?.groups?.hex;
	const code = hex === undefined ? undefined : parseInt(hex, 16);
	return code !== undefined && code >= 0x20 && code <= 0x10FFFF && (code < 0xD800 || code > 0xDFFF) ? code : undefined;
}

/** A description of a font of the table, by its kind, naming the style whose text it is. */
function fontDetail(font: ICoverageFont): string {
	const style = Object.entries(TEXT_FONTS).find(([, file]) => file === font.file)?.[0];
	if (style === 'pollis') {
		return vscode.l10n.t("Sans serif: the text of the Pollis style");
	}
	if (style === 'classic') {
		return vscode.l10n.t("Serif: the text of the Classic style");
	}
	if (style === 'discreet') {
		return vscode.l10n.t("Serif: the text of the Discreet style");
	}
	switch (KINDS[font.file]) {
		case 'sans': return vscode.l10n.t("Sans serif");
		case 'phonetic': return vscode.l10n.t("Serif, for phonetics");
		case 'medieval': return vscode.l10n.t("Serif, for medieval texts");
		case 'math': return vscode.l10n.t("Mathematics and symbols");
		case 'emoji': return vscode.l10n.t("Emoji, in black and white");
		default: return vscode.l10n.t("Serif");
	}
}

/** The command of the font family a font is loaded as: \foundry and the letters of its family, as \foundryJunicode. */
function familyCommand(font: ICoverageFont): string {
	return `\\foundry${font.family.replace(/[^A-Za-z]/g, '')}`;
}

/** A character of the document's own, set in a font by \newunicodechar. */
export interface IMyCharacter {
	readonly character: string;
	readonly code: number;
	/** The family of the font it is set in, when the Character Foundry chose it. */
	readonly family?: string;
}

/** The characters of a document's preamble set by \newunicodechar, in their order. */
export function myCharacters(rootText: string | undefined): IMyCharacter[] {
	const preamble = rootText === undefined ? undefined : readPreamble(rootText);
	if (!preamble) {
		return [];
	}
	const families = new Map<string, string>();
	for (const match of preamble.text.matchAll(/\\newfontfamily\s*\\(?<command>foundry[A-Za-z]+)\s*\{(?<file>[^}]+)\}/g)) {
		const font = COVERAGE_FONTS.find(f => f.file === match.groups!.file.trim());
		families.set(match.groups!.command, font?.family ?? match.groups!.file.trim());
	}
	const characters: IMyCharacter[] = [];
	for (const match of preamble.text.matchAll(/\\newunicodechar\s*\{(?<character>[^}]+)\}\s*\{(?<body>.*)\}\s*$/gm)) {
		const character = match.groups!.character.trim();
		const code = character.codePointAt(0);
		if (code !== undefined && [...character].length === 1) {
			const command = /\\(?<command>foundry[A-Za-z]+)/.exec(match.groups!.body)?.groups?.command;
			characters.push({ character, code, family: command ? families.get(command) : undefined });
		}
	}
	return characters;
}

/** Asks for the character: the box, left open so that the keyboard stays with what is asked next, and the code point; undefined when it is closed. */
function askCharacter(): Promise<{ box: vscode.InputBox; code: number } | undefined> {
	const box = vscode.window.createInputBox();
	box.title = vscode.l10n.t("Character Foundry");
	box.prompt = vscode.l10n.t("The character the document's font lacks, or its Unicode code point, such as U+A751");
	box.placeholder = 'U+A751';
	box.ignoreFocusOut = true;
	return new Promise(resolve => {
		box.onDidChangeValue(value => {
			box.validationMessage = !value.trim() || codePointOf(value) !== undefined ? undefined
				: vscode.l10n.t("One character, or a code point such as U+A751, A751 or 0xA751");
		});
		box.onDidAccept(() => {
			const code = codePointOf(box.value);
			if (code !== undefined) {
				resolve({ box, code });
			}
		});
		box.onDidHide(() => {
			resolve(undefined);
			box.dispose();
		});
		box.show();
	});
}

/** Asks for one of `fonts`, the first the one proposed; undefined when the list is closed. */
function askFont<T extends ICoverageFont>(fonts: readonly T[], character: string, name: string): Promise<T | undefined> {
	const list = vscode.window.createQuickPick<vscode.QuickPickItem & { font: T }>();
	list.title = vscode.l10n.t("Character Foundry: the Font of {0} {1}", name, character);
	list.placeholder = vscode.l10n.t("{0} fonts of Tectonic draw {1}: choose the one it is set in", fonts.length, name);
	list.matchOnDescription = true;
	list.ignoreFocusOut = true;
	list.items = fonts.map(font => ({ label: font.family, description: font.file, detail: fontDetail(font), font }));
	return new Promise(resolve => {
		list.onDidAccept(() => {
			resolve(list.activeItems[0]?.font);
			list.hide();
		});
		list.onDidHide(() => {
			resolve(undefined);
			list.dispose();
		});
		list.show();
	});
}

/**
 * The Character Foundry: asks for a character, the font to set it in among those that draw it, and adds them to the
 * preamble of the LaTeX document in use; then puts the character at its cursor. With no document open, or an empty one,
 * they go in a new document, made once the font is chosen.
 */
export async function characterFoundry(): Promise<boolean> {
	const target = await openTarget();
	const bare = !target || !target.editor.document.getText().trim();
	const place = async (): Promise<ILatexTarget> => bare ? bareTarget(target?.editor) : target;
	const asked = await askCharacter();
	if (!asked) {
		return false;
	}
	const { box, code } = asked;
	const character = String.fromCodePoint(code);
	const name = codePointName(code);
	const rootText = bare ? BARE_DOCUMENT : readText(target.root);
	const preamble = rootText === undefined ? undefined : readPreamble(rootText);
	if (preamble && myCharacters(rootText).some(c => c.code === code)) {
		box.hide();
		void vscode.window.showInformationMessage(vscode.l10n.t("The document already sets {0} in a font of its own: type it as it is.", name));
		await (await place()).editor.insertSnippet(new vscode.SnippetString().appendText(character));
		return false;
	}

	const candidates = fonts().filter(font => draws(font, code));
	if (!candidates.length) {
		box.hide();
		void vscode.window.showInformationMessage(vscode.l10n.t("None of the {0} fonts of Tectonic that the Character Foundry knows draws {1}.", COVERAGE_FONTS.length, name));
		return false;
	}

	// The font of the document's text first, then those of its kind, then the others in the table's order
	const documentClass = preamble && /\\documentclass\s*(\[(?<options>[^\]]*)\])?\s*\{(?<name>[^}]*)\}/.exec(preamble.text);
	const pollisClass = documentClass?.groups && ['pollis', 'pollisslides'].includes(documentClass.groups.name.trim());
	const style = pollisClass ? /(?:^|,)\s*style\s*=\s*(?<style>[A-Za-z]+)/.exec(documentClass.groups!.options ?? '')?.groups?.style ?? 'pollis' : undefined;
	const ownMainFont = !!preamble && /\\setmainfont/.test(preamble.text);
	const textFont = (style && TEXT_FONTS[style]) || DEFAULT_TEXT_FONT;
	if (!ownMainFont && candidates.some(font => font.file === textFont)) {
		box.hide();
		void vscode.window.showInformationMessage(vscode.l10n.t("The font of the document's text draws {0}: type it as it is.", name));
		await (await place()).editor.insertSnippet(new vscode.SnippetString().appendText(character));
		return false;
	}
	const kind = KINDS[textFont];
	const rank = (font: IReadFont) => font.file === textFont ? 0 : KINDS[font.file] === kind ? 1 : 2;
	const ordered = [...candidates].sort((a, b) => rank(a) - rank(b));
	const picked = await askFont(ordered, character, name);
	if (!picked) {
		return false;
	}

	const command = familyCommand(picked);
	const lines: string[] = [];
	if (!preamble?.loaded.has('newunicodechar')) {
		lines.push('\\usepackage{newunicodechar}');
	}
	if (!preamble?.loaded.has('fontspec')) {
		lines.push('\\usepackage{fontspec}');
	}
	if (!preamble || !new RegExp(`\\\\newfontfamily\\s*\\${command}(?![A-Za-z])`).test(preamble.text)) {
		lines.push(`\\newfontfamily${command}{${picked.file}}`);
	}
	lines.push(`\\newunicodechar{${character}}{{${command}\\symbol{"${code.toString(16).toUpperCase()}}}}`);
	const { editor, root } = await place();
	await addToPreamble(editor, root, preamble, lines);
	await editor.insertSnippet(new vscode.SnippetString().appendText(character), editor.selections, { undoStopBefore: false, undoStopAfter: true });
	return true;
}
