/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IModelPaper } from '../../model/browser/common/model.types.js';
import { citedAuthors, ReferenceLibrary, referencePaper } from '../../model/browser/common/referenceLibrary.js';
import { parseToml, TomlValue } from '../../model/browser/common/tomlPanelData.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { MODELZOO_METADATA } from '../../model/browser/webviews/modelZoo.data.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueDetailSection, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { compareCss } from './compareShared.js';
import { POLLIS_COMPETITIONS_DATASETS_PATH } from './forecastingCatalogue.js';
import { juliaPackageFolder, projectVersion } from './juliaPackages.js';

// Compose > Prediction Challenges > Model Zoo, in the Catalogue style of the scaffold (scaffoldCatalogue.ts): the Model Catalog of
// PollisCompetitions.jl, a row for each model that a benchmark or competition of the package scored, with the
// benchmarks and competitions that scored it and on how many datasets, the package and language it was run in, and
// where it is in Julia: the registered package that has its estimator, and whether that package was checked to give
// the published scores. The page reads the files of the installed package, metadata/models.toml, benchmarks.toml and
// datasets.toml, each time it loads.

/** The command that opens the Model Zoo. */
export const MODEL_ZOO_COMMAND_ID = 'pollis.competitions.modelZoo';

/** The name of the page for the rows the user chose (webviewPager.ts). */
const ROWS_PAGE = 'modelZoo';

const MODELS_PATH = 'metadata/models.toml';
const BENCHMARKS_PATH = 'metadata/benchmarks.toml';

/** A paper of a model, by its key in PollisReferences, and its role: Methodology, Software or Other. */
interface IModelReference {
	readonly key: string;
	readonly role: string;
}

/** A model of the Model Catalog, as the page shows it. */
interface IZooModel {
	readonly id: string;
	readonly name: string;
	readonly family: string;
	readonly method: string;
	readonly package?: string;
	readonly language?: string;
	/** The registered Julia package that has its estimator, without `.jl`; none when no package has it. */
	readonly julia?: string;
	/** Whether that package, run on the benchmark's splits, gives the published scores. */
	readonly checked?: boolean;
	readonly references: readonly IModelReference[];
	/** The benchmarks and competitions that scored it, as the split protocols of its runs name them. */
	readonly scoredIn: readonly string[];
	/** The ids of the datasets it was scored on. */
	readonly datasets: readonly string[];
}

function text(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

/** The tables of an array of tables of a TOML file, none when it has none. */
function tables(value: unknown): TomlValue[] {
	return Array.isArray(value) ? value.filter((item): item is TomlValue => typeof item === 'object' && item !== null && !Array.isArray(item)) : [];
}

/**
 * The model, dataset and split protocol of each run of benchmarks.toml. The file is long, written by the package
 * with one key to a line, so its lines are read in place of the whole TOML.
 */
function readRuns(content: string): { model: string; dataset: string; protocol: string }[] {
	const runs: { model: string; dataset: string; protocol: string }[] = [];
	let run: { model?: string; dataset?: string; protocol?: string } | undefined;
	const close = () => {
		if (run?.model && run.dataset && run.protocol) {
			runs.push({ model: run.model, dataset: run.dataset, protocol: run.protocol });
		}
	};
	for (const line of content.split('\n')) {
		if (line.startsWith('[[runs]]')) {
			close();
			run = {};
			continue;
		}
		const match = /^(?<key>model_id|dataset_id|split_protocol) = (?<value>"(?:[^"\\]|\\.)*")\s*$/.exec(line);
		if (run && match?.groups) {
			const value: unknown = JSON.parse(match.groups.value);
			if (typeof value === 'string') {
				if (match.groups.key === 'model_id') {
					run.model = value;
				} else if (match.groups.key === 'dataset_id') {
					run.dataset = value;
				} else {
					run.protocol = value;
				}
			}
		}
	}
	close();
	return runs;
}

/** The benchmark or competition a split protocol names, before its colon. */
function scoredIn(protocol: string): string {
	const colon = protocol.indexOf(':');
	return (colon < 0 ? protocol : protocol.slice(0, colon)).trim();
}

/** The models of the Model Catalog of the package in `folder`, with the runs that scored them, and the names of the datasets. */
async function readZoo(fileService: IFileService, folder: URI): Promise<{ models: IZooModel[]; datasetNames: Record<string, string> }> {
	const read = async (path: string) => (await fileService.readFile(joinPath(folder, path))).value.toString();
	const [modelsToml, benchmarksToml, datasetsToml] = await Promise.all([read(MODELS_PATH), read(BENCHMARKS_PATH), read(POLLIS_COMPETITIONS_DATASETS_PATH)]);

	const datasetNames: Record<string, string> = {};
	for (const dataset of tables(parseToml(datasetsToml).datasets)) {
		const id = text(dataset.dataset_id);
		if (id) {
			datasetNames[id] = text(dataset.dataset_name) ?? id;
		}
	}

	const scored = new Map<string, { scoredIn: Set<string>; datasets: Set<string> }>();
	for (const run of readRuns(benchmarksToml)) {
		let entry = scored.get(run.model);
		if (!entry) {
			entry = { scoredIn: new Set(), datasets: new Set() };
			scored.set(run.model, entry);
		}
		entry.scoredIn.add(scoredIn(run.protocol));
		entry.datasets.add(run.dataset);
	}

	const models: IZooModel[] = [];
	for (const entry of tables(parseToml(modelsToml).models)) {
		const id = text(entry.model_id);
		if (!id) {
			continue;
		}
		const references = tables(entry.references).flatMap(reference => {
			const key = text(reference.bibtex_key);
			return key ? [{ key, role: text(reference.role) ?? '' }] : [];
		});
		const runs = scored.get(id);
		models.push({
			id,
			name: text(entry.model_name) ?? id,
			family: text(entry.estimator_family) ?? '',
			method: text(entry.estimator_method) ?? '',
			package: text(entry.package),
			language: text(entry.language),
			julia: text(entry.julia_package),
			checked: typeof entry.julia_checked === 'boolean' ? entry.julia_checked : undefined,
			references,
			scoredIn: runs ? [...runs.scoredIn].sort() : [],
			datasets: runs ? [...runs.datasets].sort() : [],
		});
	}
	return { models, datasetNames };
}

/** The texts of the rows and their details, made here as the handler makes the rows. */
function rowTexts() {
	return {
		notYet: localize('modelZoo.notYet', "Not Yet"),
		yes: localize('modelZoo.yes', "Yes"),
		no: localize('modelZoo.no', "No"),
		checkedHint: localize('modelZoo.checkedHint', "Yes when the Julia package, run on the benchmark's splits, gives the published scores; No when it has the same estimator but has not been checked against them"),
		papers: localize('modelZoo.papers', "Papers"),
		scoredOn: (count: number) => localize('modelZoo.scoredOn', "Datasets It Was Scored On ({0})", count),
		methodology: localize('modelZoo.methodology', "Methodology"),
		software: localize('modelZoo.software', "Software"),
		other: localize('modelZoo.other', "Other"),
	};
}

/**
 * A model as a row of the catalogue: its name, family, method, the benchmarks and competitions that scored it, the
 * number of datasets, the package and language it was run in, the Julia package that has it and whether it was
 * checked; its papers and datasets in its details.
 */
function zooRow(model: IZooModel, datasetNames: Record<string, string>, papers: Record<string, IModelPaper>, text: ReturnType<typeof rowTexts>): ICatalogueRow {
	const details: ICatalogueDetailSection[] = [];
	if (model.references.length) {
		details.push({
			heading: text.papers,
			lines: model.references.map(reference => {
				const paper = papers[reference.key];
				const label = reference.role === 'Methodology' ? text.methodology : reference.role === 'Software' ? text.software : reference.role ? text.other : undefined;
				const url = paper?.doi ? `https://doi.org/${paper.doi}` : paper?.url;
				return {
					...(label ? { label } : {}),
					text: paper ? `${paper.authors} (${paper.year}). ${paper.title}${paper.journal ? `. ${paper.journal}` : ''}.` : reference.key,
					...(url ? { url, urlText: paper?.doi || url } : {}),
				};
			}),
		});
	}
	if (model.datasets.length) {
		details.push({
			heading: text.scoredOn(model.datasets.length),
			lines: [{ text: model.datasets.map(id => datasetNames[id] || id).sort((a, b) => a.localeCompare(b)).join(', ') }],
		});
	}
	return {
		id: model.id,
		search: model.name.toLowerCase(),
		cells: {
			name: { text: model.name },
			family: { tags: model.family ? [{ value: model.family }] : [] },
			method: { tags: model.method ? [{ value: model.method }] : [] },
			scoredIn: { tags: model.scoredIn.map(value => ({ value })) },
			datasets: { number: model.datasets.length },
			original: {
				...(model.package ? { text: model.package, yellow: true, sort: `${model.package} ${model.language ?? ''}` } : {}),
				tags: model.language ? [{ value: model.language, field: 'language' }] : [],
			},
			julia: model.julia ? { tags: [{ value: `${model.julia}.jl`, yellow: true }], sort: model.julia } : { text: text.notYet, muted: true },
			checked: model.checked === undefined ? {} : { text: model.checked ? text.yes : text.no, muted: !model.checked, hint: text.checkedHint, sort: model.checked ? 0 : 1 },
		},
		...(details.length ? { details } : {}),
	};
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens the Model Zoo, or shows it again when it is open. */
async function openModelZooPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const fileService = accessor.get(IFileService);
	const editorService = accessor.get(IEditorService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('modelZoo.title', "Model Zoo");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.modelZoo',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, 40)));
	const post = (message: object) => webviewInput.webview.postMessage(message);
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'modelZoo', title, MODELZOO_METADATA.modelZoo, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	/** The works of PollisReferences, as a panel lists them, by their keys. */
	const library = new ReferenceLibrary(fileService, pathService.userHome({ preferLocal: true }));

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return post(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'modelZoo', title, MODELZOO_METADATA.modelZoo, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	const sendState = async () => {
		const folder = await juliaPackageFolder(fileService, pathService, 'PollisCompetitions');
		if (!folder) {
			send({ command: 'state', error: localize('modelZoo.noPackage', "PollisCompetitions.jl is not on this computer. Score Models installs it when it runs a method; open this page again once it is installed.") });
			return;
		}
		const [{ models, datasetNames }, version, { references }] = await Promise.all([readZoo(fileService, folder), projectVersion(fileService, folder), library.pollis()]);
		const keys = new Set(models.flatMap(model => model.references.map(reference => reference.key)));
		const papers: Record<string, IModelPaper> = {};
		for (const reference of references.filter(candidate => keys.has(candidate.key))) {
			// Its authors as Pollis cites them: three at most, else the first and et al.
			papers[reference.key] = { ...referencePaper(reference), authors: citedAuthors(reference) };
		}
		const text = rowTexts();
		const inJulia = models.filter(model => model.julia);
		send({
			command: 'state',
			rows: models.map(model => zooRow(model, datasetNames, papers, text)),
			summary: localize('modelZoo.inPackage', "{0} of them in a Julia package, {1} checked against the published scores", inJulia.length, inJulia.filter(model => model.checked).length),
			countHint: version ? localize('modelZoo.version', "PollisCompetitions.jl {0}", version) : '',
		});
	};

	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await sendState().catch(error => send({ command: 'state', error: toErrorMessage(error) }));
			} else if (message.command === 'rows' && hasKey(message, { rows: true })) {
				storeRows(storageService, ROWS_PAGE, message.rows);
			} else if (message.command === 'link' && hasKey(message, { url: true }) && typeof message.url === 'string' && /^https?:\/\//.test(message.url)) {
				await openInBrowser(message.url, commandService);
			}
		} catch (error) {
			notificationService.error(toErrorMessage(error));
		}
	}));
}

/** The page, showing `rows` rows at a time at first: its texts and columns come from here, its rows from the `state` message. */
function pageOptions(rows: number): ICataloguePage {
	return {
		title: localize('modelZoo.title', "Model Zoo"),
		omitPoweredBy: !MODELZOO_METADATA.modelZoo.packages.length,
		introHtml: localize('modelZoo.intro', "Model Zoo lists the models that the benchmarks and competitions of PollisCompetitions.jl scored, from its Model Catalog: each model's family and method, the benchmarks and competitions that scored it, the number of datasets it was scored on, and the package and language it was run in. In Julia names the registered Julia package that has the model's estimator, in Julia or bound to the library the original runs, and Checked says whether that package, run on the benchmark's splits, gives the published scores. Search finds a model by its name; Filter by shows the values of a column, to tick those to keep, and a value in a cell filters by it when clicked; a column heading sorts the rows. Expand shows the model's papers and the datasets it was scored on."),
		extraCss: `${compareCss}
		.container { max-width: 1300px; }`,
		rows,
		columns: [
			{ id: 'name', label: localize('modelZoo.model', "Model"), hint: localize('modelZoo.modelHint', "The model's name, with its configuration when the benchmark scored several: default, tuned, or tuned and ensembled"), kind: 'title' },
			{ id: 'family', label: localize('modelZoo.family', "Family"), hint: localize('modelZoo.familyHint', "The family of the model's estimator"), filter: true },
			{ id: 'method', label: localize('modelZoo.method', "Method"), hint: localize('modelZoo.methodHint', "The method the model estimates with; that of a Hybrid model names the methods it combines"), filter: true },
			{ id: 'scoredIn', label: localize('modelZoo.scoredIn', "Scored In"), hint: localize('modelZoo.scoredInHint', "The benchmarks and competitions that scored the model"), filter: true },
			{ id: 'datasets', label: localize('modelZoo.datasets', "Datasets"), hint: localize('modelZoo.datasetsHint', "The number of datasets of PollisCompetitions.jl the model was scored on"), kind: 'number' },
			{ id: 'original', label: localize('modelZoo.original', "Original"), hint: localize('modelZoo.originalHint', "The package the benchmark ran the model with, else the code its paper published, and its language") },
			{ id: 'julia', label: localize('modelZoo.julia', "In Julia"), hint: localize('modelZoo.juliaHint', "The registered Julia package that has the model's estimator, in Julia or bound to the library the original runs; Not Yet when no package has it"), filter: true },
			{ id: 'checked', label: localize('modelZoo.checked', "Checked"), hint: localize('modelZoo.checkedHint', "Yes when the Julia package, run on the benchmark's splits, gives the published scores; No when it has the same estimator but has not been checked against them"), filter: true },
		],
		// Filter by also offers the language, which the column Original shows
		filters: [{ id: 'language', label: localize('modelZoo.language', "Language"), hint: localize('modelZoo.languageHint', "The language of the package the benchmark ran the model with") }],
		text: {
			count: localize('modelZoo.count', "{0} of {1} models"),
			searchHint: localize('modelZoo.searchHint', "The models whose name holds these words"),
			noMatch: localize('modelZoo.noMatch', "No model matches the search and the filters."),
			loading: localize('modelZoo.loading', "Reading the Model Catalog of PollisCompetitions.jl..."),
			unreadable: localize('modelZoo.unreadable', "The Model Catalog could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(rows: number): string {
	return buildCatalogueHtml(pageOptions(rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({ id: MODEL_ZOO_COMMAND_ID, title: localize2('modelZoo.action', "Model Zoo..."), category: localize2('modelZoo.category', "Challenges"), f1: true });
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openModelZooPage(accessor);
	}
});
