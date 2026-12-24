/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The user's own templates of panels: each starts from a template of Pollis, Standard Wild or Time Arrow
// (panelTemplates.ts), and changes what each level of headings becomes, what is open when the panel opens, whether code
// comes before its text, the parts of the page shown, and the skin of the page. A template is a TOML file of the templates folder of the Pollis
// Cabinet, made and changed in Compose > New Panels > Panel Templates (compose/browser/panelTemplatesPage.ts), whose
// name without .toml is its id. This file reads and writes that TOML, describes the template, draws its picture and
// makes its panels; compose/browser/ownTemplateFiles.ts keeps the files.

import { localize } from '../../../../../nls.js';
import type { IPanelLayout, PanelPart, PanelSkin } from './model.types.js';
import { ITemplateChanges, notebookToPanel } from './notebookPanel.js';
import { IPanelTemplate, panelTemplates } from './panelTemplates.js';
import { panelTomlText } from './panelToml.js';
import { panelLayout, parseToml, type TomlValue } from './tomlPanelData.js';
import { wildNotebookPanel } from './wildNotebook.js';

/** The template of Pollis that a template of the user's starts from. */
export type TemplateBase = 'standardWild' | 'timeArrow';

/** What a level of headings becomes: `section`, `group` and `card` in Wild, `part`, `step` and `substep` in Time Arrow, and `text` in both. */
export type HeadingRole = 'section' | 'group' | 'card' | 'part' | 'step' | 'substep' | 'text';

/** The levels of headings below the title that a template says something of; deeper headings stay in the text. */
export const HEADING_LEVELS = 3;

/** A template of the user's, as its TOML file has it. */
export interface IOwnTemplate {
	/** Its id among the templates: `own-` and the name of its file without `.toml`; empty for one not saved yet. */
	readonly id: string;
	readonly name: string;
	readonly base: TemplateBase;
	/** The notebooks it suits, in the user's words; may be empty. */
	readonly suits: string;
	/** What the headings of the first, second and third level below the title become. */
	readonly headings: readonly HeadingRole[];
	/** Time Arrow: a flowchart of the steps above them. */
	readonly flowchart: boolean;
	readonly layout: IPanelLayout;
}

/** What starts the id of each template of the user's, so that it is never that of a template of Pollis. */
const OWN_PREFIX = 'own-';

/** The id of the template of the user's in the file `<stem>.toml`. */
export function ownTemplateId(stem: string): string {
	return `${OWN_PREFIX}${stem}`;
}

/** The name, without `.toml`, of the file of the template `id` of the user's; undefined for a template of Pollis. */
export function ownTemplateStem(id: string): string | undefined {
	return id.startsWith(OWN_PREFIX) ? id.slice(OWN_PREFIX.length) : undefined;
}

/**
 * What the headings of a level may become, given what those of the levels above it do, `above`, the first level's
 * first: never something larger, a card only in a group, a sub-step or text only once there are steps; and in Time Arrow
 * one of the levels is that of the steps.
 */
export function headingChoices(base: TemplateBase, above: readonly HeadingRole[]): readonly HeadingRole[] {
	const last = above[above.length - 1];
	if (base === 'standardWild') {
		switch (last) {
			case undefined: return ['section'];
			case 'section': return ['section', 'group', 'text'];
			case 'group': return ['group', 'card', 'text'];
			case 'card': return ['card', 'text'];
			default: return ['text'];
		}
	}
	switch (last) {
		case undefined: return ['step', 'part'];
		case 'part': return above.length < HEADING_LEVELS - 1 ? ['step', 'part'] : ['step'];
		case 'step': return ['step', 'substep', 'text'];
		case 'substep': return ['substep', 'text'];
		default: return ['text'];
	}
}

/** Every list of headings above a level with what that level may become, by the base and the list joined by commas: `timeArrow:part,step`. */
export function allHeadingChoices(): Readonly<Record<string, readonly HeadingRole[]>> {
	const choices: Record<string, readonly HeadingRole[]> = {};
	const add = (base: TemplateBase, above: readonly HeadingRole[]) => {
		if (above.length < HEADING_LEVELS) {
			const next = headingChoices(base, above);
			choices[`${base}:${above.join(',')}`] = next;
			next.forEach(role => add(base, [...above, role]));
		}
	};
	add('standardWild', []);
	add('timeArrow', []);
	return choices;
}

/** The name of what a level of headings becomes, as the lists of the page show it. */
export function headingRoleName(role: HeadingRole): string {
	switch (role) {
		case 'section': return localize('ownTemplates.section', "Section");
		case 'group': return localize('ownTemplates.group', "Group");
		case 'card': return localize('ownTemplates.card', "Card");
		case 'part': return localize('ownTemplates.part', "Part");
		case 'step': return localize('ownTemplates.step', "Step");
		case 'substep': return localize('ownTemplates.substep', "Sub-Step");
		case 'text': return localize('ownTemplates.inText', "Heading in the Text");
	}
}

/** What a level of headings becomes, in a sentence. */
function headingRoleWords(role: HeadingRole): string {
	switch (role) {
		case 'section': return localize('ownTemplates.sections', "sections");
		case 'group': return localize('ownTemplates.groups', "groups");
		case 'card': return localize('ownTemplates.cards', "cards");
		case 'part': return localize('ownTemplates.parts', "parts");
		case 'step': return localize('ownTemplates.steps', "steps");
		case 'substep': return localize('ownTemplates.substeps', "sub-steps");
		case 'text': return localize('ownTemplates.headingsInText', "headings in the text");
	}
}

/** The name of a part of the page, as the page's tick boxes have it. */
export function panelPartName(part: PanelPart): string {
	switch (part) {
		case 'poweredBy': return localize('ownTemplates.poweredBy', "Powered By");
		case 'juliaEnvironment': return localize('ownTemplates.juliaEnvironment', "Julia Environment");
		case 'introduction': return localize('ownTemplates.introduction', "Introduction");
		case 'learnMore': return localize('ownTemplates.learnMore', "Learn More");
	}
}

/** The name of a skin, and what it is for; without one, the look of the pages of Pollis. */
export function panelSkinWords(skin: PanelSkin | undefined): { readonly name: string; readonly about: string } {
	switch (skin) {
		case undefined: return { name: localize('ownTemplates.skinPollis', "Pollis"), about: localize('ownTemplates.skinPollisAbout', "The look of every page of Pollis") };
		case 'classic': return { name: localize('ownTemplates.skinClassic', "Classic"), about: localize('ownTemplates.skinClassicAbout', "As a textbook: the letters of the formulas, bold titles, tables and code between rules") };
		case 'discreet': return { name: localize('ownTemplates.skinDiscreet', "Discreet"), about: localize('ownTemplates.skinDiscreetAbout', "For long reading: a serif text under light titles, soft greys, code on a pale ground") };
		case 'lectureHall': return { name: localize('ownTemplates.skinLectureHall', "Lecture Hall"), about: localize('ownTemplates.skinLectureHallAbout', "For projecting: large text and code, strong contrast, the width of the screen") };
	}
}

/** A template that changes nothing of `base` yet, for the user to change and name. */
export function newOwnTemplate(base: TemplateBase): IOwnTemplate {
	return { id: '', name: '', base, suits: '', headings: base === 'timeArrow' ? ['step', 'substep', 'text'] : ['section', 'group', 'card'], flowchart: false, layout: {} };
}

/**
 * The template that `value` says, from a TOML file or the form of the page; a field that does not hold what it should has
 * the value it has in the template it starts from. Throws when it says no name, or no template it starts from.
 */
export function ownTemplate(id: string, value: TomlValue): IOwnTemplate {
	const template = (typeof value.template === 'object' && value.template !== null ? value.template : {}) as TomlValue;
	const text = (field: unknown) => typeof field === 'string' ? field.replace(/\s+/g, ' ').trim() : '';
	const name = text(template.name);
	if (!name) {
		throw new Error(localize('ownTemplates.noName', "The template has no name."));
	}
	const base = template.base;
	if (base !== 'standardWild' && base !== 'timeArrow') {
		throw new Error(localize('ownTemplates.noBase', "The template {0} does not say which template it starts from: base is standardWild or timeArrow.", name));
	}
	const written = Array.isArray(template.headings) ? template.headings : [];
	const headings: HeadingRole[] = [];
	for (let level = 0; level < HEADING_LEVELS; level++) {
		const choices = headingChoices(base, headings);
		headings.push(choices.find(role => role === written[level]) ?? choices.find(role => role === newOwnTemplate(base).headings[level]) ?? choices[0]);
	}
	// Kept only when it changes what the style does: whether there are groups or sub-steps, and how they start
	const { groups, ...layout } = panelLayout(value.layout).layout ?? {};
	const changesGroups = groups && groups !== (base === 'timeArrow' ? 'open' : 'closed') && (headings.includes('group') || headings.includes('substep'));
	return { id, name, base, suits: text(template.suits), headings, flowchart: base === 'timeArrow' && template.flowchart === true, layout: { ...layout, ...(changesGroups ? { groups } : {}) } };
}

/** The template of the TOML file whose template has the id `id`; throws when the file is not a template's. */
export function ownTemplateFromToml(id: string, toml: string): IOwnTemplate {
	return ownTemplate(id, parseToml(toml));
}

/** The TOML of a template. */
export function ownTemplateToml(template: IOwnTemplate): string {
	return panelTomlText({
		template: {
			name: template.name,
			base: template.base,
			...(template.suits ? { suits: template.suits } : {}),
			headings: [...template.headings],
			...(template.flowchart ? { flowchart: true } : {}),
		},
		...(Object.keys(template.layout).length ? { layout: template.layout as unknown as TomlValue } : {}),
	}, [
		localize('ownTemplates.header', "A template of panels made from notebooks, from Compose > New Panels > Panel Templates... of Pollis."),
		template.base === 'timeArrow'
			? localize('ownTemplates.headerTimeArrow', "headings: what the first, second and third level of headings below the title become: part, step, substep or text.")
			: localize('ownTemplates.headerWild', "headings: what the first, second and third level of headings below the title become: section, group, card or text."),
	]);
}

/** Whether the groups and cards, or the sub-steps, of its panels are open when the panel opens. */
function groupsOpen(template: IOwnTemplate): boolean {
	return template.layout.groups ? template.layout.groups === 'open' : template.base === 'timeArrow';
}

/** What is open and what is shown when a panel of the template opens, in sentences. */
function pageWords(template: IOwnTemplate): string {
	const { base, headings, layout } = template;
	const wild = base === 'standardWild';
	const sentences = [
		layout.open === 'none'
			? (wild ? localize('ownTemplates.sectionsClosed', "The sections are closed when the panel opens.") : localize('ownTemplates.stepsClosed', "The steps are closed when the panel opens."))
			: layout.open === 'first'
				? (wild ? localize('ownTemplates.sectionFirst', "The first section is open when the panel opens, and the others closed.") : localize('ownTemplates.stepFirst', "The first step is open when the panel opens, and the others closed."))
				: (wild ? localize('ownTemplates.sectionsOpen', "The sections are open when the panel opens.") : localize('ownTemplates.stepsOpen', "The steps are open when the panel opens.")),
	];
	if (headings.includes('group')) {
		sentences.push(groupsOpen(template) ? localize('ownTemplates.groupsOpen', "Groups and cards start open.") : localize('ownTemplates.groupsClosed', "Groups and cards start closed."));
	} else if (headings.includes('substep')) {
		sentences.push(groupsOpen(template) ? localize('ownTemplates.substepsOpen', "Sub-steps start open.") : localize('ownTemplates.substepsClosed', "Sub-steps start closed."));
	}
	if (template.flowchart) {
		sentences.push(localize('ownTemplates.withFlowchart', "A flowchart of the steps comes before them."));
	}
	if (layout.hidden?.length) {
		sentences.push(localize('ownTemplates.notShown', "Not shown: {0}.", layout.hidden.map(panelPartName).join(', ')));
	}
	return sentences.join(' ');
}

/** A template of the user's among the templates: its descriptions, its picture, and the function that makes its panels. */
export function ownPanelTemplate(template: IOwnTemplate): IPanelTemplate {
	const base = panelTemplates().find(candidate => candidate.id === template.base)!;
	const [first, second, third] = template.headings.map(headingRoleWords);
	const codeFirst = template.layout.code === 'first';
	const changes: ITemplateChanges = { name: template.name, headings: template.headings, flowchart: template.flowchart, ...(Object.keys(template.layout).length ? { layout: template.layout } : {}) };
	return {
		id: template.id,
		name: template.name,
		picture: templateDrawing(template),
		style: base.style,
		headings: localize('ownTemplates.headingsShort', "First level: {0}. Second: {1}. Third: {2}", first, second, third),
		text: !codeFirst ? base.text
			: template.base === 'timeArrow' ? localize('ownTemplates.timeArrowUnderCode', "Plain paragraphs under the code of their step, names in backticks in yellow")
				: localize('ownTemplates.wildUnderCode', "As the notebook shows it, with its formulas, tables, images and links, under its code"),
		suits: template.suits,
		parts: [
			...base.parts.map(part => {
				switch (part.id) {
					case 'headings': return {
						...part, text: template.base === 'timeArrow'
							? localize('ownTemplates.timeArrowHeadings', "Below the title, the headings of the first level become {0}, those of the second {1}, and those of the third {2}; headings of the title's own level are parts, and deeper ones stay in the text", first, second, third)
							: localize('ownTemplates.wildHeadings', "Below the title, the headings of the first level become {0}, those of the second {1}, and those of the third {2}; deeper headings stay in the text", first, second, third),
					};
					case 'code': return codeFirst ? { ...part, text: localize('ownTemplates.codeFirst', "{0}. The code comes before the text above it in the notebook", part.text) } : part;
					default: return part;
				}
			}),
			{ id: 'page', label: localize('ownTemplates.page', "Page"), text: pageWords(template) },
			...(template.layout.skin ? [{ id: 'skin', label: localize('ownTemplates.skin', "Skin"), text: localize('ownTemplates.skinIs', "{0}. {1}", panelSkinWords(template.layout.skin).name, panelSkinWords(template.layout.skin).about) }] : []),
			{ id: 'startsFrom', label: localize('ownTemplates.startsFrom', "Starts From"), text: base.name },
		],
		own: template,
		make: (notebook, fileName, from) => (template.base === 'timeArrow' ? notebookToPanel : wildNotebookPanel)(notebook, fileName, from, changes),
	};
}

// ── The picture ─────────────────────────────────────────────────────────────────────────────

const GREY = '#8a8a8a';
const BLUE = '#3b8eea';

/**
 * The picture of the panels of a template, an SVG as those of the templates of Pollis: bars for the title, the headings
 * and the text, a box with a blue triangle for code, as far as they fit; its skin shows in its title, code and numbers.
 */
export function templateDrawing(template: IOwnTemplate): string {
	const height = 220;
	const shapes: string[] = [];
	const { headings, layout } = template;
	const { skin } = layout;
	const hidden = new Set(layout.hidden);
	const wild = template.base === 'standardWild';
	let y = 12;
	const bar = (x: number, width: number, thick: number, opacity: number, fill = GREY) => {
		shapes.push(`<rect x="${x}" y="${y}" width="${width}" height="${thick}" rx="${thick / 2}" fill="${fill}" opacity="${opacity}"/>`);
	};
	const text = (x: number) => {
		bar(x, 296 - x, 5, 0.75);
		y += 9;
		bar(x, (296 - x) * 0.6, 5, 0.75);
		y += 13;
	};
	const code = (x: number) => {
		const box = skin === 'classic' ? `<path d="M${x} ${y} H296 M${x} ${y + 22} H296" stroke="${GREY}" stroke-width="1.2"/>`
			: skin === 'discreet' ? `<rect x="${x}" y="${y}" width="${296 - x}" height="22" rx="3" fill="${GREY}" fill-opacity="0.2"/>`
				: `<rect x="${x}" y="${y}" width="${296 - x}" height="22" rx="3" fill="${GREY}" fill-opacity="0.14" stroke="${GREY}" stroke-opacity="${skin ? 1 : 0.55}" stroke-width="${skin ? 2 : 1}"/>`;
		shapes.push(`${box}<path d="M283 ${y + 4} l6 4 l-6 4 z" fill="${BLUE}"/>`);
		y += 6;
		bar(x + 8, 100, 4, 0.6);
		y += 8;
		bar(x + 8, 64, 4, 0.6);
		y += 15;
	};
	const both = (x: number) => layout.code === 'first' ? (code(x), text(x)) : (text(x), code(x));
	const chevron = (x: number, open: boolean) => shapes.push(`<path d="${open ? `M${x} ${y + 1} l4 4 l4 -4` : `M${x + 2} ${y - 1} l4 4 l-4 4`}" fill="none" stroke="${GREY}" stroke-width="1.8"/>`);
	const numbers = skin === 'classic' || skin === 'discreet' ? GREY : BLUE;
	const circle = (x: number, radius: number, label: string) => shapes.push(`${skin === 'classic' ? '' : `<circle cx="${x}" cy="${y + 3.5}" r="${radius}" fill="none" stroke="${numbers}" stroke-width="${skin === 'discreet' ? 1 : 1.6}"/>`}<text x="${x}" y="${y + 6.8}" font-family="Helvetica, Arial, sans-serif" font-size="${radius + 1.5}" text-anchor="middle" fill="${numbers}">${label}</text>`);

	const [titleWidth, titleHeight] = skin === 'discreet' ? [128, 5] : skin === 'lectureHall' ? [170, 13] : skin === 'classic' ? [130, 11] : [120, 9];
	bar(16, titleWidth, titleHeight, 1);
	y += titleHeight + 7;
	if (!hidden.has('poweredBy')) {
		bar(16, 40, 4, 0.5);
		shapes.push(`<rect x="60" y="${y}" width="34" height="4" rx="2" fill="#c98a2b" opacity="0.95"/>`);
		y += 11;
	}
	if (!hidden.has('introduction')) {
		text(16);
	}
	if (template.flowchart) {
		for (let step = 0; step < 4; step++) {
			const x = 16 + step * 72;
			shapes.push(`<rect x="${x}" y="${y}" width="48" height="13" rx="3" fill="none" stroke="${BLUE}" stroke-width="1.4"/>${step < 3 ? `<path d="M${x + 50} ${y + 6.5} h18 m-4 -3 l4 3 l-4 3" fill="none" stroke="${GREY}" stroke-width="1.4"/>` : ''}`);
		}
		y += 24;
	}
	y += 4;
	const inner = (label: string, open: boolean, x: number, width: number) => {
		if (wild) {
			shapes.push(`<circle cx="${x + 7}" cy="${y + 3}" r="4.5" fill="${BLUE}"/>`);
		} else {
			circle(x + 7, 7, label);
		}
		bar(x + 20, width, 6, 0.9);
		y += 14;
		if (open) {
			both(x + 20);
		}
	};
	const nested = headings.includes('group') || headings.includes('substep');
	if (headings[0] === 'part') {
		bar(16, 70, 5, 0.6);
		y += 9;
		bar(16, 280, 1.4, 0.5);
		y += 9;
	}
	for (let index = 0; index < 6 && y < height; index++) {
		const open = layout.open === 'none' ? false : layout.open === 'first' ? index === 0 : true;
		if (wild) {
			chevron(16, open);
		} else {
			circle(24, 8, String(index + 1));
		}
		bar(wild ? 30 : 40, 100 - index * 7, 7, 1);
		y += 15;
		const x = wild ? 30 : 40;
		if (open) {
			both(x);
			if (nested && index === 0) {
				inner('1.1', groupsOpen(template), x, 84);
				inner('1.2', groupsOpen(template) && wild, x, 104);
			}
		}
		y += 5;
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="${height}" viewBox="0 0 320 ${height}">${shapes.join('')}</svg>`;
}
