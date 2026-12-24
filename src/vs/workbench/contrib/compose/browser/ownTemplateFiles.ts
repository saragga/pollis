/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The files of the user's own templates of panels (model/browser/common/ownTemplates.ts): one TOML file each, in the
// templates folder of the Pollis Cabinet, or in ~/.pollis/templates without one. Panel Templates (panelTemplatesPage.ts)
// makes, changes and deletes them, and lists them after those of Pollis, as Course from Notebooks does
// (notebookCoursePage.ts); a file put in the folder by hand is a template too. The user's own skins (ownSkins.ts) are
// kept the same way in the folder skins inside it: a template holds a copy of its skin, which is brought up to date from
// the skin of that name whenever the templates are read, and in the template's file when the skin is saved.

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { Emitter, Event } from '../../../../base/common/event.js';
import { DisposableStore, IDisposable } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IOwnSkinFile, ownSkinFromToml, ownSkinToml, panelSkinWords, skinLayout } from '../../model/browser/common/ownSkins.js';
import { IOwnTemplate, ownPanelTemplate, ownTemplateFromToml, ownTemplateId, ownTemplateStem, ownTemplateToml } from '../../model/browser/common/ownTemplates.js';
import { IPanelTemplate, panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { PANEL_SKINS } from '../../model/browser/common/tomlPanelData.js';
import { findPollisCabinet, pollisCabinetFolder, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { courseSlug } from './notebookCourse.js';

/** The services the files of the templates need, taken when a command or page starts. */
export interface ITemplateServices {
	readonly fileService: IFileService;
	readonly contextService: IWorkspaceContextService;
	readonly configurationService: IConfigurationService;
	readonly pathService: IPathService;
}

/** Those services, from `accessor`. */
export function templateServices(accessor: ServicesAccessor): ITemplateServices {
	return {
		fileService: accessor.get(IFileService),
		contextService: accessor.get(IWorkspaceContextService),
		configurationService: accessor.get(IConfigurationService),
		pathService: accessor.get(IPathService),
	};
}

const didChange = new Emitter<void>();

/** A template or a skin of the user's was saved or deleted in Panel Templates, or, while a page follows their folders (watchOwnTemplates), by hand. */
export const onDidChangeOwnTemplates: Event<void> = didChange.event;

/** The folder of the templates: that of the Pollis Cabinet, else the one in ~/.pollis; made when `make` is. */
async function templatesFolder(services: ITemplateServices, make: boolean): Promise<URI> {
	const cabinet = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
	return cabinet
		? (make ? pollisCabinetFolder : pollisCabinetFolderPath)(services.fileService, cabinet, 'templates')
		: joinPath(await services.pathService.userHome(), '.pollis', 'templates');
}

/** The folder of the skins, in that of the templates; made when `make` is. */
async function skinsFolder(services: ITemplateServices, make: boolean): Promise<URI> {
	return joinPath(await templatesFolder(services, make), 'skins');
}

/** Follows the folders of the templates and skins until disposed, so that a file changed, added or removed there by hand is a change too. */
export function watchOwnTemplates(services: ITemplateServices): IDisposable {
	const store = new DisposableStore();
	// Several events of one change are told once
	const changed = store.add(new RunOnceScheduler(() => didChange.fire(), 200));
	const watch = async () => {
		for (const folder of [await templatesFolder(services, false), await skinsFolder(services, false)]) {
			if (!store.isDisposed) {
				store.add(store.add(services.fileService.createWatcher(folder, { recursive: false, excludes: [] })).onDidChange(() => changed.schedule()));
			}
		}
	};
	watch();
	return store;
}

/** The file of the template `id` of the user's; undefined for a template of Pollis. */
export async function ownTemplateFile(services: ITemplateServices, id: string): Promise<URI | undefined> {
	const stem = ownTemplateStem(id);
	return stem === undefined ? undefined : joinPath(await templatesFolder(services, false), `${stem}.toml`);
}

/** The file of the skin `id` of the user's. */
export async function ownSkinFileOf(services: ITemplateServices, id: string): Promise<URI> {
	return joinPath(await skinsFolder(services, false), `${id}.toml`);
}

/** What `read` makes of each TOML file of `folder`, given its name without `.toml`; `problem` says what is wrong with one it throws on. */
async function readTomlFiles<T>(services: ITemplateServices, folder: URI, read: (stem: string, toml: string) => T, problem: (file: string, error: string) => string): Promise<{ readonly found: readonly T[]; readonly problems: readonly string[] }> {
	const children = await services.fileService.resolve(folder).then(stat => stat.children ?? [], () => []);
	const found: T[] = [];
	const problems: string[] = [];
	for (const { resource, name, isDirectory } of children) {
		if (isDirectory || name.startsWith('.') || !/\.toml$/i.test(name)) {
			continue;
		}
		try {
			found.push(read(name.replace(/\.toml$/i, ''), (await services.fileService.readFile(resource)).value.toString()));
		} catch (error) {
			problems.push(problem(resource.fsPath, toErrorMessage(error)));
		}
	}
	return { found, problems };
}

/** The user's skins, by name, and the user's templates as their files have them, with what is wrong with each file that is neither's. */
async function readOwnFiles(services: ITemplateServices): Promise<{ readonly skins: readonly IOwnSkinFile[]; readonly templates: readonly IOwnTemplate[]; readonly problems: readonly string[] }> {
	const [skins, templates] = await Promise.all([
		readTomlFiles(services, await skinsFolder(services, false), ownSkinFromToml, (file, error) => localize('ownTemplateFiles.unreadableSkin', "The skin in {0} cannot be read: {1}", file, error)),
		readTomlFiles(services, await templatesFolder(services, false), (stem, toml) => ownTemplateFromToml(ownTemplateId(stem), toml), (file, error) => localize('ownTemplateFiles.unreadable', "The template in {0} cannot be read: {1}", file, error)),
	]);
	return { skins: [...skins.found].sort((a, b) => a.skin.name.localeCompare(b.skin.name)), templates: templates.found, problems: [...skins.problems, ...templates.problems] };
}

/** `template` with the skin `skin` in place of the one it has. */
function templateInSkin(template: IOwnTemplate, skin: IOwnSkinFile): IOwnTemplate {
	const { skin: _skin, ownSkin: _ownSkin, ...layout } = template.layout;
	return { ...template, layout: { ...skinLayout(skin), ...layout } };
}

/** The templates of Pollis and then the user's, by name, each of these with its skin as the skins have it now, the user's skins, and what is wrong with the files that cannot be read. */
export async function readPanelTemplates(services: ITemplateServices): Promise<{ readonly templates: readonly IPanelTemplate[]; readonly skins: readonly IOwnSkinFile[]; readonly problems: readonly string[] }> {
	const { skins, templates, problems } = await readOwnFiles(services);
	const own = templates.map(template => {
		const skin = skins.find(candidate => candidate.skin.name === template.layout.ownSkin?.name);
		return ownPanelTemplate(skin ? templateInSkin(template, skin) : template);
	});
	return { templates: [...panelTemplates(), ...own.sort((a, b) => a.name.localeCompare(b.name))], skins, problems };
}

/** The name, without `.toml`, of a new file in `folder` named after `name`: one that no file there has. */
async function newStem(services: ITemplateServices, folder: URI, name: string, otherwise: string): Promise<string> {
	const slug = courseSlug(name, otherwise);
	let stem = slug;
	for (let n = 2; await services.fileService.exists(joinPath(folder, `${stem}.toml`)); n++) {
		stem = `${slug}-${n}`;
	}
	return stem;
}

/**
 * Saves a template of the user's, in its file, or, when it has none yet, in one named after it. Throws when it has the
 * name of another template.
 */
export async function saveOwnTemplate(services: ITemplateServices, template: IOwnTemplate): Promise<void> {
	const { templates } = await readPanelTemplates(services);
	const same = templates.find(other => other.id !== template.id && other.name.toLowerCase() === template.name.toLowerCase());
	if (same) {
		throw new Error(localize('ownTemplateFiles.sameName', "There is a template named {0}: give this one another name.", same.name));
	}
	const folder = await templatesFolder(services, true);
	const stem = ownTemplateStem(template.id) ?? await newStem(services, folder, template.name, 'template');
	await services.fileService.writeFile(joinPath(folder, `${stem}.toml`), VSBuffer.fromString(ownTemplateToml(template)));
	didChange.fire();
}

/** Moves the file of the template `id` of the user's to the Trash. */
export async function deleteOwnTemplate(services: ITemplateServices, id: string): Promise<void> {
	const file = await ownTemplateFile(services, id);
	if (file) {
		await services.fileService.del(file, { useTrash: true });
		didChange.fire();
	}
}

/**
 * Saves a skin of the user's, in its file, or, when it has none yet, in one named after it, and in the files of the
 * templates that have it, so that each can be sent to someone with its skin as it is; returns the skin's id. Throws when
 * it has the name of another skin, of Pollis or of the user's.
 */
export async function saveOwnSkin(services: ITemplateServices, skin: IOwnSkinFile): Promise<string> {
	const { skins, templates } = await readOwnFiles(services);
	const names = [...[undefined, ...PANEL_SKINS].map(base => panelSkinWords(base).name), ...skins.filter(({ id }) => id !== skin.id).map(other => other.skin.name)];
	const same = names.find(name => name.toLowerCase() === skin.skin.name.toLowerCase());
	if (same) {
		throw new Error(localize('ownTemplateFiles.sameSkinName', "There is a skin named {0}: give this one another name.", same));
	}
	// Its name until now, which its templates have
	const before = skins.find(({ id }) => id === skin.id)?.skin.name ?? skin.skin.name;
	const folder = await skinsFolder(services, true);
	const id = skin.id || await newStem(services, folder, skin.skin.name, 'skin');
	await services.fileService.writeFile(joinPath(folder, `${id}.toml`), VSBuffer.fromString(ownSkinToml(skin)));
	for (const template of templates.filter(({ layout }) => layout.ownSkin?.name === before)) {
		const file = await ownTemplateFile(services, template.id);
		const toml = ownTemplateToml(templateInSkin(template, skin));
		if (file && toml !== ownTemplateToml(template)) {
			await services.fileService.writeFile(file, VSBuffer.fromString(toml));
		}
	}
	didChange.fire();
	return id;
}

/** Moves the file of the skin `id` of the user's to the Trash; the templates that have the skin keep it. */
export async function deleteOwnSkin(services: ITemplateServices, id: string): Promise<void> {
	await services.fileService.del(await ownSkinFileOf(services, id), { useTrash: true });
	didChange.fire();
}
