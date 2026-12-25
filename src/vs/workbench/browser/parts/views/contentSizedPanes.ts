/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Orientation } from '../../../../base/browser/ui/splitview/splitview.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable, DisposableMap, DisposableStore } from '../../../../base/common/lifecycle.js';

/**
 * The containers whose open sections are no taller than their rows: the SQL, Julia and LaTeX panes. As Breakpoints does in
 * the Debug view, a section takes more than its rows only when no open section below it can: the last open section takes
 * the height left, so that the closed ones below it are at the bottom.
 */
export const CONTENT_SIZED_CONTAINERS: ReadonlySet<string> = new Set([
	'workbench.view.pollis.databases',
	'workbench.view.extension.julia-explorer',
	'workbench.view.extension.pollis-latex',
]);

/** The least height of the body of an open section, unless its rows take less: VS Code's own. */
const MINIMUM_BODY_HEIGHT = 120;

/** VS Code's least width of the body of a section beside others, when the container is in the panel at the bottom. */
const MINIMUM_BODY_WIDTH = 200;

/**
 * The heights of the bodies of the open sections, from top to bottom, given those of their contents, undefined for one
 * that takes whatever it is given: each its content's when they all fit, else an equal part, what a shorter one leaves
 * going to the others; the last takes the height left.
 */
export function shareHeight(available: number, contents: readonly (number | undefined)[]): number[] {
	const heights = contents.map(() => 0);
	let left = Math.max(0, Math.floor(available));
	let waiting = contents.map((content, index) => ({ index, content: content ?? Number.POSITIVE_INFINITY }));
	while (waiting.length) {
		const part = left / waiting.length;
		const fitting = waiting.filter(({ content }) => content <= part);
		if (!fitting.length) {
			for (const [position, { index }] of waiting.entries()) {
				heights[index] = Math.floor(left / (waiting.length - position));
				left -= heights[index];
			}
			break;
		}
		for (const { index, content } of fitting) {
			heights[index] = content;
			left -= content;
		}
		waiting = waiting.filter(({ content }) => content > part);
	}
	if (heights.length) {
		heights[heights.length - 1] += left;
	}
	return heights;
}

/** The part of a section that its height needs. */
interface IContentSizedPane {
	readonly orientation: Orientation;
	readonly minimumSize: number;
	minimumBodySize: number;
	maximumBodySize: number;
	/** The height of all the rows of the section, or undefined when it takes whatever it is given. */
	readonly contentHeight: number | undefined;
	readonly onDidChangeContentHeight: Event<void>;
	readonly onDidChangeExpansionState: Event<boolean>;
	isExpanded(): boolean;
}

/** The container of the sections. */
interface IPanesHost<T extends IContentSizedPane> {
	readonly panes: readonly T[];
	readonly onDidAddViews: Event<unknown>;
	readonly onDidRemoveViews: Event<unknown>;
	readonly onDidSashChange: Event<number>;
	/** The height of the container, or undefined before its first layout. */
	height(): number | undefined;
}

/** Shares the height of a container among its open sections, until the user drags the border of one. */
export class ContentSizedPanes<T extends IContentSizedPane> extends Disposable {

	private readonly listeners = this._register(new DisposableMap<T>());
	private readonly scheduler = this._register(new RunOnceScheduler(() => this.layout(), 0));
	/** Whether the user dragged a border since a section was last opened or closed: the heights chosen then stay. */
	private dragged = false;

	constructor(private readonly host: IPanesHost<T>) {
		super();
		this._register(host.onDidAddViews(() => this.listen()));
		this._register(host.onDidRemoveViews(() => this.listen()));
		this._register(host.onDidSashChange(() => this.dragged = true));
		this.listen();
	}

	private listen(): void {
		for (const pane of [...this.listeners.keys()]) {
			if (!this.host.panes.includes(pane)) {
				this.listeners.deleteAndDispose(pane);
			}
		}
		for (const pane of this.host.panes) {
			if (!this.listeners.has(pane)) {
				const store = new DisposableStore();
				store.add(pane.onDidChangeContentHeight(() => this.schedule()));
				store.add(pane.onDidChangeExpansionState(() => {
					this.dragged = false;
					this.schedule();
				}));
				this.listeners.set(pane, store);
			}
		}
		this.schedule();
	}

	/** Shares the height anew, once what is being laid out is. */
	schedule(): void {
		this.scheduler.schedule();
	}

	private layout(): void {
		const height = this.host.height();
		const open = this.host.panes.filter(pane => pane.isExpanded());
		if (!height || !open.length) {
			return;
		}
		if (open[0].orientation !== Orientation.VERTICAL) {
			open.forEach(pane => this.limit(pane, MINIMUM_BODY_WIDTH, Number.POSITIVE_INFINITY));
			return;
		}
		const contents = open.map(pane => pane.contentHeight);
		// The titles, of the closed sections and of the open ones, whose least height is that of the title and the body
		const titles = this.host.panes.reduce((sum, pane) => sum + pane.minimumSize - (pane.isExpanded() ? pane.minimumBodySize : 0), 0);
		const available = height - titles;
		if (!this.dragged) {
			const heights = shareHeight(available, contents);
			// Each held to its height, then let go: the sizes stay as they are set
			open.forEach((pane, index) => this.limit(pane, heights[index], heights[index]));
		}
		const least = Math.min(MINIMUM_BODY_HEIGHT, Math.max(0, Math.floor(available / open.length)));
		open.forEach((pane, index) => {
			const content = contents[index];
			this.limit(pane, Math.min(content ?? least, least), index === open.length - 1 || content === undefined ? Number.POSITIVE_INFINITY : content);
		});
	}

	/** Sets the least and the most height of `pane`, laid out as each is set, so that the least never passes the most. */
	private limit(pane: T, minimum: number, maximum: number): void {
		if (maximum > pane.maximumBodySize) {
			pane.maximumBodySize = maximum;
			pane.minimumBodySize = minimum;
		} else {
			pane.minimumBodySize = Math.min(minimum, pane.minimumBodySize);
			pane.maximumBodySize = maximum;
			pane.minimumBodySize = minimum;
		}
	}
}
