/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Live, on the code boxes of Julia code of Wild and Time Arrow panels: while it is on, the box's triangle runs the code
// in the session of the Julia REPL with nothing written in its terminal, and what the code prints, displays and gives is
// drawn under it; the code runs again whenever an input changes it, or the code before it. Nothing runs before the first
// click on the triangle, so that opening a panel, from a file say, never runs code. One run at a time, from the first
// box of the panel to the last, each with the inputs as they are when it starts: while one runs, the values the inputs
// only pass through are skipped.
//
// Play, on the sliders of such a panel, moves the slider by itself, from where it is to its end: each value waits for the
// results of the live boxes that it changes, so that a plot becomes an animation with none of its frames left out. A
// click on it is a first click for those boxes: they run without one on their triangles.

import { localize } from '../../../../../nls.js';
import { spinnerSvg } from './webviewScaffold.js';

/** The triangle of Play, and the two bars it becomes while the slider moves. */
const PLAY_SVG = '<svg class="play-start" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M2.5 1.2v9.6L10.8 6z"/></svg><svg class="play-pause" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M2.5 1.5h2.4v9H2.5zM7.1 1.5h2.4v9H7.1z"/></svg>';

/** The styles of Live and of the results under a code box, and of Play beside a slider. */
export const liveResultsCss = `
		.slider-play { display: flex; align-items: center; justify-content: center; flex: none; width: 24px; height: 24px; padding: 0; color: var(--vscode-testing-runAction, #73c991); background: none; border: none; border-radius: 5px; cursor: pointer; }
		.slider-play[hidden] { display: none; }
		.slider-play:hover { background: var(--vscode-toolbar-hoverBackground); }
		.slider-play:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
		.slider-play .play-pause, .slider-play.playing .play-start { display: none; }
		.slider-play.playing .play-pause { display: block; }
		.slider-play-note { margin: 4px 0 0 0; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.live-btn[aria-pressed="true"] { opacity: 1; box-shadow: inset 0 0 0 1px var(--vscode-testing-runAction, #73c991); }
		.live-result { margin: 0 0 12px 0; padding: 8px 12px 10px 12px; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 6px; }
		.live-result[hidden] { display: none; }
		.live-head { display: flex; align-items: center; gap: 8px; min-height: 20px; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.live-head .spin { width: 12px; height: 12px; margin: 0; }
		.live-head .live-stop { margin-left: auto; }
		.live-head [hidden] { display: none; }
		.live-body { overflow-x: auto; }
		.live-body > div { margin-top: 8px; }
		.live-body.live-old { opacity: 0.55; }
		.live-body img { display: block; max-width: 100%; height: auto; border-radius: 4px; }
		/* A chart drawn without a background, on white, as its black axes and labels are made for */
		.live-body .live-image img { background: #ffffff; }
		.live-body pre { margin: 0; font-family: var(--vscode-editor-font-family); font-size: var(--vscode-editor-font-size, 12px); line-height: 1.4; white-space: pre; }
		.live-body .live-printed pre { max-height: 320px; overflow: auto; color: var(--vscode-descriptionForeground); }
		.live-body .live-error pre { color: var(--vscode-errorForeground); white-space: pre-wrap; }
		.live-body iframe { display: block; width: 100%; border: none; background: transparent; }
		.live-table-scroll { width: fit-content; max-width: 100%; box-sizing: border-box; max-height: 320px; overflow: auto; border: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); border-radius: 4px; }
		.live-table-scroll table { width: auto; border-collapse: collapse; font-size: 12px; }
		.live-table-scroll th, .live-table-scroll td { padding: 3px 10px; text-align: left; white-space: nowrap; border-bottom: 1px solid var(--vscode-widget-border, rgba(128, 128, 128, 0.2)); }
		.live-table-scroll th { position: sticky; top: 0; background: var(--vscode-editor-background); font-weight: 600; }
		.live-table-scroll .live-number { text-align: right; font-variant-numeric: tabular-nums; }
		.live-table-count { margin-top: 4px; font-size: 12px; color: var(--vscode-descriptionForeground); }
		.live-markdown { line-height: 1.55; max-width: 780px; }
		.live-markdown p { margin: 4px 0; }
		.live-markdown .wild-math svg { font-size: 1.2em; }
		.live-markdown .wild-math-display { display: block; margin: 0.6em 0; text-align: center; overflow-x: auto; overflow-y: hidden; }
		.live-markdown .wild-math-source { background: none; color: var(--vscode-terminal-ansiMagenta); }
		.live-markdown table { border-collapse: collapse; margin: 6px 0; }
		.live-markdown th, .live-markdown td { padding: 3px 10px; border: 1px solid var(--vscode-widget-border); text-align: left; }
`;

/** The button Live of a code box, among those on the left of its bar; the script of the results shows it. */
export function liveButtonHtml(): string {
	const tip = localize('liveResults.liveTip', "Show the result of this code under it: run it by its triangle, and it runs again when an input changes").replace(/&/g, '&amp;').replace(/"/g, '&quot;');
	return `<button class="code-action-btn live-btn" data-step-act="live" aria-pressed="false" title="${tip}" hidden>${localize('liveResults.live', "Live")}</button>`;
}

/** The button Play before a slider, which the script of the results shows. */
export function sliderPlayHtml(): string {
	const tip = localize('liveResults.play', "Play: Move the Slider and Show Each Result").replace(/&/g, '&amp;').replace(/"/g, '&quot;');
	return `<button class="slider-play" type="button" title="${tip}" aria-label="${tip}" hidden>${PLAY_SVG}</button>`;
}

/** The place under a code box where its result is drawn, shown while Live is on. */
export function liveResultHtml(): string {
	return `<div class="live-result" hidden>
				<div class="live-head"><span class="live-spinner" hidden>${spinnerSvg}</span><span class="live-status" role="status"></span><button class="code-action-btn live-stop" title="${localize('liveResults.stopTip', "Stop the code that is running")}" hidden>${localize('liveResults.stop', "Stop")}</button></div>
				<div class="live-body"></div>
			</div>`;
}

/**
 * The script of the results, inside that of the code boxes (`stepCodeJs`), whose `stepBoxes`, `entriesBefore` and
 * `chooseRoute` it uses, and `LIVE_FOLLOWS` (codeFollows.ts): it gives `setLive`, `runLiveNow` and `refreshLiveSoon`.
 */
export function liveResultsJs(): string {
	// `</` cannot end the script element from inside a JSON text
	const text = JSON.stringify({
		waiting: localize('liveResults.waiting', "Run the code by its triangle to see its result here. It runs again when an input changes."),
		running: localize('liveResults.running', "Running"),
		runningFor: localize('liveResults.runningFor', "Running for {0}"),
		took: localize('liveResults.took', "Result, in {0}"),
		milliseconds: localize('liveResults.milliseconds', "{0} ms"),
		tenths: localize('liveResults.tenths', "{0} s"),
		failed: localize('liveResults.failed', "Stopped with an error"),
		stopped: localize('liveResults.stopped', "Stopped"),
		noRepl: localize('liveResults.noRepl', "The Julia REPL is not running, or stopped before the end. Run the code again by its triangle."),
		nothing: localize('liveResults.nothing', "The code gives no result to show. Its last line shows what it gives when it does not end with a semicolon."),
		elsewhere: localize('liveResults.elsewhere', "Shown in the Plots pane, or in the tab of its kind."),
		noChart: localize('liveResults.noChart', "The chart could not be drawn here."),
		rows: localize('liveResults.rows', "The first {0} of {1} rows"),
		allRows: localize('liveResults.allRows', "{0} rows"),
		oneRow: localize('liveResults.oneRow', "1 row"),
		columns: localize('liveResults.columns', "the first {0} of {1} columns"),
		play: localize('liveResults.play', "Play: Move the Slider and Show Each Result"),
		pause: localize('liveResults.pause', "Pause"),
		nothingLive: localize('liveResults.nothingLive', "No open box with Live on uses this value. Turn on Live under the code whose result you want to follow, then press Play."),
		liveTriangle: localize('liveResults.liveTriangle', "Run the code in the session of the Julia REPL and show its result under it, after the code before it that has not run there as it is now"),
	}).replace(/</g, '\\u003c');
	return `
		var LIVE_TEXT = ${text};
		// The run under way, or null: its box, its number and when it started
		var liveBusy = null;
		var liveRuns = 0;
		var liveTimer = 0;
		// When the next look for a box to run is due, 0 for none
		var liveDue = 0;
		var liveClock = 0;
		function livePart(box, name) { return box.root.querySelector('.live-' + name); }
		function liveEntriesBefore(box, order) { return entriesBefore(order, box.entry.group, box.entry.needs, box.entry.step, box.entry.language); }
		function liveBeforeOf(box) { return liveEntriesBefore(box, box.entry.own ? box.entry.order : box.entry.order + 1); }
		// Whether the result of a piece of code changes with that of one before it: read from the panel's code, so that code
		// the user has changed follows all that is before it, and is followed by all that is after it
		function follows(entry, before) {
			return typeof customSteps[entry.key] === 'string' || typeof customSteps[before.key] === 'string' || (LIVE_FOLLOWS[entry.key] || []).indexOf(before.key) >= 0;
		}
		// What gives the result of a box, as it is now, its code and that it follows, directly or in turn: a run of the same
		// again would give the same result
		function liveKey(box) {
			var followed = [box.entry];
			liveBeforeOf(box).reverse().forEach(function(before) {
				if (followed.some(function(entry) { return follows(entry, before); })) { followed.push(before); }
			});
			return JSON.stringify([followed.slice(1).map(currentStepCode), box.shown]);
		}
		// The code before a box and after it, in the order in which it runs, each with the places of the pieces it follows, the
		// box itself among them when its code is a step's own: what a run makes old runs again when it is next needed
		function liveChain(box) {
			var before = liveBeforeOf(box);
			var all = before.concat(box.entry.own ? [box.entry] : [], liveEntriesBefore(box, Infinity).filter(function(entry) { return entry !== box.entry && before.indexOf(entry) < 0; }));
			return all.map(function(entry, index) {
				return Object.assign(stepOf(entry), { follows: all.slice(0, index).map(function(other, place) { return follows(entry, other) ? place : -1; }).filter(function(place) { return place >= 0; }) });
			});
		}
		function liveStatus(box, status, running) {
			livePart(box, 'status').textContent = status;
			livePart(box, 'spinner').hidden = !running;
			livePart(box, 'stop').hidden = !running;
			livePart(box, 'body').classList.toggle('live-old', running);
		}
		// Live on or off for a box: its place for the result shown or not, and what its triangle does
		function setLive(box, on, keep) {
			var button = stepButton(box, 'live');
			if (!button || !!box.live === on) { return; }
			box.live = on;
			button.setAttribute('aria-pressed', String(on));
			livePart(box, 'result').hidden = !on;
			var icon = box.wrapper.querySelector('.code-run-icon');
			if (icon) {
				icon.dataset.replTitle = icon.dataset.replTitle || icon.dataset.runTitle;
				icon.dataset.runTitle = on ? LIVE_TEXT.liveTriangle : icon.dataset.replTitle;
				refreshRunStatesSoon();
			}
			if (on && !box.liveStarted) { liveStatus(box, LIVE_TEXT.waiting, false); }
			if (keep) { vscode.postMessage({ command: 'live', box: box.entry.key, on: on }); }
			refreshLiveSoon();
		}
		// The triangle of a live box: from then on, the code runs again as the inputs change it
		function runLiveNow(box) {
			box.liveStarted = true;
			box.liveRan = null;
			nextLive();
		}
		// A box whose result can be shown now: one closed or off the page waits until it is shown
		function liveReady(b) { return b.live && !b.editing && b.root.offsetParent !== null && b.shown !== null; }
		// The first box, in the order in which the code runs, whose result is not that of its code as it is now
		function nextLiveBox() {
			return stepBoxes.filter(function(b) { return liveReady(b) && b.liveStarted && b.liveRan !== liveKey(b); })
				.sort(function(a, b) { return a.entry.order - b.entry.order; })[0];
		}
		function nextLive() {
			clearTimeout(liveTimer);
			liveDue = 0;
			if (liveBusy) { return; }
			var box = nextLiveBox();
			if (!box) { return; }
			chooseRoute(box.entry);
			box.liveRan = liveKey(box);
			liveBusy = { box: box, run: ++liveRuns, started: Date.now() };
			// A quick run changes the result only: nothing flickers while a slider moves
			clearInterval(liveClock);
			liveClock = setInterval(function() {
				if (!liveBusy) { clearInterval(liveClock); return; }
				var elapsed = Date.now() - liveBusy.started;
				if (elapsed < 400) { return; }
				liveStatus(liveBusy.box, elapsed < 2000 ? LIVE_TEXT.running : LIVE_TEXT.runningFor.replace('{0}', durationText(elapsed)), true);
			}, 200);
			var chain = liveChain(box);
			var place = liveBeforeOf(box).length;
			vscode.postMessage({ command: 'runLive', run: liveBusy.run, box: box.entry.key, code: box.shown, stepCode: box.entry.own, before: chain.slice(0, place), after: chain.slice(box.entry.own ? place + 1 : place), name: box.entry.name });
		}
		// After a change of the inputs, or a click, which may open a section: soon, and once the typing of a text stops. A
		// slider that keeps moving does not put it off, so that the results follow it
		function refreshLiveSoon() {
			var typing = document.activeElement && document.activeElement.matches('textarea, input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color]):not(.tags-search)');
			var due = Date.now() + (typing ? 600 : 40);
			if (!typing && liveDue && liveDue <= due) { return; }
			clearTimeout(liveTimer);
			liveDue = due;
			liveTimer = setTimeout(nextLive, typing ? 600 : 40);
		}
		function liveDuration(ms) {
			return ms < 1000 ? LIVE_TEXT.milliseconds.replace('{0}', String(Math.max(1, Math.round(ms)))) : ms < 10000 ? LIVE_TEXT.tenths.replace('{0}', (ms / 1000).toFixed(1)) : durationText(ms);
		}
		function livePre(element, value) {
			var pre = element.firstElementChild || element.appendChild(document.createElement('pre'));
			pre.textContent = value;
		}
		function liveTable(element, data) {
			var scroll = element.firstElementChild;
			if (!scroll) {
				scroll = element.appendChild(document.createElement('div'));
				scroll.className = 'live-table-scroll';
				element.appendChild(document.createElement('div')).className = 'live-table-count';
			}
			var table = document.createElement('table');
			var row = function(cells, tag) {
				var tr = table.appendChild(document.createElement('tr'));
				cells.forEach(function(cell, index) {
					var td = tr.appendChild(document.createElement(tag));
					td.textContent = cell;
					if (data.numbers[index]) { td.className = 'live-number'; }
				});
			};
			row(data.columns, 'th');
			data.rows.forEach(function(cells) { row(cells, 'td'); });
			scroll.replaceChildren(table);
			var count = data.rows.length < data.count ? LIVE_TEXT.rows.replace('{0}', String(data.rows.length)).replace('{1}', data.count.toLocaleString('en')) : data.count === 1 ? LIVE_TEXT.oneRow : LIVE_TEXT.allRows.replace('{0}', String(data.count));
			if (data.columns.length < data.columnCount) { count += ', ' + LIVE_TEXT.columns.replace('{0}', String(data.columns.length)).replace('{1}', String(data.columnCount)); }
			scroll.nextElementSibling.textContent = count;
		}
		// A page of HTML in a frame that runs no script, as tall as what it holds, in the colours of the panel
		function liveHtml(element, html) {
			var frame = element.firstElementChild;
			if (!frame) {
				frame = element.appendChild(document.createElement('iframe'));
				frame.setAttribute('sandbox', 'allow-same-origin');
				frame.addEventListener('load', function() {
					// From no height, for a page shorter than the one before
					frame.style.height = '0';
					frame.style.height = (frame.contentDocument.documentElement.scrollHeight + 2) + 'px';
				});
			}
			var style = getComputedStyle(document.body);
			frame.srcdoc = '<style>html { overflow-y: hidden; } body { margin: 0; color: ' + style.color + '; font: ' + style.fontSize + ' ' + style.fontFamily.replace(/</g, '') + '; }</style>' + html;
		}
		// The scripts of ECharts, loaded one after the other the first time a chart needs them
		var liveScripts = {};
		function loadLiveScripts(urls) {
			return urls.reduce(function(before, url) {
				return before.then(function() {
					liveScripts[url] = liveScripts[url] || new Promise(function(resolve, reject) {
						var script = document.createElement('script');
						script.src = url;
						script.onload = resolve;
						script.onerror = function() { delete liveScripts[url]; reject(new Error(url)); };
						document.head.appendChild(script);
					});
					return liveScripts[url];
				});
			}, Promise.resolve());
		}
		// A chart of PollisECharts: drawn once, then given each new option, so that its marks move from one value to the next
		function liveChart(element, output) {
			var spec = JSON.parse(output.data);
			element.liveWanted = spec;
			loadLiveScripts(output.scripts).then(function() {
				if (element.liveWanted !== spec || !element.isConnected) { return; }
				element.style.height = (spec.height || 400) + 'px';
				var dark = document.body.classList.contains('vscode-dark') || document.body.classList.contains('vscode-high-contrast') && !document.body.classList.contains('vscode-high-contrast-light');
				if (!element.liveEChart) {
					element.liveEChart = window.echarts.init(element, dark ? 'dark' : undefined);
					element.liveSize = new ResizeObserver(function() { element.liveEChart.resize(); });
					element.liveSize.observe(element);
				}
				// A log axis that sets no labels shows values from 0.001 to 99,999 as numbers, others as powers of ten, as the Plots pane does
				['xAxis', 'yAxis'].forEach(function(key) {
					[].concat(spec.option[key] || []).forEach(function(axis) {
						if (axis.type === 'log' && !(axis.axisLabel && axis.axisLabel.formatter)) {
							axis.axisLabel = Object.assign(axis.axisLabel || {}, { formatter: function(v) { return Math.abs(v) >= 1e-3 && Math.abs(v) < 1e5 || v === 0 ? v.toLocaleString('en') : v.toExponential(0).replace('+', ''); } });
						}
					});
				});
				element.liveEChart.setOption(Object.assign({ backgroundColor: 'transparent' }, spec.option), { notMerge: true });
			}, function() { livePre(element, LIVE_TEXT.noChart); });
		}
		function forgetLiveOutput(element) {
			if (element.liveEChart) {
				element.liveSize.disconnect();
				element.liveEChart.dispose();
			}
			element.remove();
		}
		var LIVE_DRAW = {
			text: function(element, output) { livePre(element, output.data); },
			printed: function(element, output) { livePre(element, output.data); },
			error: function(element, output) { livePre(element, output.data); },
			elsewhere: function(element) { element.className = 'live-elsewhere hint'; element.textContent = LIVE_TEXT.elsewhere; },
			image: function(element, output) { (element.firstElementChild || element.appendChild(document.createElement('img'))).src = output.data; },
			table: function(element, output) { liveTable(element, output.data); },
			html: function(element, output) { liveHtml(element, output.data); },
			echarts: liveChart,
			// Markdown made into HTML, and cleaned, by Pollis
			markdown: function(element, output) { element.innerHTML = output.data; },
		};
		// The outputs of a run in place of those of the run before: one of the same kind in the same place is changed, not made
		// again, so that a chart moves, a table keeps its place and the page its height
		function drawLive(box, outputs) {
			var body = livePart(box, 'body');
			outputs.forEach(function(output, index) {
				var element = body.children[index];
				if (!element || element.dataset.kind !== output.kind) {
					var made = document.createElement('div');
					made.dataset.kind = output.kind;
					made.className = 'live-' + output.kind;
					body.insertBefore(made, element || null);
					element = made;
				}
				LIVE_DRAW[output.kind](element, output);
			});
			while (body.children.length > outputs.length) { forgetLiveOutput(body.lastElementChild); }
		}
		function takeLiveResult(msg) {
			if (!liveBusy || msg.run !== liveBusy.run) { return; }
			var box = liveBusy.box;
			var stopped = liveBusy.stopped;
			// Stopped by the user: it waits for the next change, not for one made while it ran
			if (stopped) { box.liveRan = liveKey(box); }
			liveBusy = null;
			clearInterval(liveClock);
			// An error in a box that does not use the slider that plays leaves it playing
			if (stopped || !msg.outputs || msg.failed && livePlay && livePlay.boxes.indexOf(box) >= 0) { pauseSlider(); }
			if (!msg.outputs) {
				// No REPL, or one that stopped: nothing more runs by itself
				stepBoxes.forEach(function(b) {
					if (b.live && b.liveStarted) {
						liveStatus(b, msg.reason === 'refused' ? LIVE_TEXT.waiting : LIVE_TEXT.noRepl, false);
						// What it shows is no longer that of the inputs, once they change
						livePart(b, 'body').classList.add('live-old');
					}
					b.liveStarted = false;
				});
				return;
			}
			drawLive(box, msg.outputs.filter(function(output) { return Object.prototype.hasOwnProperty.call(LIVE_DRAW, output.kind); }));
			box.liveRunShown = msg.run;
			liveStatus(box, msg.failed ? stopped ? LIVE_TEXT.stopped : LIVE_TEXT.failed : msg.outputs.length ? LIVE_TEXT.took.replace('{0}', liveDuration(msg.milliseconds)) : LIVE_TEXT.nothing, false);
			nextLive();
		}
		// The formulas of a result, typeset after it is shown, unless another has taken its place
		function takeLiveFormulas(msg) {
			var box = stepBoxes.find(function(b) { return b.entry.key === msg.box; });
			if (!box || box.liveRunShown !== msg.run) { return; }
			var body = livePart(box, 'body');
			msg.results.forEach(function(result) {
				body.querySelectorAll('.wild-math[data-live-formula="' + result.id + '"]').forEach(function(element) { element.innerHTML = result.svg; });
			});
		}
		// Play: the slider that moves, or null, with the time of its last move and what its moves are
		var livePlay = null;
		function sliderStep(slider) { return Number(slider.step) || 1; }
		// Its values, those of a long one some apart: at most a hundred moves, unless the panel gives its pace
		function sliderPlan(slider) {
			var step = sliderStep(slider);
			var count = Math.floor((Number(slider.max) - Number(slider.min)) / step + 1e-9);
			var own = slider.dataset.playInterval;
			var stride = own === undefined ? Math.max(1, Math.ceil(count / 100)) : 1;
			// From one end to the other in about five seconds, but no move sooner than another can be seen, nor later than half a second
			return { step: step, count: count, stride: stride, interval: own === undefined ? Math.min(500, Math.max(50, 5000 / Math.max(1, count / stride))) : Number(own) * 1000 };
		}
		function sliderAt(slider, plan) { return Math.round((Number(slider.value) - Number(slider.min)) / plan.step); }
		function moveSlider(slider, plan, index) {
			slider.value = String(Number((Number(slider.min) + index * plan.step).toPrecision(12)));
			slider.dispatchEvent(new Event('input', { bubbles: true }));
		}
		function pauseSlider() {
			if (!livePlay) { return; }
			clearTimeout(livePlay.timer);
			var button = livePlay.button;
			livePlay = null;
			button.classList.remove('playing');
			button.title = LIVE_TEXT.play;
			button.setAttribute('aria-label', LIVE_TEXT.play);
		}
		function sliderNote(slider, text) {
			var group = slider.closest('.slider-input');
			var note = group.nextElementSibling;
			if (!note || !note.classList.contains('slider-play-note')) {
				if (!text) { return; }
				note = document.createElement('p');
				note.className = 'slider-play-note';
				note.setAttribute('role', 'status');
				group.after(note);
			}
			if (text) { note.textContent = text; } else { note.remove(); }
		}
		function playSlider(button, slider) {
			pauseSlider();
			var plan = sliderPlan(slider);
			// The boxes that the first move changes are those that follow the slider
			var moving = stepBoxes.filter(liveReady).map(function(b) { return { box: b, before: liveKey(b) }; });
			var at = sliderAt(slider, plan);
			moveSlider(slider, plan, at >= plan.count ? 0 : Math.min(plan.count, at + plan.stride));
			moving = moving.filter(function(f) { return liveKey(f.box) !== f.before; });
			if (!moving.length) {
				moveSlider(slider, plan, at);
				sliderNote(slider, LIVE_TEXT.nothingLive);
				return;
			}
			sliderNote(slider, '');
			moving.forEach(function(f) { f.box.liveStarted = true; });
			livePlay = { slider: slider, button: button, plan: plan, boxes: moving.map(function(f) { return f.box; }), moved: Date.now(), timer: 0 };
			button.classList.add('playing');
			button.title = LIVE_TEXT.pause;
			button.setAttribute('aria-label', LIVE_TEXT.pause);
			nextLive();
			livePlay.timer = setTimeout(playOn, plan.interval);
		}
		// The next value, once its time has come and the results of the one before are shown
		function playOn() {
			var play = livePlay;
			if (!play) { return; }
			// Its step or section closed, or the input hidden by another
			if (play.slider.closest('.settings-box').offsetParent === null || play.slider.closest('.scaffold-input').hidden) { pauseSlider(); return; }
			if (liveBusy || nextLiveBox()) {
				nextLive();
				play.timer = setTimeout(playOn, 15);
				return;
			}
			var at = sliderAt(play.slider, play.plan);
			if (at >= play.plan.count && !play.slider.hasAttribute('data-play-repeat')) { pauseSlider(); return; }
			var late = Date.now() - play.moved - play.plan.interval;
			if (late < 0) { play.timer = setTimeout(playOn, -late); return; }
			play.moved = Date.now();
			moveSlider(play.slider, play.plan, at >= play.plan.count ? 0 : Math.min(play.plan.count, at + play.plan.stride));
			nextLive();
			play.timer = setTimeout(playOn, play.plan.interval);
		}
		document.querySelectorAll('.slider-play').forEach(function(button) {
			var slider = button.parentElement.querySelector('input[type=range]');
			button.hidden = false;
			button.addEventListener('click', function() { if (livePlay && livePlay.button === button) { pauseSlider(); } else { playSlider(button, slider); } });
			// Moved by hand, it stays where it is put
			slider.addEventListener('input', function(event) {
				if (!event.isTrusted) { return; }
				sliderNote(slider, '');
				if (livePlay && livePlay.slider === slider) { pauseSlider(); }
			});
		});
		window.addEventListener('message', function(event) {
			var msg = event.data;
			if (!msg) { return; }
			if (msg.command === 'liveResult') { takeLiveResult(msg); }
			if (msg.command === 'liveFormulas') { takeLiveFormulas(msg); }
			// The boxes the user turned Live on or off on this computer, in place of what the panel says
			if (msg.command === 'liveBoxes') {
				stepBoxes.forEach(function(box) { if (typeof msg.boxes[box.entry.key] === 'boolean') { setLive(box, msg.boxes[box.entry.key], false); } });
			}
		});
		stepBoxes.forEach(function(box) {
			if (!livePart(box, 'result')) { return; }
			stepButton(box, 'live').hidden = false;
			livePart(box, 'stop').addEventListener('click', function() {
				if (liveBusy) { liveBusy.stopped = true; }
				vscode.postMessage({ command: 'stopLive' });
			});
			if (box.entry.live) { setLive(box, true, false); }
		});
		document.addEventListener('click', refreshLiveSoon);
`;
}
