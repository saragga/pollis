/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { languageName } from '../common/codeLanguages.js';
import { liveButtonHtml, liveResultHtml, liveResultsCss, liveResultsJs } from './liveResults.js';
import { codeHeadHtml } from './webviewScaffold.js';

/**
 * The inputs and code of the steps of a Time Arrow panel. A step's code is what the later steps need, and its actions
 * are further code of it. Each is a code box as that of Example Code, which its triangle (the Julia REPL), Editor, Jupyter and
 * Pluto send with the code of the steps before it, as `before` (see `withStepsFirst` in model.handler.ts). Code in
 * another language than Julia, of a panel made from a notebook, has before it only the code in its own language.
 * Julia code can be live (liveResults.ts): its result shown under it, made again when an input changes.
 */
export const stepCodeCss = `
		.step-code { margin-top: 12px; }
		/* The buttons of a step, under its introduction, that run a command of Pollis */
		.step-buttons { margin: 8px 0 4px; }
		.step-code .code-edit { border-radius: 6px; }
		.step-code.editing .code-edit-wrap { display: block; }
		.step-code.customised .code-custom-tag { display: inline-block; }
		.step-code.editing .code-preview { display: none; }
		.step-code .code-preview-wrapper { margin-bottom: 8px; }
		.scaffold-dropdown .dropdown-item.disabled { opacity: 0.45; cursor: default; }
		.step-pane[hidden], h3.step-part[hidden] { display: none; }
		/* A state of a step that the inputs decide, beside its title: in our yellow's outline */
		.step-badge { font-size: 11px; font-weight: 600; padding: 1px 9px; border-radius: 10px; color: #e8a33d; box-shadow: inset 0 0 0 1px #e8a33d; white-space: nowrap; }
		body.vscode-light .step-badge { color: #a8650d; box-shadow: inset 0 0 0 1px #a8650d; }
		.step-badge[hidden] { display: none; }
${liveResultsCss}`;

/** A text as the value of an attribute. */
function attribute(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/** What the box of code in a language does with it: its triangle, when it runs from the page, and its buttons on the right. */
interface ICodeBoxActions {
	readonly run?: { readonly act: string; readonly tip: string };
	readonly buttons: readonly { readonly act: string; readonly label: string; readonly tip: string }[];
}

/**
 * The actions of a box of code: Julia runs in the Julia REPL and SQL in the DuckDB REPL, each after the code before it
 * in its language that has not run there; code in another language is copied, or opened in its language.
 */
function codeBoxActions(language: string | undefined): ICodeBoxActions {
	const editor = localize('scaffoldSteps.editor', "Editor");
	const notebook = localize('scaffoldSteps.notebook', "Jupyter");
	if (!language) {
		return {
			run: { act: 'juliaRepl', tip: localize('scaffoldSteps.replTip', "Run the code in the Julia REPL, after the steps before it that have not run there as they are now") },
			buttons: [
				{ act: 'newFile', label: editor, tip: localize('scaffoldSteps.editorTip', "Send the code to a new file in the editor, after that of the steps before it") },
				{ act: 'notebook', label: notebook, tip: localize('scaffoldSteps.notebookTip', "Send the code to a Jupyter notebook, after that of the steps before it") },
				{ act: 'pluto', label: localize('scaffoldSteps.pluto', "Pluto"), tip: localize('scaffoldSteps.plutoTip', "Send the code to a Pluto notebook, after that of the steps before it") },
			],
		};
	}
	if (language === 'sql') {
		return {
			run: { act: 'duckdbRepl', tip: localize('scaffoldSteps.duckdbTip', "Run the query in the DuckDB REPL, after the queries before it that have not run there as they are now") },
			buttons: [
				{ act: 'newFile', label: editor, tip: localize('scaffoldSteps.sqlEditorTip', "Open the query in a new SQL file, after the queries before it") },
				{ act: 'notebook', label: notebook, tip: localize('scaffoldSteps.sqlNotebookTip', "Open the query in a notebook run by DuckDB SQL (Pollis), after the queries before it") },
			],
		};
	}
	const name = languageName(language);
	return {
		buttons: [
			{ act: 'copy', label: localize('scaffoldSteps.copy', "Copy"), tip: localize('scaffoldSteps.copyTip', "Copy the code") },
			{ act: 'newFile', label: editor, tip: localize('scaffoldSteps.languageEditorTip', "Open the code in a new {0} file, after the {0} code before it", name) },
			{ act: 'notebook', label: notebook, tip: localize('scaffoldSteps.languageNotebookTip', "Open the code in a new {0} notebook, after the {0} code before it; running it needs a kernel of {0} on this computer", name) },
		],
	};
}

/**
 * The HTML of a code box of a step, its code in `language`, when that is not Julia. `key`, `titleHtml` and `descHtml`
 * are escaped by the caller.
 */
export function stepCodeBoxHtml(key: string, titleHtml: string, descHtml: string, language?: string): string {
	const text = {
		customised: localize('scaffoldSteps.customised', "Customised"),
		customisedTip: localize('scaffoldSteps.customisedTip', "Your saved version of this code. Restore Default brings back the original."),
		editing: localize('scaffoldSteps.editing', "Editing"),
		edit: localize('scaffoldSteps.edit', "Edit"),
		editTip: localize('scaffoldSteps.editTip', "Edit this code and keep your version"),
		wrap: localize('scaffoldSteps.wrap', "Wrap"),
		wrapTip: localize('scaffoldSteps.wrapTip', "Wrap long lines at the width of the box"),
		restore: localize('scaffoldSteps.restore', "Restore Default"),
		restoreTip: localize('scaffoldSteps.restoreTip', "Move your version to the Trash and bring back the original code"),
		save: localize('scaffoldSteps.save', "Save"),
		cancel: localize('scaffoldSteps.cancel', "Cancel"),
	};
	const { run, buttons } = codeBoxActions(language);
	const languageTag = language ? `<span class="code-language-tag">${attribute(languageName(language))}</span>` : '';
	const customisedTag = `<span class="code-custom-tag" title="${text.customisedTip}">${text.customised}</span>`;
	return `<div class="step-code" data-step-code="${key}">
${descHtml ? `\t\t\t<p class="hint">${descHtml}</p>\n` : ''}			<div class="code-preview-wrapper"${language === 'sql' ? ' data-repl="duckdb"' : ''}>
				${codeHeadHtml(titleHtml, run ? `data-step-act="${run.act}"` : '', run ? attribute(run.tip) : '', languageTag + customisedTag)}
				<div class="code-preview"${language ? ` data-language="${attribute(language)}"` : ''}></div>
				<div class="code-edit-wrap">
					<textarea class="code-edit" id="step-edit-${key}" spellcheck="false" aria-label="${text.edit}"></textarea>
					<span class="code-edit-label">${text.editing}</span>
				</div>
				<div class="code-btn-bar code-btn-bar-bottom code-btn-bar-split">
					<span class="code-btn-group">
						<button class="code-action-btn" data-step-act="edit" title="${text.editTip}">${text.edit}</button>
						<button class="code-action-btn wrap-btn" data-step-act="wrap" aria-pressed="false" title="${text.wrapTip}">${text.wrap}</button>
${language ? '' : `\t\t\t\t\t\t${liveButtonHtml()}\n`}						<button class="code-action-btn" data-step-act="restore" title="${text.restoreTip}" hidden>${text.restore}</button>
						<button class="code-action-btn" data-step-act="save" hidden>${text.save}</button>
						<button class="code-action-btn" data-step-act="cancel" hidden>${text.cancel}</button>
					</span>
					<span class="code-btn-group">
${buttons.map(button => `\t\t\t\t\t\t<button class="code-action-btn" data-step-act="${button.act}" title="${attribute(button.tip)}">${button.label}</button>`).join('\n')}
					</span>
				</div>
			</div>
			<div class="panel-run-note" hidden></div>${language ? '' : `\n\t\t\t${liveResultHtml()}`}
		</div>`;
}

/** What a Next Step of such a panel sends with its code, in place of Example Code: the code of every step. */
export const stepSetupJs = `before: stepsBefore(Infinity), box: 'panel', name: 'this Next Step'`;

/**
 * The script of the code boxes, inside that of the scaffold, whose functions it uses. It needs `STEP_CODE`, one entry a
 * box in the order of the page: `key`, `step` (its place among the steps and sub-steps), `label` (its number, 3 or 2.1),
 * `own` (the step's own code, not an action), `group` (the row of a Minimal panel whose steps it is among, or empty for
 * those of the panel), `needs` (the places of the steps that run before it, or null for all those before it), `name`
 * (what Julia calls it), `when`, `sets` (the route of a sub-step, `id=value`, or empty), `alone` (a step that runs only
 * when it is run, never first for a later one), `firstFor` (the places of the later steps that run it first all the
 * same), `optional` (not run by the flowchart's Run when its step is not chosen, unless `always`, as later steps
 * need it), `runWhen` (conditions, one of which must hold for it to run first or with Run; none, always), `with` (the
 * choice it needs, a switch under its step in the flowchart, or empty), `language` (that of its code, when it is not
 * Julia) and `code`, a function that gives its lines as
 * the scaffold's `codeLine` does. With `named`, the notes name the steps by their labels, the titles of a
 * Wild panel's sections and cards, not by numbers. With `live`, the boxes of Julia code have the button Live, on when
 * the page opens for those whose entry says `live`.
 */
export function stepCodeJs(named = false, live = false): string {
	// `</` cannot end the script element from inside a JSON text
	const text = JSON.stringify({
		restore: localize('scaffoldSteps.restore', "Restore Default"),
		confirm: localize('scaffoldSteps.confirm', "Confirm Restore"),
		...(named ? {
			oneRuns: localize('scaffoldSteps.namedOneRuns', "Running the code of \u201c{0}\u201d first, so that this code can use its results."),
			manyRun: localize('scaffoldSteps.namedManyRun', "Running the code from \u201c{0}\u201d to \u201c{1}\u201d first, so that this code can use its results."),
			oneFirst: localize('scaffoldSteps.namedOneFirst', "The code of \u201c{0}\u201d comes first, so that this code can use its results."),
			manyFirst: localize('scaffoldSteps.namedManyFirst', "The code from \u201c{0}\u201d to \u201c{1}\u201d comes first, so that this code can use its results."),
		} : {
			oneRuns: localize('scaffoldSteps.oneRuns', "Running Step {0} first, so that this code can use its results."),
			manyRun: localize('scaffoldSteps.manyRun', "Running Steps {0} to {1} first, so that this code can use their results."),
			oneFirst: localize('scaffoldSteps.oneFirst', "Step {0} comes first, so that this code can use its results."),
			manyFirst: localize('scaffoldSteps.manyFirst', "Steps {0} to {1} come first, so that this code can use their results."),
		}),
		queriesRun: localize('scaffoldSteps.queriesRun', "Running the queries before it that have not run first, so that this query can use their results."),
		queriesFirst: localize('scaffoldSteps.queriesFirst', "The queries before it come first, so that this query can use their results."),
		scatteredRun: localize('scaffoldSteps.scatteredRun', "Running {0} other pieces of code first, so that this code can use their results."),
		scatteredFirst: localize('scaffoldSteps.scatteredFirst', "{0} other pieces of code come first, so that this code can use their results."),
		otherRun: localize('scaffoldSteps.otherRun', "Running another piece of code first, so that this code can use its results."),
		otherFirst: localize('scaffoldSteps.otherFirst', "Another piece of code comes first, so that this code can use its results."),
		languageFirst: localize('scaffoldSteps.languageFirst', "The code before it in its language comes first, so that this code can use its results."),
		copy: localize('scaffoldSteps.copy', "Copy"),
		copied: localize('scaffoldSteps.copied', "Copied"),
	}).replace(/</g, '\\u003c');
	return `
		var STEP_TEXT = ${text};
		var stepBoxes = STEP_CODE.map(function(entry) {
			var root = document.querySelector('.step-code[data-step-code="' + entry.key + '"]');
			var title = root && root.querySelector('.code-title-text');
			return { entry: entry, root: root, wrapper: root && root.querySelector('.code-preview-wrapper'), title: title ? title.textContent : '', shown: null, original: '', editing: false, timer: null };
		}).filter(function(box) { return box.root; });
		// Whether the code runs in another order than that of the page, as in a panel made from a Pluto notebook
		var codeScattered = STEP_CODE.some(function(entry) { return entry.order !== entry.step; });
		// The code of a step's box, as its triangle sends it, for the mark of code run
		codeBoxSources.push(function(wrapper) {
			var box = stepBoxes.find(function(b) { return b.wrapper === wrapper; });
			return box ? box.shown || '' : undefined;
		});
		// The title of a step's code: the user's, else the step's own
		function stepTitle(box) {
			return typeof customStepTitles[box.entry.key] === 'string' ? customStepTitles[box.entry.key] : box.title;
		}
		function plainCode(html) {
			var holder = document.createElement('div');
			holder.innerHTML = html;
			return Array.from(holder.querySelectorAll('.code-line, .code-blank')).map(function(l) { return l.textContent || ''; }).join('\\n');
		}
		function currentStepCode(entry) {
			var custom = customSteps[entry.key];
			return typeof custom === 'string' ? custom : plainCode(entry.code());
		}
		// The code of the steps that run before the place order, in the order in which they run, that of the page unless the
		// steps say otherwise (runOrder): those of the panel, or of a row of a Minimal panel; only the steps placed in needs, for a step that names those it needs; of sub-steps that are alternatives,
		// only those of the route chosen; never a step that runs alone, only when it is run (an optional step most skip),
		// unless it runs first for the step whose box is run, owner; nor one that has nothing to work on yet (runWhen); and
		// only those in its language, Julia unless one is given
		function runsNow(entry) {
			return !entry.runWhen.length || entry.runWhen.some(function(when) { return whenHolds({ dataset: { when: when } }); });
		}
		function entriesBefore(order, group, needs, owner, language) {
			return STEP_CODE.filter(function(entry) {
				return entry.own && (entry.language || '') === (language || '') && (!entry.alone || entry.firstFor.indexOf(owner) >= 0) && runsNow(entry) && entry.order < order && (entry.group || '') === (group || '') && (!needs || needs.indexOf(entry.step) >= 0)
					&& (!entry.sets || whenHolds({ dataset: { when: entry.sets } })) && (!entry.when || whenHolds({ dataset: { when: entry.when } }));
			}).sort(function(a, b) { return a.order - b.order; });
		}
		function stepOf(entry) { return { step: entry.label || entry.step, code: currentStepCode(entry) }; }
		function stepsBefore(order, group, needs, owner, language) { return entriesBefore(order, group, needs, owner, language).map(stepOf); }
		// Running a sub-step of a route chooses the route, for the steps after it and their views
		function chooseRoute(entry) {
			var m = entry.sets && /^([\w-]+)=(.*)$/.exec(entry.sets);
			var route = m && document.getElementById('in-' + m[1]);
			if (!route || route.value === m[2]) { return; }
			route.value = m[2];
			onInputsChanged();
		}
		function stepButton(box, act) { return box.root.querySelector('[data-step-act="' + act + '"]'); }
		function showStepState(box) {
			var custom = typeof customSteps[box.entry.key] === 'string';
			box.root.classList.toggle('customised', custom);
			box.root.classList.toggle('editing', box.editing);
			showCodeTitle(box.wrapper, stepTitle(box));
			['edit', 'wrap'].forEach(function(act) { stepButton(box, act).hidden = box.editing; });
			['save', 'cancel'].forEach(function(act) { stepButton(box, act).hidden = !box.editing; });
			stepButton(box, 'restore').hidden = box.editing || !(custom || typeof customStepTitles[box.entry.key] === 'string');
			['live', 'juliaRepl', 'duckdbRepl', 'copy', 'newFile', 'notebook', 'pluto'].forEach(function(act) {
				var button = stepButton(box, act);
				if (button) { button.disabled = box.editing; }
			});
		}
		// The steps and sub-steps the inputs leave off the page hidden, their boxes in the flowchart greyed, and the heading
		// of a part hidden when none of its steps is shown
		function refreshStepPanes() {
			document.querySelectorAll('[data-step-when]').forEach(function(el) {
				var shown = whenHolds({ dataset: { when: el.dataset.stepWhen } });
				// An element of the flowchart's SVG has no hidden property: the attribute, which the flowchart's styles honour;
				// a step's box and its arrows are greyed instead
				if (el.classList.contains('flow-box') || el.classList.contains('flow-fade')) { el.classList.toggle('flow-off', !shown); } else { el.toggleAttribute('hidden', !shown); }
			});
			// A step chosen for Run while a condition holds (chosenWhen): chosen, or left out as any step not chosen, as the
			// condition turns, a click choosing it or leaving it out in between
			document.querySelectorAll('.steps-flow .flow-box[data-chosen-when]').forEach(function(el) {
				var held = whenHolds({ dataset: { when: el.dataset.chosenWhen } });
				if (el.dataset.chosenHeld === String(held)) { return; }
				el.dataset.chosenHeld = String(held);
				el.classList.toggle('flow-chosen', held);
				el.setAttribute('aria-checked', String(held));
				if (typeof chosenSteps === 'object') {
					chosenSteps[el.dataset.number] = held;
					refreshRunAll();
				}
			});
			// A line of the flowchart around steps the inputs leave out, drawn while they do
			document.querySelectorAll('[data-step-unless]').forEach(function(el) {
				el.toggleAttribute('hidden', whenHolds({ dataset: { when: el.dataset.stepUnless } }));
			});
			document.querySelectorAll('h3.step-part').forEach(function(heading) {
				var shown = false;
				for (var next = heading.nextElementSibling; next && !next.matches('h3.step-part'); next = next.nextElementSibling) {
					if (next.classList.contains('step-pane') && !next.hidden) { shown = true; }
				}
				heading.hidden = !shown;
			});
		}
		// Only the boxes whose code changed are drawn and coloured again
		function refreshStepCode() {
			refreshStepPanes();
			stepBoxes.forEach(function(box) {
				if (box.editing) { return; }
				box.root.hidden = !whenHolds({ dataset: { when: box.entry.when } });
				box.original = plainCode(box.entry.code());
				var code = currentStepCode(box.entry);
				showStepState(box);
				if (code === box.shown) { return; }
				box.shown = code;
				box.root.querySelector('.code-preview').innerHTML = code.split('\\n').map(function(l) { return l ? line(esc(l)) : blank(); }).join('');
				vscode.postMessage({ command: 'colorize', code: code, target: 'step:' + box.entry.key, language: box.entry.language });
			});
${live ? '\t\t\trefreshLiveSoon();\n' : ''}		}
		function resetStepRestore(box) {
			clearTimeout(box.timer);
			box.timer = null;
			stepButton(box, 'restore').textContent = STEP_TEXT.restore;
		}
		function editStep(box, on) {
			box.editing = on;
			resetStepRestore(box);
			showStepState(box);
			editCodeTitle(box.wrapper, on, stepTitle(box));
			if (on) { openCodeEdit(box.root.querySelector('.code-edit'), box.shown); } else { refreshStepCode(); }
		}
		function saveStep(box) {
			var key = box.entry.key;
			var code = box.root.querySelector('.code-edit').value.replace(/\\s+$/, '');
			var title = editedCodeTitle(box.wrapper, box.title);
			if (title === null) { delete customStepTitles[key]; } else { customStepTitles[key] = title; }
			var ownCode = box.original.replace(/\\s+$/, '');
			var version = savedVersion(code, ownCode, title);
			if (code && code !== ownCode) { customSteps[key] = code; } else { delete customSteps[key]; }
			// Saving the original (or nothing) with the step's own title is the same as restoring the default
			vscode.postMessage(version === null ? { command: 'restoreExample', step: key } : { command: 'saveExample', step: key, code: version });
			editStep(box, false);
		}
		function restoreStep(box) {
			var button = stepButton(box, 'restore');
			if (!box.timer) {
				button.textContent = STEP_TEXT.confirm;
				box.timer = setTimeout(function() { resetStepRestore(box); }, 4000);
				return;
			}
			resetStepRestore(box);
			delete customSteps[box.entry.key];
			delete customStepTitles[box.entry.key];
			vscode.postMessage({ command: 'restoreExample', step: box.entry.key });
			refreshStepCode();
		}
		stepBoxes.forEach(function(box) {
			wireCodeEdit(box.root.querySelector('.code-edit'));
			box.root.addEventListener('click', function(event) {
				var button = event.target.closest('[data-step-act]');
				if (!button || button.disabled) { return; }
				var act = button.dataset.stepAct;
				if (act === 'edit' || act === 'cancel') {
					editStep(box, act === 'edit');
				} else if (act === 'save') {
					saveStep(box);
				} else if (act === 'restore') {
					restoreStep(box);
				} else if (act === 'wrap') {
					setCodeWrap(!wrapCode, true);
${live ? `				} else if (act === 'live') {
					setLive(box, !box.live, true);
				} else if (act === 'juliaRepl' && box.live) {
					runLiveNow(box);
` : ''}				} else if (act === 'copy') {
					navigator.clipboard.writeText(box.shown || '').then(function() {
						button.textContent = STEP_TEXT.copied;
						setTimeout(function() { button.textContent = STEP_TEXT.copy; }, 1500);
					});
				} else {
					chooseRoute(box.entry);
					vscode.postMessage({
						command: 'runCode', target: act, code: box.shown, box: box.entry.key, stepCode: box.entry.own,
						// An action uses the code of its own step too
						before: stepsBefore(box.entry.own ? box.entry.order : box.entry.order + 1, box.entry.group, box.entry.needs, box.entry.step, box.entry.language), name: box.entry.name, language: box.entry.language, scattered: codeScattered,
					});
				}
			});
		});
		function showStepsNote(msg) {
			var box = stepBoxes.find(function(b) { return b.entry.key === msg.box; });
			var note = msg.box === 'panel' ? document.getElementById('panel-run-note') : box && box.root.querySelector('.panel-run-note');
			if (!note) { return; }
			var one = msg.from === msg.to;
			var runs = msg.target === 'juliaRepl';
			var template = runs ? (one ? STEP_TEXT.oneRuns : STEP_TEXT.manyRun) : (one ? STEP_TEXT.oneFirst : STEP_TEXT.manyFirst);
			var language = box && box.entry.language;
			// Pieces of code are counted, not named, when they run in another order than that of the page, or are in the section of this one
			var counted = (codeScattered && msg.count > 1) || (one && !!box && msg.from === box.entry.name);
			if (counted) { template = msg.count > 1 ? (runs ? STEP_TEXT.scatteredRun : STEP_TEXT.scatteredFirst) : (runs ? STEP_TEXT.otherRun : STEP_TEXT.otherFirst); }
			if (language) { template = language !== 'sql' ? STEP_TEXT.languageFirst : msg.target === 'duckdbRepl' ? STEP_TEXT.queriesRun : STEP_TEXT.queriesFirst; }
			note.textContent = template.replace('{0}', counted ? msg.count : msg.from).replace('{1}', msg.to);
			note.hidden = false;
			clearTimeout(note.hideTimer);
			note.hideTimer = setTimeout(function() { note.hidden = true; }, 6000);
		}
		// A table's link to a step (Pollis.step_links): the field takes the value, and the step's code runs in the Julia
		// REPL as its button runs it, after the steps before it that have not run
		function runStepWith(input, value) {
			var field = document.getElementById('in-' + input);
			var box = null;
			for (var node = field && field.parentElement; node && !box; node = node.parentElement) {
				var root = node.querySelector('.step-code');
				box = root ? stepBoxes.find(function(b) { return b.root === root; }) || null : null;
			}
			if (!box || box.editing) { return; }
			field.value = value;
			noteChosen(field);
			onInputsChanged();
			stepButton(box, 'juliaRepl').click();
		}
		// Run of the flowchart: the steps chosen on it, a click on a box choosing a step or leaving it out, those the
		// flowchart marks chosen at first. Of a chosen step, every sub-step that has something to work on (runWhen), the optional ones and those that
		// run only when run included, and those that need a choice (with) while its switch is on; of a step not chosen
		// before the last chosen, the sub-steps later steps need (not optional, or always), which run only when they have
		// not run as they are now. Each in order, after those before it that have not run as they are now
		var chosenSteps = {};
		var switchedOn = {};
		document.querySelectorAll('.steps-flow .flow-choosable').forEach(function(flowBox) { chosenSteps[flowBox.dataset.number] = flowBox.classList.contains('flow-chosen'); });
		function stepNumberOf(entry) { return Number(String(entry.label).split('.')[0]); }
		function lastChosen() {
			return Math.max.apply(null, [0].concat(Object.keys(chosenSteps).filter(function(number) { return chosenSteps[number]; }).map(Number)));
		}
		function runAllTakes(entry, last, chosen) {
			if (!runsNow(entry) || entry.language) { return false; }
			if (chosen) { return !entry.with || !!switchedOn[entry.with]; }
			return stepNumberOf(entry) < last && !entry.with && (!entry.optional || entry.always);
		}
		function stepBoxesOnPage() {
			return stepBoxes.filter(function(b) {
				return b.entry.own && !b.entry.group && !b.root.hidden && (!b.entry.sets || whenHolds({ dataset: { when: b.entry.sets } }));
			}).sort(function(a, b) { return a.entry.order - b.entry.order; });
		}
		function runAllBoxes() {
			var last = lastChosen();
			return stepBoxesOnPage().filter(function(b) { return runAllTakes(b.entry, last, !!chosenSteps[stepNumberOf(b.entry)]); });
		}
		function runAllSteps() {
			var boxes = runAllBoxes();
			var last = boxes.pop();
			if (!last || last.editing) { return; }
			chooseRoute(last.entry);
			var before = boxes.map(function(b) { return { step: b.entry.label || b.entry.step, code: currentStepCode(b.entry) }; });
			vscode.postMessage({ command: 'runCode', target: 'juliaRepl', code: last.shown, box: last.entry.key, stepCode: true, before: before, name: last.entry.name, scattered: codeScattered });
		}
		// A click on a step's box chooses it for Run, or leaves it out: outlined in blue while chosen, and its switch shown
		function chooseStep(flowBox) {
			var number = flowBox.dataset.number;
			chosenSteps[number] = !chosenSteps[number];
			flowBox.classList.toggle('flow-chosen', chosenSteps[number]);
			flowBox.setAttribute('aria-checked', String(chosenSteps[number]));
			document.querySelectorAll('.steps-flow .flow-switch[data-number="' + number + '"]').forEach(function(toggle) { toggle.toggleAttribute('hidden', !chosenSteps[number]); });
			refreshRunAll();
		}
		document.querySelectorAll('.steps-flow .flow-choosable').forEach(function(flowBox) {
			flowBox.addEventListener('click', function() { chooseStep(flowBox); });
			flowBox.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); chooseStep(flowBox); }
			});
		});
		// The switch under a chosen step, as Vision-Language Models under Step 3 of Compare Text Recognition Systems: its sub-steps that need it run only while on
		function flipSwitch(toggle) {
			var name = toggle.dataset.with;
			switchedOn[name] = !switchedOn[name];
			document.querySelectorAll('.steps-flow .flow-switch').forEach(function(other) {
				if (other.dataset.with === name) {
					other.classList.toggle('on', switchedOn[name]);
					other.setAttribute('aria-checked', String(switchedOn[name]));
				}
			});
			refreshRunAll();
		}
		document.querySelectorAll('.steps-flow .flow-switch').forEach(function(toggle) {
			toggle.toggleAttribute('hidden', !chosenSteps[toggle.dataset.number]);
			toggle.addEventListener('click', function() { flipSwitch(toggle); });
			toggle.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flipSwitch(toggle); }
			});
		});
		// In Run, after its label, the numbers of the steps chosen that have something to run on the page
		function refreshRunNumbers(boxes) {
			var label = document.querySelector('.steps-flow .flow-run-text');
			var group = document.querySelector('.steps-flow .flow-run-numbers');
			if (!label || !group) { return; }
			var shown = {};
			boxes.forEach(function(b) { if (chosenSteps[stepNumberOf(b.entry)]) { shown[stepNumberOf(b.entry)] = true; } });
			var place = 0;
			group.setAttribute('transform', 'translate(' + (Number(label.getAttribute('x')) + (label.getComputedTextLength() || label.textContent.length * 6.5) + 10) + ' ' + (Number(label.getAttribute('y')) - 4) + ')');
			group.querySelectorAll('.flow-run-number').forEach(function(mark) {
				var on = !!shown[mark.dataset.number];
				mark.toggleAttribute('hidden', !on);
				if (on) { mark.setAttribute('transform', 'translate(' + (place++ * 13) + ' 0)'); }
			});
		}
		// Its icon as a code box's triangle: an outline until every step it runs has run without an error, then filled;
		// red when one stopped; turning while one runs; dimmed while the last step's code is being edited
		function refreshRunAll() {
			var button = document.querySelector('.steps-flow .flow-run');
			if (!button) { return; }
			var boxes = runAllBoxes();
			var last = boxes[boxes.length - 1];
			var states = boxes.map(function(b) { return runStateOf(b.shown, 'julia'); });
			// Running while a step runs, or waits in the Julia REPL for the code before it (the packages installed first)
			var running = states.find(function(state) { return state.kind === 'running'; }) || states.find(function(state) { return state.kind === 'waiting'; });
			var stopped = states.find(function(state) { return state.kind === 'failed' || state.kind === 'stopped'; });
			var ran = states.length > 0 && states.every(function(state) { return state.kind === 'ran'; });
			var said = running || stopped || (ran ? states.reduce(function(latest, state) { return state.time > latest.time ? state : latest; }) : null);
			button.classList.toggle('running', !!running);
			button.classList.toggle('failed', !running && !!stopped);
			button.classList.toggle('ran', !running && !stopped && ran);
			button.classList.toggle('disabled', !last || last.editing);
			var title = button.querySelector('title');
			var text = said ? RUN_STATE_TEXT.julia[said.kind].replace('{0}', new Date(said.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) : '';
			title.textContent = button.dataset.runTitle + (text ? '\\n' + text : '');
			button.setAttribute('aria-label', title.textContent);
			refreshRunNumbers(boxes);
			refreshFlowSteps(boxes);
		}
		// Under each step of the flowchart its sub-steps, each marked as its code box's triangle is: ticked once run without
		// an error, turning while it runs, crossed when it stopped, greyed when Run does not run it; a step's outline green
		// once all it would run when chosen has run, red when one stopped; the end's, green once all Run runs has run, red
		// when a step stopped
		var flowTimer = 0;
		// Clear Timings: the times of runs started before it are not shown; the host keeps it while Pollis runs
		var timingsFrom = 0;
		// Whether a sub-step shows a time, and whether one runs, as the flowchart was last drawn, for Save Timings and Clear
		// Timings to say when they have nothing to do; and the timer that takes their note away
		var timingsShown = false;
		var timingsRunning = false;
		var timingNoteTimer = 0;
		// The time a sub-step's code took, or has taken so far, in milliseconds, when its run started after Clear Timings
		function shownTook(state) {
			return state.took === null || (timingsFrom && (state.started === null || state.started < timingsFrom)) ? null : state.took;
		}
		function refreshFlowSteps(boxes) {
			var stateOf = function(box) { return runStateOf(box.shown, 'julia').kind; };
			var stopped = function(kind) { return kind === 'failed' || kind === 'stopped'; };
			var svg = document.querySelector('.steps-flow svg');
			var lineHeight = svg ? Number(svg.dataset.line) : 0;
			var columns = {};
			var running = false;
			var timed = false;
			// A switch under a step moves its sub-steps down while it shows
			document.querySelectorAll('.steps-flow .flow-switch:not([hidden])').forEach(function(toggle) {
				var item = document.querySelector('.steps-flow .flow-sub[data-column="' + toggle.dataset.column + '"]');
				if (item) { columns[toggle.dataset.column] = Number(item.dataset.y) + Number(svg.dataset.switchHeight); }
			});
			document.querySelectorAll('.steps-flow .flow-sub').forEach(function(item) {
				var box = stepBoxes.find(function(b) { return b.entry.own && b.entry.key === item.dataset.substep; });
				var state = box ? runStateOf(box.shown, 'julia') : { kind: 'notRun', took: null };
				var kind = state.kind;
				item.classList.toggle('sub-off', !box || boxes.indexOf(box) < 0);
				item.classList.toggle('sub-ran', kind === 'ran');
				item.classList.toggle('sub-running', kind === 'running');
				item.classList.toggle('sub-failed', stopped(kind));
				running = running || kind === 'running';
				// The time it took, or has taken so far while it runs, on a line of its own
				var time = item.querySelector('.flow-sub-time');
				var ms = shownTook(state);
				var took = ms === null ? '' : kind === 'running' ? svg.dataset.soFar.replace('{0}', durationText(ms)) : durationText(ms);
				time.textContent = took;
				timed = timed || !!took;
				// One under another, those the inputs leave out taking no room
				var column = item.dataset.column;
				var top = columns[column] === undefined ? Number(item.dataset.y) : columns[column];
				item.setAttribute('transform', 'translate(0 ' + (top - Number(item.dataset.y)) + ')');
				if (!item.hasAttribute('hidden')) { columns[column] = top + Number(item.dataset.height) + (took ? lineHeight : 0); }
			});
			// The flowchart as tall as its longest list, or as Save Timings, Clear Timings and their note under Run
			if (svg) {
				var height = Math.max.apply(null, [Number(svg.dataset.baseHeight)].concat(Object.keys(columns).map(function(column) { return columns[column] + 6; })));
				var box = svg.getAttribute('viewBox').split(' ');
				svg.setAttribute('viewBox', box[0] + ' ' + box[1] + ' ' + box[2] + ' ' + height);
				svg.setAttribute('height', String(height));
			}
			// The time so far, again each second while a sub-step runs
			clearTimeout(flowTimer);
			if (running) { flowTimer = setTimeout(refreshRunAll, 1000); }
			timingsShown = timed;
			timingsRunning = running;
			// A step chosen by what Run runs of it; one not chosen by what Run would run of it if it were
			var onPage = stepBoxesOnPage();
			var last = lastChosen();
			document.querySelectorAll('.steps-flow .flow-box[data-keys]').forEach(function(flowBox) {
				var keys = flowBox.dataset.keys.split(' ');
				var own = chosenSteps[flowBox.dataset.number] ? boxes : onPage.filter(function(b) { return runAllTakes(b.entry, last, true); });
				var kinds = own.filter(function(b) { return keys.indexOf(b.entry.key) >= 0; }).map(stateOf);
				flowBox.classList.toggle('flow-failed', kinds.some(stopped));
				flowBox.classList.toggle('flow-ran', kinds.length > 0 && kinds.every(function(kind) { return kind === 'ran'; }));
			});
			var end = document.querySelector('.steps-flow .flow-end-pill');
			if (end) {
				var kinds = boxes.map(stateOf);
				end.classList.toggle('flow-failed', kinds.some(stopped));
				end.classList.toggle('flow-ran', kinds.length > 0 && kinds.every(function(kind) { return kind === 'ran'; }));
			}
		}
		runStateViews.push(refreshRunAll);
		// Save Timings: each sub-step under its number and title, with the seconds it took as shown, or none; and which
		// run of their code in the Julia session the times are of, 1 for the first, which holds the compilation
		// A click with nothing to do: no sub-step shows a time yet, or, for Save Timings, one still runs; its note, under the
		// links, says why, for a few seconds
		function showTimingNote(kind) {
			var note = document.querySelector('.steps-flow .flow-timing-note');
			if (!note) { return; }
			var x = note.getAttribute('x');
			note.textContent = '';
			(note.dataset[kind] || '').split('\\n').forEach(function(line, index) {
				var tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
				tspan.setAttribute('x', x);
				tspan.setAttribute('dy', index ? '12' : '0');
				tspan.textContent = line;
				note.appendChild(tspan);
			});
			clearTimeout(timingNoteTimer);
			timingNoteTimer = setTimeout(function() { note.textContent = ''; }, 5000);
		}
		function timingAction(link) {
			if (!timingsShown) {
				showTimingNote(link.dataset.timing === 'clear' ? 'clear' : 'save');
				return;
			}
			if (link.dataset.timing === 'save' && timingsRunning) {
				showTimingNote('running');
				return;
			}
			clearTimeout(timingNoteTimer);
			var shownNote = document.querySelector('.steps-flow .flow-timing-note');
			if (shownNote) { shownNote.textContent = ''; }
			if (link.dataset.timing === 'clear') {
				timingsFrom = Date.now();
				vscode.postMessage({ command: 'clearTimings', time: timingsFrom });
				refreshRunAll();
				return;
			}
			var rounds = [];
			var times = Array.prototype.map.call(document.querySelectorAll('.steps-flow .flow-sub'), function(item) {
				var box = stepBoxes.find(function(b) { return b.entry.own && b.entry.key === item.dataset.substep; });
				var state = box ? runStateOf(box.shown, 'julia') : null;
				var ms = state && state.kind === 'ran' ? shownTook(state) : null;
				if (ms !== null && state.round && rounds.indexOf(state.round) < 0) { rounds.push(state.round); }
				return { step: item.dataset.label, seconds: ms === null ? null : ms / 1000 };
			});
			rounds.sort(function(a, b) { return a - b; });
			vscode.postMessage({ command: 'saveTimings', times: times, run: rounds.join(', ') });
		}
		document.querySelectorAll('.steps-flow .flow-timing').forEach(function(link) {
			link.addEventListener('click', function() { timingAction(link); });
			link.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); timingAction(link); }
			});
		});
		document.querySelectorAll('.steps-flow .flow-run').forEach(function(button) {
			button.addEventListener('click', runAllSteps);
			button.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); runAllSteps(); }
			});
		});
		// Open as Notebook and Open as Slides, on a Time Arrow panel: the steps and sub-steps the inputs leave on the page, in
		// its order, each with its own code as its box shows it (the user's version where there is one), or none; a step
		// closed counts, a sub-step of a route not chosen does not
		var shownSteps = function() {
			var onPage = stepBoxesOnPage();
			var boxOf = function(boxes, pane) { return boxes.find(function(b) { return b.entry.own && b.root.closest('.step-pane') === pane; }); };
			var panes = Array.from(document.querySelectorAll('.step-pane')).filter(function(pane) {
				return !pane.closest('[hidden]') && (!boxOf(stepBoxes, pane) || !!boxOf(onPage, pane));
			});
			return panes.map(function(pane) {
				var box = boxOf(onPage, pane);
				return { pane: pane.id, code: box ? currentStepCode(box.entry) : null };
			});
		};
		var notebookLink = document.getElementById('open-as-notebook');
		if (notebookLink) {
			notebookLink.addEventListener('click', function() {
				// The value of each input, which the notebook writes as a Colab form field (#@param) on the line that reads it
				var values = {};
				document.querySelectorAll('[id^="in-"]').forEach(function(field) { values[field.id.slice(3)] = inputRaw(field.id.slice(3)); });
				vscode.postMessage({ command: 'openAsNotebook', values: values, steps: shownSteps() });
			});
		}
		// The slides have the Next Steps the inputs offer as well
		var slidesLink = document.getElementById('open-as-slides');
		if (slidesLink) {
			slidesLink.addEventListener('click', function() {
				vscode.postMessage({ command: 'openAsSlides', steps: shownSteps(), actions: typeof slidesActions === 'function' ? slidesActions() : [] });
			});
		}
		// After the scaffold's own listener, which takes the user's versions into customSteps
		window.addEventListener('message', function(event) {
			var msg = event.data;
			if (!msg) { return; }
			if (msg.command === 'runStepWith' && typeof msg.input === 'string' && typeof msg.value === 'string') { runStepWith(msg.input, msg.value); }
			if (msg.command === 'customExamples') { refreshStepCode(); }
			if (msg.command === 'stepsFirst') { showStepsNote(msg); }
			if (msg.command === 'timingsFrom' && typeof msg.time === 'number') { timingsFrom = msg.time; refreshRunAll(); }
			if (msg.command === 'colorizedCode' && typeof msg.target === 'string' && msg.target.indexOf('step:') === 0) {
				var box = stepBoxes.find(function(b) { return 'step:' + b.entry.key === msg.target; });
				var preview = box && box.root.querySelector('.code-preview');
				if (preview) {
					preview.innerHTML = msg.html || '';
					colorizeBrackets(preview);
					numberCodeLines(preview);
				}
			}
		});
${live ? liveResultsJs() : ''}		applyInputsForModel();
		refreshStepCode();
		refreshRunAll();
`;
}
