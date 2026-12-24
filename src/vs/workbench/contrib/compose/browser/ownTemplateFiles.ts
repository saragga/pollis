/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The files of the user's own templates of panels (model/browser/common/ownTemplates.ts): one TOML file each, in the
// templates folder of the Pollis Cabinet, or in ~/.pollis/templates without one. Panel Templates (panelTemplatesPage.ts)
// makes, changes and deletes them, and lists them after those of Pollis, as Course from Notebooks does
// (notebookCoursePage.ts); a file put in the folder by hand is a template too.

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
import { IOwnTemplate, ownPanelTemplate, ownTemplateFromToml, ownTemplateId, ownTemplateStem, ownTemplateToml } from '../../model/browser/common/ownTemplates.js';
import { IPanelTemplate, panelTemplates } from '../../model/browser/common/panelTemplates.js';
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

/** A template of the user's was saved or deleted in Panel Templates, or, while a page follows the folder (watchOwnTemplates), by hand. */
export const onDidChangeOwnTemplates: Event<void> = didChange.event;

/** The folder of the templates: that of the Pollis Cabinet, else the one in ~/.pollis; made when `make` is. */
async function templatesFolder(services: ITemplateServices, make: boolean): Promise<URI> {
	const cabinet = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
	return cabinet
		? (make ? pollisCabinetFolder : pollisCabinetFolderPath)(services.fileService, cabinet, 'templates')
		: joinPath(await services.pathService.userHome(), '.pollis', 'templates');
}

/** Follows the folder of the templates until disposed, so that a file changed, added or removed there by hand is a change too. */
export function watchOwnTemplates(services: ITemplateServices): IDisposable {
	const store = new DisposableStore();
	// Several events of one change are told once
	const changed = store.add(new RunOnceScheduler(() => didChange.fire(), 200));
	const watch = async () => {
		const folder = await templatesFolder(services, false);
		if (!store.isDisposed) {
			store.add(store.add(services.fileService.createWatcher(folder, { recursive: false, excludes: [] })).onDidChange(() => changed.schedule()));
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

/** The templates of Pollis and then the user's, by name, with what is wrong with each file of the folder that is not a template's. */
export async function readPanelTemplates(services: ITemplateServices): Promise<{ readonly templates: readonly IPanelTemplate[]; readonly problems: readonly string[] }> {
	const folder = await templatesFolder(services, false);
	const children = await services.fileService.resolve(folder).then(stat => stat.children ?? [], () => []);
	const own: IPanelTemplate[] = [];
	const problems: string[] = [];
	for (const { resource, name, isDirectory } of children) {
		if (isDirectory || name.startsWith('.') || !/\.toml$/i.test(name)) {
			continue;
		}
		try {
			const toml = (await services.fileService.readFile(resource)).value.toString();
			own.push(ownPanelTemplate(ownTemplateFromToml(ownTemplateId(name.replace(/\.toml$/i, '')), toml)));
		} catch (error) {
			problems.push(localize('ownTemplateFiles.unreadable', "The template in {0} cannot be read: {1}", resource.fsPath, toErrorMessage(error)));
		}
	}
	return { templates: [...panelTemplates(), ...own.sort((a, b) => a.name.localeCompare(b.name))], problems };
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
	let stem = ownTemplateStem(template.id);
	if (stem === undefined) {
		const slug = courseSlug(template.name, 'template');
		stem = slug;
		for (let n = 2; await services.fileService.exists(joinPath(folder, `${stem}.toml`)); n++) {
			stem = `${slug}-${n}`;
		}
	}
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
