/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { mnemonicButtonLabel } from '../../../../base/common/labels.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../base/common/network.js';
import { isAbsolute } from '../../../../base/common/path.js';
import { basename, extUriBiasedIgnorePathCase, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, MenuRegistry, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ConfigurationScope, Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { IDialogService, IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IEnvironmentService } from '../../../../platform/environment/common/environment.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { TitleBarOpenMenu } from '../../../browser/parts/titlebar/pollisTitleBarStart.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IViewsService } from '../../../services/views/common/viewsService.js';
import { IExplorerService } from '../../files/browser/files.js';
import { VIEW_ID as EXPLORER_VIEW_ID } from '../../files/common/files.js';

// The Pollis Cabinet: an ordinary folder, marked by pollis.toml, for the user's own work and the copies they
// choose to save, outside Pollis. Pollis itself keeps preferences and machine state (~/.pollis and its user
// data folder). A workspace has a folder for each kind of file, which Pollis looks in first: pollis.toml names
// them, so that a folder renamed there is still found (internal-reports/pollis-cabinet-spec.md). Pollis remembers
// where the Pollis Cabinet is in the setting pollis.cabinet.location, so that it is found in a window where it is not open.

export const NEW_POLLIS_CABINET_COMMAND_ID = 'pollis.cabinet.new';
export const OPEN_POLLIS_CABINET_COMMAND_ID = 'pollis.cabinet.open';

const MARKER_FILE = 'pollis.toml';

/** The setting that remembers the folder of the user's Pollis Cabinet, the last one created or opened. */
const LOCATION_SETTING = 'pollis.cabinet.location';

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pollisCabinet',
	title: localize('pollisCabinet.configurationTitle', "Pollis Cabinet"),
	type: 'object',
	properties: {
		[LOCATION_SETTING]: {
			type: 'string',
			default: '',
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('pollisCabinet.locationSetting', "The full path of the folder of your Pollis Cabinet, the filing cabinet of your work, where Pollis saves your work and the copies you choose to save, also when the Pollis Cabinet is not open in the window. Pollis sets it when you create or open a Pollis Cabinet, or open a folder that is one; a Pollis Cabinet open in the window is used before it."),
		},
	},
});

/** The kinds of file a Pollis Cabinet has a folder for. */
export type PollisCabinetFolder = 'data' | 'knowledge_base' | 'reports' | 'methods' | 'workflows' | 'panels' | 'templates' | 'toolboxes' | 'programs' | 'orchestration' | 'games' | 'works' | 'documents' | 'models' | 'excel' | 'calc' | 'changes';

/** The folder of each kind, as a new workspace names it, what its README says it holds, and its subfolders. */
const FOLDERS: Readonly<Record<PollisCabinetFolder, { readonly name: string; readonly readme: string; readonly subfolders?: readonly string[] }>> = {
	data: { name: 'data', readme: 'Datasets of your own, and the copies of articles and data saved with Save a Copy... (Compose > Article Replication) and the WRDS page.' },
	knowledge_base: { name: 'knowledge_base', readme: 'Your own books, articles and reports, as PDF, Markdown or text files, which the Knowledge Base (Compose > Knowledge for AI Models) lists with its own texts and indexes. A text is of the type of its folder: books/, articles/ or reports/. Your references, the works you save or add in Pollis with your corrections, citation counts and abstracts, are in references/.', subfolders: ['books', 'articles', 'reports'] },
	reports: { name: 'reports', readme: 'The reports and slides that Pollis writes from notebooks, one folder each.' },
	methods: { name: 'methods', readme: 'Your methods, one folder each.' },
	workflows: { name: 'workflows', readme: 'Your workflows.' },
	panels: { name: 'panels', readme: 'Your panels, which Compose > New Panels writes with your coding agent, each its TOML with its wiki and notebook folders.' },
	templates: { name: 'templates', readme: 'Your templates of panels, which Compose > New Panels > Panel Templates... makes, one TOML file each: what the headings of a notebook become, what is open when the panel opens, whether code comes before its text, the parts of the page shown, and its skin. The skins you make there are in skins/, one TOML file each. A template or a skin that someone sends you is listed there once its file is in its folder.' },
	toolboxes: { name: 'toolboxes', readme: 'The toolboxes you make to share your panels, for a course say, which Compose > Package a Toolbox... builds with your coding agent, one folder each: its spec, toolbox.toml, which menu entries it holds and in what order, the sources of its vignette, its README, and the .vsix files built from it, in dist/. A course made by Compose > New Panels > Course from Notebooks... has a folder here too: its course.toml, which names its notebooks, and its .vsix files in dist/. The toolboxes you install stay in Pollis.' },
	programs: { name: 'programs', readme: 'The programs and libraries compiled from your Julia code on the pages of Compose > Compilation Lab: executables in executables/ and shared libraries in shared_libraries/, one folder for each tool that compiled them, Rust crates in rust/, DuckDB extensions in duckdb_extensions/, and WebAssembly modules in webassembly/; and the programs of Compose > Historical Languages, in fortran/ and fortress/.', subfolders: ['executables', 'shared_libraries', 'rust', 'duckdb_extensions', 'webassembly', 'fortran', 'fortress'] },
	orchestration: { name: 'orchestration', readme: 'The studies of Compose > Orchestration, where coding agents work on research together, one folder each: those of Many Analysts in many-analysts/, each with its question, its data, a folder for each analyst and the results.', subfolders: ['many-analysts'] },
	games: { name: 'games', readme: 'The games of Compose > Simulation Games that you ran as facilitator, by case and then one folder each: game.toml with its teams and seed, and a folder for each round with the teams\' decisions, the state of the model and the results; and, in cases, the cases you write with Compose > Simulation Games > Create a Simulation Game...' },
	works: { name: 'works', readme: 'The scanned works you read in Explore > Automatic Text Transcription > Check and Correct a Transcription and add to the Pollis Cabinet, one folder each: its record, work.toml, with its contents, its own words and its glossary, and its snippets in snippets/, each with its corrections and translations. The scans themselves stay in ~/.pollis/works.' },
	documents: { name: 'documents', readme: 'Your own documents, written in LaTeX, which Help > Documentation > User Documents lists and compiles with PollisTeX: a .tex file here, or in a folder of its own, with its .bib files and its images in resources/. Edit the LaTeX Source, in the title bar of the PDF Viewer, copies a document of Pollis here, a guide or a vignette, to make it yours.' },
	models: { name: 'models', readme: 'The trained models you download, by kind: those of automatic text recognition in atr/, which Zenodo Repository (Explore > Online Data Sources) and Seshat.jl save each in a folder named after it, and Browse Text Recognition Models by Script Type (Explore > Automatic Text Transcription) lists.', subfolders: ['atr'] },
	excel: { name: 'excel', readme: 'The startup file of Pollis in Excel and Pollis in Calc, startup.jl: the Julia code run when Julia\'s server for Excel and LibreOffice Calc starts (Compose > Spreadsheets Lab > Create a Julia Excel Add-On and Create a Julia Calc Add-On), with the packages your worksheets use and the functions you make worksheet functions with @excel.' },
	calc: { name: 'calc', readme: 'Your spreadsheets of LibreOffice Calc that call Julia, with JL_EVAL, JL_CALL and the functions registered with @excel: Create a Julia Calc Add-On (Compose > Spreadsheets Lab) makes this folder a trusted location of LibreOffice, so that the formulas of a spreadsheet saved here compute under LibreOffice\'s default macro security.' },
	changes: { name: 'changes', readme: 'Your changes to the panels, workflows, wikis and notebooks that come with Pollis and its toolboxes, one small file each.' },
};

/** The folders that pollis.toml names in its [folders] table, by kind: each a path inside the Pollis Cabinet. */
function namedFolders(toml: string): Partial<Record<PollisCabinetFolder, string>> {
	const named: Partial<Record<PollisCabinetFolder, string>> = {};
	let inFolders = false;
	for (const line of toml.split(/\r?\n/)) {
		const table = /^\s*\[(?<table>[^\]]+)\]/.exec(line);
		if (table) {
			inFolders = table.groups!.table.trim() === 'folders';
			continue;
		}
		const entry = inFolders ? /^\s*(?<kind>\w+)\s*=\s*"(?<path>[^"]*)"/.exec(line) : null;
		const path = entry?.groups!.path.trim();
		// A path inside the Pollis Cabinet only: not absolute, and never up out of it
		if (entry && Object.hasOwn(FOLDERS, entry.groups!.kind) && path && !/^([a-zA-Z]:|[\\/])/.test(path) && !path.split(/[\\/]/).includes('..')) {
			named[entry.groups!.kind as PollisCabinetFolder] = path;
		}
	}
	return named;
}

/** The first folder open in the window that is a Pollis Cabinet. */
async function findOpenPollisCabinet(contextService: IWorkspaceContextService, fileService: IFileService): Promise<URI | undefined> {
	for (const folder of contextService.getWorkspace().folders) {
		if (await fileService.exists(joinPath(folder.uri, MARKER_FILE))) {
			return folder.uri;
		}
	}
	return undefined;
}

/**
 * The Pollis Cabinet: the first folder open in the window that is one, else the one the setting remembers, when it
 * is still a Pollis Cabinet.
 */
export async function findPollisCabinet(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService): Promise<URI | undefined> {
	const open = await findOpenPollisCabinet(contextService, fileService);
	if (open) {
		return open;
	}
	const remembered = rememberedPollisCabinet(configurationService);
	return remembered && await fileService.exists(joinPath(remembered, MARKER_FILE)) ? remembered : undefined;
}

/** The folder the setting remembers as the user's Pollis Cabinet, when it holds a full path. */
function rememberedPollisCabinet(configurationService: IConfigurationService): URI | undefined {
	const path = configurationService.getValue<string>(LOCATION_SETTING)?.trim();
	return path && isAbsolute(path) ? URI.file(path) : undefined;
}

/** Remembers `folder` as the user's Pollis Cabinet, when it is a folder of this computer. */
async function rememberPollisCabinet(configurationService: IConfigurationService, folder: URI): Promise<void> {
	if (folder.scheme === Schemas.file && configurationService.getValue<string>(LOCATION_SETTING) !== folder.fsPath) {
		await configurationService.updateValue(LOCATION_SETTING, folder.fsPath, ConfigurationTarget.USER);
	}
}

/** Remembers the Pollis Cabinet open in the window, when Pollis starts and when the folders of the window change. */
class RememberPollisCabinet extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.rememberPollisCabinet';

	constructor(
		@IWorkspaceContextService private readonly contextService: IWorkspaceContextService,
		@IFileService private readonly fileService: IFileService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
	) {
		super();
		this._register(this.contextService.onDidChangeWorkspaceFolders(() => this.remember()));
		this.remember();
	}

	private async remember(): Promise<void> {
		const open = await findOpenPollisCabinet(this.contextService, this.fileService);
		if (open) {
			await rememberPollisCabinet(this.configurationService, open);
		}
	}
}

registerWorkbenchContribution2(RememberPollisCabinet.ID, RememberPollisCabinet, WorkbenchPhase.Eventually);

/**
 * The folder of `kind` in the Pollis Cabinet `workspace`, as its pollis.toml names it, else as a new workspace
 * names it; made, with its README, the first time it is needed in a Pollis Cabinet that does not have it.
 */
export async function pollisCabinetFolder(fileService: IFileService, workspace: URI, kind: PollisCabinetFolder): Promise<URI> {
	const folder = await pollisCabinetFolderPath(fileService, workspace, kind);
	if (!await fileService.exists(folder)) {
		await makeFolder(fileService, folder, kind);
	}
	return folder;
}

/** Where the folder of `kind` is in the Pollis Cabinet `workspace`, as its pollis.toml names it, without making it. */
export async function pollisCabinetFolderPath(fileService: IFileService, workspace: URI, kind: PollisCabinetFolder): Promise<URI> {
	const toml = await fileService.readFile(joinPath(workspace, MARKER_FILE)).then(content => content.value.toString(), () => '');
	return joinPath(workspace, namedFolders(toml)[kind] ?? FOLDERS[kind].name);
}

/** Where a saved copy goes by default: the data folder of the Pollis Cabinet, else the first open folder. */
export async function defaultCopyFolder(contextService: IWorkspaceContextService, fileService: IFileService, configurationService: IConfigurationService): Promise<URI | undefined> {
	const workspace = await findPollisCabinet(contextService, fileService, configurationService);
	return workspace ? pollisCabinetFolder(fileService, workspace, 'data') : contextService.getWorkspace().folders[0]?.uri;
}

/** Whether a location is inside Pollis: its home folder (~/.pollis) or its user data folder. */
export function isInsidePollis(resource: URI, pathService: IPathService, environmentService: IEnvironmentService): boolean {
	const pollisHome = joinPath(pathService.userHome({ preferLocal: true }), '.pollis');
	const userData = extUriBiasedIgnorePathCase.dirname(environmentService.userRoamingDataHome);
	return [pollisHome, userData].some(folder => extUriBiasedIgnorePathCase.isEqualOrParent(resource, folder));
}

/** The pollis.toml of a new Pollis Cabinet named `name`, naming its folders. */
function markerToml(name: string): string {
	return [
		'# A Pollis Cabinet: your own work, and the copies you choose to save, kept outside Pollis.',
		'',
		`name = "${name.replace(/[\\"]/g, '\\$&')}"`,
		'',
		'# The folder of each kind of file, which Pollis looks in first. A folder renamed on disk is renamed here too.',
		'[folders]',
		...Object.entries(FOLDERS).map(([kind, folder]) => `${kind} = "${folder.name}"`),
		'',
	].join('\n');
}

/** Makes the folder of `kind` at `folder`, with its README and its subfolders. */
async function makeFolder(fileService: IFileService, folder: URI, kind: PollisCabinetFolder): Promise<void> {
	await fileService.createFolder(folder);
	const readme = joinPath(folder, 'README.md');
	if (!await fileService.exists(readme)) {
		await fileService.writeFile(readme, VSBuffer.fromString(`${FOLDERS[kind].readme}\n`));
	}
	for (const subfolder of FOLDERS[kind].subfolders ?? []) {
		await fileService.createFolder(joinPath(folder, subfolder));
	}
}

/** Makes `folder` a Pollis Cabinet, keeping what it has: its pollis.toml, unless it has one, and its folders. */
async function makeCabinet(fileService: IFileService, folder: URI): Promise<void> {
	await fileService.createFolder(folder);
	const marker = joinPath(folder, MARKER_FILE);
	if (!await fileService.exists(marker)) {
		await fileService.writeFile(marker, VSBuffer.fromString(markerToml(basename(folder))));
	}
	for (const kind of Object.keys(FOLDERS) as PollisCabinetFolder[]) {
		await pollisCabinetFolder(fileService, folder, kind);
	}
}

/** The first of `folders` that exists. */
async function firstExisting(fileService: IFileService, folders: readonly (URI | undefined)[]): Promise<URI | undefined> {
	for (const folder of folders) {
		if (folder && await fileService.exists(folder)) {
			return folder;
		}
	}
	return undefined;
}

/** The folder Documents of the user, where a Pollis Cabinet is made by default. */
function documentsFolder(pathService: IPathService): URI {
	return joinPath(pathService.userHome({ preferLocal: true }), 'Documents');
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: NEW_POLLIS_CABINET_COMMAND_ID,
			title: localize2('pollisCabinet.new', "Create a Pollis Cabinet..."),
			category: localize2('pollisCabinet.category', "Pollis"),
			f1: true,
			menu: { id: MenuId.MenubarFileMenu, group: '3_workspace', order: 0 },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const fileDialogService = accessor.get(IFileDialogService);
		const fileService = accessor.get(IFileService);
		const hostService = accessor.get(IHostService);
		const pathService = accessor.get(IPathService);
		const environmentService = accessor.get(IEnvironmentService);
		const configurationService = accessor.get(IConfigurationService);

		// A new folder, named in a save dialog, so that the folder it opens in never becomes the Pollis Cabinet by itself;
		// the name offered is one not taken yet in Documents, with no space, so that paths to it need no quoting in
		// scripts, the terminal or LaTeX
		const documents = documentsFolder(pathService);
		const name = 'PollisCabinet';
		let offered = joinPath(documents, name);
		for (let n = 2; await fileService.exists(offered); n++) {
			offered = joinPath(documents, `${name}${n}`);
		}
		const folder = await fileDialogService.showSaveDialog({
			title: localize('pollisCabinet.pick', "Name the Folder of the New Pollis Cabinet"),
			saveLabel: mnemonicButtonLabel(localize({ key: 'pollisCabinet.pickLabel', comment: ['&& denotes a mnemonic'] }, "&&Create")),
			defaultUri: offered,
		});
		if (!folder) {
			return;
		}
		if (isInsidePollis(folder, pathService, environmentService)) {
			throw new Error(localize('pollisCabinet.insidePollis', "A Pollis Cabinet keeps your work outside Pollis: choose a folder outside {0}.", folder.fsPath));
		}
		// A file of that name cannot hold the Pollis Cabinet; a folder of that name becomes it, keeping what it has
		const existing = await fileService.exists(folder) ? await fileService.stat(folder) : undefined;
		if (existing && !existing.isDirectory) {
			throw new Error(localize('pollisCabinet.isFile', "{0} is a file: give the Pollis Cabinet another name.", basename(folder)));
		}
		await makeCabinet(fileService, folder);
		await rememberPollisCabinet(configurationService, folder);
		await hostService.openWindow([{ folderUri: folder }], { forceReuseWindow: true });
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_POLLIS_CABINET_COMMAND_ID,
			title: localize2('pollisCabinet.open', "Open Pollis Cabinet..."),
			category: localize2('pollisCabinet.category', "Pollis"),
			f1: true,
			menu: { id: MenuId.MenubarFileMenu, group: '3_workspace', order: 1 },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const fileDialogService = accessor.get(IFileDialogService);
		const fileService = accessor.get(IFileService);
		const hostService = accessor.get(IHostService);
		const pathService = accessor.get(IPathService);
		const environmentService = accessor.get(IEnvironmentService);
		const configurationService = accessor.get(IConfigurationService);
		const dialogService = accessor.get(IDialogService);

		// The dialog starts in the remembered Pollis Cabinet, else in the one that New makes by default, when there is one
		const documents = documentsFolder(pathService);
		const usual = [rememberedPollisCabinet(configurationService), joinPath(documents, 'PollisCabinet')];
		const picked = await fileDialogService.showOpenDialog({
			title: localize('pollisCabinet.openTitle', "Open a Pollis Cabinet"),
			openLabel: mnemonicButtonLabel(localize({ key: 'pollisCabinet.openLabel', comment: ['&& denotes a mnemonic'] }, "&&Open")),
			canSelectFolders: true,
			canSelectFiles: false,
			canSelectMany: false,
			defaultUri: await firstExisting(fileService, usual) ?? documents,
		});
		const folder = picked?.[0];
		if (!folder) {
			return;
		}
		if (isInsidePollis(folder, pathService, environmentService)) {
			throw new Error(localize('pollisCabinet.insidePollis', "A Pollis Cabinet keeps your work outside Pollis: choose a folder outside {0}.", folder.fsPath));
		}
		// A folder that is not one yet becomes one if the user agrees, keeping what it has; one that is gets the folders it lacks
		if (!await fileService.exists(joinPath(folder, MARKER_FILE))) {
			const { confirmed } = await dialogService.confirm({
				message: localize('pollisCabinet.makeIt', "Make {0} a Pollis Cabinet?", basename(folder)),
				detail: localize('pollisCabinet.makeItDetail', "A Pollis Cabinet is the filing cabinet of your work. Pollis adds pollis.toml and its folders, data, knowledge_base, reports, methods, workflows, panels, templates, toolboxes, programs, orchestration, games and changes, each with a README, and keeps everything the folder has."),
				primaryButton: localize({ key: 'pollisCabinet.makeItButton', comment: ['&& denotes a mnemonic'] }, "&&Make It a Pollis Cabinet"),
			});
			if (!confirmed) {
				return;
			}
		}
		await makeCabinet(fileService, folder);
		await rememberPollisCabinet(configurationService, folder);
		await hostService.openWindow([{ folderUri: folder }], { forceReuseWindow: true });
	}
});

/** What the dialogs of the title bar's Open let the user pick. */
const enum OpenKind {
	FileOrFolder,
	File,
	Folder,
}

/**
 * The dialogs of the title bar's Open. Each starts in the Pollis Cabinet, else in the user's home folder. A file
 * picked opens in an editor. A folder picked inside the folder open in the window is shown in the Explorer, expanded
 * and selected, so the window, its REPL and its Pollis Cabinet stay as they are; a folder outside replaces the
 * window's folder, as File > Open Folder... does.
 */
async function pickAndShow(accessor: ServicesAccessor, kind: OpenKind): Promise<void> {
	const contextService = accessor.get(IWorkspaceContextService);
	const fileService = accessor.get(IFileService);
	const configurationService = accessor.get(IConfigurationService);
	const pathService = accessor.get(IPathService);
	const fileDialogService = accessor.get(IFileDialogService);
	const editorService = accessor.get(IEditorService);
	const hostService = accessor.get(IHostService);
	const viewsService = accessor.get(IViewsService);
	const explorerService = accessor.get(IExplorerService);
	const commandService = accessor.get(ICommandService);

	const start = await findPollisCabinet(contextService, fileService, configurationService) ?? await pathService.userHome({ preferLocal: true });
	const picked = (await fileDialogService.showOpenDialog({
		canSelectFiles: kind !== OpenKind.Folder,
		canSelectFolders: kind !== OpenKind.File,
		canSelectMany: false,
		defaultUri: start,
	}))?.[0];
	if (!picked) {
		return;
	}
	const isFolder = kind === OpenKind.Folder || (kind === OpenKind.FileOrFolder && (await fileService.stat(picked)).isDirectory);
	if (!isFolder) {
		await editorService.openEditor({ resource: picked, options: { pinned: true } });
		return;
	}
	if (!contextService.isInsideWorkspace(picked)) {
		await hostService.openWindow([{ folderUri: picked }], { forceNewWindow: false });
		return;
	}
	await viewsService.openView(EXPLORER_VIEW_ID, true);
	// The folder open in the window is the Explorer's root, shown already; one inside it is selected, then expanded
	if (!contextService.getWorkspace().folders.some(folder => extUriBiasedIgnorePathCase.isEqual(folder.uri, picked))) {
		await explorerService.select(picked, true);
		await commandService.executeCommand('list.expand');
	}
}

// The dialogs of the title bar's Open: the button opens the one for a file or a folder on macOS, for a file elsewhere;
// its menu lists the one for a folder
registerAction2(class extends Action2 {
	constructor() {
		super({ id: 'pollis.titleBar.openFileFolder', title: localize2('pollis.openFileOrFolder', "Open File or Folder in the Pollis Cabinet...") });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return pickAndShow(accessor, OpenKind.FileOrFolder);
	}
});
registerAction2(class extends Action2 {
	constructor() {
		super({ id: 'pollis.titleBar.openFile', title: localize2('pollis.openFile', "Open File in the Pollis Cabinet...") });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return pickAndShow(accessor, OpenKind.File);
	}
});
registerAction2(class extends Action2 {
	constructor() {
		super({ id: 'pollis.titleBar.openFolder', title: localize2('pollis.openFolder', "Folder..."), menu: { id: TitleBarOpenMenu, group: '1_open', order: 3 } });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return pickAndShow(accessor, OpenKind.Folder);
	}
});
// Below Folder..., the dialog that opens a Pollis Cabinet (File > Open Pollis Cabinet...)
MenuRegistry.appendMenuItem(TitleBarOpenMenu, { command: { id: OPEN_POLLIS_CABINET_COMMAND_ID, title: localize('pollis.openPollisCabinet', "Pollis Cabinet...") }, group: '1_open', order: 4 });
