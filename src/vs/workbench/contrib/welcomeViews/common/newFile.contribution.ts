/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { promiseWithResolvers } from '../../../../base/common/async.js';
import { KeyMod, KeyCode } from '../../../../base/common/keyCodes.js';
import { IAction } from '../../../../base/common/actions.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { assertReturnsDefined } from '../../../../base/common/types.js';
import { localize, localize2 } from '../../../../nls.js';
import { ILocalizedString } from '../../../../platform/action/common/action.js';
import { Action2, IMenuService, MenuId, registerAction2, IMenu, MenuRegistry, MenuItemAction, SubmenuItemAction } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IsSessionsWindowContext } from '../../../common/contextkeys.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { KeybindingWeight } from '../../../../platform/keybinding/common/keybindingsRegistry.js';
import { IQuickInputService, IQuickPickItem, IQuickPickSeparator } from '../../../../platform/quickinput/common/quickInput.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { Extensions as WorkbenchExtensions, IWorkbenchContributionsRegistry } from '../../../common/contributions.js';
import { LifecyclePhase } from '../../../services/lifecycle/common/lifecycle.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { ExtensionIdentifier } from '../../../../platform/extensions/common/extensions.js';

const builtInSource = localize('Built-In', "Built-In");
const category: ILocalizedString = localize2('Create', 'Create');

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'welcome.showNewFileEntries',
			title: localize2('welcome.newFile', 'New File...'),
			category,
			f1: true,
			precondition: IsSessionsWindowContext.negate(),
			// POLLIS: not in the File menu, whose New items list the same kinds of file (newFileEntries below)
			keybinding: {
				primary: KeyMod.Alt + KeyMod.CtrlCmd + KeyMod.WinCtrl + KeyCode.KeyN,
				weight: KeybindingWeight.WorkbenchContrib,
			},
		});
	}

	async run(accessor: ServicesAccessor): Promise<boolean> {
		return assertReturnsDefined(NewFileTemplatesManager.Instance).run();
	}
});

// POLLIS: `heading`, the separator above the item: its group's name, or the title of the submenu it comes from
type NewFileItem = { commandID: string; title: string; from: string; group: string; heading: string; commandArgs?: unknown };
class NewFileTemplatesManager extends Disposable {
	static Instance: NewFileTemplatesManager | undefined;

	private menu: IMenu;

	constructor(
		@IQuickInputService private readonly quickInputService: IQuickInputService,
		@IContextKeyService private readonly contextKeyService: IContextKeyService,
		@ICommandService private readonly commandService: ICommandService,
		@IKeybindingService private readonly keybindingService: IKeybindingService,
		@IMenuService menuService: IMenuService,
		@IExtensionService private readonly extensionService: IExtensionService,
	) {
		super();

		NewFileTemplatesManager.Instance = this;

		this._register({ dispose() { if (NewFileTemplatesManager.Instance === this) { NewFileTemplatesManager.Instance = undefined; } } });

		this.menu = menuService.createMenu(MenuId.NewFile, contextKeyService);
	}

	private allEntries(): NewFileItem[] {
		const items: NewFileItem[] = [];
		const add = (action: IAction, group: string, heading: string) => {
			if (action instanceof MenuItemAction) {
				// POLLIS: an item of an extension that ships with Pollis, such as Jupyter Notebook, counts as Pollis' own
				const source = action.item.source;
				const builtIn = !source || this.extensionService.extensions.some(extension => extension.isBuiltin && ExtensionIdentifier.equals(extension.identifier, source.id));
				items.push({ commandID: action.item.id, from: builtIn ? builtInSource : source.title, title: action.label, group, heading });
			} else if (action instanceof SubmenuItemAction) {
				// POLLIS: the items of a submenu, as New LaTeX Document's, under its title
				action.actions.forEach(child => add(child, group, action.label));
			}
		};
		for (const [groupName, group] of this.menu.getActions({ renderShortTitle: true })) {
			group.forEach(action => add(action, groupName, groupName));
		}
		return items;
	}

	async run(): Promise<boolean> {
		const entries = this.allEntries();
		if (entries.length === 0) {
			throw Error('Unexpected empty new items list');
		}
		else if (entries.length === 1) {
			this.commandService.executeCommand(entries[0].commandID);
			return true;
		}
		else {
			return this.selectNewEntry(entries);
		}
	}

	private async selectNewEntry(entries: NewFileItem[]): Promise<boolean> {
		const { promise: resultPromise, resolve: resolveResult } = promiseWithResolvers<boolean>();

		const disposables = new DisposableStore();
		const qp = this.quickInputService.createQuickPick({ useSeparators: true });
		qp.title = localize('newFileTitle', "New File...");
		qp.placeholder = localize('newFilePlaceholder', "Select File Type or Enter File Name...");
		qp.sortByLabel = false;
		qp.matchOnDetail = true;
		qp.matchOnDescription = true;

		// POLLIS: files, notebooks, then text, then the groups extensions add; within a group, the order of the menu,
		// which puts Pollis' own items in the order of newFileEntries and the items extensions add after them
		const categoryPriority: Record<string, number> = { 'file': 1, 'notebook': 2, 'text': 3 };
		const sortCategories = (a: NewFileItem, b: NewFileItem): number => (categoryPriority[a.group] ?? 4) - (categoryPriority[b.group] ?? 4);

		const displayCategory: Record<string, string> = {
			'file': localize('file', "File"),
			'notebook': localize('notebook', "Notebook"),
			'text': localize('text', "Text"),
		};

		// POLLIS: `first`, the file named in the box, stays at the top, above the sorted items
		const refreshQp = (entries: NewFileItem[], first?: NewFileItem) => {
			const items: (((IQuickPickItem & NewFileItem) | IQuickPickSeparator))[] = [];
			let lastSeparator: string | undefined;
			const sorted = [...entries].sort(sortCategories);
			(first ? [first, ...sorted] : sorted)
				.forEach((entry) => {
					const command = entry.commandID;
					const keybinding = this.keybindingService.lookupKeybinding(command || '', this.contextKeyService);
					if (lastSeparator !== entry.heading) {
						items.push({
							type: 'separator',
							label: displayCategory[entry.heading] ?? entry.heading
						});
						lastSeparator = entry.heading;
					}
					items.push({
						...entry,
						label: entry.title,
						type: 'item',
						keybinding,
						buttons: command ? [
							{
								iconClass: 'codicon codicon-gear',
								tooltip: localize('change keybinding', "Configure Keybinding")
							}
						] : [],
						detail: '',
						// POLLIS: only items an extension adds say where they come from; Pollis' own say nothing
						description: entry.from === builtInSource ? undefined : entry.from,
					});
				});
			qp.items = items;
		};
		refreshQp(entries);

		disposables.add(this.menu.onDidChange(() => refreshQp(this.allEntries())));

		disposables.add(qp.onDidChangeValue((val: string) => {
			if (val === '') {
				refreshQp(entries);
				return;
			}
			const currentTextEntry: NewFileItem = {
				commandID: 'workbench.action.files.newFile',
				commandArgs: { languageId: undefined, viewType: undefined, fileName: val },
				title: localize('miNewFileWithName', "Create New File ({0})", val),
				group: 'file',
				heading: 'file',
				from: builtInSource,
			};
			refreshQp(entries, currentTextEntry);
		}));

		disposables.add(qp.onDidAccept(async e => {
			const selected = qp.selectedItems[0] as (IQuickPickItem & NewFileItem);
			resolveResult(!!selected);

			qp.hide();
			if (selected) { await this.commandService.executeCommand(selected.commandID, selected.commandArgs); }
		}));

		disposables.add(qp.onDidHide(() => {
			qp.dispose();
			disposables.dispose();
			resolveResult(false);
		}));

		disposables.add(qp.onDidTriggerItemButton(e => {
			qp.hide();
			this.commandService.executeCommand('workbench.action.openGlobalKeybindings', (e.item as (IQuickPickItem & NewFileItem)).commandID);
			resolveResult(false);
		}));

		qp.show();

		return resultPromise;
	}
}

Registry.as<IWorkbenchContributionsRegistry>(WorkbenchExtensions.Workbench)
	.registerWorkbenchContribution(NewFileTemplatesManager, LifecyclePhase.Restored);


// POLLIS: the kinds of new file, in one list for the File menu (New Julia Script), the title bar's New and New
// File... (Julia Script): scripts, then notebooks, then a text file, each set apart. New LaTeX Document opens into the
// kinds of document of LaTeX Tools; New File..., which cannot hold a submenu, lists them under their own heading.

/** The kinds of document of New LaTeX Document: an empty document, then the templates of PollisTeX. */
const NewLatexDocumentMenu = new MenuId('PollisNewLatexDocument');

/** An untitled editor in LaTeX, offered the .tex suffix when first saved. */
CommandsRegistry.registerCommand('pollis.action.newTexFile', async accessor => {
	await accessor.get(IEditorService).openEditor({ resource: undefined, languageId: 'latex' });
});

MenuRegistry.appendMenuItem(NewLatexDocumentMenu, { group: '1_empty', order: 1, command: { id: 'pollis.action.newTexFile', title: localize('newLatexEmpty', "Empty Document") } });
for (const [order, id, title] of [
	[1, 'pollis.latex.newArticle', localize('newLatexArticle', "Article...")],
	[2, 'pollis.latex.newReport', localize('newLatexReport', "Report...")],
	[3, 'pollis.latex.newBook', localize('newLatexBook', "Book...")],
	[4, 'pollis.latex.newThesis', localize('newLatexThesis', "Thesis...")],
	[5, 'pollis.latex.newSlides', localize('newLatexSlides', "Slides...")],
] as const) {
	MenuRegistry.appendMenuItem(NewLatexDocumentMenu, { group: '2_templates', order, command: { id, title } });
}

/** A kind of new file: the command that makes it, or the submenu of its kinds, with its titles in the File menu and elsewhere. */
interface INewFileEntry {
	readonly group: 'file' | 'notebook' | 'text';
	readonly command?: string;
	readonly submenu?: MenuId;
	readonly title: string;
	readonly shortTitle: string;
}

const newFileEntries: readonly INewFileEntry[] = [
	{ group: 'file', command: 'pollis.action.newJuliaFile', title: localize('newJuliaScript', "New Julia Script"), shortTitle: localize('juliaScript', "Julia Script") },
	{ group: 'file', command: 'pollis.action.newSqlFile', title: localize('newSqlScript', "New SQL Script"), shortTitle: localize('sqlScript', "SQL Script") },
	{ group: 'file', submenu: NewLatexDocumentMenu, title: localize('newLatexDocument', "New LaTeX Document"), shortTitle: localize('latexDocument', "LaTeX Document") },
	{ group: 'notebook', command: 'ipynb.newUntitledIpynb', title: localize('newJupyterNotebook', "New Jupyter Notebook"), shortTitle: localize('jupyterNotebook', "Jupyter Notebook") },
	{ group: 'notebook', command: 'pollis.action.newPlutoNotebook', title: localize('newPlutoNotebook', "New Pluto Notebook"), shortTitle: localize('plutoNotebook', "Pluto Notebook") },
	{ group: 'text', command: 'workbench.action.files.newUntitledFile', title: localize({ key: 'miNewFile', comment: ['&& denotes a mnemonic'] }, "New &&Text File"), shortTitle: localize('miNewFile2', "Text File") },
];

/** The groups of the File menu, before New Window's ('1_new'). */
const fileMenuGroups: Record<INewFileEntry['group'], string> = { file: '0_new', notebook: '0_new_notebook', text: '0_new_text' };

newFileEntries.forEach((entry, order) => {
	const when = IsSessionsWindowContext.negate();
	if (entry.submenu) {
		MenuRegistry.appendMenuItem(MenuId.MenubarFileMenu, { group: fileMenuGroups[entry.group], order, submenu: entry.submenu, title: entry.title, when });
		MenuRegistry.appendMenuItem(MenuId.NewFile, { group: entry.group, order, submenu: entry.submenu, title: entry.shortTitle });
	} else if (entry.command) {
		MenuRegistry.appendMenuItem(MenuId.MenubarFileMenu, { group: fileMenuGroups[entry.group], order, command: { id: entry.command, title: entry.title }, when });
		MenuRegistry.appendMenuItem(MenuId.NewFile, { group: entry.group, order, command: { id: entry.command, title: entry.title, shortTitle: entry.shortTitle } });
	}
});
