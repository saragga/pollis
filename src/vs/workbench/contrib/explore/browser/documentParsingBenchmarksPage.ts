/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { toErrorMessage } from '../../../../base/common/errorMessage.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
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
import { openInBrowser } from '../../model/browser/handlers/model.handler.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { buildCatalogueHtml, CatalogueMessage, ICatalogueRow, ICatalogueState } from '../../model/browser/webviews/scaffoldCatalogue.js';
import { htmlEsc } from '../../model/browser/webviews/scaffoldParts.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Document Parsing Benchmarks, from Explore > Transcription > Browse Document Parsing Benchmarks... (explore.contribution.ts).
// A page of the scaffold in the Catalogue style, as ATR Models (atrModelsPage.ts): a table of the benchmarks on which
// models that read whole pages (text, formulas, tables and reading order) are scored, to search, filter and sort, each
// opening at its source and its details under Expand. It shares the Learn More of the Transcription page
// (transcription.toml), whose Document Parsing Benchmarks wiki describes them.

/** The command that opens the page, from Explore > Transcription > Browse Document Parsing Benchmarks... */
export const DOCUMENT_PARSING_BENCHMARKS_PAGE_COMMAND_ID = 'pollis.transcription.documentParsingBenchmarks';

/** The key under which the rows per page chosen are kept. */
const ROWS_PAGE = 'documentParsingBenchmarks';

/** The benchmarks as rows of the catalogue: their cells, the words Search finds them by, and their details. */
function benchmarkRows(): ICatalogueRow[] {
	const text = {
		benchmark: localize('documentParsingBenchmarks.benchmarkDetails', "Benchmark"),
		paper: localize('documentParsingBenchmarks.paperDetails', "Paper"),
		holds: localize('documentParsingBenchmarks.holds', "What It Holds"),
		images: localize('documentParsingBenchmarks.images', "Images"),
		annotations: localize('documentParsingBenchmarks.annotations', "Annotations"),
		score: localize('documentParsingBenchmarks.score', "Score"),
		data: localize('documentParsingBenchmarks.data', "Data"),
		leaderboard: localize('documentParsingBenchmarks.leaderboard', "Leaderboard"),
		overall: localize('documentParsingBenchmarks.overall', "Overall: the mean of the text score (100 times one minus the normalised edit distance), the formula score (CDM) and the table score (TEDS); reading order is reported apart"),
		formulas: localize('documentParsingBenchmarks.tagFormulas', "Formulas"),
		layout: localize('documentParsingBenchmarks.tagLayout', "Layout"),
		readingOrder: localize('documentParsingBenchmarks.tagReadingOrder', "Reading Order"),
		tables: localize('documentParsingBenchmarks.tagTables', "Tables"),
		textTag: localize('documentParsingBenchmarks.tagText', "Text"),
		attributes: localize('documentParsingBenchmarks.tagAttributes', "Attributes"),
		chinese: localize('documentParsingBenchmarks.chinese', "Chinese"),
		simplifiedChinese: localize('documentParsingBenchmarks.simplifiedChinese', "Simplified Chinese"),
		english: localize('documentParsingBenchmarks.english', "English"),
		mixed: localize('documentParsingBenchmarks.mixed', "English and Chinese Mixed"),
	};
	return [
		{
			id: 'puredocbench',
			search: 'PureDocBench Chinese English HTML CSS Clean Digital Real academic education legal government business finance medical publishing technical logistics certificate',
			cells: {
				name: { text: 'PureDocBench', url: 'https://github.com/zhihengli-casia/puredocbench' },
				source: { tags: [{ value: 'GitHub' }, { value: 'Hugging Face' }] },
				pages: { sort: 1475, text: '1,475' },
				imageCount: { sort: 4425, text: '4,425', hint: localize('documentParsingBenchmarks.pureImagesHint', "Each page in three matched images: Clean, Digital and Real") },
				kinds: { sort: 10, text: '10', hint: localize('documentParsingBenchmarks.pureKindsHint', "10 domains in 66 subcategories") },
				languages: { tags: [{ value: text.chinese }, { value: text.english }], hint: localize('documentParsingBenchmarks.pureLanguagesHint', "Mostly Chinese and English") },
				annotations: { tags: [{ value: text.textTag }, { value: text.formulas }, { value: text.tables }, { value: text.readingOrder }] },
				size: { text: '37.6 GB', sort: 37.6, hint: localize('documentParsingBenchmarks.pureSizeHint', "In 10 parts on Hugging Face") },
				licence: { tags: [{ value: 'CC BY 4.0' }] },
				year: { tags: [{ value: '2026' }] },
				describedIn: { text: localize('documentParsingBenchmarks.pureCite', "Li et al. (2026)"), url: 'https://arxiv.org/pdf/2605.07492' },
			},
			details: [
				{
					heading: text.benchmark,
					lines: [
						{ label: text.holds, text: localize('documentParsingBenchmarks.pureHolds', "1,475 pages in 10 domains and 66 subcategories (academic, education, legal and government, business, finance, medical, publishing, technical, logistics and certificates), each made from an HTML and CSS source") },
						{ label: text.images, text: localize('documentParsingBenchmarks.pureImages', "Three matched images of each page, 4,425 in all: Clean, the page as rendered; Digital, the page degraded by computer; Real, the page printed and captured, or shared, in real conditions") },
						{ label: text.annotations, text: localize('documentParsingBenchmarks.pureAnnotations', "Text, formulas, tables and reading order, taken from each page's source, the same for its three images") },
						{ label: text.score, text: text.overall },
						{ label: text.data, text: 'zhihengli-casia/puredocbench', url: 'https://huggingface.co/datasets/zhihengli-casia/puredocbench', urlText: 'Hugging Face' },
						{ label: text.leaderboard, text: localize('documentParsingBenchmarks.pureLeaderboard', "The Overall score on Clean, Digital and Real, and their mean"), url: 'https://zhihengli-casia.github.io/PureDocBench/leaderboard.html', urlText: 'zhihengli-casia.github.io/PureDocBench' },
					],
				},
				{
					heading: text.paper,
					lines: [{ text: 'Li, Z., Ma, Z., Chen, J. et al. (2026). How Far Is Document Parsing from Solved? PureDocBench: A Source-Traceable Benchmark across Clean, Degraded, and Real-World Settings. arXiv:2605.07492.', url: 'https://doi.org/10.48550/arXiv.2605.07492', urlText: '10.48550/arXiv.2605.07492' }],
				},
			],
		},
		{
			id: 'omnidocbench',
			search: 'OmniDocBench English Simplified Chinese PDF academic papers slides books textbooks exam papers handwritten notes magazines research financial reports newspapers layout',
			cells: {
				name: { text: 'OmniDocBench', url: 'https://github.com/opendatalab/OmniDocBench' },
				source: { tags: [{ value: 'GitHub' }, { value: 'Hugging Face' }] },
				pages: { sort: 1651, text: '1,651' },
				imageCount: { sort: 1651, text: '1,651', hint: localize('documentParsingBenchmarks.omniImagesHint', "One image of each PDF page") },
				kinds: { sort: 10, text: '10', hint: localize('documentParsingBenchmarks.omniKindsHint', "10 document types, in 5 layout types") },
				languages: { tags: [{ value: text.english }, { value: text.simplifiedChinese }, { value: text.mixed }] },
				annotations: { tags: [{ value: text.layout }, { value: text.textTag }, { value: text.formulas }, { value: text.tables }, { value: text.readingOrder }, { value: text.attributes }] },
				size: { text: '1.55 GB', sort: 1.55 },
				licence: { tags: [{ value: localize('documentParsingBenchmarks.omniLicence', "Research Use Only") }], hint: localize('documentParsingBenchmarks.omniLicenceHint', "The data are for research only and not for commercial use; the evaluation code is under Apache 2.0") },
				year: { tags: [{ value: '2025' }] },
				describedIn: { text: localize('documentParsingBenchmarks.omniCite', "Ouyang et al. (2025)"), url: 'https://arxiv.org/pdf/2412.07626' },
			},
			details: [
				{
					heading: text.benchmark,
					lines: [
						{ label: text.holds, text: localize('documentParsingBenchmarks.omniHolds', "1,651 PDF pages of 10 document types, among them academic papers, slides, books and textbooks, exam papers, handwritten notes, magazines, research and financial reports, and newspapers, in single-column, double-column, three-column and mixed layouts") },
						{ label: text.annotations, text: localize('documentParsingBenchmarks.omniAnnotations', "28 block-level and 4 span-level elements located on the page, with their text, formulas in LaTeX, tables in LaTeX and HTML, the reading order, and 5 page, 3 text and 6 table attributes") },
						{ label: text.score, text: text.overall },
						{ label: text.data, text: 'opendatalab/OmniDocBench', url: 'https://huggingface.co/datasets/opendatalab/OmniDocBench', urlText: 'Hugging Face' },
						{ label: text.leaderboard, text: localize('documentParsingBenchmarks.omniLeaderboard', "End to end, and by task: layout detection, text, formulas and tables"), url: 'https://github.com/opendatalab/OmniDocBench', urlText: 'github.com/opendatalab/OmniDocBench' },
					],
				},
				{
					heading: text.paper,
					lines: [{ text: 'Ouyang, L., Qu, Y., Zhou, H. et al. (2025). OmniDocBench: Benchmarking Diverse PDF Document Parsing with Comprehensive Annotations. In 2025 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 24838–24848.', url: 'https://doi.org/10.1109/cvpr52734.2025.02313', urlText: '10.1109/cvpr52734.2025.02313' }],
				},
			],
		},
	];
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens Document Parsing Benchmarks, or shows it again when it is open. */
async function openDocumentParsingBenchmarksPage(accessor: ServicesAccessor): Promise<void> {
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
	const title = localize('documentParsingBenchmarks.title', "Document Parsing Benchmarks");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.transcription.documentParsingBenchmarks',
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

	const send = (state: ICatalogueState) => webviewInput.webview.postMessage(state);
	disposables.add(webviewInput.webview.onMessage(async (e: { message: CatalogueMessage }) => {
		const message = e.message;
		try {
			if (message.command === 'ready') {
				await send({ command: 'state', rows: benchmarkRows() });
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
function pageHtml(rows: number): string {
	const intro = localize('documentParsingBenchmarks.intro', "Benchmarks on which models that read whole pages, their text, formulas, tables and reading order, are scored. A benchmark's name opens its source, from which it is downloaded with its evaluation code and leaderboard; Expand shows its images, annotations, score and data.");
	return buildCatalogueHtml({
		title: localize('documentParsingBenchmarks.title', "Document Parsing Benchmarks"),
		omitPoweredBy: true,
		introHtml: htmlEsc(intro),
		extraCss: `
		.container { max-width: none; }
		div.catalogue { margin-bottom: 32px; }`,
		rows,
		sortColumn: 'name',
		columns: [
			{ id: 'name', label: localize('documentParsingBenchmarks.name', "Name"), hint: localize('documentParsingBenchmarks.nameHint', "The benchmark's name, a link to its source"), kind: 'title' },
			{ id: 'source', label: localize('documentParsingBenchmarks.source', "Source"), hint: localize('documentParsingBenchmarks.sourceHint', "Where it is published: its code and leaderboard on GitHub, its data on Hugging Face"), filter: true },
			{ id: 'pages', label: localize('documentParsingBenchmarks.pages', "Pages"), hint: localize('documentParsingBenchmarks.pagesHint', "The number of its pages"), kind: 'number' },
			{ id: 'imageCount', label: localize('documentParsingBenchmarks.images', "Images"), hint: localize('documentParsingBenchmarks.imagesHint', "The number of its page images, more than its pages when each page is given in several images"), kind: 'number' },
			{ id: 'kinds', label: localize('documentParsingBenchmarks.kinds', "Document Types"), hint: localize('documentParsingBenchmarks.kindsHint', "The number of its domains or document types, such as academic papers, financial reports and newspapers"), kind: 'number' },
			{ id: 'languages', label: localize('documentParsingBenchmarks.languages', "Languages"), hint: localize('documentParsingBenchmarks.languagesHint', "The languages of its pages"), filter: true },
			{ id: 'annotations', label: localize('documentParsingBenchmarks.annotations', "Annotations"), hint: localize('documentParsingBenchmarks.annotationsHint', "What is annotated on its pages, which a model's output is scored against: the layout (located blocks), the text, formulas, tables, reading order and attributes of pages and blocks"), filter: true },
			{ id: 'size', label: localize('documentParsingBenchmarks.size', "Size"), hint: localize('documentParsingBenchmarks.sizeHint', "The size of its data on Hugging Face"), kind: 'number' },
			{ id: 'licence', label: localize('documentParsingBenchmarks.licence', "Licence"), hint: localize('documentParsingBenchmarks.licenceHint', "The licence of its data"), filter: true },
			{ id: 'year', label: localize('documentParsingBenchmarks.year', "Year"), hint: localize('documentParsingBenchmarks.yearHint', "The year of the work that describes it"), filter: true },
			{ id: 'describedIn', label: localize('documentParsingBenchmarks.describedIn', "Described In"), hint: localize('documentParsingBenchmarks.describedInHint', "The work that describes it, a link to its PDF") },
		],
		text: {
			count: localize('documentParsingBenchmarks.count', "{0} of {1} benchmarks"),
			searchHint: localize('documentParsingBenchmarks.searchHint', "The benchmarks whose name, languages or kinds of documents hold these words"),
			noMatch: localize('documentParsingBenchmarks.noMatch', "No benchmark matches the search and the filters."),
			loading: localize('documentParsingBenchmarks.loading', "Reading the benchmarks..."),
			unreadable: localize('documentParsingBenchmarks.unreadable', "The benchmarks could not be read: {0}"),
		},
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: DOCUMENT_PARSING_BENCHMARKS_PAGE_COMMAND_ID,
			title: localize2('documentParsingBenchmarks.action', "Browse Document Parsing Benchmarks"),
			category: localize2('documentParsingBenchmarks.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openDocumentParsingBenchmarksPage(accessor);
	}
});
