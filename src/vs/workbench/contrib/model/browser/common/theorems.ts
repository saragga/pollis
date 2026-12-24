/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The theorems of a notebook's text, as LaTeX writes them: \begin{theorem}[Name]\label{thm:x} ... \end{theorem}, with
// lemmas, definitions, proofs and the others. Quarto's divs (`::: {#thm-x}`) are made into these by quartoNotebook.ts.

import { localize } from '../../../../../nls.js';

/** A kind of theorem: its name, whether its statement is in italics, and whether it is numbered. */
export interface ITheoremKind {
	readonly name: string;
	readonly italic?: boolean;
	readonly unnumbered?: boolean;
}

const KINDS: Readonly<Record<string, ITheoremKind>> = {
	theorem: { name: localize('theorems.theorem', "Theorem"), italic: true },
	lemma: { name: localize('theorems.lemma', "Lemma"), italic: true },
	proposition: { name: localize('theorems.proposition', "Proposition"), italic: true },
	corollary: { name: localize('theorems.corollary', "Corollary"), italic: true },
	conjecture: { name: localize('theorems.conjecture', "Conjecture"), italic: true },
	claim: { name: localize('theorems.claim', "Claim"), italic: true },
	axiom: { name: localize('theorems.axiom', "Axiom"), italic: true },
	assumption: { name: localize('theorems.assumption', "Assumption"), italic: true },
	definition: { name: localize('theorems.definition', "Definition") },
	example: { name: localize('theorems.example', "Example") },
	exercise: { name: localize('theorems.exercise', "Exercise") },
	remark: { name: localize('theorems.remark', "Remark") },
	proof: { name: localize('theorems.proof', "Proof"), unnumbered: true },
	solution: { name: localize('theorems.solution', "Solution"), unnumbered: true },
};

/** The short names under which papers often define them with \newtheorem. */
const SHORT: Readonly<Record<string, string>> = { thm: 'theorem', lem: 'lemma', prop: 'proposition', cor: 'corollary', conj: 'conjecture', defn: 'definition', defi: 'definition', exer: 'exercise', rem: 'remark', rmk: 'remark' };

/** The prefixes of the ids of Quarto's theorems (`#thm-x`), and of its divs with a class (`.proof`), which it does not number. */
const QUARTO: Readonly<Record<string, string>> = { thm: 'theorem', lem: 'lemma', cor: 'corollary', prp: 'proposition', cnj: 'conjecture', def: 'definition', exm: 'example', exr: 'exercise', rem: 'remark', sol: 'solution' };

/** The kind of theorem of a LaTeX environment, `theorem`, `thm` or `theorem*`, with its key; undefined for another environment. */
export function theoremKind(environment: string): (ITheoremKind & { readonly key: string }) | undefined {
	const bare = environment.replace(/\*$/, '');
	const key = Object.hasOwn(SHORT, bare) ? SHORT[bare] : bare;
	return Object.hasOwn(KINDS, key) ? { ...KINDS[key], key, ...(environment.endsWith('*') ? { unnumbered: true } : {}) } : undefined;
}

/** The LaTeX environment of a Quarto div by its attributes, `#thm-line name="Line"` or `.proof`, with its label and name; undefined for another div. */
export function quartoTheorem(attributes: string): { readonly environment: string; readonly label?: string; readonly name?: string } | undefined {
	const id = /#(?<label>(?<prefix>[a-z]+)-[\w-]+)/.exec(attributes)?.groups;
	const name = /\bname\s*=\s*"(?<name>[^"]*)"/.exec(attributes)?.groups?.name;
	if (id && Object.hasOwn(QUARTO, id.prefix)) {
		return { environment: QUARTO[id.prefix], label: id.label, ...(name ? { name } : {}) };
	}
	const unnumbered = /\.(?<kind>proof|remark|solution)\b/.exec(attributes)?.groups?.kind;
	return unnumbered ? { environment: unnumbered === 'remark' ? 'remark*' : unnumbered, ...(name ? { name } : {}) } : undefined;
}

/** The dashes of LaTeX's text, `--` and `---`, as the characters they print; a longer row of hyphens stays. */
export function latexDashes(text: string): string {
	return text.replace(/(?<!-)-{2,3}(?!-)/g, dashes => dashes.length === 2 ? '\u2013' : '\u2014');
}

/** The theorems of a text in words, for a panel of plain text: `Theorem (Name).` before the statement of each, and nothing after it. */
export function theoremsInWords(text: string): string {
	return text
		.replace(/^[ \t]*\\begin\{(?<environment>[A-Za-z]+\*?)\}(?:\[(?<name>[^\]\n]*)\])?[ \t]*(?:\\label\{[^}]*\})?\s*/gm, (all: string, environment: string, written?: string) => {
			const kind = theoremKind(environment);
			const name = written && latexDashes(written);
			return kind ? `${name ? kind.key === 'proof' ? name : `${kind.name} (${name})` : kind.name}. ` : all;
		})
		.replace(/^[ \t]*\\end\{(?<environment>[A-Za-z]+\*?)\}[ \t]*$/gm, (all: string, environment: string) => theoremKind(environment) ? '' : all);
}
