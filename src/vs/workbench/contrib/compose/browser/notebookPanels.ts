/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Panels made from notebooks: Open as Panel, on the toolbar of a Jupyter notebook, and Compose > New Panels > Import a
// Notebook as a Panel..., which make the Classical panel again that Open as Notebook made the notebook from
// (classicalNotebookPanel.ts), or else open Panel Templates (panelTemplatesPage.ts) on the notebook, where the user
// chooses the template its panel is made in; Compose > New Panels > Panel Templates..., the same page with no notebook
// chosen; Open Panel from File..., which opens a panel from its TOML; and Export > Colab
// Notebook..., which saves a Julia notebook for Google Colab's Julia runtime (colabNotebook.ts).

import { VSBuffer } from '../../../../base/common/buffer.js';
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
import { IRequestService } from '../../../../platform/request/common/request.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { TitleBarOpenMenu } from '../../../browser/parts/titlebar/pollisTitleBarStart.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { ITomlPanelSource, panelFromToml } from '../../model/browser/commands/tomlPanel.js';
import { colabNotebook } from '../../model/browser/common/colabNotebook.js';
import { classicalNotebookPanel } from '../../model/browser/handlers/classicalNotebookPanel.js';
import { allowCatalogueCommand, catalogueActionArguments } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { OPEN_PANEL_FILE_COMMAND_ID } from '../../model/browser/handlers/scaffold.handler.js';
import { IJupyterCell, IJupyterNotebook, INotebookPanel } from '../../model/browser/common/notebookPanel.js';
import { getNotebookEditorFromEditorPane } from '../../notebook/browser/notebookBrowser.js';
import { NotebookTextModel } from '../../notebook/common/model/notebookTextModel.js';
import { CellKind } from '../../notebook/common/notebookCommon.js';
import { INotebookService } from '../../notebook/common/notebookService.js';
import { findPollisCabinet, pollisCabinetFolder } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { INotebookRead, languageProblem, notebookFilters, notebookWithImages, readNotebook, registryLinks } from './notebookFiles.js';
import { readPanelTemplates, templateServices } from './ownTemplateFiles.js';
import { EDIT_PANEL_TEMPLATE_COMMAND_ID, IChosenNotebook, INotebookActions, MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID, openPanelTemplatesPage } from './panelTemplatesPage.js';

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

/** Whether Pollis makes panels of notebooks in the language of `notebook`, or of any of its cells; says so when it does not. */
function hasPanelLanguage(services: IPanelServices, notebook: IJupyterNotebook): boolean {
	const problem = languageProblem(notebook);
	if (problem) {
		services.notificationService.info(problem);
	}
	return !problem;
}

/** The notebook of a file, as readNotebook reads it; undefined, once it is said why, when Pollis can make no panel of it. */
async function readNotebookFile(services: IPanelServices, file: URI): Promise<INotebookRead | undefined> {
	const read = await readNotebook(services.fileService, file);
	if (typeof read === 'string') {
		services.notificationService.info(read);
		return undefined;
	}
	return read;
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
			filters: notebookFilters(),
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
	return { name: basename(file), folder: dirname(file), read: () => readNotebookFile(services, file) };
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
				const { notebook, notes } = await notebookWithImages(services.fileService, read.notebook, chosen.folder);
				openMadePanel(services, await withRegistryLinks(services, registry => template.make(notebook, chosen.name, { ...read.from, notes: [...read.from.notes ?? [], ...notes], registry })));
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

/**
 * The notebook of an editor, as the editor has it, saved or not: its Jupyter metadata and its cells', as its file keeps
 * them, under `metadata`, with the language each cell has in the editor.
 */
function notebookOfModel(model: NotebookTextModel): IJupyterNotebook {
	return {
		cells: model.cells.map(cell => {
			const cellType = cell.cellKind === CellKind.Markup ? 'markdown' : cell.language === 'raw' ? 'raw' : 'code';
			return { cell_type: cellType, source: cell.getValue(), attachments: cell.metadata.attachments as IJupyterCell['attachments'], metadata: { ...jupyterMetadata(cell.metadata), ...(cellType === 'code' ? { vscode: { languageId: cell.language } } : {}) } };
		}),
		metadata: { ...jupyterMetadata(model.metadata), language_info: { name: model.cells.find(cell => cell.cellKind === CellKind.Code)?.language } },
	};
}

// Open as Panel, on the toolbar of a Jupyter notebook: the panel of the notebook as the editor has it, saved or not
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_NOTEBOOK_AS_PANEL_COMMAND_ID,
			title: localize2('notebookPanels.openAsPanel', "Open as Panel"),
			tooltip: localize('notebookPanels.openAsPanelTip', "The panel of this notebook: the panel Open as Notebook made it from, with the changes made in the notebook, or else a panel in the template you choose in Panel Templates; the @bind widgets and Colab form fields of its Julia code become the inputs"),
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
			folder: uri.scheme === 'untitled' ? undefined : dirname(uri),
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
// it (.ipynb), of a Pluto notebook (.jl), or of a Quarto or R Markdown document (.qmd, .Rmd)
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
	const services = panelServices(accessor);
	const files = templateServices(accessor);
	const actions = notebookActions(services);
	const { ids } = catalogueActionArguments(args);
	const { templates } = await readPanelTemplates(files);
	const template = templates.find(candidate => candidate.id === ids[0]);
	if (!template) {
		services.notificationService.info(localize('notebookPanels.noTemplate', "This template is not among those of Panel Templates any more."));
		return;
	}
	const notebook = await actions.choose();
	if (notebook) {
		await actions.make(template, notebook);
	}
});
allowCatalogueCommand(MAKE_PANEL_FROM_TEMPLATE_COMMAND_ID);

// Make My Own... and Edit... on such a copy: Panel Templates, with the form of the template
CommandsRegistry.registerCommand(EDIT_PANEL_TEMPLATE_COMMAND_ID, (accessor, args: unknown) => {
	openPanelTemplatesPage(accessor, notebookActions(panelServices(accessor)), undefined, catalogueActionArguments(args).ids[0]);
});
allowCatalogueCommand(EDIT_PANEL_TEMPLATE_COMMAND_ID);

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
