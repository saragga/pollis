/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { raceCancellation, RunOnceScheduler, timeout } from '../../../../base/common/async.js';
import { CancellationTokenSource } from '../../../../base/common/cancellation.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { Event } from '../../../../base/common/event.js';
import { escapeMarkdownSyntaxTokens, MarkdownString } from '../../../../base/common/htmlContent.js';
import { escape, splitLines } from '../../../../base/common/strings.js';
import { isDark } from '../../../../platform/theme/common/theme.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { TokenizationRegistry } from '../../../../editor/common/languages.js';
import { ILanguageService } from '../../../../editor/common/languages/language.js';
import { generateTokensCSSForColorMap } from '../../../../editor/common/languages/supports/tokenization.js';
import { tokenizeToString } from '../../../../editor/common/languages/textToHtmlTokenizer.js';
import { Disposable, DisposableStore, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { basename, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Categories } from '../../../../platform/action/common/actionCommonCategories.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ConfigurationScope, Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { KeyCode, KeyMod } from '../../../../base/common/keyCodes.js';
import { KeybindingWeight } from '../../../../platform/keybinding/common/keybindingsRegistry.js';
import { IFileDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { SyncDescriptor } from '../../../../platform/instantiation/common/descriptors.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { ISecretStorageService } from '../../../../platform/secrets/common/secrets.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { ViewPaneContainer } from '../../../browser/parts/views/viewPaneContainer.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IViewContainersRegistry, IViewsRegistry, ViewContainerLocation, Extensions as ViewExtensions } from '../../../common/views.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IStatusbarEntry, IStatusbarEntryAccessor, IStatusbarService, StatusbarAlignment } from '../../../services/statusbar/browser/statusbar.js';
import { IViewsService } from '../../../services/views/common/viewsService.js';
import { IWebviewService } from '../../webview/browser/webview.js';
import { WebviewViewPane } from '../../webviewView/browser/webviewViewPane.js';
import { IWebviewViewService, WebviewView } from '../../webviewView/browser/webviewViewService.js';
import { createApiKeyWiring, IApiKeyWiring } from '../../model/browser/handlers/model.handler.js';
import { colorizeBracketsJs, composerSendSvg, lineNumbersCss, lineNumbersJs, spinnerCss, spinnerSvg, voiceSpeakerSvg } from '../../model/browser/webviews/webviewScaffold.js';
import { ASK_CHAT_MODEL, ASK_CLOUD_MODELS, ASK_EMBEDDING_MODEL, ASK_PASSAGE_PREFIX, ASK_PASSAGES, ASK_QUERY_PREFIX, MODELS_INSTALLED_COMMAND_ID, ASK_CLOUD_PROVIDERS, ASK_LOCAL_PREFIX, ASK_POLLIS_ANSWERS_IN_CLOUD_COMMAND_ID, ASK_POLLIS_ADD_ATTACHMENT_COMMAND_ID, ASK_POLLIS_ATTACH_COMMAND_ID, ASK_POLLIS_COMMAND_ID, ASK_THIS_COMPUTER, ASK_ATTACHED_CHARACTERS, askCloudModel, AskCloudProvider, AskPollisAttachRequest, IAskPollisAddAttachment, IAskPollisAttached, IAskPollisAttachment, IAskPollisFromPanel, IAskPollisNamedIndex, IAskPollisPanel, IAskPollisPassage, IAskPollisSearchResult, IAskPollisService } from '../common/askPollis.js';
import { endpointModel, endpointModels, MODEL_ENDPOINTS_SETTING, modelEndpoints } from '../common/modelProviders.js';
import { ASK_DEFAULT_STRATEGY, IAskPollisStrategiesService, askPollisStrategy, askStrategyRerank, askStrategyReranks, askStrategySearchRequest } from '../common/askPollisStrategies.js';
import { AskAttachMessage, askAddHtml, askAttachCss, askAttachmentsHtml, askAttachScript, handleAskAttachMessage } from './askPollisAttach.js';
import { askAnswerCss, askAnswerScript, askModelName, askNothingFound, askOpenPassage, askPassageView, askSearchedNames, askSearchesDuckDB, askSearchesJulia, askSearchesNothing, askSearchWithin, askWordsOnlyNote, askMenuCss, askMenuScript, ASK_CHEVRON } from './askPollisWebview.js';
import { formatBytes, IDatasetSummary, summarizeCsv } from './collaboration/collaborationDatasets.js';
import { isDuckDbFile, MAX_DATASET_BYTES, MAX_IMAGE_BYTES } from './collaboration/collaborationProtocol.js';
import { COMPARE_MODELS_ADD_COMMAND_ID, ICompareModelsAdd } from './compareModelsPage.js';
import { composerVoiceCss, composerVoiceHtml, composerVoiceScript, getVoiceLanguage, getVoiceWriteIn, setVoiceLanguage, setVoiceWriteIn } from './composerVoice.js';
import { IInstalledModel } from './modelsInstalledPage.js';
import { isChatModel } from './localModelKinds.js';
import { duckdbFunctionName, IDuckDBFunctionKind } from '../../databases/common/duckdbHelp.js';
import './media/pollisAiStatus.css';

// Help > Ask Pollis: a question in your own words, answered from Pollis' own documents and Julia's, in the Ask
// Pollis pane of the secondary side bar, beside Databases, Julia and Views. The question is searched in PollisDocuments
// (IAskPollisService.search), with the one before it in the conversation, so that a follow-up finds what it follows;
// the model of the status bar (pollis.ask.answerWith) then writes the answer from the passages found, as it
// comes, a number in brackets after each statement: a chat model of Set Active Models on this computer
// (pollis.ask.chatModel), or a cloud model of Anthropic, Google or OpenAI with the user's own key, kept in Secret
// Storage, which the key indicator below the question sets. A cloud model is sent the question, the conversation so far,
// the passages and what the + attaches to a question, never another file. The + attaches an image, which only a cloud
// model is sent, a text file, a dataset (its size and first rows) or a DuckDB database (its tables and their columns),
// as the + of the Collaboration chat shares them (composerAdd.ts). Under the answer, Sources lists the passages cited, or all of them when none is, each with
// Open, which opens the PDF at its page, the panel's wiki at its heading, or the Julia Manual at its section
// (askPollisWebview.ts). The conversation is kept until Pollis closes; New Chat, in the pane's title, starts it again.
// Active AI Models is shown at the right of the status bar, with the models in the hover and a cloud while a cloud model answers;
// a click opens Set Active Models (modelsInstalledPage.ts), where they are set. With a reranker set, three times the
// passages are searched for and it keeps the best (pollis.ask.reranker).
// A question asked in a panel, in the pill at the right of its title (webviewScaffold.ts), is answered in the pane,
// beside the panel: its wikis and the vignettes of its packages give most of the passages, and the model is told the
// panel; the questions after it keep the panel until Ask Without It or New Chat. The question is searched as typed.

type AskPollisMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'ask'; readonly question: string; readonly searchIn: readonly string[]; readonly attachments?: readonly IAskPollisAttachment[] }
	| AskAttachMessage
	| { readonly command: 'stop' }
	| { readonly command: 'open'; readonly turn: number; readonly passage: number }
	| { readonly command: 'setApiKey' }
	| { readonly command: 'clearApiKey' }
	| { readonly command: 'addToTestSet'; readonly turn: number }
	| { readonly command: 'voiceLanguage'; readonly value: string }
	| { readonly command: 'voiceWriteIn'; readonly value: string }
	| { readonly command: 'leavePanel' }
	| { readonly command: 'strategy'; readonly value: string }
	| { readonly command: 'colorize'; readonly language: string; readonly code: string };

/** A question of the conversation, the passages found for it and its answer so far. */
interface IAskedTurn {
	readonly question: string;
	readonly attachments: readonly IAskPollisAttachment[];
	readonly passages: readonly IAskPollisPassage[];
	answer: string;
}

/** What choosing a file to attach and reading it use. */
interface IAttachServices {
	readonly askPollisService: IAskPollisService;
	readonly fileDialogService: IFileDialogService;
	readonly fileService: IFileService;
	readonly pathService: IPathService;
	readonly workspaceContextService: IWorkspaceContextService;
}

/** The first rows of a dataset that an attachment gives the model. */
const ATTACHED_ROWS = 20;

/** A text attachment, cut to ASK_ATTACHED_CHARACTERS and the model told so, with a note when it is cut. */
function attachText(kind: IAskPollisAttachment['kind'], name: string, text: string): IAskPollisAttached {
	if (text.length <= ASK_ATTACHED_CHARACTERS) {
		return { attachment: { kind, name, content: text } };
	}
	return {
		attachment: { kind, name, content: `${text.slice(0, ASK_ATTACHED_CHARACTERS)}\n[The rest, ${text.length - ASK_ATTACHED_CHARACTERS} characters, is left out.]` },
		note: localize('askPollis.attachedCut', "Only the first {0} characters of {1} go with the question.", ASK_ATTACHED_CHARACTERS.toLocaleString(), name),
	};
}

/** A dataset as the model is given it: its size, then its header and first rows as CSV. */
function datasetText(summary: IDatasetSummary): string {
	const line = (cells: readonly string[]) => cells.map(cell => /[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell).join(',');
	return [`${summary.rows} rows and ${summary.header.length} columns. The header and the first ${summary.head.length} rows:`, line(summary.header), ...summary.head.map(line)].join('\n');
}

/** A file chosen to attach, from the first folder of the workspace, else the home folder. */
async function pickFileToAttach(accessed: IAttachServices, title: string, filters: { name: string; extensions: string[] }[]): Promise<URI | undefined> {
	const picked = await accessed.fileDialogService.showOpenDialog({
		title,
		defaultUri: accessed.workspaceContextService.getWorkspace().folders[0]?.uri ?? await accessed.pathService.userHome(),
		canSelectFiles: true,
		canSelectMany: false,
		filters,
	});
	return picked?.[0];
}

/** Add > Dataset: a CSV file, given as its size and first rows. */
async function attachDataset(accessed: IAttachServices): Promise<IAskPollisAttached> {
	const resource = await pickFileToAttach(accessed, localize('askPollis.attachDatasetTitle', "Attach a Dataset"), [{ name: localize('askPollis.csvFiles', "CSV Files"), extensions: ['csv'] }]);
	if (!resource) {
		return {};
	}
	const name = basename(resource);
	const stat = await accessed.fileService.stat(resource);
	if (stat.size > MAX_DATASET_BYTES) {
		return { note: localize('askPollis.datasetTooLarge', "{0} is too large to attach ({1}; the limit is {2} MB).", name, formatBytes(stat.size), MAX_DATASET_BYTES / 1024 / 1024) };
	}
	let summary: IDatasetSummary | undefined;
	try {
		summary = summarizeCsv(new TextDecoder('utf-8', { fatal: true }).decode((await accessed.fileService.readFile(resource)).value.buffer), ATTACHED_ROWS);
	} catch {
		summary = undefined;
	}
	return summary ? attachText('dataset', name, datasetText(summary)) : { note: localize('askPollis.notADataset', "{0} is not a CSV file in UTF-8 text, so it was not attached.", name) };
}

/** Add > Database: a DuckDB database, given as its tables and views with their columns. */
async function attachDatabase(accessed: IAttachServices): Promise<IAskPollisAttached> {
	const resource = await pickFileToAttach(accessed, localize('askPollis.attachDatabaseTitle', "Attach a Database"), [{ name: localize('askPollis.duckDbFiles', "DuckDB Databases"), extensions: ['duckdb', 'db'] }]);
	if (!resource) {
		return {};
	}
	const name = basename(resource);
	const start = await accessed.fileService.readFile(resource, { length: 16 });
	if (!isDuckDbFile(start.value.buffer)) {
		return { note: localize('askPollis.notADatabase', "{0} is not a DuckDB database, so it was not attached.", name) };
	}
	try {
		const tables = await accessed.askPollisService.describeDatabase(resource.fsPath);
		return attachText('database', name, tables || 'No tables.');
	} catch (error) {
		return { note: localize('askPollis.databaseUnreadable', "Could not read the tables of {0}: {1}", name, error instanceof Error ? error.message : String(error)) };
	}
}

// The + of the pane and of the panels
CommandsRegistry.registerCommand(ASK_POLLIS_ATTACH_COMMAND_ID, async (accessor: ServicesAccessor, request: AskPollisAttachRequest): Promise<IAskPollisAttached> => {
	if (request.kind === 'file') {
		return attachText('file', request.name, request.content);
	}
	const accessed: IAttachServices = {
		askPollisService: accessor.get(IAskPollisService),
		fileDialogService: accessor.get(IFileDialogService),
		fileService: accessor.get(IFileService),
		pathService: accessor.get(IPathService),
		workspaceContextService: accessor.get(IWorkspaceContextService),
	};
	try {
		return await (request.kind === 'dataset' ? attachDataset(accessed) : attachDatabase(accessed));
	} catch (error) {
		return { note: String(error) };
	}
});

// Whether images can be attached: only a cloud model is sent them
CommandsRegistry.registerCommand(ASK_POLLIS_ANSWERS_IN_CLOUD_COMMAND_ID, (accessor: ServicesAccessor): boolean => !!askCloudModel(accessor.get(IConfigurationService).getValue<string>('pollis.ask.answerWith')));

// The text, the table or the picture of an area of a PDF, from Send to Ask Pollis of the PDF Viewer
CommandsRegistry.registerCommand(ASK_POLLIS_ADD_ATTACHMENT_COMMAND_ID, async (accessor: ServicesAccessor, request: IAskPollisAddAttachment): Promise<void> => {
	const viewsService = accessor.get(IViewsService);
	let attached: IAskPollisAttached;
	if (request.kind === 'image') {
		// The bytes of a data URL: three for every four characters of its Base64
		const bytes = Math.floor((request.content.length - request.content.indexOf(',') - 1) * 3 / 4);
		attached = bytes > MAX_IMAGE_BYTES
			? { note: localize('askPollis.areaImageTooLarge', "The picture of the area is too large to attach (the limit is {0} MB): select a smaller area.", MAX_IMAGE_BYTES / 1024 / 1024) }
			: { attachment: { kind: 'image', name: request.name, content: request.content } };
	} else {
		attached = attachText('file', request.name, request.content);
	}
	if (attachInView) {
		attachInView(attached);
	} else {
		pendingAttachments.push(attached);
	}
	await viewsService.openView(ASK_POLLIS_VIEW_ID, true);
});

const ASK_POLLIS_VIEW_CONTAINER_ID = 'workbench.view.pollis.ask';
const ASK_POLLIS_VIEW_ID = 'pollis.askPollis.view';
const ASK_POLLIS_NEW_CHAT_COMMAND_ID = 'pollis.askPollis.newChat';

/** The conversation of the pane once it is shown: asks it a question of a panel, or starts it again. */
let askInView: ((asked: IAskPollisFromPanel) => void) | undefined;
let newChatInView: (() => void) | undefined;
// Help > Ask Pollis with the pane already open: the question box is focused and flashes, so that something answers
let focusInView: (() => void) | undefined;
/** A question of a panel asked before the pane was shown, which it asks when it is. */
let pendingAsk: IAskPollisFromPanel | undefined;
/** Puts an attachment in the question of the pane, once it is shown; those given before wait in `pendingAttachments`. */
let attachInView: ((attached: IAskPollisAttached) => void) | undefined;
const pendingAttachments: IAskPollisAttached[] = [];

/** How far the Julia extension has come with the documents and their index (pollisDocuments.ts). */
interface IIndexProgress {
	readonly stage: 'compiling' | 'installing' | 'reading' | 'embedding';
	readonly done: number;
	readonly total: number;
}

/** What a question waiting for the first index shows beside the spinner: the stage and how far it has come. */
function indexingText(progress: IIndexProgress): string {
	const percent = progress.total ? Math.min(100, Math.round(100 * progress.done / progress.total)) : 0;
	switch (progress.stage) {
		case 'compiling':
			return localize('askPollis.compiling', "Compiling the documents: {0}%. The question is answered when they are indexed.", percent);
		case 'installing':
			return localize('askPollis.installingDuckDB', "Installing DuckDB, which the index of the documents needs. The question is answered when they are indexed.");
		case 'reading':
			return localize('askPollis.indexing', "Indexing the documents: {0}%. The question is answered when they are indexed.", percent);
		case 'embedding':
			return localize('askPollis.embedding', "Embedding the passages: {0}%. The question is answered when they are indexed.", percent);
	}
}

/** A model the answers can be written by, as the model's menu lists it. */
interface IAskModelChoice {
	readonly value: string;
	readonly label: string;
	readonly detail: string;
}

/**
 * The model the answers are written by, its name and provider (a cloud provider or an endpoint's name, none for a
 * model of this computer), whether it is a model of an endpoint, and the models of the menu that chooses it.
 */
interface IAskModels {
	readonly chosen: string;
	readonly model: string;
	readonly provider: string | undefined;
	readonly endpoint: boolean;
	readonly local: readonly IAskModelChoice[];
	readonly cloud: readonly IAskModelChoice[];
	/** The models of the OpenAI-compatible endpoints of Configure Model Providers. */
	readonly endpoints: readonly IAskModelChoice[];
}

/**
 * The answering models of Set Active Models: the chat models on this computer, the one of pollis.ask.chatModel too when it is
 * not on this computer yet, and the cloud models; looked up each time, so that a model downloaded since is listed.
 */
export async function askModels(commandService: ICommandService, configurationService: IConfigurationService): Promise<IAskModels> {
	const setting = configurationService.getValue<string>('pollis.ask.chatModel')?.trim() || ASK_CHAT_MODEL;
	const chat = (await commandService.executeCommand<IInstalledModel[]>('language-julia.pollisInstalledModels').catch(() => undefined) ?? []).filter(isChatModel);
	const current = chat.find(model => askModelName(model.file) === askModelName(setting));
	// A specialist model (medicine, finance, law, translation, SQL, OCR) is not offered to answer, unless it was set to before
	const installed = chat.filter(model => !model.domain || model === current);
	const answerWith = configurationService.getValue<string>('pollis.ask.answerWith');
	const cloud = askCloudModel(answerWith);
	const endpoints = modelEndpoints(configurationService);
	const endpoint = endpointModel(answerWith, endpoints);
	return {
		chosen: endpoint?.value ?? cloud?.id ?? ASK_LOCAL_PREFIX + (current?.file ?? setting),
		model: endpoint?.model ?? cloud?.label ?? current?.name ?? askModelName(setting),
		provider: endpoint?.endpoint.name ?? (cloud ? ASK_CLOUD_PROVIDERS[cloud.provider].label : undefined),
		endpoint: !!endpoint,
		local: [
			...(current ? [] : [{ value: ASK_LOCAL_PREFIX + setting, label: askModelName(setting), detail: localize('askPollis.downloadedFirst', "downloaded when first asked") }]),
			...installed.map(model => ({ value: ASK_LOCAL_PREFIX + model.file, label: model.name, detail: model.sizeLabel ?? '' })),
		],
		cloud: ASK_CLOUD_MODELS.map(model => ({ value: model.id, label: model.label, detail: ASK_CLOUD_PROVIDERS[model.provider].label })),
		endpoints: endpointModels(endpoints).map(model => ({ value: model.value, label: model.model, detail: model.endpoint.name })),
	};
}

/** Chooses the model of a menu's value: a model of this computer is kept as its file in pollis.ask.chatModel, unless it is the one there already. */
export async function chooseAskModel(configurationService: IConfigurationService, value: string): Promise<void> {
	if (value.startsWith(ASK_LOCAL_PREFIX)) {
		const file = value.slice(ASK_LOCAL_PREFIX.length);
		const setting = configurationService.getValue<string>('pollis.ask.chatModel')?.trim() || ASK_CHAT_MODEL;
		if (askModelName(file) !== askModelName(setting)) {
			await configurationService.updateValue('pollis.ask.chatModel', file, ConfigurationTarget.USER);
		}
		await configurationService.updateValue('pollis.ask.answerWith', undefined, ConfigurationTarget.USER);
	} else {
		await configurationService.updateValue('pollis.ask.answerWith', value, ConfigurationTarget.USER);
	}
}

/** Whether a configuration change changes the model the answers are written by. */
function affectsAskModel(e: { affectsConfiguration(section: string): boolean }): boolean {
	return e.affectsConfiguration('pollis.ask.chatModel') || e.affectsConfiguration('pollis.ask.answerWith') || e.affectsConfiguration(MODEL_ENDPOINTS_SETTING);
}

/** The conversation of the Ask Pollis pane, which it is given when it is first shown. */
class AskPollisView extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.askPollisView';

	private readonly conversation = this._register(new MutableDisposable<DisposableStore>());

	constructor(
		@IWebviewViewService webviewViewService: IWebviewViewService,
		@IAskPollisService private readonly askPollisService: IAskPollisService,
		@ICommandService private readonly commandService: ICommandService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ISecretStorageService private readonly secretStorageService: ISecretStorageService,
		@IQuickInputService private readonly quickInputService: IQuickInputService,
		@IWebviewService private readonly webviewService: IWebviewService,
		@IStorageService private readonly storageService: IStorageService,
		@IAskPollisStrategiesService private readonly strategiesService: IAskPollisStrategiesService,
		@ILanguageService private readonly languageService: ILanguageService,
		@IThemeService private readonly themeService: IThemeService,
	) {
		super();
		this._register(webviewViewService.register(ASK_POLLIS_VIEW_ID, {
			resolve: async webviewView => this.resolve(webviewView),
		}));
	}

	private resolve(webviewView: WebviewView): void {
		const { askPollisService, commandService, configurationService, storageService } = this;
		const webview = webviewView.webview;
		webview.options = { ...webview.options, retainContextWhenHidden: true };
		webview.contentOptions = { allowScripts: true, localResourceRoots: [] };
		webview.setHtml(pageHtml(getVoiceLanguage(storageService), getVoiceWriteIn(storageService)));

		const disposables = this.conversation.value = new DisposableStore();
		const post = (message: object) => webview.postMessage(message);
		// The code of the answers coloured as the editor colours it, in the theme's colours, as the Example Code of the panels
		const colorize = async (language: string, code: string) => {
			if (!this.languageService.isRegisteredLanguageId(language)) {
				return;
			}
			const html = await colorizeWithPrompts(this.languageService, code, language);
			const colorMap = TokenizationRegistry.getColorMap();
			post({ command: 'colorized', language, code, html, css: colorMap ? generateTokensCSSForColorMap(colorMap) : '' });
		};
		disposables.add(this.themeService.onDidColorThemeChange(() => post({ command: 'recolor' })));
		// The key indicator below the question, of the chosen cloud model's provider
		const keys: { [provider in AskCloudProvider]: IApiKeyWiring } = {
			anthropic: createApiKeyWiring(webview, { label: ASK_CLOUD_PROVIDERS.anthropic.label, fields: [{ secretKey: ASK_CLOUD_PROVIDERS.anthropic.secretKey, envVar: ASK_CLOUD_PROVIDERS.anthropic.envVar, prompt: localize('askPollis.anthropicKey', "Anthropic API key") }] }, this.secretStorageService, this.quickInputService, this.webviewService),
			google: createApiKeyWiring(webview, { label: ASK_CLOUD_PROVIDERS.google.label, fields: [{ secretKey: ASK_CLOUD_PROVIDERS.google.secretKey, envVar: ASK_CLOUD_PROVIDERS.google.envVar, prompt: localize('askPollis.googleKey', "Google API key") }] }, this.secretStorageService, this.quickInputService, this.webviewService),
			openai: createApiKeyWiring(webview, { label: ASK_CLOUD_PROVIDERS.openai.label, fields: [{ secretKey: ASK_CLOUD_PROVIDERS.openai.secretKey, envVar: ASK_CLOUD_PROVIDERS.openai.envVar, prompt: localize('askPollis.openaiKey', "OpenAI API key") }] }, this.secretStorageService, this.quickInputService, this.webviewService),
		};
		// Strategy under the question: the answering strategies, Pollis' own and the user's, and the one of the setting
		const strategiesService = this.strategiesService;
		const postStrategy = () => post({
			command: 'strategies',
			strategies: strategiesService.getStrategies().map(strategy => ({ value: strategy.id, label: strategy.label, title: strategy.description })),
			chosen: askPollisStrategy(configurationService.getValue<string>('pollis.ask.strategy'), strategiesService.getStrategies()).id,
		});
		disposables.add(strategiesService.onDidChange(() => postStrategy()));
		const postModel = () => {
			const cloud = askCloudModel(configurationService.getValue<string>('pollis.ask.answerWith'));
			post({ command: 'model', provider: cloud && ASK_CLOUD_PROVIDERS[cloud.provider].label });
			if (cloud) {
				keys[cloud.provider].postStatus();
			}
		};

		let turns: IAskedTurn[] = [];
		// The collections of PollisDocuments, and the indexes of the Knowledge Base and of the collections of
		// Retrieval-Augmented Generation, which Search In lists after them
		let collections: readonly string[] = [];
		let indexes: readonly IAskPollisNamedIndex[] = [];
		const searchable = () => [...collections, ...indexes.map(index => index.name).filter(name => !collections.includes(name))];
		let answering: CancellationTokenSource | undefined;
		// A new conversation drops what the questions of the one before still send
		let conversation = 0;
		// The panel the questions are asked in, and one asked before the pane was ready
		let panel: IAskPollisPanel | undefined;
		let ready = false;
		let waiting: IAskPollisFromPanel | undefined;
		const askFrom = (asked: IAskPollisFromPanel) => {
			panel = asked.panel;
			if (ready) {
				post({ command: 'askFrom', question: asked.question, panel: asked.panel.title, attachments: asked.attachments });
			} else {
				waiting = asked;
			}
		};
		const newChat = () => {
			answering?.dispose(true);
			answering = undefined;
			conversation++;
			turns = [];
			panel = undefined;
			post({ command: 'newChat' });
		};
		askInView = askFrom;
		attachInView = attached => {
			if (ready) {
				post({ command: 'attached', attachment: attached.attachment, note: attached.note });
			} else {
				pendingAttachments.push(attached);
			}
		};
		newChatInView = newChat;
		focusInView = () => {
			if (ready) {
				post({ command: 'focus' });
			}
		};
		if (pendingAsk) {
			askFrom(pendingAsk);
			pendingAsk = undefined;
		}

		const ask = async (question: string, searchIn: readonly string[], attachments: readonly IAskPollisAttachment[]) => {
			answering?.dispose(true);
			const source = answering = new CancellationTokenSource();
			const asked = conversation;
			const index = turns.length;
			const before = turns.filter(turn => turn.answer);
			const previous = turns.at(-1)?.question;
			const askedIn = panel;
			post({ command: 'searching', turn: index, question, attachments: attachments.map(attachment => ({ kind: attachment.kind, name: attachment.name, image: attachment.kind === 'image' ? attachment.content : undefined })) });
			// None: nothing is searched, and the model answers from what it knows
			const unaided = askSearchesNothing(searchIn);
			// Beside the search, the name looked up in the Julia REPL and among DuckDB's functions: their own documentation of it
			// is the answer, both when both have it, and whatever the search has come to stops; with none, the search goes on
			let looked = false;
			const current = () => asked === conversation && !looked;
			const duckdbName = !attachments.length && askSearchesDuckDB(searchIn) ? duckdbFunctionName(question) : undefined;
			if (!attachments.length && (askSearchesJulia(searchIn) || duckdbName)) {
				Promise.all([
					askSearchesJulia(searchIn) ? commandService.executeCommand<string | undefined>('language-julia.pollisDocOfName', question).catch(() => undefined) : undefined,
					duckdbName ? askPollisService.duckdbFunction(duckdbName).catch(() => []) : [],
				]).then(([julia, duckdb]) => {
					if ((!julia && !duckdb.length) || asked !== conversation || answering !== source || source.token.isCancellationRequested) {
						return;
					}
					looked = true;
					answering = undefined;
					source.dispose(true);
					const ofDuckDB = duckdb.length ? duckdbHelpMarkdown(duckdb) : undefined;
					// The signatures of Julia's help are the code that starts each of its docstrings
					const ofJulia = julia?.replace(/(^|\n---\n\n)```julia\n/g, '$1```signature\n');
					// Both: each under its title, which a rule above and below it centre (askPollisWebview.ts, markdown)
					const doc = ofJulia && ofDuckDB ? `---\n\n**Julia**\n\n---\n\n${ofJulia}\n\n---\n\n**DuckDB**\n\n---\n\n${ofDuckDB}` : ofJulia || ofDuckDB!;
					const note = julia && ofDuckDB ? localize('askPollis.fromReplAndDuckDB', "From Julia's own documentation, in the REPL, and from DuckDB's.")
						: julia ? localize('askPollis.fromRepl', "From Julia's own documentation, in the REPL.")
							: localize('askPollis.fromDuckDB', "From DuckDB's own documentation.");
					turns[index] = { question, attachments, passages: [], answer: doc };
					// Where the answer comes from, at once below the question
					post({ command: 'found', turn: index, searched: [], collections: searchable(), note, passages: [], first: true });
					post({ command: 'text', turn: index, text: doc });
					post({ command: 'done', turn: index });
				});
			}
			const searched = previous ? `${previous}\n${question}` : question;
			// The answering strategy takes its steps: the search, the reranking and how the model is asked
			await strategiesService.loaded;
			const strategy = askPollisStrategy(configurationService.getValue<string>('pollis.ask.strategy'), strategiesService.getStrategies());
			const reranker = unaided ? '' : configurationService.getValue<string>('pollis.ask.reranker')?.trim();
			const kept = configurationService.getValue<number>('pollis.ask.passages') || ASK_PASSAGES;
			// The indexes built since the last question are listed and can be searched
			if (!unaided) {
				indexes = await askPollisService.collectionIndexes().catch(() => indexes);
			}
			const within = askSearchWithin(searchIn, collections, indexes);
			// Only one collection of Retrieval-Augmented Generation searched: the model is told it answers from that collection
			const answeredFrom = within.collections?.length === 0 && within.collectionIndexes.length === 1 ? within.collectionIndexes[0].name : undefined;
			const search = async (): Promise<IAskPollisSearchResult> => unaided ? { passages: [], searched: [], collections } : askPollisService.search(askStrategySearchRequest(strategy, {
				question: searched,
				...within,
				panel: askedIn,
			}, kept, reranker));
			let result = await search();
			// Before the first index, the question waits for it, with how far it has come, while the Julia extension makes it;
			// and asked in a panel the index does not have yet, until the index being made is published, before its embeddings
			while ((result.wordsOnly === 'notIndexed' || result.panelMissing) && current() && !source.token.isCancellationRequested) {
				const progress = await commandService.executeCommand<IIndexProgress>('language-julia.pollisAskIndexProgress').catch(() => undefined);
				if (!progress || !current() || (result.wordsOnly !== 'notIndexed' && progress.stage === 'embedding')) {
					break;
				}
				post({ command: 'indexing', turn: index, text: indexingText(progress) });
				await raceCancellation(timeout(1000), source.token);
				if (current() && !source.token.isCancellationRequested) {
					result = await search();
				}
			}
			if (!current()) {
				return;
			}
			if (source.token.isCancellationRequested && (result.wordsOnly === 'notIndexed' || result.panelMissing)) {
				turns.push({ question, attachments, passages: [], answer: '' });
				post({ command: 'done', turn: index, stopped: true });
				return;
			}
			// The reranker keeps the best of what was found; if it does not answer, the search's own order stands, and the note says so
			let rerankNote: string | undefined;
			if (askStrategyReranks(strategy, reranker) && result.passages.length) {
				const reranked = await askStrategyRerank(strategy, askPollisService, reranker, searched, askedIn, result, kept);
				if (!current()) {
					return;
				}
				rerankNote = reranked.failed === undefined ? undefined : localize('askPollis.rerankFailed', "The reranker did not answer, so the passages are in the order of the search. {0}", reranked.failed);
				result = reranked.result;
			}
			collections = result.collections;
			const turn: IAskedTurn = { question, attachments, passages: result.passages, answer: '' };
			turns.push(turn);
			post({
				command: 'found',
				turn: index,
				searched: askSearchedNames(searchIn, result.searched),
				collections: searchable(),
				note: unaided ? localize('askPollis.unaided', "Answered without the documents: nothing was searched.") : rerankNote ?? askWordsOnlyNote(result),
				passages: result.passages.map(askPassageView),
			});
			if (!result.passages.length && !unaided) {
				post({ command: 'done', turn: index, error: askNothingFound(result) });
				return;
			}
			if (source.token.isCancellationRequested) {
				post({ command: 'done', turn: index, stopped: true });
				return;
			}
			const answerWith = configurationService.getValue<string>('pollis.ask.answerWith');
			const cloud = askCloudModel(answerWith);
			const endpoint = endpointModel(answerWith, modelEndpoints(configurationService));
			// A cloud model, a model of an endpoint, or a model of this computer whose server is ready, is asked; otherwise it is started, and downloaded first when its file is not here
			const chatModel = configurationService.getValue<string>('pollis.ask.chatModel')?.trim() || ASK_CHAT_MODEL;
			const server = cloud || endpoint ? undefined : await commandService.executeCommand<{ readonly state: string; readonly onComputer: boolean }>('language-julia.pollisLlamaServerState', { model: chatModel }).catch(() => undefined);
			if (!current()) {
				return;
			}
			const phase = cloud || endpoint || server?.state === 'ready' ? 'asking' : server?.onComputer === false ? 'downloading' : 'starting';
			post({ command: 'starting', turn: index, model: endpoint?.model ?? cloud?.label ?? askModelName(chatModel), phase });
			const answer = await askPollisService.answer(before, question, result.passages, text => {
				if (current()) {
					turn.answer = text;
					post({ command: 'text', turn: index, text });
				}
			}, source.token, undefined, attachments, answeredFrom);
			if (!current()) {
				return;
			}
			const stopped = source.token.isCancellationRequested;
			post({
				command: 'done',
				turn: index,
				stopped,
				error: answer.noKey ? localize('askPollis.noKey', "No key for {0}: set the key with the key indicator below the question.", answer.noKey.label)
					: answer.refused ? localize('askPollis.refused', "{0} declined to answer the question.", answer.model)
						: answer.error === undefined && (turn.answer || stopped) ? undefined : localize('askPollis.notAnswered', "{0} did not answer. {1}", answer.model, answer.error ?? ''),
			});
			if (answering === source) {
				answering = undefined;
			}
			source.dispose();
		};

		const open = (message: { readonly turn: number; readonly passage: number }) => {
			const passage = turns[message.turn]?.passages[message.passage];
			if (passage) {
				askOpenPassage(commandService, passage);
			}
		};

		disposables.add(webviewView.onDispose(() => {
			askInView = undefined;
			attachInView = undefined;
			newChatInView = undefined;
			focusInView = undefined;
			answering?.dispose(true);
			this.conversation.clear();
		}));
		disposables.add(configurationService.onDidChangeConfiguration(e => {
			if (affectsAskModel(e)) {
				postModel();
			}
			if (e.affectsConfiguration('pollis.ask.strategy')) {
				postStrategy();
			}
		}));
		disposables.add(webview.onMessage((e: { message: AskPollisMessage }) => {
			const message = e.message;
			if (message.command === 'ready') {
				ready = true;
				if (waiting) {
					askFrom(waiting);
					waiting = undefined;
				}
				for (const attached of pendingAttachments.splice(0)) {
					post({ command: 'attached', attachment: attached.attachment, note: attached.note });
				}
				postModel();
				postStrategy();
				// Search In lists the sources before the first question too
				Promise.all([askPollisService.collections(), askPollisService.collectionIndexes()]).then(([names, built]) => {
					collections = names;
					indexes = built;
					post({ command: 'collections', collections: searchable() });
				}, () => undefined);
			} else if (message.command === 'ask' && message.question.trim()) {
				ask(message.question.trim(), message.searchIn, message.attachments ?? []);
			} else if (message.command === 'attachFile' || message.command === 'pickDataset' || message.command === 'pickDatabase' || message.command === 'openPdf') {
				handleAskAttachMessage(message, webview, commandService);
			} else if (message.command === 'stop') {
				answering?.cancel();
			} else if (message.command === 'leavePanel') {
				panel = undefined;
			} else if (message.command === 'strategy') {
				configurationService.updateValue('pollis.ask.strategy', askPollisStrategy(message.value, strategiesService.getStrategies()).id, ConfigurationTarget.USER);
			} else if (message.command === 'open') {
				open(message);
			} else if (message.command === 'colorize') {
				colorize(message.language, message.code);
			} else if (message.command === 'addToTestSet') {
				const turn = turns[message.turn];
				if (turn?.answer) {
					commandService.executeCommand(COMPARE_MODELS_ADD_COMMAND_ID, { question: turn.question, answer: turn.answer, passages: turn.passages } satisfies ICompareModelsAdd);
				}
			} else if (message.command === 'voiceLanguage') {
				setVoiceLanguage(storageService, message.value);
			} else if (message.command === 'voiceWriteIn') {
				setVoiceWriteIn(storageService, message.value);
			} else if (message.command === 'setApiKey' || message.command === 'clearApiKey') {
				const cloud = askCloudModel(configurationService.getValue<string>('pollis.ask.answerWith'));
				if (cloud) {
					const key = keys[cloud.provider];
					if (message.command === 'setApiKey') {
						key.handleSet();
					} else {
						key.handleClear();
					}
				}
			}
		}));
	}
}

/**
 * The help of a DuckDB function as an answer of Ask Pollis, in Markdown: for each of its kinds, its forms, the function
 * it is another name of, its description and its examples, as help?> in duckdb> shows them.
 */
function duckdbHelpMarkdown(kinds: readonly IDuckDBFunctionKind[]): string {
	const kindNames: Record<string, string> = {
		scalar: localize('askPollis.duckdbScalar', "Scalar function"),
		aggregate: localize('askPollis.duckdbAggregate', "Aggregate function"),
		table: localize('askPollis.duckdbTable', "Table function"),
		macro: localize('askPollis.duckdbMacro', "Macro"),
		table_macro: localize('askPollis.duckdbTableMacro', "Table macro"),
		pragma: localize('askPollis.duckdbPragma', "Pragma"),
	};
	const code = (lines: readonly string[], language = 'sql') => ['```' + language, ...lines, '```'].join('\n');
	return kinds.map(kind => [
		`**${kindNames[kind.type] ?? kind.type}**`,
		code(kind.forms, 'signature'),
		...(kind.more ? [localize('askPollis.duckdbMoreForms', "And {0} more forms.", kind.more)] : []),
		...(kind.alias ? [localize('askPollis.duckdbAlias', "An alias of {0}.", `\`${kind.alias}\``)] : []),
		...kind.descriptions,
		...(kind.examples.length ? [`**${kind.examples.length === 1 ? localize('askPollis.duckdbExample', "Example") : localize('askPollis.duckdbExamples', "Examples")}**`, code(kind.examples)] : []),
	].join('\n\n')).join('\n\n');
}

/** The command of the Julia extension that answers the models on this computer. */
const INSTALLED_MODELS_COMMAND = 'language-julia.pollisInstalledModels';

/**
 * Active AI Models at the right of the status bar: three slim bars, answering at the top, reranking in the middle and
 * embedding at the bottom, each filled when that model is ready and outlined when it is not; the models of Pollis AI+
 * in the hover, a cloud while one answers, a click opens Set Active Models.
 */
class AskPollisModelStatus extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.askPollisModelStatus';

	private readonly entry = this._register(new MutableDisposable<IStatusbarEntryAccessor>());
	/** A model downloaded or removed is seen a little after its files have settled. */
	private readonly modelsChanged = this._register(new RunOnceScheduler(() => this.update(), 2000));

	constructor(
		@IStatusbarService private readonly statusbarService: IStatusbarService,
		@ICommandService private readonly commandService: ICommandService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IThemeService private readonly themeService: IThemeService,
		@IFileService private readonly fileService: IFileService,
		@IPathService private readonly pathService: IPathService,
	) {
		super();
		this.update();
		// The Julia extension answers which models are on this computer once it has started, after the status bar is drawn
		if (!CommandsRegistry.getCommand(INSTALLED_MODELS_COMMAND)) {
			this._register(Event.once(Event.filter(CommandsRegistry.onDidRegisterCommand, id => id === INSTALLED_MODELS_COMMAND))(() => this.update()));
		}
		this._register(configurationService.onDidChangeConfiguration(e => {
			if (affectsAskModel(e) || e.affectsConfiguration('pollis.ask.embeddingModel') || e.affectsConfiguration('pollis.ask.reranker')) {
				this.update();
			}
		}));
		// The yellow of the models' names is that of the theme's kind
		this._register(themeService.onDidColorThemeChange(() => this.update()));
		this.watchModels();
	}

	/** Watches ~/.pollis/models, where the models of Pollis are downloaded, to count a model as soon as it is there. */
	private async watchModels(): Promise<void> {
		const models = joinPath(await this.pathService.userHome(), '.pollis', 'models');
		if (this._store.isDisposed) {
			return;
		}
		// Recursive, as the models lie in owner/repository folders: a correlated watcher cannot be recursive
		this._register(this.fileService.watch(models, { recursive: true, excludes: [] }));
		this._register(this.fileService.onDidFilesChange(e => {
			if (e.affects(models)) {
				this.modelsChanged.schedule();
			}
		}));
	}

	private async update(): Promise<void> {
		const models = await askModels(this.commandService, this.configurationService);
		const installed = await this.commandService.executeCommand<IInstalledModel[]>(INSTALLED_MODELS_COMMAND).catch(() => undefined) ?? [];
		// A model is ready when its file is on this computer, as the settings name it
		const downloaded = (model: string, kinds: readonly (IInstalledModel['kind'])[]) => installed.some(file => kinds.includes(file.kind) && askModelName(file.file) === askModelName(model));
		const embeddingSetting = this.configurationService.getValue<string>('pollis.ask.embeddingModel')?.trim() || ASK_EMBEDDING_MODEL;
		const embedding = askModelName(embeddingSetting);
		const reranker = this.configurationService.getValue<string>('pollis.ask.reranker')?.trim();
		const answeringReady = !!models.provider || downloaded(this.configurationService.getValue<string>('pollis.ask.chatModel')?.trim() || ASK_CHAT_MODEL, ['chat', undefined]);
		const embeddingReady = downloaded(embeddingSetting, ['embedding']);
		const rerankerReady = !!reranker && downloaded(reranker, ['reranker']);
		// The bars, top to bottom: answering, reranking, embedding (pollisAiStatus.css)
		const bars = [answeringReady, rerankerReady, embeddingReady].map(ready => ready ? '1' : '0').join('');
		// Named in the hover, and in the status bar's menu that hides its entries, by its full name
		const name = localize('askPollis.statusName', "Active Pollis AI+ Models");
		const label = localize('askPollis.statusLabel', "Active AI Models");
		// Each line as said, with the model's name as it is, and as the hover shows it, with the name in the Pollis yellow
		const linesWith = (model: (name: string) => string) => [
			models.provider
				? models.endpoint
					? localize('askPollis.statusAnsweringEndpoint', "Answering: {0} of {1}", model(models.model), escapeMarkdownSyntaxTokens(models.provider))
					: localize('askPollis.statusAnsweringCloud', "Answering: {0} of {1}, with your own key", model(models.model), escapeMarkdownSyntaxTokens(models.provider))
				: answeringReady
					? localize('askPollis.statusAnsweringLocal', "Answering: {0}, local", model(models.model))
					: localize('askPollis.statusAnsweringMissing', "Answering: {0}, not downloaded yet", model(models.model)),
			embeddingReady
				? localize('askPollis.statusEmbedding', "Embedding: {0}", model(embedding))
				: localize('askPollis.statusEmbeddingMissing', "Embedding: {0}, not downloaded yet", model(embedding)),
			!reranker
				? localize('askPollis.statusReranker', "Reranker: {0}", localize('askPollis.statusNoReranker', "None"))
				: rerankerReady
					? localize('askPollis.statusReranker', "Reranker: {0}", model(askModelName(reranker)))
					: localize('askPollis.statusRerankerMissing', "Reranker: {0}, not downloaded yet", model(askModelName(reranker))),
		];
		const lines = linesWith(model => model);
		// The Pollis yellow of the pages, #e8a33d, and #a8650d in a light theme
		const color = isDark(this.themeService.getColorTheme().type) ? '#e8a33d' : '#a8650d';
		const yellow = (model: string) => `<span style="color:${color};">${escapeMarkdownSyntaxTokens(escape(model))}</span>`;
		const tooltip = new MarkdownString(undefined, { supportHtml: true }).appendMarkdown(`**${name}**\n\n`).appendMarkdown(linesWith(yellow).join('  \n')).appendText('\n\n');
		if (models.provider) {
			tooltip.appendText(localize('askPollis.statusCloud', "{0} is sent the question, the conversation so far, the passages found on this computer and what you attach with the +, never other files.", models.provider)).appendText('\n\n');
		}
		tooltip.appendText(localize('askPollis.statusClick', "Click to set them."));
		const properties: IStatusbarEntry = {
			name,
			text: models.provider ? `$(pollis-ai-${bars}) ${label} $(cloud)` : `$(pollis-ai-${bars}) ${label}`,
			ariaLabel: lines.join(', '),
			tooltip,
			command: MODELS_INSTALLED_COMMAND_ID,
		};
		if (this.entry.value) {
			this.entry.value.update(properties);
		} else {
			// Flush right, left of the alerts and the notifications
			this.entry.value = this.statusbarService.addEntry(properties, AskPollisModelStatus.ID, StatusbarAlignment.RIGHT, -1000000);
		}
	}
}


/** The pane: its texts come from here, the answers from the messages of each question. */
/** The prompts of the REPLs set apart in the code of the answers: julia> in Julia code, duckdb> in SQL. */
const REPL_PROMPTS: { readonly [language: string]: { readonly pattern: RegExp; readonly html: string } } = {
	julia: { pattern: /^julia> ?/, html: '<span class="repl-prompt julia">julia&gt;</span>' },
	sql: { pattern: /^(?:duckdb|SQL)> ?/, html: '<span class="repl-prompt duckdb">SQL&gt;</span>' },
};

/**
 * Code coloured as the editor colours it, its REPL prompts, as the REPL shows them, set apart in the REPL's colour:
 * julia> in the green of the Julia REPL, duckdb> in the ochre of Pollis' duckdb> shell. The code is coloured without them,
 * and each line given back its own.
 */
async function colorizeWithPrompts(languageService: ILanguageService, code: string, language: string): Promise<string> {
	const prompt = REPL_PROMPTS[language];
	const lines = splitLines(code);
	const prompts = lines.map(line => prompt?.pattern.exec(line)?.[0] ?? '');
	if (!prompt || prompts.every(p => !p)) {
		return tokenizeToString(languageService, code, language);
	}
	const html = await tokenizeToString(languageService, lines.map((line, i) => line.slice(prompts[i].length)).join('\n'), language);
	const open = '<div class="monaco-tokenized-source">';
	if (!html.startsWith(open) || !html.endsWith('</div>')) {
		return html;
	}
	const htmlLines = html.slice(open.length, -'</div>'.length).split('<br/>');
	if (htmlLines.length !== lines.length) {
		return html;
	}
	return open + htmlLines.map((line, i) => prompts[i] ? `${prompt.html}${prompts[i].endsWith(' ') ? ' ' : ''}${line}` : line).join('<br/>') + '</div>';
}

function pageHtml(language: string, writeIn: string): string {
	const text = {
		intro: localize('askPollis.intro', "Ask in your own words about Pollis, Julia, or the methods behind them: how to fit a model, what a setting does, what NUTS is."),
		introSources: localize('askPollis.introSources', "The answer comes from:"),
		introPollis: localize('askPollis.introPollis', "Pollis: its documents, the panel wikis, the package vignettes, the package APIs and the vignettes of your toolboxes"),
		introJulia: localize('askPollis.introJulia', "Julia: the Manual, and the docstrings of Base and the standard library"),
		introCited: localize('askPollis.introCited', "Each statement ends with the number of the passage it rests on: Open shows that passage in its document."),
		placeholder: localize('askPollis.placeholder', "Ask Pollis"),
		ask: localize('askPollis.ask', "Ask"),
		stop: localize('askPollis.stop', "Stop"),
		setKey: localize('askPollis.setKey', "Set API key"),
		keySaved: localize('askPollis.keySaved', "API key"),
		keySavedTitle: localize('askPollis.keySavedTitle', "{0} API key saved in VS Code Secret Storage", '{0}'),
		setKeyTitle: localize('askPollis.setKeyTitle', "Store your {0} API key securely in VS Code Secret Storage", '{0}'),
		changeKey: localize('askPollis.changeKey', "change"),
		clearKey: localize('askPollis.clearKey', "clear"),
		searchIn: localize('askPollis.searchIn', "Search In"),
		searchInPrefix: localize('askPollis.searchInPrefix', "Search In:"),
		strategy: localize('askPollis.strategy', "Strategy"),
		strategyPrefix: localize('askPollis.strategyPrefix', "Strategy:"),
		searching: localize('askPollis.searching', "Finding the passages..."),
		starting: localize('askPollis.starting', "Starting answering model {0} on this computer...", '{0}'),
		downloading: localize('askPollis.downloading', "Downloading answering model {0}, then starting it on this computer...", '{0}'),
		asking: localize('askPollis.asking', "Asking {0}...", '{0}'),
		searched: localize('askPollis.searched', "Searched: {0}.", '{0}'),
		stopped: localize('askPollis.stopped', "Stopped."),
		addToTestSet: localize('askPollis.addToTestSet', "Add to the Test Set..."),
		readAloud: localize('askPollis.readAloud', "Read Aloud: reads this answer, without the citation numbers and the sources (not available yet)"),
		addToTestSetHint: localize('askPollis.addToTestSetHint', "Adds this question to the test set of Evaluate Answering Models, with this answer as its right answer once you have corrected it, and the passage that answers it"),
		askedIn: localize('askPollis.askedIn', "Asked in {0}: its wikis and the vignettes of its packages are searched first.", '{0}'),
		leavePanel: localize('askPollis.leavePanel', "Ask Without It"),
	};
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline';">
	<style id="mtk-theme"></style>
	<style>
		${composerVoiceCss}
		${lineNumbersCss}
		* { box-sizing: border-box; }
		.repl-prompt { font-weight: bold; }
		.repl-prompt.julia { color: var(--vscode-terminal-ansiBrightGreen); }
		.repl-prompt.duckdb { color: #d7af5f; }
		body.vscode-light .repl-prompt.duckdb { color: #875f00; }
		body { font-family: var(--vscode-font-family); font-size: 13px; margin: 0; padding: 0; color: var(--vscode-foreground); }
		/* The conversation scrolls above the question, which stays at the bottom of the pane */
		.container { display: flex; flex-direction: column; height: 100vh; padding: 8px 12px 10px 12px; }
		.scroll { flex: 1; min-height: 0; overflow-y: auto; }
		.subtitle { font-size: 13px; color: var(--vscode-descriptionForeground); margin: 4px 0 16px 0; line-height: 1.4; }
		.subtitle p { margin: 0 0 8px 0; }
		.subtitle ul { margin: -4px 0 8px 0; padding-left: 18px; }
		.subtitle li { margin: 2px 0; }
		.intro-mark { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 24px 0 24px 0; opacity: 0.75; }
		.intro-mark svg { width: 112px; height: auto; }
		.intro-title { font-size: 22px; font-weight: 600; }
		.small { font-size: 12px; color: var(--vscode-descriptionForeground); line-height: 1.4; }
		/* The question: a pill framed in blue, the question and the microphone above, + and the arrow below; it grows as it is written */
		.pill { margin-top: 8px; padding: 8px 10px 6px 12px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-focusBorder); border-radius: 14px; transition: box-shadow 0.3s; }
		.pill:focus-within { box-shadow: 0 0 0 1px var(--vscode-focusBorder); }
		.pill.flash { box-shadow: 0 0 0 4px var(--vscode-focusBorder); }
		.pill .top { display: flex; align-items: flex-start; gap: 6px; }
		/* The row of + and the arrow under a thin line across the pill, from edge to edge, in the colour of the text, faint, so that it shows on the box in every theme */
		.pill .tools { display: flex; align-items: center; gap: 2px; margin: 6px -10px 0 -12px; padding: 4px 10px 0 12px; border-top: 1px solid color-mix(in srgb, var(--vscode-foreground) 18%, transparent); }
		.pill .tools .add { margin-right: auto; }
		.pill textarea { flex: 1; min-width: 0; display: block; resize: none; min-height: 24px; max-height: 160px; font: inherit; line-height: 1.4; padding: 5px 2px; color: inherit; background: transparent; border: none; outline: none; }
		.pill textarea::placeholder { color: var(--vscode-input-placeholderForeground); }
		button.icon { display: flex; align-items: center; justify-content: center; flex: none; width: 30px; height: 30px; padding: 0; border: none; border-radius: 50%; color: var(--vscode-descriptionForeground); background: transparent; cursor: pointer; }
		button.icon:hover { color: var(--vscode-foreground); background: var(--vscode-toolbar-hoverBackground); }
		button.icon svg { width: 18px; height: 18px; }
		/* The + circled, as in the Collaboration chat, and its menu */
		#add { color: var(--vscode-foreground); box-shadow: inset 0 0 0 1px var(--vscode-button-background); }
		${askAttachCss}
		/* What is attached: above the question in the pill, and below it in the conversation */
		.turn .attachments { margin: -4px 0 8px 0; }
		/* Ask: a circled arrow, blue, greyed until there is a question; while the answer comes, Stop: a square in its place */
		button.icon.send { width: 28px; height: 28px; border: 1.5px solid var(--vscode-button-background); color: var(--vscode-button-foreground); background: var(--vscode-button-background); opacity: 0.4; }
		button.icon.send:hover { background: var(--vscode-button-hoverBackground); }
		button.icon.send svg { width: 15px; height: 15px; }
		button.icon.send.ready, button.icon.send.stop { opacity: 1; }
		/* Below the pill: Search In on the left, the key and the model on the right */
		.under { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px 8px; margin-top: 4px; padding: 0 4px; }
		.under > span { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; }
		/* Search In, a pill: the prefix muted, the choice in the text's color */
		#searchInButton, #strategyButton { color: var(--vscode-foreground); border: 1px solid var(--vscode-widget-border, var(--vscode-input-border, transparent)); border-radius: 999px; padding: 2px 8px; }
		#searchInButton .prefix, #strategyButton .prefix { color: var(--vscode-descriptionForeground); }
		.link { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; }
		.answer-actions { display: flex; align-items: center; gap: 10px; }
		button.read { display: flex; align-items: center; justify-content: center; flex: none; width: 22px; height: 22px; padding: 0; border: none; border-radius: 4px; color: var(--vscode-descriptionForeground); background: transparent; cursor: pointer; }
		button.read:hover { color: var(--vscode-foreground); background: var(--vscode-toolbar-hoverBackground); }
		button.read svg { width: 16px; height: 16px; }
		.link:hover { text-decoration: underline; }
		.asked-in { margin-top: 8px; padding: 0 4px; }
		.turn { margin: 0 0 24px 0; padding-bottom: 16px; border-bottom: 1px solid var(--vscode-widget-border); }
		.question { font-size: 15px; font-weight: 600; margin: 0 0 8px 0; white-space: pre-wrap; }
		.turn .small.first { margin: -4px 0 8px 0; }
		${askAnswerCss}
		${askMenuCss}
		.status { margin: 6px 0; }
		${spinnerCss}
		.error { color: var(--vscode-errorForeground); }
		.apikey-ok { color: var(--vscode-charts-green); }
		.apikey-link { color: var(--vscode-textLink-foreground); cursor: pointer; }
		.apikey-link:hover { text-decoration: underline; }
		.apikey-sep { color: var(--vscode-descriptionForeground); opacity: 0.5; margin: 0 6px; }
		.apikey-icon { width: 12px; height: 12px; vertical-align: -2px; margin-right: 3px; }
	</style>
</head>
<body>
<div class="container">
	<div class="scroll">
		<div class="subtitle" id="intro">
			<div class="intro-mark">
				<svg viewBox="-10 18 280 224" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" d="M0 228.6 40.3 130 60.4 179.1M40.3 228.6 98.6 85.1 127.9 157.1M0 228.6H260L179.3 31.4 98.6 228.6"/></svg>
				<div class="intro-title">${text.placeholder}</div>
			</div>
			<p>${text.intro}</p>
			<p>${text.introSources}</p>
			<ul>
				<li>${text.introPollis}</li>
				<li>${text.introJulia}</li>
			</ul>
			<p>${text.introCited}</p>
		</div>
		<div id="conversation"></div>
	</div>
	<div class="small asked-in" id="askedIn" hidden><span id="askedInText"></span> <button class="link" id="leavePanel">${text.leavePanel}</button></div>
	<div class="pill composer">
		${askAttachmentsHtml()}
		<div class="top">
			<textarea id="question" rows="1" placeholder="${text.placeholder}"></textarea>
		</div>
		<div class="tools">
			${askAddHtml()}
			${composerVoiceHtml(language, writeIn)}
			<button class="icon send" id="ask" title="${text.ask}" aria-label="${text.ask}">${composerSendSvg}</button>
		</div>
	</div>
	<div class="under">
		<span>
			<span class="anchor">
				<button class="picker" id="searchInButton" aria-haspopup="menu" aria-expanded="false" aria-label="${text.searchIn}"><span class="prefix">${text.searchInPrefix}</span><span id="searchInLabel"></span>${ASK_CHEVRON}</button>
				<div class="menu left" id="searchInMenu" role="menu" hidden></div>
			</span>
			<span class="anchor">
				<button class="picker" id="strategyButton" aria-haspopup="menu" aria-expanded="false" aria-label="${text.strategy}"><span class="prefix">${text.strategyPrefix}</span><span id="strategyLabel"></span>${ASK_CHEVRON}</button>
				<div class="menu left" id="strategyMenu" role="menu" hidden></div>
			</span>
		</span>
		<span class="small" id="api-key-status" hidden></span>
	</div>
</div>
<script>
	const vscode = acquireVsCodeApi();
	${composerVoiceScript('question')}
	const TEXT = ${JSON.stringify(text)};
	const SPINNER = '${spinnerSvg}';
	const conversation = document.getElementById('conversation');
	const question = document.getElementById('question');
	const askButton = document.getElementById('ask');
	const keyStatus = document.getElementById('api-key-status');
	const SEND = '${composerSendSvg}';
	const READ_SVG = '${voiceSpeakerSvg}';
	const STOP = '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.5"/></svg>';
	// Each question's elements and what came for it
	const turns = [];
	let answering = false;
	${askAnswerScript()}
	${askMenuScript()}

	${colorizeBracketsJs}
	${lineNumbersJs}

	// The code of the answers coloured as the editor colours it, by its language and text, once the answer is finished
	const colored = new Map();
	const requested = new Set();
	const CODE_LANGUAGES = { '': 'julia', jl: 'julia', jldoctest: 'julia', 'julia-repl': 'julia', duckdb: 'sql', py: 'python', sh: 'shellscript', bash: 'shellscript' };
	function colorCode(box) {
		for (const pre of box.querySelectorAll('pre.code')) {
			const given = pre.dataset.lang || '';
			const language = CODE_LANGUAGES[given] || given;
			// Its text as written, which the coloured HTML may not keep space for space
			const code = pre.dataset.code ?? (pre.dataset.code = pre.textContent);
			const key = language + '\\n' + code;
			if (colored.has(key)) {
				pre.innerHTML = colored.get(key);
				colorizeBrackets(pre, language === 'sql' ? '--' : '#');
				numberCodeLines(pre);
			} else if (!requested.has(key)) {
				requested.add(key);
				vscode.postMessage({ command: 'colorize', language, code });
			}
		}
	}
	function colorAnswers() {
		for (const turn of turns) {
			if (turn && turn.done) { colorCode(turn.answerBox); }
		}
	}

	function renderAnswer(turn, index) {
		turn.answerBox.innerHTML = markdown(turn.answer, turn.passages.length);
		if (turn.done) { colorCode(turn.answerBox); }
		renderSources(turn.sources, turn.passages, turn.answer, turn.done, passage => vscode.postMessage({ command: 'open', turn: index, passage }));
	}

	/** The question grows with its text, up to eight lines; the arrow is blue when there is a question to ask. */
	function resize() {
		question.style.height = 'auto';
		question.style.height = Math.min(question.scrollHeight, 160) + 'px';
		askButton.classList.toggle('ready', !answering && !!question.value.trim());
	}

	/** While the answer comes, the arrow is Stop. */
	function setAnswering(value) {
		answering = value;
		askButton.classList.toggle('stop', value);
		askButton.innerHTML = value ? STOP : SEND;
		askButton.title = value ? TEXT.stop : TEXT.ask;
		askButton.setAttribute('aria-label', askButton.title);
		resize();
	}

	function ask() {
		if (answering) {
			vscode.postMessage({ command: 'stop' });
			return;
		}
		const text = question.value.trim();
		if (!text) { return; }
		const attached = takeAttachments();
		if (!attached) { return; }
		question.value = '';
		send(text, attached);
	}

	function send(text, attached) {
		setAnswering(true);
		vscode.postMessage({ command: 'ask', question: text, searchIn: searchIn.choice(), attachments: attached || [] });
	}

	/** The panel the questions are asked in, above the pill, or none. */
	const askedIn = document.getElementById('askedIn');
	function setPanel(title) {
		askedIn.hidden = !title;
		document.getElementById('askedInText').textContent = title ? TEXT.askedIn.replace('{0}', title) : '';
	}
	document.getElementById('leavePanel').addEventListener('click', () => {
		setPanel('');
		vscode.postMessage({ command: 'leavePanel' });
		question.focus();
	});

	askButton.addEventListener('click', ask);
	question.addEventListener('input', resize);
	question.addEventListener('keydown', event => {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			ask();
		}
	});
	// The intro shows until the first question, and again after New Chat
	const intro = document.getElementById('intro');
	// The +: an image, for a cloud model only, a text file, or a dataset or a database, which the workbench picks and reads
	${askAttachScript('question')}
	// A click anywhere in the pill but on its buttons writes in the question
	document.querySelector('.pill').addEventListener('click', event => {
		if (!event.target.closest('button, textarea, .voice-menu')) { question.focus(); }
	});

	// Search In: Auto with nothing ticked, the sources ticked, all or none, shown before the first question too
	const searchIn = searchInPicker(document.getElementById('searchInButton'), document.getElementById('searchInMenu'), document.getElementById('searchInLabel'), true);
	searchIn.offer([]);

	// Strategy: the strategy of Ask Pollis, which the setting keeps
	const strategyButton = document.getElementById('strategyButton');
	const strategyMenu = document.getElementById('strategyMenu');
	menu(strategyButton, strategyMenu);
	function renderStrategies(message) {
		const chosen = message.strategies.find(strategy => strategy.value === message.chosen) || message.strategies[0];
		document.getElementById('strategyLabel').textContent = chosen ? chosen.label : '';
		strategyButton.title = chosen ? chosen.title : '';
		fillMenu(strategyMenu, message.strategies, message.chosen, value => vscode.postMessage({ command: 'strategy', value }));
	}

	// A citation shows its source
	conversation.addEventListener('click', event => showSource(event, 'turn'));


	/** The key indicator, as the panels have it: Set API key, or API key | change | clear. */
	function renderKey(message) {
		const icon = '<svg class="apikey-icon" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M10 1a5 5 0 0 0-4.9 6.02L1 11.12V15h3.88l.62-.62v-1.5h1.5v-1.5h1.5l.48-.48A5 5 0 1 0 10 1zm1.75 4.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"/></svg>';
		const link = (label, command) => {
			const a = element('a', 'apikey-link', label);
			a.addEventListener('click', () => vscode.postMessage({ command }));
			return a;
		};
		keyStatus.textContent = '';
		if (message.hasKey) {
			const saved = element('span', 'apikey-ok');
			saved.innerHTML = icon + esc(TEXT.keySaved);
			saved.title = TEXT.keySavedTitle.replace('{0}', message.label);
			keyStatus.append(saved, element('span', 'apikey-sep', '|'), link(TEXT.changeKey, 'setApiKey'), element('span', 'apikey-sep', '|'), link(TEXT.clearKey, 'clearApiKey'));
		} else {
			const set = link('', 'setApiKey');
			set.innerHTML = icon + esc(TEXT.setKey);
			set.title = TEXT.setKeyTitle.replace('{0}', message.label);
			keyStatus.appendChild(set);
		}
	}

	window.addEventListener('message', event => {
		const message = event.data;
		const turn = turns[message.turn];
		if (message.command === 'collections') {
			searchIn.offer(message.collections);
		} else if (message.command === 'strategies') {
			renderStrategies(message);
		} else if (message.command === 'newChat') {
			turns.length = 0;
			conversation.textContent = '';
			intro.hidden = false;
			setPanel('');
			setAnswering(false);
			question.focus();
		} else if (message.command === 'focus') {
			question.focus();
			const pill = document.querySelector('.pill');
			pill.classList.add('flash');
			setTimeout(() => pill.classList.remove('flash'), 400);
		} else if (message.command === 'askFrom') {
			setPanel(message.panel);
			send(message.question, message.attachments);
		} else if (message.command === 'model') {
			// The key indicator shows while a cloud model answers, and only a cloud model is given images
			keyStatus.hidden = !message.provider;
			setAttachCloud(!!message.provider);
		} else if (message.command === 'attached') {
			onAttached(message);
		} else if (message.command === 'apiKeyStatus') {
			renderKey(message);
		} else if (message.command === 'colorized') {
			document.getElementById('mtk-theme').textContent = message.css;
			colored.set(message.language + '\\n' + message.code, message.html);
			colorAnswers();
		} else if (message.command === 'recolor') {
			colored.clear();
			requested.clear();
			colorAnswers();
		} else if (message.command === 'searching') {
			const box = element('div', 'turn');
			box.appendChild(element('div', 'question', message.question));
			if (message.attachments?.length) {
				const attached = element('div', 'attachments');
				for (const attachment of message.attachments) {
					attached.appendChild(chip(attachment));
				}
				box.appendChild(attached);
			}
			const answerBox = element('div', 'answer');
			const status = element('div', 'small status', TEXT.searching);
			status.insertAdjacentHTML('afterbegin', SPINNER);
			// Shown when the answer is finished, not while the model is still working on it
			const searched = element('div', 'small');
			searched.hidden = true;
			const sources = element('div', 'sources');
			box.append(status, answerBox, sources, searched);
			conversation.appendChild(box);
			intro.hidden = true;
			turns[message.turn] = { box, answerBox, status, searched, sources, passages: [], answer: '', done: false };
			box.scrollIntoView({ block: 'end', behavior: 'smooth' });
		} else if (!turn) {
			return;
		} else if (message.command === 'found') {
			turn.passages = message.passages;
			searchIn.offer(message.collections);
			turn.searched.textContent = [message.searched.length ? TEXT.searched.replace('{0}', message.searched.join(', ')) : '', message.note].filter(part => part).join(' ');
			if (message.first) {
				turn.box.insertBefore(turn.searched, turn.status);
				turn.searched.classList.add('first');
			}
		} else if (message.command === 'indexing') {
			turn.status.textContent = message.text;
			turn.status.insertAdjacentHTML('afterbegin', SPINNER);
		} else if (message.command === 'starting') {
			turn.status.textContent = (message.phase === 'asking' ? TEXT.asking : message.phase === 'downloading' ? TEXT.downloading : TEXT.starting).replace('{0}', message.model);
			turn.status.insertAdjacentHTML('afterbegin', SPINNER);
		} else if (message.command === 'text') {
			turn.status.textContent = '';
			turn.answer = message.text;
			renderAnswer(turn, message.turn);
		} else if (message.command === 'done') {
			turn.done = true;
			turn.searched.hidden = false;
			turn.status.textContent = message.error || (message.stopped ? TEXT.stopped : '');
			turn.status.classList.toggle('error', !!message.error);
			renderAnswer(turn, message.turn);
			if (turn.answer && !message.error) {
				// An answer without passages has none to be a test question's right ones
				const add = element('button', 'link', TEXT.addToTestSet);
				add.hidden = !turn.passages.length;
				add.title = TEXT.addToTestSetHint;
				add.addEventListener('click', () => vscode.postMessage({ command: 'addToTestSet', turn: message.turn }));
				// Read Aloud, a stub: text to speech is not implemented yet
				const read = element('button', 'read');
				read.innerHTML = READ_SVG;
				read.title = TEXT.readAloud;
				read.setAttribute('aria-label', TEXT.readAloud);
				const line = element('div', 'small answer-actions');
				line.appendChild(read);
				line.appendChild(add);
				turn.box.appendChild(line);
			}
			if (message.turn === turns.length - 1) {
				setAnswering(false);
				question.focus();
			}
		}
	});
	question.focus();
	vscode.postMessage({ command: 'ready' });
</script>
</body>
</html>`;
}

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pollisAskPollis',
	title: localize('askPollis.configurationTitle', "Pollis Ask Pollis"),
	type: 'object',
	properties: {
		'pollis.ask.answerWith': {
			type: 'string',
			default: ASK_THIS_COMPUTER,
			// No enum: a model of an endpoint is `endpoint:`, the endpoint's id, `/` and the model
			examples: [ASK_THIS_COMPUTER, ...ASK_CLOUD_MODELS.map(model => model.id)],
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.answerWithEndpointSetting', "Who writes the answers of **Help > Ask Pollis**: `local`, the chat model of `#pollis.ask.chatModel#` on this computer; a cloud model of Anthropic, Google or OpenAI by its id, such as `claude-sonnet-5-5`, with your own key; or a model of an OpenAI-compatible endpoint of **Accounts > Configure Model Providers**, as `endpoint:` followed by the endpoint's id, `/` and the model. The keys are kept in VS Code Secret Storage. **Set Models** in Set Active Models chooses it. A cloud model or an endpoint is sent the question, the conversation so far and the passages found on this computer, never your files."),
		},
		'pollis.ask.chatModel': {
			type: 'string',
			default: ASK_CHAT_MODEL,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.chatModelSetting', "The chat model that writes the answers of **Help > Ask Pollis** on this computer, when the model chosen in Set Active Models is one of this computer: a GGUF file of Hugging Face as `hf:owner/repository/file.gguf`, downloaded the first time, or the path of a GGUF file. It runs in the llama.cpp that comes with Pollis."),
		},
		'pollis.ask.embeddingModel': {
			type: 'string',
			default: ASK_EMBEDDING_MODEL,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.embeddingModelSetting', "The embedding model with which **Help > Ask Pollis** finds passages by their meaning, as `hf:owner/repository/file.gguf` or the path of a GGUF file. When it changes, the passages are embedded again the next time the Julia REPL starts; until then they are searched by their words only."),
		},
		'pollis.ask.strategy': {
			type: 'string',
			default: ASK_DEFAULT_STRATEGY,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.strategySetting', "The answering strategy of **Help > Ask Pollis**, by its id: how it finds the passages, chooses among them and asks the model. Pollis has `base` and `panelAware`, and a strategy of yours is a TOML file of `~/.pollis/ask/strategies/`. It is chosen with **Strategy** under the question too, and Evaluate Answering Models compares the strategies."),
		},
		'pollis.ask.reranker': {
			type: 'string',
			default: '',
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.rerankerSetting', "The reranker that chooses among the passages found for **Help > Ask Pollis**, and for a collection of Retrieval-Augmented Generation without its own: empty for none. It is set in **Set Active Models**."),
		},
		'pollis.ask.passagePrefix': {
			type: 'string',
			default: ASK_PASSAGE_PREFIX,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.passagePrefixSetting', "What each passage is given to the embedding model as: `{title}` is its document and heading, `{text}` its text. The default is the form EmbeddingGemma was trained with for a document; another model may want another form, or `{text}` alone."),
		},
		'pollis.ask.queryPrefix': {
			type: 'string',
			default: ASK_QUERY_PREFIX,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.queryPrefixSetting', "What a question is given to the embedding model as: `{text}` is the question. The default is the form EmbeddingGemma was trained with for a query; another model may want another form, or `{text}` alone."),
		},
		'pollis.ask.juliaManual': {
			type: 'boolean',
			default: true,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.juliaManualSetting', "Whether **Help > Ask Pollis** searches the Julia Manual too, besides Pollis' own documents: the Manual, Base and the standard library, from the documentation that comes with the Julia that Pollis runs, so that a Julia updated brings its own. Its passages are indexed in the background, and Open shows each in that documentation."),
		},
		'pollis.ask.duckdbManual': {
			type: 'boolean',
			default: true,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.duckdbManualSetting', "Whether **Help > Ask Pollis** searches the DuckDB Manual too: the documentation of the DuckDB that Pollis carries, from duckdb.org, its function pages a source of their own, DuckDB Functions. Its pages are downloaded once, at the version of that DuckDB, and indexed in the background; Open shows each passage on duckdb.org."),
		},
		'pollis.ask.packageApis': {
			type: 'boolean',
			default: true,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.packageApisSetting', "Whether **Help > Ask Pollis** can search the Package APIs: the docstrings of the packages of the panels, read in the background from their documentation sites, at the version on this computer when the site has it. They are some twenty thousand passages, about 120 MB in the index, and are searched only with **Search In: Package APIs** or **All Sources**."),
		},
		'pollis.ask.passages': {
			type: 'number',
			default: ASK_PASSAGES,
			minimum: 1,
			maximum: 20,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('askPollis.passagesSetting', "How many passages of the documents **Help > Ask Pollis** gives the model with each question. More passages answer more, but take longer on this computer and cost more with a cloud model."),
		},
	},
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: ASK_POLLIS_COMMAND_ID,
			title: {
				...localize2('askPollis.action', "Ask Pollis"),
				mnemonicTitle: localize({ key: 'miAskPollis', comment: ['&& denotes a mnemonic'] }, "Ask &&Pollis"),
			},
			category: Categories.Help,
			f1: true,
			menu: { id: MenuId.MenubarHelpMenu, group: '2_welcome', order: 1 },
			// The keys of Chat in VS Code, whose Chat view Pollis does not register: weighted above its Open Chat
			keybinding: {
				weight: KeybindingWeight.WorkbenchContrib + 1,
				primary: KeyMod.CtrlCmd | KeyMod.Alt | KeyCode.KeyI,
				mac: { primary: KeyMod.CtrlCmd | KeyMod.WinCtrl | KeyCode.KeyI },
			},
		});
	}
	async run(accessor: ServicesAccessor, asked?: IAskPollisFromPanel): Promise<void> {
		const viewsService = accessor.get(IViewsService);
		if (asked?.question && asked.panel) {
			if (askInView) {
				askInView(asked);
			} else {
				pendingAsk = asked;
			}
		}
		await viewsService.openView(ASK_POLLIS_VIEW_ID, true);
		if (!asked?.question) {
			focusInView?.();
		}
	}
});

// --- The Ask Pollis pane (secondary side bar), after Databases and Views

const askPollisViewIcon = FileAccess.asBrowserUri('vs/workbench/contrib/compose/browser/media/ask/ask-bubble-question.svg');

const askPollisViewContainer = Registry.as<IViewContainersRegistry>(ViewExtensions.ViewContainersRegistry).registerViewContainer({
	id: ASK_POLLIS_VIEW_CONTAINER_ID,
	title: localize2('askPollis.viewContainer.label', "Ask Pollis"),
	icon: askPollisViewIcon,
	ctorDescriptor: new SyncDescriptor(ViewPaneContainer, [ASK_POLLIS_VIEW_CONTAINER_ID, { mergeViewWithContainerWhenSingleView: true }]),
	storageId: ASK_POLLIS_VIEW_CONTAINER_ID,
	order: 1002,
}, ViewContainerLocation.AuxiliaryBar);

Registry.as<IViewsRegistry>(ViewExtensions.ViewsRegistry).registerViews([{
	id: ASK_POLLIS_VIEW_ID,
	name: localize2('askPollis.view', "Ask Pollis"),
	containerIcon: askPollisViewIcon,
	singleViewPaneContainerTitle: askPollisViewContainer.title.value,
	ctorDescriptor: new SyncDescriptor(WebviewViewPane),
	canToggleVisibility: false,
	canMoveView: true,
}], askPollisViewContainer);

registerWorkbenchContribution2(AskPollisView.ID, AskPollisView, WorkbenchPhase.AfterRestored);
registerWorkbenchContribution2(AskPollisModelStatus.ID, AskPollisModelStatus, WorkbenchPhase.Eventually);

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: ASK_POLLIS_NEW_CHAT_COMMAND_ID,
			title: localize2('askPollis.newChat', "New Chat"),
			icon: Codicon.add,
			menu: { id: MenuId.ViewTitle, when: ContextKeyExpr.equals('view', ASK_POLLIS_VIEW_ID), group: 'navigation' },
		});
	}
	run(): void {
		newChatInView?.();
	}
});
