/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../../nls.js';
import { IModelInput } from '../common/model.types.js';

/**
 * The inputs of a panel filled from a connection of the Databases view (see `IModelInput.connection`): a library of the
 * connection, a table of the library chosen, the columns of the table chosen as tick boxes, and one of its columns. The
 * panel's handler (handlers/scaffoldConnections.ts) sends their choices as the connection is read, and again when it
 * changes; each input reads like any other, `{{id}}` in the code being the name chosen, or the columns ticked.
 */

/** Whether `input` is filled from a connection of the Databases view. */
export function isConnectionInput(input: IModelInput): boolean {
	return input.kind === 'library' || input.kind === 'table' || input.kind === 'columns' || input.kind === 'column';
}

/** The field of an input filled from a connection, with the line under it that says why it is empty. */
export function connectionInputHtml(input: IModelInput): string {
	const status = `<div class="small connection-status" data-connection-status="${input.id}"></div>`;
	if (input.kind === 'columns') {
		// The columns ticked, joined by commas, in a hidden field read as any input; all of them (*) when none is
		return `<input type="hidden" id="in-${input.id}" value="" data-default="*">
				<div class="connection-columns" data-connection-input="${input.id}" data-connection-kind="columns"></div>
				${status}`;
	}
	return `<select id="in-${input.id}" class="form-input" data-connection-input="${input.id}" data-connection-kind="${input.kind}"><option value=""></option></select>
				${status}`;
}

/** The styles of the inputs filled from a connection. */
export const connectionInputCss = `
		.connection-status:empty { display: none; }
		.connection-status { margin-top: 4px; }
		.connection-status.missing { color: var(--vscode-errorForeground); }
		/* The columns of a table, ticked to choose them: a grid as wide as the card, scrolled when long */
		.form-group:has(.connection-columns) { flex: 1 1 100%; }
		.connection-columns { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 2px 16px; max-height: 240px; overflow-y: auto; }
		.connection-columns:empty { display: none; }
		.connection-columns label { display: flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
		.connection-columns .column-type { color: var(--vscode-descriptionForeground); overflow: hidden; text-overflow: ellipsis; }
`;

/**
 * The script of the inputs filled from a connection, inside that of the scaffold, whose `inputRaw` and `onInputsChanged`
 * it uses: it tells the handler what is chosen (connectionInputs), and fills each input with the choices it sends back
 * (connectionChoices), keeping what was chosen while it is still there.
 */
export function connectionInputJs(): string {
	const text = JSON.stringify({
		all: localize('scaffoldConnections.all', "All the columns when none is ticked."),
	}).replace(/</g, '\\u003c');
	return `
		var CONNECTION_TEXT = ${text};
		var connectionBoxes = Array.prototype.slice.call(document.querySelectorAll('[data-connection-input]'));
		// The values the panel opens with wait for the choices of their inputs
		connectionBoxes.forEach(function(box) {
			var id = box.dataset.connectionInput;
			if (openingInputs[id]) { waitingChoices[id] = String(openingInputs[id]); }
		});
		// What is chosen in each input, for the handler to send the choices of the inputs that read it
		function postConnectionInputs() {
			if (!connectionBoxes.length) { return; }
			var values = {};
			connectionBoxes.forEach(function(box) { values[box.dataset.connectionInput] = inputRaw(box.dataset.connectionInput); });
			vscode.postMessage({ command: 'connectionInputs', values: values });
		}
		// A name as SQL writes it: quoted when it is not a plain name
		function sqlColumnName(name) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : '"' + name.replace(/"/g, '""') + '"'; }
		function columnsValue(box) {
			var names = Array.prototype.map.call(box.querySelectorAll('input:checked'), function(tick) { return sqlColumnName(tick.value); });
			document.getElementById('in-' + box.dataset.connectionInput).value = names.join(', ');
		}
		// The choices of one input; whether what it reads changed, as when the chosen library is no longer there
		function fillConnectionInput(box, choice) {
			var id = box.dataset.connectionInput;
			var before = inputRaw(id);
			var waiting = waitingChoices[id];
			if ((choice.options || []).length) { delete waitingChoices[id]; }
			var status = document.querySelector('[data-connection-status="' + id + '"]');
			if (status) {
				status.textContent = choice.status || (box.dataset.connectionKind === 'columns' && (choice.options || []).length ? CONNECTION_TEXT.all : '');
				status.classList.toggle('missing', !!choice.error);
			}
			if (box.dataset.connectionKind === 'columns') {
				var ticked = {};
				Array.prototype.forEach.call(box.querySelectorAll('input:checked'), function(tick) { ticked[tick.value] = true; });
				// The names a value lists, a quoted one with its quotes
				((waiting || '').match(/"(?:[^"]|"")*"|[^,\\s]+/g) || []).forEach(function(name) { ticked[name] = true; });
				box.textContent = '';
				(choice.options || []).forEach(function(option) {
					var label = document.createElement('label');
					label.title = option.label + (option.detail ? ' (' + option.detail + ')' : '');
					var tick = document.createElement('input');
					tick.type = 'checkbox';
					tick.value = option.value;
					tick.checked = !!ticked[option.value] || (!!waiting && !!ticked[sqlColumnName(option.value)]);
					var type = document.createElement('span');
					type.className = 'column-type';
					type.textContent = option.detail || '';
					label.append(tick, document.createTextNode(option.label), type);
					box.appendChild(label);
				});
				columnsValue(box);
			} else {
				var current = box.value || waiting;
				box.textContent = '';
				var placeholder = document.createElement('option');
				placeholder.value = '';
				placeholder.textContent = choice.placeholder || '';
				box.appendChild(placeholder);
				(choice.options || []).forEach(function(option) {
					var item = document.createElement('option');
					item.value = option.value;
					item.textContent = option.label;
					item.selected = option.value === current;
					box.appendChild(item);
				});
			}
			return inputRaw(id) !== before;
		}
		connectionBoxes.forEach(function(box) {
			// Heard before the box of the inputs hears of it, so that the code reads the columns ticked
			box.addEventListener('input', function() {
				if (box.dataset.connectionKind === 'columns') { columnsValue(box); } else { postConnectionInputs(); }
			});
		});
		window.addEventListener('message', function(event) {
			var msg = event.data;
			if (!msg || msg.command !== 'connectionChoices' || !msg.choices) { return; }
			var changed = false;
			connectionBoxes.forEach(function(box) {
				var choice = msg.choices[box.dataset.connectionInput];
				if (choice && fillConnectionInput(box, choice)) { changed = true; }
			});
			if (changed) {
				onInputsChanged();
				postConnectionInputs();
			}
		});
		postConnectionInputs();
`;
}
