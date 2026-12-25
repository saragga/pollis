/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { Orientation } from '../../../../../base/browser/ui/splitview/splitview.js';
import { IPaneOptions, Pane, PaneView } from '../../../../../base/browser/ui/splitview/paneview.js';
import { timeout } from '../../../../../base/common/async.js';
import { Emitter } from '../../../../../base/common/event.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { ContentSizedPanes, shareHeight } from '../../../../browser/parts/views/contentSizedPanes.js';

class TestPane extends Pane {
	private readonly _onDidChangeContentHeight = this._register(new Emitter<void>());
	readonly onDidChangeContentHeight = this._onDidChangeContentHeight.event;

	constructor(options: IPaneOptions, public contentHeight: number | undefined) {
		super(options);
	}

	setContentHeight(height: number): void {
		this.contentHeight = height;
		this._onDidChangeContentHeight.fire();
	}

	protected renderHeader(): void { }
	protected renderBody(): void { }
	protected layoutBody(): void { }
}

suite('ContentSizedPanes', () => {

	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	test('shareHeight', () => {
		assert.deepStrictEqual({
			allFit: shareHeight(600, [100, 50, 200]),
			noneFits: shareHeight(600, [700, 800, 900]),
			shorterLeavesItsPart: shareHeight(600, [100, 700, 800]),
			unknownTakesTheRest: shareHeight(600, [100, undefined, 50]),
			rounding: shareHeight(100, [200, 200, 200]),
			noRoom: shareHeight(-5, [10, 10]),
			none: shareHeight(100, []),
		}, {
			allFit: [100, 50, 450],
			noneFits: [200, 200, 200],
			shorterLeavesItsPart: [100, 250, 250],
			unknownTakesTheRest: [100, 450, 50],
			rounding: [33, 33, 34],
			noRoom: [0, 0],
			none: [],
		});
	});

	test('sections opened, closed, filled and dragged', () => runWithFakedTimers({}, async () => {
		const paneview = disposables.add(new PaneView(document.createElement('div'), { orientation: Orientation.VERTICAL }));
		const panes = [100, 400, 50].map((height, index) => disposables.add(new TestPane({ title: `${index}`, expanded: true }, height)));
		for (const pane of panes) {
			pane.render();
			paneview.addPane(pane, 200);
		}
		paneview.layout(666, 300);
		const views = disposables.add(new Emitter<void>());
		const sash = disposables.add(new Emitter<number>());
		disposables.add(new ContentSizedPanes<TestPane>({ panes, onDidAddViews: views.event, onDidRemoveViews: views.event, onDidSashChange: sash.event, height: () => 666 }));
		const sizes = async (change?: () => void) => {
			change?.();
			await timeout(1);
			return panes.map(pane => paneview.getPaneSize(pane));
		};

		assert.deepStrictEqual({
			open: await sizes(),
			lastClosed: await sizes(() => panes[2].setExpanded(false)),
			onlyFirstOpen: await sizes(() => panes[1].setExpanded(false)),
			allOpen: await sizes(() => { panes[1].setExpanded(true); panes[2].setExpanded(true); }),
			moreRows: await sizes(() => panes[0].setContentHeight(500)),
			// As the user drags a border, and what the sections then keep when rows are added
			dragged: panes.map(pane => {
				if (pane === panes[0]) {
					paneview.resizePane(pane, 200);
					sash.fire(0);
				}
				return paneview.getPaneSize(pane);
			}),
			moreRowsAfter: await sizes(() => panes[2].setContentHeight(60)),
		}, {
			// 22 of each is its title; the three titles leave 600
			open: [122, 422, 122],
			lastClosed: [122, 522, 22],
			onlyFirstOpen: [622, 22, 22],
			allOpen: [122, 422, 122],
			moreRows: [297, 297, 72],
			dragged: [200, 297, 169],
			moreRowsAfter: [200, 297, 169],
		});
	}));
});
