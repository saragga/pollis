/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $, Dimension, addDisposableListener, append, clearNode, getWindow, reset, scheduleAtNextAnimationFrame } from '../../../../base/browser/dom.js';
import { renderFormattedText } from '../../../../base/browser/formattedTextRenderer.js';
import { status } from '../../../../base/browser/ui/aria/aria.js';
import { StandardKeyboardEvent } from '../../../../base/browser/keyboardEvent.js';
import { Button } from '../../../../base/browser/ui/button/button.js';
import { getDefaultHoverDelegate } from '../../../../base/browser/ui/hover/hoverDelegateFactory.js';
import { renderLabelWithIcons } from '../../../../base/browser/ui/iconLabel/iconLabels.js';
import { DomScrollableElement } from '../../../../base/browser/ui/scrollbar/scrollableElement.js';
import { coalesce, equals } from '../../../../base/common/arrays.js';
import { Delayer, RunOnceScheduler, Throttler } from '../../../../base/common/async.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { KeyCode } from '../../../../base/common/keyCodes.js';
import { DisposableStore, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { ILink, LinkedText } from '../../../../base/common/linkedText.js';
import { parse } from '../../../../base/common/marshalling.js';
import { FileAccess, Schemas, matchesScheme } from '../../../../base/common/network.js';
import { OS } from '../../../../base/common/platform.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { assertReturnsDefined } from '../../../../base/common/types.js';
import { fromNow } from '../../../../base/common/date.js';
import { URI } from '../../../../base/common/uri.js';
import { generateUuid } from '../../../../base/common/uuid.js';
import { joinPath } from '../../../../base/common/resources.js';
import './media/gettingStarted.css';
import { ILanguageService } from '../../../../editor/common/languages/language.js';
import { IHoverService } from '../../../../platform/hover/browser/hover.js';
import { IMarkdownRendererService } from '../../../../platform/markdown/browser/markdownRenderer.js';
import { localize } from '../../../../nls.js';
import { IAccessibilityService } from '../../../../platform/accessibility/common/accessibility.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ContextKeyExpr, ContextKeyExpression, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { Link } from '../../../../platform/opener/browser/link.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { IStorageService, StorageScope, StorageTarget, WillSaveStateReason } from '../../../../platform/storage/common/storage.js';
import { ITelemetryService, TelemetryLevel } from '../../../../platform/telemetry/common/telemetry.js';
import { getTelemetryLevel } from '../../../../platform/telemetry/common/telemetryUtils.js';
import { defaultButtonStyles, defaultKeybindingLabelStyles } from '../../../../platform/theme/browser/defaultStyles.js';
import { IWorkspaceContextService, UNKNOWN_EMPTY_WINDOW_WORKSPACE } from '../../../../platform/workspace/common/workspace.js';
import { OpenFileFolderAction, OpenFolderAction, OpenFolderViaWorkspaceAction } from '../../../browser/actions/workspaceActions.js';
import { EditorPane } from '../../../browser/parts/editor/editorPane.js';
import { WorkbenchStateContext } from '../../../common/contextkeys.js';
import { IEditorOpenContext, IEditorSerializer } from '../../../common/editor.js';
import { IWebviewElement, IWebviewService } from '../../webview/browser/webview.js';
import './gettingStartedColors.js';
import { GettingStartedDetailsRenderer } from './gettingStartedDetailsRenderer.js';
import { gettingStartedCheckedCodicon, gettingStartedUncheckedCodicon } from './gettingStartedIcons.js';
import { GettingStartedEditorOptions, GettingStartedInput } from './gettingStartedInput.js';
import { IResolvedWalkthrough, IResolvedWalkthroughStep, IWalkthroughsService, hiddenEntriesConfigurationKey, parseDescription } from './gettingStartedService.js';
import { RestoreWalkthroughsConfigurationValue, restoreWalkthroughsConfigurationKey } from './startupPage.js';
import { IPollisRelease, PollisReleases } from './pollisReleases.js';
import { IDataPackageChange, PollisDataPackages, UPDATE_DATA_PACKAGES_COMMAND_ID } from '../../compose/browser/pollisDataPackages.js';
import { IRssFeedsService, IRssItem } from '../../monitor/browser/rssFeedsService.js';
import { ADD_FEED_COMMAND_ID, RSS_FEEDS_COMMAND_ID } from '../../monitor/browser/rssFeedsPage.js';
import { describeJournal, IJournalScoresService } from '../../monitor/browser/journalScores.js';
import { JOURNAL_METRICS_COMMAND_ID } from '../../databases/common/databaseDrivers.js';
import { MarkdownString } from '../../../../base/common/htmlContent.js';
import { describeCondition, describeFiredAlert, describeSubject, formatValue, IAlert, IAlertsService, IFiredAlert, isStatistical } from '../../monitor/browser/alertsService.js';
import { ADD_ALERT_COMMAND_ID, openQuotePage, severityIcon, SHOW_ALERTS_COMMAND_ID } from '../../monitor/browser/alertsPage.js';
import { seriesPage } from '../../monitor/browser/economicSeries.js';
import { OPEN_LINK_COMMAND_ID } from '../../monitor/browser/openLink.js';
import { startEntries } from '../common/gettingStartedContent.js';
import { discoverPollisEntries } from '../common/discoverPollisContent.js';
import { GroupsOrder, IEditorGroup, IEditorGroupsService, preferredSideBySideGroupDirection } from '../../../services/editor/common/editorGroupsService.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { IWorkbenchThemeService } from '../../../services/themes/common/workbenchThemeService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { GettingStartedIndexList } from './gettingStartedList.js';
import { canShowAgentsBanner, createAgentsBanner } from '../../chat/browser/agentSessions/agentSessionsBanner.js';
import { AccessibilityVerbositySettingId } from '../../accessibility/browser/accessibilityConfiguration.js';
import { AccessibleViewAction } from '../../accessibility/browser/accessibleViewActions.js';
import { KeybindingLabel } from '../../../../base/browser/ui/keybindingLabel/keybindingLabel.js';
import { ScrollbarVisibility } from '../../../../base/common/scrollable.js';

const SLIDE_TRANSITION_TIME_MS = 250;

export const allWalkthroughsHiddenContext = new RawContextKey<boolean>('allWalkthroughsHidden', false);
export const inWelcomeContext = new RawContextKey<boolean>('inWelcome', false);

export interface IWelcomePageStartEntry {
	id: string;
	title: string;
	description: string;
	command: string;
	order: number;
	icon: { type: 'icon'; icon: ThemeIcon };
	when: ContextKeyExpression;
}

type GettingStartedActionClassification = {
	command: { classification: 'PublicNonPersonalData'; purpose: 'FeatureInsight'; comment: 'The command being executed on the getting started page.' };
	walkthroughId: { classification: 'PublicNonPersonalData'; purpose: 'FeatureInsight'; comment: 'The walkthrough which the command is in' };
	argument: { classification: 'PublicNonPersonalData'; purpose: 'FeatureInsight'; comment: 'The arguments being passed to the command' };
	owner: 'lramos15';
	comment: 'Help understand what actions are most commonly taken on the getting started page';
};

type GettingStartedActionEvent = {
	command: string;
	walkthroughId: string | undefined;
	argument: string | undefined;
};

const REDUCED_MOTION_KEY = 'workbench.welcomePage.preferReducedMotion';

/**
 * Pollis: set by the bundled Julia extension (`language-julia`) once it has looked for Julia at startup.
 * Only an explicit `false` shows the alert, so nothing is shown before the check has run.
 */
const JULIA_INSTALLED_KEY = 'julia.juliaInstalled';
// Set by the Julia extension when the REPL is connected: the version of Julia it runs.
const JULIA_REPL_VERSION_KEY = 'julia.replVersion';
// Set by the Julia extension while it compiles stale packages in the background, at the start of a session.
const JULIA_PRECOMPILING_KEY = 'julia.precompiling';
// Set by the Julia extension: whether juliaup manages the Julia it found, so that `juliaup update` updates it.
const JULIA_JULIAUP_MANAGED_KEY = 'julia.juliaupManaged';
const DISMISSED_ANNOUNCEMENTS_KEY = 'pollis.welcome.dismissedReleases';
// Pollis: the tab of the Alerts and RSS section chosen last
const MONITOR_TAB_KEY = 'pollis.welcome.monitorTab';

export class GettingStartedPage extends EditorPane {

	public static readonly ID = 'gettingStartedPage';

	private inProgressScroll = Promise.resolve();

	private readonly dispatchListeners: DisposableStore = new DisposableStore();
	private readonly stepDisposables: DisposableStore = new DisposableStore();
	private readonly detailsPageDisposables: DisposableStore = new DisposableStore();
	private readonly mediaDisposables: DisposableStore = new DisposableStore();

	// Ensure that the these are initialized before use.
	// Currently initialized before use in buildCategoriesSlide and scrollToCategory
	private gettingStartedCategories!: IResolvedWalkthrough[];

	private currentWalkthrough: IResolvedWalkthrough | undefined;
	private prevWalkthrough: IResolvedWalkthrough | undefined;

	private categoriesPageScrollbar: DomScrollableElement | undefined;
	private detailsPageScrollbar: DomScrollableElement | undefined;

	private detailsScrollbar: DomScrollableElement | undefined;

	private buildSlideThrottle = this._register(new Throttler());

	private container: HTMLElement;

	private contextService: IContextKeyService;

	private gettingStartedList?: GettingStartedIndexList<IResolvedWalkthrough>;

	private stepsSlide!: HTMLElement;
	private categoriesSlide!: HTMLElement;
	private stepsContent!: HTMLElement;
	private stepMediaComponent!: HTMLElement;
	private webview!: IWebviewElement;

	private layoutMarkdown: (() => void) | undefined;

	private detailsRenderer: GettingStartedDetailsRenderer;

	private readonly categoriesSlideDisposables: DisposableStore;
	private renderAnnouncements = () => { };
	/** Pollis: the data packages Pollis installed, announced when newer on GitHub. */
	private readonly dataPackages: PollisDataPackages;
	// Pollis: the Discover Pollis card, whose height the box of the Alerts and RSS tabs takes
	private discoverCard: HTMLElement | undefined;
	private showFeaturedWalkthrough = true;

	get editorInput(): GettingStartedInput | undefined {
		return this._input as GettingStartedInput | undefined;
	}

	constructor(
		group: IEditorGroup,
		@ICommandService private readonly commandService: ICommandService,
		@IProductService private readonly productService: IProductService,
		@IKeybindingService private readonly keybindingService: IKeybindingService,
		@IWalkthroughsService private readonly gettingStartedService: IWalkthroughsService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ITelemetryService telemetryService: ITelemetryService,
		@ILanguageService private readonly languageService: ILanguageService,
		@IFileService private readonly fileService: IFileService,
		@IOpenerService private readonly openerService: IOpenerService,
		@IWorkbenchThemeService protected override readonly themeService: IWorkbenchThemeService,
		@IStorageService private storageService: IStorageService,
		@IExtensionService private readonly extensionService: IExtensionService,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@INotificationService private readonly notificationService: INotificationService,
		@IEditorGroupsService private readonly groupsService: IEditorGroupsService,
		@IContextKeyService contextService: IContextKeyService,
		@IQuickInputService private quickInputService: IQuickInputService,
		@IHostService private readonly hostService: IHostService,
		@IWebviewService private readonly webviewService: IWebviewService,
		@IWorkspaceContextService private readonly workspaceContextService: IWorkspaceContextService,
		@IAccessibilityService private readonly accessibilityService: IAccessibilityService,
		@IMarkdownRendererService private readonly markdownRendererService: IMarkdownRendererService,
		@IHoverService private readonly hoverService: IHoverService,
		@IPathService private readonly pathService: IPathService,
		@IRssFeedsService private readonly rssFeedsService: IRssFeedsService,
		@IJournalScoresService private readonly journalScoresService: IJournalScoresService,
		@IAlertsService private readonly alertsService: IAlertsService,
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
	) {

		super(GettingStartedPage.ID, group, telemetryService, themeService, storageService);
		this.dataPackages = instantiationService.createInstance(PollisDataPackages);

		this.container = $('.gettingStartedContainer',
			{
				role: 'document',
				tabindex: 0,
				'aria-label': localize('welcomeAriaLabel', "Overview of how to get up to speed with your editor.")
			});
		this.stepMediaComponent = $('.getting-started-media');
		this.stepMediaComponent.id = generateUuid();

		this.categoriesSlideDisposables = this._register(new DisposableStore());

		this.detailsRenderer = new GettingStartedDetailsRenderer(this.fileService, this.notificationService, this.extensionService, this.languageService);

		this.contextService = this._register(contextService.createScoped(this.container));
		inWelcomeContext.bindTo(this.contextService).set(true);

		this.gettingStartedCategories = this.gettingStartedService.getWalkthroughs();

		this._register(this.dispatchListeners);

		const rerender = () => {
			this.gettingStartedCategories = this.gettingStartedService.getWalkthroughs();
			if (this.currentWalkthrough) {
				const existingSteps = this.currentWalkthrough.steps.map(step => step.id);
				const newCategory = this.gettingStartedCategories.find(category => this.currentWalkthrough?.id === category.id);
				if (newCategory) {
					const newSteps = newCategory.steps.map(step => step.id);
					if (!equals(newSteps, existingSteps)) {
						this.buildSlideThrottle.queue(() => this.buildCategoriesSlide());
					}
				}
			} else {
				this.buildSlideThrottle.queue(() => this.buildCategoriesSlide());
			}
		};

		this._register(this.gettingStartedService.onDidAddWalkthrough(rerender));
		this._register(this.gettingStartedService.onDidRemoveWalkthrough(rerender));

		this._register(this.gettingStartedService.onDidChangeWalkthrough(category => {
			const ourCategory = this.gettingStartedCategories.find(c => c.id === category.id);
			if (!ourCategory) { return; }

			ourCategory.title = category.title;
			ourCategory.description = category.description;

			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelectorAll<HTMLDivElement>(`[x-category-title-for="${category.id}"]`).forEach(step => (step as HTMLDivElement).innerText = ourCategory.title);
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelectorAll<HTMLDivElement>(`[x-category-description-for="${category.id}"]`).forEach(step => (step as HTMLDivElement).innerText = ourCategory.description);
		}));

		this._register(this.gettingStartedService.onDidProgressStep(step => {
			const category = this.gettingStartedCategories.find(c => c.id === step.category);
			if (!category) { throw Error('Could not find category with ID: ' + step.category); }
			const ourStep = category.steps.find(_step => _step.id === step.id);
			if (!ourStep) {
				throw Error('Could not find step with ID: ' + step.id);
			}

			const stats = this.getWalkthroughCompletionStats(category);
			if (!ourStep.done && stats.stepsComplete === stats.stepsTotal - 1) {
				this.hideCategory(category.id);
			}

			this._register(this.configurationService.onDidChangeConfiguration(e => {
				if (e.affectsConfiguration(REDUCED_MOTION_KEY)) {
					this.container.classList.toggle('animatable', this.shouldAnimate());
				}
			}));
			ourStep.done = step.done;

			if (category.id === this.currentWalkthrough?.id) {
				// eslint-disable-next-line no-restricted-syntax
				const badgeelements = assertReturnsDefined(this.window.document.querySelectorAll(`[data-done-step-id="${step.id}"]`));
				badgeelements.forEach(badgeelement => {
					if (step.done) {
						badgeelement.setAttribute('aria-checked', 'true');
						badgeelement.parentElement?.setAttribute('aria-checked', 'true');
						badgeelement.classList.remove(...ThemeIcon.asClassNameArray(gettingStartedUncheckedCodicon));
						badgeelement.classList.add('complete', ...ThemeIcon.asClassNameArray(gettingStartedCheckedCodicon));
						badgeelement.setAttribute('aria-label', localize('stepDone', "{0}: Completed", step.title));
					}
					else {
						badgeelement.setAttribute('aria-checked', 'false');
						badgeelement.parentElement?.setAttribute('aria-checked', 'false');
						badgeelement.classList.remove('complete', ...ThemeIcon.asClassNameArray(gettingStartedCheckedCodicon));
						badgeelement.classList.add(...ThemeIcon.asClassNameArray(gettingStartedUncheckedCodicon));
						badgeelement.setAttribute('aria-label', localize('stepNotDone', "{0}: Not completed", step.title));
					}
				});
				if (step.done) {
					status(localize('stepAutoCompleted', "Step {0} completed", step.title));
				}
			}
			this.updateCategoryProgress();
		}));

		this._register(this.storageService.onWillSaveState((e) => {
			if (e.reason !== WillSaveStateReason.SHUTDOWN) {
				return;
			}

			if (this.workspaceContextService.getWorkspace().folders.length !== 0) {
				return;
			}

			if (!this.editorInput || !this.currentWalkthrough || !this.editorInput.selectedCategory || !this.editorInput.selectedStep) {
				return;
			}

			const editorPane = this.groupsService.activeGroup.activeEditorPane;
			if (!(editorPane instanceof GettingStartedPage)) {
				return;
			}

			// Save the state of the walkthrough so we can restore it on reload
			const restoreData: RestoreWalkthroughsConfigurationValue = { folder: UNKNOWN_EMPTY_WINDOW_WORKSPACE.id, category: this.editorInput.selectedCategory, step: this.editorInput.selectedStep };
			this.storageService.store(
				restoreWalkthroughsConfigurationKey,
				JSON.stringify(restoreData),
				StorageScope.PROFILE, StorageTarget.MACHINE);
		}));
	}

	// remove when 'workbench.welcomePage.preferReducedMotion' deprecated
	private shouldAnimate() {
		if (this.configurationService.getValue(REDUCED_MOTION_KEY)) {
			return false;
		}
		if (this.accessibilityService.isMotionReduced()) {
			return false;
		}
		return true;
	}

	private getWalkthroughCompletionStats(walkthrough: IResolvedWalkthrough): { stepsComplete: number; stepsTotal: number } {
		const activeSteps = walkthrough.steps.filter(s => this.contextService.contextMatchesRules(s.when));
		return {
			stepsComplete: activeSteps.filter(s => s.done).length,
			stepsTotal: activeSteps.length,
		};
	}

	override async setInput(newInput: GettingStartedInput, options: GettingStartedEditorOptions | undefined, context: IEditorOpenContext, token: CancellationToken) {
		await super.setInput(newInput, options, context, token);
		const selectedCategory = options?.selectedCategory ?? newInput.selectedCategory;
		const selectedStep = options?.selectedStep ?? newInput.selectedStep;
		await this.applyInput({ ...options, selectedCategory, selectedStep });
	}

	override async setOptions(options: GettingStartedEditorOptions | undefined): Promise<void> {
		super.setOptions(options);
		if (!this.editorInput) {
			return;
		}

		if (
			this.editorInput.selectedCategory !== options?.selectedCategory ||
			this.editorInput.selectedStep !== options?.selectedStep
		) {
			await this.applyInput(options);
		}
	}

	private async applyInput(options: GettingStartedEditorOptions | undefined): Promise<void> {
		if (!this.editorInput) {
			return;
		}
		this.editorInput.showTelemetryNotice = options?.showTelemetryNotice ?? true;
		this.editorInput.selectedCategory = options?.selectedCategory;
		this.editorInput.selectedStep = options?.selectedStep;
		this.editorInput.returnToCommand = options?.returnToCommand;

		this.container.classList.remove('animatable');
		await this.buildCategoriesSlide(options?.preserveFocus);
		if (this.shouldAnimate()) {
			setTimeout(() => this.container.classList.add('animatable'), 0);
		}
	}

	async makeCategoryVisibleWhenAvailable(categoryID: string, stepId?: string) {
		this.scrollToCategory(categoryID, stepId);
	}

	private registerDispatchListeners() {
		this.dispatchListeners.clear();

		// eslint-disable-next-line no-restricted-syntax
		this.container.querySelectorAll('[x-dispatch]').forEach(element => {
			const dispatch = element.getAttribute('x-dispatch') ?? '';
			let command, argument;
			if (dispatch.startsWith('openLink:https')) {
				[command, argument] = ['openLink', dispatch.replace('openLink:', '')];
			} else {
				[command, argument] = dispatch.split(':');
			}
			if (command) {
				this.dispatchListeners.add(addDisposableListener(element, 'click', (e) => {
					e.stopPropagation();
					this.runDispatchCommand(command, argument);
				}));
				this.dispatchListeners.add(addDisposableListener(element, 'keyup', (e) => {
					const keyboardEvent = new StandardKeyboardEvent(e);
					e.stopPropagation();
					switch (keyboardEvent.keyCode) {
						case KeyCode.Enter:
						case KeyCode.Space:
							this.runDispatchCommand(command, argument);
							return;
					}
				}));
			}
		});
	}

	private async runDispatchCommand(command: string, argument: string) {
		this.commandService.executeCommand('workbench.action.keepEditor');
		this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command, argument, walkthroughId: this.currentWalkthrough?.id });
		switch (command) {
			case 'scrollPrev': {
				this.scrollPrev();
				break;
			}
			case 'skip': {
				this.runSkip();
				break;
			}
			case 'seeAllWalkthroughs': {
				await this.openWalkthroughSelector();
				break;
			}
			case 'installJulia': {
				// Pollis: the Julia extension asks how to install Julia (juliaup download, a custom command or a path).
				this.commandService.executeCommand('language-julia.retriggerInstallation');
				break;
			}
			case 'updateJulia': {
				// Pollis: the Julia extension runs `juliaup update` in a terminal, then offers to restart the Julia REPL.
				this.commandService.executeCommand('language-julia.updateJulia');
				break;
			}
			case 'updateDataPackages': {
				// Pollis: the Julia extension updates the data packages (pollisDataPackages.ts); the alert goes once their
				// commit files change.
				this.commandService.executeCommand(UPDATE_DATA_PACKAGES_COMMAND_ID);
				break;
			}
			case 'setJuliaPath': {
				this.commandService.executeCommand('workbench.action.openSettings', 'julia.executablePath');
				break;
			}
			case 'openDatabases': {
				this.commandService.executeCommand('workbench.view.pollis.databases');
				break;
			}
			case 'dismissAnnouncement': {
				this.storageService.store(DISMISSED_ANNOUNCEMENTS_KEY, JSON.stringify([...this.getDismissedAnnouncements(), argument]), StorageScope.APPLICATION, StorageTarget.USER);
				this.renderAnnouncements();
				break;
			}
			case 'openFolder': {
				if (this.contextService.contextMatchesRules(ContextKeyExpr.and(WorkbenchStateContext.isEqualTo('workspace')))) {
					this.commandService.executeCommand(OpenFolderViaWorkspaceAction.ID);
				} else {
					this.commandService.executeCommand('workbench.action.files.openFolder');
				}
				break;
			}
			case 'selectCategory': {
				this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command: 'selectCategory', argument, walkthroughId: this.currentWalkthrough?.id });
				this.scrollToCategory(argument);
				this.gettingStartedService.markWalkthroughOpened(argument);
				break;
			}
			case 'selectStartEntry': {
				const selected = startEntries.find(e => e.id === argument);
				if (selected) {
					this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command: 'selectStartEntry', argument, walkthroughId: this.currentWalkthrough?.id });
					this.runStepCommand(selected.content.command);
				} else {
					throw Error('could not find start entry with id: ' + argument);
				}
				break;
			}
			case 'hideCategory': {
				this.hideCategory(argument);
				break;
			}
			// Use selectTask over selectStep to keep telemetry consistant:https://github.com/microsoft/vscode/issues/122256
			case 'selectTask': {
				this.selectStep(argument);
				break;
			}
			case 'toggleStepCompletion': {
				this.toggleStepCompletion(argument);
				break;
			}
			case 'allDone': {
				this.markAllStepsComplete();
				break;
			}
			case 'nextSection': {
				const next = this.currentWalkthrough?.next;
				if (next) {
					this.prevWalkthrough = this.currentWalkthrough;
					this.scrollToCategory(next);
				} else {
					console.error('Error scrolling to next section of', this.currentWalkthrough);
				}
				break;
			}
			case 'openLink': {
				this.openerService.open(argument);
				break;
			}
			case 'showRssFeeds': {
				this.commandService.executeCommand(RSS_FEEDS_COMMAND_ID);
				break;
			}
			case 'showAlerts': {
				this.commandService.executeCommand(SHOW_ALERTS_COMMAND_ID);
				break;
			}
			case 'addFeed': {
				this.commandService.executeCommand(ADD_FEED_COMMAND_ID);
				break;
			}
			case 'addAlert': {
				this.commandService.executeCommand(ADD_ALERT_COMMAND_ID);
				break;
			}
			case 'openAlert': {
				this.commandService.executeCommand(SHOW_ALERTS_COMMAND_ID, argument);
				break;
			}
			case 'openFiredAlert':
			case 'dismissFiredAlert': {
				const fired = this.alertsService.getFired().find(fired => fired.id === argument);
				if (fired) {
					this.alertsService.markRead([fired.id]);
					if (command === 'openFiredAlert') {
						// A filing opens at the SEC; a series, at its source, or among the alerts when it has no page; a quote, on Pollis's quote page
						const page = fired.source && seriesPage(fired.source, fired.symbol);
						if (fired.filing) {
							this.commandService.executeCommand(OPEN_LINK_COMMAND_ID, fired.filing.url);
						} else if (fired.source) {
							this.commandService.executeCommand(page ? OPEN_LINK_COMMAND_ID : SHOW_ALERTS_COMMAND_ID, page || fired.alertId);
						} else {
							openQuotePage(this.commandService, fired.symbol);
						}
					}
				}
				break;
			}
			case 'openFeedItem':
			case 'dismissFeedItem': {
				// The id is encoded, since it is usually an address and the dispatch splits at colons.
				const id = decodeURIComponent(argument);
				const item = this.rssFeedsService.getFeeds().flatMap(feed => feed.items).find(item => item.id === id);
				if (item) {
					this.rssFeedsService.markRead([item.id]);
					if (command === 'openFeedItem') {
						this.commandService.executeCommand(OPEN_LINK_COMMAND_ID, item.link);
					}
				}
				break;
			}
			default: {
				console.error('Dispatch to', command, argument, 'not defined');
				break;
			}
		}
	}

	private hideCategory(categoryId: string) {
		const selectedCategory = this.gettingStartedCategories.find(category => category.id === categoryId);
		if (!selectedCategory) { throw Error('Could not find category with ID ' + categoryId); }
		this.setHiddenCategories([...this.getHiddenCategories().add(categoryId)]);
		this.gettingStartedList?.rerender();
	}

	private markAllStepsComplete() {
		if (this.currentWalkthrough) {
			this.currentWalkthrough?.steps.forEach(step => {
				if (!step.done) {
					this.gettingStartedService.progressStep(step.id);
				}
			});
			this.hideCategory(this.currentWalkthrough?.id);
			this.scrollPrev();
		} else {
			throw Error('No walkthrough opened');
		}
	}

	private toggleStepCompletion(argument: string) {
		const stepToggle = assertReturnsDefined(this.currentWalkthrough?.steps.find(step => step.id === argument));
		if (stepToggle.done) {
			this.gettingStartedService.deprogressStep(argument);
		} else {
			this.gettingStartedService.progressStep(argument);
		}
	}

	private async openWalkthroughSelector() {
		const selection = await this.quickInputService.pick(this.gettingStartedCategories
			.filter(c => this.contextService.contextMatchesRules(c.when))
			.map(x => ({
				id: x.id,
				label: x.title,
				detail: x.description,
				description: x.source,
			})), { canPickMany: false, matchOnDescription: true, matchOnDetail: true, title: localize('pickWalkthroughs', "Open Walkthrough...") });
		if (selection) {
			this.runDispatchCommand('selectCategory', selection.id);
		}
	}

	private getHiddenCategories(): Set<string> {
		return new Set(JSON.parse(this.storageService.get(hiddenEntriesConfigurationKey, StorageScope.PROFILE, '[]')));
	}

	private setHiddenCategories(hidden: string[]) {
		this.storageService.store(
			hiddenEntriesConfigurationKey,
			JSON.stringify(hidden),
			StorageScope.PROFILE,
			StorageTarget.USER);
	}

	private currentMediaComponent: string | undefined = undefined;
	private currentMediaType: string | undefined = undefined;
	private async buildMediaComponent(stepId: string, forceRebuild: boolean = false) {
		if (!this.currentWalkthrough) {
			throw Error('no walkthrough selected');
		}
		const stepToExpand = assertReturnsDefined(this.currentWalkthrough.steps.find(step => step.id === stepId));

		if (!forceRebuild && this.currentMediaComponent === stepId) { return; }
		this.currentMediaComponent = stepId;

		this.stepDisposables.clear();

		this.stepDisposables.add({
			dispose: () => {
				this.currentMediaComponent = undefined;
			}
		});

		if (this.currentMediaType !== stepToExpand.media.type) {
			this.mediaDisposables.clear();

			this.currentMediaType = stepToExpand.media.type;

			this.mediaDisposables.add(toDisposable(() => {
				this.currentMediaType = undefined;
			}));

			clearNode(this.stepMediaComponent);

			if (stepToExpand.media.type === 'svg') {
				this.webview = this.mediaDisposables.add(this.webviewService.createWebviewElement({ title: undefined, options: { disableServiceWorker: true }, contentOptions: {}, extension: undefined }));
				this.webview.mountTo(this.stepMediaComponent, this.window);
			} else if (stepToExpand.media.type === 'markdown') {
				this.webview = this.mediaDisposables.add(this.webviewService.createWebviewElement({ options: {}, contentOptions: { localResourceRoots: [stepToExpand.media.root], allowScripts: true }, title: '', extension: undefined }));
				this.webview.mountTo(this.stepMediaComponent, this.window);
			} else if (stepToExpand.media.type === 'video') {
				this.webview = this.mediaDisposables.add(this.webviewService.createWebviewElement({ options: {}, contentOptions: { localResourceRoots: [stepToExpand.media.root], allowScripts: true }, title: '', extension: undefined }));
				this.webview.mountTo(this.stepMediaComponent, this.window);
			}
		}

		if (stepToExpand.media.type === 'image') {

			this.stepsContent.classList.add('image');
			this.stepsContent.classList.remove('markdown');
			this.stepsContent.classList.remove('video');

			const media = stepToExpand.media;
			const mediaElement = $<HTMLImageElement>('img');
			clearNode(this.stepMediaComponent);
			this.stepMediaComponent.appendChild(mediaElement);
			mediaElement.setAttribute('alt', media.altText);
			this.updateMediaSourceForColorMode(mediaElement, media.path);

			this.stepDisposables.add(addDisposableListener(this.stepMediaComponent, 'click', () => {
				const hrefs = stepToExpand.description.map(lt => lt.nodes.filter((node): node is ILink => typeof node !== 'string').map(node => node.href)).flat();
				if (hrefs.length === 1) {
					const href = hrefs[0];
					if (href.startsWith('http')) {
						this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command: 'runStepAction', argument: href, walkthroughId: this.currentWalkthrough?.id });
						this.openerService.open(href);
					}
				}
			}));

			this.stepDisposables.add(this.themeService.onDidColorThemeChange(() => this.updateMediaSourceForColorMode(mediaElement, media.path)));

		}
		else if (stepToExpand.media.type === 'svg') {
			this.stepsContent.classList.add('image');
			this.stepsContent.classList.remove('markdown');
			this.stepsContent.classList.remove('video');

			const media = stepToExpand.media;
			this.webview.setHtml(await this.detailsRenderer.renderSVG(media.path));

			let isDisposed = false;
			this.stepDisposables.add(toDisposable(() => { isDisposed = true; }));

			this.stepDisposables.add(this.themeService.onDidColorThemeChange(async () => {
				// Render again since color vars change
				const body = await this.detailsRenderer.renderSVG(media.path);
				if (!isDisposed) { // Make sure we weren't disposed of in the meantime
					this.webview.setHtml(body);
				}
			}));

			this.stepDisposables.add(addDisposableListener(this.stepMediaComponent, 'click', () => {
				const hrefs = stepToExpand.description.map(lt => lt.nodes.filter((node): node is ILink => typeof node !== 'string').map(node => node.href)).flat();
				if (hrefs.length === 1) {
					const href = hrefs[0];
					if (href.startsWith('http')) {
						this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command: 'runStepAction', argument: href, walkthroughId: this.currentWalkthrough?.id });
						this.openerService.open(href);
					}
				}
			}));

			this.stepDisposables.add(this.webview.onDidClickLink(link => {
				if (matchesScheme(link, Schemas.https) || matchesScheme(link, Schemas.http) || (matchesScheme(link, Schemas.command))) {
					this.openerService.open(link, { allowCommands: true });
				}
			}));

		}
		else if (stepToExpand.media.type === 'markdown') {

			this.stepsContent.classList.remove('image');
			this.stepsContent.classList.add('markdown');
			this.stepsContent.classList.remove('video');

			const media = stepToExpand.media;

			const rawHTML = await this.detailsRenderer.renderMarkdown(media.path, media.base);
			this.webview.setHtml(rawHTML);

			const serializedContextKeyExprs = rawHTML.match(/checked-on=\"([^'][^"]*)\"/g)?.map(attr => attr.slice('checked-on="'.length, -1)
				.replace(/&#39;/g, '\'')
				.replace(/&amp;/g, '&'));

			const postTrueKeysMessage = () => {
				const enabledContextKeys = serializedContextKeyExprs?.filter(expr => this.contextService.contextMatchesRules(ContextKeyExpr.deserialize(expr)));
				if (enabledContextKeys) {
					this.webview.postMessage({
						enabledContextKeys
					});
				}
			};

			if (serializedContextKeyExprs) {
				const contextKeyExprs = coalesce(serializedContextKeyExprs.map(expr => ContextKeyExpr.deserialize(expr)));
				const watchingKeys = new Set(contextKeyExprs.flatMap(expr => expr.keys()));

				this.stepDisposables.add(this.contextService.onDidChangeContext(e => {
					if (e.affectsSome(watchingKeys)) { postTrueKeysMessage(); }
				}));
			}

			let isDisposed = false;
			this.stepDisposables.add(toDisposable(() => { isDisposed = true; }));

			this.stepDisposables.add(this.webview.onDidClickLink(link => {
				if (matchesScheme(link, Schemas.https) || matchesScheme(link, Schemas.http) || (matchesScheme(link, Schemas.command))) {
					const toSide = link.startsWith('command:toSide:');
					if (toSide) {
						link = link.replace('command:toSide:', 'command:');
						this.focusSideEditorGroup();
					}
					this.openerService.open(link, { allowCommands: true, openToSide: toSide });
				}
			}));

			if (rawHTML.indexOf('<code>') >= 0) {
				// Render again when Theme changes since syntax highlighting of code blocks may have changed
				this.stepDisposables.add(this.themeService.onDidColorThemeChange(async () => {
					const body = await this.detailsRenderer.renderMarkdown(media.path, media.base);
					if (!isDisposed) { // Make sure we weren't disposed of in the meantime
						this.webview.setHtml(body);
						postTrueKeysMessage();
					}
				}));
			}

			const layoutDelayer = new Delayer(50);

			this.layoutMarkdown = () => {
				layoutDelayer.trigger(() => {
					this.webview.postMessage({ layoutMeNow: true });
				});
			};

			this.stepDisposables.add(layoutDelayer);
			this.stepDisposables.add({ dispose: () => this.layoutMarkdown = undefined });

			postTrueKeysMessage();

			this.stepDisposables.add(this.webview.onMessage(async e => {
				const message: string = e.message as string;
				if (message.startsWith('command:')) {
					this.openerService.open(message, { allowCommands: true });
				} else if (message.startsWith('setTheme:')) {
					const themeId = message.slice('setTheme:'.length);
					const theme = (await this.themeService.getColorThemes()).find(theme => theme.settingsId === themeId);
					if (theme) {
						this.themeService.setColorTheme(theme.id, ConfigurationTarget.USER);
					}
				} else {
					console.error('Unexpected message', message);
				}
			}));
		}
		else if (stepToExpand.media.type === 'video') {
			this.stepsContent.classList.add('video');
			this.stepsContent.classList.remove('markdown');
			this.stepsContent.classList.remove('image');

			const media = stepToExpand.media;

			const themeType = this.themeService.getColorTheme().type;
			const videoPath = media.path[themeType];
			const videoPoster = media.poster ? media.poster[themeType] : undefined;
			const altText = media.altText ? media.altText : localize('videoAltText', "Video for {0}", stepToExpand.title);
			const rawHTML = await this.detailsRenderer.renderVideo(videoPath, videoPoster, altText);
			this.webview.setHtml(rawHTML);

			let isDisposed = false;
			this.stepDisposables.add(toDisposable(() => { isDisposed = true; }));

			this.stepDisposables.add(this.themeService.onDidColorThemeChange(async () => {
				// Render again since color vars change
				const themeType = this.themeService.getColorTheme().type;
				const videoPath = media.path[themeType];
				const videoPoster = media.poster ? media.poster[themeType] : undefined;
				const body = await this.detailsRenderer.renderVideo(videoPath, videoPoster, altText);

				if (!isDisposed) { // Make sure we weren't disposed of in the meantime
					this.webview.setHtml(body);
				}
			}));
		}
	}

	async selectStepLoose(id: string) {
		if (!this.editorInput) {
			return;
		}
		// Allow passing in id with a category appended or with just the id of the step
		if (id.startsWith(`${this.editorInput.selectedCategory}#`)) {
			this.selectStep(id);
		} else {
			const toSelect = this.editorInput.selectedCategory + '#' + id;
			this.selectStep(toSelect);
		}
	}

	private provideScreenReaderUpdate(): string {
		if (this.configurationService.getValue(AccessibilityVerbositySettingId.Walkthrough)) {
			const kbLabel = this.keybindingService.lookupKeybinding(AccessibleViewAction.id)?.getAriaLabel();
			return kbLabel ? localize('acessibleViewHint', "Inspect this in the accessible view ({0}).\n", kbLabel) : localize('acessibleViewHintNoKbOpen', "Inspect this in the accessible view via the command Open Accessible View which is currently not triggerable via keybinding.\n");
		}
		return '';
	}

	private async selectStep(id: string | undefined, delayFocus = true, preserveFocus?: boolean) {
		if (!this.editorInput) {
			return;
		}
		if (id) {
			// eslint-disable-next-line no-restricted-syntax
			let stepElement = this.container.querySelector<HTMLDivElement>(`[data-step-id="${id}"]`);
			if (!stepElement) {
				// Selected an element that is not in-context, just fallback to whatever.
				// eslint-disable-next-line no-restricted-syntax
				stepElement = this.container.querySelector<HTMLDivElement>(`[data-step-id]`);
				if (!stepElement) {
					// No steps around... just ignore.
					return;
				}
				id = assertReturnsDefined(stepElement.getAttribute('data-step-id'));
			}
			// eslint-disable-next-line no-restricted-syntax
			stepElement.parentElement?.querySelectorAll<HTMLElement>('.expanded').forEach(node => {
				if (node.getAttribute('data-step-id') !== id) {
					node.classList.remove('expanded');
					node.setAttribute('aria-expanded', 'false');
					// eslint-disable-next-line no-restricted-syntax
					const codiconElement = node.querySelector('.codicon');
					if (codiconElement) {
						codiconElement.removeAttribute('tabindex');
					}
				}
			});
			if (!preserveFocus) {
				setTimeout(() => (stepElement as HTMLElement).focus(), delayFocus && this.shouldAnimate() ? SLIDE_TRANSITION_TIME_MS : 0);
			}

			this.editorInput.selectedStep = id;

			stepElement.classList.add('expanded');
			stepElement.setAttribute('aria-expanded', 'true');
			this.buildMediaComponent(id, true);
			// eslint-disable-next-line no-restricted-syntax
			const codiconElement = stepElement.querySelector('.codicon');
			if (codiconElement) {
				codiconElement.setAttribute('tabindex', '0');
			}
			this.gettingStartedService.progressByEvent('stepSelected:' + id);
			const step = this.currentWalkthrough?.steps?.find(step => step.id === id);
			if (step) {
				stepElement.setAttribute('aria-label', `${this.provideScreenReaderUpdate()} ${step.title}`);
			}
		} else {
			this.editorInput.selectedStep = undefined;
		}

		this.detailsPageScrollbar?.scanDomNode();
		this.detailsScrollbar?.scanDomNode();
	}

	private updateMediaSourceForColorMode(element: HTMLImageElement, sources: { hcDark: URI; hcLight: URI; dark: URI; light: URI }) {
		const themeType = this.themeService.getColorTheme().type;
		const src = sources[themeType].toString(true).replace(/ /g, '%20');
		element.srcset = src.toLowerCase().endsWith('.svg') ? src : (src + ' 1.5x');
	}

	protected createEditor(parent: HTMLElement) {
		if (this.detailsPageScrollbar) { this.detailsPageScrollbar.dispose(); }
		if (this.categoriesPageScrollbar) { this.categoriesPageScrollbar.dispose(); }

		this.categoriesSlide = $('.gettingStartedSlideCategories.gettingStartedSlide');

		const prevButton = $('button.prev-button.button-link', { 'x-dispatch': 'scrollPrev' }, $('span.scroll-button.codicon.codicon-chevron-left'), $('span.moreText', {}, localize('goBack', "Go Back")));
		this.stepsSlide = $('.gettingStartedSlideDetails.gettingStartedSlide', {}, prevButton);

		this.stepsContent = $('.gettingStartedDetailsContent', {});

		this.detailsPageScrollbar = this._register(new DomScrollableElement(this.stepsContent, { className: 'full-height-scrollable', vertical: ScrollbarVisibility.Hidden }));
		this.categoriesPageScrollbar = this._register(new DomScrollableElement(this.categoriesSlide, { className: 'full-height-scrollable categoriesScrollbar', vertical: ScrollbarVisibility.Hidden }));

		this.stepsSlide.appendChild(this.detailsPageScrollbar.getDomNode());

		const gettingStartedPage = $('.gettingStarted', {}, this.categoriesPageScrollbar.getDomNode(), this.stepsSlide);
		this.container.appendChild(gettingStartedPage);

		this.categoriesPageScrollbar.scanDomNode();
		this.detailsPageScrollbar.scanDomNode();

		parent.appendChild(this.container);
	}

	private async buildCategoriesSlide(preserveFocus?: boolean) {

		this.categoriesSlideDisposables.clear();

		const pollisLogoUri = FileAccess.asBrowserUri('vs/workbench/contrib/welcomeGettingStarted/common/media/Pollis.png').toString(true);
		const pollisLogo = $('img.pollis-logo', { src: pollisLogoUri, alt: this.productService.nameLong });

		const header = $('.header', {},
			pollisLogo,
			$('.header-text', {},
				$('h1.product-name.caption', {}, this.productService.nameLong),
				$('p.subtitle.description', {}, localize({ key: 'gettingStarted.editingEvolved', comment: ['Shown as subtitle on the Welcome page.'] }, "Bright Insights through Exploration, Modelling, Simulation and Optimisation"))
			)
		);

		const leftColumn = $('.categories-column.categories-column-left', {},);
		const rightColumn = $('.categories-column.categories-column-right', {},);

		const announcementsSections = this.buildAnnouncementsSections();
		const gettingStartedList = this.buildGettingStartedWalkthroughsList();

		const footerChildren: HTMLElement[] = [];
		if (canShowAgentsBanner(this.productService)) {
			const agentsBanner = createAgentsBanner(
				{
					cssClass: 'getting-started-category.agents-banner',
					source: 'welcomePage',
				},
				this.commandService,
				this.telemetryService,
			);
			this.categoriesSlideDisposables.add(agentsBanner.disposables);
			footerChildren.push(agentsBanner.element);
		}
		const footer = $('.footer', {}, ...footerChildren);

		// Pollis: Status, Announcements, and RSS fill the left column, and Discover Pollis heads the right one.
		// There is no Start section: New and Open are on the title bar (see pollisTitleBarStart.ts).
		const discoverSection = this.buildDiscoverSection();
		reset(leftColumn, ...announcementsSections);

		// Pollis: the Walkthroughs section is never shown, not even for walkthroughs that extensions contribute;
		// they can still be opened with Welcome: Open Walkthrough... Upstream's "Overview" section is not shown either.
		const layoutLists = () => {
			this.container.classList.add('noWalkthroughs');
			reset(rightColumn, discoverSection);
			setTimeout(() => this.categoriesPageScrollbar?.scanDomNode(), 50);
		};

		gettingStartedList.onDidChange(layoutLists);
		layoutLists();

		reset(this.categoriesSlide, $('.gettingStartedCategoriesContainer', {}, header, leftColumn, rightColumn, footer,));
		this.categoriesPageScrollbar?.scanDomNode();

		this.updateCategoryProgress();
		this.registerDispatchListeners();

		const editorInput = this.editorInput;
		if (editorInput?.selectedCategory) {
			this.currentWalkthrough = this.gettingStartedCategories.find(category => category.id === editorInput.selectedCategory);

			if (!this.currentWalkthrough) {
				this.gettingStartedCategories = this.gettingStartedService.getWalkthroughs();
				this.currentWalkthrough = this.gettingStartedCategories.find(category => category.id === editorInput.selectedCategory);
				if (this.currentWalkthrough) {
					this.buildCategorySlide(editorInput.selectedCategory, editorInput.selectedStep, preserveFocus);
					this.setSlide('details');
					return;
				}
			}
			else {
				this.buildCategorySlide(editorInput.selectedCategory, editorInput.selectedStep, preserveFocus);
				this.setSlide('details');
				return;
			}
		}

		if (this.editorInput?.showTelemetryNotice && this.productService.openToWelcomeMainPage) {
			const telemetryNotice = $('p.telemetry-notice');
			this.buildTelemetryFooter(telemetryNotice);
			footer.appendChild(telemetryNotice);
		}
		// Pollis: upstream opens a new user's first launch straight into the first walkthrough; Pollis always shows the welcome page.

		this.setSlide('categories');
	}

	/**
	 * Pollis: three sections, updated when the context they depend on changes: Status (Julia and the built-in
	 * database), Announcements (releases of Julia and of the packages Pollis relies on), each shown only while it has
	 * something in it, and Alerts and RSS (the alerts fired or watched, and the newest unread feed items), always shown.
	 */
	private buildAnnouncementsSections(): HTMLElement[] {
		const statusLine = $('.pollis-alerts', {});
		const statusSection = $('.announcements-section', {},
			$('h2.section-header', {}, localize('pollis.status', "Status")),
			statusLine,
		);
		const announcements = $('.pollis-alerts', {});
		const announcementsSection = $('.announcements-section', {},
			$('h2.section-header', {}, localize('pollis.announcements', "Announcements")),
			announcements,
		);
		// Alerts and RSS share a section: a tab each, and one box, as tall as the Discover Pollis card beside it, with a
		// list that scrolls and a caption under it saying how many items there are
		const feedItems = $('.pollis-alerts.pollis-scrolling', {});
		const feedsScrollbar = this.categoriesSlideDisposables.add(new DomScrollableElement(feedItems, { vertical: ScrollbarVisibility.Auto, horizontal: ScrollbarVisibility.Hidden, verticalScrollbarSize: 6, useShadows: false, className: 'pollis-scroll-frame' }));
		// The caption: what the list shows and arrows that scroll it an item at a time
		const captionText = $('span.pollis-monitor-caption-text', { 'aria-live': 'polite' });
		const scrollUp = $<HTMLButtonElement>('button.pollis-discover-arrow', { 'aria-label': localize('pollis.scrollUp', "Scroll Up") }, $('span.codicon.codicon-chevron-up'));
		const scrollDown = $<HTMLButtonElement>('button.pollis-discover-arrow', { 'aria-label': localize('pollis.scrollDown', "Scroll Down") }, $('span.codicon.codicon-chevron-down'));
		const scrollArrows = $('.pollis-discover-nav', {}, scrollUp, scrollDown);
		const alertsTab = $('button.pollis-tab', {});
		const rssTab = $('button.pollis-tab', {});
		// A switch between the two tabs, its knob on the side of the one shown
		const tabSwitch = $('button.pollis-tab-switch', {});
		// A gear, Manage Feeds / Manage Alerts, which opens the RSS Feeds or Alerts page, and a plus, Add Feed / Add Alert
		const manageButton = $('button.pollis-discover-arrow.pollis-monitor-action', {}, $('span.codicon.codicon-gear'));
		const manageHover = this.categoriesSlideDisposables.add(this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), manageButton, ''));
		const addButton = $('button.pollis-discover-arrow.pollis-monitor-action', {}, $('span.codicon.codicon-add'));
		const addHover = this.categoriesSlideDisposables.add(this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), addButton, ''));
		// Expand: the box fills the editor, from its tabs to the status bar, as a maximised terminal fills it: the other
		// sections and the header are hidden, and so is the panel, until Restore or Escape
		const expandIcon = $('span.codicon.codicon-screen-full');
		const expandButton = $<HTMLButtonElement>('button.pollis-discover-arrow', {}, expandIcon);
		const expandHover = this.categoriesSlideDisposables.add(this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), expandButton, ''));
		// One line, like the Discover Pollis footer: the gear and the plus on the left; what is shown, the arrows and Expand on the right
		const monitorCaption = $('.pollis-monitor-caption', {}, $('.pollis-section-links', {}, manageButton, addButton), $('.pollis-monitor-status', {}, captionText, scrollArrows, expandButton));
		const monitorCard = $('.pollis-monitor-card', {}, feedsScrollbar.getDomNode(), monitorCaption);
		const feedsSection = $('.announcements-section.pollis-monitor-section', {},
			$('.pollis-section-heading', {},
				$('h2.section-header.pollis-tabs', {}, alertsTab, tabSwitch, rssTab),
			),
			monitorCard,
		);
		// The tops of the items in the list, from the top of the list
		const itemTops = () => {
			const top = feedItems.getBoundingClientRect().top - feedsScrollbar.getScrollPosition().scrollTop;
			return [...feedItems.children].map(child => child.getBoundingClientRect().top - top);
		};
		const maxScrollTop = () => Math.max(0, feedsScrollbar.getScrollDimensions().scrollHeight - feedsScrollbar.getScrollDimensions().height);
		const updateArrows = () => {
			const scrollTop = feedsScrollbar.getScrollPosition().scrollTop;
			scrollArrows.style.display = maxScrollTop() > 0 ? '' : 'none';
			scrollUp.disabled = scrollTop <= 0;
			scrollDown.disabled = scrollTop >= maxScrollTop() - 1;
		};
		this.categoriesSlideDisposables.add(feedsScrollbar.onScroll(() => updateArrows()));
		this.categoriesSlideDisposables.add(addDisposableListener(scrollDown, 'click', () => {
			const scrollTop = feedsScrollbar.getScrollPosition().scrollTop;
			const next = itemTops().find(top => top > scrollTop + 1);
			feedsScrollbar.setScrollPosition({ scrollTop: Math.min(next ?? maxScrollTop(), maxScrollTop()) });
		}));
		this.categoriesSlideDisposables.add(addDisposableListener(scrollUp, 'click', () => {
			const scrollTop = feedsScrollbar.getScrollPosition().scrollTop;
			const previous = itemTops().filter(top => top < scrollTop - 1).pop();
			feedsScrollbar.setScrollPosition({ scrollTop: previous ?? 0 });
		}));
		let monitorTab: 'alerts' | 'rss' = this.storageService.get(MONITOR_TAB_KEY, StorageScope.APPLICATION) === 'alerts' ? 'alerts' : 'rss';
		const chooseTab = (tab: 'alerts' | 'rss') => {
			monitorTab = tab;
			this.storageService.store(MONITOR_TAB_KEY, tab, StorageScope.APPLICATION, StorageTarget.USER);
			feedItems.scrollTop = 0;
			renderAlerts();
		};
		this.categoriesSlideDisposables.add(addDisposableListener(alertsTab, 'click', () => chooseTab('alerts')));
		this.categoriesSlideDisposables.add(addDisposableListener(rssTab, 'click', () => chooseTab('rss')));
		this.categoriesSlideDisposables.add(addDisposableListener(tabSwitch, 'click', () => chooseTab(monitorTab === 'alerts' ? 'rss' : 'alerts')));
		// A new alert shows at once
		this.categoriesSlideDisposables.add(this.alertsService.onDidFire(() => chooseTab('alerts')));
		this.categoriesSlideDisposables.add(this.alertsService.onDidChange(() => renderAlerts()));
		const feedsLayout = this.categoriesSlideDisposables.add(new MutableDisposable());
		// Whether the built-in database file exists, which PollisDB creates once DuckDB is installed.
		let databaseReady: boolean | undefined;
		// Releases of Julia and of the packages Pollis relies on, newer than the ones installed.
		let releases: IPollisRelease[] = [];
		// The data packages Pollis installed that are newer on GitHub.
		let newerData: readonly IDataPackageChange[] = [];
		// The hover of the status line, made again with it
		const statusHover = this.categoriesSlideDisposables.add(new MutableDisposable());
		// The hovers of the journal tags of the feed items, made again with them
		const feedHovers = this.categoriesSlideDisposables.add(new MutableDisposable<DisposableStore>());
		// Once laid out, the box ends where the Discover Pollis card ends, or is as tall as it when the columns are
		// stacked, and the list fills the box above its caption
		const discoverObserver = new ResizeObserver(() => layoutFeeds());
		this.categoriesSlideDisposables.add(toDisposable(() => discoverObserver.disconnect()));
		let observedCard: HTMLElement | undefined;
		const layoutFeeds = () => {
			feedsLayout.value = scheduleAtNextAnimationFrame(getWindow(feedItems), () => {
				const discoverCard = this.discoverCard;
				if (discoverCard && discoverCard !== observedCard) {
					observedCard = discoverCard;
					discoverObserver.observe(discoverCard);
				}
				const box = monitorCard.getBoundingClientRect();
				const discover = discoverCard?.getBoundingClientRect();
				const beside = !!discover && discover.left >= box.right;
				// Expanded, the box ends 16px above the bottom of the welcome page
				const height = expanded ? this.container.getBoundingClientRect().bottom - box.top - 16 : !discover ? 0 : beside ? discover.bottom - box.top : discover.height;
				// Beside the card, the box ends with it unless that leaves less than a caption and an item
				const cardHeight = Math.max(height, beside ? 100 : 200);
				monitorCard.style.height = `${cardHeight}px`;
				feedItems.style.height = `${cardHeight - monitorCaption.offsetHeight}px`;
				feedsScrollbar.scanDomNode();
				updateArrows();
				this.categoriesPageScrollbar?.scanDomNode();
			});
		};
		let expanded = false;
		// Whether Expand hid the panel, which Restore then shows again
		let panelHidden = false;
		const setExpanded = (expand: boolean) => {
			expanded = expand;
			this.container.classList.toggle('pollis-monitor-expanded', expand);
			if (expand && this.layoutService.isVisible(Parts.PANEL_PART)) {
				this.layoutService.setPartHidden(true, Parts.PANEL_PART);
				panelHidden = true;
			} else if (!expand && panelHidden) {
				panelHidden = false;
				if (!this.layoutService.isVisible(Parts.PANEL_PART)) {
					this.layoutService.setPartHidden(false, Parts.PANEL_PART);
				}
			}
			expandIcon.className = `codicon codicon-${expand ? 'screen-normal' : 'screen-full'}`;
			const label = expand ? localize('pollis.restoreList', "Restore Size") : localize('pollis.expandList', "Expand");
			expandButton.setAttribute('aria-label', label);
			expandHover.update(label);
			if (expand) {
				this.categoriesPageScrollbar?.setScrollPosition({ scrollTop: 0 });
			}
			feedItems.scrollTop = 0;
			layoutFeeds();
		};
		setExpanded(false);
		this.categoriesSlideDisposables.add(addDisposableListener(expandButton, 'click', () => setExpanded(!expanded)));
		this.categoriesSlideDisposables.add(addDisposableListener(this.container, 'keydown', e => {
			if (expanded && e.key === 'Escape') {
				setExpanded(false);
			}
		}));
		// The expanded box follows the height of the editor
		const containerObserver = new ResizeObserver(() => {
			if (expanded) {
				layoutFeeds();
			}
		});
		containerObserver.observe(this.container);
		this.categoriesSlideDisposables.add(toDisposable(() => {
			containerObserver.disconnect();
			if (expanded) {
				setExpanded(false);
			}
		}));
		const renderAlerts = this.renderAnnouncements = () => {
			const juliaVersion = this.contextService.getContextKeyValue<string>(JULIA_REPL_VERSION_KEY);
			const dismissed = this.getDismissedAnnouncements();
			const status = this.getJuliaInstalled() ? this.buildStatusLine(juliaVersion, databaseReady, this.contextService.getContextKeyValue<boolean>(JULIA_PRECOMPILING_KEY) === true) : undefined;
			statusHover.value = status ? this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), status.element, status.hover) : undefined;
			reset(statusLine, ...coalesce([
				this.getJuliaInstalled() === false ? this.buildJuliaNotInstalledLine() : undefined,
				status?.element,
			]));
			statusSection.style.display = statusLine.childElementCount ? '' : 'none';
			const shownNewer = newerData.filter(item => !dismissed.includes(item.id));
			// A package with new data on GitHub is announced by its commit, not again by its version
			const shownReleases = releases.filter(release => !dismissed.includes(release.id) && !shownNewer.some(item => item.name === release.name));
			reset(announcements,
				...shownReleases.map(release => this.buildReleaseAnnouncement(release)),
				...shownNewer.map(item => this.buildNewerDataAnnouncement(item)));
			announcementsSection.style.display = announcements.childElementCount ? '' : 'none';
			const newest = this.getNewestFeedItems();
			const hovers = feedHovers.value = new DisposableStore();
			// Both tabs always show, the Alerts tab with an empty box while no alert is set
			const firedAlerts = this.alertsService.getFired().filter(fired => !this.alertsService.isRead(fired.id)).slice(0, 20);
			const tab = monitorTab;
			reset(alertsTab, localize('pollis.alerts', "Alerts"));
			reset(rssTab, localize('pollis.rss', "RSS"));
			tabSwitch.classList.toggle('right', tab === 'rss');
			tabSwitch.setAttribute('aria-label', tab === 'alerts' ? localize('pollis.switchToRss', "Show RSS") : localize('pollis.switchToAlerts', "Show Alerts"));
			alertsTab.classList.toggle('active', tab === 'alerts');
			rssTab.classList.toggle('active', tab === 'rss');
			const manageLabel = tab === 'alerts' ? localize('pollis.manageAlerts', "Manage Alerts") : localize('pollis.manageFeeds', "Manage Feeds");
			manageButton.setAttribute('x-dispatch', tab === 'alerts' ? 'showAlerts' : 'showRssFeeds');
			manageButton.setAttribute('aria-label', manageLabel);
			manageHover.update(manageLabel);
			const addLabel = tab === 'alerts' ? localize('pollis.addAlert', "Add Alert") : localize('pollis.addFeed', "Add Feed");
			addButton.setAttribute('x-dispatch', tab === 'alerts' ? 'addAlert' : 'addFeed');
			addButton.setAttribute('aria-label', addLabel);
			addHover.update(addLabel);
			// With no new alerts, the alerts Pollis is watching, each with its latest value
			const watched = this.alertsService.getAlerts().filter(alert => !alert.paused);
			const unreadAlerts = this.alertsService.getFired().filter(fired => !this.alertsService.isRead(fired.id)).length;
			const unreadItems = this.getUnreadFeedItemCount();
			if (tab === 'alerts') {
				reset(feedItems, ...(firedAlerts.length ? firedAlerts.map(fired => this.buildFiredAlert(fired)) : watched.map(alert => this.buildWatchedAlert(alert))));
				captionText.textContent = unreadAlerts === 0
					? localize('pollis.noNewAlerts', "No new alerts; watching {0}", watched.length)
					: unreadAlerts > firedAlerts.length
						? localize('pollis.unreadAlertsNewest', "Showing newest {0}/{1} unread alerts", firedAlerts.length, unreadAlerts.toLocaleString())
						: unreadAlerts === 1
							? localize('pollis.unreadAlert', "1 unread alert")
							: localize('pollis.unreadAlerts', "{0} unread alerts", unreadAlerts.toLocaleString());
			} else {
				reset(feedItems, ...newest.map(({ feed, url, item }) => this.buildFeedItem(feed, url, item, hovers)));
				// The newest of each feed, when there are more unread, go without a caption
				captionText.textContent = unreadItems === 0
					? localize('pollis.noUnreadItems', "No unread items")
					: unreadItems > newest.length
						? ''
						: unreadItems === 1
							? localize('pollis.unreadItem', "1 unread item")
							: localize('pollis.unreadItems', "{0} unread items", unreadItems.toLocaleString());
			}
			layoutFeeds();
			this.registerDispatchListeners();
		};
		renderAlerts();
		// The installed packages depend on the version of Julia, known once its REPL has started.
		const pollisReleases = this.instantiationService.createInstance(PollisReleases);
		const checkReleases = async () => {
			const juliaVersion = this.contextService.getContextKeyValue<string>(JULIA_REPL_VERSION_KEY);
			const found = await pollisReleases.getReleases(juliaVersion);
			if (juliaVersion === this.contextService.getContextKeyValue<string>(JULIA_REPL_VERSION_KEY)) {
				releases = found;
				renderAlerts();
			}
		};
		checkReleases();
		// The data packages Pollis installed that are newer on GitHub. Pollis writes the commit installed of each beside
		// its environment, which is watched, so an announcement goes once its package is updated.
		const dataPackagesWatcher = this.categoriesSlideDisposables.add(new MutableDisposable<DisposableStore>());
		let watchedEnvironment: string | undefined;
		const checkDataPackages = async () => {
			const juliaVersion = this.contextService.getContextKeyValue<string>(JULIA_REPL_VERSION_KEY);
			const environment = await this.dataPackages.environment(juliaVersion);
			if (environment?.toString() !== watchedEnvironment) {
				watchedEnvironment = environment?.toString();
				const store = dataPackagesWatcher.value = new DisposableStore();
				if (environment) {
					const watcher = store.add(this.fileService.createWatcher(environment, { recursive: false, excludes: [] }));
					store.add(watcher.onDidChange(e => {
						if (e.rawUpdated.concat(e.rawAdded).some(file => file.path.endsWith('.commit'))) {
							dataPackagesCheck.schedule();
						}
					}));
				}
			}
			newerData = (await this.dataPackages.check(juliaVersion, false)).newer;
			renderAlerts();
		};
		const dataPackagesCheck = this.categoriesSlideDisposables.add(new RunOnceScheduler(() => checkDataPackages(), 1000));
		dataPackagesCheck.schedule(0);
		this.categoriesSlideDisposables.add(this.rssFeedsService.onDidChange(() => renderAlerts()));
		this.categoriesSlideDisposables.add(this.journalScoresService.onDidChange(() => renderAlerts()));
		// install_pollisdb.jl makes the five built-in databases together, PollisDatasets, PollisRSS (empty until
		// feeds are read), PollisJournals, PollisReferences and PollisBenchmarks, once it has installed DuckDB and their
		// packages: they are ready when the five files exist.
		const databasesFolder = joinPath(this.pathService.userHome({ preferLocal: true }), '.pollis', 'databases');
		const databases = [joinPath(databasesFolder, 'PollisDatasets.duckdb'), joinPath(databasesFolder, 'PollisRSS.duckdb'), joinPath(databasesFolder, 'PollisJournals.duckdb'), joinPath(databasesFolder, 'PollisReferences.duckdb'), joinPath(databasesFolder, 'PollisBenchmarks.duckdb')];
		const checkDatabase = () => Promise.all(databases.map(database => this.fileService.exists(database))).then(exist => {
			databaseReady = exist.every(Boolean);
			renderAlerts();
		}, () => { });
		checkDatabase();
		// New PollisDatasets are notifications (see pollisDatasetsNotification.ts); here the folder is watched for the
		// databases being made, or remade.
		const databasesWatcher = this.categoriesSlideDisposables.add(this.fileService.createWatcher(databasesFolder, { recursive: false, excludes: [] }));
		this.categoriesSlideDisposables.add(databasesWatcher.onDidChange(e => {
			if (databases.some(database => e.contains(database))) {
				checkDatabase();
			}
		}));
		// The status line shows the version of Julia once its REPL has started.
		this.categoriesSlideDisposables.add(this.contextService.onDidChangeContext(e => {
			if (e.affectsSome(new Set([JULIA_INSTALLED_KEY, JULIA_REPL_VERSION_KEY, JULIA_PRECOMPILING_KEY, JULIA_JULIAUP_MANAGED_KEY]))) {
				renderAlerts();
			}
			if (e.affectsSome(new Set([JULIA_REPL_VERSION_KEY]))) {
				checkReleases();
				dataPackagesCheck.schedule();
			}
		}));

		return [statusSection, announcementsSection, feedsSection];
	}

	/**
	 * Pollis: whether the Julia extension found Julia; undefined until it has looked. Compared by value because a
	 * context key expression for `false` also matches a key that is not set yet.
	 */
	private getJuliaInstalled(): boolean | undefined {
		return this.contextService.getContextKeyValue<boolean>(JULIA_INSTALLED_KEY);
	}

	private getDismissedAnnouncements(): string[] {
		// An announcement is identified by the version it announces, so a dismissed one stays dismissed.
		try {
			const dismissed = JSON.parse(this.storageService.get(DISMISSED_ANNOUNCEMENTS_KEY, StorageScope.APPLICATION, '[]'));
			return Array.isArray(dismissed) ? dismissed : [];
		} catch {
			return [];
		}
	}

	/**
	 * Pollis: the status line shown while nothing needs attention, on one line: the Julia found (with its version
	 * once its REPL has started) and whether the built-in databases are ready, or that packages are being compiled
	 * in the background after an update. Its hover says it in full. It replaces the announcements that said so.
	 */
	private buildStatusLine(juliaVersion: string | undefined, databaseReady: boolean | undefined, precompiling: boolean): { element: HTMLElement; hover: string } {
		const julia = juliaVersion ? localize('pollis.statusJuliaVersion', "Julia {0}", juliaVersion) : localize('pollis.statusJulia', "Julia");
		if (precompiling && databaseReady !== false) {
			return {
				element: $('.pollis-status.single-line', { role: 'status' },
					$('span.pollis-status-icon.codicon.codicon-sync.codicon-modifier-spin'),
					$('span.pollis-status-text', {}, localize('pollis.statusPrecompiling', "{0}: preparing packages after an update", julia)),
				),
				hover: localize('pollis.statusPrecompilingHover', "{0}: preparing packages in the background after an update. Pollis can be used meanwhile.", julia),
			};
		}
		const allSet = databaseReady === true;
		const text = allSet
			? localize('pollis.statusAllSet', "All set: {0} and the built-in databases", julia)
			: databaseReady === false
				? localize('pollis.statusDatabasePending', "{0} found; databases come with the first REPL", julia)
				: localize('pollis.statusJuliaFound', "{0} found", julia);
		const hover = allSet
			? localize('pollis.statusAllSetHover', "{0} found, and the built-in databases PollisDatasets, PollisRSS, PollisJournals, PollisReferences and PollisBenchmarks ready.", julia)
			: databaseReady === false
				? localize('pollis.statusDatabasePendingHover', "{0} found. The built-in databases, PollisDatasets, PollisRSS, PollisJournals, PollisReferences and PollisBenchmarks, are set up the first time the Julia REPL starts.", julia)
				: text;
		return {
			element: $('.pollis-status.single-line', { role: 'status', 'aria-label': hover },
				$(`span.pollis-status-icon.codicon.${allSet ? 'codicon-pass-filled' : 'codicon-info'}`),
				$('span.pollis-status-text', {}, text),
			),
			hover,
		};
	}

	/**
	 * Pollis: the newest unread item of each RSS feed shown here, the twenty newest of them; the feeds
	 * are on Explore > RSS > RSS Feeds.
	 */
	private getNewestFeedItems(): { feed: string; url: string; item: IRssItem }[] {
		const newest: { feed: string; url: string; item: IRssItem }[] = [];
		for (const feed of this.rssFeedsService.getFeeds().filter(feed => this.rssFeedsService.isFeedOnWelcomePage(feed.url))) {
			const item = this.rssFeedsService.getShownItems(feed).find(item => !this.rssFeedsService.isRead(item.id));
			if (item) {
				newest.push({ feed: feed.title, url: feed.url, item });
			}
		}
		return newest.sort((a, b) => b.item.date - a.item.date).slice(0, 20);
	}

	/**
	 * Pollis: the number of unread items of the RSS feeds shown here.
	 */
	private getUnreadFeedItemCount(): number {
		let count = 0;
		for (const feed of this.rssFeedsService.getFeeds().filter(feed => this.rssFeedsService.isFeedOnWelcomePage(feed.url))) {
			count += this.rssFeedsService.getShownItems(feed).filter(item => !this.rssFeedsService.isRead(item.id)).length;
		}
		return count;
	}

	/**
	 * Pollis: an unread item of the RSS feed `feed` at `url`; opening or dismissing it marks it read. An item of a
	 * journal is tagged with the journal's level and metrics, as on the RSS Feeds page, with every value in the tag's
	 * hover, added to `hovers`.
	 */
	private buildFeedItem(feed: string, url: string, item: IRssItem, hovers: DisposableStore): HTMLElement {
		const id = encodeURIComponent(item.id);
		const scores = this.journalScoresService.getScores(this.rssFeedsService.getJournalIssns(url, item.id));
		const journal = scores && describeJournal(scores);
		const tag = journal?.tag ? $('span.pollis-journal-tag', {}, journal.tag) : undefined;
		if (tag && journal) {
			// The hover ends with a link to the Journal Metrics page, which says what each value means
			const details = new MarkdownString(undefined, { isTrusted: { enabledCommands: [JOURNAL_METRICS_COMMAND_ID] } }).appendText(journal.details)
				.appendMarkdown(`\n\n[${localize('pollis.journalMetricsLink', "Journal Metrics...")}](command:${JOURNAL_METRICS_COMMAND_ID})`);
			hovers.add(this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), tag, { markdown: details, markdownNotSupportedFallback: journal.details }));
		}
		return $('.pollis-alert.info', { role: 'status' },
			// A video or an audio item (a podcast, a radio programme) shows a camera or a microphone, else the RSS icon
			$(`span.pollis-alert-icon.codicon.${item.mediaType === 'video' ? 'codicon-device-camera-video' : item.mediaType === 'audio' ? 'codicon-mic' : 'codicon-rss'}`),
			$('.pollis-alert-body', {},
				// The title opens the item, as a file of Recent does
				$('p.pollis-alert-title', {}, $('button.pollis-feed-title', { 'x-dispatch': `openFeedItem:${id}` }, item.title)),
				$('p.pollis-alert-description', {}, item.date ? localize('pollis.feedItemDate', "{0}, {1}", feed, fromNow(item.date, true)) : feed, ...(tag ? [tag] : [])),
			),
			$('button.pollis-alert-dismiss', { 'x-dispatch': `dismissFeedItem:${id}`, 'aria-label': localize('pollis.dismissFeedItem', "Mark Read") }, $('span.codicon.codicon-close')),
		);
	}

	/**
	 * Pollis: an alert Pollis is watching, with the value it last looked up, how far that is from the alert's value,
	 * and when it was quoted (the last close while the market is closed); its title opens it on the Alerts page.
	 */
	private buildWatchedAlert(alert: IAlert): HTMLElement {
		const state = this.alertsService.getState(alert.id);
		const describeValue = (value: number, currency: string | undefined, quoted: number) => {
			const now = formatValue(value, currency);
			const when = fromNow(quoted, true);
			if (alert.condition === 'movesBy' || isStatistical(alert.condition) || !alert.threshold || value === alert.threshold) {
				return localize('pollis.watchedAlertValue', "{0}, quoted {1}", now, when);
			}
			const distance = Math.abs(value - alert.threshold) / Math.abs(alert.threshold) * 100;
			const percent = distance.toLocaleString(undefined, { maximumFractionDigits: distance < 1 ? 2 : 1 });
			return value < alert.threshold
				? localize('pollis.watchedAlertBelow', "{0}, {1}% below {2}, quoted {3}", now, percent, formatValue(alert.threshold), when)
				: localize('pollis.watchedAlertAbove', "{0}, {1}% above {2}, quoted {3}", now, percent, formatValue(alert.threshold), when);
		};
		// Several companies or an industry are named in words; one company or a symbol, with its symbol
		const name = alert.ciks?.length || alert.sic || alert.everyone ? describeSubject(alert) : alert.name ? localize('pollis.watchedAlertName', "{0} ({1})", alert.name, alert.symbol) : alert.symbol;
		return $(`.pollis-alert.${alert.severity}`, {},
			$(`span.pollis-alert-icon${ThemeIcon.asCSSSelector(severityIcon(alert.severity))}`),
			$('.pollis-alert-body', {},
				$('p.pollis-alert-title', {}, $('button.pollis-feed-title', { 'x-dispatch': `openAlert:${alert.id}` }, localize('pollis.watchedAlert', "{0} {1}", name, describeCondition(alert)))),
				$('p.pollis-alert-description', {}, state?.installing ? localize('pollis.watchedAlertInstalling', "Installing OnlineStats.jl") : state?.error
					? state.noContact ? localize('pollis.watchedAlertNoContact', "Needs your SEC contact") : state.noKey ? localize('pollis.watchedAlertNoKey', "Needs your FRED key") : state.noJulia ? localize('pollis.watchedAlertNoJulia', "Needs Julia") : localize('pollis.watchedAlertError', "Could not be looked up")
					: alert.source && state?.value !== undefined && state.period !== undefined
						? localize('pollis.watchedAlertSeries', "{0} for {1}, looked at {2}", formatValue(state.value), state.period, fromNow(state.checked ?? Date.now(), true))
						: state?.filing
							? state.filing.name
								? localize('pollis.watchedAlertFilingFrom', "Latest filing: {0} from {1}, filed {2}", state.filing.form, state.filing.name, state.filing.filed)
								: localize('pollis.watchedAlertFiling', "Latest filing: {0}, filed {1}", state.filing.form, state.filing.filed)
							: state?.value !== undefined
								? describeValue(state.value, state.currency, state.quoted ?? state.checked ?? Date.now())
								: localize('pollis.watchedAlertWaiting', "Not looked up yet")),
			),
		);
	}

	/** Pollis: an alert that fired and is not read yet; its title shows the symbol at Yahoo Finance, or the filing at the SEC. */
	private buildFiredAlert(fired: IFiredAlert): HTMLElement {
		return $(`.pollis-alert.${fired.severity}`, { role: 'status' },
			$(`span.pollis-alert-icon${ThemeIcon.asCSSSelector(severityIcon(fired.severity))}`),
			$('.pollis-alert-body', {},
				$('p.pollis-alert-title', {}, $('button.pollis-feed-title', { 'x-dispatch': `openFiredAlert:${fired.id}` }, describeFiredAlert(fired))),
				$('p.pollis-alert-description', {}, fired.previousValue !== undefined
					? localize('pollis.firedAlertFrom', "{0}, from {1}, {2}", fired.symbol, formatValue(fired.previousValue), fromNow(fired.time, true))
					: localize('pollis.firedAlertWhen', "{0}, {1}", fired.symbol, fromNow(fired.time, true))),
			),
			$('button.pollis-alert-dismiss', { 'x-dispatch': `dismissFiredAlert:${fired.id}`, 'aria-label': localize('pollis.dismissFiredAlert', "Mark Read") }, $('span.codicon.codicon-close')),
		);
	}

	/**
	 * Pollis: announces a release of Julia or of a package Pollis relies on, newer than the one installed, until it is dismissed.
	 * A release of Julia can be installed from it when juliaup manages the Julia the user has.
	 */
	private buildReleaseAnnouncement(release: IPollisRelease): HTMLElement {
		const canUpdate = release.name === 'Julia' && this.contextService.getContextKeyValue<boolean>(JULIA_JULIAUP_MANAGED_KEY) === true;
		return $('.pollis-alert.info', { role: 'status' },
			$('span.pollis-alert-icon.codicon.codicon-broadcast'),
			$('.pollis-alert-body', {},
				$('p.pollis-alert-title', {}, localize('pollis.released', "{0} {1} released", release.name, release.version)),
				$('p.pollis-alert-description', {}, localize('pollis.releaseInstalled', "You have {0}.", release.installed)),
				$('.pollis-alert-actions', {},
					$('button.button-link', { 'x-dispatch': `openLink:${release.url}` }, localize('pollis.releaseNotes', "Release Notes")),
					...(canUpdate ? [$('button.button-link', { 'x-dispatch': 'updateJulia' }, localize('pollis.updateJulia', "Update Julia"))] : []),
				),
			),
			// The icon is a span inside the button: a button's own font would replace the icon font.
			$('button.pollis-alert-dismiss', { 'x-dispatch': `dismissAnnouncement:${release.id}`, 'aria-label': localize('pollis.dismissRelease', "Dismiss") }, $('span.codicon.codicon-close')),
		);
	}

	/**
	 * Pollis: announces new data on GitHub for a data package Pollis installed, until it is dismissed or installed. Pollis
	 * installs it at the next start of the Julia REPL, or at once with Update Now.
	 */
	private buildNewerDataAnnouncement(item: IDataPackageChange): HTMLElement {
		return $('.pollis-alert.info', { role: 'status' },
			$('span.pollis-alert-icon.codicon.codicon-broadcast'),
			$('.pollis-alert-body', {},
				$('p.pollis-alert-title', {}, localize('pollis.newData', "New data in {0}", item.name)),
				$('p.pollis-alert-description', {}, localize('pollis.newDataWhen', "Pollis installs it when the Julia REPL starts.")),
				$('.pollis-alert-actions', {},
					$('button.button-link', { 'x-dispatch': 'updateDataPackages' }, localize('pollis.updateDataNow', "Update Now")),
					$('button.button-link', { 'x-dispatch': `openLink:${item.url}` }, localize('pollis.whatChanged', "What Changed")),
				),
			),
			$('button.pollis-alert-dismiss', { 'x-dispatch': `dismissAnnouncement:${item.id}`, 'aria-label': localize('pollis.dismissRelease', "Dismiss") }, $('span.codicon.codicon-close')),
		);
	}

	/**
	 * Pollis: the status line while Julia is not installed. Most panels generate Julia code, and the Julia REPL,
	 * notebooks and Pluto need Julia to run it.
	 */
	private buildJuliaNotInstalledLine(): HTMLElement {
		return $('.pollis-status.warning', { role: 'alert' },
			$('span.pollis-status-icon.codicon.codicon-warning'),
			$('span', {}, localize('pollis.juliaNotInstalledLine', "Julia is not installed: the Julia REPL, notebooks and Pluto need it")),
			$('button.button-link', { 'x-dispatch': 'installJulia' }, localize('pollis.installJulia', "Install Julia")),
			$('button.button-link', { 'x-dispatch': 'setJuliaPath' }, localize('pollis.setJuliaPath', "Set Julia Path")),
		);
	}

	/**
	 * Pollis: the Discover Pollis section shows one feature at a time: a picture, where it is in the menus, and a
	 * link that opens it. The arrows and dots change the slide. Pictures start still: the Run button in the top-left
	 * corner of the picture plays the animated version (from the start), and once it has played the next slide
	 * plays, all the slides in turn and again, until Stop is pressed. With reduced motion the slides do not advance.
	 */
	private buildDiscoverSection(): HTMLElement {
		const entries = discoverPollisEntries;
		const media = $<HTMLImageElement>('img.pollis-discover-media');
		const menuPath = $('span.pollis-discover-path');
		const title = $('span.pollis-discover-title');
		const description = $('span.pollis-discover-description');
		const action = $('button.button-link.pollis-discover-action');
		const previous = $('button.pollis-discover-arrow', { 'aria-label': localize('pollis.discoverPrevious', "Previous") }, $('span.codicon.codicon-chevron-left'));
		const next = $('button.pollis-discover-arrow', { 'aria-label': localize('pollis.discoverNext', "Next") }, $('span.codicon.codicon-chevron-right'));
		const dots = entries.map(entry => $('button.pollis-discover-dot', { 'aria-label': localize('pollis.discoverShow', "Show {0}", entry.title) }, $('span')));
		const runIcon = $('span.codicon');
		const run = $<HTMLButtonElement>('button.pollis-discover-arrow.pollis-discover-run', {}, runIcon);
		const runHover = this.categoriesSlideDisposables.add(this.hoverService.setupManagedHover(getDefaultHoverDelegate('element'), run, ''));

		let index = 0;
		let playing = false;
		let plays = 0;
		// Once the animated picture has played, Run moves on to the next slide
		const advance = this.categoriesSlideDisposables.add(new RunOnceScheduler(() => show(index + 1), 9000));
		const updateRun = () => {
			const label = playing ? localize('pollis.discoverStop', "Stop Animation") : localize('pollis.discoverRun', "Run Animation");
			runIcon.className = `codicon ${ThemeIcon.asClassName(playing ? Codicon.debugStop : Codicon.play)}`;
			run.setAttribute('aria-label', label);
			run.setAttribute('aria-pressed', String(playing));
			run.disabled = !entries[index].animatedMedia;
			runHover.update(label);
		};
		const show = (i: number) => {
			index = (i + entries.length) % entries.length;
			const entry = entries[index];
			const animated = playing && entry.animatedMedia;
			const uri = FileAccess.asBrowserUri(`vs/workbench/contrib/welcomeGettingStarted/common/media/discover/${animated || entry.media}`);
			// An animated picture plays once: a query of its own each time makes it play again from the start
			media.src = (animated ? uri.with({ query: `play=${++plays}` }) : uri).toString(true);
			media.alt = entry.title;
			menuPath.textContent = entry.menuPath;
			title.textContent = entry.title;
			description.textContent = entry.description;
			action.textContent = entry.action;
			dots.forEach((dot, j) => {
				dot.classList.toggle('active', j === index);
				dot.setAttribute('aria-current', String(j === index));
			});
			updateRun();
			if (playing && !this.accessibilityService.isMotionReduced()) {
				advance.schedule((entry.animationSeconds ?? 9) * 1000);
			} else {
				advance.cancel();
			}
		};
		show(0);

		this.categoriesSlideDisposables.add(addDisposableListener(run, 'click', () => {
			playing = !playing;
			show(index);
		}));
		this.categoriesSlideDisposables.add(addDisposableListener(previous, 'click', () => show(index - 1)));
		this.categoriesSlideDisposables.add(addDisposableListener(next, 'click', () => show(index + 1)));
		dots.forEach((dot, j) => this.categoriesSlideDisposables.add(addDisposableListener(dot, 'click', () => show(j))));
		this.categoriesSlideDisposables.add(addDisposableListener(action, 'click', () => {
			this.commandService.executeCommand('workbench.action.keepEditor');
			this.commandService.executeCommand(entries[index].command);
		}));

		this.discoverCard = $('.pollis-discover-card', {},
			$('.pollis-discover-frame', {}, media, run),
			$('.pollis-discover-body', { 'aria-live': 'polite' }, menuPath, title, description),
			$('.pollis-discover-footer', {},
				action,
				$('.pollis-discover-nav', {}, previous, ...dots, next),
			),
		);
		return $('.pollis-discover-section', {},
			$('h2.section-header', {}, localize('pollis.discoverPollis', "Discover Pollis")),
			this.discoverCard,
		);
	}

	private buildGettingStartedWalkthroughsList(): GettingStartedIndexList<IResolvedWalkthrough> {

		const renderGetttingStaredWalkthrough = (category: IResolvedWalkthrough): HTMLElement => {

			const renderNewBadge = (category.newItems || category.newEntry) && !category.isFeatured;
			const newBadge = $('.new-badge', {});
			if (category.newEntry) {
				reset(newBadge, $('.new-category', {}, localize('new', "New")));
			} else if (category.newItems) {
				reset(newBadge, $('.new-items', {}, localize({ key: 'newItems', comment: ['Shown when a list of items has changed based on an update from a remote source'] }, "Updated")));
			}

			const featuredBadge = $('.featured-badge', {});
			const descriptionContent = $('.description-content', {},);

			if (category.isFeatured && this.showFeaturedWalkthrough) {
				reset(featuredBadge, $('.featured', {}, $('span.featured-icon.codicon.codicon-star-full')));
				reset(descriptionContent, ...renderLabelWithIcons(category.description));
			}

			const titleContent = $('h3.category-title.max-lines-3', { 'x-category-title-for': category.id });
			reset(titleContent, ...renderLabelWithIcons(category.title));

			return $('button.getting-started-category' + (category.isFeatured && this.showFeaturedWalkthrough ? '.featured' : ''),
				{
					'x-dispatch': 'selectCategory:' + category.id,
					'title': category.description
				},
				featuredBadge,
				$('.main-content', {},
					this.iconWidgetFor(category),
					titleContent,
					renderNewBadge ? newBadge : $('.no-badge'),
					$('a.codicon.codicon-close.hide-category-button', {
						'tabindex': 0,
						'x-dispatch': 'hideCategory:' + category.id,
						'title': localize('close', "Hide"),
						'role': 'button',
						'aria-label': localize('closeAriaLabel', "Hide"),
					}),
				),
				descriptionContent,
				$('.category-progress', { 'x-data-category-id': category.id, },
					$('.progress-bar-outer', { 'role': 'progressbar' },
						$('.progress-bar-inner'))));
		};

		if (this.gettingStartedList) { this.gettingStartedList.dispose(); }

		const rankWalkthrough = (e: IResolvedWalkthrough) => {
			let rank: number | null = e.order;

			if (e.isFeatured) { rank += 7; }
			if (e.newEntry) { rank += 3; }
			if (e.newItems) { rank += 2; }
			if (e.recencyBonus) { rank += 4 * e.recencyBonus; }

			if (this.getHiddenCategories().has(e.id)) { rank = null; }
			return rank;
		};

		const gettingStartedList = this.gettingStartedList = new GettingStartedIndexList(
			{
				title: localize('walkthroughs', "Walkthroughs"),
				klass: 'getting-started',
				limit: 5,
				footer: $('span.button-link.see-all-walkthroughs', { 'x-dispatch': 'seeAllWalkthroughs', 'tabindex': 0 }, localize('showAll', "More...")),
				renderElement: renderGetttingStaredWalkthrough,
				rankElement: rankWalkthrough,
				contextService: this.contextService,
			});

		gettingStartedList.onDidChange(() => {
			const hidden = this.getHiddenCategories();
			const someWalkthroughsHidden = hidden.size || gettingStartedList.itemCount < this.gettingStartedCategories.filter(c => this.contextService.contextMatchesRules(c.when)).length;
			this.container.classList.toggle('someWalkthroughsHidden', !!someWalkthroughsHidden);
			this.registerDispatchListeners();
			allWalkthroughsHiddenContext.bindTo(this.contextService).set(gettingStartedList.itemCount === 0);
			this.updateCategoryProgress();
		});

		gettingStartedList.setEntries(this.gettingStartedCategories);
		allWalkthroughsHiddenContext.bindTo(this.contextService).set(gettingStartedList.itemCount === 0);

		return gettingStartedList;
	}

	layout(size: Dimension) {
		this.detailsScrollbar?.scanDomNode();

		this.categoriesPageScrollbar?.scanDomNode();
		this.detailsPageScrollbar?.scanDomNode();

		this.gettingStartedList?.layout(size);

		if (this.editorInput?.selectedStep && this.currentMediaType) {
			this.mediaDisposables.clear();
			this.stepDisposables.clear();
			this.buildMediaComponent(this.editorInput.selectedStep);
		}

		this.layoutMarkdown?.();

		this.container.classList.toggle('height-constrained', size.height <= 600);
		this.container.classList.toggle('width-constrained', size.width <= 400);
		this.container.classList.toggle('width-semi-constrained', size.width <= 950);

		this.categoriesPageScrollbar?.scanDomNode();
		this.detailsPageScrollbar?.scanDomNode();
		this.detailsScrollbar?.scanDomNode();
	}

	private updateCategoryProgress() {
		// eslint-disable-next-line no-restricted-syntax
		this.window.document.querySelectorAll('.category-progress').forEach(element => {
			const categoryID = element.getAttribute('x-data-category-id');
			const category = this.gettingStartedCategories.find(c => c.id === categoryID);
			if (!category) { throw Error('Could not find category with ID ' + categoryID); }

			const stats = this.getWalkthroughCompletionStats(category);

			// eslint-disable-next-line no-restricted-syntax
			const bar = assertReturnsDefined(element.querySelector('.progress-bar-inner')) as HTMLDivElement;
			bar.setAttribute('aria-valuemin', '0');
			bar.setAttribute('aria-valuenow', '' + stats.stepsComplete);
			bar.setAttribute('aria-valuemax', '' + stats.stepsTotal);
			const progress = (stats.stepsComplete / stats.stepsTotal) * 100;
			bar.style.width = `${progress}%`;

			(element.parentElement as HTMLElement).classList.toggle('no-progress', stats.stepsComplete === 0);

			if (stats.stepsTotal === stats.stepsComplete) {
				bar.title = localize('gettingStarted.allStepsComplete', "All {0} steps complete!", stats.stepsComplete);
			}
			else {
				bar.title = localize('gettingStarted.someStepsComplete', "{0} of {1} steps complete", stats.stepsComplete, stats.stepsTotal);
			}
		});
	}

	private async scrollToCategory(categoryID: string, stepId?: string) {

		if (!this.gettingStartedCategories.some(c => c.id === categoryID)) {
			this.gettingStartedCategories = this.gettingStartedService.getWalkthroughs();
		}

		const ourCategory = this.gettingStartedCategories.find(c => c.id === categoryID);
		if (!ourCategory) {
			throw Error('Could not find category with ID: ' + categoryID);
		}

		this.inProgressScroll = this.inProgressScroll.then(async () => {
			if (!this.editorInput) {
				return;
			}
			reset(this.stepsContent);
			this.editorInput.selectedCategory = categoryID;
			this.editorInput.selectedStep = stepId;
			this.editorInput.walkthroughPageTitle = ourCategory.walkthroughPageTitle;
			this.currentWalkthrough = ourCategory;
			this.buildCategorySlide(categoryID, stepId);
			this.setSlide('details');
		});
	}

	private iconWidgetFor(category: IResolvedWalkthrough | { icon: { type: 'icon'; icon: ThemeIcon } }) {
		const widget = category.icon.type === 'icon' ? $(ThemeIcon.asCSSSelector(category.icon.icon)) : $('img.category-icon', { src: category.icon.path });
		widget.classList.add('icon-widget');
		return widget;
	}

	private focusSideEditorGroup() {
		const fullSize = this.groupsService.getPart(this.group).contentDimension;
		if (!fullSize || fullSize.width <= 700 || this.container.classList.contains('width-constrained') || this.container.classList.contains('width-semi-constrained')) { return; }
		if (this.groupsService.count === 1) {
			const editorGroupSplitDirection = preferredSideBySideGroupDirection(this.configurationService);
			const sideGroup = this.groupsService.addGroup(this.groupsService.groups[0], editorGroupSplitDirection);
			this.groupsService.activateGroup(sideGroup);
		}

		const nonGettingStartedGroup = this.groupsService.getGroups(GroupsOrder.MOST_RECENTLY_ACTIVE).find(group => !(group.activeEditor instanceof GettingStartedInput));
		if (nonGettingStartedGroup) {
			this.groupsService.activateGroup(nonGettingStartedGroup);
			nonGettingStartedGroup.focus();
		}
	}
	private runStepCommand(href: string) {

		const isCommand = href.startsWith('command:');
		const toSide = href.startsWith('command:toSide:');
		const command = href.replace(/command:(toSide:)?/, 'command:');

		this.telemetryService.publicLog2<GettingStartedActionEvent, GettingStartedActionClassification>('gettingStarted.ActionExecuted', { command: 'runStepAction', argument: href, walkthroughId: this.currentWalkthrough?.id });

		if (toSide) {
			this.focusSideEditorGroup();
		}
		if (isCommand) {
			const commandURI = URI.parse(command);

			// execute as command
			let args = [];
			try {
				args = parse(decodeURIComponent(commandURI.query));
			} catch {
				// ignore and retry
				try {
					args = parse(commandURI.query);
				} catch {
					// ignore error
				}
			}
			if (!Array.isArray(args)) {
				args = [args];
			}

			// If a step is requesting the OpenFolder action to be executed in an empty workspace...
			if ((commandURI.path === OpenFileFolderAction.ID.toString() ||
				commandURI.path === OpenFolderAction.ID.toString()) &&
				this.workspaceContextService.getWorkspace().folders.length === 0) {

				const selectedStepIndex = this.currentWalkthrough?.steps.findIndex(step => step.id === this.editorInput?.selectedStep);

				// and there are a few more steps after this step which are yet to be completed...
				if (selectedStepIndex !== undefined &&
					selectedStepIndex > -1 &&
					this.currentWalkthrough?.steps.slice(selectedStepIndex + 1).some(step => !step.done)) {
					const restoreData: RestoreWalkthroughsConfigurationValue = { folder: UNKNOWN_EMPTY_WINDOW_WORKSPACE.id, category: this.editorInput?.selectedCategory, step: this.editorInput?.selectedStep };

					// save state to restore after reload
					this.storageService.store(
						restoreWalkthroughsConfigurationKey,
						JSON.stringify(restoreData),
						StorageScope.PROFILE, StorageTarget.MACHINE);
				}
			}

			this.commandService.executeCommand(commandURI.path, ...args).then(result => {
				const toOpen = (result as { openFolder?: URI })?.openFolder;
				if (toOpen) {
					if (!URI.isUri(toOpen)) {
						console.warn('Warn: Running walkthrough command', href, 'yielded non-URI `openFolder` result', toOpen, '. It will be disregarded.');
						return;
					}
					const restoreData: RestoreWalkthroughsConfigurationValue = { folder: toOpen.toString(), category: this.editorInput?.selectedCategory, step: this.editorInput?.selectedStep };
					this.storageService.store(
						restoreWalkthroughsConfigurationKey,
						JSON.stringify(restoreData),
						StorageScope.PROFILE, StorageTarget.MACHINE);
					this.hostService.openWindow([{ folderUri: toOpen }]);
				}
			});
		} else {
			this.openerService.open(command, { allowCommands: true });
		}

		if (!isCommand && (href.startsWith('https://') || href.startsWith('http://'))) {
			this.gettingStartedService.progressByEvent('onLink:' + href);
		}
	}

	private buildMarkdownDescription(container: HTMLElement, text: LinkedText[]) {
		while (container.firstChild) { container.firstChild.remove(); }

		for (const linkedText of text) {
			if (linkedText.nodes.length === 1 && typeof linkedText.nodes[0] !== 'string') {
				const node = linkedText.nodes[0];
				const buttonContainer = append(container, $('.button-container'));
				const button = new Button(buttonContainer, { title: node.title, supportIcons: true, ...defaultButtonStyles });

				const isCommand = node.href.startsWith('command:');
				const command = node.href.replace(/command:(toSide:)?/, 'command:');

				button.label = node.label;
				button.onDidClick(e => {
					e.stopPropagation();
					e.preventDefault();
					this.runStepCommand(node.href);
				}, null, this.detailsPageDisposables);

				if (isCommand) {
					const keybinding = this.getKeyBinding(command);
					if (keybinding) {
						const shortcutMessage = $('span.shortcut-message', {}, localize('gettingStarted.keyboardTip', 'Tip: Use keyboard shortcut '));
						container.appendChild(shortcutMessage);
						const label = new KeybindingLabel(shortcutMessage, OS, { ...defaultKeybindingLabelStyles });
						label.set(keybinding);
						this.detailsPageDisposables.add(label);
					}
				}

				this.detailsPageDisposables.add(button);
			} else {
				const p = append(container, $('p'));
				for (const node of linkedText.nodes) {
					if (typeof node === 'string') {
						const labelWithIcon = renderLabelWithIcons(node);
						for (const element of labelWithIcon) {
							if (typeof element === 'string') {
								p.appendChild(renderFormattedText(element, { renderCodeSegments: true }, $('span')));
							} else {
								p.appendChild(element);
							}
						}
					} else {
						const nodeWithTitle: ILink = matchesScheme(node.href, Schemas.http) || matchesScheme(node.href, Schemas.https) ? { ...node, title: node.href } : node;
						const link = this.instantiationService.createInstance(Link, p, nodeWithTitle, { opener: (href) => this.runStepCommand(href) });
						this.detailsPageDisposables.add(link);
					}
				}
			}
		}
		return container;
	}

	override clearInput() {
		this.stepDisposables.clear();
		super.clearInput();
	}

	private buildCategorySlide(categoryID: string, selectedStep?: string, preserveFocus?: boolean) {
		if (!this.editorInput) {
			return;
		}
		if (this.detailsScrollbar) { this.detailsScrollbar.dispose(); }

		this.extensionService.whenInstalledExtensionsRegistered().then(() => {
			// Remove internal extension id specifier from exposed id's
			this.extensionService.activateByEvent(`onWalkthrough:${categoryID.replace(/[^#]+#/, '')}`);
		});

		this.detailsPageDisposables.clear();
		this.mediaDisposables.clear();

		const category = this.gettingStartedCategories.find(category => category.id === categoryID);
		if (!category) {
			throw Error('could not find category with ID ' + categoryID);
		}

		const descriptionContainer = $('.category-description.description.max-lines-3', { 'x-category-description-for': category.id });
		this.buildMarkdownDescription(descriptionContainer, parseDescription(category.description));

		const categoryDescriptorComponent =
			$('.getting-started-category',
				{},
				$('.category-description-container', {},
					$('h2.category-title.max-lines-3', { 'x-category-title-for': category.id }, ...renderLabelWithIcons(category.title)),
					descriptionContainer));

		const stepListContainer = $('.step-list-container');

		this.detailsPageDisposables.add(addDisposableListener(stepListContainer, 'keydown', (e) => {
			const event = new StandardKeyboardEvent(e);
			const currentStepIndex = () =>
				category.steps.findIndex(e => e.id === this.editorInput?.selectedStep);

			if (event.keyCode === KeyCode.UpArrow) {
				const toExpand = category.steps.filter((step, index) => index < currentStepIndex() && this.contextService.contextMatchesRules(step.when));
				if (toExpand.length) {
					this.selectStep(toExpand[toExpand.length - 1].id, false);
				}
			}
			if (event.keyCode === KeyCode.DownArrow) {
				const toExpand = category.steps.find((step, index) => index > currentStepIndex() && this.contextService.contextMatchesRules(step.when));
				if (toExpand) {
					this.selectStep(toExpand.id, false);
				}
			}
		}));

		let renderedSteps: IResolvedWalkthroughStep[] | undefined = undefined;

		const contextKeysToWatch = new Set(category.steps.flatMap(step => step.when.keys()));

		const buildStepList = () => {

			category.steps.sort((a, b) => a.order - b.order);
			const toRender = category.steps
				.filter(step => this.contextService.contextMatchesRules(step.when));

			if (equals(renderedSteps, toRender, (a, b) => a.id === b.id)) {
				return;
			}

			renderedSteps = toRender;

			reset(stepListContainer, ...renderedSteps
				.map(step => {
					const codicon = $('.codicon' + (step.done ? '.complete' + ThemeIcon.asCSSSelector(gettingStartedCheckedCodicon) : ThemeIcon.asCSSSelector(gettingStartedUncheckedCodicon)),
						{
							'data-done-step-id': step.id,
							'x-dispatch': 'toggleStepCompletion:' + step.id,
							'role': 'checkbox',
							'aria-checked': step.done ? 'true' : 'false',
							'aria-label': step.done
								? localize('stepDone', "{0}: Completed", step.title)
								: localize('stepNotDone', "{0}: Not completed", step.title),
						});

					const container = $('.step-description-container', { 'x-step-description-for': step.id });
					this.buildMarkdownDescription(container, step.description);

					const stepTitle = $('h3.step-title.max-lines-3', { 'x-step-title-for': step.id });
					reset(stepTitle, ...renderLabelWithIcons(step.title));

					const stepDescription = $('.step-container', {},
						stepTitle,
						container,
					);

					if (step.media.type === 'image') {
						stepDescription.appendChild(
							$('.image-description', { 'aria-label': localize('imageShowing', "Image showing {0}", step.media.altText) }),
						);
					} else if (step.media.type === 'video') {
						stepDescription.appendChild(
							$('.video-description', { 'aria-label': localize('videoShowing', "Video showing {0}", step.media.altText) }),
						);
					}

					return $('button.getting-started-step',
						{
							'x-dispatch': 'selectTask:' + step.id,
							'data-step-id': step.id,
							'aria-expanded': 'false',
							'aria-checked': step.done ? 'true' : 'false',
							'role': 'button',
						},
						codicon,
						stepDescription);
				}));
		};

		buildStepList();

		this.detailsPageDisposables.add(this.contextService.onDidChangeContext(e => {
			if (e.affectsSome(contextKeysToWatch) && this.currentWalkthrough && this.editorInput) {
				buildStepList();
				this.registerDispatchListeners();
				this.selectStep(this.editorInput.selectedStep, false);
			}
		}));

		const showNextCategory = this.gettingStartedCategories.find(_category => _category.id === category.next);

		const stepsContainer = $(
			'.getting-started-detail-container', { 'role': 'list' },
			stepListContainer,
			$('.done-next-container', {},
				$('button.button-link.all-done', { 'x-dispatch': 'allDone' }, $('span.codicon.codicon-check-all'), localize('allDone', "Mark Done")),
				...(showNextCategory
					? [$('button.button-link.next', { 'x-dispatch': 'nextSection' }, localize('nextOne', "Next Section"), $('span.codicon.codicon-arrow-right'))]
					: []),
			)
		);
		this.detailsScrollbar = this._register(new DomScrollableElement(stepsContainer, { className: 'steps-container' }));
		const stepListComponent = this.detailsScrollbar.getDomNode();

		const categoryFooter = $('.getting-started-footer');
		if (this.editorInput.showTelemetryNotice && getTelemetryLevel(this.configurationService) !== TelemetryLevel.NONE && this.productService.enableTelemetry) {
			this.buildTelemetryFooter(categoryFooter);
		}

		reset(this.stepsContent, categoryDescriptorComponent, stepListComponent, this.stepMediaComponent, categoryFooter);

		const toExpand = category.steps.find(step => this.contextService.contextMatchesRules(step.when) && !step.done) ?? category.steps[0];
		this.selectStep(selectedStep ?? toExpand.id, !selectedStep, preserveFocus);

		this.detailsScrollbar.scanDomNode();
		this.detailsPageScrollbar?.scanDomNode();

		this.registerDispatchListeners();
	}

	private buildTelemetryFooter(parent: HTMLElement) {
		const privacyStatementCopy = localize('privacy statement', "privacy statement");
		const privacyStatementButton = `[${privacyStatementCopy}](command:workbench.action.openPrivacyStatementUrl)`;

		const optOutCopy = localize('optOut', "opt out");
		const optOutButton = `[${optOutCopy}](command:settings.filterByTelemetry)`;

		const text = localize({ key: 'footer', comment: ['fist substitution is "vs code", second is "privacy statement", third is "opt out".'] },
			"{0} collects usage data. Read our {1} and learn how to {2}.", this.productService.nameShort, privacyStatementButton, optOutButton);

		const renderedContents = this.detailsPageDisposables.add(this.markdownRendererService.render({ value: text, isTrusted: true }));
		parent.append(renderedContents.element);
	}

	private getKeyBinding(command: string) {
		command = command.replace(/^command:/, '');
		return this.keybindingService.lookupKeybinding(command);
	}

	private async scrollPrev() {
		this.inProgressScroll = this.inProgressScroll.then(async () => {
			if (this.prevWalkthrough && this.prevWalkthrough !== this.currentWalkthrough) {
				this.currentWalkthrough = this.prevWalkthrough;
				this.prevWalkthrough = undefined;
				this.makeCategoryVisibleWhenAvailable(this.currentWalkthrough.id);
			} else if (this.editorInput?.returnToCommand) {
				// Execute the specified command to return to the origin page
				this.commandService.executeCommand(this.editorInput.returnToCommand);
			} else {
				this.currentWalkthrough = undefined;
				if (this.editorInput) {
					this.editorInput.selectedCategory = undefined;
					this.editorInput.selectedStep = undefined;
					this.editorInput.showTelemetryNotice = false;
					this.editorInput.walkthroughPageTitle = undefined;
				}

				if (this.gettingStartedCategories.length !== this.gettingStartedList?.itemCount) {
					// extensions may have changed in the time since we last displayed the walkthrough list
					// rebuild the list
					this.buildCategoriesSlide();
				}

				this.selectStep(undefined);
				this.setSlide('categories');
				this.container.focus();
			}
		});
	}

	private runSkip() {
		this.commandService.executeCommand('workbench.action.closeActiveEditor');
	}

	escape() {
		if (this.editorInput?.selectedCategory) {
			this.scrollPrev();
		} else {
			this.runSkip();
		}
	}

	private setSlide(toEnable: 'details' | 'categories', firstLaunch: boolean = false) {
		// eslint-disable-next-line no-restricted-syntax
		const slideManager = assertReturnsDefined(this.container.querySelector('.gettingStarted'));
		if (toEnable === 'categories') {
			slideManager.classList.remove('showDetails');
			slideManager.classList.add('showCategories');
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector<HTMLButtonElement>('.prev-button.button-link')!.style.display = 'none';
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideDetails')!.querySelectorAll('button').forEach(button => button.disabled = true);
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideCategories')!.querySelectorAll('button').forEach(button => button.disabled = false);
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideCategories')!.querySelectorAll('input').forEach(button => button.disabled = false);
		} else {
			slideManager.classList.add('showDetails');
			slideManager.classList.remove('showCategories');
			// eslint-disable-next-line no-restricted-syntax
			const prevButton = this.container.querySelector<HTMLButtonElement>('.prev-button.button-link');
			prevButton!.style.display = this.editorInput?.showWelcome || this.editorInput?.returnToCommand || this.prevWalkthrough ? 'block' : 'none';
			// eslint-disable-next-line no-restricted-syntax
			const moreTextElement = prevButton!.querySelector('.moreText');
			moreTextElement!.textContent = firstLaunch ? localize('welcome', "Welcome") : localize('goBack', "Go Back");

			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideDetails')!.querySelectorAll('button').forEach(button => button.disabled = false);
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideCategories')!.querySelectorAll('button').forEach(button => button.disabled = true);
			// eslint-disable-next-line no-restricted-syntax
			this.container.querySelector('.gettingStartedSlideCategories')!.querySelectorAll('input').forEach(button => button.disabled = true);
		}
	}

	override focus() {
		super.focus();

		const active = this.container.ownerDocument.activeElement;

		let parent = this.container.parentElement;
		while (parent && parent !== active) {
			parent = parent.parentElement;
		}

		if (parent) {
			// Only set focus if there is no other focued element outside this chain.
			// This prevents us from stealing back focus from other focused elements such as quick pick due to delayed load.
			this.container.focus();
		}
	}
}

export class GettingStartedInputSerializer implements IEditorSerializer {
	public canSerialize(_editorInput: GettingStartedInput): boolean {
		return true;
	}

	public serialize(editorInput: GettingStartedInput): string {
		return JSON.stringify({ selectedCategory: editorInput.selectedCategory, selectedStep: editorInput.selectedStep });
	}

	public deserialize(instantiationService: IInstantiationService, serializedEditorInput: string): GettingStartedInput {

		return instantiationService.invokeFunction(_accessor => {
			try {
				const { selectedCategory, selectedStep } = JSON.parse(serializedEditorInput);
				return new GettingStartedInput({ selectedCategory, selectedStep });
			} catch { }
			return new GettingStartedInput({});

		});
	}
}
