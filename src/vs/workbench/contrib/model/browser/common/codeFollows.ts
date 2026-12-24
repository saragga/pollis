/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Which code of a panel follows which: after a change of an input, a live box runs again only when its own code has
// changed, or the code that makes a name it uses, as a cell of Pluto does.
//
// Read from the text, as Julia is not running yet, and on the side of too many: a piece said to follow another without
// using it only runs once more than it has to; one that uses it and is not said to would show an old result.

import { NAME, servesAny } from './plutoNotebook.js';

/** A piece of the code of a panel. */
export interface ICodePiece {
	readonly key: string;
	readonly code: string;
	/** Its language, Julia unless one is given. */
	readonly language?: string;
	/** Its place among the pieces in the order in which they run. */
	readonly order: number;
	/** Whether it is a step's own code, which the code after it uses, not an action of the step, which follows it. */
	readonly own: boolean;
}

/** Words of Julia that are no names. */
const KEYWORDS = new Set(['abstract', 'baremodule', 'begin', 'catch', 'const', 'do', 'else', 'elseif', 'end', 'export', 'finally', 'for', 'function', 'global', 'if', 'import', 'in', 'let', 'local', 'macro', 'module', 'mutable', 'primitive', 'quote', 'return', 'struct', 'try', 'type', 'using', 'where', 'while']);

/** What draws on the current plot, with an exclamation mark, and changes none of the values it draws. */
const DRAWS = '(?:plot|scatter|lines|scatterlines|hline|vline|hlines|vlines|hspan|vspan|abline|ablines|title|xlabel|ylabel|zlabel|xlims|ylims|zlims|xticks|yticks|xaxis|yaxis|xgrid|ygrid|annotate|histogram|histogram2d|stephist|density|bar|barplot|heatmap|contour|contourf|surface|wireframe|quiver|arrows|band|text|boxplot|violin|errorbars|rangebars|stem|stairs|poly|axislegend|colsize|rowsize)';

/** Macros that make no name of their own: the code after them is as any other. */
const PLAIN_MACROS = /@(?:time|timed|elapsed|allocated|btime|benchmark|show|assert|info|warn|debug|views?|inbounds|simd|fastmath|df|\.)(?![\p{L}\p{N}_])|@\./gu;

/** The code without its comments, placeholders and characters in quotes, and with its strings empty. */
function bareCode(code: string): string {
	return code
		.replace(/\{\{[^}]*\}\}/g, ' 0 ')
		.replace(/"""[\s\S]*?"""|"(?:[^"\\]|\\.)*"|#=[\s\S]*?=#|#.*$/gm, text => text.startsWith('#') ? ' ' : '""')
		.replace(/'(?:[^'\\\n]|\\.)'/g, ' ');
}

/** The names of `text` that are not those of the functions it calls. */
function namesIn(text: string): string[] {
	return [...text.matchAll(NAME)].filter(name => !KEYWORDS.has(name[0]) && !/^\.?\(/.test(text.slice(name.index + name[0].length))).map(name => name[0]);
}

/** The names whose values the code gives or changes. */
function namesChanged(code: string): Set<string> {
	const names = new Set<string>();
	const add = (text: string) => namesIn(text).forEach(name => names.add(name));
	const bare = bareCode(code).replace(PLAIN_MACROS, ' ');
	for (const line of bare.split('\n')) {
		// A macro may give any name after it a value, and a function with an exclamation mark changes what it is given
		if (/@\p{L}/u.test(line) || [...line.matchAll(/(?<name>[\p{L}_][\p{L}\p{N}_]*)!\.?\(/gu)].some(call => !new RegExp(`^${DRAWS}$`).test(call.groups!.name))) {
			add(line);
		}
	}
	// What is between brackets gives no name a value, but for (a, b) = ...
	let statements = bare.replace(/^(?<indent>\s*)\((?<names>[^()]*)\)\s*=(?!=)/gm, '$<indent>$<names> =').replace(/::\s*[\w.]+/g, ' ');
	for (let inner = ''; inner !== statements;) {
		inner = statements;
		statements = statements.replace(/\([^()[\]{}]*\)|\[[^()[\]{}]*\]|\{[^()[\]{}]*\}/g, '');
	}
	for (const line of statements.split('\n')) {
		if (/^\s*(?:function|macro|struct|mutable|abstract|primitive|module|const|global)\b/.test(line)) {
			add(line.split('=')[0]);
		}
		for (const given of line.matchAll(/(?<left>[^=;]*?)(?<![!<>=])=(?![=>])/g)) {
			add(given.groups!.left);
		}
	}
	return names;
}

/** Whether what the code does may change the result of any code after it, by no name: it writes a file, sets a seed or the look of the plots, or makes code. Loading a package does not: it gives the same each time. */
function changesAny(code: string): boolean {
	const bare = bareCode(code).replace(/(?<=^|;)\s*(?:using|import)\s[^;\n]*/gm, '');
	return servesAny(bare) || /\b(?:seed!|theme|default|gr|plotly|plotlyjs|pythonplot|unicodeplots|activate!?|set_theme!|update_theme!|\w*write\w*|open|save\w*|download|serialize|cd|mv|cp|rm|mkpath|mkdir|touch|run)\(|\bopen\b.*\bdo\b/.test(bare);
}

/** Whether the code uses what no name says: the current plot, or the last result. */
function usesAny(code: string): boolean {
	const bare = bareCode(code);
	const drawn = [...bare.matchAll(new RegExp(`(?<![\\w.])(?<name>${DRAWS})!\\(`, 'g'))].map(call => call.groups!.name);
	return /\b(?:current|current_figure|current_axis|gcf|savefig|ans|include|eval)\b/.test(bare)
		|| drawn.some(name => !new RegExp(`(?<![\\w.])(?:${name}|plot|Figure|Axis)\\(`).test(bare));
}

/** For each piece of Julia code, by its key, the keys of the pieces before it whose change changes its result directly: not those that they follow in turn. */
export function codeFollows(pieces: readonly ICodePiece[]): Record<string, string[]> {
	const julia = pieces.filter(piece => !piece.language || piece.language === 'julia');
	const changed = new Map(julia.filter(piece => piece.own).map(piece => [piece, { names: namesChanged(piece.code), any: changesAny(piece.code) }]));
	return Object.fromEntries(julia.map(piece => {
		const any = usesAny(piece.code);
		const used = new Set([...piece.code.matchAll(NAME)].map(name => name[0]));
		return [piece.key, [...changed].filter(([other, by]) => other !== piece && (piece.own ? other.order < piece.order : other.order <= piece.order)
			&& (any || by.any || [...by.names].some(name => used.has(name)))).map(([other]) => other.key)];
	}));
}

/** `LIVE_FOLLOWS`, what `codeFollows` gives, as the script of the live results reads it. */
export function codeFollowsJs(pieces: readonly ICodePiece[]): string {
	return `\t\tvar LIVE_FOLLOWS = ${JSON.stringify(codeFollows(pieces)).replace(/</g, '\\u003c')};`;
}
