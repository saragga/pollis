/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Panels made from notebooks: Open as Panel, on the toolbar of a Julia notebook, and Compose > New Panels > Import a
// Notebook as a Panel..., which make a Time Arrow panel of a notebook (notebookPanel.ts), save its TOML in the panels
// folder of the Pollis Cabinet and open it; Open a Panel File..., which opens a panel from its TOML; and Export > Colab
// Notebook..., which saves a Julia notebook for Google Colab's Julia runtime (colabNotebook.ts).

import { VSBuffer } from '../../../../base/common/buffer.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { basename, dirname, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { IDialogService, IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IScaffoldPanel, openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { colabNotebook } from '../../model/browser/common/colabNotebook.js';
import { INotebookPanel, IJupyterNotebook, isPanelLanguage, notebookLanguage, notebookToPanel } from '../../model/browser/common/notebookPanel.js';
import { literateNotebook } from '../../model/browser/common/literateNotebook.js';
import { isPlutoNotebook, plutoNotebook } from '../../model/browser/common/plutoNotebook.js';
import { quartoNotebook } from '../../model/browser/common/quartoNotebook.js';
import { parseToml, tomlToPanelData } from '../../model/browser/common/tomlPanelData.js';
import { buildScaffoldHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { getNotebookEditorFromEditorPane } from '../../notebook/browser/notebookBrowser.js';
import { CellKind } from '../../notebook/common/notebookCommon.js';
import { findPollisCabinet, pollisCabinetFolder } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';

export const OPEN_NOTEBOOK_AS_PANEL_COMMAND_ID = 'pollis.panels.openNotebookAsPanel';
export const IMPORT_NOTEBOOK_PANEL_COMMAND_ID = 'pollis.panels.importNotebook';
export const OPEN_PANEL_FILE_COMMAND_ID = 'pollis.panels.openFile';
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
	};
}

/** Opens the panel of a TOML: a Time Arrow or Minimal panel, or a Classical one on its first tab unless its `[meta]` names one. */
function openPanelToml(services: IPanelServices, toml: string, file: URI): void {
	const parsed = parseToml(toml);
	const data = tomlToPanelData(parsed);
	const meta = (parsed.meta ?? {}) as Record<string, unknown>;
	const title = typeof meta.title === 'string' && meta.title ? meta.title : basename(file).replace(/\.toml$/i, '');
	const viewType = typeof meta.viewType === 'string' && /^pollis\.\w+$/.test(meta.viewType) ? meta.viewType : `pollis.${basename(file).replace(/\.toml$/i, '').replace(/\W/g, '')}`;
	const id = viewType.slice('pollis.'.length);
	const defaultModel = typeof meta.defaultModel === 'string' && meta.defaultModel ? meta.defaultModel : data.models?.[0]?.id ?? '';
	const panel: IScaffoldPanel = {
		id,
		viewType,
		title,
		data,
		// Its own Julia environment, named by its title, beside the shared one
		environments: { menuItem: title },
		html: () => buildScaffoldHtml(id, data, { title, defaultModel }),
	};
	services.instantiationService.invokeFunction(accessor => openScaffoldWebview(accessor, panel));
}

/**
 * Saves the panel made from the notebook `source` in the panels folder of the Pollis Cabinet, as panels/<id>/<id>.toml,
 * or, with no Pollis Cabinet open, where the user chooses; opens it; and says what the import changed or left out, with
 * a button that opens its TOML.
 */
async function saveAndOpenPanel(services: IPanelServices, made: INotebookPanel, source: URI): Promise<void> {
	const workspace = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
	let file: URI | undefined;
	if (workspace) {
		file = joinPath(await pollisCabinetFolder(services.fileService, workspace, 'panels'), made.id, `${made.id}.toml`);
		if (await services.fileService.exists(file)) {
			const { confirmed } = await services.dialogService.confirm({
				message: localize('notebookPanels.replace', "Replace the panel {0}?", made.title),
				detail: localize('notebookPanels.replaceDetail', "The panels folder of the Pollis Cabinet already has {0}. It is made again from the notebook.", `${made.id}/${made.id}.toml`),
				primaryButton: localize({ key: 'notebookPanels.replaceButton', comment: ['&& denotes a mnemonic'] }, "&&Replace"),
			});
			if (!confirmed) {
				return;
			}
		}
	} else {
		file = await services.fileDialogService.showSaveDialog({
			title: localize('notebookPanels.saveTitle', "Save the Panel's TOML"),
			defaultUri: source.scheme === 'file' ? joinPath(dirname(source), `${made.id}.toml`) : undefined,
			filters: [{ name: localize('notebookPanels.tomlFiles', "Panel TOML"), extensions: ['toml'] }],
		});
		if (!file) {
			return;
		}
	}
	await services.fileService.writeFile(file, VSBuffer.fromString(made.toml));
	openPanelToml(services, made.toml, file);
	const saved = file;
	const message = made.notes.length
		? localize('notebookPanels.madeWithNotes', "The panel {0} is made from the notebook, and saved as {1}. {2}", made.title, basename(saved), made.notes.join(' '))
		: localize('notebookPanels.made', "The panel {0} is made from the notebook, and saved as {1}.", made.title, basename(saved));
	services.notificationService.prompt(made.notes.length ? Severity.Warning : Severity.Info, message, [{
		label: localize('notebookPanels.openToml', "Open Its TOML"),
		run: () => services.editorService.openEditor({ resource: saved }),
	}]);
}

/** Makes the panel of a notebook, unless it is in a language Pollis does not make panels of. */
async function panelOfNotebook(services: IPanelServices, notebook: IJupyterNotebook, source: URI, notes?: readonly string[]): Promise<void> {
	const language = notebookLanguage(notebook);
	if (!isPanelLanguage(language)) {
		services.notificationService.info(localize('notebookPanels.language', "Pollis makes panels from Julia notebooks. This notebook is in {0}.", language ?? ''));
		return;
	}
	await saveAndOpenPanel(services, notebookToPanel(notebook, basename(source), { notes }), source);
}

// Open as Panel, on the toolbar of a Jupyter notebook: the panel of the notebook as the editor has it, saved or not
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_NOTEBOOK_AS_PANEL_COMMAND_ID,
			title: localize2('notebookPanels.openAsPanel', "Open as Panel"),
			tooltip: localize('notebookPanels.openAsPanelTip', "A Time Arrow panel of this Julia notebook: its headings give the steps, the text under them the text of each step, its code the code, and its @bind widgets and Colab form fields the inputs"),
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
		const codeLanguage = model.cells.find(cell => cell.cellKind === CellKind.Code)?.language;
		const notebook: IJupyterNotebook = {
			cells: model.cells.map(cell => ({ cell_type: cell.cellKind === CellKind.Markup ? 'markdown' : 'code', source: cell.getValue() })),
			metadata: { language_info: { name: codeLanguage } },
		};
		await panelOfNotebook(services, notebook, model.uri);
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
		const picked = await services.fileDialogService.showOpenDialog({
			title: localize('notebookPanels.importTitle', "Import a Notebook as a Panel"),
			canSelectFiles: true,
			canSelectFolders: false,
			canSelectMany: false,
			filters: [
				{ name: localize('notebookPanels.allNotebooks', "Jupyter, Pluto, Literate.jl and Quarto Notebooks"), extensions: ['ipynb', 'jl', 'qmd'] },
				{ name: localize('notebookPanels.notebooks', "Jupyter Notebooks"), extensions: ['ipynb'] },
				{ name: localize('notebookPanels.plutoNotebooks', "Pluto and Literate.jl Notebooks"), extensions: ['jl'] },
				{ name: localize('notebookPanels.quartoNotebooks', "Quarto Documents"), extensions: ['qmd'] },
			],
		});
		const file = picked?.[0];
		if (!file) {
			return;
		}
		const text = (await services.fileService.readFile(file)).value.toString();
		if (/\.jl$/i.test(file.path)) {
			if (isPlutoNotebook(text)) {
				const pluto = plutoNotebook(text);
				await saveAndOpenPanel(services, notebookToPanel(pluto.notebook, basename(file), { packages: pluto.packages, labels: pluto.labels, notes: pluto.notes }), file);
				return;
			}
			// Another Julia file is read as Literate.jl reads it, its text in the lines that start with `# `
			const literate = literateNotebook(text, basename(file));
			if (!literate.cells?.some(cell => cell.cell_type === 'markdown')) {
				services.notificationService.info(localize('notebookPanels.noText', "{0} is neither a Pluto notebook nor a Literate.jl script: it has no lines of text, which start with # and a space.", basename(file)));
				return;
			}
			await saveAndOpenPanel(services, notebookToPanel(literate, basename(file)), file);
			return;
		}
		if (/\.qmd$/i.test(file.path)) {
			const quarto = quartoNotebook(text);
			await panelOfNotebook(services, quarto.notebook, file, quarto.notes);
			return;
		}
		let notebook: IJupyterNotebook;
		try {
			notebook = JSON.parse(text);
		} catch {
			services.notificationService.error(localize('notebookPanels.unreadable', "{0} cannot be read as a Jupyter notebook.", basename(file)));
			return;
		}
		await panelOfNotebook(services, notebook, file);
	}
});

// Compose > New Panels > Open a Panel File...: a panel from its TOML, as Import a Notebook as a Panel saves it
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: OPEN_PANEL_FILE_COMMAND_ID,
			title: localize2('notebookPanels.openFile', "Open a Panel File..."),
			f1: true,
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const services = panelServices(accessor);
		const workspace = await findPollisCabinet(services.contextService, services.fileService, services.configurationService);
		const picked = await services.fileDialogService.showOpenDialog({
			title: localize('notebookPanels.openFileTitle', "Open a Panel File"),
			canSelectFiles: true,
			canSelectFolders: false,
			canSelectMany: false,
			defaultUri: workspace ? await pollisCabinetFolder(services.fileService, workspace, 'panels') : undefined,
			filters: [{ name: localize('notebookPanels.tomlFiles', "Panel TOML"), extensions: ['toml'] }],
		});
		const file = picked?.[0];
		if (!file) {
			return;
		}
		try {
			openPanelToml(services, (await services.fileService.readFile(file)).value.toString(), file);
		} catch {
			services.notificationService.error(localize('notebookPanels.unreadableToml', "{0} cannot be read as the TOML of a panel.", basename(file)));
		}
	}
});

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
