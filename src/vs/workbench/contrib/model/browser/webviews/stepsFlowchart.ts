/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelStep } from '../common/model.types.js';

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

/** A title in lines of at most about `LINE_CHARS` characters, broken between words. */
function titleLines(title: string): string[] {
	const lines: string[] = [];
	for (const word of title.split(/\s+/)) {
		const last = lines.length - 1;
		if (last >= 0 && lines[last].length + 1 + word.length <= LINE_CHARS) {
			lines[last] += ' ' + word;
		} else {
			lines.push(word);
		}
	}
	return lines;
}

/**
 * The flowchart of the steps of a Time Arrow panel, from left to right: a box for each step, under the name of its
 * part, joined by arrows, then the end. An optional step has a dashed box, its number in a ring, and a dashed arrow
 * over it from the step before to the one after; a sub-step that lets steps be skipped (`skips`) has a dashed arrow
 * under them, from the step before them to its own, with its number and `skipsLabel`. A click on a box opens its step.
 */
export function stepsFlowchartHtml(steps: readonly IModelStep[]): string {
	const x = (index: number) => LEFT + index * (BOX_WIDTH + GAP);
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
		const firstLine = middle - (lines.length - 1) * lineHeight / 2 + 4;
		const tip = step.optional ? `${step.title}. ${step.optionalNote ?? localize('stepsFlowchart.optional', "Optional.")}` : step.title;
		boxes.push(`<g class="flow-box${step.optional ? ' flow-optional' : ''}" data-step="step-${number}"${step.when ? ` data-step-when="${esc(step.when)}"` : ''} role="button" tabindex="0" aria-label="${esc(localize('stepsFlowchart.open', "Open Step {0}, {1}", number, step.title))}">`
			+ `<title>${esc(tip)}</title>`
			+ `<rect x="${left}" y="${BOX_TOP}" width="${BOX_WIDTH}" height="${BOX_HEIGHT}" rx="6"/>`
			+ `<circle class="flow-number" cx="${left + 20}" cy="${middle}" r="11"/>`
			+ `<text class="flow-number-text" x="${left + 20}" y="${middle + 4}" text-anchor="middle">${number}</text>`
			+ lines.map((line, lineIndex) => `<text class="flow-title" x="${left + 38}" y="${firstLine + lineIndex * lineHeight}">${esc(line)}</text>`).join('')
			+ `</g>`);
		// The arrow to the next step, or to the end
		const next = index + 1 < steps.length ? x(index + 1) : endX;
		arrows.push(`<line class="flow-arrow" x1="${left + BOX_WIDTH}" y1="${middle}" x2="${next - 3}" y2="${middle}" marker-end="url(#flow-head)"/>`);
	});

	// The way around each optional step: from the step before it, or the start, to the one after it, or the end
	steps.forEach((step, index) => {
		if (!step.optional) {
			return;
		}
		const from = index > 0 ? x(index - 1) + BOX_WIDTH / 2 : x(0) - 4;
		const to = index + 1 < steps.length ? x(index + 1) + BOX_WIDTH / 2 : endX + END_WIDTH / 2;
		const top = BOX_TOP - 24;
		arrows.push(`<path class="flow-arrow flow-bypass" d="M ${from} ${BOX_TOP} C ${from} ${top}, ${to} ${top}, ${to} ${BOX_TOP - 3}" marker-end="url(#flow-head)"/>`);
	});

	// The ways around steps that a sub-step makes unneeded, under them, named by the sub-step
	steps.forEach((step, index) => {
		(step.substeps ?? []).forEach((substep, subIndex) => {
			const skipped = (substep.skips ?? []).map(id => steps.findIndex(other => other.id === id)).filter(found => found >= 0 && found < index);
			if (!skipped.length) {
				return;
			}
			const first = Math.min(...skipped);
			const from = first > 0 ? x(first - 1) + BOX_WIDTH / 2 : x(0) - 4;
			const to = x(index) + BOX_WIDTH / 2;
			const low = bottom + 30;
			const label = `${index + 1}.${subIndex + 1} ${substep.skipsLabel ?? substep.title}`;
			arrows.push(`<path class="flow-arrow flow-bypass" d="M ${from} ${bottom} C ${from} ${low}, ${to} ${low}, ${to} ${bottom + 3}" marker-end="url(#flow-head)"/>`
				+ `<text class="flow-branch" x="${(from + to) / 2}" y="${low + 10}" text-anchor="middle">${esc(label)}</text>`);
			height = Math.max(height, low + 18);
		});
	});

	const end = `<rect class="flow-end" x="${endX}" y="${middle - 12}" width="${END_WIDTH}" height="24" rx="12"/>`
		+ `<text class="flow-end-text" x="${endX + END_WIDTH / 2}" y="${middle + 4}" text-anchor="middle">${esc(localize('stepsFlowchart.end', "End"))}</text>`;
	const legend = localize('stepsFlowchart.legend', "Dashed: an optional step, with the way around it, or a way around steps. Click a step to open it.");
	return `<figure class="steps-flow">
			<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${esc(localize('stepsFlowchart.label', "The steps, from left to right"))}">
				<defs><marker id="flow-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 8 4 L 0 8 z"/></marker></defs>
				${parts.join('')}
				${arrows.join('')}
				${boxes.join('')}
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
		.steps-flow .flow-part-line { stroke: var(--vscode-widget-border, rgba(128, 128, 128, 0.35)); stroke-width: 1; }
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
		.steps-flow .flow-bypass { stroke-dasharray: 5 3; }
		.steps-flow marker path { fill: var(--vscode-descriptionForeground); }
		.steps-flow .flow-branch { font-size: 10.5px; fill: var(--vscode-descriptionForeground); }
		/* A step that the inputs leave off the page */
		.steps-flow .flow-box.flow-off { opacity: 0.35; }
		.steps-flow .flow-end { fill: none; stroke: var(--vscode-descriptionForeground); stroke-width: 1; }
		.steps-flow .flow-end-text { font-size: 11px; fill: var(--vscode-descriptionForeground); }
`;

/** A click on a box of the flowchart, or Enter or Space on it, opens its step whole and brings it into view. */
export const stepsFlowchartJs = `
		document.querySelectorAll('.steps-flow .flow-box').forEach(function(box) {
			function openStep() {
				var section = document.getElementById(box.dataset.step);
				if (!section) { return; }
				if (typeof setStepState === 'function') {
					if (section.classList.contains('collapsed') || section.classList.contains('codes-only')) { setStepState(section, 'open'); }
				} else {
					section.classList.remove('collapsed');
				}
				section.scrollIntoView({ behavior: 'smooth', block: 'start' });
			}
			box.addEventListener('click', openStep);
			box.addEventListener('keydown', function(event) {
				if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openStep(); }
			});
		});
`;
