/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelStep } from '../common/model.types.js';

/** The numbers of the sub-steps of a step, 1, 2...: a sub-step that is an `alternative` has the number of the one before it. */
export function substepNumbers(substeps: readonly IModelStep[]): number[] {
	let number = 0;
	return substeps.map(substep => substep.alternative && number ? number : ++number);
}

/** Escape text for HTML and SVG. */
function esc(text: string): string {
	return text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

const BOX_WIDTH = 136;
const BOX_HEIGHT = 64;
const GAP = 36;
const LEFT = 8;
const PARTS_Y = 12;
const BOX_TOP = 70;
const END_WIDTH = 44;
const LINE_CHARS = 15;
/** The radius of the corners of the lines that go around steps. */
const CORNER = 6;
/** The pill of Run: its width before the numbers of the steps chosen, and the room of each number. */
const RUN_BASE = 58;
const RUN_NUMBER = 13;
/** The switch under a chosen step that has steps run only with a choice of their own, and the room it takes. */
const SWITCH_HEIGHT = 16;
/** The height of a line of Save Timings, Clear Timings and their note, under Run. */
const TIMINGS_LINE = 14;
/** The sub-steps listed under a step's box: their characters to a line, the height of a line, and their first line. */
const SUB_CHARS = 22;
const SUB_LINE = 12;
const SUB_TOP = 16;
/** The codicon run-all, as Jupyter notebooks show it on their Run All button (16 by 16). */
const RUN_ALL_PATH = 'M3.43934 13.5569C3.72064 13.8382 4.10218 13.9962 4.5 13.9962C4.75753 13.9943 5.01038 13.9272 5.235 13.8012L13.235 9.30123C13.4661 9.17048 13.6583 8.98073 13.7921 8.75136C13.9258 8.522 13.9963 8.26125 13.9963 7.99573C13.9963 7.73022 13.9258 7.46946 13.7921 7.2401C13.6583 7.01074 13.4661 6.82099 13.235 6.69023L5.225 2.18423C4.99595 2.06392 4.73997 2.00411 4.48133 2.01047C4.22269 2.01682 3.96996 2.08914 3.7471 2.22055C3.52423 2.35196 3.33863 2.53812 3.20789 2.76137C3.07714 2.98462 3.00558 3.23757 3 3.49623V12.4962C3 12.8941 3.15804 13.2756 3.43934 13.5569ZM4.14645 3.14268C4.24021 3.04891 4.36739 2.99623 4.5 2.99623C4.58579 2.99723 4.66999 3.01957 4.745 3.06123L12.745 7.56123C12.8219 7.60484 12.886 7.66808 12.9305 7.7445C12.975 7.82092 12.9985 7.90779 12.9985 7.99623C12.9985 8.08468 12.975 8.17154 12.9305 8.24796C12.886 8.32438 12.8219 8.38762 12.745 8.43123L4.755 12.9252C4.67964 12.9729 4.59272 12.9993 4.50355 13.0014C4.41438 13.0035 4.32631 12.9814 4.24876 12.9373C4.17121 12.8932 4.10709 12.8289 4.06328 12.7512C4.01946 12.6735 3.99759 12.5854 4 12.4962V3.49623C4 3.36362 4.05268 3.23645 4.14645 3.14268ZM10.76 11.8362L11.98 11.1562C11.992 11.2391 11.9987 11.3226 12 11.4062C11.9997 11.6721 11.9293 11.9333 11.7958 12.1632C11.6624 12.3932 11.4707 12.584 11.24 12.7162L6.16 15.5762C5.64826 15.8471 5.07898 15.9911 4.5 15.9962C4.19188 15.9987 3.88513 15.9548 3.59 15.8662C2.98312 15.7119 2.43205 15.3895 2 14.9362C1.35803 14.2865 0.99862 13.4096 1 12.4962V6.90624C1.00252 6.59959 1.10003 6.30126 1.27912 6.05233C1.45821 5.80339 1.71006 5.6161 2 5.51624V12.4962C2.00429 12.9285 2.12001 13.3523 2.33598 13.7268C2.55195 14.1013 2.86087 14.4137 3.23287 14.6339C3.60487 14.8541 4.02738 14.9746 4.45957 14.9837C4.89175 14.9929 5.319 14.8904 5.7 14.6862L10.75 11.8462C10.7527 11.8462 10.7552 11.8452 10.7571 11.8433C10.759 11.8414 10.76 11.8389 10.76 11.8362Z';

/** A title in lines of at most about `chars` characters, broken between words. */
function titleLines(title: string, chars = LINE_CHARS): string[] {
	const lines: string[] = [];
	for (const word of title.split(/\s+/)) {
		const last = lines.length - 1;
		if (last >= 0 && lines[last].length + 1 + word.length <= chars) {
			lines[last] += ' ' + word;
		} else {
			lines.push(word);
		}
	}
	return lines;
}

/** The conditions on the inputs that all hold, joined as `whenHolds` reads them. */
function conditions(...whens: (string | undefined)[]): string {
	return whens.filter(Boolean).join('&');
}

/** The attribute by which the page shows an element of the flowchart only while `when` holds, or none. */
function whenAttribute(when: string): string {
	return when ? ` data-step-when="${esc(when)}"` : '';
}

/** The keys of the code of a step and of a sub-step, which are also the id of the sub-step's pane. */
export interface IFlowchartKeys {
	step(step: IModelStep): string;
	substep(step: IModelStep, substep: IModelStep): string;
}

/**
 * The flowchart of the steps of a Time Arrow panel, from left to right: a box for each step, under the name of its part,
 * joined by arrows, then the end. An optional step has a dashed box, its number in a ring, and a line over it from the
 * step before to the one after; steps that the inputs leave out (`when`) are greyed, with a line over them from the step
 * before to the one after. A sub-step that lets steps be skipped (`skips`) has a line over them, from the step before
 * them to its own, named by `skipsLabel`, a link to the sub-step. A click on a box or a sub-step opens it.
 *
 * With `runAll`, for a panel whose steps run code, the boxes are cards to pick: a click chooses the step for Run, or
 * leaves it out, a step chosen having a blue outline and its number in Run, the button before the first step, which
 * runs the steps chosen; a step run turns green, with a check in its corner. The steps neither optional nor shown only under a condition are chosen at
 * first. A step with sub-steps that run only with a choice of their own (`runAllWith`) has, while it is chosen, a
 * switch under it for that choice. Under each step its sub-steps are listed, each marked as its code runs and opening it when clicked, the
 * page's script colouring the outlines of the steps and of the end. Under Run, with `saveTimings`, Save Timings, which
 * adds the times of the sub-steps to the panel's table of timings, and Clear Timings, after which they are those of
 * runs started later.
 */
export function stepsFlowchartHtml(steps: readonly IModelStep[], keys: IFlowchartKeys, runAll: boolean, saveTimings = false): string {
	// Run, as wide as its label and the numbers of all the steps
	const runWidth = Math.max(74, RUN_BASE + steps.length * RUN_NUMBER);
	const firstLeft = LEFT + (runAll ? runWidth + GAP : 0);
	const x = (index: number) => firstLeft + index * (BOX_WIDTH + GAP);
	const middle = BOX_TOP + BOX_HEIGHT / 2;
	const bottom = BOX_TOP + BOX_HEIGHT;
	const endX = x(steps.length);
	const width = endX + END_WIDTH + LEFT;
	const parts: string[] = [];
	const boxes: string[] = [];
	const arrows: string[] = [];
	let height = bottom + 12;

	// The parts, each named over its steps with a line under the name
	steps.forEach((step, index) => {
		if (!step.part) {
			return;
		}
		let last = index;
		while (last + 1 < steps.length && !steps[last + 1].part) {
			last++;
		}
		const from = x(index);
		const to = x(last) + BOX_WIDTH;
		parts.push(`<text class="flow-part" x="${(from + to) / 2}" y="${PARTS_Y}" text-anchor="middle">${esc(step.part.toUpperCase())}</text>`
			+ `<line class="flow-part-line" x1="${from}" y1="${PARTS_Y + 7}" x2="${to}" y2="${PARTS_Y + 7}"/>`);
	});

	steps.forEach((step, index) => {
		const left = x(index);
		const number = index + 1;
		const lines = titleLines(step.title);
		const lineHeight = 14;
		// A step with badges has its title raised, and under it the badge its inputs show
		const badges = step.badges ?? [];
		const firstLine = middle - (lines.length - 1) * lineHeight / 2 + 4 - (badges.length ? 7 : 0);
		const badgeLine = firstLine + lines.length * lineHeight + 1;
		const tip = step.optional ? `${step.title}. ${step.optionalNote ?? localize('stepsFlowchart.optional', "Optional.")}` : step.title;
		const codeKeys = [keys.step(step), ...(step.substeps ?? []).map(substep => keys.substep(step, substep))];
		// With Run, a click chooses the step for it, or leaves it out, as a card picked from others: chosen at first, the
		// steps neither optional nor on the page only under a condition of the inputs, nor chosen by the page's script
		// while a condition holds (`chosenWhen`); else it opens the step
		const chosen = runAll && !step.optional && !step.when && !step.chosenWhen;
		const action = runAll
			? `role="checkbox" aria-checked="${chosen}" aria-label="${esc(localize('stepsFlowchart.choose', "Choose Step {0}, {1}, for Run", number, step.title))}"`
			: `role="button" aria-label="${esc(localize('stepsFlowchart.open', "Open Step {0}, {1}", number, step.title))}"`;
		const boxTip = runAll ? `${tip}\n${localize('stepsFlowchart.chooseTip', "Click to choose it for Run, or to leave it out; click a sub-step under it to open it.")}` : tip;
		boxes.push(`<g class="flow-box${step.optional ? ' flow-optional' : ''}${runAll ? ` flow-choosable${chosen ? ' flow-chosen' : ''}` : ''}" data-step="step-${number}" data-number="${number}" data-keys="${esc(codeKeys.join(' '))}"${step.when ? ` data-step-when="${esc(step.when)}"` : ''}${runAll && step.chosenWhen ? ` data-chosen-when="${esc(step.chosenWhen)}"` : ''} tabindex="0" ${action}>`
			+ `<title>${esc(boxTip)}</title>`
			+ `<rect x="${left}" y="${BOX_TOP}" width="${BOX_WIDTH}" height="${BOX_HEIGHT}" rx="6"/>`
			+ `<circle class="flow-number" cx="${left + 20}" cy="${middle}" r="11"/>`
			+ `<text class="flow-number-text" x="${left + 20}" y="${middle + 4}" text-anchor="middle">${number}</text>`
			// The check of a step run, in its top right corner
			+ (runAll ? `<g class="flow-check" transform="translate(${left + BOX_WIDTH - 11} ${BOX_TOP + 11})"><circle r="6"/><path d="M -2.8 0.2 L -0.8 2.2 L 2.8 -1.8"/></g>` : '')
			+ lines.map((line, lineIndex) => `<text class="flow-title" x="${left + 38}" y="${firstLine + lineIndex * lineHeight}">${esc(line)}</text>`).join('')
			+ badges.map(badge => `<text class="flow-badge" x="${left + 38}" y="${badgeLine}" data-step-when="${esc(badge.when)}">${esc(badge.label)}</text>`).join('')
			+ `</g>`);
		// The arrow to the next step, or to the end, greyed with a step it joins that the inputs leave out
		const next = index + 1 < steps.length ? x(index + 1) : endX;
		const shown = conditions(step.when, steps[index + 1]?.when);
		arrows.push(`<line class="flow-arrow${shown ? ' flow-fade' : ''}" x1="${left + BOX_WIDTH}" y1="${middle}" x2="${next - 3}" y2="${middle}"${whenAttribute(shown)} marker-end="url(#flow-head)"/>`);
	});

	// A way around steps `firstStep` to `last`, over them: up from the step before them, or the start, across, and down to
	// the one after them, or the end, its corners rounded, drawn while `attributes` let it
	const over = (firstStep: number, last: number, attributes: string, labelHtml = '') => {
		const fromRun = firstStep === 0 && runAll;
		const from = firstStep > 0 ? x(firstStep - 1) + BOX_WIDTH / 2 : fromRun ? LEFT + runWidth / 2 : x(0) - 4;
		const leave = fromRun ? middle - 12 : BOX_TOP;
		const toEnd = last + 1 >= steps.length;
		const to = toEnd ? endX + END_WIDTH / 2 : x(last + 1) + BOX_WIDTH / 2;
		const top = BOX_TOP - 22;
		const arrive = (toEnd ? middle - 12 : BOX_TOP) - 3;
		const path = `<path class="flow-arrow flow-bypass" d="M ${from} ${leave} V ${top + CORNER} Q ${from} ${top} ${from + CORNER} ${top} H ${to - CORNER} Q ${to} ${top} ${to} ${top + CORNER} V ${arrive}" marker-end="url(#flow-head)"/>`;
		// Its name over it, in the middle
		const label = labelHtml && `<text class="flow-branch flow-link" x="${(from + to) / 2}" y="${top - 5}" text-anchor="middle"${labelHtml}</text>`;
		arrows.push(`<g${attributes}>${path}${label}</g>`);
	};
	// Around each optional step, while it and the step before it are on the page
	steps.forEach((step, index) => {
		if (step.optional) {
			over(index, index, whenAttribute(conditions(steps[index - 1]?.when, step.when)));
		}
	});
	// Around each run of steps that one condition puts on the page, while it does not hold
	steps.forEach((step, index) => {
		if (!step.when || steps[index - 1]?.when === step.when) {
			return;
		}
		let last = index;
		while (last + 1 < steps.length && steps[last + 1].when === step.when) {
			last++;
		}
		over(index, last, ` data-step-unless="${esc(step.when)}"`);
	});

	// The ways around steps that a sub-step makes unneeded, over them from the step before them to the sub-step's step,
	// named over them by a link that opens the sub-step; drawn while the sub-step is on the page and the way is open
	steps.forEach((step, index) => {
		const numbers = substepNumbers(step.substeps ?? []);
		(step.substeps ?? []).forEach((substep, subIndex) => {
			const skipped = (substep.skips ?? []).map(id => steps.findIndex(other => other.id === id)).filter(found => found >= 0 && found < index);
			if (!skipped.length) {
				return;
			}
			const open = localize('stepsFlowchart.openSubstep', "Open Step {0}.{1}, {2}", index + 1, numbers[subIndex], substep.title);
			over(Math.min(...skipped), index - 1, whenAttribute(conditions(step.when, substep.when, substep.skipsWhen)),
				` data-step="step-${index + 1}" data-substep="${esc(keys.substep(step, substep))}" role="link" tabindex="0" aria-label="${esc(open)}"><title>${esc(open)}</title>${esc(substep.skipsLabel ?? substep.title)}`);
		});
	});

	// Under each step its sub-steps, numbered, each with the mark of its code: a tick once it has run without an error,
	// turning while it runs, a cross when it stopped; laid out again by the page's script as the inputs hide some
	const substeps: string[] = [];
	const switches: string[] = [];
	if (runAll) {
		steps.forEach((step, index) => {
			const left = x(index);
			let y = bottom + SUB_TOP;
			// The switch of a choice its sub-steps need (runAllWith), shown while the step is chosen, off at first; the
			// sub-steps under it move down while it shows
			for (const name of new Set((step.substeps ?? []).map(substep => substep.runAllWith).filter((value): value is string => !!value))) {
				const tip = localize('stepsFlowchart.switchTip', "Run Step {0} with {1}, or without them", index + 1, name);
				switches.push(`<g class="flow-switch" data-column="${index}" data-number="${index + 1}" data-with="${esc(name)}" role="switch" aria-checked="false" tabindex="0" aria-label="${esc(tip)}" hidden><title>${esc(tip)}</title>`
					+ `<rect class="flow-switch-track" x="${left + 1}" y="${bottom + 5}" width="20" height="11" rx="5.5"/><circle class="flow-switch-knob" cx="${left + 6.5}" cy="${bottom + 10.5}" r="3.5"/>`
					+ `<text class="flow-switch-text" x="${left + 26}" y="${bottom + 14}">${esc(name)}</text></g>`);
			}
			const numbers = substepNumbers(step.substeps ?? []);
			(step.substeps ?? []).forEach((substep, subIndex) => {
				const lines = titleLines(`${index + 1}.${numbers[subIndex]} ${substep.title}`, SUB_CHARS);
				const itemHeight = lines.length * SUB_LINE + 3;
				const open = localize('stepsFlowchart.openSubstep', "Open Step {0}.{1}, {2}", index + 1, numbers[subIndex], substep.title);
				const [number, ...rest] = lines[0].split(' ');
				// Under a step chosen only while a condition holds, its sub-steps on the page under that condition stay
				// listed, greyed as Run leaves them out while it does not hold
				const substepWhen = step.chosenWhen && substep.when === step.chosenWhen ? undefined : substep.when;
				substeps.push(`<g class="flow-sub" data-column="${index}" data-y="${y}" data-height="${itemHeight}" data-step="step-${index + 1}" data-substep="${esc(keys.substep(step, substep))}" data-label="${esc(`${index + 1}.${numbers[subIndex]} ${substep.title}`)}"${whenAttribute(conditions(step.when, substepWhen))} role="link" tabindex="0" aria-label="${esc(open)}"><title>${esc(open)}</title>`
					+ `<g class="flow-mark" transform="translate(${left + 1} ${y + 1})"><path class="flow-tick" d="M 1.5 5.5 L 4 8 L 8.5 2.5"/><path class="flow-cross" d="M 2 2 L 8 8 M 8 2 L 2 8"/><path class="flow-turn" d="M 5 1 A 4 4 0 1 1 1 5"/></g>`
					+ lines.map((line, lineIndex) => `<text class="flow-sub-text" x="${left + 14}" y="${y + 9 + lineIndex * SUB_LINE}">${lineIndex ? esc(line) : `<tspan class="flow-sub-number">${esc(number)}</tspan> ${esc(rest.join(' '))}`}</text>`).join('')
					// The time it took, or has taken so far, on a line of its own once known
					+ `<text class="flow-sub-time" x="${left + 14}" y="${y + 9 + lines.length * SUB_LINE}"></text>`
					+ `</g>`);
				y += itemHeight;
			});
			height = Math.max(height, y + 6);
		});
	}

	// Under Run, one under the other, Save Timings, with a table of timings, and Clear Timings, links; under them, for a
	// few seconds after a click with nothing to do, a note that says why (the page's script)
	const timingLinks = runAll ? [
		...(saveTimings ? [{ action: 'save', label: localize('stepsFlowchart.saveTimings', "Save Timings"), tip: localize('stepsFlowchart.saveTimingsTip', "Save Timings: adds the times shown to the table of timings in the reports folder of the Pollis Cabinet, one row, with the versions and models of the run, written by the Julia REPL that ran the steps.") }] : []),
		{ action: 'clear', label: localize('stepsFlowchart.clearTimings', "Clear Timings"), tip: localize('stepsFlowchart.clearTimingsTip', "Clear Timings: the sub-steps show only the times of runs started from now on. The steps already run stay run.") },
	] : [];
	const timingsTop = middle + 12 + TIMINGS_LINE;
	const notes = {
		save: localize('stepsFlowchart.noTimingsToSave', "No timings to save yet:\nrun a step first."),
		clear: localize('stepsFlowchart.noTimingsToClear', "No timings to clear yet:\nrun a step first."),
		running: localize('stepsFlowchart.saveWhileRunning', "A step is still running:\nsave once it ends."),
	};
	const timings = timingLinks.map((link, index) => `<text class="flow-timing" x="${LEFT + 4}" y="${timingsTop + index * TIMINGS_LINE}" data-timing="${link.action}" role="button" tabindex="0" aria-label="${esc(link.tip)}"><title>${esc(link.tip)}</title>${esc(link.label)}</text>`).join('')
		+ (timingLinks.length ? `<text class="flow-timing-note" x="${LEFT + 4}" y="${timingsTop + timingLinks.length * TIMINGS_LINE + 2}" aria-live="polite" data-save="${esc(notes.save)}" data-clear="${esc(notes.clear)}" data-running="${esc(notes.running)}"></text>` : '');
	if (timingLinks.length) {
		// Room for the links and the two lines of the note
		height = Math.max(height, timingsTop + (timingLinks.length + 1) * TIMINGS_LINE + 12);
	}

	// Run: the pill of the end's shape, the codicon of Jupyter's Run All in the green of the code boxes' triangles, then
	// the numbers of the steps chosen, in our yellow, placed by the page's script after its label
	const runLabel = localize('stepsFlowchart.run', "Run");
	const runTip = localize('stepsFlowchart.runChosenTip', "Run: the steps chosen on the flowchart, in order, each after the steps before it that have not run as they are now");
	const numbers = steps.map((_, index) => `<g class="flow-run-number" data-number="${index + 1}" hidden><circle r="5.5"/><text y="3" text-anchor="middle">${index + 1}</text></g>`).join('');
	const run = runAll ? `<g class="flow-run" role="button" tabindex="0" aria-label="${esc(runTip)}" data-run-title="${esc(runTip)}"><title>${esc(runTip)}</title>`
		+ `<rect class="flow-run-pill" x="${LEFT}" y="${middle - 12}" width="${runWidth}" height="24" rx="12"/>`
		+ `<g transform="translate(${LEFT + 9} ${middle - 8})"><path class="flow-run-fill" d="M 3.5 2.6 L 13.6 8 L 3.5 13.4 Z"/><path class="flow-run-icon" d="${RUN_ALL_PATH}"/>`
		+ `<g class="flow-run-spin"><path d="M2.5 6.5A5.5 5.5 0 0 1 12.8 5"/><path d="M13 2.5v2.7h-2.7"/><path d="M13.5 9.5A5.5 5.5 0 0 1 3.2 11"/><path d="M3 13.5v-2.7h2.7"/></g></g>`
		+ `<text class="flow-run-text" x="${LEFT + 29}" y="${middle + 4}">${esc(runLabel)}</text>`
		+ `<g class="flow-run-numbers" transform="translate(${LEFT + 29 + runLabel.length * 6.5 + 10} ${middle})">${numbers}</g></g>`
		+ `<line class="flow-arrow" x1="${LEFT + runWidth}" y1="${middle}" x2="${firstLeft - 3}" y2="${middle}" marker-end="url(#flow-head)"/>` : '';
	const end = `<g class="flow-end-pill"><rect class="flow-end" x="${endX}" y="${middle - 12}" width="${END_WIDTH}" height="24" rx="12"/>`
		+ `<text class="flow-end-text" x="${endX + END_WIDTH / 2}" y="${middle + 4}" text-anchor="middle">${esc(localize('stepsFlowchart.end', "End"))}</text></g>`;
	const legend = runAll
		? localize('stepsFlowchart.legendChoose', "Click a step to choose it for Run, or to leave it out: a step chosen is outlined in blue, its number in Run, which runs the steps chosen in order, with the steps before them that have not run. Under each step, its sub-steps, ticked as they run, with the time each took; click one to open it. A step turns green, with a check, once run, and a step and the end red when one stopped. Dashed: an optional step. A line over steps goes around them. Greyed: a step left out.")
		: localize('stepsFlowchart.legend', "Dashed: an optional step. A line over steps goes around them. Greyed: a step left out. Click a step to open it.");
	return `<figure class="steps-flow">
			<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" data-base-height="${height}" data-switch-height="${SWITCH_HEIGHT}" data-line="${SUB_LINE}" data-so-far="${esc(localize('stepsFlowchart.soFar', "{0} so far"))}" role="group" aria-label="${esc(localize('stepsFlowchart.label', "The steps, from left to right"))}">
				<defs><marker id="flow-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 8 4 L 0 8 z"/></marker></defs>
				${parts.join('')}
				${arrows.join('')}
				${boxes.join('')}
				${substeps.join('')}
				${switches.join('')}
				${run}
				${timings}
				${end}
			</svg>
			<figcaption class="hint">${esc(legend)}</figcaption>
		</figure>`;
}

/** The styles of the flowchart: our yellow for the numbers, filled or, for an optional step, a ring. */
export const stepsFlowchartCss = `
		.steps-flow { margin: 4px 0 20px 0; overflow-x: auto; }
		.steps-flow svg { display: block; max-width: 100%; height: auto; }
		.steps-flow figcaption { margin: 2px 0 0 0; }
		.steps-flow .flow-part { font-size: 10px; font-weight: 600; letter-spacing: 0.06em; fill: var(--vscode-descriptionForeground); }
		/* As the line under a group of columns of Text Recognition Models by Script Type (--rowLine): one pixel, sharp, however the flowchart is scaled */
		.steps-flow .flow-part-line { stroke: color-mix(in srgb, var(--vscode-foreground) 35%, transparent); stroke-width: 1; vector-effect: non-scaling-stroke; shape-rendering: crispEdges; }
		.steps-flow .flow-box { cursor: pointer; outline: none; }
		.steps-flow .flow-box rect { fill: var(--vscode-editor-background); stroke: var(--vscode-descriptionForeground); stroke-width: 1; }
		.steps-flow .flow-box:hover rect, .steps-flow .flow-box:focus-visible rect { stroke: var(--vscode-textLink-foreground); stroke-width: 1.5; }
		.steps-flow .flow-optional rect { stroke-dasharray: 5 3; }
		.steps-flow .flow-title { font-size: 11.5px; fill: var(--vscode-foreground); }
		.steps-flow .flow-number { fill: #e8a33d; }
		.steps-flow .flow-number-text { font-size: 11px; font-weight: 600; fill: var(--vscode-editor-background); }
		.steps-flow .flow-optional .flow-number { fill: none; stroke: #e8a33d; stroke-width: 1.5; }
		.steps-flow .flow-optional .flow-number-text { fill: #e8a33d; }
		body.vscode-light .steps-flow .flow-number { fill: #a8650d; }
		body.vscode-light .steps-flow .flow-optional .flow-number { fill: none; stroke: #a8650d; }
		body.vscode-light .steps-flow .flow-optional .flow-number-text { fill: #a8650d; }
		.steps-flow .flow-arrow { fill: none; stroke: var(--vscode-descriptionForeground); stroke-width: 1.2; }
		.steps-flow marker path { fill: var(--vscode-descriptionForeground); }
		.steps-flow .flow-branch { font-size: 10.5px; fill: var(--vscode-descriptionForeground); }
		.steps-flow .flow-link { fill: var(--vscode-textLink-foreground); cursor: pointer; outline: none; }
		.steps-flow .flow-link:hover, .steps-flow .flow-link:focus-visible { fill: var(--vscode-textLink-activeForeground, var(--vscode-textLink-foreground)); text-decoration: underline; }
		.steps-flow .flow-badge { font-size: 10px; font-weight: 600; fill: #e8a33d; }
		body.vscode-light .steps-flow .flow-badge { fill: #a8650d; }
		.steps-flow [hidden] { display: none; }
		/* A step that the inputs leave off the page, and the arrows that join it */
		.steps-flow .flow-off { opacity: 0.35; }
		/* Run All, its icon coloured as a code box's triangle: an outline until every step it runs has run without an
		   error, then filled; red when one stopped; turning while one runs */
		/* The sub-steps under each step, their marks as a code box's triangle: green once run, red when stopped */
		.steps-flow .flow-sub { cursor: pointer; outline: none; }
		.steps-flow .flow-sub-text { font-size: 10px; fill: var(--vscode-descriptionForeground); }
		.steps-flow .flow-sub-number { font-weight: 600; }
		.steps-flow .flow-sub:hover .flow-sub-text, .steps-flow .flow-sub:focus-visible .flow-sub-text { fill: var(--vscode-textLink-foreground); }
		.steps-flow .flow-sub.sub-off { opacity: 0.45; }
		.steps-flow .flow-mark path { fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; display: none; }
		.steps-flow .flow-sub.sub-ran .flow-tick { display: inline; stroke: var(--vscode-testing-iconPassed, #73c991); }
		.steps-flow .flow-sub.sub-failed .flow-cross { display: inline; stroke: var(--vscode-testing-iconFailed, #f14c4c); }
		.steps-flow .flow-sub.sub-running .flow-turn { display: inline; stroke: var(--vscode-testing-runAction, #73c991); transform-box: fill-box; transform-origin: center; animation: flow-spin 1.2s linear infinite; }
		.steps-flow .flow-sub.sub-running .flow-sub-text { fill: var(--vscode-foreground); }
		.steps-flow .flow-sub-time { font-size: 9.5px; font-style: italic; fill: var(--vscode-descriptionForeground); }
		/* A card chosen for Run: a blue outline, its background as it was; green once the step has run, with a check in
		   its corner, and red when it stopped */
		.steps-flow .flow-box.flow-chosen rect, .steps-flow .flow-box.flow-chosen:hover rect { stroke: var(--vscode-button-background, #0078d4); stroke-width: 2; }
		.steps-flow .flow-box.flow-ran rect, .steps-flow .flow-box.flow-ran:hover rect { stroke: var(--vscode-testing-iconPassed, #73c991); stroke-width: 2; }
		.steps-flow .flow-check { display: none; }
		.steps-flow .flow-box.flow-ran .flow-check { display: inline; }
		.steps-flow .flow-check circle { fill: var(--vscode-testing-iconPassed, #73c991); }
		.steps-flow .flow-check path { fill: none; stroke: var(--vscode-editor-background); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
		.steps-flow .flow-box.flow-failed rect, .steps-flow .flow-box.flow-failed:hover rect { stroke: var(--vscode-testing-iconFailed, #f14c4c); stroke-width: 2; }
		.steps-flow .flow-end-pill.flow-ran .flow-end { stroke: var(--vscode-testing-iconPassed, #73c991); stroke-width: 1.5; }
		.steps-flow .flow-end-pill.flow-failed .flow-end { stroke: var(--vscode-testing-iconFailed, #f14c4c); stroke-width: 1.5; }
		.steps-flow .flow-run { cursor: pointer; outline: none; color: var(--vscode-testing-runAction, #73c991); }
		.steps-flow .flow-run-pill { fill: var(--vscode-editor-background); stroke: var(--vscode-descriptionForeground); stroke-width: 1; }
		.steps-flow .flow-run:hover:not(.disabled) .flow-run-pill { fill: var(--vscode-toolbar-hoverBackground); }
		.steps-flow .flow-run:focus-visible .flow-run-pill { stroke: var(--vscode-focusBorder); }
		.steps-flow .flow-run-icon, .steps-flow .flow-run-fill { fill: currentColor; }
		.steps-flow .flow-run-fill, .steps-flow .flow-run-spin { display: none; }
		.steps-flow .flow-run.ran .flow-run-fill { display: inline; }
		.steps-flow .flow-run.failed { color: var(--vscode-testing-iconFailed, #f14c4c); }
		.steps-flow .flow-run.running .flow-run-icon, .steps-flow .flow-run.running .flow-run-fill { display: none; }
		.steps-flow .flow-run.running .flow-run-spin { display: inline; }
		.steps-flow .flow-run-spin { fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; transform-box: fill-box; transform-origin: center; animation: flow-spin 1.2s linear infinite; }
		@keyframes flow-spin { to { transform: rotate(360deg); } }
		@media (prefers-reduced-motion: reduce) { .steps-flow .flow-run-spin { animation: none; } }
		.steps-flow .flow-run.disabled { opacity: 0.35; cursor: default; }
		.steps-flow .flow-run-text { font-size: 11px; fill: var(--vscode-foreground); }
		/* The numbers of the steps chosen, in Run: tiny, in our yellow */
		.steps-flow .flow-run-number circle { fill: #e8a33d; }
		.steps-flow .flow-run-number text { font-size: 8px; font-weight: 600; fill: var(--vscode-editor-background); }
		body.vscode-light .steps-flow .flow-run-number circle { fill: #a8650d; }
		/* The switch under a chosen step for a choice of its own: off, an outline; on, filled in blue */
		.steps-flow .flow-switch { cursor: pointer; outline: none; }
		.steps-flow .flow-switch-track { fill: none; stroke: var(--vscode-descriptionForeground); stroke-width: 1; }
		.steps-flow .flow-switch-knob { fill: var(--vscode-descriptionForeground); transition: transform 0.15s; }
		.steps-flow .flow-switch.on .flow-switch-track { fill: var(--vscode-button-background, #0078d4); stroke: var(--vscode-button-background, #0078d4); }
		.steps-flow .flow-switch.on .flow-switch-knob { fill: var(--vscode-button-foreground, #ffffff); transform: translateX(9px); }
		.steps-flow .flow-switch:focus-visible .flow-switch-track { stroke: var(--vscode-focusBorder); }
		.steps-flow .flow-switch-text { font-size: 10px; fill: var(--vscode-foreground); }
		/* Save Timings and Clear Timings: links, under Run; the note under them, when a click had nothing to do */
		.steps-flow .flow-timing { font-size: 10.5px; fill: var(--vscode-textLink-foreground); cursor: pointer; outline: none; }
		.steps-flow .flow-timing:hover, .steps-flow .flow-timing:focus-visible { text-decoration: underline; }
		.steps-flow .flow-timing-note { font-size: 10px; fill: var(--vscode-descriptionForeground); }
		.steps-flow .flow-end { fill: none; stroke: var(--vscode-descriptionForeground); stroke-width: 1; }
		.steps-flow .flow-end-text { font-size: 11px; fill: var(--vscode-descriptionForeground); }
`;

/**
 * A click on a box of the flowchart, or Enter or Space on it, opens its step whole and brings it into view, unless it
 * chooses the step for Run; on the name of a line under steps, or on a sub-step, it opens the sub-step's step and the
 * sub-step.
 */
export const stepsFlowchartJs = `
		document.querySelectorAll('.steps-flow .flow-box:not(.flow-choosable), .steps-flow .flow-link, .steps-flow .flow-sub').forEach(function(box) {
			function openPane(section) {
				if (typeof setStepState === 'function') {
					if (section.classList.contains('collapsed') || section.classList.contains('codes-only')) { setStepState(section, 'open'); }
				} else {
					section.classList.remove('collapsed');
				}
			}
			function openStep() {
				var section = document.getElementById(box.dataset.step);
				if (!section) { return; }
				openPane(section);
				var substep = box.dataset.substep && document.getElementById(box.dataset.substep);
				if (substep) { openPane(substep); }
				(substep || section).scrollIntoView({ behavior: 'smooth', block: 'start' });
			}
			box.addEventListener('click', openStep);
			box.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openStep(); }
			});
		});
`;
