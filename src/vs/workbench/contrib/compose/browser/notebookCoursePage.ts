/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { compareFileNames } from '../../../../base/common/comparers.js';
import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { isWindows } from '../../../../base/common/platform.js';
import { basename, dirname, joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { generateUuid } from '../../../../base/common/uuid.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { IRequestService } from '../../../../platform/request/common/request.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { INSTALL_EXTENSION_FROM_VSIX_COMMAND_ID } from '../../extensions/common/extensions.js';
import { openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { panelFromToml } from '../../model/browser/commands/tomlPanel.js';
import { INotebookPanel, notebookBlocks } from '../../model/browser/common/notebookPanel.js';
import { ownTemplateStem } from '../../model/browser/common/ownTemplates.js';
import { IPanelTemplate, panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { isPlutoNotebook } from '../../model/browser/common/plutoNotebook.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { NOTEBOOKCOURSE_METADATA } from '../../model/browser/webviews/notebookCourse.data.js';
import { namesLabelHtml, stepIntroHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { buildWebviewHtml, settingsBoxHtml, spinnerSvg } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { findPollisCabinet, pollisCabinetFolder, pollisCabinetFolderPath } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss, pageHelpersScript } from './compareShared.js';
import { COURSE_FILE, courseFromToml, courseNotebookId, coursePart, courseSlug, courseToml, courseVsix, ICourse, ICourseNotebook, ICoursePanel, isCourseVersion, nextCourseVersion } from './notebookCourse.js';
import { jupyterFile, notebookFilters, notebookWithImages, readNotebook, registryLinks } from './notebookFiles.js';
import { PANEL_TEMPLATES_COMMAND_ID } from './notebookPanels.js';
import { ITemplateServices, onDidChangeOwnTemplates, readPanelTemplates, watchOwnTemplates } from './ownTemplateFiles.js';

// Compose > New Panels > Course from Notebooks...: a set of notebooks made into a toolbox, a course whose panels are the
// notebooks', under a menu of its own at the end of Extend. One page of the scaffold in the Time Arrow style, in four
// steps: 1, Notebooks, the course and the notebooks it has, in order, each with its title and its part; 2, Template, that
// of the course, and of a notebook that has another, Pollis's or the user's own (ownTemplateFiles.ts); 3, Description, its title, author, description, licence and
// version; 4, Make the Course, which reads the notebooks, makes their panels (panelTemplates.ts) and writes the
// course's .vsix (notebookCourse.ts), to install here or to give to others. Every change is kept at once in the
// course's course.toml.

export const NOTEBOOK_COURSE_COMMAND_ID = 'pollis.panels.courseFromNotebooks';

/** The folder of the course shown, as an address. */
const CHOSEN_KEY = 'pollis.notebookCourse.chosen';

/** The icon of the toolboxes. */
const TOOLBOX_ICON = 'vs/workbench/contrib/extensions/browser/media/pollis-toolbox-icon.png';

/** The folders of a folder of notebooks that hold none of the user's. */
const SKIPPED_FOLDERS = /^(?:\.|_|node_modules$)/;

/** The fields of a notebook and of a course that the page changes with a text. */
type NotebookField = 'title' | 'part' | 'template';
type CourseField = 'title' | 'author' | 'description' | 'licence' | 'version' | 'template';
const COURSE_FIELDS: readonly CourseField[] = ['title', 'author', 'description', 'licence', 'version', 'template'];

type PageMessage =
	| { readonly command: 'ready' | 'newCourse' | 'addFolder' | 'addFiles' | 'templates' | 'make' | 'install' | 'showFile' }
	| { readonly command: 'choose'; readonly folder: string }
	| { readonly command: 'course'; readonly field: CourseField; readonly value: string }
	| { readonly command: 'notebook'; readonly id: string; readonly field: NotebookField; readonly value: string }
	| { readonly command: 'include'; readonly id: string; readonly on: boolean }
	| { readonly command: 'move'; readonly id: string; readonly by: number }
	| { readonly command: 'remove' | 'open' | 'preview'; readonly id: string };

/** A course and its folder. */
interface IOpenCourse {
	readonly folder: URI;
	readonly course: ICourse;
}

/** The name of the file of a template of the user's, for a template that is not found. */
function templateFileName(id: string): string {
	const stem = ownTemplateStem(id);
	return stem === undefined ? id : `${stem}.toml`;
}

/** The page, when it is open. */
let openPage: WebviewInput | undefined;

/** The notebooks of a folder and of its subfolders, by name, each with its part, that of the first subfolder it is in. */
async function notebooksOfFolder(fileService: IFileService, folder: URI, part = ''): Promise<{ readonly file: URI; readonly part: string }[]> {
	const found: { readonly file: URI; readonly part: string }[] = [];
	const children = [...(await fileService.resolve(folder)).children ?? []].sort((a, b) => compareFileNames(a.name, b.name));
	for (const child of children.filter(({ isDirectory }) => !isDirectory)) {
		// A Julia file is taken for a notebook only when it is Pluto's: any script with comments could be one of Literate.jl
		if (/\.(?:ipynb|qmd|rmd)$/i.test(child.name) || (/\.jl$/i.test(child.name) && isPlutoNotebook((await fileService.readFile(child.resource)).value.toString()))) {
			found.push({ file: child.resource, part });
		}
	}
	for (const child of children) {
		if (child.isDirectory && !child.isSymbolicLink && !SKIPPED_FOLDERS.test(child.name)) {
			found.push(...await notebooksOfFolder(fileService, child.resource, part || coursePart(child.name)));
		}
	}
	return found;
}

function openCoursePage(accessor: ServicesAccessor): void {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);
	const storageService = accessor.get(IStorageService);
	const fileDialogService = accessor.get(IFileDialogService);
	const fileService = accessor.get(IFileService);
	const quickInputService = accessor.get(IQuickInputService);
	const editorService = accessor.get(IEditorService);
	const pathService = accessor.get(IPathService);
	const configurationService = accessor.get(IConfigurationService);
	const contextService = accessor.get(IWorkspaceContextService);
	const openerService = accessor.get(IOpenerService);
	const requestService = accessor.get(IRequestService);
	const instantiationService = accessor.get(IInstantiationService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('notebookCourse.pageTitle', "Course from Notebooks");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.notebookCourse',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml());
	const disposables = new DisposableStore();
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	const post = (message: object) => openPage === webviewInput && webviewInput.webview.postMessage(message);
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'notebookCourse', title, NOTEBOOKCOURSE_METADATA.notebookCourse, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));

	// The templates of Pollis and the user's own, read again each time they are shown or used
	const templateFiles: ITemplateServices = { fileService, contextService, configurationService, pathService };
	let templates: readonly IPanelTemplate[] = panelTemplates();
	const toldProblems = new Set<string>();
	const readTemplates = async () => {
		const read = await readPanelTemplates(templateFiles);
		templates = read.templates;
		for (const problem of read.problems.filter(problem => !toldProblems.has(problem))) {
			toldProblems.add(problem);
			notificationService.warn(problem);
		}
	};
	const isTemplate = (id: string) => templates.some(template => template.id === id);
	let courses: IOpenCourse[] = [];
	let chosen = storageService.get(CHOSEN_KEY, StorageScope.APPLICATION, '');
	let making = false;
	const current = () => courses.find(({ folder }) => folder.toString() === chosen);
	const choose = (folder: string) => {
		chosen = folder;
		storageService.store(CHOSEN_KEY, chosen, StorageScope.APPLICATION, StorageTarget.MACHINE);
	};

	/** The folder of the toolboxes: that of the Pollis Cabinet, else the one in ~/.pollis; made when `make` is. */
	const toolboxesFolder = async (make: boolean) => {
		const cabinet = await findPollisCabinet(contextService, fileService, configurationService);
		return cabinet
			? (make ? pollisCabinetFolder : pollisCabinetFolderPath)(fileService, cabinet, 'toolboxes')
			: joinPath(await pathService.userHome(), '.pollis', 'toolboxes');
	};
	/** A file's path as a course keeps it, `~` the home folder, so that the course can be opened on another computer. */
	const storedPath = async (file: URI) => {
		const home = (await pathService.userHome()).fsPath.replace(/[\\/]+$/, '');
		const inHome = file.fsPath.startsWith(home) ? file.fsPath.slice(home.length) : '';
		return /^[\\/]/.test(inHome) ? `~${isWindows ? inHome.replace(/\\/g, '/') : inHome}` : file.fsPath;
	};
	const fileOf = async (notebook: ICourseNotebook) => notebook.file.startsWith('~/') ? joinPath(await pathService.userHome(), notebook.file.slice(2)) : URI.file(notebook.file);
	const vsixOf = ({ folder, course }: IOpenCourse) => joinPath(folder, 'dist', `${basename(folder)}-${course.made}.vsix`);

	const readCourses = async () => {
		const root = await toolboxesFolder(false);
		const children = await fileService.resolve(root).then(stat => stat.children ?? [], () => []);
		const read: IOpenCourse[] = [];
		for (const { resource, isDirectory } of children) {
			const file = joinPath(resource, COURSE_FILE);
			if (!isDirectory || !await fileService.exists(file)) {
				continue;
			}
			try {
				read.push({ folder: resource, course: courseFromToml((await fileService.readFile(file)).value.toString(), templates[0].id) });
			} catch (error) {
				notificationService.warn(localize('notebookCourse.unreadable', "The course in {0} cannot be read: {1}", file.fsPath, toErrorMessage(error)));
			}
		}
		courses = read.sort((a, b) => a.course.title.localeCompare(b.course.title));
		if (!current()) {
			chosen = courses[0]?.folder.toString() ?? '';
		}
	};
	const save = async ({ folder, course }: IOpenCourse) => {
		await fileService.writeFile(joinPath(folder, COURSE_FILE), VSBuffer.fromString(courseToml(course)));
	};
	const postState = async () => {
		await readTemplates();
		const open = current();
		const course = open?.course;
		const notebooks = await Promise.all((course?.notebooks ?? []).map(async notebook => ({ ...notebook, present: await fileService.exists(await fileOf(notebook)) })));
		post({
			command: 'state', making, chosen,
			templates: templates.map(({ id, name }) => ({ id, name })),
			courses: courses.map(({ folder, course }) => ({ folder: folder.toString(), title: course.title })),
			course: course && { ...course, notebooks },
			madeFile: open && course?.made && await fileService.exists(vsixOf(open)) ? await storedPath(vsixOf(open)) : '',
		});
	};

	/** The title of a notebook: its first heading, else its file's name. */
	const titleOf = async (file: URI) => {
		const read = await readNotebook(fileService, file).catch(() => undefined);
		const heading = read && typeof read !== 'string' ? notebookBlocks(read.notebook, { count: 0 }).find(block => block.kind === 'heading') : undefined;
		return heading?.kind === 'heading' && heading.text || basename(file).replace(/\.\w+$/, '');
	};
	/** Adds to a course the notebooks it does not have, at its end; a notebook it has stays as it is. */
	const add = async (open: IOpenCourse, files: readonly { readonly file: URI; readonly part: string }[]) => {
		const { notebooks } = open.course;
		let added = 0;
		for (const { file, part } of files) {
			const path = await storedPath(file);
			if (!notebooks.some(notebook => notebook.file === path)) {
				notebooks.push({ id: courseNotebookId(basename(file), notebooks), file: path, title: await titleOf(file), part, template: '', leftOut: false });
				added++;
			}
		}
		await save(open);
		await postState();
		return added;
	};

	/** The panel of a notebook in its template, with the notebook as its panel's Notebook Tutorials has it; or why there is none. */
	const panelMaker = async (course: ICourse, notebook: ICourseNotebook) => {
		const file = await fileOf(notebook);
		const read = await readNotebook(fileService, file).catch(() => localize('notebookCourse.notFound', "{0} cannot be read.", notebook.file));
		if (typeof read === 'string') {
			return read;
		}
		const template = templates.find(({ id }) => id === (notebook.template || course.template));
		if (!template) {
			return localize('notebookCourse.noTemplate', "{0}: its template, {1}, is not among those of Panel Templates.", notebook.title, templateFileName(notebook.template || course.template));
		}
		const { notebook: withImages, files, notes } = await notebookWithImages(fileService, read.notebook, dirname(file));
		return {
			make: (registry: ReadonlyMap<string, string>): INotebookPanel => template.make(withImages, basename(file), { ...read.from, notes: [...read.from.notes ?? [], ...notes], registry }),
			// The file itself, unless it is not Jupyter's, or shows images that are in files beside it
			tutorial: async () => /\.ipynb$/i.test(file.path) && !files ? (await fileService.readFile(file)).value : jupyterFile(withImages),
		};
	};

	const make = async (open: IOpenCourse) => {
		const { course } = open;
		await readTemplates();
		const problem = (text: string) => post({ command: 'problem', lines: [text] });
		const notebooks = course.notebooks.filter(notebook => !notebook.leftOut);
		if (!notebooks.length) {
			problem(localize('notebookCourse.noNotebooks', "The course has no notebooks: add them in step 1."));
			return;
		}
		if (!isCourseVersion(course.version)) {
			problem(localize('notebookCourse.badVersion', "The version, in step 3, is three numbers, as 0.1.0."));
			return;
		}
		// Every notebook read, or none of the course made
		const makers: Exclude<Awaited<ReturnType<typeof panelMaker>>, string>[] = [];
		const problems: string[] = [];
		for (const [index, notebook] of notebooks.entries()) {
			post({ command: 'progress', done: index + 1, total: notebooks.length });
			const maker = await panelMaker(course, notebook);
			if (typeof maker === 'string') {
				problems.push(maker);
			} else {
				makers.push(maker);
			}
		}
		if (problems.length) {
			post({ command: 'problem', lines: [localize('notebookCourse.problems', "The course is not made: untick these notebooks in step 1, or put them right; their templates are in step 2."), ...problems] });
			return;
		}
		// The repositories of the packages of all the notebooks, asked of the General registry once
		const registry = await registryLinks(requestService, [...new Set(makers.flatMap(maker => maker.make(new Map()).unlinked ?? []))]);
		const panels: ICoursePanel[] = [];
		const notes: { readonly title: string; readonly notes: readonly string[] }[] = [];
		for (const [index, notebook] of notebooks.entries()) {
			const made = makers[index].make(registry);
			panels.push({ notebook, toml: made.toml, tutorial: await makers[index].tutorial() });
			if (made.notes.length) {
				notes.push({ title: notebook.title, notes: made.notes });
			}
		}
		const icon = (await fileService.readFile(FileAccess.asFileUri(TOOLBOX_ICON))).value;
		const vsix = await courseVsix(course, panels, icon);
		await fileService.writeFile(vsixOf({ folder: open.folder, course: { ...course, made: course.version } }), vsix);
		course.made = course.version;
		course.version = nextCourseVersion(course.version);
		await save(open);
		post({ command: 'made', panels: panels.length, version: course.made, notes });
	};

	disposables.add(onDidChangeOwnTemplates(() => postState()));
	disposables.add(watchOwnTemplates(templateFiles));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: PageMessage }) => {
		const message = e.message;
		const open = current();
		const notebook = hasKey(message, { id: true }) ? open?.course.notebooks.find(({ id }) => id === message.id) : undefined;
		if (message.command === 'ready') {
			await readCourses();
			await postState();
		} else if (message.command === 'choose' && hasKey(message, { folder: true })) {
			choose(message.folder);
			await postState();
		} else if (message.command === 'newCourse') {
			const name = (await quickInputService.input({
				prompt: localize('notebookCourse.titlePrompt', "The title of the course, as its menu in Extend shows it"),
				validateInput: async value => value.trim() ? undefined : localize('notebookCourse.titleEmpty', "Give the course a title."),
			}))?.trim();
			if (name) {
				const root = await toolboxesFolder(true);
				const slug = courseSlug(name);
				let folder = joinPath(root, slug);
				for (let n = 2; await fileService.exists(folder); n++) {
					folder = joinPath(root, `${slug}-${n}`);
				}
				const added: IOpenCourse = {
					folder,
					// A few letters of its own, so that two courses of one title, by two teachers, can be installed together
					course: { name: `pollis-course-${slug}-${generateUuid().slice(0, 4)}`, title: name, author: '', description: '', licence: '', version: '0.1.0', made: '', template: templates[0].id, notebooks: [] },
				};
				await save(added);
				courses.push(added);
				choose(folder.toString());
			}
			await postState();
		} else if (message.command === 'templates') {
			await commandService.executeCommand(PANEL_TEMPLATES_COMMAND_ID);
		} else if (!open || making) {
			return;
		} else if (message.command === 'addFolder') {
			const picked = (await fileDialogService.showOpenDialog({ title: localize('notebookCourse.addFolderTitle', "Add a Folder of Notebooks to {0}", open.course.title), canSelectFiles: false, canSelectFolders: true, canSelectMany: false }))?.[0];
			if (picked) {
				const found = await notebooksOfFolder(fileService, picked);
				const added = await add(open, found);
				if (!added) {
					notificationService.info(found.length
						? localize('notebookCourse.noneNew', "The course already has every notebook of {0}.", basename(picked))
						: localize('notebookCourse.noneFound', "{0} has no Jupyter, Quarto, R Markdown or Pluto notebooks.", basename(picked)));
				}
			}
		} else if (message.command === 'addFiles') {
			const picked = await fileDialogService.showOpenDialog({ title: localize('notebookCourse.addFilesTitle', "Add Notebooks to {0}", open.course.title), canSelectFiles: true, canSelectFolders: false, canSelectMany: true, filters: notebookFilters() });
			if (picked) {
				// A folder whose name ends in .jl can be picked as a file on macOS
				const files = (await Promise.all(picked.map(async file => (await fileService.stat(file)).isDirectory ? undefined : file))).filter(file => !!file);
				await add(open, files.sort((a, b) => compareFileNames(basename(a), basename(b))).map(file => ({ file, part: '' })));
			}
		} else if (message.command === 'course' && hasKey(message, { field: true, value: true }) && COURSE_FIELDS.includes(message.field)) {
			const value = message.value.replace(/\r/g, '').trim();
			if (message.field === 'title' && !value) {
				await postState();
				return;
			}
			if (message.field === 'template' && !isTemplate(value)) {
				return;
			}
			open.course[message.field] = value;
			await save(open);
			// The title is that of the list of courses too, and the template that of the notebooks with none of their own
			if (message.field === 'title' || message.field === 'template') {
				await postState();
			}
		} else if (message.command === 'notebook' && notebook && hasKey(message, { field: true, value: true })) {
			const value = message.value.trim();
			if (message.field === 'title') {
				notebook.title = value || notebook.title;
			} else if (message.field === 'part') {
				notebook.part = value;
			} else if (message.field === 'template') {
				notebook.template = !value || isTemplate(value) ? value : notebook.template;
			}
			await save(open);
			await postState();
		} else if (message.command === 'include' && notebook && hasKey(message, { on: true })) {
			notebook.leftOut = !message.on;
			await save(open);
			await postState();
		} else if (message.command === 'move' && notebook && hasKey(message, { by: true })) {
			const { notebooks } = open.course;
			const from = notebooks.indexOf(notebook);
			const to = from + Math.sign(message.by);
			if (to >= 0 && to < notebooks.length) {
				notebooks.splice(from, 1);
				notebooks.splice(to, 0, notebook);
				await save(open);
			}
			await postState();
		} else if (message.command === 'remove' && notebook) {
			open.course.notebooks = open.course.notebooks.filter(other => other !== notebook);
			await save(open);
			await postState();
		} else if (message.command === 'open' && notebook) {
			await editorService.openEditor({ resource: await fileOf(notebook) });
		} else if (message.command === 'preview' && notebook) {
			await readTemplates();
			const maker = await panelMaker(open.course, notebook);
			if (typeof maker === 'string') {
				notificationService.info(maker);
				return;
			}
			const first = maker.make(new Map());
			const made = first.unlinked?.length ? maker.make(await registryLinks(requestService, first.unlinked)) : first;
			instantiationService.invokeFunction(accessor => openScaffoldWebview(accessor, panelFromToml(made.toml, { name: made.id, unsaved: true })));
		} else if (message.command === 'make') {
			making = true;
			try {
				await make(open);
			} catch (error) {
				post({ command: 'problem', lines: [localize('notebookCourse.failed', "The course could not be made: {0}", toErrorMessage(error))] });
			} finally {
				making = false;
			}
			await postState();
		} else if (message.command === 'install' && open.course.made) {
			await commandService.executeCommand(INSTALL_EXTENSION_FROM_VSIX_COMMAND_ID, [vsixOf(open)]);
		} else if (message.command === 'showFile' && open.course.made) {
			await commandService.executeCommand('revealFileInOS', vsixOf(open));
		}
	}));
}

/** The page: its texts come from here; the courses and their notebooks from the messages. */
function pageHtml(): string {
	const text = {
		title: localize('notebookCourse.pageTitle', "Course from Notebooks"),
		course: localize('notebookCourse.course', "Course"),
		newCourse: localize('notebookCourse.newCourse', "New Course..."),
		noCourse: localize('notebookCourse.noCourse', "No course yet: New Course... makes one."),
		addFolder: localize('notebookCourse.addFolder', "Add Folder..."),
		addFiles: localize('notebookCourse.addFiles', "Add Notebooks..."),
		addFolderTip: localize('notebookCourse.addFolderTip', "Add the notebooks of a folder, in the order of their names, those of each subfolder a part of the course; the notebooks the course already has stay as they are"),
		noNotebooks: localize('notebookCourse.noNotebooksYet', "No notebooks in this course yet: Add Folder... or Add Notebooks... puts them in."),
		include: localize('notebookCourse.include', "Put this notebook in the course"),
		titleColumn: localize('notebookCourse.titleColumn', "Title"),
		part: localize('notebookCourse.part', "Part"),
		partHint: localize('notebookCourse.partHint', "None"),
		file: localize('notebookCourse.file', "File"),
		openFile: localize('notebookCourse.openFile', "Open the notebook {0}", '{0}'),
		missing: localize('notebookCourse.missing', "Not Found"),
		up: localize('notebookCourse.up', "Move Up"),
		down: localize('notebookCourse.down', "Move Down"),
		remove: localize('notebookCourse.remove', "Remove"),
		removeTip: localize('notebookCourse.removeTip', "Take the notebook out of the course; its file stays where it is"),
		template: localize('notebookCourse.template', "Template"),
		ofCourse: localize('notebookCourse.ofCourse', "As the Course: {0}", '{0}'),
		noTemplate: localize('notebookCourse.templateNotFound', "Not Found: {0}", '{0}'),
		compare: localize('notebookCourse.compare', "Panel Templates..."),
		compareTip: localize('notebookCourse.compareTip', "The templates side by side, each with a drawing of its panels, and where you make your own"),
		preview: localize('notebookCourse.preview', "Open Its Panel"),
		author: localize('notebookCourse.author', "Author"),
		description: localize('notebookCourse.description', "Description"),
		licence: localize('notebookCourse.licence', "Licence"),
		licenceHint: localize('notebookCourse.licenceHint', "As CC BY 4.0"),
		version: localize('notebookCourse.version', "Version"),
		make: localize('notebookCourse.make', "Make the Course"),
		install: localize('notebookCourse.install', "Install"),
		installTip: localize('notebookCourse.installTip', "Install the version made last in this Pollis, in the place of an earlier one"),
		showFile: localize('notebookCourse.showFile', "Show the File"),
		chooseFirst: localize('notebookCourse.chooseFirst', "Make a course first, in step 1."),
		reading: localize('notebookCourse.reading', "Reading the notebooks: {0} of {1}", '{0}', '{1}'),
		made: localize('notebookCourse.madeLine', "Version {0} of the course is made, with {1} panels.", '{0}', '{1}'),
		madeOne: localize('notebookCourse.madeLineOne', "Version {0} of the course is made, with one panel.", '{0}'),
		madeLast: localize('notebookCourse.madeFile', "The version made last:"),
		changed: localize('notebookCourse.changed', "What the panels changed or left out of their notebooks"),
	};
	// The controls of each step, by its id in notebookCourse.toml
	const controls: Record<string, string> = {
		notebooks: `
		<div class="row">
			<span class="small">${text.course}</span> <select id="courses" data-key="courses"></select>
			<span class="bar"><button class="action current" id="newCourse">${text.newCourse}</button></span>
		</div>
		<p class="hint" id="noCourse" hidden>${text.noCourse}</p>
		<div class="settings"><span class="bar"><button class="action current" id="addFolder" title="${text.addFolderTip}">${text.addFolder}</button><button class="action" id="addFiles">${text.addFiles}</button></span></div>
		<p class="hint" id="noNotebooks" hidden>${text.noNotebooks}</p>
		<datalist id="parts"></datalist>
		<table id="notebooks" hidden>
			<thead><tr><th class="check"></th><th>${text.titleColumn}</th><th>${text.part}</th><th>${text.file}</th><th></th></tr></thead>
			<tbody id="notebooksBody"></tbody>
		</table>
`,
		template: `
		${settingsBoxHtml(`<div class="row"><span class="small">${text.template}</span> <select id="courseTemplate" data-key="courseTemplate"></select>
		<button class="link" id="templates" title="${text.compareTip}">${text.compare}</button></div>`)}
		<table id="templatesTable" hidden>
			<thead><tr><th>${text.titleColumn}</th><th>${text.template}</th><th></th></tr></thead>
			<tbody id="templatesBody"></tbody>
		</table>
`,
		description: `
		${settingsBoxHtml(`<div class="course-fields">
			<label for="course-title">${text.titleColumn}</label><input type="text" id="course-title" data-field="title">
			<label for="course-author">${text.author}</label><input type="text" id="course-author" data-field="author">
			<label for="course-description">${text.description}</label><textarea id="course-description" data-field="description" rows="3"></textarea>
			<label for="course-licence">${text.licence}</label><input type="text" id="course-licence" data-field="licence" placeholder="${text.licenceHint}">
			<label for="course-version">${text.version}</label><input type="text" id="course-version" data-field="version" class="version">
		</div>`)}
`,
		make: `
		<div class="settings"><span class="bar"><button class="action current" id="make">${text.make}</button><button class="action" id="install" title="${text.installTip}">${text.install}</button><button class="action" id="showFile">${text.showFile}</button></span></div>
		<div class="small status" id="makeStatus"></div>
		<div class="small" id="madeFile" hidden>${text.madeLast} <span class="yellow" id="madeFileName"></span></div>
		<div id="notes" hidden><h3 class="part">${text.changed}</h3><div id="notesBody"></div></div>
`,
	};
	const data = NOTEBOOKCOURSE_METADATA.notebookCourse;
	return buildWebviewHtml({
		title: text.title,
		omitPoweredBy: true,
		omitNextSteps: true,
		introHtml: namesLabelHtml(data.intro ?? ''),
		extraCss: `
		${compareCss}
		.missing { color: var(--vscode-errorForeground); }
		input[type=text] { font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border-radius: 2px; padding: 3px 6px; }
		/* Every field in the blue of a field chosen, chosen or not */
		input[type=text], select, textarea { border: 1px solid var(--vscode-focusBorder); }
		input[type=text]:focus, select:focus, textarea:focus { outline: none; }
		input::placeholder { color: var(--vscode-input-placeholderForeground); }
		#notebooks { margin-top: 12px; }
		#notebooks td, #templatesTable td { vertical-align: middle; }
		#notebooks td input[type=text] { width: 100%; min-width: 120px; }
		#notebooks td.partCell { width: 24%; }
		#notebooks td.fileCell { overflow-wrap: anywhere; font-size: 12px; }
		#notebooks td.fileCell .link { color: inherit; text-align: left; }
		#notebooks td.moves { white-space: nowrap; }
		#notebooks td.moves button { margin-left: 8px; }
		#notebooks button.arrow { font-size: 14px; }
		tr.left td input[type=text], tr.left td.fileCell { opacity: 0.5; }
		.course-fields { display: grid; grid-template-columns: max-content minmax(0, 640px); gap: 8px 12px; align-items: center; }
		.course-fields label { font-size: 12px; color: var(--vscode-descriptionForeground); }
		.course-fields input.version { width: 8em; }
		.status.lines { display: block; }
		#notesBody p { margin: 4px 0; font-size: 12px; line-height: 1.4; max-width: 900px; }
`,
		// Each step's title and introduction from notebookCourse.toml, then its controls
		steps: (data.steps ?? []).map(step => ({ id: `step-${step.id}`, title: step.title, bodyHtml: stepIntroHtml(step) + (controls[step.id] ?? '') })),
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	const SPINNER = '${spinnerSvg}';
	function element(tag, className, content) {
		const node = document.createElement(tag);
		if (className) { node.className = className; }
		if (content !== undefined) { node.textContent = content; }
		return node;
	}
	function esc(value) {
		return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	}
${pageHelpersScript}

	const byId = id => document.getElementById(id);
	const coursesSelect = byId('courses');
	const courseTemplate = byId('courseTemplate');
	const makeStatus = byId('makeStatus');
	const fields = [...document.querySelectorAll('[data-field]')];
	let state;
	let shownCourse;

	for (const command of ['newCourse', 'addFolder', 'addFiles', 'templates', 'install', 'showFile']) {
		byId(command).addEventListener('click', () => vscode.postMessage({ command }));
	}
	coursesSelect.addEventListener('change', () => vscode.postMessage({ command: 'choose', folder: coursesSelect.value }));
	courseTemplate.addEventListener('change', () => vscode.postMessage({ command: 'course', field: 'template', value: courseTemplate.value }));
	for (const field of fields) {
		field.addEventListener('change', () => vscode.postMessage({ command: 'course', field: field.dataset.field, value: field.value }));
	}
	byId('make').addEventListener('click', () => {
		makeStatus.className = 'small status';
		makeStatus.innerHTML = SPINNER;
		byId('notes').hidden = true;
		setMaking(true);
		vscode.postMessage({ command: 'make' });
	});

	/** A field of a notebook, which sends what is written in it. */
	function textField(notebook, field, value, hint) {
		const input = element('input');
		input.type = 'text';
		input.value = value;
		input.placeholder = hint;
		input.dataset.key = field + ':' + notebook.id;
		input.addEventListener('change', () => vscode.postMessage({ command: 'notebook', id: notebook.id, field, value: input.value }));
		return input;
	}
	/** A button of a notebook's row, which sends its command. */
	function rowButton(notebook, label, tip, message, className) {
		const button = element('button', 'link' + (className ? ' ' + className : ''), label);
		button.title = tip;
		button.setAttribute('aria-label', tip);
		button.dataset.key = message.command + (message.by || '') + ':' + notebook.id;
		button.addEventListener('click', () => vscode.postMessage({ ...message, id: notebook.id }));
		return button;
	}
	function cell(className, ...children) {
		const node = element('td', className);
		node.append(...children);
		return node;
	}

	function renderNotebooks(notebooks) {
		const body = byId('notebooksBody');
		body.textContent = '';
		notebooks.forEach((notebook, index) => {
			const row = element('tr', notebook.leftOut ? 'left' : '');
			const tick = element('input');
			tick.type = 'checkbox';
			tick.checked = !notebook.leftOut;
			tick.title = TEXT.include;
			tick.dataset.key = 'include:' + notebook.id;
			tick.addEventListener('change', () => vscode.postMessage({ command: 'include', id: notebook.id, on: tick.checked }));
			const part = textField(notebook, 'part', notebook.part, TEXT.partHint);
			part.setAttribute('list', 'parts');
			const file = rowButton(notebook, notebook.file, format(TEXT.openFile, notebook.file), { command: 'open' });
			const place = element('span', 'yellow');
			place.append(file);
			const up = rowButton(notebook, '\u2191', TEXT.up, { command: 'move', by: -1 }, 'arrow');
			const down = rowButton(notebook, '\u2193', TEXT.down, { command: 'move', by: 1 }, 'arrow');
			up.disabled = index === 0;
			down.disabled = index === notebooks.length - 1;
			row.append(
				cell('check', tick),
				cell('', textField(notebook, 'title', notebook.title, '')),
				cell('partCell', part),
				cell('fileCell', place, ...(notebook.present ? [] : [element('div', 'missing', TEXT.missing)])),
				cell('moves', up, down, rowButton(notebook, TEXT.remove, TEXT.removeTip, { command: 'remove' })),
			);
			body.append(row);
		});
		byId('parts').replaceChildren(...[...new Set(notebooks.map(notebook => notebook.part).filter(Boolean))].map(part => new Option(part, part)));
		byId('notebooks').hidden = !notebooks.length;
	}

	function renderTemplates(course) {
		const body = byId('templatesBody');
		body.textContent = '';
		const notebooks = course ? course.notebooks.filter(notebook => !notebook.leftOut) : [];
		// The templates, and the one chosen when it is not among them: a template of the user's deleted, or on another computer
		const options = chosen => [...state.templates, ...(chosen && !state.templates.some(template => template.id === chosen) ? [{ id: chosen, name: format(TEXT.noTemplate, chosen.replace(/^own-/, '')) }] : [])];
		const ofCourse = course ? course.template : state.templates[0].id;
		courseTemplate.replaceChildren(...options(ofCourse).map(template => new Option(template.name, template.id)));
		courseTemplate.value = ofCourse;
		for (const notebook of notebooks) {
			const select = element('select');
			select.append(new Option(format(TEXT.ofCourse, courseTemplate.selectedOptions[0].text), ''), ...options(notebook.template).map(template => new Option(template.name, template.id)));
			select.value = notebook.template;
			select.dataset.key = 'template:' + notebook.id;
			select.addEventListener('change', () => vscode.postMessage({ command: 'notebook', id: notebook.id, field: 'template', value: select.value }));
			const row = element('tr');
			row.append(cell('', notebook.title), cell('', select), cell('', rowButton(notebook, TEXT.preview, TEXT.preview, { command: 'preview' })));
			body.append(row);
		}
		byId('templatesTable').hidden = !notebooks.length;
	}

	/** Nothing of the course is changed while it is made. */
	function setMaking(making) {
		const none = !state || !state.course;
		for (const id of ['addFolder', 'addFiles', 'make', 'courseTemplate']) { byId(id).disabled = making || none; }
		for (const field of fields) { field.disabled = making || none; }
		coursesSelect.disabled = making || !state || !state.courses.length;
		byId('newCourse').disabled = making;
		for (const id of ['install', 'showFile']) { byId(id).disabled = making || !state || !state.madeFile; }
		for (const control of document.querySelectorAll('#notebooksBody input, #notebooksBody button, #templatesBody select, #templatesBody button')) {
			if (making) { control.disabled = true; }
		}
	}

	function render(message) {
		// The field in use keeps its place, and what is being written in it
		const active = document.activeElement;
		const key = active && active.dataset ? active.dataset.key || active.id : '';
		const same = message.chosen === shownCourse;
		const written = same && active && active.tagName === 'INPUT' && active.type === 'text' ? { value: active.value, start: active.selectionStart, end: active.selectionEnd } : undefined;
		state = message;
		const course = message.course;
		coursesSelect.replaceChildren(...message.courses.map(other => new Option(other.title, other.folder)));
		coursesSelect.value = message.chosen;
		byId('noCourse').hidden = !!course;
		byId('noNotebooks').hidden = !course || !!course.notebooks.length;
		renderNotebooks(course ? course.notebooks : []);
		renderTemplates(course);
		for (const field of fields) {
			if (!same || field !== active) { field.value = course ? course[field.dataset.field] : ''; }
		}
		byId('madeFile').hidden = !message.madeFile;
		byId('madeFileName').textContent = message.madeFile;
		if (!same || !course) {
			shownCourse = message.chosen;
			makeStatus.className = 'small status';
			makeStatus.textContent = course ? '' : TEXT.chooseFirst;
			byId('notes').hidden = true;
		}
		setMaking(message.making);
		const again = key && (document.querySelector('[data-key="' + CSS.escape(key) + '"]') || byId(key));
		if (again && again !== document.activeElement) {
			again.focus();
			if (written && again.dataset.key) {
				if (again.value !== written.value) { again.value = written.value; }
				again.setSelectionRange(written.start, written.end);
			}
		}
	}

	function showNotes(notes) {
		byId('notesBody').replaceChildren(...notes.map(({ title, notes }) => {
			const line = element('p');
			line.append(element('strong', '', title + ': '), notes.join(' '));
			return line;
		}));
		byId('notes').hidden = !notes.length;
	}

	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command === 'state') {
			render(message);
		} else if (message.command === 'progress') {
			makeStatus.innerHTML = SPINNER + ' ' + esc(format(TEXT.reading, message.done, message.total));
		} else if (message.command === 'problem') {
			makeStatus.className = 'small status lines error';
			makeStatus.replaceChildren(...message.lines.map(line => element('div', '', line)));
		} else if (message.command === 'made') {
			makeStatus.className = 'small status';
			makeStatus.textContent = format(message.panels === 1 ? TEXT.madeOne : TEXT.made, message.version, message.panels);
			showNotes(message.notes);
		}
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

// Compose > New Panels > Course from Notebooks...
registerAction2(class extends Action2 {
	constructor() {
		super({ id: NOTEBOOK_COURSE_COMMAND_ID, title: localize2('notebookCourse.action', "Course from Notebooks..."), f1: true });
	}
	run(accessor: ServicesAccessor): void {
		openCoursePage(accessor);
	}
});
