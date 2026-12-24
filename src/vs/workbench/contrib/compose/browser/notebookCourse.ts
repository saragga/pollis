/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// A course made from notebooks: Compose > New Panels > Course from Notebooks... (notebookCoursePage.ts). The course is kept
// in a folder of its own among the toolboxes of the Pollis Cabinet, or in ~/.pollis/toolboxes, as course.toml: its title,
// author and description, and its notebooks, each the file it is read from, its title in the menu, its part and its
// template. The notebooks are the source of the course: making it reads them again, and writes one file, a .vsix, in
// dist/ of its folder, a toolbox whose panels are the notebooks', with each notebook in its panel's Notebook Tutorials.

import { VSBuffer } from '../../../../base/common/buffer.js';
import { localize } from '../../../../nls.js';
import { panelTomlText } from '../../model/browser/common/panelToml.js';
import { parseToml, TomlValue } from '../../model/browser/common/tomlPanelData.js';
import { IVsixManifest, vsixFile } from './vsixFile.js';

/** The file of a course in its folder. */
export const COURSE_FILE = 'course.toml';

/** A notebook of a course. */
export interface ICourseNotebook {
	/** Its panel's id in the course, made from its file's name when it is added, and kept, so that a student's own code of the panel stays with it. */
	readonly id: string;
	/** Its file's path, `~` the home folder. */
	readonly file: string;
	/** The title of its panel, and of its item in the course's menu. */
	title: string;
	/** The part of the course it is in, a submenu; empty for none. */
	part: string;
	/** Its template; empty for the course's. */
	template: string;
	/** Left out of the course when it is made. */
	leftOut: boolean;
}

/** A course, as its course.toml keeps it. */
export interface ICourse {
	/** The name of its extension, made from its title when the course is, and kept, so that a new version replaces the one installed. */
	readonly name: string;
	title: string;
	author: string;
	description: string;
	licence: string;
	/** The version Make the Course makes next, as 0.1.0. */
	version: string;
	/** The version made last; empty before the first. */
	made: string;
	/** The template of its notebooks that have none of their own. */
	template: string;
	notebooks: ICourseNotebook[];
}

/** The words of `text` as a part of an address: lower-case letters and digits, joined by hyphens; `none` when it has none. */
export function courseSlug(text: string, none = 'course'): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || none;
}

/** Whether `version` is three numbers, as 0.1.0. */
export function isCourseVersion(version: string): boolean {
	return /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version);
}

/** The version after `version`: its last number raised by one. */
export function nextCourseVersion(version: string): string {
	return version.replace(/\d+$/, last => String(Number(last) + 1));
}

/** The course.toml of a course. */
export function courseToml(course: ICourse): string {
	return panelTomlText({
		course: {
			name: course.name,
			title: course.title,
			author: course.author,
			description: course.description,
			licence: course.licence,
			version: course.version,
			made: course.made,
			template: course.template,
		},
		notebooks: course.notebooks.map(notebook => ({
			id: notebook.id,
			file: notebook.file,
			title: notebook.title,
			...(notebook.part ? { part: notebook.part } : {}),
			...(notebook.template ? { template: notebook.template } : {}),
			...(notebook.leftOut ? { leftOut: true } : {}),
		})),
	}, [localize('notebookCourse.header', "A course made from notebooks, by Compose > New Panels > Course from Notebooks... of Pollis.")]);
}

/**
 * The course of a course.toml, in the template `defaultTemplate` when it names none; throws when it is not one. A
 * template of the user's that is not on this computer keeps its place in it.
 */
export function courseFromToml(toml: string, defaultTemplate: string): ICourse {
	const tree = parseToml(toml);
	const course = (tree.course ?? {}) as TomlValue;
	const text = (value: unknown) => typeof value === 'string' ? value : '';
	const template = (value: unknown) => /^[^/\\]+$/.test(text(value)) ? text(value) : '';
	const name = text(course.name);
	if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
		throw new Error(localize('notebookCourse.noName', "It has no name of a course."));
	}
	const notebooks = (Array.isArray(tree.notebooks) ? tree.notebooks as TomlValue[] : []).filter(notebook => /^[A-Za-z0-9]+$/.test(text(notebook.id)) && text(notebook.file));
	return {
		name,
		title: text(course.title) || name,
		author: text(course.author),
		description: text(course.description),
		licence: text(course.licence),
		version: isCourseVersion(text(course.version)) ? text(course.version) : '0.1.0',
		made: text(course.made),
		template: template(course.template) || defaultTemplate,
		notebooks: notebooks.map(notebook => ({
			id: text(notebook.id),
			file: text(notebook.file),
			title: text(notebook.title) || text(notebook.id),
			part: text(notebook.part),
			template: template(notebook.template),
			leftOut: notebook.leftOut === true,
		})),
	};
}

/** The id of the panel of a notebook named `fileName`, different from those of `notebooks`: the letters and digits of its name. */
export function courseNotebookId(fileName: string, notebooks: readonly ICourseNotebook[]): string {
	const stem = courseSlug(fileName.replace(/\.\w+$/, '')).replace(/-/g, '');
	const taken = new Set(notebooks.map(notebook => notebook.id));
	let id = stem;
	for (let n = 2; taken.has(id); n++) {
		id = `${stem}x${n}`;
	}
	return id;
}

/** The part a subfolder's notebooks are in: its name without the number that orders it, `02_linear_models` Linear Models. */
export function coursePart(folder: string): string {
	const words = folder.replace(/^\d+[\s._-]+(?=\S)/, '').replace(/[_-]+/g, ' ').trim() || folder;
	// A name written in capitals somewhere is written as its author wants it
	return /\p{Lu}/u.test(words) ? words : words.replace(/(?<=^|\s)\p{Ll}/gu, letter => letter.toUpperCase());
}

/** The panel of a notebook of a course: its TOML, and the notebook as its Notebook Tutorials has it. */
export interface ICoursePanel {
	readonly notebook: ICourseNotebook;
	readonly toml: string;
	readonly tutorial: VSBuffer;
}

/** The names of the packages of a panel's TOML, each linked to its repository, for the README. */
function packageLinks(tree: TomlValue): string {
	const packages = Array.isArray(tree.packages) ? tree.packages as TomlValue[] : [];
	return packages.map(pkg => typeof pkg.github === 'string' && pkg.github ? `[${pkg.name}](${pkg.github})` : String(pkg.name)).join(', ');
}

/** A cell of a table of Markdown. */
function tableCell(text: string): string {
	return text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
}

/** The files of the toolbox of a course, by their paths in it, and its manifest; `icon` is that of the toolboxes. */
export function courseFiles(course: ICourse, panels: readonly ICoursePanel[], icon: VSBuffer): { readonly manifest: IVsixManifest; readonly files: ReadonlyMap<string, VSBuffer> } {
	const files = new Map<string, VSBuffer>();
	const submenus: { id: string; title: string; group: string; order: number }[] = [];
	const contributions: object[] = [];
	const rows: string[] = [];
	const group = '1_course';
	panels.forEach(({ notebook, toml, tutorial }, index) => {
		const id = `${course.name}.${notebook.id}`;
		const tree = parseToml(toml);
		const tutorialPath = `${id}/${notebook.id}.ipynb`;
		files.set(`panels/${id}.toml`, VSBuffer.fromString(panelTomlText({
			...tree,
			meta: { ...tree.meta as TomlValue, title: notebook.title },
			notebookSections: [{ label: localize('notebookCourse.theNotebook', "The Notebook of This Panel"), notebooks: [{ name: notebook.title, file: tutorialPath, bundled: true }] }],
		})));
		files.set(`notebooks/${tutorialPath}`, tutorial);
		// A part is at the place of its first notebook
		let submenu = notebook.part ? submenus.find(({ title }) => title === notebook.part) : undefined;
		if (notebook.part && !submenu) {
			const slug = courseSlug(notebook.part);
			submenu = { id: submenus.some(({ id: other }) => other === slug) ? `${slug}-${index + 1}` : slug, title: notebook.part, group, order: index + 1 };
			submenus.push(submenu);
		}
		contributions.push({
			id,
			command: `pollis.${id}`,
			title: notebook.title,
			...(submenu ? { submenu: submenu.id } : {}),
			group,
			order: index + 1,
			data: `panels/${id}.toml`,
		});
		rows.push(`| ${tableCell(notebook.title)} | ${tableCell(notebook.part)} | ${packageLinks(tree)} |`);
	});
	const manifest = {
		name: course.name,
		displayName: course.title,
		description: course.description,
		version: course.version,
		publisher: 'pollis',
		...(course.author ? { author: course.author } : {}),
		...(course.licence ? { license: course.licence } : {}),
		icon: 'icon.png',
		engines: { vscode: '*' },
		categories: ['Other'],
		contributes: { pollisToolboxes: [{ id: course.name, title: course.title, ...(submenus.length ? { submenus } : {}), panels: contributions }] },
	};
	files.set('package.json', VSBuffer.fromString(JSON.stringify(manifest, null, 2) + '\n'));
	files.set('icon.png', icon);
	files.set('README.md', VSBuffer.fromString([
		`# ${course.title}`,
		'',
		localize('notebookCourse.readmeVersion', "Version {0}", course.version),
		'',
		...(course.author ? [localize('notebookCourse.readmeAuthor', "By {0}", course.author), ''] : []),
		...(course.description ? [course.description, ''] : []),
		localize('notebookCourse.readmeWhere', "Installing it adds the **{0}** submenu to the end of the **Extend** menu, with a panel for each notebook of the course. The notebook itself is in its panel's **Learn More > Notebook Tutorials**.", course.title),
		'',
		`| ${localize('notebookCourse.readmePanel', "Panel")} | ${localize('notebookCourse.readmePart', "Part")} | ${localize('notebookCourse.readmePackages', "Powered by")} |`,
		'|---|---|---|',
		...rows,
		'',
		...(course.licence ? [`## ${localize('notebookCourse.readmeLicence', "Licence")}`, '', course.licence, ''] : []),
	].join('\n')));
	return { manifest, files };
}

/** The .vsix of a course. */
export async function courseVsix(course: ICourse, panels: readonly ICoursePanel[], icon: VSBuffer): Promise<VSBuffer> {
	const { manifest, files } = courseFiles(course, panels, icon);
	return vsixFile(manifest, files);
}
