/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../base/common/network.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { INotebookService } from '../../notebook/common/notebookService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { NotebookTextModel } from '../../notebook/common/model/notebookTextModel.js';
import { CellKind, CellEditType, ICellEditOperation } from '../../notebook/common/notebookCommon.js';
import { autoSelectJuliaKernel, isInAnotherLanguage } from './handlers/model.handler.js';
import { IModelService } from '../../../../editor/common/services/model.js';
import { ILanguageService } from '../../../../editor/common/languages/language.js';

/**
 * Makes Julia the default kernel for Jupyter notebooks in Pollis: whenever a notebook opens
 * with no kernel already selected, auto-select the Julia kernel (same helper used by the
 * webview "Notebook" action), but for a notebook whose metadata names another language, as Python, which Julia cannot
 * run. An explicit prior selection is left untouched. The code cells of an untitled notebook
 * become Julia with a kernel that runs Julia, but those in SQL, which such a kernel runs too, and those of a panel's code
 * in another language, which their metadata names (`pollis.language`); with any other kernel, as
 * DuckDB SQL (Pollis), they stay as they are.
 */
class JuliaDefaultNotebookKernel extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'pollis.juliaDefaultNotebookKernel';

	constructor(
		@INotebookService notebookService: INotebookService,
		@INotebookKernelService notebookKernelService: INotebookKernelService,
		@IModelService modelService: IModelService,
		@ILanguageService languageService: ILanguageService,
	) {
		super();

		const setCellsToJulia = (notebook: NotebookTextModel) => {
			if (notebook.uri.scheme !== Schemas.untitled) { return; }
			const kernel = notebookKernelService.getMatchingKernel(notebook).selected;
			if (!kernel?.supportedLanguages.includes('julia')) { return; }
			const juliaLanguageSelection = languageService.createById('julia');
			const edits: ICellEditOperation[] = [];
			notebook.cells.forEach((cell, index) => {
				if (cell.cellKind === CellKind.Code && cell.language !== 'julia' && cell.language !== 'sql' && !(cell.metadata.metadata as { readonly pollis?: { readonly language?: unknown } } | undefined)?.pollis?.language) {
					edits.push({ editType: CellEditType.CellLanguage, index, language: 'julia' });
					// Also update the open text model so the editor reflects the change immediately.
					const textModel = modelService.getModel(cell.uri);
					textModel?.setLanguage(juliaLanguageSelection);
				}
			});
			if (edits.length) {
				notebook.applyEdits(edits, true, undefined, () => undefined, undefined, false);
			}
		};

		const maybeSelectJulia = (notebook: NotebookTextModel) => {
			if (notebook.viewType !== 'jupyter-notebook') { return; }
			if (notebookKernelService.getMatchingKernel(notebook).selected) {
				// Kernel already selected — still ensure untitled cells are Julia.
				setCellsToJulia(notebook);
				return;
			}
			if (!isInAnotherLanguage(notebook)) {
				autoSelectJuliaKernel(notebook, notebookKernelService);
			}
		};

		// After kernel selection, switch untitled notebook cells to Julia.
		this._register(notebookKernelService.onDidChangeSelectedNotebooks(({ notebook }) => {
			const model = notebookService.getNotebookTextModel(notebook);
			if (model?.viewType === 'jupyter-notebook') {
				setCellsToJulia(model);
			}
		}));

		for (const notebook of notebookService.getNotebookTextModels()) {
			maybeSelectJulia(notebook);
		}
		this._register(notebookService.onDidAddNotebookDocument(maybeSelectJulia));
	}
}

registerWorkbenchContribution2(JuliaDefaultNotebookKernel.ID, JuliaDefaultNotebookKernel, WorkbenchPhase.AfterRestored);
