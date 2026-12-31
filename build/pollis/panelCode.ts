/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The code boxes of a panel as its page shows them when it opens: each with its inputs at their defaults, and with the
// code that the page runs before it. A port of the page's own script: inputRaw, holds, codeLine, applyInputsForModel and
// actionShown (webviewScaffold.ts), codeLinesJs and buildCodeBranchesJs (scaffoldParts.ts), and the order of the steps
// (stepCodeEntries in scaffoldParts.ts, entriesBefore in scaffoldSteps.ts). extractCodeExamples.ts and
// makePanelsDatabase.ts use it.

import type { IModelAction, IModelCodeBranch, IModelInput, IModelStep, IModelToggle, IScaffoldPanelData } from '../../src/vs/workbench/contrib/model/browser/common/model.types.ts';
import { runPlaces } from '../../src/vs/workbench/contrib/model/browser/common/runOrder.ts';

/** The action group of SQL queries (Query in SQL), which run in the duckdb> terminal, not in Julia. */
export const SQL_GROUP = 'sql';

/** The condition or conditions at the start of a line of code: {{?id=a|b}} or {{?id!=a}}. */
export const GUARD_RE = /^[{][{][?]([\w-]+)(!?=)([^}]*)[}][}] ?/;
/** One condition of a `when`. */
export const WHEN_RE = /^([\w-]+)(!?=)(.*)$/;
const PLACEHOLDER_RE = /[{][{]([\w-]+)[}][}]/g;
/** A placeholder that is a whole Julia string, but not one of a raw"..." or a """...""" string. */
const STRING_PLACEHOLDER_RE = /(^|[^\w"])"[{][{]([\w-]+)[}][}]"(?!")/g;

/** Whether the input is a choice of one of its options, whose value is always one of them. */
export function isChoice(input: IModelInput): boolean {
	return input.kind === 'select' || input.kind === 'radio' || input.kind === 'tabs';
}

function availableFor(models: readonly string[] | undefined, model: string): boolean {
	return !models?.length || models.includes(model);
}

/** The values of the inputs of a freshly opened panel that shows `model`, and what the code rendered with them has read. */
export class InputState {
	private readonly values = new Map<string, string>();
	/** The inputs, each id once: the page finds the first element with an id. */
	private readonly inputs = new Map<string, IModelInput>();
	/** The ids that name no input. */
	readonly unknownIds = new Set<string>();
	/** The inputs that the code rendered so far has read, in its conditions or its text. */
	readonly readIds = new Set<string>();
	/** Those of them that its text writes and that are empty. */
	readonly emptyIds = new Set<string>();
	readonly model: string;

	constructor(inputs: readonly IModelInput[], model: string) {
		this.model = model;
		for (const input of inputs) {
			if (this.inputs.has(input.id)) {
				continue;
			}
			this.inputs.set(input.id, input);
			const value = input.default ?? '';
			if (isChoice(input)) {
				const options = input.options ?? [];
				// The example of the tab shown (defaultFor), else the default, else the first that can be chosen
				const chosen = options.findLast(option => option.defaultFor?.includes(model)) ?? options.findLast(option => option.value === input.default && !option.disabled) ?? options.find(option => !option.disabled);
				this.values.set(input.id, chosen?.value ?? '');
			} else if (input.kind === 'checkbox') {
				this.values.set(input.id, value === 'yes' ? 'yes' : 'no');
			} else {
				this.values.set(input.id, input.kind === 'textarea' ? value.trim() || value : value);
			}
		}
		this.settle();
	}

	/** Port of applyInputsForModel: a choice that its tab or its condition hides falls back to the first shown, in the order of the page. */
	private settle(): void {
		for (const input of this.inputs.values()) {
			if (isChoice(input)) {
				const shown = (input.options ?? []).filter(option => !option.disabled && availableFor(option.models, this.model) && this.whenHolds(option.when));
				if (shown.length && !shown.some(option => option.value === this.values.get(input.id))) {
					this.values.set(input.id, shown[0].value);
				}
			}
		}
	}

	/** The values of the inputs that the code rendered so far has read. */
	read(): Record<string, string> {
		return Object.fromEntries([...this.readIds].map(id => [id, this.value(id)]));
	}

	/** The value of an input as the panel opens. */
	value(id: string): string {
		return this.values.get(id) ?? '';
	}

	/** Port of inputRaw: the current model, or the value of an input. */
	private inputRaw(id: string): string {
		if (id === 'model') {
			return this.model;
		}
		if (!this.inputs.has(id)) {
			this.unknownIds.add(id);
		}
		return this.value(id);
	}

	/** Port of holds: @default holds for a text or file input that is at its default, never for a choice. */
	private holds(id: string, op: string, values: string): boolean {
		const raw = this.inputRaw(id);
		const input = this.inputs.get(id);
		const atDefault = !!input && !isChoice(input) && input.kind !== 'checkbox' && (!raw || raw === (input.default ?? ''));
		return values.split('|').some(value => value === '@default' ? atDefault : value === raw) !== (op === '!=');
	}

	/** Port of whenHolds: every condition, joined by &, holds. */
	whenHolds(when: string | undefined): boolean {
		return !when || when.split('&').every(condition => {
			const m = WHEN_RE.exec(condition);
			return !m || this.holds(m[1], m[2], m[3]);
		});
	}

	/** Whether the input is on the page; a condition on one that is not does not keep an action from it. */
	isShown(id: string): boolean {
		const input = this.inputs.get(id);
		return !!input && availableFor(input.models, this.model) && this.whenHolds(input.when);
	}

	/**
	 * Chooses what `when` asks for, where it does not hold: the first value it names of a choice or a tick box, or the first
	 * other one. False when it asks for something that only the user can give, as a file.
	 */
	meet(when: string | undefined): boolean {
		for (const condition of when ? when.split('&') : []) {
			const m = WHEN_RE.exec(condition);
			const input = m && this.inputs.get(m[1]);
			if (!m || !input || this.holds(m[1], m[2], m[3])) {
				continue;
			}
			const values = m[3].split('|');
			const choices = input.kind === 'checkbox' ? ['no', 'yes'] : isChoice(input) ? (input.options ?? []).filter(option => !option.disabled).map(option => option.value) : [];
			const value = choices.find(choice => values.includes(choice) === (m[2] === '='));
			if (value !== undefined) {
				// The input may itself be on the page only with another choice
				this.meet(input.when);
				this.values.set(input.id, value);
				this.settle();
			}
		}
		return this.whenHolds(when);
	}

	/** Port of codeLine: the lines of code one line of the template renders to, none when one of its conditions fails. */
	private codeLine(s: string): string[] {
		for (let m = GUARD_RE.exec(s); m; m = GUARD_RE.exec(s)) {
			this.readIds.add(m[1]);
			if (!this.holds(m[1], m[2], m[3])) {
				return [];
			}
			s = s.slice(m[0].length);
		}
		if (!s) {
			return [''];
		}
		const written = (id: string) => {
			const value = this.inputRaw(id);
			this.readIds.add(id);
			if (!value && this.inputs.has(id)) {
				this.emptyIds.add(id);
			}
			return value;
		};
		// A value that is a whole Julia string has its backslashes, quotes and dollar signs escaped; one of several lines
		// becomes a line of code for each
		return s.replace(STRING_PLACEHOLDER_RE, (_, before: string, id: string) => `${before}"${written(id).replace(/[\\"$]/g, '\\$&')}"`)
			.replace(PLACEHOLDER_RE, (_, id: string) => written(id)).split('\n');
	}

	/** The code of a template, as its box shows it. */
	render(code: string): string {
		return code.trim().split('\n').flatMap(line => this.codeLine(line.trimEnd())).join('\n');
	}
}

/** Port of panelModels: the declared tabs, else one for each code branch that is not of every tab. */
export function panelModels(data: Pick<IScaffoldPanelData, 'models' | 'codeBranches'>): readonly IModelToggle[] {
	return data.models?.length ? data.models : (data.codeBranches ?? []).filter(branch => branch.model !== '*').map(branch => ({ id: branch.model, label: branch.model.charAt(0).toUpperCase() + branch.model.slice(1) }));
}

/** Port of buildCodeBranchesJs: the first code branch of the tab, else that of every tab. */
export function branchFor(data: Pick<IScaffoldPanelData, 'codeBranches'>, model: string): IModelCodeBranch | undefined {
	const branches = data.codeBranches ?? [];
	return branches.find(branch => branch.model !== '*' && branch.model === model) ?? branches.find(branch => branch.model === '*');
}

/** A code box of a panel, with its inputs at the values the page opens with, or at those the box is shown for. */
export interface ICodeBox {
	/** Its name in the panel, which no other box of the panel has: standard/example, standard/visualise/residuals, 2.1, 2.1/preview. */
	readonly box: string;
	readonly part: 'Example Code' | 'Next Step' | 'Step' | 'Step Action' | 'Row';
	/** The tab of a Classical panel it belongs to, by its id. */
	readonly tab?: string;
	readonly title: string;
	readonly description?: string;
	readonly language: string;
	/** When the box is on the page, beyond its tab: the conditions of its step and its own. */
	readonly when?: string;
	/** Whether the box is on the page as it opens. */
	readonly shownAtFirst: boolean;
	/** The code as the TOML has it, with its placeholders and conditions. */
	readonly template: string;
	/** The value of each input that `code` or `runnable` reads. */
	readonly inputs: Record<string, string>;
	/** The inputs whose value `runnable` writes and that have none. */
	readonly emptyInputs: readonly string[];
	/** The code as the box shows it. */
	readonly code: string;
	/** The boxes whose code the page runs before it, in their order. */
	readonly runsFirst: readonly string[];
	/** Their code, then its own: what a fresh session of its language needs to run it. */
	readonly runnable: string;
}

/** A piece of code and the name of its box. */
interface IPiece {
	readonly box: string;
	readonly code: string;
}

function codeBox(state: InputState, about: Pick<ICodeBox, 'part' | 'tab' | 'title' | 'description' | 'language' | 'when' | 'shownAtFirst'>, piece: IPiece, before: readonly IPiece[]): ICodeBox {
	const first = before.map(({ code }) => state.render(code));
	const code = state.render(piece.code);
	return { ...about, box: piece.box, template: piece.code.trim(), code, inputs: state.read(), emptyInputs: [...state.emptyIds], runsFirst: before.map(({ box }) => box), runnable: [...first, code].filter(text => text.trim()).join('\n\n') };
}

/** The boxes of the Next Steps, on the page of `tab` or of a panel of steps; `before` gives the code each runs after. */
function actionBoxes(data: IScaffoldPanelData, inputs: readonly IModelInput[], tab: string | undefined, before: (state: InputState) => readonly IPiece[]): ICodeBox[] {
	const model = tab ?? '';
	return (data.actionGroups ?? []).flatMap(group => (group.actions ?? []).filter(action => !action.command && availableFor(action.models, model)).map(action => {
		const state = new InputState(inputs, model);
		// Port of actionShown: a condition on an input that the tab hides does not apply
		const condition = action.when ? WHEN_RE.exec(action.when)?.[1] : undefined;
		const when = condition && (condition === 'model' || state.isShown(condition)) ? action.when : undefined;
		const shownAtFirst = state.whenHolds(when);
		state.meet(when);
		const sql = group.id === SQL_GROUP;
		return codeBox(state, { part: 'Next Step', tab, title: action.label, description: action.desc || undefined, language: sql ? 'sql' : 'julia', when: action.when, shownAtFirst }, { box: `${tab ? `${tab}/` : ''}${group.id}/${action.id}`, code: action.code }, sql ? [] : before(state));
	}));
}

/** Port of substepNumbers (stepsFlowchart.ts), whose file a script cannot load: an alternative has the number of the one before it. */
function substepNumbers(substeps: readonly IModelStep[]): number[] {
	let number = 0;
	return substeps.map(substep => substep.alternative && number ? number : ++number);
}

/** A step or a sub-step with what the order of its code needs. */
interface IFlatStep {
	readonly step: IModelStep;
	readonly box: string;
	readonly place: number;
	readonly when?: string;
}

/** Port of stepCodeEntries: the steps, each followed by its sub-steps; `row` is that of a Minimal panel they belong to. */
function flatSteps(steps: readonly IModelStep[], row: string | undefined): IFlatStep[] {
	const conditions = (...whens: (string | undefined)[]) => whens.filter(Boolean).join('&') || undefined;
	const flat = steps.flatMap((step, index) => {
		const numbers = substepNumbers(step.substeps ?? []);
		return [
			{ step, label: String(index + 1), when: conditions(step.when) },
			...(step.substeps ?? []).map((substep, sub) => ({ step: substep, label: `${index + 1}.${numbers[sub]}`, when: conditions(step.when, substep.when) })),
		];
	});
	const places = runPlaces(flat.map(({ step }) => step.runOrder));
	return flat.map(({ step, label, when }, index) => {
		// Alternatives share a number: the id of each tells them apart
		const box = flat.some((other, at) => at !== index && other.label === label) ? `${label}-${step.id}` : label;
		return { step, box: row ? `${row}/${box}` : box, place: places[index], when };
	});
}

/** Port of entriesBefore: the code of the steps that the page runs before the place `place`. */
function stepsBefore(flat: readonly IFlatStep[], state: InputState, place: number, owner: IFlatStep | undefined, needs: readonly string[] | undefined, language: string | undefined): IPiece[] {
	return flat.filter(({ step, place: own, when }) => step.code.trim()
		&& (step.language ?? '') === (language ?? '')
		&& (step.runFirst !== false || !!owner && !!step.runFirstFor?.includes(owner.step.id))
		&& (!step.runWhen?.length || step.runWhen.some(condition => state.whenHolds(condition)))
		&& own < place && (!needs || needs.includes(step.id))
		&& state.whenHolds(step.sets) && state.whenHolds(when),
	).sort((a, b) => a.place - b.place).map(({ box, step }) => ({ box, code: step.code }));
}

function stepBoxes(flat: readonly IFlatStep[], inputs: readonly IModelInput[]): ICodeBox[] {
	return flat.flatMap(flatStep => {
		const { step, box, place, when } = flatStep;
		const made = (part: ICodeBox['part'], piece: IPiece, title: string, description: string | undefined, condition: string | undefined, language: string | undefined, own: boolean): ICodeBox => {
			const state = new InputState(inputs, '');
			const shownAtFirst = state.whenHolds(condition);
			state.meet(condition);
			// Running a sub-step of a route chooses the route
			state.meet(step.sets);
			const needs = step.needs && (own ? step.needs : [...step.needs, step.id]);
			return codeBox(state, { part, title, description, language: language ?? 'julia', when: condition, shownAtFirst }, piece, stepsBefore(flat, state, own ? place : place + 1, flatStep, needs, language));
		};
		return [
			...(step.code.trim() ? [made('Step', { box, code: step.code }, step.title, step.intro || undefined, when, step.language, true)] : []),
			...step.actions.filter((action: IModelAction) => !action.command).map(action => made('Step Action', { box: `${box}/${action.id}`, code: action.code }, action.label, action.desc || undefined, [when, action.when].filter(Boolean).join('&') || undefined, undefined, false)),
		];
	});
}

/** The inputs of a panel in the order of its page, each with the step, or the row and the step, that has it. */
export function panelInputs(data: IScaffoldPanelData): { readonly place?: string; readonly input: IModelInput }[] {
	return [
		...(data.inputs ?? []).map(input => ({ input })),
		...flatSteps(data.steps ?? [], undefined).flatMap(({ step, box }) => step.inputs.map(input => ({ place: box, input }))),
		...(data.rows ?? []).flatMap(row => flatSteps(row.steps, row.id).flatMap(({ step, box }) => step.inputs.map(input => ({ place: box, input })))),
	];
}

/** Every code box of a panel, in the order of its page: for a Classical panel, tab by tab. */
export function codeBoxes(data: IScaffoldPanelData): ICodeBox[] {
	const inputs = panelInputs(data).map(({ input }) => input);
	const flat = flatSteps(data.steps ?? [], undefined);
	return [
		...panelModels(data).flatMap(({ id, label }) => {
			const branch = branchFor(data, id);
			const example = branch && { box: `${id}/example`, code: branch.code };
			return [
				...(example ? [codeBox(new InputState(inputs, id), { part: 'Example Code', tab: id, title: label, language: 'julia', shownAtFirst: true }, example, [])] : []),
				...actionBoxes(data, inputs, id, () => example ? [example] : []),
			];
		}),
		...stepBoxes(flat, inputs),
		...(flat.length ? actionBoxes(data, inputs, undefined, state => stepsBefore(flat, state, Infinity, undefined, undefined, undefined)) : []),
		...(data.rows ?? []).flatMap(row => [
			...(row.code.trim() ? [codeBox(new InputState(inputs, ''), { part: 'Row', title: row.title, description: row.description || undefined, language: 'julia', shownAtFirst: true }, { box: row.id, code: row.code }, [])] : []),
			...stepBoxes(flatSteps(row.steps, row.id), inputs),
		]),
	];
}
