/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Export > Colab Notebook...: a Julia notebook of Pollis as a notebook Google Colab opens on its Julia runtime. Its
// cells are kept, without their outputs; `Pollis.packages(...)`, which only Pollis has, becomes the Pkg code that
// installs the same packages, from General and the Pollis registry; and the kernel is named `julia`, the name by
// which Colab chooses its Julia runtime.

/** The Pollis registry, of Pollis's own packages (PollisDatasets, Seshat, EDGAR and others): Colab adds it before installing. */
const POLLIS_REGISTRY = 'https://github.com/Trumpingtons/PollisRegistry';

/** A cell of the notebook: Markdown or Julia code. */
export interface IColabCell {
	readonly kind: 'markdown' | 'code';
	readonly source: string;
}

/** The notebook for Colab, as JSON, and how many lines use what Colab does not have: Pollis's own functions or the Pollis Cabinet. */
export interface IColabNotebook {
	readonly json: string;
	readonly pollisLines: number;
}

/** The packages of a line `Pollis.packages(...)`: their names, the links of those given with one, and the forks. */
function pollisPackages(line: string): { readonly names: string[]; readonly forks: { readonly name: string; readonly link: string }[] } {
	const keywords = line.search(/;\s*(?:forks|minimum)\s*=/);
	const listed = keywords < 0 ? line : line.slice(0, keywords);
	const forkNames = new Set([...(/forks\s*=\s*\[(?<names>[^\]]*)\]/.exec(line)?.groups?.names ?? '').matchAll(/"(?<name>[\w.]+)"/g)].map(match => match.groups!.name));
	const names: string[] = [];
	const forks: { name: string; link: string }[] = [];
	for (const match of listed.matchAll(/"(?<name>[\w.]+)"(?:\s*=>\s*"(?<link>[^"]+)")?/g)) {
		const { name, link } = match.groups!;
		if (forkNames.has(name) && link) {
			forks.push({ name, link });
		} else if (!names.includes(name)) {
			names.push(name);
		}
	}
	return { names, forks };
}

/**
 * The Pkg code that installs what `Pollis.packages(...)` installs: the Pollis registry added when Colab does not have it
 * yet, the packages by name, and the forks from their links.
 */
function installCode(line: string, indent: string): string[] {
	const { names, forks } = pollisPackages(line);
	if (!names.length && !forks.length) {
		return [];
	}
	return [
		`${indent}using Pkg`,
		`${indent}any(registry -> registry.name == "PollisRegistry", Pkg.Registry.reachable_registries()) || Pkg.Registry.add(Pkg.RegistrySpec(url = "${POLLIS_REGISTRY}"))`,
		...(names.length ? [`${indent}Pkg.add([${names.map(name => `"${name}"`).join(', ')}])`] : []),
		...forks.map(fork => `${indent}Pkg.add(url = "${fork.link}")`),
	];
}

/** A source as nbformat writes it: its lines, each but the last with its newline. */
function sourceLines(source: string): string[] {
	const lines = source.split('\n');
	return lines.map((line, index) => index < lines.length - 1 ? `${line}\n` : line).filter((line, index) => line || index < lines.length - 1);
}

/** The notebook for Colab of the cells of a Julia notebook. */
export function colabNotebook(cells: readonly IColabCell[]): IColabNotebook {
	let pollisLines = 0;
	const converted = cells.map(cell => {
		if (cell.kind === 'markdown') {
			return { cell_type: 'markdown', metadata: {}, source: sourceLines(cell.source) };
		}
		const code = cell.source.split('\n').flatMap(line => {
			const install = /^(?<indent>\s*)Pollis\.packages\(.*\)\s*;?\s*$/.exec(line);
			if (install?.groups) {
				return installCode(line, install.groups.indent);
			}
			if (/\bPollis\.\w|POLLIS_CABINET/.test(line)) {
				pollisLines++;
			}
			return [line];
		}).join('\n');
		return { cell_type: 'code', execution_count: null, metadata: {}, outputs: [], source: sourceLines(code) };
	});
	const notebook = {
		nbformat: 4,
		nbformat_minor: 0,
		metadata: {
			colab: { provenance: [] },
			kernelspec: { name: 'julia', display_name: 'Julia', language: 'julia' },
			language_info: { name: 'julia' },
		},
		cells: converted,
	};
	return { json: `${JSON.stringify(notebook, null, 1)}\n`, pollisLines };
}
