/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The languages of the code of panels made from notebooks. Julia runs in the Julia REPL and SQL in the DuckDB REPL; code
// in another language is kept as it is written, to be read, copied, or opened in the editor or in a notebook of its own.

import { localize } from '../../../../../nls.js';

/** The languages whose notebooks become panels, by the ids of the editor, each with its name. */
const PANEL_LANGUAGES: ReadonlyMap<string, string> = new Map([
	['julia', 'Julia'],
	['sql', 'SQL'],
	['r', 'R'],
	['python', 'Python'],
	['rust', 'Rust'],
	['c', 'C'],
	['cpp', 'C++'],
	['javascript', 'JavaScript'],
]);

/** The names kernels and documents give these languages, where they are not the editor's ids. */
const OTHER_NAMES: ReadonlyMap<string, string> = new Map([
	['duckdb', 'sql'],
	['ir', 'r'],
	['ipython', 'python'],
	['c++', 'cpp'],
	['xcpp', 'cpp'],
	['js', 'javascript'],
	['node', 'javascript'],
	['nodejs', 'javascript'],
	['jslab', 'javascript'],
]);

/**
 * The language `name` names, as the editor's id: `python` for `python3` or `ipython`, `cpp` for `C++17`, `julia` for
 * `julia-1.12`; one the editor has no id for as it is, in lower case, without its version; undefined for none.
 */
export function languageId(name: string | undefined): string | undefined {
	const bare = name?.trim().toLowerCase().replace(/[-_\s]?\d.*$/, '');
	return bare ? OTHER_NAMES.get(bare) ?? bare : undefined;
}

/** Whether panels are made from notebooks in the language `id`; a notebook that does not name its language is taken as Julia. */
export function isPanelLanguage(id: string | undefined): boolean {
	return !id || PANEL_LANGUAGES.has(id);
}

/** The name of the language `id`, as `C++` for `cpp`; of one Pollis makes no panels of, its id. */
export function languageName(id: string): string {
	return PANEL_LANGUAGES.get(id) ?? id;
}

/** The languages whose notebooks become panels, as a sentence lists them. */
export function panelLanguageNames(): string {
	const names = [...PANEL_LANGUAGES.values()];
	return localize('codeLanguages.list', "{0} and {1}", names.slice(0, -1).join(', '), names[names.length - 1]);
}

/** How the language `id` opens a comment on a line, as a pattern. */
export function lineComment(id: string): string {
	return id === 'sql' ? '--+' : id === 'rust' || id === 'c' || id === 'cpp' || id === 'javascript' ? '\\/\\/+[\\/!]?' : '#+';
}
