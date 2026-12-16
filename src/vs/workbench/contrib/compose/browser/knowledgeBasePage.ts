/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IntervalTimer, RunOnceScheduler } from '../../../../base/common/async.js';
import { encodeBase64, streamToBuffer, VSBuffer } from '../../../../base/common/buffer.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { Event } from '../../../../base/common/event.js';
import { DisposableStore, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { isLinux } from '../../../../base/common/platform.js';
import { basename, dirname, extname, isEqual, joinPath, relativePath } from '../../../../base/common/resources.js';
import Severity from '../../../../base/common/severity.js';
import { hasKey } from '../../../../base/common/types.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Categories } from '../../../../platform/action/common/actionCommonCategories.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IDialogService, IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProgressService, ProgressLocation } from '../../../../platform/progress/common/progress.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { asJson, asText, IRequestService, isSuccess } from '../../../../platform/request/common/request.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { KNOWLEDGEBASE_METADATA } from '../../model/browser/webviews/knowledgeBase.data.js';
import { choiceSwitchCss, choiceSwitchHtml, choiceSwitchJs } from '../../model/browser/webviews/scaffoldShared.js';
import { FEWEST_ROWS, isRowsChoice, rowsChoiceCss, rowsChoiceScript, sortHeadingsCss, sortHeadingsScript, sortHint, stickyHeadCss, stickyHeadScript, storedRows, storeRows } from '../../model/browser/webviews/webviewPager.js';
import { buildWebviewHtml, spinnerCss, spinnerSvg } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { OPEN_LINK_COMMAND_ID } from '../../monitor/browser/openLink.js';
import { openPdfInViewer } from '../../../common/pdfViewer.js';
import { ASK_EMBEDDING_MODEL, embeddingPrefixes, IAskPollisService } from '../common/askPollis.js';
import { compareCss, pageHelpersScript } from './compareShared.js';
import { LIBRARY_PAGE_HELPERS, LIBRARY_PAGE_MINIMAL_STYLE } from './libraryPage.js';
import { IInstalledModel } from './modelsInstalledPage.js';
import { sha256Of } from './sha256.js';
import { tomlString } from './articleAndData.js';
import { classificationText, parseClassification, readClassification, readLatexClassification, subjectOf } from '../common/subjectClassifications.js';
import { latexSourceOf } from './latexSource.js';
import { IToolboxPanelsService, IToolboxTextInfo } from '../common/toolboxPanels.js';
import { parseToml } from '../../model/browser/common/tomlPanelData.js';
import { IReference, ReferenceLibrary } from '../../model/browser/common/referenceLibrary.js';
import { findPollisCabinet, OPEN_POLLIS_CABINET_COMMAND_ID, pollisCabinetFolder } from '../../pollisCabinet/browser/pollisCabinet.contribution.js';

// The Knowledge Base, from Compose > Knowledge for AI Models > Knowledge Base, in the Minimal style of the scaffold: the
// openly licensed texts of PollisKnowledge.jl, books and other written works, in a table with each text's type,
// licence, source, size, what is kept of it and how it is cut into passages. A text switched on is downloaded once, by
// the Julia extension (language-julia.pollisKnowledgeBase, scripts/terminalserver/knowledge_base.jl), from the release
// of PollisKnowledge.jl that holds it; Build the Index cuts the texts switched on into passages and embeds them, as
// Retrieval-Augmented Generation does a collection of the user's (language-julia.pollisIndexCollection), into
// ~/.pollis/rag/knowledge-base.duckdb. Above the table, each published book has a card, in thanks to its authors: its
// cover, as they show it, which comes with PollisKnowledge.jl, its title, edition, authors, publisher and year, their
// page and the publisher's, where the printed book is sold. The user's own texts, the PDF, Markdown and text files in
// the knowledge_base folder of the Pollis Cabinet open, are in the same table, with User as their source, the type of
// their folder (books/, articles/ or reports/) and switched on until the user switches them off; the table reads the
// folder again each time the page or the window gets the focus. A toolbox installed adds the texts its package.json
// lists (IToolboxTextInfo), with the toolbox as their source: Pollis downloads the PDF of one switched on from where its
// authors keep it, at a fixed version, checks it by its SHA-256, and keeps it in ~/.pollis/knowledge/toolboxes.

export const KNOWLEDGE_BASE_COMMAND_ID = 'pollis.knowledgeBase';

/** The texts switched on, the words of a passage and the embedding model, as IKnowledgeSettings. */
const SETTINGS_KEY = 'pollis.knowledgeBase.collection';
/** The name of the collection, as Ask Pollis shows it. */
const COLLECTION_NAME = 'Knowledge Base';
/** The file of the index, in ~/.pollis/rag. */
const INDEX_FILE = 'knowledge-base.duckdb';
/** The lengths a passage can have, in words, as Retrieval-Augmented Generation offers them. */
const PASSAGE_WORDS = [100, 150, 200, 250, 300, 400, 500];
const DEFAULT_WORDS = 250;
/** The page's name for the rows it shows at a time, and how many it shows until the user chooses. */
const ROWS_PAGE = 'knowledgeBase';
const DEFAULT_ROWS = 40;

/** The most key words a text takes from its work in PollisReferences or from its first pages: the first ones given. */
const MAX_KEY_WORDS = 4;

interface IKnowledgeSettings {
	on: string[];
	/** The user's own texts switched off, by their paths. */
	off: string[];
	words: number;
	embeddingModel: string;
}

/** The kinds of document a text can be. */
type TextFormat = 'pdf' | 'markdown' | 'text' | 'latex';

/** A document of a text on this computer. */
interface ITextDocument {
	readonly file: string;
	readonly title: string;
	readonly kind: TextFormat;
}

/** A text of the user's own, a file in the knowledge_base folder of the Pollis Cabinet open. */
interface IYourText {
	/** Its path, which names it. */
	readonly id: string;
	readonly type: string;
	/** Its path in the Pollis Cabinet. */
	readonly path: string;
	readonly size: number;
	/** What the index reads: the file, or, for a PDF with its LaTeX source beside it, the source. */
	readonly document: ITextDocument;
	/** The LaTeX source beside a PDF, of the same name, which its passages come from. */
	readonly source?: string;
	/** Its path in the knowledge_base folder, with forward slashes, which names its entry in catalogue.toml. */
	readonly key: string;
	readonly keyWords: readonly string[];
	/** Its classifications, each as "MSC: 68N15, 65Y05". */
	readonly classifications: readonly string[];
	/** Its subject: the one written for it, else the top-level class of its first code; "" without either. */
	readonly subject: string;
}

/** The entry of a text of the user's in catalogue.toml. */
interface ICatalogueEntry {
	readonly keyWords: readonly string[];
	readonly classifications: readonly string[];
	/** The subject written for it, which the one of its first code gives way to. */
	readonly subject?: string;
	/** Whether its first pages were read, so that a text without key words is not read again. */
	readonly read: boolean;
}

/** The file of the key words, subjects and subject classifications of the user's texts, in the knowledge_base folder. */
const CATALOGUE_FILE = 'catalogue.toml';
/** The fields of a text of the user's the page changes. */
type CatalogueField = 'keyWords' | 'subject' | 'classifications';

/** The files the Knowledge Base reads as the user's texts, by their extensions. */
const YOUR_EXTENSIONS: Record<string, TextFormat> = { '.pdf': 'pdf', '.md': 'markdown', '.markdown': 'markdown', '.txt': 'text', '.tex': 'latex' };
/** An arXiv identifier as the first page of its PDF, in its margin, or the name of its file has it: 2106.11342v4, math/0601001. */
const ARXIV_ID = /(?:arXiv:\s*)?(?<id>\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)/;
/** How deep in the knowledge_base folder the user's texts are looked for. */
const YOUR_DEPTH = 4;
/** The subfolders of the knowledge_base folder a text of the user's is added to, one a type. */
const YOUR_FOLDERS = ['books', 'articles', 'reports'] as const;

/** The page of the record of a book at the Library of Congress. */
function libraryRecord(lccn: string): string {
	return `https://lccn.loc.gov/${encodeURIComponent(lccn)}`;
}

/** A DOI, alone, after doi:, or as a link of doi.org. */
const DOI_PATTERN = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(?<doi>10\.\d{4,9}\/\S+)$/i;
/** An arXiv identifier, after arXiv:, or in the link of its page or of its PDF. */
const ARXIV_PATTERN = /^(?:arxiv:\s*|(?:https?:\/\/)?(?:www\.|export\.)?arxiv\.org\/(?:abs|pdf)\/)(?<id>[^\s?#]+?)(?:\.pdf)?\/?(?:[?#]\S*)?$/i;
/** How long a request for a text may take, in milliseconds. */
const LINK_TIMEOUT = 60000;

/** A work of OpenAlex, as much of it as finding an open copy needs. */
interface IOpenAlexWork {
	readonly display_name?: string | null;
	readonly best_oa_location?: { readonly pdf_url?: string | null } | null;
	readonly locations?: readonly { readonly pdf_url?: string | null }[];
}

/** What a link, a DOI or an arXiv identifier leads to: where its PDF may be, its page, and its title when known. */
interface ILinkedText {
	readonly pdf?: string;
	readonly page: string;
	readonly title?: string;
	/** Its arXiv identifier, for its LaTeX source. */
	readonly arxiv?: string;
}

/** Whether the bytes are those of a PDF. */
function isPdf(content: VSBuffer): boolean {
	return content.slice(0, 1024).toString().includes('%PDF-');
}

/** The content of the meta tag `name` of a web page, as publishers give Google Scholar (citation_pdf_url, citation_title). */
function metaContent(html: string, name: string): string | undefined {
	for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
		if (new RegExp(`\\bname\\s*=\\s*["']${name}["']`, 'i').test(tag)) {
			const content = /\bcontent\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)')/i.exec(tag)?.groups;
			const value = (content?.double ?? content?.single)?.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').trim();
			if (value) {
				return value;
			}
		}
	}
	return undefined;
}

/** A file name from a title: a colon becomes a dash, and the characters a file name cannot hold are left out. */
function fileNameOf(title: string): string {
	return [...title].filter(character => character >= ' ').join('')
		.replace(/\s*:\s*/g, ' - ')
		.replace(/[\\/*?"<>|]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/[. ]+$/, '')
		.slice(0, 180);
}

/** A text a toolbox installed adds, with where Pollis keeps it. */
interface IToolboxText {
	/** Its id in the page: the extension's id and its own, as `<extension id>/<id>`. */
	readonly id: string;
	readonly text: IToolboxTextInfo;
	/** The toolbox's name, its source in the table. */
	readonly source: string;
	/** The PDF as Pollis keeps it, in ~/.pollis/knowledge/toolboxes/<extension id>/<id>. */
	readonly file: URI;
	downloaded: boolean;
}

/** The command of the Julia extension that reads the catalogue of PollisKnowledge.jl and downloads its texts. */
const KNOWLEDGE_BASE_JULIA_COMMAND = 'language-julia.pollisKnowledgeBase';

/** The time a toolbox's text has to download. */
const TOOLBOX_TEXT_TIMEOUT = 300_000;

/** The LICENCE.md kept beside a toolbox's text: what it is, where it comes from, its licence and what is changed. */
function toolboxLicence(text: IToolboxTextInfo, source: string): string {
	return [
		`# ${text.title}`,
		'',
		`${text.authors.join(', ')}. ${text.edition}. ${text.publisher}, ${text.year}.`,
		'',
		`- Page: ${text.page}`,
		`- Downloaded from: ${text.download}`,
		`- SHA-256: ${text.sha256}`,
		`- Licence: ${text.licence}, ${text.licenceUrl}`,
		`- Changes: ${text.changes ?? 'none; the PDF of its authors, unchanged.'}`,
		`- Listed by: ${source}`,
		'',
	].join('\n');
}

/** A text of the catalogue of PollisKnowledge.jl, as knowledge_base.jl answers it. */
interface IKnowledgeText {
	readonly id: string;
	/** The key of its work in PollisReferences, whose key words and classifications the table shows. */
	readonly reference?: string;
	readonly title: string;
	readonly type: string;
	readonly edition: string;
	readonly authors: readonly string[];
	readonly publisher: string;
	readonly year: number;
	readonly subject: string;
	/** The Julia packages it is about, which its subject names first. */
	readonly packages?: readonly string[];
	readonly format: 'pdf' | 'markdown';
	readonly licence: string;
	readonly licence_url: string;
	readonly page: string;
	readonly size_mb: number;
	readonly changes?: string;
	/** The page of its publisher where the printed book is sold, for a published book. */
	readonly hard_copy?: string;
	/** The system its subject comes from, LCSH for the subject headings of the Library of Congress. */
	readonly subject_from?: string;
	/** Its classifications, each as "LCC: Q325.5 .M872 2022". */
	readonly classifications?: readonly string[];
	/** The number of its record at the Library of Congress. */
	readonly lccn?: string;
	/** The edition of that record, when it is not that of the text. */
	readonly record_edition?: string;
	/** The path of its cover, in PollisKnowledge.jl; "" for a text without one. */
	readonly cover_file?: string;
	/** The shelf of a book, the group its card is shown in. */
	readonly shelf?: string;
	/** The language of the code a book gives its algorithms in. */
	readonly code?: string;
	downloaded: boolean;
	documents: ITextDocument[];
	/** The file to read, which a click on its title or cover opens: the book as its authors publish it, such as the PDF of a book whose documents were converted from its sources, or its first document; absent from an older PollisKnowledge.jl. */
	reading?: ITextDocument;
}

/** The file to read of a text downloaded: its reading, or, from an older PollisKnowledge.jl, its first document. */
function readingOf(text: IKnowledgeText | undefined): ITextDocument | undefined {
	return text?.reading ?? text?.documents[0];
}

/** How far the index has come, from language-julia.pollisCollectionProgress. */
interface IKnowledgeProgress {
	readonly stage: 'compiling' | 'installing' | 'reading' | 'embedding';
	readonly done: number;
	readonly total: number;
}

type KnowledgeMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'switch'; readonly id: string; readonly on: boolean }
	| { readonly command: 'switchShown'; readonly ids: readonly string[]; readonly on: boolean }
	| { readonly command: 'rows'; readonly rows: number }
	| { readonly command: 'open'; readonly id: string }
	| { readonly command: 'link'; readonly url: string }
	| { readonly command: 'words'; readonly words: number }
	| { readonly command: 'model'; readonly model: string }
	| { readonly command: 'build' }
	| { readonly command: 'add' }
	| { readonly command: 'rename'; readonly id: string }
	| { readonly command: 'edit'; readonly id: string; readonly field: CatalogueField }
	| { readonly command: 'source'; readonly id: string };

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens the Knowledge Base page, or shows it again when it is open. */
function openKnowledgeBasePage(accessor: ServicesAccessor): void {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);
	const storageService = accessor.get(IStorageService);
	const configurationService = accessor.get(IConfigurationService);
	const askPollisService = accessor.get(IAskPollisService);
	const editorService = accessor.get(IEditorService);
	const openerService = accessor.get(IOpenerService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const hostService = accessor.get(IHostService);
	const contextService = accessor.get(IWorkspaceContextService);
	const fileDialogService = accessor.get(IFileDialogService);
	const dialogService = accessor.get(IDialogService);
	const quickInputService = accessor.get(IQuickInputService);
	const requestService = accessor.get(IRequestService);
	const progressService = accessor.get(IProgressService);
	const toolboxPanelsService = accessor.get(IToolboxPanelsService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('knowledgeBase.title', "Knowledge Base");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.knowledgeBase',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml(storedRows(storageService, ROWS_PAGE, DEFAULT_ROWS)));
	openPage = webviewInput;
	const post = (message: object) => webviewInput.webview.postMessage(message);

	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'knowledgeBase', title, KNOWLEDGEBASE_METADATA.knowledgeBase, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));

	let settings: IKnowledgeSettings = { on: [], off: [], words: DEFAULT_WORDS, embeddingModel: '' };
	try {
		settings = { ...settings, ...JSON.parse(storageService.get(SETTINGS_KEY, StorageScope.APPLICATION, '{}')) };
	} catch {
		// Settings that cannot be read: the defaults
	}
	const save = () => storageService.store(SETTINGS_KEY, JSON.stringify(settings), StorageScope.APPLICATION, StorageTarget.USER);

	/** The catalogue, once knowledge_base.jl has answered, or why it could not. */
	let texts: IKnowledgeText[] | undefined;
	let catalogueError: string | undefined;
	/** The texts downloading, and those whose download failed, with why. */
	const downloading = new Set<string>();
	const failed = new Map<string, string>();
	/** The covers of the books, by their ids, as the page shows them: data URIs, which its policy allows. */
	const covers: Record<string, string> = {};

	const databaseFile = async () => joinPath(await pathService.userHome(), '.pollis', 'rag', INDEX_FILE);
	const indexFile = async () => {
		const resource = await databaseFile();
		return await fileService.exists(resource) ? resource.fsPath : undefined;
	};
	/** The embedding models of this computer. */
	const embeddingModels = async () => (await commandService.executeCommand<IInstalledModel[]>('language-julia.pollisInstalledModels').catch(() => undefined) ?? [])
		.filter(model => model.kind === 'embedding')
		.map(model => ({ value: model.value ?? model.file, label: model.name, size: model.sizeLabel ?? '' }));
	/** The embedding model of the collection: its own, else that of Ask Pollis, else the first of this computer. */
	const modelOf = (models: readonly { value: string }[]) =>
		[settings.embeddingModel, configurationService.getValue<string>('pollis.ask.embeddingModel') || ASK_EMBEDDING_MODEL].find(value => value && models.some(model => model.value === value)) ?? models[0]?.value ?? '';
	const progressOf = async () => commandService.executeCommand<IKnowledgeProgress | undefined>('language-julia.pollisCollectionProgress', (await databaseFile()).fsPath).catch(() => undefined);
	const progressTimer = disposables.add(new IntervalTimer());
	const watchProgress = () => progressTimer.cancelAndSet(async () => post({ command: 'progress', progress: await progressOf() }), 1000);
	/** The user's own texts, in the knowledge_base folder of the Pollis Cabinet open, by their paths. */
	let yours: IYourText[] = [];
	/** The type of a text of the user's, by the subfolder of the knowledge_base folder it is in. */
	const yourTypes: Record<string, string> = {
		books: localize('knowledgeBase.typeBook', "Book"),
		articles: localize('knowledgeBase.typeArticle', "Article"),
		reports: localize('knowledgeBase.typeReport', "Report"),
	};
	const otherType = localize('knowledgeBase.typeOther', "Other");
	/** The knowledge_base folder of the Pollis Cabinet open, once read; undefined without one. */
	let knowledgeFolder: URI | undefined;
	// The knowledge_base folder and its subfolders are watched, each on its own (a correlated watcher sees one folder), so
	// that a file put in them or taken out shows at once
	const watchers = disposables.add(new MutableDisposable<DisposableStore>());
	let watched = '';
	const yoursChanged = disposables.add(new RunOnceScheduler(() => readYoursAgain(), 300));
	const watch = (folders: readonly URI[]) => {
		const key = folders.map(folder => folder.toString()).join('\n');
		if (key === watched) {
			return;
		}
		watched = key;
		const store = new DisposableStore();
		for (const folder of folders) {
			const watcher = store.add(fileService.createWatcher(folder, { recursive: false, excludes: [] }));
			store.add(watcher.onDidChange(() => yoursChanged.schedule()));
		}
		watchers.value = store;
	};
	/** The entries of catalogue.toml, by the paths of their texts in the knowledge_base folder. */
	let catalogue = new Map<string, ICatalogueEntry>();
	const readCatalogueFile = async (knowledge: URI) => {
		const content = await fileService.readFile(joinPath(knowledge, CATALOGUE_FILE)).then(file => file.value.toString(), () => '');
		const entries = new Map<string, ICatalogueEntry>();
		let parsed: unknown;
		try {
			parsed = parseToml(content).texts;
		} catch {
			// A catalogue.toml that cannot be read: its texts are read from their first pages again
		}
		const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
		for (const entry of Array.isArray(parsed) ? parsed : []) {
			if (entry && typeof entry === 'object' && typeof entry.file === 'string') {
				entries.set(entry.file, {
					keyWords: strings(entry.key_words),
					classifications: strings(entry.classifications),
					subject: typeof entry.subject === 'string' && entry.subject ? entry.subject : undefined,
					read: entry.read === true,
				});
			}
		}
		catalogue = entries;
	};
	/** Writes catalogue.toml, with the entries of the texts in the knowledge_base folder. */
	const writeCatalogueFile = async () => {
		if (!knowledgeFolder) {
			return;
		}
		const keys = new Set(yours.map(text => text.key));
		const lines = [
			'# The key words, subjects and subject classifications of your texts in this folder, one [[texts]] each, by its path',
			'# here. Pollis reads them from the first pages of a text when it comes; change them here or on the Knowledge Base',
			'# page. Without a subject, the subject of a text is the top-level class of its first code, as its system names it.',
		];
		for (const [file, entry] of [...catalogue].filter(([file]) => keys.has(file)).sort(([a], [b]) => a.localeCompare(b))) {
			lines.push(
				'',
				'[[texts]]',
				`file = ${tomlString(file)}`,
				`key_words = [${entry.keyWords.map(tomlString).join(', ')}]`,
				`classifications = [${entry.classifications.map(tomlString).join(', ')}]`,
				...(entry.subject ? [`subject = ${tomlString(entry.subject)}`] : []),
				`read = ${entry.read}`,
			);
		}
		await fileService.writeFile(joinPath(knowledgeFolder, CATALOGUE_FILE), VSBuffer.fromString(lines.join('\n') + '\n'));
	};
	/** The subject of an entry: the one written for it, else the top-level class of its first code. */
	const subjectOfEntry = (entry: ICatalogueEntry | undefined) => entry?.subject
		?? subjectOf(entry?.classifications.flatMap(text => parseClassification(text) ?? []) ?? [])
		?? '';
	/** Reads the user's texts again; whether they have changed. */
	const readYours = async () => {
		const found: IYourText[] = [];
		const workspace = await findPollisCabinet(contextService, fileService, configurationService);
		const knowledge = workspace && await pollisCabinetFolder(fileService, workspace, 'knowledge_base').catch(() => undefined);
		knowledgeFolder = knowledge;
		if (knowledge) {
			await readCatalogueFile(knowledge);
		}
		const folders = knowledge ? [knowledge] : [];
		const visit = async (folder: URI, type: string, depth: number): Promise<void> => {
			const stat = await fileService.resolve(folder, { resolveMetadata: true }).catch(() => undefined);
			const children = stat?.children ?? [];
			// A PDF and a LaTeX source of the same name are one text: the PDF, its passages from the source
			const named = (file: URI, extension: string) => children.find(other => !other.isDirectory && other.name.toLowerCase() === basename(file).slice(0, -extname(file).length).toLowerCase() + extension);
			for (const child of children) {
				const format = YOUR_EXTENSIONS[extname(child.resource).toLowerCase()];
				if (format === 'latex' && named(child.resource, '.pdf')) {
					continue;
				}
				const source = format === 'pdf' ? named(child.resource, '.tex')?.resource : undefined;
				if (child.isDirectory && !depth) {
					folders.push(child.resource);
				}
				if (child.isDirectory && depth < YOUR_DEPTH) {
					await visit(child.resource, depth ? type : yourTypes[child.name.toLowerCase()] ?? otherType, depth + 1);
				} else if (!child.isDirectory && format && child.name.toLowerCase() !== 'readme.md') {
					const name = basename(child.resource);
					const key = knowledge ? relativePath(knowledge, child.resource) ?? name : name;
					const entry = catalogue.get(key);
					found.push({
						id: child.resource.fsPath, type, path: workspace ? relativePath(workspace, child.resource) ?? name : name,
						size: Math.max(0.1, Math.round(child.size / 1e5) / 10),
						document: { file: (source ?? child.resource).fsPath, title: name.slice(0, name.length - extname(child.resource).length), kind: source ? 'latex' : format },
						source: source?.fsPath,
						key, keyWords: entry?.keyWords ?? [], classifications: entry?.classifications ?? [], subject: subjectOfEntry(entry),
					});
				}
			}
		};
		if (knowledge) {
			await visit(knowledge, otherType, 0);
		}
		watch(folders);
		found.sort((a, b) => a.path.localeCompare(b.path));
		const changed = JSON.stringify(found) !== JSON.stringify(yours);
		yours = found;
		return changed;
	};

	/** The Downloads folder of this computer, where a text to add most likely is: on Linux, as its user directories name it. */
	const downloadsFolder = async () => {
		const home = await pathService.userHome();
		if (isLinux) {
			const directories = await fileService.readFile(joinPath(home, '.config', 'user-dirs.dirs')).then(content => content.value.toString(), () => '');
			const named = /^XDG_DOWNLOAD_DIR="(?<folder>[^"]+)"/m.exec(directories)?.groups?.folder;
			const folder = named && URI.file(named.replace(/^\$HOME/, home.fsPath));
			if (folder && await fileService.exists(folder)) {
				return folder;
			}
		}
		const folder = joinPath(home, 'Downloads');
		return await fileService.exists(folder) ? folder : home;
	};
	/** The title the user writes for the file `name`, starting from `title`; undefined when they cancel. */
	const askTitle = (title: string, name: string) => quickInputService.input({
		value: title,
		prompt: localize('knowledgeBase.titlePrompt', "The title of {0}: Pollis names the file by it, and shows it in the table and in the sources of an answer.", name),
		validateInput: async value => fileNameOf(value) ? undefined : localize('knowledgeBase.titleNeeded', "Write the title of the text."),
	});
	/** Where the file named `name` goes in `folder`: there, unless a file has that name and the user keeps both or skips it. */
	const targetFor = async (folder: URI, name: string, extension: string) => {
		const target = joinPath(folder, name + extension);
		if (!await fileService.exists(target)) {
			return target;
		}
		const { result } = await dialogService.prompt<'replace' | 'both' | undefined>({
			type: Severity.Warning,
			message: localize('knowledgeBase.exists', "{0} is in the knowledge_base folder already.", name + extension),
			buttons: [
				{ label: localize({ key: 'knowledgeBase.replace', comment: ['&& denotes a mnemonic'] }, "&&Replace"), run: () => 'replace' },
				{ label: localize({ key: 'knowledgeBase.keepBoth', comment: ['&& denotes a mnemonic'] }, "&&Keep Both"), run: () => 'both' },
			],
			cancelButton: { label: localize('knowledgeBase.skip', "Skip"), run: () => undefined },
		});
		if (result !== 'both') {
			return result === 'replace' ? target : undefined;
		}
		for (let number = 2; ; number++) {
			const other = joinPath(folder, `${name} (${number})${extension}`);
			if (!await fileService.exists(other)) {
				return other;
			}
		}
	};
	/** The subfolder of the knowledge_base folder of the type the user chooses for `count` texts; undefined when they cancel. */
	const chooseFolder = async (workspace: URI, count: number) => {
		const type = await quickInputService.pick(YOUR_FOLDERS.map(folder => ({ label: yourTypes[folder], description: `knowledge_base/${folder}`, folder })), {
			placeHolder: count === 1
				? localize('knowledgeBase.typeOne', "The type of the text: the folder of the knowledge_base folder it goes in")
				: localize('knowledgeBase.typeMany', "The type of the {0} texts: the folder of the knowledge_base folder they go in", count),
		});
		return type && joinPath(await pollisCabinetFolder(fileService, workspace, 'knowledge_base'), type.folder);
	};
	/**
	 * Adds texts of the user's, from this computer or from a link, into the subfolder of the knowledge_base folder of the
	 * type they choose, each named by the title they write. Without a Pollis Cabinet open, it opens one.
	 */
	const addTexts = async () => {
		const workspace = await findPollisCabinet(contextService, fileService, configurationService);
		if (!workspace) {
			await commandService.executeCommand(OPEN_POLLIS_CABINET_COMMAND_ID);
			return;
		}
		const from = await quickInputService.pick([
			{ label: localize('knowledgeBase.fromComputer', "From This Computer..."), description: localize('knowledgeBase.fromComputerHint', "PDF, Markdown or text files, from the Downloads folder first"), link: false },
			{ label: localize('knowledgeBase.fromLink', "From a Link or DOI..."), description: localize('knowledgeBase.fromLinkHint', "A PDF, an article's page, a DOI or an arXiv identifier"), link: true },
		], { placeHolder: localize('knowledgeBase.addFrom', "Where your texts come from") });
		if (from?.link) {
			await addFromLink(workspace);
		} else if (from) {
			await addFromComputer(workspace);
		}
	};
	/** Adds the files the user chooses, copied, leaving them where they were. */
	const addFromComputer = async (workspace: URI) => {
		const files = await fileDialogService.showOpenDialog({
			title: localize('knowledgeBase.addTitle', "Add Your Texts to the Knowledge Base"),
			openLabel: localize({ key: 'knowledgeBase.addLabel', comment: ['&& denotes a mnemonic'] }, "&&Add"),
			canSelectFiles: true,
			canSelectMany: true,
			defaultUri: await downloadsFolder(),
			filters: [
				{ name: localize('knowledgeBase.documents', "Documents"), extensions: ['pdf', 'md', 'markdown', 'txt'] },
				{ name: 'PDF', extensions: ['pdf'] },
				{ name: 'Markdown', extensions: ['md', 'markdown'] },
				{ name: localize('knowledgeBase.text', "Text"), extensions: ['txt'] },
			],
		});
		const folder = files?.length ? await chooseFolder(workspace, files.length) : undefined;
		if (!files || !folder) {
			return;
		}
		for (const file of files) {
			const name = basename(file);
			const extension = extname(file);
			const title = await askTitle(name.slice(0, name.length - extension.length), name);
			// A file in the knowledge_base folder already is moved there, as Rename... does, not copied beside itself; to its
			// own name, in other capitals or none, without asking about the file there, which is itself
			const own = yours.find(text => isEqual(URI.file(text.id), file));
			const itself = title !== undefined && joinPath(folder, fileNameOf(title) + extension).fsPath.toLowerCase() === file.fsPath.toLowerCase();
			const target = title === undefined ? undefined : own && itself ? joinPath(folder, fileNameOf(title) + extension) : await targetFor(folder, fileNameOf(title), extension);
			if (target && own) {
				await moveText(own, target, true);
			} else if (target && !isEqual(target, file)) {
				await fileService.copy(file, target, true).catch(error => notificationService.error(localize('knowledgeBase.addFailed', "{0} could not be added: {1}", name, String(error?.message ?? error))));
			}
		}
		await readYoursAgain();
	};
	const request = (url: string) => requestService.request({ type: 'GET', url, timeout: LINK_TIMEOUT, callSite: 'knowledgeBase.addFromLink' }, CancellationToken.None);
	/** Where a link, a DOI or an arXiv identifier leads: an open copy from OpenAlex for a DOI, the PDF of arXiv for its identifier. */
	const resolveLink = async (link: string): Promise<ILinkedText | undefined> => {
		const doi = DOI_PATTERN.exec(link)?.groups?.doi;
		if (doi) {
			const work = await request(`https://api.openalex.org/works/doi:${encodeURI(doi)}`).then(context => isSuccess(context) ? asJson<IOpenAlexWork>(context) : null, () => null);
			const pdf = work?.best_oa_location?.pdf_url ?? work?.locations?.find(location => location.pdf_url)?.pdf_url ?? undefined;
			return { pdf, page: `https://doi.org/${doi}`, title: work?.display_name ?? undefined };
		}
		const arxiv = ARXIV_PATTERN.exec(link)?.groups?.id;
		if (arxiv) {
			const feed = await request(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxiv)}`).then(context => isSuccess(context) ? asText(context) : null, () => null) ?? '';
			const title = /<entry>[\s\S]*?<title>(?<title>[\s\S]*?)<\/title>/.exec(feed)?.groups?.title.replace(/\s+/g, ' ').trim();
			return { pdf: `https://arxiv.org/pdf/${arxiv}`, page: `https://arxiv.org/abs/${arxiv}`, title: title || undefined, arxiv };
		}
		return /^https?:\/\//i.test(link) ? { pdf: link, page: link } : undefined;
	};
	/** The PDF at `url`, or, at a web page, at the link to its PDF the page gives; the title the page gives too. */
	const downloadPdf = async (url: string): Promise<{ pdf?: VSBuffer; title?: string }> => {
		const context = await request(url);
		if (!isSuccess(context)) {
			return {};
		}
		const content = await streamToBuffer(context.stream);
		if (isPdf(content)) {
			return { pdf: content };
		}
		const html = content.toString();
		const title = metaContent(html, 'citation_title');
		const pdfUrl = metaContent(html, 'citation_pdf_url');
		if (!pdfUrl) {
			return { title };
		}
		const linked = await request(new URL(pdfUrl, url).toString());
		const pdf = isSuccess(linked) ? await streamToBuffer(linked.stream) : undefined;
		return { pdf: pdf && isPdf(pdf) ? pdf : undefined, title };
	};
	/**
	 * Adds the text of a link, a DOI or an arXiv identifier the user writes: its PDF downloaded, when an open copy is
	 * found; otherwise its page opens, for the user to download it there, with their library's access when it needs one.
	 */
	const addFromLink = async (workspace: URI) => {
		const link = (await quickInputService.input({
			placeHolder: 'https://..., 10.1137/141000671, arXiv:2106.11342',
			prompt: localize('knowledgeBase.linkPrompt', "A link to the text, to its page, its DOI or its arXiv identifier: Pollis downloads it when an open copy is found."),
		}))?.trim();
		if (!link) {
			return;
		}
		const found = await progressService.withProgress({ location: ProgressLocation.Notification, title: localize('knowledgeBase.downloadingLink', "Downloading {0}...", link) }, async () => {
			const linked = await resolveLink(link).catch(() => undefined);
			const downloaded = linked?.pdf ? await downloadPdf(linked.pdf).catch(() => ({ pdf: undefined, title: undefined })) : {};
			return { linked, pdf: downloaded.pdf, title: linked?.title ?? downloaded.title };
		});
		if (!found.linked) {
			notificationService.error(localize('knowledgeBase.notALink', "{0} is not a link, a DOI or an arXiv identifier.", link));
			return;
		}
		if (!found.pdf) {
			const page = found.linked.page;
			const { result } = await dialogService.prompt<boolean>({
				type: Severity.Info,
				message: localize('knowledgeBase.noOpenCopy', "No open copy of {0} could be downloaded.", found.title ?? link),
				detail: localize('knowledgeBase.noOpenCopyDetail', "Download it from its page, with your library's access if it needs one, then add it with Add Your Texts... and From This Computer..."),
				buttons: [{ label: localize({ key: 'knowledgeBase.openPage', comment: ['&& denotes a mnemonic'] }, "&&Open Its Page"), run: () => true }],
				cancelButton: { label: localize('knowledgeBase.close', "Close"), run: () => false },
			});
			if (result) {
				await commandService.executeCommand(OPEN_LINK_COMMAND_ID, page);
			}
			return;
		}
		const folder = await chooseFolder(workspace, 1);
		const lastPart = decodeURIComponent(found.linked.pdf?.split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '').replace(/\.pdf$/i, '');
		const title = folder && await askTitle(found.title ?? lastPart, found.title ?? link);
		const target = folder && title !== undefined ? await targetFor(folder, fileNameOf(title), '.pdf') : undefined;
		if (target) {
			await fileService.writeFile(target, found.pdf).catch(error => notificationService.error(localize('knowledgeBase.addFailed', "{0} could not be added: {1}", basename(target), String(error?.message ?? error))));
			if (found.linked.arxiv) {
				await addSource(target, found.linked.arxiv);
			}
			await readYoursAgain();
		}
	};
	/** The LaTeX source of an article at arXiv, as one file; undefined when arXiv has it only as a PDF. */
	const arxivSource = async (arxiv: string) => {
		const context = await request(`https://arxiv.org/e-print/${arxiv}`);
		return isSuccess(context) ? latexSourceOf(await streamToBuffer(context.stream)) : undefined;
	};
	/** Writes the LaTeX source of the arXiv article `arxiv` beside its PDF, by its name; whether arXiv has one. */
	const addSource = (pdf: URI, arxiv: string) => progressService.withProgress({ location: ProgressLocation.Notification, title: localize('knowledgeBase.downloadingSource', "Downloading the LaTeX source of arXiv:{0}...", arxiv) }, async () => {
		const source = await arxivSource(arxiv).catch(() => undefined);
		if (source) {
			await fileService.writeFile(joinPath(dirname(pdf), basename(pdf).slice(0, -extname(pdf).length) + '.tex'), VSBuffer.fromString(source));
		}
		return !!source;
	});
	/**
	 * Gets the LaTeX source of a PDF of the user's from arXiv, by the identifier they confirm: the one the margin of its
	 * first page or the name of its file has, when it has one. Its key words and classifications are read again from it
	 * when it had none.
	 */
	const getSource = async (id: string) => {
		const text = yours.find(candidate => candidate.id === id);
		if (!text || text.source) {
			return;
		}
		const firstPages = await firstPagesOf(text) ?? '';
		const found = ARXIV_ID.exec(/arXiv:\s*\S+/.exec(firstPages)?.[0] ?? '')?.groups?.id ?? ARXIV_ID.exec(basename(URI.file(text.id)))?.groups?.id ?? '';
		const written = (await quickInputService.input({
			value: found,
			placeHolder: '2106.11342',
			prompt: localize('knowledgeBase.arxivPrompt', "The arXiv identifier of {0}: Pollis downloads its LaTeX source from arXiv, beside the PDF.", text.document.title),
		}))?.trim();
		const arxiv = written && (ARXIV_PATTERN.exec(written)?.groups?.id ?? ARXIV_ID.exec(written)?.groups?.id);
		if (!arxiv) {
			return;
		}
		if (!await addSource(URI.file(text.id), arxiv)) {
			notificationService.info(localize('knowledgeBase.noSource', "arXiv has no LaTeX source of arXiv:{0}, only its PDF.", arxiv));
			return;
		}
		const entry = catalogue.get(text.key);
		if (entry && !entry.keyWords.length && !entry.classifications.length) {
			catalogue.set(text.key, { ...entry, read: false });
		}
		await readYoursAgain();
	};
	/** Renames the file of a text of the user's by the title they write, in its folder. */
	const renameText = async (id: string) => {
		const text = yours.find(candidate => candidate.id === id);
		if (!text) {
			return;
		}
		const resource = URI.file(text.id);
		const title = await askTitle(text.document.title, basename(resource));
		if (title === undefined) {
			return;
		}
		const name = fileNameOf(title) + extname(resource);
		const target = joinPath(dirname(resource), name);
		if (isEqual(target, resource)) {
			return;
		}
		// A file of that name, other than this one with its name in other capitals, is not written over
		if (target.fsPath.toLowerCase() !== resource.fsPath.toLowerCase() && await fileService.exists(target)) {
			notificationService.error(localize('knowledgeBase.renameExists', "{0} is in its folder already: write another title.", name));
			return;
		}
		await moveText(text, target, false);
	};
	/**
	 * Moves the file of a text of the user's to `target`, over a file there when `overwrite`; its switch and its entry
	 * in catalogue.toml go with it.
	 */
	const moveText = async (text: IYourText, target: URI, overwrite: boolean) => {
		const resource = URI.file(text.id);
		if (isEqual(target, resource)) {
			return;
		}
		try {
			await fileService.move(resource, target, overwrite);
			// Its LaTeX source goes with it, by the same name
			if (text.source) {
				await fileService.move(URI.file(text.source), joinPath(dirname(target), basename(target).slice(0, -extname(target).length) + '.tex'), overwrite);
			}
		} catch (error) {
			notificationService.error(localize('knowledgeBase.renameFailed', "{0} could not be renamed: {1}", basename(resource), String(error?.message ?? error)));
			return;
		}
		if (settings.off.includes(text.id)) {
			settings.off = settings.off.map(off => off === text.id ? target.fsPath : off);
			save();
		}
		const entry = catalogue.get(text.key);
		const key = knowledgeFolder && relativePath(knowledgeFolder, target);
		if (entry && key) {
			catalogue.delete(text.key);
			catalogue.set(key, entry);
			yours = yours.map(other => other === text ? { ...other, key } : other);
			await writeCatalogueFile();
		}
		await readYoursAgain();
	};
	/** The text of the first pages of a text of the user's; undefined while the Poppler tools are installed, or without Julia. */
	const firstPagesOf = async (text: IYourText): Promise<string | undefined> => {
		if (extname(URI.file(text.id)).toLowerCase() !== '.pdf') {
			return fileService.readFile(URI.file(text.id), { length: 20000 }).then(file => file.value.toString(), () => '');
		}
		const answer = await commandService.executeCommand<{ code?: number; stdout?: string; error?: string }>('language-julia.pollisPoppler', {
			op: 'run', tool: 'pdftotext', args: ['-f', '1', '-l', '2', '-enc', 'UTF-8', text.id, '-'],
		}).catch(() => undefined);
		return !answer || answer.error === 'installing' ? undefined : answer.code === 0 ? answer.stdout ?? '' : '';
	};
	// The key words and subject classifications of the texts of the user's not read yet, read from their first pages,
	// one text at a time, and written into catalogue.toml
	let classifying = false;
	const classifyNew = async () => {
		if (classifying || !knowledgeFolder) {
			return;
		}
		classifying = true;
		try {
			let changed = false;
			for (const text of yours.filter(candidate => !catalogue.get(candidate.key)?.read)) {
				const firstPages = await firstPagesOf(text);
				if (firstPages === undefined || openPage !== webviewInput) {
					break;
				}
				// What a LaTeX source states first, then what the first pages print
				const latex = text.document.kind === 'latex' ? readLatexClassification(await fileService.readFile(URI.file(text.document.file)).then(file => file.value.toString(), () => '')) : undefined;
				const printed = readClassification(firstPages);
				const found = { keyWords: latex?.keyWords.length ? latex.keyWords : printed.keyWords, classifications: latex?.classifications.length ? latex.classifications : printed.classifications };
				const entry = catalogue.get(text.key);
				catalogue.set(text.key, {
					keyWords: entry?.keyWords.length ? entry.keyWords : found.keyWords.slice(0, MAX_KEY_WORDS),
					classifications: entry?.classifications.length ? entry.classifications : found.classifications.map(classificationText),
					subject: entry?.subject,
					read: true,
				});
				changed = true;
			}
			if (changed) {
				await writeCatalogueFile();
				await readYoursAgain();
			}
		} finally {
			classifying = false;
		}
	};
	/** Changes the key words, subject or subject classifications of a text of the user's, as they write them. */
	const editText = async (id: string, field: CatalogueField) => {
		const text = yours.find(candidate => candidate.id === id);
		if (!text) {
			return;
		}
		const entry = catalogue.get(text.key) ?? { keyWords: [], classifications: [], read: true };
		const value = await quickInputService.input({
			value: field === 'keyWords' ? entry.keyWords.join(', ') : field === 'classifications' ? entry.classifications.join(' | ') : text.subject,
			prompt: field === 'keyWords'
				? localize('knowledgeBase.editKeyWords', "The key words of {0}, between commas.", text.document.title)
				: field === 'classifications'
					? localize('knowledgeBase.editClassifications', "The subject classifications of {0}: each its system, a colon and its codes, the primary first, between | (MSC: 68N15, 65Y05 | JEL: G12).", text.document.title)
					: localize('knowledgeBase.editSubject', "The subject of {0}; left empty, it is the top-level class of its first code.", text.document.title),
		});
		if (value === undefined) {
			return;
		}
		const items = (separator: RegExp) => value.split(separator).map(item => item.trim()).filter(item => item);
		const derived = subjectOfEntry({ ...entry, subject: undefined });
		catalogue.set(text.key, {
			...entry,
			keyWords: field === 'keyWords' ? items(/\s*[,;]\s*/) : entry.keyWords,
			classifications: field === 'classifications' ? items(/\s*\|\s*/).flatMap(item => { const parsed = parseClassification(item); return parsed ? [classificationText(parsed)] : []; }) : entry.classifications,
			subject: field === 'subject' ? (value.trim() && value.trim() !== derived ? value.trim() : undefined) : entry.subject,
			read: true,
		});
		await writeCatalogueFile();
		await readYoursAgain();
	};

	/** The texts of the toolboxes installed, and whether each is on this computer. */
	let toolboxTexts: IToolboxText[] = [];
	const readToolboxTexts = async () => {
		const folder = joinPath(await pathService.userHome(), '.pollis', 'knowledge', 'toolboxes');
		const found: IToolboxText[] = [];
		for (const toolbox of toolboxPanelsService.getToolboxes()) {
			for (const text of toolbox.texts) {
				const file = joinPath(folder, toolbox.extensionId, text.id, `${text.id}.pdf`);
				found.push({ id: `${toolbox.extensionId}/${text.id}`, text, source: toolbox.extensionName, file, downloaded: await fileService.exists(file) });
			}
		}
		toolboxTexts = found;
	};
	/** The document of a toolbox's text, which the index reads and the page opens. */
	const toolboxDocument = (text: IToolboxText): ITextDocument => ({ file: text.file.fsPath, title: text.text.title, kind: 'pdf' });
	/** Downloads the PDF of a toolbox's text, checks it by its SHA-256 and keeps it with its LICENCE.md; why it could not, else undefined. */
	const downloadToolboxText = async (text: IToolboxText): Promise<string | undefined> => {
		const context = await requestService.request({ type: 'GET', url: text.text.download, timeout: TOOLBOX_TEXT_TIMEOUT, callSite: 'knowledgeBase.toolboxText' }, CancellationToken.None).catch(() => undefined);
		if (!context || !isSuccess(context)) {
			return localize('knowledgeBase.toolboxTextUnreachable', "{0} could not be reached", text.text.download);
		}
		const content = await streamToBuffer(context.stream);
		if (!isPdf(content) || await sha256Of(content) !== text.text.sha256) {
			return localize('knowledgeBase.toolboxTextChanged', "the file downloaded is not the PDF {0} lists", text.source);
		}
		await fileService.writeFile(text.file, content);
		await fileService.writeFile(joinPath(dirname(text.file), 'LICENCE.md'), VSBuffer.fromString(toolboxLicence(text.text, text.source)));
		text.downloaded = true;
		return undefined;
	};

	/** The documents of the texts switched on and on this computer, which the index is built from. */
	const documentsOn = () => [
		...(texts ?? []).filter(text => settings.on.includes(text.id) && text.downloaded).flatMap(text => text.documents),
		...toolboxTexts.filter(text => settings.on.includes(text.id) && text.downloaded).map(toolboxDocument),
		...yours.filter(text => !settings.off.includes(text.id)).map(text => text.document),
	];

	/** The works of PollisReferences, by their keys: the key words and classifications of the texts that name them. */
	let works = new Map<string, IReference>();
	const readWorks = async () => {
		const { references } = await new ReferenceLibrary(fileService, await pathService.userHome({ preferLocal: true })).pollis();
		works = new Map(references.map(reference => [reference.key, reference]));
	};
	/** The key words, classifications and subject of a text: its own, else those of its work. */
	const describedBy = (reference: string | undefined, keyWords: readonly string[], classifications: readonly string[], subject: string) => {
		const work = reference ? works.get(reference) : undefined;
		const codes = classifications.length ? classifications : work?.classifications ?? [];
		return {
			keyWords: keyWords.length ? keyWords : (work?.keywords ?? []).slice(0, MAX_KEY_WORDS),
			classifications: codes,
			subject: subject || subjectOf(codes.flatMap(text => parseClassification(text) ?? [])) || '',
		};
	};

	const readCatalogue = async () => {
		// The Julia extension starts once the window has started, after a page opened with it: the catalogue is read when
		// the extension has registered its command
		if (!CommandsRegistry.getCommand(KNOWLEDGE_BASE_JULIA_COMMAND)) {
			await Event.toPromise(Event.filter(CommandsRegistry.onDidRegisterCommand, id => id === KNOWLEDGE_BASE_JULIA_COMMAND), disposables);
		}
		const answer = await commandService.executeCommand<{ texts?: IKnowledgeText[]; error?: string }>(KNOWLEDGE_BASE_JULIA_COMMAND, { task: 'texts' }).catch(() => undefined);
		texts = answer?.texts;
		catalogueError = texts ? undefined : answer?.error ?? 'failed';
		for (const id of await commandService.executeCommand<string[]>('language-julia.pollisKnowledgeBaseDownloading').catch(() => undefined) ?? []) {
			downloading.add(id);
		}
		for (const text of texts ?? []) {
			if (text.cover_file && !covers[text.id]) {
				const file = URI.file(text.cover_file);
				const content = await fileService.readFile(file).catch(() => undefined);
				if (content) {
					covers[text.id] = `data:image/${extname(file).toLowerCase() === '.png' ? 'png' : 'jpeg'};base64,${encodeBase64(content.value)}`;
				}
			}
		}
	};

	/** The texts with what the page shows of them, the index and the embedding models. */
	const postState = async () => {
		const index = await indexFile();
		const status = index ? await askPollisService.collectionStatus(index) : undefined;
		const indexed = index ? await askPollisService.indexedDocuments(index) ?? [] : [];
		const passagesOf = (documents: readonly ITextDocument[]) => documents.reduce((sum, document) => sum + (indexed.find(d => d.file === document.file)?.passages ?? 0), 0);
		const files = documentsOn().map(document => document.file).sort();
		const indexedFiles = indexed.map(document => document.file).sort();
		const models = await embeddingModels();
		const progress = await progressOf();
		if (progress) {
			watchProgress();
		} else {
			progressTimer.cancel();
		}
		post({
			command: 'state',
			error: catalogueError,
			reading: !texts && !catalogueError,
			workspace: !!knowledgeFolder,
			texts: texts || yours.length || toolboxTexts.length ? [
				...(texts ?? []).map(text => ({
					id: text.id, title: text.title, type: text.type, edition: text.edition, authors: text.authors, publisher: text.publisher, year: text.year,
					...describedBy(text.reference, [], text.classifications ?? [], text.subject_from ? `${text.subject} (${text.subject_from})` : text.subject),
					packages: text.packages ?? [],
					record: text.lccn ? libraryRecord(text.lccn) : undefined, recordEdition: text.record_edition, lccn: text.lccn,
					format: text.format, licence: text.licence, licenceUrl: text.licence_url, page: text.page, hardCopy: text.hard_copy, size: text.size_mb, changes: text.changes, shelf: text.shelf, code: text.code,
					on: settings.on.includes(text.id), downloaded: text.downloaded, downloading: downloading.has(text.id), failed: failed.get(text.id),
					passages: passagesOf(text.documents),
				})),
				...toolboxTexts.map(toolboxText => {
					const { id, text, downloaded } = toolboxText;
					return {
						id, title: text.title, type: text.type, edition: text.edition, authors: text.authors, publisher: text.publisher, year: text.year,
						...describedBy(text.reference, text.keyWords, text.classifications, text.subject),
						packages: text.packages,
						format: 'pdf', licence: text.licence, licenceUrl: text.licenceUrl, page: text.page, size: text.size, changes: text.changes,
						on: settings.on.includes(id), downloaded, downloading: downloading.has(id), failed: failed.get(id),
						passages: downloaded ? passagesOf([toolboxDocument(toolboxText)]) : 0,
					};
				}),
				...yours.map(text => ({
					id: text.id, title: text.document.title, type: text.type, path: text.path, authors: [], subject: text.subject, keyWords: text.keyWords, classifications: text.classifications,
					licence: '', format: text.document.kind, size: text.size,
					yours: true, on: !settings.off.includes(text.id), downloaded: true, passages: passagesOf([text.document]),
				})),
			] : undefined,
			words: settings.words, models, model: modelOf(models), status,
			stale: !!status?.passages && (files.length !== indexedFiles.length || files.some((file, i) => file !== indexedFiles[i])),
			progress,
		});
	};

	/**
	 * Switches the texts `ids` on or off; those switched on and not yet on this computer are downloaded, one at a time,
	 * and one whose download fails is switched off again, with why.
	 */
	const switchTexts = async (ids: readonly string[], on: boolean) => {
		// The texts of PollisKnowledge.jl, downloaded by knowledge_base.jl, and those of the toolboxes, by Pollis
		const fetchKnowledge = async (text: IKnowledgeText) => {
			const answer = await commandService.executeCommand<{ documents?: ITextDocument[]; reading?: ITextDocument; error?: string }>(KNOWLEDGE_BASE_JULIA_COMMAND, { task: 'download', id: text.id }).catch(() => undefined);
			if (answer?.documents) {
				text.downloaded = true;
				text.documents = answer.documents;
				text.reading = answer.reading;
				return undefined;
			}
			return answer?.error ?? 'failed';
		};
		const chosen = [
			...(texts ?? []).filter(text => ids.includes(text.id)).map(text => ({ id: text.id, downloaded: () => text.downloaded, fetch: () => fetchKnowledge(text) })),
			...toolboxTexts.filter(text => ids.includes(text.id)).map(text => ({ id: text.id, downloaded: () => text.downloaded, fetch: () => downloadToolboxText(text).catch(() => 'failed') })),
		];
		const yoursChosen = yours.filter(text => ids.includes(text.id));
		for (const text of yoursChosen) {
			settings.off = settings.off.filter(id => id !== text.id);
			if (!on) {
				settings.off.push(text.id);
			}
		}
		if (!chosen.length) {
			if (yoursChosen.length) {
				save();
				await postState();
			}
			return;
		}
		for (const text of chosen) {
			failed.delete(text.id);
			settings.on = settings.on.filter(id => id !== text.id);
			if (on) {
				settings.on.push(text.id);
			}
		}
		save();
		const fetched = on ? chosen.filter(text => !text.downloaded() && !downloading.has(text.id)) : [];
		for (const text of fetched) {
			downloading.add(text.id);
		}
		await postState();
		for (const text of fetched) {
			const error = await text.fetch();
			downloading.delete(text.id);
			if (error) {
				failed.set(text.id, error);
				settings.on = settings.on.filter(id => id !== text.id);
				save();
			}
			if (openPage !== webviewInput) {
				return;
			}
			await postState();
		}
	};

	/** Reads the catalogue and the user's texts and shows them, with the covers of the books. */
	const showCatalogue = async () => {
		await readYours();
		await readToolboxTexts();
		await readWorks().catch(() => undefined);
		await readCatalogue();
		await postState();
		post({ command: 'covers', covers });
		classifyNew();
	};
	// Until the catalogue is read, as when PollisKnowledge.jl is installed while the page is open, it is read again
	// each time the page or the window gets the focus
	let reading = false;
	const readAgain = async () => {
		if (texts || reading) {
			return;
		}
		reading = true;
		try {
			await showCatalogue();
		} finally {
			reading = false;
		}
	};
	// The user's texts are read again at each focus, as files added to the knowledge_base folder or taken out of it
	const readYoursAgain = async () => {
		if (await readYours() && openPage === webviewInput) {
			await postState();
		}
		classifyNew();
	};
	const focused = () => {
		readAgain();
		if (texts) {
			readYoursAgain();
		}
	};
	disposables.add(webviewInput.webview.onDidFocus(focused));
	// A toolbox installed or uninstalled adds its texts or takes them out
	disposables.add(toolboxPanelsService.onDidChange(async () => {
		await readToolboxTexts();
		if (openPage === webviewInput) {
			await postState();
		}
	}));
	disposables.add(hostService.onDidChangeFocus(hasFocus => {
		if (hasFocus) {
			focused();
		}
	}));

	disposables.add(webviewInput.webview.onMessage(async (e: { message: KnowledgeMessage }) => {
		const message = e.message;
		if (message.command === 'ready') {
			await postState();
			reading = true;
			try {
				await showCatalogue();
			} finally {
				reading = false;
			}
		} else if (message.command === 'switch' && hasKey(message, { id: true, on: true })) {
			await switchTexts([message.id], !!message.on);
		} else if (message.command === 'switchShown' && hasKey(message, { ids: true, on: true }) && Array.isArray(message.ids)) {
			await switchTexts(message.ids.filter(id => typeof id === 'string'), !!message.on);
		} else if (message.command === 'rows' && hasKey(message, { rows: true }) && isRowsChoice(message.rows)) {
			storeRows(storageService, ROWS_PAGE, message.rows);
		} else if (message.command === 'open' && hasKey(message, { id: true })) {
			// A text of the user's opens as its file, a PDF with its LaTeX source as the PDF
			const own = yours.find(t => t.id === message.id);
			const toolboxText = toolboxTexts.find(t => t.id === message.id && t.downloaded);
			const document = own ? { file: own.id, kind: extname(URI.file(own.id)).toLowerCase() === '.pdf' ? 'pdf' : own.document.kind } : toolboxText ? toolboxDocument(toolboxText) : readingOf(texts?.find(t => t.id === message.id && t.downloaded));
			if (document?.kind === 'pdf') {
				await openPdfInViewer(commandService, URI.file(document.file));
			} else if (document) {
				await editorService.openEditor({ resource: URI.file(document.file) });
			}
		} else if (message.command === 'link' && hasKey(message, { url: true }) && (texts?.some(text => text.page === message.url || text.licence_url === message.url || text.hard_copy === message.url || (!!text.lccn && libraryRecord(text.lccn) === message.url)) || toolboxTexts.some(({ text }) => text.page === message.url || text.licenceUrl === message.url))) {
			await commandService.executeCommand(OPEN_LINK_COMMAND_ID, message.url);
		} else if (message.command === 'words' && hasKey(message, { words: true }) && PASSAGE_WORDS.includes(message.words)) {
			settings.words = message.words;
			save();
			await postState();
		} else if (message.command === 'model' && hasKey(message, { model: true })) {
			settings.embeddingModel = message.model;
			save();
		} else if (message.command === 'add') {
			await addTexts();
		} else if (message.command === 'source' && hasKey(message, { id: true })) {
			await getSource(message.id);
		} else if (message.command === 'rename' && hasKey(message, { id: true })) {
			await renameText(message.id);
		} else if (message.command === 'edit' && hasKey(message, { id: true, field: true }) && ['keyWords', 'subject', 'classifications'].includes(message.field)) {
			await editText(message.id, message.field);
		} else if (message.command === 'build') {
			const model = modelOf(await embeddingModels());
			const documents = documentsOn();
			if (!model || !documents.length || await progressOf()) {
				return;
			}
			const building = commandService.executeCommand<{ passages?: number; error?: string }>('language-julia.pollisIndexCollection', {
				name: COLLECTION_NAME, database: (await databaseFile()).fsPath, documents, words: settings.words, model, prefix: embeddingPrefixes(model).passage,
			});
			post({ command: 'progress', progress: { stage: 'reading', done: 0, total: 0 } });
			watchProgress();
			const answer = await building.catch(() => ({ error: 'failed' }));
			if (openPage !== webviewInput) {
				return;
			}
			progressTimer.cancel();
			post({ command: 'built', error: answer?.error });
			await postState();
		}
	}));
}

/** The page: its texts come from here, the catalogue from the `state` message. */
function pageHtml(rows: number): string {
	const text = {
		title: localize('knowledgeBase.title', "Knowledge Base"),
		intro: localize('knowledgeBase.intro', "Texts that a model can answer from, openly licensed or free to read: books, lecture notes, reports and manuals. A text switched on is downloaded once, with its licence, from {0}, or, for a text whose authors keep its rights or a text a toolbox adds, from its authors' site; Build the Index then cuts the texts switched on into passages and embeds them, in {1}. Each text is shared under its own licence, named in the table. Your own texts, in the {2} folder of the Pollis Cabinet open, are in the table too, with User as their source.", '<span class="yellow">PollisKnowledge.jl</span>', '<span class="yellow">~/.pollis/rag</span>', '<span class="yellow">knowledge_base</span>'),
		search: localize('knowledgeBase.search', "Search texts"),
		allTypes: localize('knowledgeBase.allTypes', "All Types ({0})", '{0}'),
		typeCount: localize('knowledgeBase.typeCount', "{0} ({1})", '{0}', '{1}'),
		switchOnShown: localize('knowledgeBase.switchOnShown', "Switch On All Shown"),
		switchOffShown: localize('knowledgeBase.switchOffShown', "Switch Off All Shown"),
		switchOnShownHint: localize('knowledgeBase.switchOnShownHint', "Switch on every text the type and the search leave, on every page; those not on this computer are downloaded, one at a time"),
		switchOffShownHint: localize('knowledgeBase.switchOffShownHint', "Switch off every text the type and the search leave, on every page"),
		addTexts: localize('knowledgeBase.addTexts', "Add Your Texts..."),
		addTextsHint: localize('knowledgeBase.addTextsHint', "Add texts of your own to the knowledge_base folder of the Pollis Cabinet, from this computer or from a link, each named by the title you write"),
		openCabinet: localize('knowledgeBase.openCabinet', "Open a Pollis Cabinet to Add Your Texts..."),
		openCabinetHint: localize('knowledgeBase.openCabinetHint', "Your own texts are the files of the knowledge_base folder of the Pollis Cabinet open"),
		rename: localize('knowledgeBase.rename', "Rename..."),
		renameHint: localize('knowledgeBase.renameHint', "Write the title of the text: Pollis renames its file by it"),
		keyWords: localize('knowledgeBase.keyWords', "Key Words"),
		classifications: localize('knowledgeBase.classifications', "Subject Classifications"),
		classificationsHint: localize('knowledgeBase.classificationsHint', "The classification systems a text gives on its first page, each with its codes, the primary first: MSC, JEL or ACM CCS"),
		editHint: localize('knowledgeBase.editHint', "Click to change"),
		libraryRecord: localize('knowledgeBase.libraryRecord', "Library of Congress Record"),
		fromRecord: localize('knowledgeBase.fromRecord', "From its record at the Library of Congress, LCCN {0}", '{0}'),
		fromRecordOf: localize('knowledgeBase.fromRecordOf', "From the record of its {1} at the Library of Congress, LCCN {0}", '{0}', '{1}'),
		previous: localize('knowledgeBase.previous', "Previous"),
		next: localize('knowledgeBase.next', "Next"),
		page: localize('knowledgeBase.page', "Page {0} of {1}", '{0}', '{1}'),
		reading: localize('knowledgeBase.reading', "Reading the catalogue of PollisKnowledge.jl..."),
		notInstalled: localize('knowledgeBase.notInstalled', "PollisKnowledge.jl is not installed yet: start the Julia REPL, or restart it, and Pollis installs it."),
		noJulia: localize('knowledgeBase.noJulia', "Julia was not found: the texts are downloaded with Julia."),
		failed: localize('knowledgeBase.failed', "The catalogue of PollisKnowledge.jl could not be read."),
		noMatch: localize('knowledgeBase.noMatch', "No text matches."),
		count: localize('knowledgeBase.count', "{0} of {1} texts switched on", '{0}', '{1}'),
		textColumn: localize('knowledgeBase.textColumn', "Text"),
		type: localize('knowledgeBase.type', "Type"),
		yourFile: localize('knowledgeBase.yourFile', "Your file, unchanged."),
		yourFileWithSource: localize('knowledgeBase.yourFileWithSource', "Your PDF, with its LaTeX source beside it, which the passages come from."),
		cutLatex: localize('knowledgeBase.cutLatex', "Cut at the sections of its LaTeX source into passages of about {0} words, its mathematics as LaTeX.", '{0}'),
		getSource: localize('knowledgeBase.getSource', "LaTeX Source"),
		getSourceHint: localize('knowledgeBase.getSourceHint', "Download its LaTeX source from arXiv, beside the PDF: its passages then come from the source, with their mathematics as written"),
		cutYourMarkdown: localize('knowledgeBase.cutYourMarkdown', "Cut at its headings into passages of about {0} words.", '{0}'),
		cutText: localize('knowledgeBase.cutText', "Cut at its paragraphs into passages of about {0} words.", '{0}'),
		subject: localize('knowledgeBase.subject', "Subject"),
		licence: localize('knowledgeBase.licence', "Licence"),
		size: localize('knowledgeBase.size', "Size"),
		kept: localize('knowledgeBase.kept', "As Kept"),
		passages: localize('knowledgeBase.passages', "Passages"),
		inCollection: localize('knowledgeBase.inCollection', "In the Knowledge Base"),
		sizeMb: localize('knowledgeBase.sizeMb', "{0} MB", '{0}'),
		authorsPage: localize('knowledgeBase.authorsPage', "Authors' Page"),
		hardCopy: localize('knowledgeBase.hardCopy', "Hard Copy"),
		hardCopyHint: localize('knowledgeBase.hardCopyHint', "The printed book, at its publisher, {0}", '{0}'),
		thanks: localize('knowledgeBase.thanks', "With Thanks to Their Authors"),
		thanksIntro: localize('knowledgeBase.thanksIntro', "These books are open because their authors made them so. Each is also a printed book, from its publisher, or soon will be. No part of these books is used to train artificial intelligence systems."),
		coverOf: localize('knowledgeBase.coverOf', "The cover of {0}", '{0}'),
		openBook: localize('knowledgeBase.openBook', "Open the PDF of {0}", '{0}'),
		code: localize('knowledgeBase.code', "{0} Code", '{0}'),
		codeHint: localize('knowledgeBase.codeHint', "The book gives its algorithms in {0} code.", '{0}'),
		unchanged: localize('knowledgeBase.unchanged', "The PDF of its authors, unchanged."),
		cutPdf: localize('knowledgeBase.cutPdf', "Cut at its bookmarks into passages of about {0} words.", '{0}'),
		cutMarkdown: localize('knowledgeBase.cutMarkdown', "One document a section, cut at its headings into passages of about {0} words.", '{0}'),
		inIndex: localize('knowledgeBase.inIndex', "{0} in the index", '{0}'),
		downloading: localize('knowledgeBase.downloading', "Downloading..."),
		downloadFailed: localize('knowledgeBase.downloadFailed', "Not downloaded: {0}", '{0}'),
		sizeHint: localize('knowledgeBase.sizeHint', "The size of the text as downloaded."),
		passagesHint: localize('knowledgeBase.passagesHint', "How the text is cut into passages, and how many of them the index holds."),
		switchSlot: choiceSwitchHtml('SWITCH', localize('knowledgeBase.off', "Off"), localize('knowledgeBase.on', "On"), localize('knowledgeBase.switchOff', "Switch the text off"), localize('knowledgeBase.switchOn', "Switch the text on")),
		index: localize('knowledgeBase.index', "The Index"),
		indexIntro: localize('knowledgeBase.indexIntro', "The texts switched on, cut into passages and embedded, which Ask Pollis searches. Each passage is embedded once by each model, ever: building again takes it from {0}.", '<span class="yellow">~/.pollis/documents/embeddings.duckdb</span>'),
		embeddingModel: localize('knowledgeBase.embeddingModel', "Embedding Model"),
		passageLength: localize('knowledgeBase.passageLength', "Passage Length"),
		aboutWords: localize('knowledgeBase.aboutWords', "About {0} words", '{0}'),
		noModels: localize('knowledgeBase.noModels', "No embedding model on this computer yet: Compose > Local AI Models downloads them."),
		build: localize('knowledgeBase.build', "Build the Index"),
		buildNeeds: localize('knowledgeBase.buildNeeds', "Switch a text on, and choose an embedding model."),
		built: localize('knowledgeBase.built', "Built {0}: {1} passages of about {2} words, {3} embedded with {4}.", '{0}', '{1}', '{2}', '{3}', '{4}'),
		stale: localize('knowledgeBase.stale', "The texts switched on have changed since: Build the Index again."),
		otherModel: localize('knowledgeBase.otherModel', "The index was embedded with another model: Build the Index embeds it with this one."),
		otherWords: localize('knowledgeBase.otherWords', "The index was cut into passages of about {0} words: Build the Index cuts them to the new length.", '{0}'),
		stages: {
			compiling: localize('knowledgeBase.stageCompiling', "Compiling"),
			installing: localize('knowledgeBase.stageInstalling', "Installing DuckDB.jl"),
			reading: localize('knowledgeBase.stageReading', "Reading the texts"),
			embedding: localize('knowledgeBase.stageEmbedding', "Embedding"),
		},
		progress: localize('knowledgeBase.progress', "{0}: {1} of {2}", '{0}', '{1}', '{2}'),
		errors: {
			busy: localize('knowledgeBase.errorBusy', "The index is being built already."),
			noJulia: localize('knowledgeBase.errorNoJulia', "Julia was not found: the index is built with Julia."),
			noDuckDB: localize('knowledgeBase.errorNoDuckDB', "DuckDB.jl could not be installed."),
			failed: localize('knowledgeBase.errorFailed', "The index could not be built."),
		},
		sortHint: sortHint(),
	};
	return buildWebviewHtml({
		title: text.title,
		introHtml: text.intro,
		extraCss: `
${compareCss}
${LIBRARY_PAGE_MINIMAL_STYLE}
${stickyHeadCss}
${sortHeadingsCss}
${rowsChoiceCss}
${spinnerCss}
	${choiceSwitchCss}
	.yellow { color: #e8a33d; }
	body.vscode-light .yellow { color: #a8650d; }
	.libraryPage {
	h2 { font-size: 18px; font-weight: 400; margin: 24px 0 4px 0; }
	.filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 8px 0; }
	.search { width: 100%; max-width: 420px; padding: 4px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
	.search:focus, .types:focus { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
	.types { padding: 4px 6px; font: inherit; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
	.bulk { display: inline-flex; gap: 12px; }
	.link:disabled { color: var(--vscode-disabledForeground); cursor: default; text-decoration: none; }
	.pager { display: flex; justify-content: center; align-items: center; gap: 16px; padding: 12px 8px; font-size: 12px; color: var(--vscode-descriptionForeground); }
	.pager .link { font-size: 12px; }
	/* Ten columns that fit the page: fixed widths, adding up to it, and words that wrap */
	table { table-layout: fixed; }
	td { overflow-wrap: break-word; }
	th { white-space: normal; }
	.name { width: 26%; }
	.type { width: 7%; }
	.subject { width: 11%; }
	.licence { width: 6%; }
	.title.unavailable { color: var(--vscode-foreground); cursor: default; }
	.title.unavailable:hover { text-decoration: none; }
	.links { margin-top: 4px; }
	.size { width: 5%; white-space: nowrap; text-align: right; }
	.kept { width: 9%; }
	.cut { width: 7%; }
	.keyWords { width: 11%; }
	.classes { width: 10%; }
	.editable { cursor: pointer; }
	.editable:hover { background: var(--vscode-list-hoverBackground); }
	.classes div + div { margin-top: 2px; }
	.switch { width: 8%; }
	td.switch .choice-switch { flex-wrap: wrap; gap: 4px 10px; }
	.failed, .missing { color: var(--vscode-errorForeground); }
	/* A shelf of each group of books, a pane that opens and closes: its name, then its cards in one row, which scrolls sideways when it is wider than the page */
	.books { display: flex; gap: 20px; overflow-x: auto; scroll-snap-type: x proximity; padding-bottom: 8px; }
	/* The links of a card on one line: a library page's links are a flex row that wraps, with gaps of 12px; here it does not wrap, and the thin spaces around the dot are the only gaps */
	.book .links { flex-wrap: nowrap; gap: 0; white-space: nowrap; }
	.book { display: flex; flex-direction: column; gap: 3px; flex: 0 0 160px; scroll-snap-align: start; }
	.book .code { align-self: flex-start; margin-top: 2px; padding: 0 6px; border-radius: 8px; font-size: 11px; color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); }
	/* Every cover the same size, 4:5, cropped from its centre */
	.book img { width: 100%; max-width: 180px; aspect-ratio: 4 / 5; object-fit: cover; object-position: center; border-radius: 2px; box-shadow: 0 2px 8px var(--vscode-widget-shadow); cursor: pointer; margin-bottom: 6px; }
	.book .bookTitle { font-weight: 600; }
	}
`,
		bodyHtml: `
		<div class="libraryPage">
	<section id="thanks" hidden>
		<h2>${text.thanks}</h2>
		<p class="hint">${text.thanksIntro}</p>
		<div id="books"></div>
	</section>
	<div class="filters stickyBand" id="filters">
		<input class="search" id="search" type="search" placeholder="${text.search}" aria-label="${text.search}">
		<select class="types" id="types" aria-label="${text.type}"></select>
		<span class="bulk"><button class="link" id="onShown" title="${text.switchOnShownHint}">${text.switchOnShown}</button><button class="link" id="offShown" title="${text.switchOffShownHint}">${text.switchOffShown}</button><button class="link" id="addTexts" hidden></button></span>
		<span class="small" id="count"></span>
	</div>
	<p class="hint" id="note">${spinnerSvg}${text.reading}</p>
	<div class="pager" id="pagerTop" hidden></div>
	<table id="table" class="stickyHead" hidden>
		<thead><tr>
			<th class="name sortable" data-sort="title" data-label="${text.textColumn}" title="${text.sortHint}">${text.textColumn}</th>
			<th class="type sortable" data-sort="type" data-label="${text.type}" title="${text.sortHint}">${text.type}</th>
			<th class="subject sortable" data-sort="subject" data-label="${text.subject}" title="${text.sortHint}">${text.subject}</th>
			<th class="keyWords">${text.keyWords}</th>
			<th class="classes" title="${text.classificationsHint}">${text.classifications}</th>
			<th class="licence sortable" data-sort="licence" data-label="${text.licence}" title="${text.sortHint}">${text.licence}</th>
			<th class="size sortable" data-sort="size" data-label="${text.size}" title="${text.sizeHint}">${text.size}</th>
			<th class="kept">${text.kept}</th>
			<th class="cut sortable" data-sort="passages" data-label="${text.passages}" title="${text.passagesHint}">${text.passages}</th>
			<th class="switch sortable" data-sort="on" data-label="${text.inCollection}" title="${text.sortHint}">${text.inCollection}</th>
		</tr></thead>
		<tbody id="rows"></tbody>
	</table>
	<div class="pager" id="pager" hidden></div>
	<h2>${text.index}</h2>
	<p class="hint">${text.indexIntro}</p>
	<div class="row"><span class="small">${text.embeddingModel}</span> <select id="model"></select></div>
	<p class="hint" id="noModels" hidden>${text.noModels}</p>
	<p class="hint" id="otherModel" hidden>${text.otherModel}</p>
	<div class="row"><span class="small">${text.passageLength}</span> <select id="words">${PASSAGE_WORDS.map(words => `<option value="${words}">${text.aboutWords.replace('{0}', String(words))}</option>`).join('')}</select></div>
	<p class="hint" id="otherWords" hidden></p>
	<div class="row bar"><button class="action current" id="build">${text.build}</button><span class="small" id="buildStatus"></span></div>
	<p class="hint" id="stale" hidden>${text.stale}</p>
		</div>
`,
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	const SPINNER = '${spinnerSvg}';
	${pageHelpersScript}
	${LIBRARY_PAGE_HELPERS}
	${choiceSwitchJs}
	${stickyHeadScript()}
	${sortHeadingsScript()}
	${rowsChoiceScript()}

	let state;
	let rows = ${rows};
	let page = 0;
	const types = document.getElementById('types');
	let covers = {};
	let building = false;
	let buildError;
	// A sort kept from before by the column Source, which the table no longer has, sorts by title
	const savedSort = (vscode.getState() || {}).sortColumn;
	let sortColumn = savedSort && savedSort !== 'source' ? savedSort : 'title';
	let sortDescending = !!(vscode.getState() || {}).sortDescending;
	const search = document.getElementById('search');
	const modelSelect = document.getElementById('model');
	const wordsSelect = document.getElementById('words');
	const buildStatus = document.getElementById('buildStatus');
	stickBand(document.getElementById('filters'), document.getElementById('table'));

	// The authors in words: A, A and B, A, B and C
	function authorsOf(authors) {
		return authors.length <= 2 ? authors.join(' and ') : authors.slice(0, -1).join(', ') + ' and ' + authors[authors.length - 1];
	}

	// The subject as words: the Julia packages the text is about, then its subject
	function subjectText(item) {
		return [(item.packages || []).join(', '), item.subject].filter(part => part).join('; ');
	}

	function sortValue(item) {
		return sortColumn === 'subject' ? subjectText(item).toLowerCase() : sortColumn === 'size' ? item.size : sortColumn === 'passages' ? item.passages : sortColumn === 'on' ? (item.on ? 1 : 0) : String(item[sortColumn] || '').toLowerCase();
	}

	// (a) the text, its edition, authors and publisher, and its authors' page, or, for a text of the user's, its path in
	// the Pollis Cabinet, (b) its type, (c) its source, (d) its subject, (e) its licence, (f) its size, (g) what is kept
	// of it, (h) how it is cut and its passages in the index, (i) its switch
	function row(item) {
		const tr = element('tr');
		const name = cell(tr, 'name');
		const titleLink = element('div', item.downloaded ? 'title' : 'title unavailable', item.title);
		if (item.downloaded) {
			titleLink.addEventListener('click', () => vscode.postMessage({ command: 'open', id: item.id }));
		}
		name.appendChild(titleLink);
		if (item.yours) {
			name.appendChild(element('div', 'small yellow', item.path));
			const links = element('div', 'links');
			const rename = link(TEXT.rename, () => vscode.postMessage({ command: 'rename', id: item.id }));
			rename.title = TEXT.renameHint;
			links.appendChild(rename);
			if (item.format === 'pdf') {
				links.appendChild(document.createTextNode(' \\u00b7 '));
				const source = link(TEXT.getSource, () => vscode.postMessage({ command: 'source', id: item.id }));
				source.title = TEXT.getSourceHint;
				links.appendChild(source);
			}
			name.appendChild(links);
		} else {
			name.appendChild(element('div', 'small', item.edition + ' \\u00b7 ' + authorsOf(item.authors) + ' \\u00b7 ' + item.publisher + ', ' + item.year));
			const links = element('div', 'links');
			links.appendChild(link(TEXT.authorsPage, () => vscode.postMessage({ command: 'link', url: item.page })));
			if (item.record) {
				links.appendChild(document.createTextNode(' \\u00b7 '));
				links.appendChild(link(TEXT.libraryRecord, () => vscode.postMessage({ command: 'link', url: item.record })));
			}
			name.appendChild(links);
		}
		cell(tr).textContent = item.type;
		const editable = (td, field) => {
			if (item.yours) {
				td.classList.add('editable');
				td.title = TEXT.editHint;
				td.addEventListener('click', () => vscode.postMessage({ command: 'edit', id: item.id, field }));
			}
			return td;
		};
		const recordHint = item.lccn ? (item.recordEdition ? format(TEXT.fromRecordOf, item.lccn, item.recordEdition) : format(TEXT.fromRecord, item.lccn)) : '';
		const subject = editable(cell(tr), 'subject');
		// The packages first, in yellow as every package, then the subject
		(item.packages || []).forEach((name, i) => {
			if (i) {
				subject.appendChild(document.createTextNode(', '));
			}
			subject.appendChild(element('span', 'yellow', name));
		});
		if (item.subject) {
			subject.appendChild(document.createTextNode(((item.packages || []).length ? '; ' : '') + item.subject));
		}
		if (recordHint) {
			subject.title = recordHint;
		}
		editable(cell(tr, 'keyWords small'), 'keyWords').textContent = (item.keyWords || []).join(', ');
		const classes = editable(cell(tr, 'classes small'), 'classifications');
		if (recordHint) {
			classes.title = recordHint;
		}
		for (const classification of item.classifications || []) {
			classes.appendChild(element('div', '', classification));
		}
		const licence = cell(tr);
		if (item.licence) {
			licence.appendChild(link(item.licence, () => vscode.postMessage({ command: 'link', url: item.licenceUrl })));
		}
		cell(tr, 'size').textContent = format(TEXT.sizeMb, item.size);
		cell(tr, 'kept small').textContent = item.yours ? (item.format === 'latex' && item.path.toLowerCase().endsWith('.pdf') ? TEXT.yourFileWithSource : TEXT.yourFile) : item.changes || TEXT.unchanged;
		const cut = cell(tr, 'cut small');
		const cutText = item.format === 'pdf' ? TEXT.cutPdf : item.format === 'text' ? TEXT.cutText : item.format === 'latex' ? TEXT.cutLatex : item.yours ? TEXT.cutYourMarkdown : TEXT.cutMarkdown;
		cut.appendChild(element('div', '', format(cutText, state.words)));
		if (item.passages) {
			cut.appendChild(element('div', '', format(TEXT.inIndex, item.passages.toLocaleString())));
		}
		const toggle = cell(tr, 'switch');
		if (item.downloading) {
			toggle.innerHTML = SPINNER;
			toggle.appendChild(document.createTextNode(TEXT.downloading));
		} else {
			toggle.innerHTML = TEXT.switchSlot.split('SWITCH').join(item.key);
			if (item.failed) {
				toggle.appendChild(element('div', 'small failed', format(TEXT.downloadFailed, item.failed)));
			}
		}
		return tr;
	}

	// A card for each book with a cover, on the shelf of its group: the cover, which opens the book once it is downloaded
	// and its authors' page before, the title,
	// its edition, authors, publisher and year, the language of its code, and the links to its authors' page and to the
	// printed book at its publisher. The shelves are in the order of their first books in the catalogue, a book
	// without a shelf last. Each shelf is a pane that opens and closes, and stays as it was left.
	const shelfChevron = '<span class="illus-chevron"><svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M7.976 10.072l-4.054-4.014-.92.92 4.49 4.45.978.01 4.525-4.46-.918-.92-4.101 4.014z"/></svg></span>';
	const closedShelves = new Set((vscode.getState() || {}).closedShelves || []);
	function renderBooks(shown) {
		// In the order of the catalogue, whatever the order of the table
		const inTable = new Set(shown);
		const books = state.texts.filter(item => inTable.has(item) && covers[item.id]);
		const box = document.getElementById('books');
		box.textContent = '';
		const order = [...new Set(state.texts.filter(item => covers[item.id]).map(item => item.shelf || ''))].sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1));
		const shelves = new Map(order.map(name => [name, element('div', 'books')]));
		for (const item of books) {
			const card = element('div', 'book');
			const cover = element('img');
			cover.src = covers[item.id];
			cover.alt = format(TEXT.coverOf, item.title);
			// The book itself once it is downloaded, else its authors' page
			cover.title = item.downloaded ? format(TEXT.openBook, item.title) : item.page;
			cover.addEventListener('click', () => vscode.postMessage(item.downloaded ? { command: 'open', id: item.id } : { command: 'link', url: item.page }));
			card.appendChild(cover);
			card.appendChild(element('div', 'bookTitle', item.title));
			card.appendChild(element('div', 'small', item.edition));
			card.appendChild(element('div', 'small', authorsOf(item.authors)));
			card.appendChild(element('div', 'small', item.publisher + ', ' + item.year));
			if (item.code) {
				const code = element('span', 'code', format(TEXT.code, item.code));
				code.title = format(TEXT.codeHint, item.code);
				card.appendChild(code);
			}
			const links = element('div', 'links');
			links.appendChild(link(TEXT.authorsPage, () => vscode.postMessage({ command: 'link', url: item.page })));
			if (item.hardCopy) {
				links.appendChild(document.createTextNode('\u2009\u00b7\u2009'));
				const hardCopy = link(TEXT.hardCopy, () => vscode.postMessage({ command: 'link', url: item.hardCopy }));
				hardCopy.title = format(TEXT.hardCopyHint, item.publisher);
				links.appendChild(hardCopy);
			}
			card.appendChild(links);
			shelves.get(item.shelf || '').appendChild(card);
		}
		for (const [name, row] of shelves) {
			if (row.childElementCount) {
				if (!name) {
					box.appendChild(row);
					continue;
				}
				const shelf = element('div', 'illus-section' + (closedShelves.has(name) ? ' collapsed' : ''));
				const toggle = element('button', 'illus-toggle');
				toggle.innerHTML = shelfChevron;
				toggle.appendChild(document.createTextNode(name));
				toggle.setAttribute('aria-expanded', String(!closedShelves.has(name)));
				toggle.addEventListener('click', () => {
					const closed = shelf.classList.toggle('collapsed');
					toggle.setAttribute('aria-expanded', String(!closed));
					if (closed) {
						closedShelves.add(name);
					} else {
						closedShelves.delete(name);
					}
					vscode.setState({ ...(vscode.getState() || {}), closedShelves: [...closedShelves] });
				});
				shelf.appendChild(toggle);
				const body = element('div', 'illus-body');
				body.appendChild(row);
				shelf.appendChild(body);
				box.appendChild(shelf);
			}
		}
		document.getElementById('thanks').hidden = !books.length;
	}

	// The types of the texts, each with how many texts it has, keeping the one chosen
	function fillTypes() {
		const chosen = types.value;
		const counts = new Map();
		for (const item of state.texts) {
			counts.set(item.type, (counts.get(item.type) || 0) + 1);
		}
		types.textContent = '';
		types.appendChild(new Option(format(TEXT.allTypes, state.texts.length), ''));
		for (const type of [...counts.keys()].sort()) {
			types.appendChild(new Option(format(TEXT.typeCount, type, counts.get(type)), type));
		}
		types.value = counts.has(chosen) ? chosen : '';
	}

	// The texts the type and the search leave, in the order chosen
	function shownTexts() {
		const query = search.value.trim().toLowerCase();
		const shown = state.texts.filter(item => (!types.value || item.type === types.value)
			&& (!query || [item.title, item.type, item.subject, ...(item.packages || []), item.licence, item.edition, item.publisher, item.path, ...item.authors, ...(item.keyWords || []), ...(item.classifications || [])].some(field => String(field || '').toLowerCase().includes(query))));
		return shown.sort((a, b) => {
			const x = sortValue(a), y = sortValue(b);
			return (x < y ? -1 : x > y ? 1 : 0) * (sortDescending ? -1 : 1);
		});
	}

	// The same pager above the table and under it, with the Rows choice while there are more than the fewest rows
	function fillPagers(shown, pages) {
		for (const pager of [document.getElementById('pagerTop'), document.getElementById('pager')]) {
			pager.textContent = '';
			pager.hidden = shown <= ${FEWEST_ROWS};
			if (pages > 1) {
				const turn = (label, to) => {
					const button = element('button', 'link', label);
					button.disabled = to < 0 || to >= pages;
					button.addEventListener('click', () => { page = to; render(); });
					return button;
				};
				pager.append(turn(TEXT.previous, page - 1), element('span', '', format(TEXT.page, page + 1, pages)), turn(TEXT.next, page + 1));
			}
			pager.append(rowsChoice(rows, chosen => {
				page = firstPageAfter(page, rows, chosen);
				rows = chosen;
				vscode.postMessage({ command: 'rows', rows });
				render();
			}));
		}
	}

	// Says the catalogue is being read, or why it could not be; false once it is read
	function showCatalogueNote(note) {
		if (state.reading) {
			note.innerHTML = SPINNER;
			note.appendChild(document.createTextNode(TEXT.reading));
		} else if (state.error !== undefined) {
			note.textContent = state.error === 'noJulia' ? TEXT.noJulia : state.error === 'notInstalled' ? TEXT.notInstalled : TEXT.failed;
		} else {
			return false;
		}
		note.hidden = false;
		return true;
	}

	// Add Your Texts..., or, without a Pollis Cabinet open, the way to open one
	function renderAdd() {
		const add = document.getElementById('addTexts');
		add.textContent = state.workspace ? TEXT.addTexts : TEXT.openCabinet;
		add.title = state.workspace ? TEXT.addTextsHint : TEXT.openCabinetHint;
		add.hidden = false;
	}

	function render() {
		const note = document.getElementById('note');
		const table = document.getElementById('table');
		renderAdd();
		if (!state.texts) {
			showCatalogueNote(note);
			table.hidden = true;
			return;
		}
		fillTypes();
		const shown = shownTexts();
		renderBooks(shown);
		const size = rowsPerPage(rows, shown.length);
		const pages = Math.max(1, Math.ceil(shown.length / size));
		page = Math.min(page, pages - 1);
		const onPage = shown.slice(page * size, (page + 1) * size);
		fillPagers(shown.length, pages);
		const body = document.getElementById('rows');
		body.textContent = '';
		for (const item of onPage) {
			body.appendChild(row(item));
		}
		for (const item of onPage) {
			if (!item.downloading) {
				const show = choiceSwitch(item.key, on => vscode.postMessage({ command: 'switch', id: item.id, on }));
				show(item.on);
			}
		}
		for (const heading of document.querySelectorAll('th.sortable')) {
			setSortArrow(heading, heading.dataset.label, heading.dataset.sort === sortColumn, sortDescending);
		}
		document.getElementById('count').textContent = format(TEXT.count, state.texts.filter(item => item.on).length, state.texts.length);
		if (!showCatalogueNote(note)) {
			note.textContent = shown.length ? '' : TEXT.noMatch;
			note.hidden = !!shown.length;
		}
		table.hidden = !shown.length;
		document.getElementById('onShown').disabled = !shown.some(item => !item.on && !item.downloading);
		document.getElementById('offShown').disabled = !shown.some(item => item.on);
	}

	function showProgress(progress) {
		building = !!progress;
		if (progress) {
			buildError = undefined;
			const stage = TEXT.stages[progress.stage] || '';
			buildStatus.innerHTML = SPINNER + ' ';
			buildStatus.appendChild(document.createTextNode(progress.total ? format(TEXT.progress, stage, progress.done, progress.total) : stage));
		}
		updateBuild();
	}

	function modelLabel(value) {
		const model = state && state.models.find(m => m.value === value);
		return model ? model.label : String(value || '').split('/').pop();
	}

	function updateBuild() {
		const ready = !!state && !!state.model && !!state.texts && state.texts.some(item => item.on && item.downloaded);
		document.getElementById('build').disabled = building || !ready;
		if (building) { return; }
		const status = state && state.status;
		buildStatus.textContent = buildError ? (TEXT.errors[buildError] || TEXT.errors.failed)
			: !ready ? TEXT.buildNeeds
			: status && status.passages ? format(TEXT.built, status.builtAt ? new Date(Number(status.builtAt)).toLocaleString() : '', status.passages.toLocaleString(), status.words, status.embedded.toLocaleString(), modelLabel(status.embedder))
			: '';
		buildStatus.classList.toggle('missing', !!buildError);
	}

	function renderIndex() {
		modelSelect.textContent = '';
		for (const model of state.models) {
			modelSelect.appendChild(new Option(model.size ? model.label + ' (' + model.size + ')' : model.label, model.value));
		}
		modelSelect.value = state.model;
		modelSelect.disabled = !state.models.length;
		wordsSelect.value = String(state.words);
		const status = state.status;
		document.getElementById('noModels').hidden = !!state.models.length;
		document.getElementById('otherModel').hidden = !status || !status.passages || !state.model || status.embedder === state.model;
		const otherWords = document.getElementById('otherWords');
		otherWords.textContent = status && status.passages ? format(TEXT.otherWords, status.words) : '';
		otherWords.hidden = !status || !status.passages || status.words === state.words;
		document.getElementById('stale').hidden = !state.stale;
		showProgress(state.progress);
	}

	for (const heading of document.querySelectorAll('th.sortable')) {
		heading.addEventListener('click', () => {
			sortDescending = heading.dataset.sort === sortColumn ? !sortDescending : false;
			sortColumn = heading.dataset.sort;
			page = 0;
			vscode.setState({ ...(vscode.getState() || {}), sortColumn, sortDescending });
			render();
		});
	}
	for (const filter of [search, types]) {
		filter.addEventListener(filter === search ? 'input' : 'change', () => {
			page = 0;
			if (state) {
				render();
			}
		});
	}
	for (const [id, on] of [['onShown', true], ['offShown', false]]) {
		document.getElementById(id).addEventListener('click', () => state && state.texts && vscode.postMessage({ command: 'switchShown', ids: shownTexts().map(item => item.id), on }));
	}
	document.getElementById('addTexts').addEventListener('click', () => vscode.postMessage({ command: 'add' }));
	modelSelect.addEventListener('change', () => {
		state.model = modelSelect.value;
		vscode.postMessage({ command: 'model', model: modelSelect.value });
		renderIndex();
	});
	wordsSelect.addEventListener('change', () => vscode.postMessage({ command: 'words', words: Number(wordsSelect.value) }));
	document.getElementById('build').addEventListener('click', () => {
		buildError = undefined;
		vscode.postMessage({ command: 'build' });
	});

	window.addEventListener('message', event => {
		const message = event.data;
		if (message.command === 'state') {
			state = message;
			// The switch of each text by its place, as the path of a text of the user's is no id of an element
			(state.texts || []).forEach((item, i) => item.key = 'switch-' + i);
			render();
			renderIndex();
		} else if (message.command === 'covers') {
			covers = message.covers;
			if (state) { render(); }
		} else if (message.command === 'progress') {
			showProgress(message.progress);
		} else if (message.command === 'built') {
			building = false;
			buildError = message.error;
			updateBuild();
		}
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: KNOWLEDGE_BASE_COMMAND_ID,
			title: localize2('knowledgeBase.action', "Knowledge Base"),
			category: Categories.Help,
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): void {
		openKnowledgeBasePage(accessor);
	}
});
