/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Save Panel As...: the panel of the active tab saved as a folder, by the icon of the bar on the right edge of the panel,
// by File > Save Panel As... or by Cmd+Shift+S while a panel is the active tab. The folder holds the panel's TOML, with the
// user's own Example Code, tabs and Next Steps (the Julia files of ~/.pollis/examples/<id>) and the values chosen in its
// inputs (chosenInputs.ts) in it, and its wikis and notebooks, the user's own versions where there are, in wiki/ and
// notebooks/ beside it, which the TOML names by paths relative to it: the folder can be moved or shared, and Open Panel
// from File... opens it with its Learn More. A Classical
// panel is written from its data (classicalPanelToml), built in or not; a panel of another style from the TOML it was
// made from (a notebook's, or a file's), or, built into Pollis, from its data (panelDataToml), with the user's code of
// its steps in it.

import { localize, localize2 } from '../../../../../nls.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { KeyCode, KeyMod } from '../../../../../base/common/keyCodes.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { basename, dirname, extname, joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { Action2, MenuId, registerAction2 } from '../../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService, RawContextKey } from '../../../../../platform/contextkey/common/contextkey.js';
import { IDialogService, IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { KeybindingWeight } from '../../../../../platform/keybinding/common/keybindingsRegistry.js';
import { INotificationService, Severity } from '../../../../../platform/notification/common/notification.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../../common/contributions.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { findPollisCabinet, pollisCabinetFolder } from '../../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { WebviewInput } from '../../../webviewPanel/browser/webviewEditorInput.js';
import { IScaffoldPanel, isScaffoldPanelInput, markScaffoldPanelSaved, onDidChangeOpenScaffoldPanels, scaffoldPanelOf } from '../commands/scaffold.command.js';
import { customCopyOverlayUri } from '../common/customCopyFileSystem.js';
import { IScaffoldPanelData } from '../common/model.types.js';
import { classicalPanelToml, panelDataToml, panelTomlText } from '../common/panelToml.js';
import { classicalWithUserCode, IChosenInputs, isTable, IUserCode, treeWithChosenInputs, treeWithUserCode } from '../common/panelUserCode.js';
import { parseToml, TomlValue } from '../common/tomlPanelData.js';
import { ISavedCatalogue, savedCatalogueImages, savedCatalogueWithImages } from '../webviews/scaffoldCatalogue.js';
import { scaffoldPageOptions } from '../webviews/scaffoldParts.js';
import { webviewRootResourceAuthority } from '../../../webview/common/webview.js';
import { chosenInputsOf } from './chosenInputs.js';
import { liveBoxes } from './liveResults.js';
import { OPEN_PANEL_FILE_COMMAND_ID, SAVE_PANEL_AS_COMMAND_ID } from './scaffold.handler.js';

/** Whether the active tab is a panel of the scaffold, which Save Panel As saves. */
const SCAFFOLD_PANEL_ACTIVE = new RawContextKey<boolean>('pollisScaffoldPanelActive', false, localize('savePanel.activeKey', "Whether the active tab is a panel that Save Panel As can save"));

/** The Julia files of a folder of the user's code, by their names without .jl, in the order they were made. */
async function juliaFiles(fileService: IFileService, folder: URI): Promise<{ readonly name: string; readonly code: string }[]> {
	if (!await fileService.exists(folder)) {
		return [];
	}
	const stat = await fileService.resolve(folder, { resolveMetadata: true });
	const files = (stat.children ?? []).filter(child => !child.isDirectory && child.name.endsWith('.jl')).sort((a, b) => a.ctime - b.ctime);
	const read: { name: string; code: string }[] = [];
	for (const file of files) {
		read.push({ name: file.name.replace(/\.jl$/, ''), code: (await fileService.readFile(file.resource)).value.toString().replace(/\s+$/, '') });
	}
	return read;
}

/** The user's own code of the panel `panelId`. */
async function userCode(fileService: IFileService, pathService: IPathService, storageService: IStorageService, panelId: string): Promise<IUserCode> {
	const folder = joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', 'examples', panelId);
	return {
		tabs: new Map((await juliaFiles(fileService, folder)).map(file => [file.name, file.code])),
		boxes: new Map((await juliaFiles(fileService, joinPath(folder, 'next-steps'))).map(file => [file.name, file.code])),
		added: await juliaFiles(fileService, joinPath(folder, 'added')),
		live: new Map(Object.entries(liveBoxes(storageService, panelId))),
	};
}

/** Where a wiki or notebook is copied to in the folder: under `folder`, its path without its panel's folder. */
function documentPath(kind: 'wiki' | 'notebooks', file: string): string {
	const parts = file.replace(/^\/+/, '').split('/');
	return `${kind}/${(parts.length > 1 ? parts.slice(1) : parts).join('/')}`;
}

/**
 * The wikis or notebooks `entries` copied into the folder `folder`, each read as Pollis shows it (the user's own version
 * of a bundled one where there is one), and named in the TOML by its path relative to the folder; a link to the web is
 * kept as it is. `missing` gets the names of those that could not be read.
 */
async function copiedDocuments(fileService: IFileService, folder: URI, kind: 'wiki' | 'notebooks', entries: unknown[], missing: string[]): Promise<unknown[]> {
	const copied: unknown[] = [];
	for (const entry of entries) {
		if (!isTable(entry) || entry.separator === true || typeof entry.name !== 'string') {
			copied.push(entry);
			continue;
		}
		let source: URI | undefined;
		let path: string | undefined;
		if (entry.bundled === true && typeof entry.file === 'string') {
			source = customCopyOverlayUri(kind === 'wiki' ? 'wiki' : 'notebook', entry.file);
			path = documentPath(kind, entry.file);
		} else if (typeof entry.url === 'string' && entry.url.startsWith('file:')) {
			source = URI.parse(entry.url);
			path = `${kind}/${basename(source)}`;
		}
		if (!source || !path) {
			copied.push(entry);
			continue;
		}
		try {
			const content = await fileService.readFile(source);
			await fileService.writeFile(joinPath(folder, ...path.split('/')), content.value);
			const { file: _file, ...rest } = entry;
			copied.push({ ...rest, url: path, bundled: false });
		} catch {
			missing.push(entry.name);
		}
	}
	return copied;
}

/** The notebook sections `sections`, their notebooks copied into the folder as copiedDocuments copies them. */
async function copiedNotebookSections(fileService: IFileService, folder: URI, sections: unknown[], missing: string[]): Promise<unknown[]> {
	const copied: unknown[] = [];
	for (const section of sections) {
		copied.push(isTable(section) && Array.isArray(section.notebooks)
			? { ...section, notebooks: await copiedDocuments(fileService, folder, 'notebooks', section.notebooks, missing) }
			: section);
	}
	return copied;
}

/** The file an image of a catalogue's cell shows, when it is one: a file's address, or that of a file as a webview reads it (asWebviewUri). */
function imageFile(address: string): URI | undefined {
	if (address.startsWith('file:')) {
		return URI.parse(address);
	}
	if (!address.startsWith('https:')) {
		return undefined;
	}
	const uri = URI.parse(address);
	return uri.authority === `file+.${webviewRootResourceAuthority}` ? URI.file(uri.path) : undefined;
}

/**
 * The catalogue `catalogue` with the images of its cells that are files copied into images/ of the folder `folder`,
 * and named by their paths relative to it; those that cannot be read go in `missing`, and keep their addresses.
 */
async function catalogueWithCopiedImages(fileService: IFileService, folder: URI, catalogue: ISavedCatalogue, missing: string[]): Promise<ISavedCatalogue> {
	const copied = new Map<string, string>();
	const taken = new Set<string>();
	for (const address of savedCatalogueImages(catalogue)) {
		const file = imageFile(address);
		if (!file) {
			continue;
		}
		const extension = extname(file);
		const stem = basename(file).slice(0, basename(file).length - extension.length);
		let name = basename(file);
		for (let n = 2; taken.has(name); n++) {
			name = `${stem}-${n}${extension}`;
		}
		try {
			const target = joinPath(folder, 'images', name);
			if (target.toString() !== file.toString()) {
				await fileService.writeFile(target, (await fileService.readFile(file)).value);
			}
			taken.add(name);
			copied.set(address, `images/${name}`);
		} catch {
			missing.push(basename(file));
		}
	}
	return savedCatalogueWithImages(catalogue, address => copied.get(address) ?? address);
}

/** Whether a panel's data is that of a Classical panel: tabs, inputs and Example Code, no steps or sections. */
function isClassical(data: IScaffoldPanelData): boolean {
	return data.style === undefined;
}

/**
 * The TOML of `panel` saved in `folder`, with the user's code and the values `chosen` in its inputs in it, a Classical
 * panel opening on the tab they were seen on, and its wikis and notebooks copied there: written
 * from its data for a panel built into Pollis, from its own TOML for one made from a notebook or opened from a file.
 * `used` gets the keys of the user's code taken, `missing` the documents that could not be read. Throws when the data
 * holds a value TOML cannot write.
 */
async function savedToml(fileService: IFileService, panel: IScaffoldPanel, folder: URI, code: IUserCode, chosen: IChosenInputs | undefined, used: Set<string>, missing: string[]): Promise<string> {
	const withChosen = (tree: TomlValue) => chosen ? treeWithChosenInputs(tree, chosen.values) : tree;
	if (isClassical(panel.data)) {
		const data = withChosen(classicalWithUserCode(panel.data, code, used) as unknown as TomlValue) as unknown as IScaffoldPanelData;
		const wikis = await copiedDocuments(fileService, folder, 'wiki', [...data.wikis], missing);
		const notebookSections = await copiedNotebookSections(fileService, folder, [...data.notebookSections ?? []], missing);
		const options = scaffoldPageOptions(panel.id);
		const saved: IScaffoldPanelData = { ...data, wikis: wikis as IScaffoldPanelData['wikis'], notebookSections: notebookSections as IScaffoldPanelData['notebookSections'] };
		return classicalPanelToml(saved, {
			title: panel.title,
			viewType: panel.viewType,
			defaultModel: data.models?.find(model => model.id === chosen?.model)?.id ?? (options?.defaultModel || data.models?.[0]?.id),
			...(options?.decisionFirstColumn ? { decisionFirstColumn: options.decisionFirstColumn } : {}),
		});
	}
	// A catalogue is written from its data, its images copied: those of one opened from a file are beside that file
	const catalogue = panel.data.catalogue && await catalogueWithCopiedImages(fileService, folder, panel.data.catalogue, missing);
	const toml = catalogue
		? panelDataToml({ ...panel.data, catalogue }, { title: panel.title, viewType: panel.viewType })
		: panel.toml ?? panelDataToml(panel.data, { title: panel.title, viewType: panel.viewType });
	const tree = withChosen(treeWithUserCode(parseToml(toml), code, used));
	const wikis = await copiedDocuments(fileService, folder, 'wiki', Array.isArray(tree.wikis) ? tree.wikis : [], missing);
	const notebookSections = await copiedNotebookSections(fileService, folder, Array.isArray(tree.notebookSections) ? tree.notebookSections : [], missing);
	return panelTomlText({
		...tree,
		...(Array.isArray(tree.wikis) ? { wikis: wikis as TomlValue[] } : {}),
		...(Array.isArray(tree.notebookSections) ? { notebookSections: notebookSections as TomlValue[] } : {}),
	});
}

/**
 * The TOML a panel saved as `chosen` is written to: in a folder of the panel's own, named as the file, which is made
 * beside where the file was to go, so that its images, wikis and notebooks are not left loose among other files; or
 * `chosen` itself, when it is already in the folder of that name or replaces a file there is.
 */
async function panelTomlFile(fileService: IFileService, chosen: URI): Promise<URI> {
	const name = basename(chosen).replace(/\.toml$/i, '');
	return basename(dirname(chosen)) === name || await fileService.exists(chosen)
		? chosen
		: joinPath(dirname(chosen), name, `${name}.toml`);
}

/** Saves the panel of the active tab as a folder where the user chooses, by default in panels of the Pollis Cabinet. */
async function savePanelAs(accessor: ServicesAccessor): Promise<void> {
	const editorService = accessor.get(IEditorService);
	const fileService = accessor.get(IFileService);
	const fileDialogService = accessor.get(IFileDialogService);
	const pathService = accessor.get(IPathService);
	const notificationService = accessor.get(INotificationService);
	const contextService = accessor.get(IWorkspaceContextService);
	const configurationService = accessor.get(IConfigurationService);
	const storageService = accessor.get(IStorageService);
	const commandService = accessor.get(ICommandService);
	const dialogService = accessor.get(IDialogService);
	const input = editorService.activeEditor;
	const panel = scaffoldPanelOf(input);
	if (!panel || !(input instanceof WebviewInput)) {
		notificationService.info(localize('savePanel.noPanel', "Save Panel As saves the panel of the active tab: open a panel first."));
		return;
	}
	const workspace = await findPollisCabinet(contextService, fileService, configurationService);
	const defaultFolder = workspace ? await pollisCabinetFolder(fileService, workspace, 'panels') : await fileDialogService.defaultFilePath();
	const defaultUri = panel.file ?? joinPath(defaultFolder, `${panel.id}.toml`);
	const chosen = await fileDialogService.showSaveDialog({
		title: localize('savePanel.dialogTitle', "Save Panel As"),
		defaultUri,
		filters: [{ name: localize('savePanel.tomlFiles', "Panel TOML"), extensions: ['toml'] }],
	});
	if (!chosen) {
		return;
	}
	const file = await panelTomlFile(fileService, chosen);
	const folder = dirname(file);
	// The save dialog has asked about replacing the file chosen, not one in the panel's own folder
	if (file !== chosen && await fileService.exists(file)) {
		const { confirmed } = await dialogService.confirm({
			message: localize('savePanel.replace', "The folder {0} already holds a panel. Replace it?", basename(folder)),
			detail: folder.fsPath,
			primaryButton: localize({ key: 'savePanel.replaceButton', comment: ['&& denotes a mnemonic'] }, "&&Replace"),
		});
		if (!confirmed) {
			return;
		}
	}
	const code = await userCode(fileService, pathService, storageService, panel.id);
	const chosenInputs = chosenInputsOf(input);
	const used = new Set<string>();
	const missing: string[] = [];
	let toml: string;
	try {
		toml = await savedToml(fileService, panel, folder, code, chosenInputs, used, missing);
	} catch (error) {
		notificationService.error(localize('savePanel.failed', "Could not save the panel {0}: {1}", panel.title, error instanceof Error ? error.message : String(error)));
		return;
	}
	await fileService.writeFile(file, VSBuffer.fromString(toml));
	markScaffoldPanelSaved(storageService, input, file, toml);
	const left = [...code.tabs.keys(), ...code.boxes.keys()].filter(key => !used.has(key));
	const notes = [
		...missing.length ? [localize('savePanel.missing', "Could not read, and left out: {0}.", missing.join(', '))] : [],
		...left.length ? [localize('savePanel.left', "Code you changed in {0} boxes of this panel is not in the TOML: it stays in your examples on this computer.", left.length)] : [],
	];
	const saved = localize('savePanel.saved', "Saved the panel {0} in the folder {1}.", panel.title, basename(folder));
	notificationService.prompt(notes.length ? Severity.Warning : Severity.Info, notes.length ? `${saved} ${notes.join(' ')}` : saved, [{
		label: localize('savePanel.openPanel', "Open the Panel"),
		run: () => commandService.executeCommand(OPEN_PANEL_FILE_COMMAND_ID, file),
	}, {
		label: localize('savePanel.openToml', "Open Its TOML"),
		run: () => editorService.openEditor({ resource: file }),
	}]);
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: SAVE_PANEL_AS_COMMAND_ID,
			title: localize2('savePanel.title', "Save Panel As..."),
			f1: true,
			precondition: SCAFFOLD_PANEL_ACTIVE,
			keybinding: { primary: KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.KeyS, when: SCAFFOLD_PANEL_ACTIVE, weight: KeybindingWeight.WorkbenchContrib + 1 },
			menu: { id: MenuId.MenubarFileMenu, group: '4_save', order: 3, when: SCAFFOLD_PANEL_ACTIVE },
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return savePanelAs(accessor);
	}
});

/** Keeps SCAFFOLD_PANEL_ACTIVE: whether the active tab is a panel of the scaffold. */
class ScaffoldPanelActiveContext extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pollisScaffoldPanelActive';
	private readonly key: IContextKey<boolean>;

	constructor(
		@IEditorService editorService: IEditorService,
		@IContextKeyService contextKeyService: IContextKeyService,
	) {
		super();
		this.key = SCAFFOLD_PANEL_ACTIVE.bindTo(contextKeyService);
		const update = () => this.key.set(isScaffoldPanelInput(editorService.activeEditor));
		this._register(editorService.onDidActiveEditorChange(update));
		this._register(onDidChangeOpenScaffoldPanels(update));
		update();
	}
}

registerWorkbenchContribution2(ScaffoldPanelActiveContext.ID, ScaffoldPanelActiveContext, WorkbenchPhase.AfterRestored);
