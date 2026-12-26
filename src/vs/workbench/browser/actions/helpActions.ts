/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ILocalizedString, localize, localize2 } from '../../../nls.js';
import product from '../../../platform/product/common/product.js';
import { isMacintosh, isLinux, language, isWeb } from '../../../base/common/platform.js';
import { FileAccess, AppResourcePath } from '../../../base/common/network.js';
import { ITelemetryService } from '../../../platform/telemetry/common/telemetry.js';
import { IOpenerService } from '../../../platform/opener/common/opener.js';
import { URI } from '../../../base/common/uri.js';
import { MenuId, Action2, registerAction2, MenuRegistry } from '../../../platform/actions/common/actions.js';
import { KeyChord, KeyMod, KeyCode } from '../../../base/common/keyCodes.js';
import { IProductService } from '../../../platform/product/common/productService.js';
import { ServicesAccessor } from '../../../platform/instantiation/common/instantiation.js';
import { KeybindingWeight } from '../../../platform/keybinding/common/keybindingsRegistry.js';
import { Categories } from '../../../platform/action/common/actionCommonCategories.js';
import { ICommandService } from '../../../platform/commands/common/commands.js';
import { ContextKeyExpr } from '../../../platform/contextkey/common/contextkey.js';
import { IsMacNativeContext } from '../../../platform/contextkey/common/contextkeys.js';
import { IsSessionsWindowContext } from '../../common/contextkeys.js';
import { BrowserViewCommandId } from '../../../platform/browserView/common/browserView.js';
import { IFileService } from '../../../platform/files/common/files.js';
import { INotificationService } from '../../../platform/notification/common/notification.js';
import { joinPath } from '../../../base/common/resources.js';
import { IPathService } from '../../services/path/common/pathService.js';
import { openPdfInViewer } from '../../common/pdfViewer.js';

class KeybindingsReferenceAction extends Action2 {

	static readonly ID = 'workbench.action.keybindingsReference';
	static readonly AVAILABLE = !!(isLinux ? product.keyboardShortcutsUrlLinux : isMacintosh ? product.keyboardShortcutsUrlMac : product.keyboardShortcutsUrlWin);

	constructor() {
		super({
			id: KeybindingsReferenceAction.ID,
			title: {
				...localize2('keybindingsReference', "Keyboard Shortcuts Reference"),
				mnemonicTitle: localize({ key: 'miKeyboardShortcuts', comment: ['&& denotes a mnemonic'] }, "&&Keyboard Shortcuts Reference"),
			},
			category: Categories.Help,
			f1: true,
			keybinding: {
				weight: KeybindingWeight.WorkbenchContrib,
				when: null,
				primary: KeyChord(KeyMod.CtrlCmd | KeyCode.KeyK, KeyMod.CtrlCmd | KeyCode.KeyR)
			}
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		const url = isLinux ? productService.keyboardShortcutsUrlLinux : isMacintosh ? productService.keyboardShortcutsUrlMac : productService.keyboardShortcutsUrlWin;
		if (url) {
			openerService.open(URI.parse(url));
		}
	}
}

class OpenIntroductoryVideosUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openVideoTutorialsUrl';
	static readonly AVAILABLE = !!product.introductoryVideosUrl;

	constructor() {
		super({
			id: OpenIntroductoryVideosUrlAction.ID,
			title: {
				...localize2('openVideoTutorialsUrl', "Video Tutorials"),
				mnemonicTitle: localize({ key: 'miVideoTutorials', comment: ['&& denotes a mnemonic'] }, "&&Video Tutorials"),
			},
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (productService.introductoryVideosUrl) {
			openerService.open(URI.parse(productService.introductoryVideosUrl));
		}
	}
}

class OpenTipsAndTricksUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openTipsAndTricksUrl';
	static readonly AVAILABLE = !!product.tipsAndTricksUrl;

	constructor() {
		super({
			id: OpenTipsAndTricksUrlAction.ID,
			title: {
				...localize2('openTipsAndTricksUrl', "Tips and Tricks"),
				mnemonicTitle: localize({ key: 'miTipsAndTricks', comment: ['&& denotes a mnemonic'] }, "Tips and Tri&&cks"),
			},
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (productService.tipsAndTricksUrl) {
			openerService.open(URI.parse(productService.tipsAndTricksUrl));
		}
	}
}

class OpenDocumentationUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openDocumentationUrl';
	static readonly AVAILABLE = !!(isWeb ? product.serverDocumentationUrl : product.documentationUrl);

	constructor() {
		super({
			id: OpenDocumentationUrlAction.ID,
			title: {
				...localize2('openDocumentationUrl', "Documentation"),
				mnemonicTitle: localize({ key: 'miDocumentation', comment: ['&& denotes a mnemonic'] }, "&&Documentation"),
			},
			category: Categories.Help,
			f1: true,
			menu: {
				id: MenuId.MenubarHelpMenu,
				group: '1_welcome',
				order: 3
			}
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);
		const url = isWeb ? productService.serverDocumentationUrl : productService.documentationUrl;

		if (url) {
			openerService.open(URI.parse(url));
		}
	}
}

class OpenNewsletterSignupUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openNewsletterSignupUrl';
	static readonly AVAILABLE = !!product.newsletterSignupUrl;

	constructor() {
		super({
			id: OpenNewsletterSignupUrlAction.ID,
			title: localize2('newsletterSignup', 'Signup for the VS Code Newsletter'),
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor) {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);
		const telemetryService = accessor.get(ITelemetryService);
		openerService.open(URI.parse(`${productService.newsletterSignupUrl}?machineId=${encodeURIComponent(telemetryService.machineId)}`));
	}
}

class OpenYouTubeUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openYouTubeUrl';
	static readonly AVAILABLE = !!product.youTubeUrl;

	constructor() {
		super({
			id: OpenYouTubeUrlAction.ID,
			title: {
				...localize2('openYouTubeUrl', "Join Us on YouTube"),
				mnemonicTitle: localize({ key: 'miYouTube', comment: ['&& denotes a mnemonic'] }, "&&Join Us on YouTube"),
			},
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (productService.youTubeUrl) {
			openerService.open(URI.parse(productService.youTubeUrl));
		}
	}
}

class OpenRequestFeatureUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openRequestFeatureUrl';
	static readonly AVAILABLE = !!product.requestFeatureUrl;

	constructor() {
		super({
			id: OpenRequestFeatureUrlAction.ID,
			title: {
				...localize2('openUserVoiceUrl', "Search Feature Requests"),
				mnemonicTitle: localize({ key: 'miUserVoice', comment: ['&& denotes a mnemonic'] }, "&&Search Feature Requests"),
			},
			category: Categories.Help,
			f1: true,
			// Pollis: next to Report Issue (issue.contribution.ts), which is in '4_feedback' order 3
			menu: {
				id: MenuId.MenubarHelpMenu,
				group: '4_feedback',
				order: 2
			}
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (productService.requestFeatureUrl) {
			openerService.open(URI.parse(productService.requestFeatureUrl));
		}
	}
}

class OpenLicenseUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openLicenseUrl';
	static readonly AVAILABLE = !!(isWeb ? product.serverLicense : product.licenseUrl);

	constructor() {
		super({
			id: OpenLicenseUrlAction.ID,
			title: {
				...localize2('openLicenseUrl', "View License"),
				mnemonicTitle: localize({ key: 'miLicense', comment: ['&& denotes a mnemonic'] }, "View &&License"),
			},
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);
		const url = isWeb ? productService.serverLicenseUrl : productService.licenseUrl;

		if (url) {
			if (language) {
				const queryArgChar = url.indexOf('?') > 0 ? '&' : '?';
				openerService.open(URI.parse(`${url}${queryArgChar}lang=${language}`));
			} else {
				openerService.open(URI.parse(url));
			}
		}
	}
}

class OpenPrivacyStatementUrlAction extends Action2 {

	static readonly ID = 'workbench.action.openPrivacyStatementUrl';
	static readonly AVAILABLE = !!product.privacyStatementUrl;

	constructor() {
		super({
			id: OpenPrivacyStatementUrlAction.ID,
			title: {
				...localize2('openPrivacyStatement', "Privacy Statement"),
				mnemonicTitle: localize({ key: 'miPrivacyStatement', comment: ['&& denotes a mnemonic'] }, "Privac&&y Statement"),
			},
			category: Categories.Help,
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (productService.privacyStatementUrl) {
			openerService.open(URI.parse(productService.privacyStatementUrl));
		}
	}
}

class GetStartedWithAccessibilityFeatures extends Action2 {

	static readonly ID = 'workbench.action.getStartedWithAccessibilityFeatures';

	constructor() {
		super({
			id: GetStartedWithAccessibilityFeatures.ID,
			title: localize2('getStartedWithAccessibilityFeatures', 'Get Started with Accessibility Features'),
			category: Categories.Help,
			f1: true,
			precondition: IsSessionsWindowContext.negate()
		});
	}
	run(accessor: ServicesAccessor): void {
		const commandService = accessor.get(ICommandService);
		commandService.executeCommand('workbench.action.openWalkthrough', 'SetupAccessibility');
	}
}

class AskVSCodeCopilot extends Action2 {
	static readonly ID = 'workbench.action.askVScode';

	constructor() {
		super({
			id: AskVSCodeCopilot.ID,
			title: localize2('askVScode', 'Ask @vscode'),
			category: Categories.Help,
			f1: true,
			precondition: ContextKeyExpr.and(ContextKeyExpr.equals('chatSetupHidden', false), ContextKeyExpr.equals('chatSetupDisabledInWorkspace', false), IsSessionsWindowContext.negate())
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const commandService = accessor.get(ICommandService);
		commandService.executeCommand('workbench.action.chat.open', { mode: 'agent', query: '@vscode ', isPartialQuery: true });

	}
}


class ShowLicenseAction extends Action2 {

	static readonly ID = 'pollis.action.showLicense';

	constructor() {
		super({
			id: ShowLicenseAction.ID,
			title: {
				...localize2('showLicense', "View License"),
				mnemonicTitle: localize({ key: 'miShowLicense', comment: ['&& denotes a mnemonic'] }, "View &&License"),
			},
			category: Categories.Help,
			f1: true,
			menu: {
				id: MenuId.MenubarHelpMenu,
				group: '5_legal',
				order: 1
			}
		});
	}

	run(accessor: ServicesAccessor): void {
		const commandService = accessor.get(ICommandService);
		const uri = FileAccess.asFileUri('vs/workbench/browser/media/pollis-license.md' as AppResourcePath);
		commandService.executeCommand('markdown.showPreview', uri);
	}
}

class ShowThirdPartyNoticesAction extends Action2 {

	static readonly ID = 'pollis.action.showThirdPartyNotices';

	constructor() {
		super({
			id: ShowThirdPartyNoticesAction.ID,
			title: {
				...localize2('showThirdPartyNotices', "View Third-Party Notices"),
				mnemonicTitle: localize({ key: 'miShowThirdPartyNotices', comment: ['&& denotes a mnemonic'] }, "View &&Third-Party Notices"),
			},
			category: Categories.Help,
			f1: true,
			menu: {
				id: MenuId.MenubarHelpMenu,
				group: '5_legal',
				order: 2
			}
		});
	}

	run(accessor: ServicesAccessor): void {
		const commandService = accessor.get(ICommandService);
		const uri = FileAccess.asFileUri('vs/workbench/browser/media/pollis-notice.md' as AppResourcePath);
		commandService.executeCommand('markdown.showPreview', uri);
	}
}

class ShowReleaseNotesAction extends Action2 {

	static readonly ID = 'pollis.action.showReleaseNotes';

	constructor() {
		super({
			id: ShowReleaseNotesAction.ID,
			title: {
				...localize2('showReleaseNotes', "Show Release Notes"),
				mnemonicTitle: localize({ key: 'miReleaseNotes', comment: ['&& denotes a mnemonic'] }, "Show &&Release Notes"),
			},
			category: Categories.Help,
			f1: true,
		});
	}

	run(accessor: ServicesAccessor): void {
		const commandService = accessor.get(ICommandService);
		const uri = FileAccess.asFileUri('vs/workbench/browser/media/pollis-release-notes.md' as AppResourcePath);
		commandService.executeCommand('markdown.showPreview', uri);
	}
}

// --- Actions Registration

if (KeybindingsReferenceAction.AVAILABLE) {
	registerAction2(KeybindingsReferenceAction);
}

if (OpenIntroductoryVideosUrlAction.AVAILABLE) {
	registerAction2(OpenIntroductoryVideosUrlAction);
}

if (OpenTipsAndTricksUrlAction.AVAILABLE) {
	registerAction2(OpenTipsAndTricksUrlAction);
}

if (OpenDocumentationUrlAction.AVAILABLE) {
	registerAction2(OpenDocumentationUrlAction);
}

if (OpenNewsletterSignupUrlAction.AVAILABLE) {
	registerAction2(OpenNewsletterSignupUrlAction);
}

if (OpenYouTubeUrlAction.AVAILABLE) {
	registerAction2(OpenYouTubeUrlAction);
}

if (OpenRequestFeatureUrlAction.AVAILABLE) {
	registerAction2(OpenRequestFeatureUrlAction);
}

if (OpenLicenseUrlAction.AVAILABLE) {
	registerAction2(OpenLicenseUrlAction);
}

if (OpenPrivacyStatementUrlAction.AVAILABLE) {
	registerAction2(OpenPrivacyStatementUrlAction);
}

registerAction2(GetStartedWithAccessibilityFeatures);

registerAction2(AskVSCodeCopilot);

registerAction2(ShowReleaseNotesAction);
registerAction2(ShowLicenseAction);
registerAction2(ShowThirdPartyNoticesAction);

// Pollis: the Help menu holds About (Windows and Linux only; on macOS it is in the Pollis application
// menu), Welcome, Search Feature Requests and Report Issue, then View License and View Third-Party
// Notices (registered above).
MenuRegistry.appendMenuItem(MenuId.MenubarHelpMenu, {
	group: '1_about',
	command: {
		id: 'workbench.action.showAboutDialog',
		title: localize({ key: 'miAboutProduct', comment: ['&& denotes a mnemonic', '{0} is the product name'] }, "&&About {0}", product.nameLong)
	},
	order: 1,
	when: IsMacNativeContext.toNegated()
});

// Pollis: Welcome in a group of its own, so a separator follows it
MenuRegistry.appendMenuItem(MenuId.MenubarHelpMenu, {
	group: '2_0welcome',
	command: {
		id: 'workbench.action.openWalkthrough',
		title: localize({ key: 'miWelcome', comment: ['&& denotes a mnemonic'] }, "&&Welcome")
	},
	order: 1
});

/** The Help > Documentation, Video Tutorials and Courses and Guides submenus, and Documentation's Drill-downs and Companions. */
const MenubarHelpDocumentationMenu = new MenuId('MenubarHelpDocumentationMenu');
const MenubarHelpDrillDownsMenu = new MenuId('MenubarHelpDrillDownsMenu');
const MenubarHelpCompanionsMenu = new MenuId('MenubarHelpCompanionsMenu');
const MenubarHelpVideoTutorialsMenu = new MenuId('MenubarHelpVideoTutorialsMenu');
// Its items, with About These Courses and Guides, are in coursesAndGuides.ts of compose, and the toolboxes add their
// courses to it too (toolboxExtensions.ts); its id is the one it had as Notebook Courses
const MenubarHelpCoursesAndGuidesMenu = MenuId.for('MenubarHelpNotebookCoursesMenu');

MenuRegistry.appendMenuItem(MenuId.MenubarHelpMenu, {
	group: '2_welcome',
	title: localize({ key: 'miDocumentationMenu', comment: ['&& denotes a mnemonic'] }, "&&Documentation"),
	submenu: MenubarHelpDocumentationMenu,
	order: 2
});

// The drill-downs, by their names alone; the Command Palette names each "Drill-down: ..."
MenuRegistry.appendMenuItem(MenubarHelpDocumentationMenu, {
	group: '0_pollis',
	title: localize({ key: 'miDrillDownsMenu', comment: ['&& denotes a mnemonic'] }, "D&&rill-downs"),
	submenu: MenubarHelpDrillDownsMenu,
	order: 5
});

// The Companions, books on one subject of several topics with a Julia lab for each chapter, by their subjects alone
MenuRegistry.appendMenuItem(MenubarHelpDocumentationMenu, {
	group: '0_pollis',
	title: localize({ key: 'miCompanionsMenu', comment: ['&& denotes a mnemonic'] }, "&&Companions"),
	submenu: MenubarHelpCompanionsMenu,
	order: 6
});

MenuRegistry.appendMenuItem(MenuId.MenubarHelpMenu, {
	group: '2_welcome',
	title: localize({ key: 'miVideoTutorialsMenu', comment: ['&& denotes a mnemonic'] }, "&&Video Tutorials"),
	submenu: MenubarHelpVideoTutorialsMenu,
	order: 3
});

MenuRegistry.appendMenuItem(MenuId.MenubarHelpMenu, {
	group: '2_welcome',
	title: localize({ key: 'miCoursesAndGuidesMenu', comment: ['&& denotes a mnemonic'] }, "&&Courses and Guides"),
	submenu: MenubarHelpCoursesAndGuidesMenu,
	order: 4
});

/** A Help submenu entry that opens a web page; `title` is its Command Palette name. */
interface IHelpLink {
	readonly id: string;
	readonly title: ILocalizedString;
	readonly mnemonicTitle: string;
	readonly menu: MenuId;
	readonly order: number;
	readonly url: string;
}

function registerHelpLink(link: IHelpLink): void {
	registerAction2(class extends Action2 {
		constructor() {
			super({
				id: link.id,
				title: { ...link.title, mnemonicTitle: link.mnemonicTitle },
				category: Categories.Help,
				f1: true,
				menu: { id: link.menu, group: '1_links', order: link.order }
			});
		}

		// In the integrated browser, as every link of Pollis
		run(accessor: ServicesAccessor): void {
			accessor.get(ICommandService).executeCommand(BrowserViewCommandId.Open, link.url);
		}
	});
}

/** The documents of Help > Documentation, by their PDFs in ~/.pollis/documents, with their titles. */
const DOCUMENT_TITLES: Readonly<Record<string, string>> = {
	'pollis-tour.pdf': localize('openTourOfPollis', "A Tour of Pollis"),
	'pollis-guide.pdf': localize('openPollisGuide', "The Pollis Guide"),
	'pollis-ai-brochure.pdf': localize('openTourOfPollisAIPlus', "A Tour of Pollis AI+"),
	'pollis-ai-guide.pdf': localize('openPollisAIPlusGuide', "The Pollis AI+ Guide"),
	'pollis-drilldown-data-packages.pdf': localize('openDrillDownDataPackages', "Drill-down: Data Packages and Databases"),
	'pollis-drilldown-pollis-repl.pdf': localize('openDrillDownPollisRepl', "Drill-down: Pollis REPL"),
	'pollis-drilldown-literature-radar.pdf': localize('openDrillDownLiteratureRadar', "Drill-down: Literature Radar"),
	'pollis-drilldown-ask-pollis.pdf': localize('openDrillDownAskPollis', "Drill-down: Ask Pollis"),
	'pollis-drilldown-orchestration.pdf': localize('openDrillDownOrchestration', "Drill-down: Orchestration"),
	'pollis-drilldown-compilation-lab.pdf': localize('openDrillDownCompilationLab', "Drill-down: Compilation Lab"),
	'pollis-drilldown-simulation-games.pdf': localize('openDrillDownSimulationGames', "Drill-down: Simulation Games"),
	'pollis-drilldown-prediction-challenges.pdf': localize('openDrillDownPredictionCompetitions', "Drill-down: Prediction Challenges"),
	'pollis-drilldown-plotting.pdf': localize('openDrillDownPlotting', "Drill-down: Plotting"),
	'pollis-drilldown-customisation.pdf': localize('openDrillDownCustomisation', "Drill-down: Customisation"),
	'pollis-drilldown-ocr-files.pdf': localize('openDrillDownOcrFiles', "Drill-down: Check and Correct a Transcription"),
	'pollis-drilldown-localisation.pdf': localize('openDrillDownLocalisation', "Drill-down: Localisation"),
	'pollis-drilldown-transcription.pdf': localize('openDrillDownTranscription', "Drill-down: Automatic Transcription"),
	'pollis-drilldown-pollistex.pdf': localize('openDrillDownPollisTeX', "Drill-down: PollisTeX and Tectonic"),
	'pollis-drilldown-notebooks.pdf': localize('openDrillDownNotebooks', "Drill-down: Panels and Notebooks"),
	'pollis-drilldown-riemannian-geometry.pdf': localize('openDrillDownRiemannianGeometry', "Drill-down: Riemannian Geometry"),
	'pollis-drilldown-historical-languages.pdf': localize('openDrillDownHistoricalLanguages', "Drill-down: Historical Languages"),
	'pollis-companion-riemann.pdf': localize('openCompanionRiemann', "The Shape of Space: A Companion to Bernhard Riemann"),
	'pollis-companion-cambridge1893.pdf': localize('openCompanionCambridge1893', "The Number of the Muses: A Companion to the Cambridge Jubilee of 1893"),
	'pollis-companion-nightingale.pdf': localize('openCompanionNightingale', "The Song of the Nightingale: From Boccaccio to Shakespeare"),
};

/**
 * The documents Pollis ships, whose sources are in its docs/ folder. The others are written outside Pollis until they
 * are ready: their commands are kept, shown in no menu and not in the Command Palette, so that a submenu left with no
 * document is hidden. A document goes back by its name here and its source in docs/ (compile_documents.jl).
 */
const SHIPPED_DOCUMENTS: ReadonlySet<string> = new Set(['pollis-tour.pdf', 'pollis-guide.pdf']);

/** The documents of Help > Documentation that Pollis ships, with their titles; Ask Pollis and Collate Documents read them too. */
export const POLLIS_DOCUMENTS: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(DOCUMENT_TITLES).filter(([file]) => SHIPPED_DOCUMENTS.has(file)));

/** Where the command of the document `file` shows: in `menu` and the Command Palette when Pollis ships it, nowhere when not. */
function documentPlacement(file: string, menu: { readonly id: MenuId; readonly group: string; readonly order: number }): { readonly f1: boolean; readonly menu?: typeof menu } {
	return SHIPPED_DOCUMENTS.has(file) ? { f1: true, menu } : { f1: false };
}

/**
 * Opens a document of Help > Documentation, `file` in ~/.pollis/documents. Pollis compiles the documents there from
 * their LaTeX sources, its docs/ folder, when the Julia REPL starts (compile_documents.jl of the Julia extension).
 */
async function openDocument(accessor: ServicesAccessor, file: string): Promise<void> {
	const commandService = accessor.get(ICommandService);
	const fileService = accessor.get(IFileService);
	const notificationService = accessor.get(INotificationService);
	const uri = joinPath(await accessor.get(IPathService).userHome(), '.pollis', 'documents', file);
	if (await fileService.exists(uri)) {
		openPdfInViewer(commandService, uri);
	} else {
		notificationService.info(localize('documentNotCompiled', "{0} is not compiled yet. Pollis compiles its documentation from the LaTeX sources when Julia starts, and the status bar shows how far it has come.", DOCUMENT_TITLES[file]));
	}
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openTourOfPollis',
			title: {
				...localize2('openTourOfPollis', "A Tour of Pollis"),
				mnemonicTitle: localize({ key: 'miTourOfPollis', comment: ['&& denotes a mnemonic'] }, "A &&Tour of Pollis"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-tour.pdf', { id: MenubarHelpDocumentationMenu, group: '0_pollis', order: 1 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-tour.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openPollisGuide',
			title: {
				...localize2('openPollisGuide', "The Pollis Guide"),
				mnemonicTitle: localize({ key: 'miPollisGuide', comment: ['&& denotes a mnemonic'] }, "The Pollis &&Guide"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-guide.pdf', { id: MenubarHelpDocumentationMenu, group: '0_pollis', order: 2 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-guide.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openTourOfPollisAIPlus',
			title: {
				...localize2('openTourOfPollisAIPlus', "A Tour of Pollis AI+"),
				mnemonicTitle: localize({ key: 'miTourOfPollisAIPlus', comment: ['&& denotes a mnemonic'] }, "A Tour of Pollis &&AI+"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-ai-brochure.pdf', { id: MenubarHelpDocumentationMenu, group: '0_pollis', order: 3 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-ai-brochure.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openPollisAIPlusGuide',
			title: {
				...localize2('openPollisAIPlusGuide', "The Pollis AI+ Guide"),
				mnemonicTitle: localize({ key: 'miPollisAIPlusGuide', comment: ['&& denotes a mnemonic'] }, "The Pollis AI&&+ Guide"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-ai-guide.pdf', { id: MenubarHelpDocumentationMenu, group: '0_pollis', order: 4 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-ai-guide.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownDataPackages',
			title: {
				...localize2('openDrillDownDataPackages', "Drill-down: Data Packages and Databases"),
				mnemonicTitle: localize({ key: 'miDrillDownDataPackages', comment: ['&& denotes a mnemonic'] }, "&&Data Packages"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-data-packages.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 1 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-data-packages.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownPollisRepl',
			title: {
				...localize2('openDrillDownPollisRepl', "Drill-down: Pollis REPL"),
				mnemonicTitle: localize({ key: 'miDrillDownPollisRepl', comment: ['&& denotes a mnemonic'] }, "Pollis &&REPL"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-pollis-repl.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 2 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-pollis-repl.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownLiteratureRadar',
			title: {
				...localize2('openDrillDownLiteratureRadar', "Drill-down: Literature Radar"),
				mnemonicTitle: localize({ key: 'miDrillDownLiteratureRadar', comment: ['&& denotes a mnemonic'] }, "&&Literature Radar"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-literature-radar.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 3 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-literature-radar.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownAskPollis',
			title: {
				...localize2('openDrillDownAskPollis', "Drill-down: Ask Pollis"),
				mnemonicTitle: localize({ key: 'miDrillDownAskPollis', comment: ['&& denotes a mnemonic'] }, "Ask &&Pollis"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-ask-pollis.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 4 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-ask-pollis.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownOrchestration',
			title: {
				...localize2('openDrillDownOrchestration', "Drill-down: Orchestration"),
				mnemonicTitle: localize({ key: 'miDrillDownOrchestration', comment: ['&& denotes a mnemonic'] }, "&&Orchestration"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-orchestration.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 5 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-orchestration.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownCompilationLab',
			title: {
				...localize2('openDrillDownCompilationLab', "Drill-down: Compilation Lab"),
				mnemonicTitle: localize({ key: 'miDrillDownCompilationLab', comment: ['&& denotes a mnemonic'] }, "&&Compilation Lab"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-compilation-lab.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 6 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-compilation-lab.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownSimulationGames',
			title: {
				...localize2('openDrillDownSimulationGames', "Drill-down: Simulation Games"),
				mnemonicTitle: localize({ key: 'miDrillDownSimulationGames', comment: ['&& denotes a mnemonic'] }, "&&Simulation Games"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-simulation-games.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 7 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-simulation-games.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownPredictionCompetitions',
			title: {
				...localize2('openDrillDownPredictionCompetitions', "Drill-down: Prediction Challenges"),
				mnemonicTitle: localize({ key: 'miDrillDownPredictionCompetitions', comment: ['&& denotes a mnemonic'] }, "&&Prediction Challenges"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-prediction-challenges.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 8 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-prediction-challenges.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownPlotting',
			title: {
				...localize2('openDrillDownPlotting', "Drill-down: Plotting"),
				mnemonicTitle: localize({ key: 'miDrillDownPlotting', comment: ['&& denotes a mnemonic'] }, "Plo&&tting"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-plotting.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 9 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-plotting.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownCustomisation',
			title: {
				...localize2('openDrillDownCustomisation', "Drill-down: Customisation"),
				mnemonicTitle: localize({ key: 'miDrillDownCustomisation', comment: ['&& denotes a mnemonic'] }, "C&&ustomisation"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-customisation.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 10 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-customisation.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownOcrFiles',
			title: {
				...localize2('openDrillDownOcrFiles', "Drill-down: Check and Correct a Transcription"),
				mnemonicTitle: localize({ key: 'miDrillDownOcrFiles', comment: ['&& denotes a mnemonic'] }, "OC&&R Files and Snippets"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-ocr-files.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 11 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-ocr-files.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownLocalisation',
			title: {
				...localize2('openDrillDownLocalisation', "Drill-down: Localisation"),
				mnemonicTitle: localize({ key: 'miDrillDownLocalisation', comment: ['&& denotes a mnemonic'] }, "Loc&&alisation"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-localisation.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 12 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-localisation.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownTranscription',
			title: {
				...localize2('openDrillDownTranscription', "Drill-down: Automatic Transcription"),
				mnemonicTitle: localize({ key: 'miDrillDownTranscription', comment: ['&& denotes a mnemonic'] }, "Automatic Transcr&&iption"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-transcription.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 13 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-transcription.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownPollisTeX',
			title: {
				...localize2('openDrillDownPollisTeX', "Drill-down: PollisTeX and Tectonic"),
				mnemonicTitle: localize({ key: 'miDrillDownPollisTeX', comment: ['&& denotes a mnemonic'] }, "PollisTe&&X and Tectonic"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-pollistex.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 14 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-pollistex.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownNotebooks',
			title: {
				...localize2('openDrillDownNotebooks', "Drill-down: Panels and Notebooks"),
				mnemonicTitle: localize({ key: 'miDrillDownNotebooks', comment: ['&& denotes a mnemonic'] }, "Panels and &&Notebooks"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-notebooks.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 15 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-notebooks.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownRiemannianGeometry',
			title: {
				...localize2('openDrillDownRiemannianGeometry', "Drill-down: Riemannian Geometry"),
				mnemonicTitle: localize({ key: 'miDrillDownRiemannianGeometry', comment: ['&& denotes a mnemonic'] }, "&&Riemannian Geometry"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-riemannian-geometry.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 16 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-riemannian-geometry.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openDrillDownHistoricalLanguages',
			title: {
				...localize2('openDrillDownHistoricalLanguages', "Drill-down: Historical Languages"),
				mnemonicTitle: localize({ key: 'miDrillDownHistoricalLanguages', comment: ['&& denotes a mnemonic'] }, "&&Historical Languages"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-drilldown-historical-languages.pdf', { id: MenubarHelpDrillDownsMenu, group: '1_drilldowns', order: 17 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-drilldown-historical-languages.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openCompanionRiemann',
			title: {
				...localize2('openCompanionRiemann', "The Shape of Space: A Companion to Bernhard Riemann"),
				mnemonicTitle: localize({ key: 'miCompanionRiemann', comment: ['&& denotes a mnemonic'] }, "The &&Shape of Space: A Companion to Bernhard Riemann"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-companion-riemann.pdf', { id: MenubarHelpCompanionsMenu, group: '1_companions', order: 1 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-companion-riemann.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openCompanionCambridge1893',
			title: {
				...localize2('openCompanionCambridge1893', "The Number of the Muses: A Companion to the Cambridge Jubilee of 1893"),
				mnemonicTitle: localize({ key: 'miCompanionCambridge1893', comment: ['&& denotes a mnemonic'] }, "The &&Number of the Muses: A Companion to the Cambridge Jubilee of 1893"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-companion-cambridge1893.pdf', { id: MenubarHelpCompanionsMenu, group: '1_companions', order: 2 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-companion-cambridge1893.pdf');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.openCompanionNightingale',
			title: {
				...localize2('openCompanionNightingale', "The Song of the Nightingale: From Boccaccio to Shakespeare"),
				mnemonicTitle: localize({ key: 'miCompanionNightingale', comment: ['&& denotes a mnemonic'] }, "The Song of the &&Nightingale: From Boccaccio to Shakespeare"),
			},
			category: Categories.Help,
			...documentPlacement('pollis-companion-nightingale.pdf', { id: MenubarHelpCompanionsMenu, group: '1_companions', order: 3 })
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return openDocument(accessor, 'pollis-companion-nightingale.pdf');
	}
});

/**
 * Compiles the documents of Help > Documentation now, rather than when the Julia REPL next starts, or waits for the
 * compile already running (the Julia extension's command language-julia.pollisCompileDocuments).
 */
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pollis.action.compileDocuments',
			title: {
				...localize2('compileDocuments', "Compile the Documents Now"),
				mnemonicTitle: localize({ key: 'miCompileDocuments', comment: ['&& denotes a mnemonic'] }, "&&Compile the Documents Now"),
			},
			category: Categories.Help,
			f1: true,
			menu: { id: MenubarHelpDocumentationMenu, group: '2_compile', order: 1 }
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const commandService = accessor.get(ICommandService);
		const notificationService = accessor.get(INotificationService);
		let answer: { total?: number; failed?: number; error?: string } | undefined;
		try {
			answer = await commandService.executeCommand('language-julia.pollisCompileDocuments');
		} catch {
			answer = { error: 'failed' };
		}
		if (answer?.error === 'noJulia') {
			notificationService.info(localize('compileDocumentsNoJulia', "The documents are compiled with Julia, which Pollis cannot find. Install Julia, then try again."));
		} else if (!answer || answer.error) {
			notificationService.error(localize('compileDocumentsFailed', "The documents could not be compiled."));
		} else if (answer.failed) {
			notificationService.warn(localize('compileDocumentsSomeFailed', "{0} of the {1} documents could not be compiled. Their logs are in ~/.pollis/documents.", answer.failed, answer.total ?? answer.failed));
		} else if (answer.total === undefined) {
			notificationService.info(localize('compileDocumentsUpToDate', "Every document is compiled and up to date."));
		} else {
			notificationService.info(localize('compileDocumentsDone', "The documents are compiled."));
		}
	}
});

registerHelpLink({
	id: 'pollis.action.openCodeOssDocumentation',
	title: localize2('openCodeOssDocumentation', "Code - OSS Documentation"),
	mnemonicTitle: localize({ key: 'miCodeOssDocumentation', comment: ['&& denotes a mnemonic'] }, "&&Code - OSS"),
	menu: MenubarHelpDocumentationMenu,
	order: 2,
	url: 'https://code.visualstudio.com/docs#vscode'
});

registerHelpLink({
	id: 'pollis.action.openJuliaDocumentation',
	title: localize2('openJuliaDocumentation', "Julia Programming Language Documentation"),
	mnemonicTitle: localize({ key: 'miJuliaDocumentation', comment: ['&& denotes a mnemonic'] }, "&&Julia Programming Language"),
	menu: MenubarHelpDocumentationMenu,
	order: 1,
	url: 'https://docs.julialang.org/en/v1/'
});

registerHelpLink({
	id: 'pollis.action.openDuckDBDocumentation',
	title: localize2('openDuckDBDocumentation', "DuckDB Database Documentation"),
	mnemonicTitle: localize({ key: 'miDuckDBDocumentation', comment: ['&& denotes a mnemonic'] }, "&&DuckDB Database"),
	menu: MenubarHelpDocumentationMenu,
	order: 1.5,
	// The documentation of the DuckDB that Pollis carries (@duckdb/node-api 2.0)
	url: 'https://duckdb.org/docs/2.0/'
});

registerHelpLink({
	id: 'pollis.action.openJuliaVideoTutorials',
	title: localize2('openJuliaVideoTutorials', "Julia Programming Language Video Tutorials"),
	mnemonicTitle: localize({ key: 'miJuliaVideoTutorials', comment: ['&& denotes a mnemonic'] }, "&&Julia Programming Language"),
	menu: MenubarHelpVideoTutorialsMenu,
	order: 1,
	url: 'https://www.youtube.com/user/JuliaLanguage'
});

registerHelpLink({
	id: 'pollis.action.openJuliaHpcVideoTutorials',
	title: localize2('openJuliaHpcVideoTutorials', "High Performance Computing in Julia Video Tutorials"),
	mnemonicTitle: localize({ key: 'miJuliaHpcVideoTutorials', comment: ['&& denotes a mnemonic'] }, "&&High Performance Computing in Julia"),
	menu: MenubarHelpVideoTutorialsMenu,
	order: 2,
	url: 'https://www.youtube.com/playlist?list=PLUAq6xQKFgGr39PiyrPk_C9dhBKvWcjUA'
});

