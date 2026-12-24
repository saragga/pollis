/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Import a Notebook as a Panel, in the Standard Wild template: a notebook from anywhere made into the TOML of a Wild
// panel, which keeps its structure as its Markdown headings give it. Its first heading is the panel's title, and the
// text under it the introduction. Of the headings below the title, those of the first level are sections, panes opened
// and closed by their titles; those of the next level are groups, blue icons in their section that open the pane on
// the right, as Next Steps do; and those of the level after that are the cards of a group, in that pane. Deeper
// headings stay in the text. Text keeps its Markdown, formulas among it, which the panel typesets; code keeps its
// order, Colab's form fields and Pluto's widgets in a section's code becoming its inputs. A heading References ends the
// sections: the works listed under it are the panel's references. The panel loads the packages the notebook loads.

import { localize } from '../../../../../nls.js';
import type { TomlValue } from './tomlPanelData.js';
import { panelTomlText } from './panelToml.js';
import { cellSource, codeBlocks, InputIds, markdownBlocks, Packages, panelCode, panelId, reference, REFERENCES_HEADING, type IJupyterNotebook, type INotebookPanel, type IPanelInput, type IPanelReference, type NotebookBlock } from './notebookPanel.js';

/** A piece of a section, group or card, as the import gathers it: a text in Markdown, or code with its inputs. */
type WildPiece = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'code'; readonly code: string; readonly inputs: readonly IPanelInput[] };

/** A section, group or card as the import gathers it. */
interface IGathered {
	readonly id: string;
	readonly title: string;
	readonly pieces: WildPiece[];
}

interface IGatheredGroup extends IGathered {
	readonly cards: IGathered[];
}

interface IGatheredSection extends IGathered {
	readonly groups: IGatheredGroup[];
}

/** Whether `value` can be a string of the TOML: a block of `'''` or of `"""` ends at the first line that is only its quotes. */
function writable(value: string): boolean {
	const lines = value.split('\n').map(line => line.trimEnd());
	return !(lines.includes(`'''`) && lines.includes('"""'));
}

/** An input of a section's code as a table of the TOML. */
function inputTable(input: IPanelInput): TomlValue {
	return {
		id: input.id,
		label: input.label,
		...(input.kind ? { kind: input.kind } : {}),
		...(input.min !== undefined ? { min: input.min } : {}),
		...(input.max !== undefined ? { max: input.max } : {}),
		...(input.increment !== undefined ? { increment: input.increment } : {}),
		...(input.default !== undefined ? { default: input.default } : {}),
		...(input.fileTypes?.length ? { fileTypes: [...input.fileTypes] } : {}),
		...(input.options?.length ? { options: input.options.map(option => ({ value: option.value, label: option.label })) } : {}),
	};
}

/** The pieces of a section, group or card as tables of the TOML, consecutive texts joined; none when it has none. */
function blockTables(pieces: readonly WildPiece[]): TomlValue | undefined {
	const tables: TomlValue[] = [];
	for (const piece of pieces) {
		const last = tables[tables.length - 1];
		if (piece.kind === 'text') {
			if (last && typeof last.text === 'string') {
				last.text = `${last.text}\n\n${piece.text}`;
			} else {
				tables.push({ text: piece.text });
			}
		} else {
			tables.push({ code: piece.code, ...(piece.inputs.length ? { inputs: piece.inputs.map(inputTable) } : {}) });
		}
	}
	return tables.length ? { blocks: tables } : undefined;
}

/** A work of the references as a table of the TOML. */
function referenceTable(work: IPanelReference): TomlValue {
	return {
		title: work.title,
		authors: work.authors,
		year: work.year,
		...(work.journal ? { journal: work.journal } : {}),
		...(work.doi ? { doi: work.doi } : {}),
		...(work.url ? { url: work.url } : {}),
		openAccess: false,
	};
}

/**
 * The Wild panel of a notebook named `fileName`, in the Standard Wild template, with what was changed or left out in
 * its notes. A Pluto notebook, read by plutoNotebook.ts, gives `from` the packages of its environment, the labels of
 * its widgets and what was left out of it; `from.registry` gives the links of the packages that the General registry has.
 */
export function wildNotebookPanel(notebook: IJupyterNotebook, fileName: string, from: { readonly packages?: readonly string[]; readonly labels?: ReadonlyMap<string, string>; readonly notes?: readonly string[]; readonly registry?: ReadonlyMap<string, string> } = {}): INotebookPanel {
	const notes: string[] = [...from.notes ?? []];
	const dropped = { count: 0 };
	const blocks = (notebook.cells ?? []).flatMap((cell): NotebookBlock[] =>
		cell.cell_type === 'markdown' ? markdownBlocks(cellSource(cell))
			: cell.cell_type === 'code' ? codeBlocks(cellSource(cell), dropped)
				: []);

	// The levels of the headings: the title's, the sections', the groups', the cards'
	const headings = blocks.filter((block): block is Extract<NotebookBlock, { kind: 'heading' }> => block.kind === 'heading');
	const titleHeading = headings[0];
	const title = titleHeading?.text || fileName.replace(/\.(?:ipynb|jl|qmd)$/i, '');
	const titleLevel = titleHeading?.level ?? 0;
	const deeper = [...new Set(headings.slice(1).filter(heading => !REFERENCES_HEADING.test(heading.text)).map(heading => heading.level).filter(level => level > titleLevel))].sort((a, b) => a - b);
	const sectionLevel = deeper[0] ?? titleLevel;
	const groupLevel = deeper[1];
	const cardLevel = deeper[2];

	const intro: string[] = [];
	const sections: IGatheredSection[] = [];
	const referenceItems: string[] = [];
	let section: IGatheredSection | undefined;
	let group: IGatheredGroup | undefined;
	let card: IGathered | undefined;
	let inReferences = false;
	const startSection = (text: string) => {
		section = { id: `s${sections.length + 1}`, title: text, pieces: [], groups: [] };
		sections.push(section);
		group = undefined;
		card = undefined;
	};
	const startGroup = (text: string) => {
		if (!section) {
			startSection(text);
			return;
		}
		group = { id: `${section.id}g${section.groups.length + 1}`, title: text, pieces: [], cards: [] };
		section.groups.push(group);
		card = undefined;
	};
	const startCard = (text: string) => {
		if (!group) {
			startGroup(text);
			return;
		}
		card = { id: `${group.id}c${group.cards.length + 1}`, title: text, pieces: [] };
		group.cards.push(card);
	};

	// The code of each piece read for its inputs and packages
	const ids = new InputIds();
	const packages = new Packages();
	from.packages?.forEach(name => packages.add(name));
	const unbound: string[] = [];
	const triggers: string[] = [];
	let paneInputs = 0;
	let unwritable = 0;
	const addCode = (code: string) => {
		if (!section) {
			startSection(localize('wildNotebook.setUp', "Set Up"));
		}
		const inPane = !!group;
		const inputs: IPanelInput[] = [];
		const made = panelCode(code, ids, packages, from.labels ?? new Map(), inputs, unbound, triggers);
		// The pane on the right has no inputs: code of a group or card keeps its form fields and widgets as they are
		if (inPane && inputs.length) {
			paneInputs++;
		}
		const kept = inPane && inputs.length ? code.replace(/^\s*\n|\s+$/g, '') : made;
		if (!kept) {
			return;
		}
		if (!writable(kept)) {
			unwritable++;
			return;
		}
		(card ?? group ?? section!).pieces.push({ kind: 'code', code: kept, inputs: inPane ? [] : inputs });
	};
	const addText = (text: string) => {
		if (!text.trim()) {
			return;
		}
		if (!writable(text)) {
			unwritable++;
			return;
		}
		if (section) {
			(card ?? group ?? section).pieces.push({ kind: 'text', text });
		} else {
			intro.push(text);
		}
	};

	blocks.forEach(block => {
		if (block.kind === 'heading') {
			if (block === titleHeading) {
				return;
			}
			if (REFERENCES_HEADING.test(block.text)) {
				inReferences = true;
				return;
			}
			inReferences = false;
			if (block.level <= sectionLevel) {
				startSection(block.text);
			} else if (block.level === groupLevel) {
				startGroup(block.text);
			} else if (block.level === cardLevel) {
				startCard(block.text);
			} else {
				// A deeper heading stays a heading of the text
				addText(`${'#'.repeat(Math.min(6, block.level))} ${block.text}`);
			}
			return;
		}
		if (inReferences) {
			if (block.kind === 'text') {
				referenceItems.push(...block.text.split('\n').filter(line => /^\s*(?:[-*+]|\d+[.)])\s+/.test(line)));
			}
			return;
		}
		if (block.kind === 'text') {
			addText(block.text);
			return;
		}
		// Colab's #@markdown lines are the text above the code, and its #@title the code's first comment
		if (block.markdown) {
			addText(block.markdown);
		}
		const code = block.title ? `# ${block.title}\n${block.code}` : block.code;
		if (code.trim()) {
			addCode(code);
		}
	});

	if (unbound.length) {
		const names = [...new Set(unbound)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('wildNotebook.bindLeft', "The widget bound to {0} is left as code: the panel has no input of its kind. Replace it with a value.", names[0])
			: localize('wildNotebook.bindsLeft', "The widgets bound to {0} and {1} are left as code: the panel has no inputs of their kinds. Replace them with values.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	if (triggers.length) {
		const names = [...new Set(triggers)].map(name => `\`${name}\``);
		notes.push(names.length === 1
			? localize('wildNotebook.trigger', "{0}, a button or a clock in the notebook, is given its first value: in the panel, Run runs the code again.", names[0])
			: localize('wildNotebook.triggers', "{0} and {1}, buttons or clocks in the notebook, are given their first values: in the panel, Run runs the code again.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	if (paneInputs) {
		notes.push(paneInputs === 1
			? localize('wildNotebook.paneInputs', "The form fields or widgets of one code cell under a heading of a group or card stay in its code: the pane on the right has no inputs.")
			: localize('wildNotebook.paneInputsMany', "The form fields or widgets of {0} code cells under headings of groups or cards stay in their code: the pane on the right has no inputs.", paneInputs));
	}
	if (unwritable) {
		notes.push(unwritable === 1
			? localize('wildNotebook.unwritable', "A cell is left out: it has a line of three single quotes and a line of three double quotes, which a TOML text cannot hold both.")
			: localize('wildNotebook.unwritableMany', "{0} cells are left out: each has a line of three single quotes and a line of three double quotes, which a TOML text cannot hold both.", unwritable));
	}
	const references = referenceItems.map(reference).filter((work): work is IPanelReference => !!work);
	if (references.length < referenceItems.length) {
		const left = referenceItems.length - references.length;
		notes.push(left === 1
			? localize('wildNotebook.referenceLeft', "One of the references has no year, and is left out.")
			: localize('wildNotebook.referencesLeft', "{0} of the references have no year, and are left out.", left));
	}
	if (dropped.count) {
		notes.push(dropped.count === 1
			? localize('wildNotebook.magic', "A line of an IPython magic or a shell command (% or !) is left out.")
			: localize('wildNotebook.magics', "{0} lines of IPython magics or shell commands (% or !) are left out.", dropped.count));
	}
	if (!sections.length) {
		notes.push(localize('wildNotebook.noSections', "The notebook has no code and no headings after its title: the panel has no sections."));
	}

	const id = panelId(title);
	const introText = intro.join('\n\n').trim();
	const powered = packages.powered(from.registry);
	const tree: TomlValue = {
		meta: { title, viewType: `pollis.${id}`, style: 'wild', template: 'standard', ...(introText ? { intro: introText } : {}) },
		...(packages.names.length ? { requires: { packages: [...packages.names] } } : {}),
		...(powered.length ? { packages: powered.map(pkg => ({ name: pkg.name, github: pkg.github })) } : {}),
		...(sections.length ? {
			sections: sections.map(gathered => ({
				id: gathered.id,
				title: gathered.title,
				...blockTables(gathered.pieces),
				...(gathered.groups.length ? {
					groups: gathered.groups.map(item => ({
						id: item.id,
						title: item.title,
						...blockTables(item.pieces),
						...(item.cards.length ? { cards: item.cards.map(cardItem => ({ id: cardItem.id, title: cardItem.title, ...blockTables(cardItem.pieces) })) } : {}),
					})),
				} : {}),
			})),
		} : {}),
		...(references.length ? { references: references.map(referenceTable) } : {}),
	};
	const toml = panelTomlText(tree, [localize('wildNotebook.header', "The panel of the notebook {0}, made by Import a Notebook as a Panel in the Standard Wild template.", fileName), ...notes]);
	return { id, title, toml, notes, unlinked: packages.unlinked(from.registry) };
}
