/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { hasKey } from '../../../../base/common/types.js';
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
import { ATR_BENCHMARKS_COMMAND_ID, ATR_TASKS, IAtrBenchmark, IAtrBenchmarkTables, IAtrLeaderboard, IAtrMetric } from '../../compose/common/atrBenchmarks.js';
import { citedAuthors, IReference, ReferenceLibrary } from '../../model/browser/common/referenceLibrary.js';
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerSavableCataloguePage } from '../../model/browser/handlers/savedCatalogue.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueCell, ICatalogueDetailLine, ICatalogueOverviewRow, ICataloguePage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { paperLine } from './atrModelsPage.js';

// Text Recognition Benchmarks, from Explore > Automatic Text Transcription > Browse Text Recognition Benchmarks... (explore.contribution.ts). A page of the
// scaffold in the Catalogue style, as Text Recognition Models by Script Type (atrModelsPage.ts): the leaderboards, grouped by task, in a pane that
// closes, then the benchmarks of automatic text recognition on which models are scored, for line detection,
// recognition, layout, document parsing and map text, to search, filter and sort, each opening at its source and its
// details under Expand. Everything it shows comes from the tables benchmarks, leaderboards and metrics of PollisATR
// (the command ATR_BENCHMARKS_COMMAND_ID), which atrBenchmarks.ts writes. It shares the Learn More of the Transcription
// page (transcription.toml), whose Text Recognition Benchmarks wiki describes them.

/** The command that opens the page, from Explore > Automatic Text Transcription > Browse Text Recognition Benchmarks... */
export const ATR_BENCHMARKS_PAGE_COMMAND_ID = 'pollis.transcription.atrBenchmarks';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'atrBenchmarks';

/** A value no source gives. */
const DASH = '–';

/** The most values a cell shows as tags; past it, their number, the pointer on it naming them. */
const MOST_TAGS = 5;

/** The texts of the cells and details, made with `localize` once for all the rows. */
function rowTexts() {
	return {
		benchmark: localize('atrBenchmarks.benchmarkDetails', "Benchmark"),
		leaderboards: localize('atrBenchmarks.leaderboardsDetails', "Leaderboards"),
		papers: localize('atrBenchmarks.papersDetails', "Papers"),
		holds: localize('atrBenchmarks.holds', "What It Holds"),
		images: localize('atrBenchmarks.images', "Images"),
		documentTypes: localize('atrBenchmarks.documentTypes', "Document Types"),
		data: localize('atrBenchmarks.data', "Data"),
		scoring: localize('atrBenchmarks.scoring', "Scoring"),
		notPublished: localize('atrBenchmarks.notPublished', "Not yet published"),
		published: localize('atrBenchmarks.published', "Published"),
		withheld: localize('atrBenchmarks.withheld', "Not Published"),
		publishedHint: localize('atrBenchmarks.publishedHint', "The authoritative transcriptions or marks of its test pages are published with them: a model is scored on one's own computer"),
		withheldHint: localize('atrBenchmarks.withheldHint', "The test pages are published without their authoritative transcriptions or marks: a model is scored by sending its results to the leaderboard's site"),
		rankedBy: localize('atrBenchmarks.rankedByLine', "{0}, ranked by {1}"),
		lowerBetter: localize('atrBenchmarks.lowerBetter', "{0}: {1}; lower is better"),
		higherBetter: localize('atrBenchmarks.higherBetter', "{0}: {1}; higher is better"),
		count: localize('atrBenchmarks.languageCount', "{0} languages"),
		abbreviation: localize('atrBenchmarks.abbreviation', "{0} = {1}"),
		legend: localize('atrBenchmarks.legend', "Abbreviations: {0}."),
	};
}
type RowTexts = ReturnType<typeof rowTexts>;

/** A cell for a value that may be missing: a dash when it is, with the note on it as its hint. */
function textCell(value: string | null, note: string | undefined, url?: string): ICatalogueCell {
	return value === null ? { text: DASH, ...(note ? { hint: note } : {}) } : { text: value, ...(note ? { hint: note } : {}), ...(url ? { url } : {}) };
}

/** A number cell, written with separators of thousands, or a dash. */
function numberCell(value: number | null, note: string | undefined, unit = ''): ICatalogueCell {
	return value === null ? { text: DASH, sort: -1, ...(note ? { hint: note } : {}) } : { text: `${value.toLocaleString('en-US')}${unit}`, sort: value, ...(note ? { hint: note } : {}) };
}

/** A cell of tags, each filtering by itself; past `MOST_TAGS` their number, the pointer on it naming them. */
function tagsCell(values: readonly string[] | null, note: string | undefined, count?: string): ICatalogueCell {
	if (values === null || !values.length) {
		return textCell(null, note);
	}
	if (count && values.length > MOST_TAGS) {
		return { text: count.replace('{0}', String(values.length)), sort: values.length, hint: [values.join(', '), note].filter(part => part).join('. ') };
	}
	return { tags: values.map(value => ({ value })), ...(note ? { hint: note } : {}) };
}

/** A metric as the page writes it: by its abbreviation when it is well known, as CER, otherwise by its name. */
function metricLabel(metric: IAtrMetric): string {
	return metric.well_known ? metric.abbreviation : metric.name;
}

/** The metrics of `ids` as the page writes them, one after another. */
function metricLabels(ids: readonly string[], metrics: ReadonlyMap<string, IAtrMetric>): string {
	return ids.map(id => {
		const metric = metrics.get(id);
		return metric ? metricLabel(metric) : id;
	}).join(', ');
}

/** What the metrics shown by their abbreviations stand for, said under the leaderboards. */
function metricLegend(tables: IAtrBenchmarkTables, metrics: ReadonlyMap<string, IAtrMetric>, text: RowTexts): string | undefined {
	const used = new Set(tables.leaderboards.flatMap(leaderboard => [...leaderboard.metrics, leaderboard.ranked_by]));
	const known = [...metrics.values()].filter(metric => metric.well_known && used.has(metric.id));
	return known.length ? text.legend.replace('{0}', known.map(metric => text.abbreviation.replace('{0}', metric.abbreviation).replace('{1}', metric.name)).join('; ')) : undefined;
}

/** A value kept on one line: its spaces made non-breaking, and no break at a dash, as in 1623\u20132012. */
function oneLine(value: string): string {
	return value.replace(/ /g, '\u00a0').replace(/\u2013/g, '\u2060\u2013\u2060');
}

/** A metric by its label, the pointer on it saying what it is and which way is better. */
function metricHint(metric: IAtrMetric, text: RowTexts): string {
	return (metric.better === 'Lower' ? text.lowerBetter : text.higherBetter).replace('{0}', metric.name).replace('{1}', metric.description);
}

/** The work a reference key names, as "Diem et al. (2019)". */
function citation(reference: IReference | undefined): string | undefined {
	return reference ? `${citedAuthors(reference)} (${reference.year ?? ''})` : undefined;
}

/** The link of a work: its DOI, or its page. */
function referenceUrl(reference: IReference | undefined): string | undefined {
	return reference?.doi ? `https://doi.org/${reference.doi}` : reference?.url;
}

/** A benchmark as a row of the catalogue: its cells, the words Search finds it by, and its details. */
function benchmarkRow(benchmark: IAtrBenchmark, leaderboards: readonly IAtrLeaderboard[], metrics: ReadonlyMap<string, IAtrMetric>, papers: ReadonlyMap<string, IReference>, text: RowTexts): ICatalogueRow {
	const note = (column: string) => benchmark.notes[column];
	const paper = papers.get(benchmark.reference);
	const leaderboardLines = leaderboards.map((leaderboard): ICatalogueDetailLine => ({
		label: leaderboard.track,
		text: [text.rankedBy.replace('{0}', metricLabels(leaderboard.metrics, metrics)).replace('{1}', metricLabels([leaderboard.ranked_by], metrics)), leaderboard.status, leaderboard.note].filter(part => part).join('. '),
		url: leaderboard.url,
		urlText: leaderboard.host,
	}));
	const keys = [...new Set([benchmark.reference, ...leaderboards.map(leaderboard => leaderboard.reference).filter((key): key is string => !!key)])];
	const paperLines = keys.map(key => papers.get(key)).filter((reference): reference is IReference => !!reference).map(paperLine);
	const languages = benchmark.languages ?? [];
	return {
		id: benchmark.id,
		search: [benchmark.name, ...benchmark.tasks, ...benchmark.material, ...languages, ...(benchmark.scripts ?? []), benchmark.holds].join(' '),
		// Its name for the Benchmark filter, which the overview's cells set; its languages, when its cell gives only their number
		values: { benchmark: [benchmark.name], ...(languages.length > MOST_TAGS ? { languages } : {}) },
		cells: {
			name: { text: benchmark.name, url: benchmark.url },
			tasks: tagsCell(benchmark.tasks, undefined),
			material: tagsCell(benchmark.material, note('material')),
			languages: tagsCell(benchmark.languages, note('languages'), text.count),
			scripts: tagsCell(benchmark.scripts, note('scripts')),
			period: textCell(benchmark.period === null ? null : oneLine(benchmark.period), note('period')),
			pages: numberCell(benchmark.pages, note('pages')),
			testPages: numberCell(benchmark.test_pages, note('test_pages')),
			lines: numberCell(benchmark.lines, note('lines')),
			annotations: tagsCell(benchmark.annotations, note('annotations')),
			testLabels: benchmark.test_labels_public === null
				? textCell(null, note('test_labels_public'))
				: { tags: [{ value: benchmark.test_labels_public ? text.published : text.withheld }], hint: benchmark.test_labels_public ? text.publishedHint : text.withheldHint },
			scoring: benchmark.scoring === null ? textCell(null, note('scoring')) : { tags: [{ value: benchmark.scoring }], ...(note('scoring') ? { hint: note('scoring') } : {}) },
			size: numberCell(benchmark.size_gb, note('size_gb'), ' GB'),
			licence: benchmark.licence === null ? textCell(null, note('licence')) : { tags: [{ value: benchmark.licence }], ...(note('licence') ? { hint: note('licence') } : {}) },
			year: { tags: [{ value: String(benchmark.year) }] },
			describedIn: textCell(citation(paper) ?? null, undefined, referenceUrl(paper)),
		},
		details: [
			{
				heading: text.benchmark,
				lines: [
					{ label: text.holds, text: benchmark.holds },
					...(benchmark.images !== null ? [{ label: text.images, text: [benchmark.images.toLocaleString('en-US'), note('images')].filter(part => part).join('. ') }] : []),
					...(benchmark.document_types !== null ? [{ label: text.documentTypes, text: [String(benchmark.document_types), note('document_types')].filter(part => part).join('. ') }] : []),
					benchmark.data_url
						? { label: text.data, text: note('data_url') ?? '', url: benchmark.data_url, urlText: benchmark.data_url.replace(/^https:\/\//, '') }
						: { label: text.data, text: note('data_url') ?? text.notPublished },
					...(benchmark.scoring ? [{ label: text.scoring, text: [benchmark.scoring, note('scoring')].filter(part => part).join('. ') }] : []),
				],
			},
			...(leaderboardLines.length ? [{ heading: text.leaderboards, lines: leaderboardLines }] : []),
			...(paperLines.length ? [{ heading: text.papers, lines: paperLines }] : []),
		],
	};
}

/** The rows of the overview: under each task, its leaderboards, each benchmark's name showing it in the table below. */
function leaderboardRows(tables: IAtrBenchmarkTables, metrics: ReadonlyMap<string, IAtrMetric>, text: RowTexts): ICatalogueOverviewRow[] {
	const benchmarks = new Map(tables.benchmarks.map(benchmark => [benchmark.id, benchmark] as const));
	const metricCell = (ids: readonly string[]): ICatalogueCell => ({
		text: metricLabels(ids, metrics),
		hint: ids.map(id => metrics.get(id)).filter((metric): metric is IAtrMetric => !!metric).map(metric => metricHint(metric, text)).join('\n'),
	});
	return ATR_TASKS.flatMap(task => {
		const leaderboards = tables.leaderboards.filter(leaderboard => leaderboard.task === task);
		if (!leaderboards.length) {
			return [];
		}
		return [
			{ id: `task:${task}`, heading: task },
			...leaderboards.map((leaderboard): ICatalogueOverviewRow => {
				const name = benchmarks.get(leaderboard.benchmark)?.name ?? leaderboard.benchmark;
				return {
					id: leaderboard.id,
					cells: {
						track: { text: leaderboard.track, url: leaderboard.url, ...(leaderboard.note ? { hint: leaderboard.note } : {}) },
						benchmark: { text: name, filter: { field: 'benchmark', value: name } },
						host: { text: leaderboard.host },
						metrics: metricCell(leaderboard.metrics),
						rankedBy: metricCell([leaderboard.ranked_by]),
						status: { text: oneLine(leaderboard.status) },
					},
				};
			}),
		];
	});
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Text Recognition Benchmarks, or shows it again when it is open. */
async function openAtrBenchmarksPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const editorService = accessor.get(IEditorService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('atrBenchmarks.title', "Text Recognition Benchmarks");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.transcription.atrBenchmarks',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, 40)));
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, TRANSCRIPTION_METADATA.transcription, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));
	const userHome = pathService.userHome({ preferLocal: true });
	/** The works of PollisReferences, by their keys. */
	const library = new ReferenceLibrary(fileService, userHome);

	/** The state shown last, which Save Panel As saves. */
	let shownState: ICatalogueState | undefined;
	const send = (state: ICatalogueState) => {
		shownState = state;
		return webviewInput.webview.postMessage(state);
	};
	disposables.add(registerSavableCataloguePage(webviewInput, commandService, 'atrBenchmarks', title, TRANSCRIPTION_METADATA.transcription, () => pageOptions(storedRows(storageService, ROWS_PAGE, 40)), () => shownState));
	const sendState = async () => {
		const [tables, { references }] = await Promise.all([commandService.executeCommand<IAtrBenchmarkTables>(ATR_BENCHMARKS_COMMAND_ID), library.pollis()]);
		if (!tables) {
			throw new Error(localize('atrBenchmarks.noTables', "PollisATR gave no benchmarks"));
		}
		const metrics = new Map(tables.metrics.map(metric => [metric.id, metric] as const));
		const papers = new Map(references.map(reference => [reference.key, reference] as const));
		const text = rowTexts();
		await send({
			command: 'state',
			rows: tables.benchmarks.map(benchmark => benchmarkRow(benchmark, tables.leaderboards.filter(leaderboard => leaderboard.benchmark === benchmark.id), metrics, papers, text)),
			overview: leaderboardRows(tables, metrics, text),
			overviewLegend: metricLegend(tables, metrics, text),
			summary: localize('atrBenchmarks.summary', "{0} leaderboards, {1} metrics", tables.leaderboards.length, tables.metrics.length),
			countHint: joinPath(userHome, '.pollis', 'atr', 'PollisATR.duckdb').fsPath,
		});
	};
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
	const intro = localize('atrBenchmarks.intro', "Benchmarks on which models of automatic text recognition are scored, for line detection, recognition, document parsing and map text, and their leaderboards. A name opens its source; Expand shows its data, leaderboards and papers.");
	return {
		title: localize('atrBenchmarks.title', "Text Recognition Benchmarks"),
		omitPoweredBy: true,
		introHtml: htmlEsc(intro),
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }
		/* The benchmarks centred in their columns, as the models of Text Recognition Models by Script Type; headings and tags on one line */
		.catalogue table:not(.overview) thead th, .catalogue table:not(.overview) thead th.number, .catalogue tr.catalogueRow td, .catalogue tr.catalogueRow td.number { text-align: center; }
		.catalogue th, .catalogue button.tag { white-space: nowrap; }`,
		rows,
		sortColumn: 'name',
		overview: {
			heading: localize('atrBenchmarks.leaderboardsHeading', "Leaderboards"),
			columns: [
				{ id: 'track', label: localize('atrBenchmarks.track', "Leaderboard"), hint: localize('atrBenchmarks.trackHint', "The leaderboard, or its track, a link to where it is"), kind: 'title' },
				{ id: 'benchmark', label: localize('atrBenchmarks.benchmark', "Benchmark"), hint: localize('atrBenchmarks.benchmarkHint', "The benchmark it ranks models on; a click shows it in the table below") },
				{ id: 'host', label: localize('atrBenchmarks.host', "Host"), hint: localize('atrBenchmarks.hostHint', "Where it is: an article, a competition's site, the Robust Reading Competition site, GitHub or a project's site") },
				{ id: 'metrics', label: localize('atrBenchmarks.metrics', "Metrics"), hint: localize('atrBenchmarks.metricsHint', "The measures it gives, by their names, or by their abbreviations when they are well known, explained under the table; the pointer on them says what each is and which way is better") },
				{ id: 'rankedBy', label: localize('atrBenchmarks.rankedBy', "Ranked By"), hint: localize('atrBenchmarks.rankedByHint', "The measure it ranks models by") },
				{ id: 'status', label: localize('atrBenchmarks.status', "Status"), hint: localize('atrBenchmarks.statusHint', "Live: kept up to date, or open to new entries; Closed: the final results of a competition; Published Table: a table of an article") },
			],
			filterHint: localize('atrBenchmarks.filterHint', "Show this benchmark in the table below"),
			openHint: '',
			closeHint: '',
		},
		tableHeading: localize('atrBenchmarks.tableHeading', "Benchmarks"),
		filters: [{ id: 'benchmark', label: localize('atrBenchmarks.benchmarkFilter', "Benchmark"), hint: localize('atrBenchmarks.benchmarkFilterHint', "The benchmark's name") }],
		columns: [
			{ id: 'name', label: localize('atrBenchmarks.name', "Name"), hint: localize('atrBenchmarks.nameHint', "The benchmark's name, a link to its source"), kind: 'title' },
			{ id: 'tasks', label: localize('atrBenchmarks.tasks', "Task"), hint: localize('atrBenchmarks.tasksHint', "What it scores: Line Detection, finding the lines of a page; Recognition, reading them; Document Parsing, reading a whole page, from the regions found on it, their kinds and reading order, to its text, formulas and tables; Map Text, finding and reading the words of maps"), filter: true },
			{ id: 'material', label: localize('atrBenchmarks.material', "Material"), hint: localize('atrBenchmarks.materialHint', "Handwritten, Printed, Born-Digital (pages made by computer) or Maps"), filter: true },
			{ id: 'languages', label: localize('atrBenchmarks.languages', "Languages"), hint: localize('atrBenchmarks.languagesHint', "The languages of its pages; a dash where its sources do not name them"), filter: true },
			{ id: 'scripts', label: localize('atrBenchmarks.scripts', "Scripts"), hint: localize('atrBenchmarks.scriptsHint', "The scripts of its pages, by the names of the List of Scripts of Text Recognition Models by Script Type; a dash where its sources do not name them"), filter: true },
			{ id: 'period', label: localize('atrBenchmarks.period', "Period"), hint: localize('atrBenchmarks.periodHint', "The years its documents come from, where its sources give them") },
			{ id: 'pages', label: localize('atrBenchmarks.pages', "Pages"), hint: localize('atrBenchmarks.pagesHint', "Its pages, of all its sets; for maps, its map sheets"), kind: 'number' },
			{ id: 'testPages', label: localize('atrBenchmarks.testPages', "Test Pages"), hint: localize('atrBenchmarks.testPagesHint', "The pages of its test set, on which models are scored"), kind: 'number' },
			{ id: 'lines', label: localize('atrBenchmarks.lines', "Lines"), hint: localize('atrBenchmarks.linesHint', "Its lines, where its sources count them"), kind: 'number' },
			{ id: 'annotations', label: localize('atrBenchmarks.annotations', "Annotations"), hint: localize('atrBenchmarks.annotationsHint', "What is marked on its pages, which a model's output is scored against"), filter: true },
			{ id: 'testLabels', label: localize('atrBenchmarks.testLabels', "Test Labels"), hint: localize('atrBenchmarks.testLabelsHint', "Whether the authoritative transcriptions or marks of its test pages are published"), filter: true },
			{ id: 'scoring', label: localize('atrBenchmarks.scoringColumn', "Scoring"), hint: localize('atrBenchmarks.scoringHint', "Local: scored on one's own computer, with its evaluation code; By Submission: scored on its leaderboard's site"), filter: true },
			{ id: 'size', label: localize('atrBenchmarks.size', "Size"), hint: localize('atrBenchmarks.sizeHint', "The size of its data"), kind: 'number' },
			{ id: 'licence', label: localize('atrBenchmarks.licence', "Licence"), hint: localize('atrBenchmarks.licenceHint', "The licence of its data"), filter: true },
			{ id: 'year', label: localize('atrBenchmarks.year', "Year"), hint: localize('atrBenchmarks.yearHint', "The year of the work that describes it"), filter: true },
			{ id: 'describedIn', label: localize('atrBenchmarks.describedIn', "Described In"), hint: localize('atrBenchmarks.describedInHint', "The work that describes it, a link to it") },
		],
		text: {
			count: localize('atrBenchmarks.count', "{0} of {1} benchmarks"),
			searchHint: localize('atrBenchmarks.searchHint', "The benchmarks whose name, tasks, material, languages, scripts or description hold these words"),
			noMatch: localize('atrBenchmarks.noMatch', "No benchmark matches the search and the filters."),
			loading: localize('atrBenchmarks.loading', "Reading the benchmarks..."),
			unreadable: localize('atrBenchmarks.unreadable', "The benchmarks could not be read: {0}"),
		},
	};
}

/** The page, as pageOptions draws it. */
function pageHtml(rows: number): string {
	return buildCatalogueHtml(pageOptions(rows));
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: ATR_BENCHMARKS_PAGE_COMMAND_ID,
			title: localize2('atrBenchmarks.action', "Browse Text Recognition Benchmarks"),
			category: localize2('atrBenchmarks.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openAtrBenchmarksPage(accessor);
	}
});
