/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { $, append } from '../../../../base/browser/dom.js';
import { BaseActionViewItem, IBaseActionViewItemOptions } from '../../../../base/browser/ui/actionbar/actionViewItems.js';
import { IAction } from '../../../../base/common/actions.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { autorun, IObservable, observableValue } from '../../../../base/common/observable.js';
import { ThemeIcon } from '../../../../base/common/themables.js';
import { localize, localize2 } from '../../../../nls.js';
import { IActionViewItemService } from '../../../../platform/actions/browser/actionViewItemService.js';
import { MenuId, MenuRegistry } from '../../../../platform/actions/common/actions.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { INativeHostService } from '../../../../platform/native/common/native.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { IsAuxiliaryWindowContext } from '../../../common/contextkeys.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';

/** Switch Window..., the command of the button (windowActions.ts): it lists the open windows, to switch to one or close it. */
const SWITCH_WINDOW_COMMAND_ID = 'workbench.action.switchWindow';

/** After the View button, in its group. */
MenuRegistry.appendMenuItem(MenuId.LayoutControlMenu, {
	command: { id: SWITCH_WINDOW_COMMAND_ID, title: localize2('pollisWindowButton.title', "Window"), icon: Codicon.multipleWindows },
	group: '0_pollis_view',
	order: 1,
	when: IsAuxiliaryWindowContext.negate(),
});

/**
 * The Window button in the title bar, in a box like the View button's: Window, or Window: 2 when two windows are open.
 * Clicking it runs Switch Window..., so that a window hidden behind another can be noticed and found.
 */
class PollisWindowButton extends BaseActionViewItem {

	constructor(
		action: IAction,
		options: IBaseActionViewItemOptions,
		private readonly windowCount: IObservable<number>,
		@IKeybindingService private readonly keybindingService: IKeybindingService,
	) {
		super(undefined, action, options);
	}

	override render(container: HTMLElement): void {
		super.render(container);
		container.classList.add('pollis-window-button');
		append(container, $(ThemeIcon.asCSSSelector(Codicon.multipleWindows)));
		const label = append(container, $('span'));
		const count = append(container, $('span'));
		this._register(autorun(reader => {
			const windows = this.windowCount.read(reader);
			const several = windows > 1;
			label.textContent = several ? localize('pollisWindowButton.prefix', "Window:") : localize('pollisWindowButton.label', "Window");
			label.classList.toggle('pollis-window-prefix', several);
			count.textContent = several ? String(windows) : '';
			count.style.display = several ? '' : 'none';
			container.setAttribute('aria-label', this.getTooltip());
			this.updateTooltip();
		}));
	}

	protected override getTooltip(): string {
		const windows = this.windowCount.get();
		return this.keybindingService.appendKeybinding(windows > 1
			? localize('pollisWindowButton.tooltipSeveral', "{0} windows are open. Click to switch to another or close one.", windows)
			: localize('pollisWindowButton.tooltip', "Only this window is open."), SWITCH_WINDOW_COMMAND_ID);
	}
}

/** Draws the Window button in the title bar, and counts the open windows for it: those Switch Window... lists, detached windows included. */
class PollisWindowButtonContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pollisWindowButton';

	private readonly windowCount = observableValue<number>(this, 1);

	constructor(
		@IActionViewItemService actionViewItemService: IActionViewItemService,
		@IInstantiationService instantiationService: IInstantiationService,
		@INativeHostService private readonly nativeHostService: INativeHostService,
		@IQuickInputService quickInputService: IQuickInputService,
	) {
		super();
		this._register(actionViewItemService.register(MenuId.LayoutControlMenu, SWITCH_WINDOW_COMMAND_ID, (action, options) => instantiationService.createInstance(PollisWindowButton, action, options, this.windowCount)));

		// The focus event also fires when a window opens or closes, and a detached window takes the focus or gives it back.
		// A detached window closed from the list of Switch Window... does not, so the count is read again after the list.
		const counter = this._register(new RunOnceScheduler(() => this.countWindows(), 200));
		this._register(Event.any<unknown>(nativeHostService.onDidFocusMainOrAuxiliaryWindow, quickInputService.onHide)(() => counter.schedule()));
		void this.countWindows();
	}

	private async countWindows(): Promise<void> {
		const windows = await this.nativeHostService.getWindows({ includeAuxiliaryWindows: true });
		this.windowCount.set(windows.length, undefined);
	}
}

registerWorkbenchContribution2(PollisWindowButtonContribution.ID, PollisWindowButtonContribution, WorkbenchPhase.BlockStartup);
