/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Import a Notebook as a Panel, in the Standard Wild template: a notebook from anywhere made into the TOML of a Wild
// panel, which keeps its structure as its Markdown headings give it. Its first heading is the panel's title, and the
// text under it the introduction. Of the headings below the title, those of the first level are sections, panes opened
// and closed by their titles; those of the next level are groups, each a line of its section, with a blue icon, that
// opens under it; and those of the level after that are the cards of a group, which open in it the same way. Deeper
// headings stay in the text. Text keeps its Markdown, formulas among it, which the panel typesets; code keeps its
// order, that in which a Pluto notebook runs beside that in which it shows it, Colab's form fields and Pluto's widgets becoming its inputs. A heading References ends the
// sections: the works listed under it are the panel's references. The panel loads the packages the notebook loads. Code in
// another language than Julia is kept as it is written, in a code box that says its language.

import { localize } from '../../../../../nls.js';
import type { TomlValue } from './tomlPanelData.js';
import { panelTomlText } from './panelToml.js';
import { clockNotes, codeNotes, InputIds, isTomlText, liveCode, notebookBlocks, Packages, panelCode, panelId, poweredByDuckDB, reference, REFERENCES_HEADING, type IJupyterNotebook, type INotebookPanel, type ITemplateChanges, type IPanelInput, type IPanelReference, type IPoweredBy, type NotebookBlock } from './notebookPanel.js';

/** A piece of a section, group or card, as the import gathers it: a text in Markdown, or code with its inputs. */
type WildPiece = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'code'; readonly code: string; readonly language: string; readonly inputs: readonly IPanelInput[]; readonly runOrder?: number; live?: boolean };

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

/** An input of a piece of code as a table of the TOML. */
function inputTable(input: IPanelInput): TomlValue {
	return {
		id: input.id,
		label: input.label,
		...(input.kind ? { kind: input.kind } : {}),
		...(input.min !== undefined ? { min: input.min } : {}),
		...(input.max !== undefined ? { max: input.max } : {}),
		...(input.increment !== undefined ? { increment: input.increment } : {}),
		...(input.playInterval !== undefined ? { playInterval: input.playInterval } : {}),
		...(input.playRepeat ? { playRepeat: true } : {}),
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
			tables.push({ ...(piece.language !== 'julia' ? { language: piece.language } : {}), ...(piece.runOrder ? { runOrder: piece.runOrder } : {}), ...(piece.live ? { live: true } : {}), code: piece.code, ...(piece.inputs.length ? { inputs: piece.inputs.map(inputTable) } : {}) });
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
 * A template of the user's gives its `changes`: what each level of headings becomes, and the layout of the page.
 */
export function wildNotebookPanel(notebook: IJupyterNotebook, fileName: string, from: { readonly packages?: readonly string[]; readonly labels?: ReadonlyMap<string, string>; readonly notes?: readonly string[]; readonly registry?: ReadonlyMap<string, string> } = {}, changes?: ITemplateChanges): INotebookPanel {
	const notes: string[] = [...from.notes ?? []];
	const dropped = { count: 0 };
	const blocks = notebookBlocks(notebook, dropped);

	// The levels of the headings: the title's, and those below it, sections, groups and cards
	const headings = blocks.filter((block): block is Extract<NotebookBlock, { kind: 'heading' }> => block.kind === 'heading');
	const titleHeading = headings[0];
	const title = titleHeading?.text || fileName.replace(/\.(?:ipynb|jl|qmd|rmd)$/i, '');
	const titleLevel = titleHeading?.level ?? 0;
	const deeper = [...new Set(headings.slice(1).filter(heading => !REFERENCES_HEADING.test(heading.text)).map(heading => heading.level).filter(level => level > titleLevel))].sort((a, b) => a - b);
	const sectionLevel = deeper[0] ?? titleLevel;
	/** What a heading of `level` after the title becomes: one of the sections' level, or above it, always a section. */
	const roleOf = (level: number) => level <= sectionLevel ? 'section' : (changes?.headings ?? ['section', 'group', 'card'])[deeper.indexOf(level)] ?? 'text';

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
	let unwritable = 0;
	const addCode = (code: string, language: string, runOrder: number | undefined) => {
		const inputs: IPanelInput[] = [];
		const made = language === 'julia' ? panelCode(code, ids, packages, from.labels ?? new Map(), inputs, unbound, triggers) : code;
		if (!made) {
			return;
		}
		if (!isTomlText(made)) {
			unwritable++;
			return;
		}
		// Code before the first heading; a cell that only loads a package the panel does without makes no section
		if (!section) {
			startSection(localize('wildNotebook.setUp', "Set Up"));
		}
		(card ?? group ?? section!).pieces.push({ kind: 'code', code: made, language, inputs, ...(runOrder ? { runOrder } : {}) });
	};
	const addText = (text: string) => {
		if (!text.trim()) {
			return;
		}
		if (!isTomlText(text)) {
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
			const role = roleOf(block.level);
			if (role === 'section') {
				startSection(block.text);
			} else if (role === 'group') {
				startGroup(block.text);
			} else if (role === 'card') {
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
			addCode(code, block.language, block.runOrder);
		}
	});

	// The code that an input changes shows its result under it
	const codePieces = sections.flatMap(item => [item, ...item.groups.flatMap(inner => [inner, ...inner.cards])]).flatMap(item => item.pieces).filter(piece => piece.kind === 'code');
	liveCode(codePieces).forEach((live, index) => {
		if (live) {
			codePieces[index].live = true;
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
			? localize('wildNotebook.trigger', "{0}, a button in the notebook, is given its first value: in the panel, Run runs the code again.", names[0])
			: localize('wildNotebook.triggers', "{0} and {1}, buttons in the notebook, are given their first values: in the panel, Run runs the code again.", names.slice(0, -1).join(', '), names[names.length - 1]));
	}
	notes.push(...clockNotes(ids), ...codeNotes(blocks, unwritable));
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
	const powered: readonly IPoweredBy[] = [...packages.powered(from.registry), ...poweredByDuckDB(blocks)];
	const tree: TomlValue = {
		meta: { title, viewType: `pollis.${id}`, style: 'wild', template: 'standard', ...(introText ? { intro: introText } : {}) },
		...(changes?.layout ? { layout: changes.layout as unknown as TomlValue } : {}),
		...(packages.names.length ? { requires: { packages: [...packages.names] } } : {}),
		...(powered.length ? { packages: powered.map(pkg => ({ name: pkg.name, github: pkg.github, ...(pkg.program ? { program: true } : {}) })) } : {}),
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
	const toml = panelTomlText(tree, [localize('wildNotebook.header', "The panel of the notebook {0}, made by Import a Notebook as a Panel in the {1} template.", fileName, changes?.name ?? localize('wildNotebook.standard', "Standard Wild")), ...notes]);
	return { id, title, toml, notes, unlinked: packages.unlinked(from.registry) };
}
