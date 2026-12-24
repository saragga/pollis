/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Panels made from notebooks: Open as Panel, on the toolbar of a Julia notebook, and Compose > New Panels > Import a
// Notebook as a Panel..., which make the Classical panel again that Open as Notebook made the notebook from
// (classicalNotebookPanel.ts), or else open Panel Templates (panelTemplatesPage.ts) on the notebook, where the user
// chooses the template its panel is made in; Compose > New Panels > Panel Templates..., the same page with no notebook
// chosen; Open Panel from File..., which opens a panel from its TOML; and Export > Colab
// Notebook..., which saves a Julia notebook for Google Colab's Julia runtime (colabNotebook.ts).

import { VSBuffer } from '../../../../base/common/buffer.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { basename, dirname, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, MenuRegistry, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { IDialogService, IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { asText, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { TitleBarOpenMenu } from '../../../browser/parts/titlebar/pollisTitleBarStart.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { ITomlPanelSource, panelFromToml } from '../../model/browser/commands/tomlPanel.js';
import { colabNotebook } from '../../model/browser/common/colabNotebook.js';
import { classicalNotebookPanel } from '../../model/browser/handlers/classicalNotebookPanel.js';
import { allowCatalogueCommand, catalogueActionArguments } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { OPEN_PANEL_FILE_COMMAND_ID } from '../../model/browser/handlers/scaffold.handler.js';
import { INotebookPanel, IJupyterNotebook, isPanelLanguage, notebookLanguage } from '../../model/browser/common/notebookPanel.js';
import { literateNotebook } from '../../model/browser/common/literateNotebook.js';
import { INotebookSource, panelTemplates } from '../../model/browser/common/panelTemplates.js';
import { isPlutoNotebook, plutoNotebook } from '../../model/browser/common/plutoNotebook.js';
import { quartoNotebook } from '../../model/browser/common/quartoNotebook.js';
import { getNotebookEditorFromEditorPane } from '../../notebook/browser/notebookBrowser.js';
import { NotebookTextModel } from '../../notebook/common/model/notebookTextModel.js';
import { CellKind } from '../../notebook/common/notebookCommon.js';
import { INotebookService } from '../../notebook/common/notebookService.js';
import { findPollisCabinet, pollisCabinetFolder } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { IChosenNotebook, INotebookActions, MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID, openPanelTemplatesPage } from './panelTemplatesPage.js';

export const OPEN_NOTEBOOK_AS_PANEL_COMMAND_ID = 'pollis.panels.openNotebookAsPanel';
export const IMPORT_NOTEBOOK_PANEL_COMMAND_ID = 'pollis.panels.importNotebook';
export const PANEL_TEMPLATES_COMMAND_ID = 'pollis.panels.templates';
export const EXPORT_COLAB_NOTEBOOK_COMMAND_ID = 'pollis.notebook.exportColab';

/** Where Colab opens a notebook uploaded from this computer: File > Upload Notebook. */
const COLAB = 'https://colab.research.google.com/';

/** The services a panel made from a notebook needs, taken when its command starts. */
interface IPanelServices {
	readonly fileService: IFileService;
	readonly fileDialogService: IFileDialogService;
	readonly dialogService: IDialogService;
	readonly notificationService: INotificationService;
	readonly editorService: IEditorService;
	readonly contextService: IWorkspaceContextService;
	readonly configurationService: IConfigurationService;
	readonly instantiationService: IInstantiationService;
	readonly requestService: IRequestService;
	readonly notebookService: INotebookService;
}

function panelServices(accessor: ServicesAccessor): IPanelServices {
	return {
		fileService: accessor.get(IFileService),
		fileDialogService: accessor.get(IFileDialogService),
		dialogService: accessor.get(IDialogService),
		notificationService: accessor.get(INotificationService),
		editorService: accessor.get(IEditorService),
		contextService: accessor.get(IWorkspaceContextService),
		configurationService: accessor.get(IConfigurationService),
		instantiationService: accessor.get(IInstantiationService),
		requestService: accessor.get(IRequestService),
		notebookService: accessor.get(INotebookService),
	};
}

/**
 * The repositories of packages in the General registry of Julia, for Powered by: each read from the package's
 * Package.toml there, by its name alone. A package the registry does not have, or that cannot be read, has none.
 */
async function registryLinks(requestService: IRequestService, names: readonly string[]): Promise<Map<string, string>> {
	const links = new Map<string, string>();
	await Promise.all(names.map(async name => {
		try {
			const context = await requestService.request({ type: 'GET', url: `https://raw.githubusercontent.com/JuliaRegistries/General/master/${name[0].toUpperCase()}/${name}/Package.toml`, timeout: 10000, callSite: 'notebookPanels.registryLinks' }, CancellationToken.None);
			const text = isSuccess(context) ? await asText(context) : null;
			const repo = text ? /^repo\s*=\s*"(?<repo>https:\/\/[^"]+)"/m.exec(text)?.groups?.repo : undefined;
			if (repo) {
				links.set(name, repo.replace(/\.git$/, ''));
			}
		} catch {
			// Offline, or the registry cannot be read: the package is left out of Powered by
		}
	}));
	return links;
}

/**
 * A panel made from a notebook by `make`, with Powered by listing the packages its code loads: made once, then again
 * with the links the General registry gives for those that had none.
 */
async function withRegistryLinks(services: IPanelServices, make: (registry?: ReadonlyMap<string, string>) => INotebookPanel): Promise<INotebookPanel> {
	const made = make();
	if (!made.unlinked?.length) {
		return made;
	}
	const registry = await registryLinks(services.requestService, made.unlinked);
	return registry.size ? make(registry) : made;
}

/** The Jupyter metadata of a notebook or cell of the editor, which keeps it under `metadata`. */
function jupyterMetadata(metadata: { readonly metadata?: unknown }): { readonly pollis?: unknown } {
	return typeof metadata.metadata === 'object' && metadata.metadata !== null ? metadata.metadata : {};
}

/**
 * Opens the panel of a TOML: a Time Arrow or Minimal panel, or a Classical one on its first tab unless its `[meta]`
 * names one.
 */
function openPanelToml(services: IPanelServices, toml: string, source: ITomlPanelSource): void {
	const panel = panelFromToml(toml, source);
	services.instantiationService.invokeFunction(accessor => openScaffoldWebview(accessor, panel));
}

/**
 * Opens the panel made from a notebook, not saved: its tab says (Unsaved) until Save Panel As... saves it as a folder;
 * and says what the import changed or left out.
 */
function openMadePanel(services: IPanelServices, made: INotebookPanel): void {
	openPanelToml(services, made.toml, { name: made.id, unsaved: true });
	const message = made.notes.length
		? localize('notebookPanels.madeUnsavedWithNotes', "The panel {0} is made from the notebook, and not saved: Save Panel As..., on the bar on the right edge of the panel, keeps it. {1}", made.title, made.notes.join(' '))
		: localize('notebookPanels.madeUnsaved', "The panel {0} is made from the notebook, and not saved: Save Panel As..., on the bar on the right edge of the panel, keeps it.", made.title);
	services.notificationService.notify({ severity: made.notes.length ? Severity.Warning : Severity.Info, message });
}

/** A notebook read, and what it gives besides its cells. */
interface INotebookRead {
	readonly notebook: IJupyterNotebook;
	readonly from: INotebookSource;
}

/** Whether Pollis makes panels of notebooks in the language of `notebook`; says so when it does not. */
function hasPanelLanguage(services: IPanelServices, notebook: IJupyterNotebook): boolean {
	const language = notebookLanguage(notebook);
	if (isPanelLanguage(language)) {
		return true;
	}
	services.notificationService.info(localize('notebookPanels.language', "Pollis makes panels from Julia notebooks. This notebook is in {0}.", language ?? ''));
	return false;
}

/**
 * The notebook of a file: as Jupyter, Colab and VS Code save it (.ipynb), a Pluto notebook or a Literate.jl script
 * (.jl), or a Quarto document (.qmd); undefined, once it is said why, when Pollis can make no panel of it.
 */
async function readNotebookFile(services: IPanelServices, file: URI): Promise<INotebookRead | undefined> {
	const text = (await services.fileService.readFile(file)).value.toString();
	if (/\.jl$/i.test(file.path)) {
		if (isPlutoNotebook(text)) {
			const { notebook, packages, labels, notes } = plutoNotebook(text);
			return { notebook, from: { packages, labels, notes } };
		}
		// Another Julia file is read as Literate.jl reads it, its text in the lines that start with `# `
		const literate = literateNotebook(text, basename(file));
		if (!literate.cells?.some(cell => cell.cell_type === 'markdown')) {
			services.notificationService.info(localize('notebookPanels.noText', "{0} is neither a Pluto notebook nor a Literate.jl script: it has no lines of text, which start with # and a space.", basename(file)));
			return undefined;
		}
		return { notebook: literate, from: {} };
	}
	let read: INotebookRead;
	if (/\.qmd$/i.test(file.path)) {
		const { notebook, notes } = quartoNotebook(text);
		read = { notebook, from: { notes } };
	} else {
		try {
			read = { notebook: JSON.parse(text), from: {} };
		} catch {
			services.notificationService.error(localize('notebookPanels.unreadable', "{0} cannot be read as a Jupyter notebook.", basename(file)));
			return undefined;
		}
	}
	return hasPanelLanguage(services, read.notebook) ? read : undefined;
}

/** The file of a notebook, as the user chooses it; undefined when the user chooses none. */
async function pickNotebookFile(services: IPanelServices): Promise<URI | undefined> {
	let folder: URI | undefined;
	for (; ;) {
		const picked = await services.fileDialogService.showOpenDialog({
			title: localize('notebookPanels.importTitle', "Import a Notebook as a Panel"),
			canSelectFiles: true,
			canSelectFolders: false,
			canSelectMany: false,
			defaultUri: folder,
			filters: [
				{ name: localize('notebookPanels.allNotebooks', "Jupyter, Pluto, Literate.jl and Quarto Notebooks"), extensions: ['ipynb', 'jl', 'qmd'] },
				{ name: localize('notebookPanels.notebooks', "Jupyter Notebooks"), extensions: ['ipynb'] },
				{ name: localize('notebookPanels.plutoNotebooks', "Pluto and Literate.jl Notebooks"), extensions: ['jl'] },
				{ name: localize('notebookPanels.quartoNotebooks', "Quarto Documents"), extensions: ['qmd'] },
			],
		});
		const file = picked?.[0];
		// A folder whose name ends in .jl, as a Julia package's does, can be picked as a file on macOS: the dialog opens
		// again inside it
		if (!file || !(await services.fileService.stat(file)).isDirectory) {
			return file;
		}
		folder = file;
	}
}

/** The notebook of a file for Panel Templates, read again each time a panel is made of it. */
function notebookOfFile(services: IPanelServices, file: URI): IChosenNotebook {
	return { name: basename(file), read: () => readNotebookFile(services, file) };
}

/** What Panel Templates does with notebooks: asks for a file, and makes the panel of a notebook in the template chosen. */
function notebookActions(services: IPanelServices): INotebookActions {
	return {
		choose: async () => {
			const file = await pickNotebookFile(services);
			return file && await readNotebookFile(services, file) ? notebookOfFile(services, file) : undefined;
		},
		make: async (template, chosen) => {
			const read = await chosen.read();
			if (read) {
				openMadePanel(services, await withRegistryLinks(services, registry => template.make(read.notebook, chosen.name, { ...read.from, registry })));
			}
		},
	};
}

/**
 * Makes the panel of a notebook: the Classical panel Open as Notebook made it from, when its metadata keeps one; else
 * opens Panel Templates on it, where the user chooses the template of its panel.
 */
function panelOfNotebook(services: IPanelServices, notebook: IJupyterNotebook, chosen: IChosenNotebook): void {
	const classical = classicalNotebookPanel(notebook, chosen.name);
	if (classical) {
		openMadePanel(services, classical);
		return;
	}
	services.instantiationService.invokeFunction(accessor => openPanelTemplatesPage(accessor, notebookActions(services), chosen));
}

/** The notebook of an editor, as the editor has it, saved or not: its Jupyter metadata and its cells', as its file keeps them, under `metadata`. */
function notebookOfModel(model: NotebookTextModel): IJupyterNotebook {
	return {
		cells: model.cells.map(cell => ({ cell_type: cell.cellKind === CellKind.Markup ? 'markdown' : 'code', source: cell.getValue(), metadata: jupyterMetadata(cell.metadata) })),
		metadata: { ...jupyterMetadata(model.metadata), language_info: { name: model.cells.find(cell => cell.cellKind === CellKind.Code)?.language } },
	};
}

// Open as Panel, on the toolbar of a Jupyter notebook: the panel of the notebook as the editor has it, saved or not
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_NOTEBOOK_AS_PANEL_COMMAND_ID,
			title: localize2('notebookPanels.openAsPanel', "Open as Panel"),
			tooltip: localize('notebookPanels.openAsPanelTip', "The panel of this Julia notebook: the panel Open as Notebook made it from, with the changes made in the notebook, or else a panel in the template you choose in Panel Templates; its @bind widgets and Colab form fields become the inputs"),
			icon: Codicon.listOrdered,
			f1: true,
			menu: { id: MenuId.NotebookToolbar, group: 'navigation/export', order: -1, when: ContextKeyExpr.equals('notebookType', 'jupyter-notebook') },
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const services = panelServices(accessor);
		const editor = getNotebookEditorFromEditorPane(services.editorService.activeEditorPane);
		const model = editor?.textModel;
		if (!model) {
			services.notificationService.info(localize('notebookPanels.noNotebook', "Open a notebook first: its panel is made from the notebook in the editor."));
			return;
		}
		let notebook = notebookOfModel(model);
		if (!hasPanelLanguage(services, notebook)) {
			return;
		}
		const uri = model.uri;
		panelOfNotebook(services, notebook, {
			name: basename(uri),
			// As its editor has it when the panel is made; once the editor is closed, as it was last read
			read: async () => {
				const open = services.notebookService.getNotebookTextModel(uri);
				notebook = open ? notebookOfModel(open) : notebook;
				return hasPanelLanguage(services, notebook) ? { notebook, from: {} } : undefined;
			},
		});
	}
});

// Compose > New Panels > Import a Notebook as a Panel...: the panel of a notebook file, as Jupyter, Colab and VS Code save
// it (.ipynb), or of a Pluto notebook (.jl)
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: IMPORT_NOTEBOOK_PANEL_COMMAND_ID,
			title: localize2('notebookPanels.import', "Import a Notebook as a Panel..."),
			f1: true,
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const services = panelServices(accessor);
		const file = await pickNotebookFile(services);
		const read = file && await readNotebookFile(services, file);
		if (file && read) {
			panelOfNotebook(services, read.notebook, notebookOfFile(services, file));
		}
	}
});

// Compose > New Panels > Panel Templates...: the templates, with no notebook chosen, or the page as it is when it is open
registerAction2(class extends Action2 {
	constructor() {
		super({ id: PANEL_TEMPLATES_COMMAND_ID, title: localize2('notebookPanels.templates', "Panel Templates..."), f1: true });
	}
	run(accessor: ServicesAccessor): void {
		openPanelTemplatesPage(accessor, notebookActions(panelServices(accessor)));
	}
});

// Make Panel on a copy of Panel Templates saved by Save Panel As...: asks for the notebook, and makes its panel
CommandsRegistry.registerCommand(MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID, async (accessor, args: unknown) => {
	const actions = notebookActions(panelServices(accessor));
	const { ids } = catalogueActionArguments(args);
	const template = panelTemplates().find(candidate => candidate.id === ids[0]);
	const notebook = template && await actions.choose();
	if (template && notebook) {
		await actions.make(template, notebook);
	}
});
allowCatalogueCommand(MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID);

// File > Open Panel from File..., in Compose > New Panels and in Open on the title bar too: a panel from its TOML, as Save Panel As... saves it; of the
// file given, without asking, as the notification of Save Panel As... does
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_PANEL_FILE_COMMAND_ID,
			title: localize2('notebookPanels.openFile', "Open Panel from File..."),
			f1: true,
			menu: { id: MenuId.MenubarFileMenu, group: '2_open', order: 3.5 },
		});
	}
	async run(accessor: ServicesAccessor, given?: URI): Promise<void> {
		const services = panelServices(accessor);
		const file = URI.isUri(given) ? given : await this.chosenFile(services);
		if (!file) {
			return;
		}
		try {
			openPanelToml(services, (await services.fileService.readFile(file)).value.toString(), { file, name: basename(file).replace(/\.toml$/i, '') });
		} catch {
			services.notificationService.error(localize('notebookPanels.unreadableToml', "{0} cannot be read as the TOML of a panel.", basename(file)));
		}
	}

	private async chosenFile(services: IPanelServices): Promise<URI | undefined> {
		const workspace = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
		const picked = await services.fileDialogService.showOpenDialog({
			title: localize('notebookPanels.openFileTitle', "Open Panel from File"),
			canSelectFiles: true,
			canSelectFolders: false,
			canSelectMany: false,
			defaultUri: workspace ? await pollisCabinetFolder(services.fileService, workspace, 'panels') : undefined,
			filters: [{ name: localize('notebookPanels.tomlFiles', "Panel TOML"), extensions: ['toml'] }],
		});
		return picked?.[0];
	}
});

// Open, on the title bar, below Pollis Cabinet...
MenuRegistry.appendMenuItem(TitleBarOpenMenu, { command: { id: OPEN_PANEL_FILE_COMMAND_ID, title: localize('notebookPanels.openFileTitleBar', "Panel from File...") }, group: '1_open', order: 5 });

// Export > Colab Notebook..., on the toolbar of a Jupyter notebook: the notebook as the editor has it, for Colab's Julia runtime
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: EXPORT_COLAB_NOTEBOOK_COMMAND_ID,
			title: localize2('notebookPanels.exportColab', "Export Notebook for Colab..."),
			f1: true,
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const services = panelServices(accessor);
		const openerService = accessor.get(IOpenerService);
		const model = getNotebookEditorFromEditorPane(services.editorService.activeEditorPane)?.textModel;
		if (!model) {
			services.notificationService.info(localize('notebookPanels.noNotebookColab', "Open a notebook first: the notebook in the editor is the one saved for Colab."));
			return;
		}
		const language = model.cells.find(cell => cell.cellKind === CellKind.Code)?.language;
		if (language && language !== 'julia') {
			services.notificationService.info(localize('notebookPanels.colabLanguage', "Pollis exports Julia notebooks for Colab. This notebook is in {0}.", language));
			return;
		}
		const { json, pollisLines } = colabNotebook(model.cells.map(cell => ({ kind: cell.cellKind === CellKind.Markup ? 'markdown' : 'code', source: cell.getValue() })));
		const stem = basename(model.uri).replace(/\.ipynb$/i, '');
		const workspace = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
		const folder = model.uri.scheme === 'file' ? dirname(model.uri) : workspace;
		const file = await services.fileDialogService.showSaveDialog({
			title: localize('notebookPanels.colabSaveTitle', "Export Notebook for Colab"),
			defaultUri: folder ? joinPath(folder, `${stem} (Colab).ipynb`) : undefined,
			filters: [{ name: localize('notebookPanels.notebooks', "Jupyter Notebooks"), extensions: ['ipynb'] }],
		});
		if (!file) {
			return;
		}
		await services.fileService.writeFile(file, VSBuffer.fromString(json));
		const saved = localize('notebookPanels.colabSaved', "Saved for Colab as {0}. In Colab, File > Upload Notebook opens it on the Julia runtime.", basename(file));
		const message = pollisLines
			? `${saved} ${pollisLines === 1
				? localize('notebookPanels.colabPollisLine', "A line uses Pollis's own functions or the Pollis Cabinet, which Colab does not have: change it there.")
				: localize('notebookPanels.colabPollisLines', "{0} lines use Pollis's own functions or the Pollis Cabinet, which Colab does not have: change them there.", pollisLines)}`
			: saved;
		services.notificationService.prompt(pollisLines ? Severity.Warning : Severity.Info, message, [{
			label: localize('notebookPanels.openColab', "Open Colab"),
			run: () => openerService.open(URI.parse(COLAB)),
		}]);
	}
});
