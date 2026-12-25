/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { Barrier } from '../../../../base/common/async.js';
import { Emitter } from '../../../../base/common/event.js';
import { Disposable, DisposableStore, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { basename, dirname, joinPath, isEqual, isEqualOrParent } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { MenuId, MenuRegistry } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { BrowserViewCommandId } from '../../../../platform/browserView/common/browserView.js';
import { ExtensionIdentifier } from '../../../../platform/extensions/common/extensions.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { ISecretStorageService } from '../../../../platform/secrets/common/secrets.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { ExtensionsRegistry, IExtensionPointUser } from '../../../services/extensions/common/extensionsRegistry.js';
import { IModelNotebook, IModelPaper, IModelSeeAlso, IModelWiki, IScaffoldPanelData } from '../../model/browser/common/model.types.js';
import { POLLIS_CREDENTIAL_FIELDS } from '../../model/browser/common/credentials.js';
import { IScaffoldPanel, openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { menuPath } from '../../model/browser/handlers/juliaEnvironments.js';
import { registerExternalFolder } from '../../model/browser/common/customCopyFileSystem.js';
import { panelFaqItems, panelKeyPoints, parseToml, TomlValue, tomlToPanelData } from '../../model/browser/common/tomlPanelData.js';
import { IApiKeyField, IApiKeyProvider } from '../../model/browser/handlers/model.handler.js';
import { buildScaffoldHtml } from '../../model/browser/webviews/scaffoldParts.js';
import { IAskPollisEvalItem } from '../common/askPollis.js';
import { IToolboxCourseInfo, IToolboxDocumentInfo, IToolboxInfo, IToolboxTextInfo, IToolboxPanelsService, IToolboxPlace, IToolboxPlacement, TOOLBOX_END_GROUP, TOOLBOX_MENU, TOOLBOX_SUBMENU_PREFIX } from '../common/toolboxPanels.js';
import { IPollisViewsService } from '../../pollisViews/common/pollisViews.js';

/** A panel of a toolbox contributed by an extension. */
interface IToolboxPanelContribution {
	/** Short id, e.g. `symb`: names its wiki and notebook folders and its ~/.pollis folders. */
	readonly id: string;
	/** The command that opens the panel. */
	readonly command: string;
	/** The panel's title. */
	readonly title: string;
	/** The panel's menu item. Default: its title. */
	readonly menuTitle?: string;
	/** The menu group, which separators divide from the others. */
	readonly group: string;
	readonly order: number;
	/** The id of the submenu of the toolbox's menu the panel is in. Default: straight in the toolbox's menu. */
	readonly submenu?: string;
	/** The panel's TOML, relative to the extension folder. */
	readonly data: string;
	/** The model toggle shown first, of a Classical panel; a Time Arrow or Minimal panel has none. */
	readonly defaultModel?: string;
	/** The first column header of the decision table. Default: "Plot". */
	readonly decisionFirstColumn?: string;
	/** Further menu items, each opening the panel on one of its tabs, after the panel's own item wherever it goes. */
	readonly tabs?: IToolboxPanelTabContribution[];
}

/** A menu item of a toolbox panel that opens the panel on one of its tabs. */
interface IToolboxPanelTabContribution {
	/** The tab: one of the panel's model ids. */
	readonly model: string;
	/** The command that opens the panel on that tab. */
	readonly command: string;
	/** The menu item. */
	readonly title: string;
}

/** A planned item of a toolbox's menu: greyed out, beside the panels written, until its panel is. */
interface IToolboxPlannedContribution {
	readonly title: string;
	/** The menu group, which separators divide from the others. */
	readonly group: string;
	readonly order: number;
	/** The id of the submenu of the toolbox's menu the item is in. Default: straight in the toolbox's menu. */
	readonly submenu?: string;
}

/** A page built into Pollis that a toolbox's menu opens: a menu item that runs the page's command. */
interface IToolboxPageContribution {
	/** The page's command, for example pollis.britannica.open. */
	readonly command: string;
	readonly title: string;
	/** The menu group, which separators divide from the others. */
	readonly group: string;
	readonly order: number;
	/** The id of the submenu of the toolbox's menu the item is in. Default: straight in the toolbox's menu. */
	readonly submenu?: string;
}

/** A submenu of a toolbox's menu, which holds the panels and planned items that name it. */
interface IToolboxSubmenuContribution {
	readonly id: string;
	readonly title: string;
	/** The group in the toolbox's menu. */
	readonly group: string;
	readonly order: number;
}

/**
 * A toolbox contributed by an extension: a submenu at the end of Extend. A toolbox does not choose
 * its menu: the user can move it, and its panels, to any other menu.
 */
interface IToolboxContribution {
	readonly id: string;
	readonly title: string;
	/** Put the panels straight into Extend instead of into a submenu of their own. */
	readonly inline?: boolean;
	/** Not used for its place in Extend, where the toolboxes are in alphabetical order. */
	readonly order?: number;
	/** The submenus of its menu. */
	readonly submenus?: IToolboxSubmenuContribution[];
	readonly panels: IToolboxPanelContribution[];
	/** The planned items of its menu, greyed out. */
	readonly planned?: IToolboxPlannedContribution[];
	/** The pages built into Pollis that its menu opens. */
	readonly pages?: IToolboxPageContribution[];
	/** The databases of Pollis that come with it, such as PollisBritannica, which Pollis makes and lists only while a toolbox names them. */
	readonly databases?: string[];
	/** Its vignettes, in Help > Documentation > Toolbox Vignettes. */
	readonly documents?: IToolboxDocumentContribution[];
	/** The texts it adds to the Knowledge Base. */
	readonly texts?: IToolboxTextContribution[];
	/** Its notebook courses, in Help > Courses and Guides. */
	readonly courses?: IToolboxCourseContribution[];
	/** Its Simulation Games cases, which Host a Game... offers. */
	readonly games?: IToolboxGameContribution[];
	/** Its forecasting datasets file, relative to the extension folder, which Manage Challenge Datasets lists. */
	readonly forecastingDatasets?: string;
	/**
	 * The extensions of DuckDB its panels use, for example spatial, which the Julia extension of Pollis downloads from
	 * DuckDB's repository (extensions/language-julia/src/pollisDuckDB.ts).
	 */
	readonly duckdbExtensions?: string[];
}

/** A Simulation Games case of a toolbox: a folder with case.toml and model.jl. */
interface IToolboxGameContribution {
	/** The case's folder, relative to the extension folder, for example games/chocolate-chain. */
	readonly folder: string;
}

/** A vignette of a toolbox: LaTeX sources that Pollis compiles with PollisTeX the first time the document is opened. */
interface IToolboxDocumentContribution {
	readonly title: string;
	/** The main .tex file, relative to the extension folder; its .bib files and resources/ folder go beside it. */
	readonly source: string;
}

/**
 * A notebook course of a toolbox: a web page of notebooks, which Help > Courses and Guides opens in the internal browser,
 * with what About These Courses and Guides says of it, as IToolboxCourseInfo.
 */
type IToolboxCourseContribution = IToolboxCourseInfo;

/** Help > Courses and Guides (helpActions.ts), where the courses of the toolboxes go, after the built-in ones (coursesAndGuides.ts). */
const NOTEBOOK_COURSES_MENU = 'MenubarHelpNotebookCoursesMenu';
/** The group and order of the courses of the toolboxes there: after the built-in ones, by their titles. */
const COURSES_GROUP = '1_links';
const COURSES_ORDER = 10;

/** A text a toolbox adds to the Knowledge Base, as its package.json gives it. */
interface IToolboxTextContribution {
	readonly id: string;
	readonly reference?: string;
	readonly title: string;
	readonly type: string;
	readonly edition: string;
	readonly authors: string[];
	readonly publisher: string;
	readonly year: number;
	readonly subject?: string;
	readonly packages?: string[];
	readonly keyWords?: string[];
	readonly classifications?: string[];
	readonly licence: string;
	readonly licenceUrl: string;
	readonly page: string;
	readonly download: string;
	readonly sha256: string;
	readonly size: number;
	readonly changes?: string;
}

/** The fields of a text a toolbox must give, each a string but the authors, the year and the size. */
const TEXT_STRINGS = ['id', 'title', 'type', 'edition', 'publisher', 'licence', 'licenceUrl', 'page', 'download', 'sha256'] as const;

/** Whether a text of a toolbox gives every field it must, as it must: an https download with its SHA-256. */
function isToolboxText(text: IToolboxTextContribution): boolean {
	return TEXT_STRINGS.every(field => typeof text[field] === 'string' && text[field])
		&& /^[a-z0-9_]+$/.test(text.id)
		&& /^[0-9a-f]{64}$/.test(text.sha256)
		&& [text.download, text.page, text.licenceUrl].every(url => url.startsWith('https://'))
		&& Array.isArray(text.authors) && text.authors.every(author => typeof author === 'string')
		&& Number.isInteger(text.year) && typeof text.size === 'number' && text.size > 0;
}

const toolboxesExtensionPoint = ExtensionsRegistry.registerExtensionPoint<IToolboxContribution[]>({
	extensionPoint: 'pollisToolboxes',
	jsonSchema: {
		description: localize('pollisToolboxes', "Contributes Pollis toolboxes: a submenu at the end of Extend with the panels it opens. The user can move it to another menu."),
		type: 'array',
		items: {
			type: 'object',
			required: ['id', 'title', 'panels'],
			properties: {
				id: { type: 'string', description: localize('pollisToolboxes.id', "The toolbox id.") },
				title: { type: 'string', description: localize('pollisToolboxes.title', "The toolbox's menu title.") },
				inline: { type: 'boolean', description: localize('pollisToolboxes.inline', "Put the panels straight into Extend instead of into a submenu of their own.") },
				order: { type: 'number', description: localize('pollisToolboxes.order', "The order among the toolboxes at the end of Extend.") },
				submenus: {
					type: 'array',
					description: localize('pollisToolboxes.submenus', "The submenus of the toolbox's menu, which hold the panels and planned items that name them."),
					items: {
						type: 'object',
						required: ['id', 'title', 'group', 'order'],
						properties: {
							id: { type: 'string', description: localize('pollisToolboxes.submenu.id', "The submenu's id, which its panels and planned items name.") },
							title: { type: 'string', description: localize('pollisToolboxes.submenu.title', "The submenu's title.") },
							group: { type: 'string', description: localize('pollisToolboxes.submenu.group', "The group in the toolbox menu.") },
							order: { type: 'number', description: localize('pollisToolboxes.submenu.order', "The order in that group.") },
						},
					},
				},
				panels: {
					type: 'array',
					items: {
						type: 'object',
						required: ['id', 'command', 'title', 'group', 'order', 'data'],
						properties: {
							id: { type: 'string', description: localize('pollisToolboxes.panel.id', "The panel's short id, which names its wiki and notebook folders.") },
							command: { type: 'string', description: localize('pollisToolboxes.panel.command', "The command that opens the panel.") },
							title: { type: 'string', description: localize('pollisToolboxes.panel.title', "The panel's title.") },
							menuTitle: { type: 'string', description: localize('pollisToolboxes.panel.menuTitle', "The panel's menu item. Default: its title.") },
							group: { type: 'string', description: localize('pollisToolboxes.panel.group', "The group in the toolbox menu, or in its submenu if it names one.") },
							order: { type: 'number', description: localize('pollisToolboxes.panel.order', "The order in that group.") },
							submenu: { type: 'string', description: localize('pollisToolboxes.panel.submenu', "The id of the submenu of the toolbox's menu the panel is in. Default: straight in the toolbox's menu.") },
							data: { type: 'string', description: localize('pollisToolboxes.panel.data', "The panel's TOML, relative to the extension folder.") },
							defaultModel: { type: 'string', description: localize('pollisToolboxes.panel.defaultModel', "The model toggle shown first, of a Classical panel. A panel whose TOML says style = \"timeArrow\", \"minimal\" or \"wild\" in its [meta] has no models.") },
							decisionFirstColumn: { type: 'string', description: localize('pollisToolboxes.panel.decisionFirstColumn', "The first column header of the decision table.") },
							tabs: {
								type: 'array',
								description: localize('pollisToolboxes.panel.tabs', "Further menu items, each opening the panel on one of its tabs, after the panel's own item wherever the panel goes."),
								items: {
									type: 'object',
									required: ['model', 'command', 'title'],
									properties: {
										model: { type: 'string', description: localize('pollisToolboxes.panel.tab.model', "The tab: one of the panel's model ids.") },
										command: { type: 'string', description: localize('pollisToolboxes.panel.tab.command', "The command that opens the panel on that tab.") },
										title: { type: 'string', description: localize('pollisToolboxes.panel.tab.title', "The menu item.") },
									},
								},
							},
						},
					},
				},
				planned: {
					type: 'array',
					description: localize('pollisToolboxes.planned', "The planned items of the toolbox's menu, greyed out beside its panels until their panels are written, in the toolbox's menu wherever the user puts it."),
					items: {
						type: 'object',
						required: ['title', 'group', 'order'],
						properties: {
							title: { type: 'string', description: localize('pollisToolboxes.planned.title', "The menu item.") },
							group: { type: 'string', description: localize('pollisToolboxes.planned.group', "The group in the toolbox menu, or in its submenu if it names one.") },
							order: { type: 'number', description: localize('pollisToolboxes.planned.order', "The order in that group.") },
							submenu: { type: 'string', description: localize('pollisToolboxes.planned.submenu', "The id of the submenu of the toolbox's menu the item is in. Default: straight in the toolbox's menu.") },
						},
					},
				},
				pages: {
					type: 'array',
					description: localize('pollisToolboxes.pages', "Pages built into Pollis that the toolbox's menu opens, beside its panels, such as Britannica Through the Editions: each a menu item that runs the page's command."),
					items: {
						type: 'object',
						required: ['command', 'title', 'group', 'order'],
						properties: {
							command: { type: 'string', description: localize('pollisToolboxes.page.command', "The command of the page, for example pollis.britannica.open.") },
							title: { type: 'string', description: localize('pollisToolboxes.page.title', "The menu item.") },
							group: { type: 'string', description: localize('pollisToolboxes.page.group', "The group in the toolbox menu, or in its submenu if it names one.") },
							order: { type: 'number', description: localize('pollisToolboxes.page.order', "The order in that group.") },
							submenu: { type: 'string', description: localize('pollisToolboxes.page.submenu', "The id of the submenu of the toolbox's menu the item is in. Default: straight in the toolbox's menu.") },
						},
					},
				},
				databases: {
					type: 'array',
					description: localize('pollisToolboxes.databases', "The databases of Pollis that come with the toolbox, such as PollisBritannica and PollisLarousse: Pollis installs their data, makes them and lists them under Built-In Databases in the Databases view only while a toolbox that names them is installed."),
					items: { type: 'string', enum: ['PollisBritannica', 'PollisLarousse'] },
				},
				documents: {
					type: 'array',
					description: localize('pollisToolboxes.documents', "The toolbox's vignettes, listed in Help > Documentation > Toolbox Vignettes. Pollis compiles each vignette from its LaTeX sources the first time it is opened."),
					items: {
						type: 'object',
						required: ['title', 'source'],
						properties: {
							title: { type: 'string', description: localize('pollisToolboxes.document.title', "The vignette's title.") },
							source: { type: 'string', description: localize('pollisToolboxes.document.source', "The vignette's main .tex file, relative to the extension folder, for example docs/guide.tex. Its .bib files and a resources/ folder of images go beside it.") },
						},
					},
				},
				games: {
					type: 'array',
					description: localize('pollisToolboxes.games', "The toolbox's Simulation Games cases, which Compose > Simulation Games > Host a Game... offers. A toolbox of cases alone has no panels: give it an empty panels list."),
					items: {
						type: 'object',
						required: ['folder'],
						properties: {
							folder: { type: 'string', description: localize('pollisToolboxes.game.folder', "The case's folder, relative to the extension folder, for example games/chocolate-chain: its case.toml, model.jl and the files they name.") },
						},
					},
				},
				duckdbExtensions: {
					type: 'array',
					description: localize('pollisToolboxes.duckdbExtensions', "The extensions of DuckDB the toolbox's panels use, for example spatial. Pollis downloads them from DuckDB's repository when the toolbox is installed, and again for each new DuckDB engine it brings; they stay when the toolbox is uninstalled, as notebooks, other toolboxes or the user's own SQL may load them."),
					items: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' },
				},
				forecastingDatasets: {
					type: 'string',
					description: localize('pollisToolboxes.forecastingDatasets', "The toolbox's datasets file, relative to the extension folder, for example metadata/datasets.toml: [[datasets]] tables of the Dataset Catalog, with the fields of its schema and their [[datasets.references]], which Compose > Prediction Challenges > Manage Challenge Datasets lists with those of PollisCompetitions.jl and the other toolboxes."),
				},
				texts: {
					type: 'array',
					description: localize('pollisToolboxes.texts', "The texts the toolbox adds to the Knowledge Base: PDFs their authors share under an open licence, which Pollis downloads from where they keep them, at a fixed version, the first time the user switches one on."),
					items: {
						type: 'object',
						required: ['id', 'title', 'type', 'edition', 'authors', 'publisher', 'year', 'licence', 'licenceUrl', 'page', 'download', 'sha256', 'size'],
						properties: {
							id: { type: 'string', description: localize('pollisToolboxes.text.id', "The text's id in the toolbox: lower-case letters, digits and underscores.") },
							reference: { type: 'string', description: localize('pollisToolboxes.text.reference', "The key of its work in PollisReferences.") },
							title: { type: 'string', description: localize('pollisToolboxes.text.title', "The text's title.") },
							type: { type: 'string', description: localize('pollisToolboxes.text.type', "Its type, such as Book, Lecture Notes or Article.") },
							edition: { type: 'string', description: localize('pollisToolboxes.text.edition', "Its edition or version, such as the date its authors give it.") },
							authors: { type: 'array', items: { type: 'string' }, description: localize('pollisToolboxes.text.authors', "Its authors, as First Last.") },
							publisher: { type: 'string', description: localize('pollisToolboxes.text.publisher', "Its publisher, or the institution it comes from.") },
							year: { type: 'number', description: localize('pollisToolboxes.text.year', "Its year.") },
							subject: { type: 'string', description: localize('pollisToolboxes.text.subject', "Its subject.") },
							packages: { type: 'array', items: { type: 'string' }, description: localize('pollisToolboxes.text.packages', "The Julia packages it is about, such as Distributions.jl, which the Knowledge Base shows first in its subject.") },
							keyWords: { type: 'array', items: { type: 'string' }, description: localize('pollisToolboxes.text.keyWords', "Its key words.") },
							classifications: { type: 'array', items: { type: 'string' }, description: localize('pollisToolboxes.text.classifications', "Its classifications, each a system with its codes, such as JEL: G12, C58.") },
							licence: { type: 'string', description: localize('pollisToolboxes.text.licence', "The name of its licence, such as CC BY 4.0 or MIT.") },
							licenceUrl: { type: 'string', description: localize('pollisToolboxes.text.licenceUrl', "The https link to the text of its licence.") },
							page: { type: 'string', description: localize('pollisToolboxes.text.page', "The https link to its page on its authors' site.") },
							download: { type: 'string', description: localize('pollisToolboxes.text.download', "The https link to the PDF, at a fixed version, such as a file of a GitHub repository at a commit.") },
							sha256: { type: 'string', description: localize('pollisToolboxes.text.sha256', "The SHA-256 of the PDF, in hexadecimal, which the download must match.") },
							size: { type: 'number', description: localize('pollisToolboxes.text.size', "The size of the PDF, in MB.") },
							changes: { type: 'string', description: localize('pollisToolboxes.text.changes', "What is changed of it. Without one, the PDF of its authors, unchanged.") },
						},
					},
				},
				courses: {
					type: 'array',
					description: localize('pollisToolboxes.courses', "The toolbox's notebook courses, listed in Help > Courses and Guides while it is installed: web pages of notebooks, which Pollis opens in its internal browser."),
					items: {
						type: 'object',
						required: ['title', 'url'],
						properties: {
							title: { type: 'string', description: localize('pollisToolboxes.course.title', "The course's menu item, with the kind of its notebooks, such as QuantEcon Julia Lectures (Jupyter).") },
							url: { type: 'string', description: localize('pollisToolboxes.course.url', "The https link to the course's page.") },
							description: { type: 'string', description: localize('pollisToolboxes.course.description', "What the course is, as its authors describe it, for About These Courses and Guides.") },
							authors: { type: 'array', items: { type: 'string' }, description: localize('pollisToolboxes.course.authors', "Its authors, as they name themselves.") },
							licences: {
								type: 'array',
								description: localize('pollisToolboxes.course.licences', "Its licences, as its authors state them, such as Text: CC BY-SA 4.0 and Code: MIT."),
								items: {
									type: 'object',
									required: ['name', 'url'],
									properties: {
										name: { type: 'string', description: localize('pollisToolboxes.course.licence.name', "The licence and what it covers.") },
										url: { type: 'string', description: localize('pollisToolboxes.course.licence.url', "The https link to the text of the licence.") },
									},
								},
							},
							github: { type: 'string', description: localize('pollisToolboxes.course.github', "The https link to its GitHub repository.") },
							lastBuilt: { type: 'string', description: localize('pollisToolboxes.course.lastBuilt', "When its website was last built, as the website says.") },
						},
					},
				},
			},
		},
	},
});

/** An installed toolbox, with the panels that could be read. */
interface ILoadedToolbox {
	readonly extensionId: string;
	readonly extensionName: string;
	readonly toolbox: IToolboxContribution;
	readonly location: URI;
	readonly version: string;
	/** Its panels, each with the menu items that open it on one of its tabs, those that name a tab it has. */
	readonly panels: readonly { readonly contribution: IToolboxPanelContribution; readonly panel: IScaffoldPanel; readonly faq: readonly IAskPollisEvalItem[]; readonly tabs: readonly IToolboxPanelTabContribution[] }[];
	readonly documents: readonly IToolboxDocumentInfo[];
	readonly texts: readonly IToolboxTextInfo[];
	readonly courses: readonly IToolboxCourseContribution[];
	readonly games: readonly URI[];
	readonly forecastingDatasets: URI | undefined;
	/** Its planned items, those whose submenu, if they name one, the toolbox has. */
	readonly planned: readonly IToolboxPlannedContribution[];
	/** The pages of Pollis its menu opens, those whose submenu, if they name one, the toolbox has. */
	readonly pages: readonly IToolboxPageContribution[];
	/** The databases of Pollis that come with it. */
	readonly databases: readonly string[];
}

/**
 * A published toolbox as stored. Earlier formats named only the menus, as strings: the place of
 * each panel by panel id (the first format, where `author` was the place the author suggests), then
 * `menu` and `panels` as menu ids.
 */
interface IStoredPlacement {
	readonly menu?: string | IToolboxPlace;
	readonly panels: Readonly<Record<string, string | IToolboxPlace>>;
	/** The panels the toolbox had when it was published, so that a panel an update adds goes to its default place. Entries stored before it have none. */
	readonly known?: readonly string[];
}

/** Where the user published each toolbox, by `<extension id>/<toolbox id>`. */
type PublishedPanels = Record<string, IStoredPlacement | Record<string, string>>;

const PUBLISHED_STORAGE_KEY = 'pollis.toolboxes.published';
/** The menu items the published toolboxes added when they were last loaded, so that the menus have them from the start. */
const MENUS_STORAGE_KEY = 'pollis.toolboxes.menus';

/** A menu item a published toolbox added: a panel's command or a toolbox's menu. */
interface IStoredMenuItem {
	readonly menu: string;
	readonly group?: string;
	readonly order?: number;
	readonly title: string;
	readonly command?: string;
	readonly submenu?: string;
	/** A planned item, greyed out. */
	readonly planned?: boolean;
}

/** The command of every planned item of a toolbox's menu: the items are greyed out, so it is never run. */
const PLANNED_COMMAND = 'pollis.toolboxes.planned';
CommandsRegistry.registerCommand(PLANNED_COMMAND, () => { });

// Extend is always in the menu bar, the toolboxes' place
MenuRegistry.appendMenuItem(MenuId.MenubarMainMenu, {
	submenu: MenuId.MenubarExtendMenu,
	title: {
		value: localize('extendMenu', "Extend"),
		original: 'Extend',
		mnemonicTitle: localize({ key: 'mExtend', comment: ['&& denotes a mnemonic'] }, "E&&xtend")
	},
	order: 9.5
});

/** The group of a panel in its toolbox's own menu that names none. */
const DEFAULT_PANEL_GROUP = '1_toolbox';

/**
 * The toolboxes that extensions contribute. A toolbox extension has no code: its panels are TOML
 * files read here and opened on the shared scaffold, and its wikis and notebooks (folders
 * `wiki/<folder>/` and `notebooks/<folder>/`, where the folder is the panel id or the folder the
 * panel's TOML names) are served as if bundled.
 * Installing a toolbox puts its menu, with every panel in it, at the end of Extend. Once the user
 * publishes it, only the panels the user chose are added, each in the toolbox's own menu or straight
 * into another menu, and the toolbox's menu goes at the end of Extend or in the menu the user chose.
 * Extend is always in the menu bar. A toolbox's menu also shows its planned items, greyed out, beside its panels.
 * The toolbox extensions are not built in (their sources are in Trumpingtons/pollis-toolboxes):
 * the user installs them from the Toolboxes section of the Extensions pane, into the user's
 * extensions folder, and the files are read from wherever the extension is installed.
 */
class ToolboxPanelsService extends Disposable implements IToolboxPanelsService {

	declare readonly _serviceBrand: undefined;

	private readonly _onDidChange = this._register(new Emitter<void>());
	readonly onDidChange = this._onDidChange.event;

	private readonly registrations = this._register(new MutableDisposable<DisposableStore>());
	/** Opens once the toolboxes have been read: until then, the menus show the items stored last time. */
	private readonly loadedBarrier = new Barrier();
	/** The toolbox submenus by toolbox id: a menu id can be created only once. */
	private readonly submenus = new Map<string, MenuId>();
	/** Counts the loads, so a slower earlier one does not overwrite a later one. */
	private generation = 0;
	private loaded: readonly ILoadedToolbox[] = [];
	/** The extension whose View is in use, whose toolboxes are in their default places. */
	private lockedBy: string | undefined;

	constructor(
		@IFileService private readonly fileService: IFileService,
		@ILogService private readonly logService: ILogService,
		@IStorageService private readonly storageService: IStorageService,
		@ISecretStorageService private readonly secretStorageService: ISecretStorageService,
		@IPollisViewsService private readonly viewsService: IPollisViewsService,
	) {
		super();
		// The toolboxes are read a moment after the menu bar is built: show the menus as they were, so the menu bar does not move
		this.registerStored();
		toolboxesExtensionPoint.setHandler(extensions => this.load(extensions));
		// Publishing in another window changes the menus here too
		this._register(this.storageService.onDidChangeValue(StorageScope.PROFILE, PUBLISHED_STORAGE_KEY, this._store)(() => this.register()));
		// A toolbox's View puts its panels in their default places while it is in use
		this.lockedBy = this.viewsService.getLock()?.extensionId;
		this._register(this.viewsService.onDidChange(() => {
			const lockedBy = this.viewsService.getLock()?.extensionId;
			if (lockedBy !== this.lockedBy) {
				this.lockedBy = lockedBy;
				this.register();
			}
		}));
	}

	async whenLoaded(): Promise<void> {
		await this.loadedBarrier.wait();
	}

	getToolboxes(extensionId?: string): readonly IToolboxInfo[] {
		const published = this.getPublished();
		return this.loaded
			.filter(loaded => !extensionId || loaded.extensionId === extensionId.toLowerCase())
			.map(loaded => {
				const entry = published[publishedKey(loaded)];
				return {
					extensionId: loaded.extensionId,
					id: loaded.toolbox.id,
					title: loaded.toolbox.title,
					extensionName: loaded.extensionName,
					version: loaded.version,
					documents: loaded.documents,
					texts: loaded.texts,
					courses: loaded.courses,
					games: loaded.games,
					forecastingDatasets: loaded.forecastingDatasets,
					databases: loaded.databases,
					panels: inMenuOrder(loaded.toolbox, loaded.panels).map(({ contribution, panel, faq, tabs }) => ({
						id: contribution.id,
						command: contribution.command,
						tabCommands: tabs.map(tab => tab.command),
						title: contribution.menuTitle ?? contribution.title,
						panelTitle: contribution.title,
						submenu: submenuOf(loaded.toolbox, contribution)?.title,
						description: panel.data.models?.map(model => model.label).join(' \u00b7 ') || undefined,
						keys: [...new Set(panel.data.references.flatMap(reference => (reference as IModelPaper).key ?? []))],
						keyPoints: panelKeyPoints(panel.data),
						faq,
					})),
					defaultPlacement: defaultPlacement(loaded),
					published: entry ? placementOf(loaded, entry) : defaultPlacement(loaded),
				};
			});
	}

	publish(extensionId: string, toolboxId: string, placement: IToolboxPlacement): void {
		const published = this.getPublished();
		const key = `${extensionId.toLowerCase()}/${toolboxId}`;
		const known = this.loaded.find(loaded => publishedKey(loaded) === key)?.panels.map(({ contribution }) => contribution.id);
		published[key] = { menu: placement.menu, panels: { ...placement.panels }, known };
		this.storageService.store(PUBLISHED_STORAGE_KEY, JSON.stringify(published), StorageScope.PROFILE, StorageTarget.USER);
		this.register();
	}

	private getPublished(): PublishedPanels {
		try {
			const value = JSON.parse(this.storageService.get(PUBLISHED_STORAGE_KEY, StorageScope.PROFILE, '{}'));
			return value && typeof value === 'object' ? value : {};
		} catch {
			return {};
		}
	}

	/** Reads the panels of every installed toolbox. */
	private async load(extensions: readonly IExtensionPointUser<IToolboxContribution[]>[]): Promise<void> {
		const generation = ++this.generation;
		const loaded: ILoadedToolbox[] = [];
		const moves: IKeyMove[] = [];
		for (const extension of extensions) {
			const location = extension.description.extensionLocation;
			for (const toolbox of extension.value) {
				const read: { contribution: IToolboxPanelContribution; data: IScaffoldPanelData; apiKey: IApiKeyProvider | undefined; faq: readonly IAskPollisEvalItem[]; tabs: readonly IToolboxPanelTabContribution[] }[] = [];
				for (const contribution of toolbox.panels) {
					if (contribution.submenu && !submenuOf(toolbox, contribution)) {
						extension.collector.error(localize('pollisToolboxes.unknownSubmenu', "Panel {0} names the submenu {1}, which the toolbox does not have. It goes straight in the toolbox's menu.", contribution.id, contribution.submenu));
					}
					const toml = joinPath(location, contribution.data);
					if (!isEqualOrParent(toml, location)) {
						extension.collector.error(localize('pollisToolboxes.outside', "The data of panel {0} ({1}) must be inside the extension folder.", contribution.id, contribution.data));
						continue;
					}
					try {
						const parsed = parseToml((await this.fileService.readFile(toml)).value.toString());
						const data = tomlToPanelData(parsed);
						if (!data.style && !contribution.defaultModel) {
							extension.collector.error(localize('pollisToolboxes.noDefaultModel', "Panel {0} needs defaultModel, the model toggle shown first, unless its TOML says style = \"timeArrow\", \"minimal\" or \"wild\" in its [meta].", contribution.id));
						}
						const tabs = (contribution.tabs ?? []).filter(tab => {
							const known = data.models?.some(model => model.id === tab.model) ?? false;
							if (!known) {
								extension.collector.error(localize('pollisToolboxes.unknownTab', "The menu item {0} of panel {1} names the tab {2}, which the panel does not have. It is left out.", tab.title, contribution.id, tab.model));
							}
							return known;
						});
						const apiKey = panelApiKey(parsed, toolbox.id);
						moves.push(...apiKey.moves);
						for (const problem of apiKey.problems) {
							extension.collector.error(localize('pollisToolboxes.apiKey', "The [apiKey] of panel {0}: {1}", contribution.id, problem));
						}
						read.push({ contribution, data, apiKey: apiKey.provider, faq: panelFaqItems(parsed, contribution.title), tabs });
					} catch (error) {
						this.logService.error(`Pollis toolbox ${toolbox.id}: cannot read panel ${contribution.id} (${toml.toString()})`, error);
					}
				}
				const panels = read.map(({ contribution, data: tomlData, apiKey, faq, tabs }) => {
					const data: IScaffoldPanelData = tomlData.style === 'minimal' ? { ...tomlData, seeAlso: sisterPanels(read, contribution) } : tomlData;
					// Its Julia environments: its own, named by its menu item, and those of its toolbox and of the toolbox's submenu it is in
					const inSubmenu = submenuOf(toolbox, contribution);
					const panel: IScaffoldPanel = {
						id: contribution.id,
						viewType: `pollis.${contribution.id}`,
						title: contribution.title,
						data,
						apiKey,
						environments: {
							menuItem: contribution.menuTitle ?? contribution.title,
							toolbox: { key: toolbox.id, name: toolbox.title, path: toolbox.title },
							submenu: inSubmenu ? { key: `${toolbox.id}-${inSubmenu.id}`, name: inSubmenu.title, path: menuPath(toolbox.title, inSubmenu.title) } : undefined,
						},
						html: () => buildScaffoldHtml(contribution.id, data, { title: contribution.title, defaultModel: contribution.defaultModel ?? '', decisionFirstColumn: contribution.decisionFirstColumn }),
					};
					return { contribution, tabs, faq, panel };
				});
				const documents: IToolboxDocumentInfo[] = [];
				for (const document of toolbox.documents ?? []) {
					const source = joinPath(location, document.source);
					if (!isEqualOrParent(source, location) || !/^[A-Za-z0-9_-]+\.tex$/.test(basename(source))) {
						extension.collector.error(localize('pollisToolboxes.documentSource', "The source of document {0} ({1}) must be a .tex file inside the extension folder.", document.title, document.source));
						continue;
					}
					documents.push({ title: document.title, folder: dirname(source), name: basename(source).slice(0, -'.tex'.length) });
				}
				const texts: IToolboxTextInfo[] = [];
				for (const text of toolbox.texts ?? []) {
					if (!isToolboxText(text) || texts.some(other => other.id === text.id)) {
						extension.collector.error(localize('pollisToolboxes.text', "Text {0} must have a unique id of lower-case letters, digits and underscores, its title, type, edition, authors, publisher, year, licence and size, and https links to its page, its licence and its PDF, with the PDF's SHA-256.", String(text.id)));
						continue;
					}
					const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
					texts.push({ ...text, subject: text.subject ?? '', packages: strings(text.packages), keyWords: strings(text.keyWords), classifications: strings(text.classifications) });
				}
				const planned: IToolboxPlannedContribution[] = [];
				for (const item of toolbox.planned ?? []) {
					if (typeof item.title !== 'string' || !item.title || typeof item.group !== 'string' || typeof item.order !== 'number' || (item.submenu !== undefined && !toolbox.submenus?.some(({ id }) => id === item.submenu))) {
						extension.collector.error(localize('pollisToolboxes.planned.item', "Planned item {0} must have its title, group and order, and name a submenu the toolbox has, if any.", String(item.title)));
						continue;
					}
					planned.push(item);
				}
				const pages: IToolboxPageContribution[] = [];
				for (const page of toolbox.pages ?? []) {
					if (typeof page.command !== 'string' || !page.command || typeof page.title !== 'string' || !page.title || typeof page.group !== 'string' || typeof page.order !== 'number' || (page.submenu !== undefined && !toolbox.submenus?.some(({ id }) => id === page.submenu))) {
						extension.collector.error(localize('pollisToolboxes.page', "Page {0} must have its command, title, group and order, and name a submenu the toolbox has, if any.", String(page.title)));
						continue;
					}
					pages.push(page);
				}
				const courses: IToolboxCourseContribution[] = [];
				for (const course of toolbox.courses ?? []) {
					if (typeof course.title !== 'string' || !course.title || typeof course.url !== 'string' || !course.url.startsWith('https://')) {
						extension.collector.error(localize('pollisToolboxes.course', "Course {0} must have its title and an https link to its page.", String(course.title)));
						continue;
					}
					const https = (value: unknown): value is string => typeof value === 'string' && value.startsWith('https://');
					courses.push({
						title: course.title,
						url: course.url,
						description: typeof course.description === 'string' && course.description ? course.description : undefined,
						authors: Array.isArray(course.authors) ? course.authors.filter((author): author is string => typeof author === 'string' && !!author) : undefined,
						licences: Array.isArray(course.licences) ? course.licences.filter(licence => typeof licence?.name === 'string' && !!licence.name && https(licence.url)).map(({ name, url }) => ({ name, url })) : undefined,
						github: https(course.github) ? course.github : undefined,
						lastBuilt: typeof course.lastBuilt === 'string' && course.lastBuilt ? course.lastBuilt : undefined,
					});
				}
				const games: URI[] = [];
				for (const game of toolbox.games ?? []) {
					const folder = typeof game.folder === 'string' ? joinPath(location, game.folder) : undefined;
					if (!folder || !isEqualOrParent(folder, location) || isEqual(folder, location)) {
						extension.collector.error(localize('pollisToolboxes.gameFolder', "The folder of game case {0} must be inside the extension folder.", String(game.folder)));
						continue;
					}
					games.push(folder);
				}
				let forecastingDatasets: URI | undefined;
				if (toolbox.forecastingDatasets !== undefined) {
					const file = typeof toolbox.forecastingDatasets === 'string' ? joinPath(location, toolbox.forecastingDatasets) : undefined;
					if (file && isEqualOrParent(file, location) && !isEqual(file, location)) {
						forecastingDatasets = file;
					} else {
						extension.collector.error(localize('pollisToolboxes.forecastingDatasetsFile', "The forecasting datasets file {0} must be inside the extension folder.", String(toolbox.forecastingDatasets)));
					}
				}
				const databases = Array.isArray(toolbox.databases) ? toolbox.databases.filter((name): name is string => typeof name === 'string' && !!name) : [];
				loaded.push({ extensionId: ExtensionIdentifier.toKey(extension.description.identifier), extensionName: extension.description.displayName ?? extension.description.name, toolbox, location, version: extension.description.version, panels, documents, texts, courses, games, forecastingDatasets, planned, pages, databases });
			}
		}
		if (generation !== this.generation) {
			return;
		}
		this.loaded = loaded;
		this.loadedBarrier.open();
		this.register();
		void this.moveKeys(moves);
	}

	/**
	 * Moves the keys that earlier versions kept under one toolbox to the user's keys, which every panel and toolbox
	 * share. A key the user already has is kept; the toolbox's copy goes in both cases.
	 */
	private async moveKeys(moves: readonly IKeyMove[]): Promise<void> {
		for (const { from, to } of moves) {
			try {
				const old = await this.secretStorageService.get(from);
				if (old === undefined) {
					continue;
				}
				if (!await this.secretStorageService.get(to)) {
					await this.secretStorageService.set(to, old);
				}
				await this.secretStorageService.delete(from);
			} catch (error) {
				this.logService.error(`Pollis toolboxes: cannot move the key ${from}`, error);
			}
		}
	}

	/**
	 * Registers the panels' commands, wikis and notebooks, and adds the published panels to the
	 * menus. The registrations are swapped at once, so the menus never show a half-registered toolbox.
	 */
	private register(): void {
		// Until the toolboxes are read, the stored menu items stay
		if (!this.loadedBarrier.isOpen()) {
			return;
		}
		const published = this.getPublished();
		const store = new DisposableStore();
		const items: IStoredMenuItem[] = [];
		const append = (menu: MenuId, item: { group?: string; order?: number; title: string; command?: { id: string; title: string }; submenu?: MenuId; planned?: boolean }) => {
			items.push({ menu: menu.id, group: item.group, order: item.order, title: item.title, command: item.command?.id, submenu: item.submenu?.id, planned: item.planned || undefined });
			store.add(item.submenu
				? MenuRegistry.appendMenuItem(menu, { group: item.group, order: item.order, title: item.title, submenu: item.submenu })
				: MenuRegistry.appendMenuItem(menu, { group: item.group, order: item.order, command: { ...item.command!, precondition: item.planned ? ContextKeyExpr.false() : undefined } }));
		};
		for (const loaded of this.loaded) {
			const { toolbox, location } = loaded;
			const entry = published[publishedKey(loaded)];
			// Until the user publishes it, a toolbox is in its default places: its menu at the end of Extend, with every
			// panel. So it is while its own View is in use, which shows its menu whatever the user published
			const placement = entry && loaded.extensionId !== this.lockedBy ? placementOf(loaded, entry) : defaultPlacement(loaded);
			const submenu = this.submenus.get(toolbox.id) ?? MenuId.for(`${TOOLBOX_SUBMENU_PREFIX}${toolbox.id}`);
			this.submenus.set(toolbox.id, submenu);
			if (placement.menu && (loaded.planned.length || loaded.pages.length || loaded.panels.some(({ contribution }) => placement.panels[contribution.id]?.menu === TOOLBOX_MENU))) {
				const { menu, group, order } = placement.menu;
				append(MenuId.for(menu), { group, order, submenu, title: toolbox.title });
			}
			// The submenus of the toolbox's menu that have a panel or a planned item in them, each added once
			const nested = new Map<string, MenuId>();
			const nestedMenu = ({ id, title, group, order }: IToolboxSubmenuContribution): MenuId => {
				let menu = nested.get(id);
				if (!menu) {
					menu = MenuId.for(`${TOOLBOX_SUBMENU_PREFIX}${toolbox.id}.${id}`);
					nested.set(id, menu);
					append(submenu, { group, order, submenu: menu, title });
				}
				return menu;
			};
			for (const { contribution, panel, tabs } of loaded.panels) {
				// The folders the panel's wikis and notebooks are in: its id, or another name (e.g. `game-theory`)
				const folders = (entries: readonly (IModelWiki | IModelNotebook)[]) => new Set([contribution.id, ...entries.map(entry => hasKey(entry, { file: true }) ? entry.file.split('/')[0] : '').filter(folder => folder)]);
				for (const folder of folders(panel.data.wikis)) {
					store.add(registerExternalFolder('wiki', folder, joinPath(location, 'wiki', folder)));
				}
				for (const folder of folders(panel.data.notebooks)) {
					store.add(registerExternalFolder('notebook', folder, joinPath(location, 'notebooks', folder)));
				}
				store.add(CommandsRegistry.registerCommand(contribution.command, accessor => openScaffoldWebview(accessor, panel)));
				for (const tab of tabs) {
					store.add(CommandsRegistry.registerCommand(tab.command, accessor => openScaffoldWebview(accessor, panel, tab.model)));
				}
				const place = placement.panels[contribution.id];
				// The panel's own item, then those that open it on one of its tabs, in the same menu and group, right after it
				const commands = [
					{ id: contribution.command, title: contribution.menuTitle ?? contribution.title },
					...tabs.map(tab => ({ id: tab.command, title: tab.title })),
				];
				let menu: MenuId | undefined;
				if (place?.menu === TOOLBOX_MENU) {
					// In the toolbox's own menu, or its submenu, while the toolbox's menu is placed
					const inSubmenu = submenuOf(toolbox, contribution);
					menu = placement.menu ? (inSubmenu ? nestedMenu(inSubmenu) : submenu) : undefined;
				} else if (place) {
					menu = MenuId.for(place.menu);
				}
				if (place && menu) {
					commands.forEach((command, index) => append(menu, { group: place.group, order: place.order + index / 100, title: command.title, command }));
				}
			}
			// Its planned items, greyed out, in the toolbox's own menu while that menu is placed
			if (placement.menu) {
				for (const item of loaded.planned) {
					const inSubmenu = item.submenu ? toolbox.submenus?.find(({ id }) => id === item.submenu) : undefined;
					append(inSubmenu ? nestedMenu(inSubmenu) : submenu, { group: item.group, order: item.order, title: item.title, command: { id: PLANNED_COMMAND, title: item.title }, planned: true });
				}
			}
			// The pages of Pollis it opens, in the toolbox's own menu while that menu is placed
			if (placement.menu) {
				for (const page of loaded.pages) {
					const inSubmenu = page.submenu ? toolbox.submenus?.find(({ id }) => id === page.submenu) : undefined;
					append(inSubmenu ? nestedMenu(inSubmenu) : submenu, { group: page.group, order: page.order, title: page.title, command: { id: page.command, title: page.title } });
				}
			}
			// Its notebook courses, whatever the menus the user published it in
			loaded.courses.forEach((course, index) => {
				const command = { id: `pollis.toolboxCourse.${toolbox.id}.${index}`, title: course.title };
				store.add(CommandsRegistry.registerCommand(command.id, accessor => accessor.get(ICommandService).executeCommand(BrowserViewCommandId.Open, course.url)));
				append(MenuId.for(NOTEBOOK_COURSES_MENU), { group: COURSES_GROUP, order: COURSES_ORDER, title: course.title, command });
			});
		}
		this.registrations.value = store;
		this.storageService.store(MENUS_STORAGE_KEY, JSON.stringify(items), StorageScope.PROFILE, StorageTarget.MACHINE);
		this._onDidChange.fire();
	}

	/**
	 * Adds the menu items stored when the toolboxes were last loaded, with commands that wait for the
	 * toolboxes to be read and then run the panel's own command. The first load replaces them.
	 */
	private registerStored(): void {
		let items: IStoredMenuItem[];
		try {
			const value = JSON.parse(this.storageService.get(MENUS_STORAGE_KEY, StorageScope.PROFILE, '[]'));
			items = Array.isArray(value) ? value : [];
		} catch {
			items = [];
		}
		const store = new DisposableStore();
		const commands = new Set<string>();
		for (const item of items) {
			const menu = MenuId.for(item.menu);
			if (item.submenu?.startsWith(TOOLBOX_SUBMENU_PREFIX)) {
				const toolboxId = item.submenu.slice(TOOLBOX_SUBMENU_PREFIX.length);
				const submenu = this.submenus.get(toolboxId) ?? MenuId.for(item.submenu);
				this.submenus.set(toolboxId, submenu);
				store.add(MenuRegistry.appendMenuItem(menu, { group: item.group, order: item.order, title: item.title, submenu }));
			} else if (item.command && item.planned) {
				store.add(MenuRegistry.appendMenuItem(menu, { group: item.group, order: item.order, command: { id: PLANNED_COMMAND, title: item.title, precondition: ContextKeyExpr.false() } }));
			} else if (item.command) {
				const id = item.command;
				store.add(MenuRegistry.appendMenuItem(menu, { group: item.group, order: item.order, command: { id, title: item.title } }));
				if (!commands.has(id)) {
					commands.add(id);
					store.add(CommandsRegistry.registerCommand(id, async (accessor, ...args) => {
						const commandService = accessor.get(ICommandService);
						await this.loadedBarrier.wait();
						return commandService.executeCommand(id, ...args);
					}));
				}
			}
		}
		this.registrations.value = store;
	}
}

/** A key that an earlier version kept under one toolbox (`from`), and the user's key it becomes (`to`). */
interface IKeyMove {
	readonly from: string;
	readonly to: string;
}

/**
 * Where the user's key for an environment variable is kept in Secret Storage: under the name Pollis's own panels
 * use for it, or `pollis.apiKey.<envVar>`. Keys are the user's, not a panel's or a toolbox's, so every panel and
 * toolbox that names the variable finds the same key.
 */
function userSecretKey(envVar: string): string {
	return POLLIS_CREDENTIAL_FIELDS.find(field => field.envVar === envVar)?.secretKey ?? `pollis.apiKey.${envVar}`;
}

/**
 * The credentials a toolbox panel's code needs, from the `[apiKey]` table of its TOML (`label`, optional `noun`)
 * and its `[[apiKey.fields]]` (`name`, `envVar`, `prompt`, optional `label` and `password`). Each field is the
 * user's key for its environment variable (`userSecretKey`), shared with every panel and toolbox that names it;
 * `moves` takes the copies earlier versions kept under `pollis.toolbox.<toolbox id>.<name>` there.
 */
function panelApiKey(parsed: TomlValue, toolboxId: string): { readonly provider?: IApiKeyProvider; readonly problems: string[]; readonly moves: IKeyMove[] } {
	const moves: IKeyMove[] = [];
	const table = parsed.apiKey;
	if (table === undefined) {
		return { problems: [], moves };
	}
	const problems: string[] = [];
	const apiKey = (typeof table === 'object' && table !== null && !Array.isArray(table) ? table : {}) as TomlValue;
	const label = typeof apiKey.label === 'string' && apiKey.label.trim() ? apiKey.label.trim() : undefined;
	if (!label) {
		problems.push(localize('pollisToolboxes.apiKey.label', "label is missing."));
	}
	const fields: IApiKeyField[] = [];
	const names = new Set<string>();
	for (const field of (Array.isArray(apiKey.fields) ? apiKey.fields : []) as TomlValue[]) {
		const name = typeof field.name === 'string' ? field.name : '';
		const envVar = typeof field.envVar === 'string' ? field.envVar : '';
		const prompt = typeof field.prompt === 'string' ? field.prompt.trim() : '';
		if (!/^[a-z][A-Za-z0-9]*$/.test(name) || names.has(name)) {
			problems.push(localize('pollisToolboxes.apiKey.name', "the field name \"{0}\" must be letters and digits, starting with a lower-case letter, and different from the other fields' names.", name));
		} else if (!/^[A-Z][A-Z0-9_]*$/.test(envVar)) {
			problems.push(localize('pollisToolboxes.apiKey.envVar', "the envVar \"{0}\" of the field {1} must be upper-case letters, digits and underscores.", envVar, name));
		} else if (!prompt) {
			problems.push(localize('pollisToolboxes.apiKey.prompt', "the field {0} has no prompt.", name));
		} else {
			names.add(name);
			const secretKey = userSecretKey(envVar);
			const fieldLabel = typeof field.label === 'string' && field.label.trim() ? field.label.trim() : undefined;
			fields.push({ secretKey, envVar, prompt, label: fieldLabel, password: field.password !== false });
			moves.push({ from: `pollis.toolbox.${toolboxId}.${name}`, to: secretKey });
		}
	}
	if (!fields.length) {
		problems.push(localize('pollisToolboxes.apiKey.fields', "it has no [[apiKey.fields]] with a name, envVar and prompt."));
	}
	const noun = typeof apiKey.noun === 'string' && apiKey.noun.trim() ? apiKey.noun.trim() : undefined;
	return { provider: label && fields.length && !problems.length ? { label, noun, fields } : undefined, problems, moves };
}

function publishedKey(loaded: ILoadedToolbox): string {
	return `${loaded.extensionId}/${loaded.toolbox.id}`;
}

/** The submenu of the toolbox's menu that a panel names, if the toolbox has it. */
function submenuOf(toolbox: IToolboxContribution, contribution: IToolboxPanelContribution): IToolboxSubmenuContribution | undefined {
	return toolbox.submenus?.find(submenu => submenu.id === contribution.submenu);
}

/**
 * The sister panels of a Minimal panel, shown in its See Also: the other Minimal panels of its toolbox in the same
 * submenu and group, in the order of the menu, each with its introduction.
 */
function sisterPanels(panels: readonly { readonly contribution: IToolboxPanelContribution; readonly data: IScaffoldPanelData }[], of: IToolboxPanelContribution): IModelSeeAlso[] {
	return panels
		.filter(({ contribution, data }) => data.style === 'minimal' && contribution.id !== of.id && contribution.submenu === of.submenu && contribution.group === of.group)
		.sort((a, b) => a.contribution.order - b.contribution.order)
		.map(({ contribution, data }) => ({ command: contribution.command, title: contribution.menuTitle ?? contribution.title, description: data.intro ?? '' }));
}

/**
 * The panels of a toolbox in the order of its menu: by group, then by order in the group, as the menus sort them;
 * a panel in a submenu comes at the submenu's place, then at its own place in the submenu.
 */
function inMenuOrder<T extends { readonly contribution: IToolboxPanelContribution }>(toolbox: IToolboxContribution, panels: readonly T[]): T[] {
	type Place = { readonly group: string; readonly order: number };
	const places = new Map(panels.map(({ contribution }, index): [string, readonly Place[]] => {
		const own: Place = { group: contribution.group ?? DEFAULT_PANEL_GROUP, order: contribution.order ?? index + 1 };
		const submenu = submenuOf(toolbox, contribution);
		return [contribution.id, submenu ? [{ group: submenu.group, order: submenu.order }, own] : [own]];
	}));
	const compare = (a: readonly Place[], b: readonly Place[]): number => {
		for (let i = 0; i < Math.min(a.length, b.length); i++) {
			if (a[i].group !== b[i].group) {
				return a[i].group < b[i].group ? -1 : 1;
			}
			if (a[i].order !== b[i].order) {
				return a[i].order - b[i].order;
			}
		}
		return a.length - b.length;
	};
	return [...panels].sort((a, b) => compare(places.get(a.contribution.id)!, places.get(b.contribution.id)!));
}

/**
 * The default places of a toolbox: its menu at the end of Extend, among the toolboxes in alphabetical order, with every panel in it in the group
 * and order of the manifest, or every panel straight into Extend when the toolbox is inline.
 */
function defaultPlacement(loaded: ILoadedToolbox): IToolboxPlacement {
	const { toolbox } = loaded;
	const extend = MenuId.MenubarExtendMenu.id;
	const panels: Record<string, IToolboxPlace> = {};
	loaded.panels.forEach(({ contribution }, index) => {
		const order = contribution.order ?? index + 1;
		panels[contribution.id] = toolbox.inline
			? { menu: extend, group: TOOLBOX_END_GROUP, order }
			: { menu: TOOLBOX_MENU, group: contribution.group ?? DEFAULT_PANEL_GROUP, order };
	});
	return {
		// The toolboxes all have the same order, so that the menu sorts them by title, alphabetically
		menu: toolbox.inline ? undefined : { menu: extend, group: TOOLBOX_END_GROUP, order: 0 },
		panels,
	};
}

/**
 * A published entry, in any format: in the default menu, a place is the default one (group and order from the manifest); in another menu it keeps its stored place, or goes at the end of a menu named as a string.
 * A panel the toolbox did not have when it was published, which an update added, is in its default place; in an entry stored before the known panels were, every panel left out counts as new.
 */
function placementOf(loaded: ILoadedToolbox, entry: IStoredPlacement | Record<string, string>): IToolboxPlacement {
	const defaults = defaultPlacement(loaded);
	const stored: IStoredPlacement = isStoredPlacement(entry) ? entry : { menu: defaults.menu, panels: entry };
	// In the default menu, the group and order are always the manifest's, so that a toolbox update can regroup its panels ('author' is the first format's name for it)
	const placeOf = (value: string | IToolboxPlace, fallback: IToolboxPlace | undefined, order: number): IToolboxPlace => {
		const menu = typeof value === 'string' ? value : value.menu;
		if (fallback && (menu === 'author' || menu === fallback.menu)) {
			return fallback;
		}
		if (typeof value !== 'string') {
			return value;
		}
		return { menu: value, group: value === TOOLBOX_MENU ? DEFAULT_PANEL_GROUP : TOOLBOX_END_GROUP, order };
	};
	const panels: Record<string, IToolboxPlace> = {};
	loaded.panels.forEach(({ contribution }, index) => {
		const value = stored.panels[contribution.id];
		if (value !== undefined) {
			panels[contribution.id] = placeOf(value, defaults.panels[contribution.id], index + 1);
		} else if (!stored.known?.includes(contribution.id)) {
			panels[contribution.id] = defaults.panels[contribution.id];
		}
	});
	return { menu: stored.menu === undefined ? undefined : placeOf(stored.menu, defaults.menu, 0), panels };
}

function isStoredPlacement(entry: IStoredPlacement | Record<string, string>): entry is IStoredPlacement {
	return typeof entry.panels === 'object';
}

registerSingleton(IToolboxPanelsService, ToolboxPanelsService, InstantiationType.Eager);

/** Creates the service before the menu bar is built, so Extend is in it from the start and the published panels follow. */
class ToolboxPanelsContribution implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pollisToolboxPanels';

	constructor(@IToolboxPanelsService _toolboxPanelsService: IToolboxPanelsService) { }
}

registerWorkbenchContribution2(ToolboxPanelsContribution.ID, ToolboxPanelsContribution, WorkbenchPhase.BlockStartup);
