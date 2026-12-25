/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IAtrBenchmarkTables } from './atrBenchmarks.js';
import { IFamousDocumentTables } from './famousDocuments.js';
import { CancellationToken } from '../../../../base/common/cancellation.js';
import { Event } from '../../../../base/common/event.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { IDuckDBFunctionKind } from '../../databases/common/duckdbHelp.js';

/** The embedding model of Ask Pollis when the setting pollis.ask.embeddingModel gives none; the Julia extension indexes with the same. */
export const ASK_EMBEDDING_MODEL = 'hf:ggml-org/embeddinggemma-2-GGUF/embeddinggemma-2-Q8_0.gguf';
/** The chat model that writes the answers on this computer, when the setting pollis.ask.chatModel gives none. */
export const ASK_CHAT_MODEL = 'hf:unsloth/gemma-4-E4B-it-GGUF/gemma-4-E4B-it-Q4_K_M.gguf';
/** What a question is given to the embedding model as, when pollis.ask.queryPrefix gives nothing: EmbeddingGemma's form for a query. */
export const ASK_QUERY_PREFIX = 'task: question answering | query: {text}';
/** What a passage is given to the embedding model as, when pollis.ask.passagePrefix gives nothing: EmbeddingGemma's form for a document; the Julia extension has the same. */
export const ASK_PASSAGE_PREFIX = 'title: {title} | text: {text}';
/**
 * What an answer and the right answer are given to the embedding model as, for the answer score of Evaluate Answering
 * Models, when pollis.ask.queryPrefix gives nothing: EmbeddingGemma's form for sentence similarity; with that setting, its form.
 */
export const ASK_SIMILARITY_PREFIX = 'task: sentence similarity | query: {text}';
/**
 * The context of the embedding server, in tokens: the same as the Julia extension's when it indexes
 * (pollisDocuments.ts), so that both use the one server.
 */
export const ASK_EMBEDDING_CONTEXT = 2048;

/** The command that opens Set Active Models (modelsInstalledPage.ts), which the status bar entry runs. */
export const MODELS_INSTALLED_COMMAND_ID = 'pollis.localModels.installed';

/** How many times the passages to answer from are searched for when a reranker chooses among them. */
export const ASK_RERANK_WIDER = 3;

/** The context of a reranker's server, in tokens: a question with a passage of 500 words fits it easily. */
export const ASK_RERANK_CONTEXT = 4096;

/** The scores a reranker gives passages for a question, the higher the better, in the passages' order; or why it gave none. */
/** The models an OpenAI-compatible endpoint lists at its /models, by their ids; or what went wrong asking. */
export interface IAskEndpointModels {
	readonly models?: readonly string[];
	readonly error?: string;
}

export interface IAskPollisReranked {
	readonly scores?: readonly number[];
	readonly error?: string;
}
/** How many passages go to the model, when pollis.ask.passages gives none. */
export const ASK_PASSAGES = 8;

/** The part of the passages the nearest collection gives when more than one is searched: 5 of 8. */
export const ASK_NEAREST_SHARE = 5 / 8;

/** How many passages each of `collections` gives, of `count`: all from one; else most from the first, the rest shared. */
export function askShares(count: number, collections: number): number[] {
	if (collections <= 1) {
		return [count];
	}
	const first = Math.ceil(count * ASK_NEAREST_SHARE);
	const rest = count - first;
	return [first, ...Array.from({ length: collections - 1 }, (_, i) => Math.floor(rest / (collections - 1)) + (i < rest % (collections - 1) ? 1 : 0))];
}

/** Help > Ask Pollis, which a panel runs with an `IAskPollisFromPanel`. */
export const ASK_POLLIS_COMMAND_ID = 'pollis.askPollis';

/** What the + of Ask Pollis attaches, run with an `AskPollisAttachRequest`, which gives an `IAskPollisAttached`. */
export const ASK_POLLIS_ATTACH_COMMAND_ID = 'pollis.askPollis.attach';

/** PDF... in the + of Ask Pollis: a PDF picked, opened in the PDF Viewer, whose Select Area sends its areas to Ask Pollis. */
export const ASK_POLLIS_OPEN_PDF_COMMAND_ID = 'pollis.askPollis.openPdf';

/**
 * Puts an attachment in the question of the Ask Pollis pane, and shows the pane: a text file, cut as the + cuts it, or
 * a PNG image as a data URL. Run by the PDF Viewer with an `IAskPollisAddAttachment`.
 */
export const ASK_POLLIS_ADD_ATTACHMENT_COMMAND_ID = 'pollis.askPollis.addAttachment';

/** What `ASK_POLLIS_ADD_ATTACHMENT_COMMAND_ID` is run with. */
export interface IAskPollisAddAttachment {
	readonly kind: 'file' | 'image';
	readonly name: string;
	readonly content: string;
}

/** Whether a cloud model answers, the only one given images. */
export const ASK_POLLIS_ANSWERS_IN_CLOUD_COMMAND_ID = 'pollis.askPollis.answersInCloud';

/** The panel a question is asked in: its wikis, titled after it, and the vignettes of its packages are searched first. */
export interface IAskPollisPanel {
	readonly title: string;
	/** The packages of its Powered by, as `GLM.jl`, the titles of their vignettes. */
	readonly packages: readonly string[];
	/** The keys in PollisReferences of the works it cites, whose abstracts in Articles are of the panel's own passages too. */
	readonly references?: readonly string[];
}

/**
 * The collection of the abstracts of the works of PollisReferences, the library the panels and the drill-downs cite
 * from, and of the works the Companions and the vignettes cite, one document a work, of kind `article`, its file named
 * after the work's key, or `cited-` and its DOI (askPollisSources.ts). Auto does not search it: a panel's question
 * searches the works the panel cites, and Search In the rest.
 */
export const ASK_ARTICLES = 'Articles';

/** The collection of the DuckDB Manual, the documentation of the DuckDB of Pollis, as pollisDuckDBDocs.ts names it. */
export const ASK_DUCKDB_MANUAL = 'DuckDB Manual';

/** The collection of the Package APIs, as pollisPackageApis.ts names it, which only a choice of Search In searches. */
export const ASK_PACKAGE_APIS = 'Package APIs';

/**
 * The collections Auto leaves out, which Evaluate Embedding Models embeds and searches when they are ticked: each with
 * its collection and the kind of its documents.
 */
export type AskOptionalSource = 'articles' | 'packageApis';
export const ASK_OPTIONAL_SOURCES: Readonly<Record<AskOptionalSource, { readonly collection: string; readonly kind: string }>> = {
	articles: { collection: ASK_ARTICLES, kind: 'article' },
	packageApis: { collection: ASK_PACKAGE_APIS, kind: 'api' },
};

/** The sources of `value` that are AskOptionalSource, each once, in their order; the Articles when it is not a list. */
export function askOptionalSources(value: unknown): AskOptionalSource[] {
	return Array.isArray(value) ? (Object.keys(ASK_OPTIONAL_SOURCES) as AskOptionalSource[]).filter(source => value.includes(source)) : ['articles'];
}

/**
 * The share of the passages from a panel's own that depends on the question: `near` when the panel's nearest passage is
 * almost as near the question as the nearest of all, as near as a collection must be to be searched, else `far`; `near`
 * when the search is by words only.
 */
export interface IAskPollisPanelShare {
	readonly near: number;
	readonly far: number;
}

/** A question asked in a panel, which Ask Pollis answers beside it. */
export interface IAskPollisFromPanel {
	readonly question: string;
	readonly panel: IAskPollisPanel;
	readonly attachments?: readonly IAskPollisAttachment[];
}

/**
 * A passage found, with the document it is from: `page` is missing in a wiki, in the Julia Manual and in the Package
 * APIs, `file` the PDF, the wiki's Markdown, the Manual's search index or a package's file of docstrings; `anchor`, in
 * the Julia Manual, the HTML page beside that index and the anchor the passage is at, as
 * `manual/constructors.html#man-constructors`, and in the Package APIs the address of the docstring on its site.
 */
export interface IAskPollisPassage {
	readonly id: number;
	readonly collection: string;
	readonly kind: string;
	readonly title: string;
	readonly file: string;
	readonly menu: string;
	readonly toolbox: string;
	readonly page: number | null;
	readonly heading: string;
	readonly text: string;
	readonly anchor: string | null;
	/** Its score in the reciprocal rank fusion of the two searches, or by words only its BM25 score. */
	readonly score: number;
}

/**
 * Why a question was searched by its words only: there is no index yet, its passages have no embeddings yet, they are
 * of another embedding model than the setting's, or the embedding model did not start.
 */
export type AskPollisWordsOnly = 'notIndexed' | 'notEmbedded' | 'otherModel' | 'modelNotStarted';

/** A source within a collection, which Search In can tick; a question is routed to the collections, never to one of these. */
export type AskPollisSource = 'pollisTopics' | 'packageVignettes' | 'toolboxOverviews' | 'panelsWikis' | 'juliaManual' | 'juliaLibrary' | 'duckdbManual' | 'duckdbFunctions';

/** The collection each source is part of, as ask_index.jl names them. */
export const ASK_SOURCE_COLLECTION: Record<AskPollisSource, string> = {
	pollisTopics: 'Pollis',
	packageVignettes: 'Pollis',
	toolboxOverviews: 'Pollis',
	panelsWikis: 'Pollis',
	juliaManual: 'Julia Manual',
	juliaLibrary: 'Julia Manual',
	duckdbManual: ASK_DUCKDB_MANUAL,
	duckdbFunctions: ASK_DUCKDB_MANUAL,
};

export interface IAskPollisSearchRequest {
	/** What is searched: the question, after the one before it in a conversation. */
	readonly question: string;
	/** The collections searched, as the switch sets them; without them the question is routed to the nearest. */
	readonly collections?: readonly string[];
	/** Without `collections`, collections searched for every question beside those it is routed to: those Auto leaves out that an evaluation takes in. */
	readonly alsoCollections?: readonly string[];
	/** The only sources searched of their collections, the other collections whole. */
	readonly sources?: readonly AskPollisSource[];
	/** How many passages are found. */
	readonly passages?: number;
	/** The panel it is asked in, which gives most of the passages, the rest routed as without it. */
	readonly panel?: IAskPollisPanel;
	/** The share of the passages from the panel's own, as its strategy sets it: 5/8 when not given. */
	readonly panelShare?: number | IAskPollisPanelShare;
	/** A collection of Retrieval-Augmented Generation, searched in place of PollisDocuments. */
	readonly index?: IAskPollisCollectionIndex;
	/**
	 * Collections of Retrieval-Augmented Generation searched beside PollisDocuments, each in its own index, as Search In
	 * ticks them; PollisDocuments is then searched only when `collections` is not empty, or not given.
	 */
	readonly collectionIndexes?: readonly IAskPollisCollectionIndex[];
}

/** The index of a collection of Compose > Retrieval-Augmented Generation, and how a question is embedded to search it. */
export interface IAskPollisCollectionIndex {
	readonly file: string;
	readonly embeddingModel: string;
	readonly queryPrefix: string;
}

/** The index of a collection, with the collection's name, as Search In lists it. */
export interface IAskPollisNamedIndex extends IAskPollisCollectionIndex {
	readonly name: string;
}

/** A document of an index, by its file, and how many passages it was cut into. */
export interface IAskPollisIndexedDocument {
	readonly file: string;
	readonly passages: number;
}

export interface IAskPollisSearchResult {
	/** The passages, best first. */
	readonly passages: readonly IAskPollisPassage[];
	/** The collections searched, the nearest the question first. */
	readonly searched: readonly string[];
	/** Every collection of the index, for the switch. */
	readonly collections: readonly string[];
	/** Set when the question was searched by its words only, and why. */
	readonly wordsOnly?: AskPollisWordsOnly;
	/** What the embedding model said when it did not start. */
	readonly error?: string;
	/** Asked in a panel the index has no passages of, as a panel added since the index was made. */
	readonly panelMissing?: boolean;
	/** The cosine distance from the question to the nearest passage of the collections searched, when searched by meaning too. */
	readonly distance?: number;
}

/** What the index holds, from its table built. */
export interface IAskPollisIndexStatus {
	readonly passages: number;
	readonly embedded: number;
	/** The size of an embedding, 0 when there are none. */
	readonly dimensions: number;
	/** The embedding model the passages were embedded with. */
	readonly embedder: string;
	/** What each passage was given to the embedding model as, with {title} and {text}. */
	readonly passagePrefix: string;
	/** When the index was built, in milliseconds; empty for an index of an older Pollis. */
	readonly builtAt: string;
	/** About how many words a passage has. */
	readonly words: number;
	readonly collections: readonly string[];
}

/** What the passages found for a question depend on, so that a search with the same stamp is not made again (IAskPollisService.searchStamp). */
export interface IAskPollisSearchStamp {
	/** The index, the embedding model and the settings of the search, as one text. */
	readonly key: string;
	/** The file of the embedding model. */
	readonly embedder: string;
}

/** The passages found for a question, by its text. */
export interface IAskPollisFound {
	readonly question: string;
	readonly passages: readonly IAskPollisPassage[];
}

/** What the process of the search is asked: the embedding model's server, when the question is searched by meaning too. */
export interface IAskPollisIndexRequest extends IAskPollisSearchRequest {
	readonly embedding?: { readonly url: string; readonly input: string };
	readonly wordsOnly?: AskPollisWordsOnly;
	readonly error?: string;
}

/** What is attached to a question with the + of Ask Pollis: an image, which only a cloud model is sent, or a file, a dataset or a database, given as text. */
export interface IAskPollisAttachment {
	readonly kind: 'image' | 'file' | 'dataset' | 'database';
	readonly name: string;
	/** An image's data URL; else what the model is given: a file's text, a dataset's size and first rows, a database's tables and their columns. */
	readonly content: string;
}

/** What to attach: a text file read in the page, or a dataset or a database for the workbench to pick. */
export type AskPollisAttachRequest =
	| { readonly kind: 'file'; readonly name: string; readonly content: string }
	| { readonly kind: 'dataset' | 'database' };

/** What the + attaches, or why it does not, or both when the text is cut. */
export interface IAskPollisAttached {
	readonly attachment?: IAskPollisAttachment;
	readonly note?: string;
}

/** The most of an attachment's text the model is given: about 8,000 tokens, which a model of this computer still has room for. */
export const ASK_ATTACHED_CHARACTERS = 30000;

/** A question asked and its answer, earlier in a conversation. */
export interface IAskPollisTurn {
	readonly question: string;
	readonly answer: string;
	readonly attachments?: readonly IAskPollisAttachment[];
}

/** Text in a message with an image. */
export interface IAskPollisTextPart {
	readonly type: 'text';
	readonly text: string;
}

/** An image in a message, as a data URL. */
export interface IAskPollisImagePart {
	readonly type: 'image_url';
	readonly image_url: { readonly url: string };
}

/** A message of a chat, as the OpenAI-compatible API of llama-server takes it; with an image, its content is in parts. */
export interface IAskPollisMessage {
	readonly role: 'system' | 'user' | 'assistant';
	readonly content: string | readonly (IAskPollisTextPart | IAskPollisImagePart)[];
}

/** What the model that answers is told, before the passages. */
const ASK_RULES = [
	'After each statement, cite the passages it rests on, as [1] or [1, 3].',
	'If the passages do not answer the question, say so in one sentence, and name the passages that come closest.',
	'Answer in the language of the question.',
];
const ASK_INSTRUCTION = [
	'You answer questions about Pollis and Julia from the passages below, taken from their documentation.',
	'Use only what the passages say. Name menus, buttons and settings exactly as the passages write them.',
	...ASK_RULES,
].join('\n');

/** What the model is told when it answers from a collection of Retrieval-Augmented Generation, before the passages. */
function askCollectionInstruction(collection: string): string {
	return [
		`You answer questions from the passages below, taken from the documents of the collection "${collection}".`,
		'Use only what the passages say.',
		...ASK_RULES,
	].join('\n');
}

/** What the model is told when something is attached to the questions. */
/** What the model is told when nothing is searched, with Search In: None, to see what the documents add to its answers. */
const ASK_UNAIDED_INSTRUCTION = [
	'You answer questions about Pollis and Julia from what you know: no documentation is given.',
	'If you do not know, or are not sure, say so.',
	'Answer in the language of the question.',
].join('\n');

const ASK_ATTACHED_INSTRUCTION = 'The user attached images, files, datasets or databases to the questions, in <file>, <dataset> and <database> tags: they are the user\'s own, not documentation. Answer about them from what they show.';

/** A question with what is attached to it: the text of each attachment before it, in a tag, and the images first. */
function askUserContent(question: string, attachments: readonly IAskPollisAttachment[] | undefined): IAskPollisMessage['content'] {
	if (!attachments?.length) {
		return question;
	}
	const attached = attachments.filter(attachment => attachment.kind !== 'image').map(attachment => `<${attachment.kind} name="${attachment.name.replace(/"/g, '&quot;')}">\n${attachment.content}\n</${attachment.kind}>`);
	const text = [...attached, question].join('\n\n');
	const images = attachments.filter(attachment => attachment.kind === 'image');
	return images.length ? [...images.map(image => ({ type: 'image_url' as const, image_url: { url: image.content } })), { type: 'text' as const, text }] : text;
}

/** How many of the questions before are given to the model with their answers, so that the passages still fit its context. */
const ASK_TURNS = 4;

/** What a passage is labelled with for the model, and as the source of a question of Evaluate Answering Models: its document, with its version in the Package APIs, its page and its heading. */
export function askPassageLabel(passage: IAskPollisPassage): string {
	const title = passage.kind === 'api' && passage.menu ? `${passage.title} ${passage.menu}` : passage.title;
	return [title, passage.page === null ? '' : `page ${passage.page}`, passage.heading].filter(part => part).join(', ');
}

/**
 * How much of the docstrings of the Package APIs goes to the model with a question, in characters: about 5000 tokens,
 * which leaves room in the 8192 of a local model for the instruction, the question and the conversation.
 */
const ASK_DOCSTRING_CHARACTERS = 15000;

/** The text of each of `passages` for the model: a docstring is whole unless, together, they do not fit; then the longest are cut, the shorter ones staying whole. */
function askPassageTexts(passages: readonly IAskPollisPassage[]): string[] {
	const docstrings = passages.filter(passage => passage.kind === 'api').sort((a, b) => a.text.length - b.text.length);
	const lengths = new Map<IAskPollisPassage, number>();
	let left = ASK_DOCSTRING_CHARACTERS;
	docstrings.forEach((passage, i) => {
		const length = Math.min(passage.text.length, Math.floor(left / (docstrings.length - i)));
		lengths.set(passage, length);
		left -= length;
	});
	return passages.map(passage => {
		const length = lengths.get(passage) ?? passage.text.length;
		return length < passage.text.length ? `${passage.text.slice(0, length)} [...]` : passage.text;
	});
}

/**
 * The messages that ask a model `question`, with its `attachments`: the instruction and the passages, numbered from 1,
 * then the conversation so far, each question with what was attached to it. Its answers are given without their
 * citations, which were to other passages. Asked from a `collection` of Retrieval-Augmented Generation, the model is
 * told the passages are from its documents.
 */
export function askPollisMessages(turns: readonly IAskPollisTurn[], question: string, passages: readonly IAskPollisPassage[], attachments?: readonly IAskPollisAttachment[], collection?: string): IAskPollisMessage[] {
	const texts = askPassageTexts(passages);
	const numbered = passages.map((passage, i) => `[${i + 1}] ${askPassageLabel(passage)}\n${texts[i]}`);
	const before = turns.slice(-ASK_TURNS);
	const attached = !!attachments?.length || before.some(turn => turn.attachments?.length) ? `\n${ASK_ATTACHED_INSTRUCTION}${passages.length ? ' Cite the passages for what you say about Pollis and Julia.' : ''}` : '';
	// Without passages, Search In: None, the model answers from what it knows
	const system = passages.length ? `${collection === undefined ? ASK_INSTRUCTION : askCollectionInstruction(collection)}${attached}\n\n${numbered.join('\n\n')}` : `${ASK_UNAIDED_INSTRUCTION}${attached}`;
	return [
		{ role: 'system', content: system },
		...before.flatMap(turn => [
			{ role: 'user' as const, content: askUserContent(turn.question, turn.attachments) },
			{ role: 'assistant' as const, content: turn.answer.replace(/ ?\[\d+(?:,\s*\d+)*\]/g, '') },
		]),
		{ role: 'user', content: askUserContent(question, attachments) },
	];
}

/** A cloud provider whose models Pollis offers: Anthropic, Google or OpenAI, with the user's own key. */
export type AskCloudProvider = 'anthropic' | 'google' | 'openai';

/**
 * Who answers: the chat model on this computer, a cloud model of Anthropic, Google or OpenAI with the user's own key,
 * or a model of an OpenAI-compatible endpoint of Configure Model Providers.
 */
export type AskPollisProvider = 'local' | 'endpoint' | AskCloudProvider;

/** A cloud provider: its API, and where its key is kept in Secret Storage, never in the terminals' environment. */
export interface IAskPollisCloudProvider {
	readonly label: string;
	readonly url: string;
	readonly secretKey: string;
	readonly envVar: string;
}

export const ASK_CLOUD_PROVIDERS: { readonly [provider in AskCloudProvider]: IAskPollisCloudProvider } = {
	anthropic: { label: 'Anthropic', url: 'https://api.anthropic.com/v1', secretKey: 'pollis.apiKey.anthropic', envVar: 'ANTHROPIC_API_KEY' },
	// Gemini through its OpenAI-compatible API
	google: { label: 'Google', url: 'https://generativelanguage.googleapis.com/v1beta/openai', secretKey: 'pollis.apiKey.google', envVar: 'GOOGLE_API_KEY' },
	openai: { label: 'OpenAI', url: 'https://api.openai.com/v1', secretKey: 'pollis.apiKey.openai', envVar: 'OPENAI_API_KEY' },
};

/** A choice of Answer With other than This Computer: the value of pollis.ask.answerWith is its id. */
export interface IAskPollisCloudModel {
	readonly id: string;
	readonly label: string;
	readonly provider: AskCloudProvider;
}

export const ASK_CLOUD_MODELS: readonly IAskPollisCloudModel[] = [
	{ id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', provider: 'anthropic' },
	{ id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', provider: 'anthropic' },
	{ id: 'claude-opus-5-5', label: 'Claude Opus 5.5', provider: 'anthropic' },
	{ id: 'gpt-5.4-mini', label: 'GPT-5.4 mini', provider: 'openai' },
	{ id: 'gpt-5.5', label: 'GPT-5.5', provider: 'openai' },
	{ id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', provider: 'google' },
	{ id: 'gemini-4-argon', label: 'Gemini 4 Argon', provider: 'google' },
];

/** The value of pollis.ask.answerWith that answers on this computer, with the model of pollis.ask.chatModel. */
export const ASK_THIS_COMPUTER = 'local';

/** What an answer of Evaluate Answering Models is asked with, besides a cloud model's id: a local model's file after `local:`. */
export const ASK_LOCAL_PREFIX = 'local:';

/** The cloud model of a value of pollis.ask.answerWith, or nothing for This Computer. */
export function askCloudModel(answerWith: string | undefined): IAskPollisCloudModel | undefined {
	return ASK_CLOUD_MODELS.find(model => model.id === answerWith);
}

/** What the process of the search is asked to have a chat model write: on this computer, or by a cloud API at `url`. */
export interface IAskPollisChatRequest {
	/** Names the answer, in its texts and to stop it. */
	readonly id: string;
	readonly provider: AskPollisProvider;
	readonly url: string;
	readonly model: string;
	readonly messages: readonly IAskPollisMessage[];
	/** The key of a cloud provider, from Secret Storage: sent only to its API. */
	readonly key?: string;
}

/** How fast a chat model answered: as measured from the request sent, and for a local model as llama-server measures it. */
export interface IAskPollisTimings {
	/** From the request sent to the first word of the answer, in milliseconds. */
	readonly firstWord?: number;
	/** From the request sent to the last word, in seconds. */
	readonly seconds: number;
	/** How fast a local model read the instruction, the passages and the question, in tokens per second. */
	readonly reading?: number;
	/** How fast a local model wrote the answer, in tokens per second. */
	readonly writing?: number;
	/** The tokens the model read, the instruction, the passages and the question, as its API counts them. */
	readonly tokensRead?: number;
	/** The tokens of the answer, as its API counts them. */
	readonly tokensWritten?: number;
}

/** How a chat ended: done, stopped, refused by the model, or what went wrong; and how fast it went. */
export interface IAskPollisChatEnd {
	readonly error?: string;
	readonly refused?: boolean;
	readonly timings?: IAskPollisTimings;
}

/** The answer written so far, as it comes. */
export interface IAskPollisChatText {
	readonly id: string;
	readonly text: string;
}

/**
 * A question of the test set of Evaluate Answering Models: a QAEvalItem of RAGTools.jl, as `evals.json` holds it. `source` names
 * the document and the place in it, `context` is the passage that answers the question, and `answer` the right answer.
 */
export interface IAskPollisEvalItem {
	readonly source: string;
	readonly context: string;
	readonly question: string;
	readonly answer: string;
	/** A question of the FAQ of a panel, from the Panel FAQ test set: the panel it is asked in. */
	readonly panel?: IAskPollisPanel;
	/** The wiki that answers it, as the panel's TOML names its file, as `boot/assumptions.md`; its place among the passages found is the question's place. */
	readonly wikiFile?: string;
	/** Whether the question is one of the FAQ the panel does not show. */
	readonly hidden?: boolean;
	/** A closed question: its options in the order they are asked, `answer` the right one, at `rightChoice`. */
	readonly choices?: readonly string[];
	readonly rightChoice?: number;
	/** Why the right option is right, when the author wrote it. */
	readonly explanation?: string;
	/** A query of a retrieval benchmark, `source` its id: the ids of the documents relevant to it. */
	readonly relevant?: readonly string[];
}

/**
 * The topic of a question of a test set, by the document of its passage: `pollis`, Pollis' own documents; `julia`, the
 * Julia Manual; `panels`, the wikis of the panels, and the vignettes of the toolboxes; `articles`, the abstracts of the
 * works of PollisReferences and of those the Companions and the vignettes cite; `packageApis`, the docstrings of the Package APIs.
 */
export type AskTopic = 'pollis' | 'julia' | 'panels' | 'articles' | 'packageApis';

/** The passage of the index a question of a test set is about now, with its text and its topic. */
export interface IAskPassageMatch {
	readonly text: string;
	readonly topic: AskTopic;
}

/** How many questions of each topic Make Questions writes. */
export type IAskTopicCounts = Readonly<Record<AskTopic, number>>;

/** A model of a run of Evaluate Answering Models. */
export interface ICompareRunModel {
	/** What IAskPollisService.answer is asked with: a cloud model's id, or `local:` and a local model's file. */
	readonly value: string;
	readonly label: string;
	readonly local: boolean;
	/** A local model's download, as Compose > Local AI Models shows it. */
	readonly size?: string;
}

/** A run of Evaluate Answering Models, as the list of the earlier runs shows it. */
export interface ICompareRunSummary {
	readonly id: string;
	/** When it started, in milliseconds since 1970. */
	readonly started: number;
	/** The version of Pollis it ran on. */
	readonly pollis: string;
	readonly models: readonly ICompareRunModel[];
	/** The judges, by their labels; none when the run has the free scores only. */
	readonly judges: readonly string[];
	readonly repeats: number;
	readonly questions: number;
	/** The strategy of Ask Pollis that found the passages and asked the models, by its id; Base for a run without one. */
	readonly strategy?: string;
	/**
	 * Open Book Answering: each model was given the question's own passage, or the passages of the wiki of a question
	 * of the Panel FAQ, with no search; without it or `closedBook`, Open Library Answering, the passages found by the strategy.
	 */
	readonly openBook?: boolean;
	/** Closed Book Answering: each model was given no passage, and answered from what it learned alone. */
	readonly closedBook?: boolean;
	/** What Search In chose for Open Library Answering, as the pane's Search In has it; Auto without it. */
	readonly searchIn?: readonly string[];
}

/** A question of a run, with the passages found for it, the same for every model. */
export interface ICompareRunQuestion {
	/** Its place in the run, from 0. */
	readonly index: number;
	readonly item: IAskPollisEvalItem;
	readonly passages: readonly IAskPollisPassage[];
	/** The place of the question's own passage among those found, from 1; 0 when it was not among them, nothing when it has none. */
	readonly rank?: number;
}

/** A model's answer to a question of a run. */
export interface ICompareRunAnswer {
	readonly id: string;
	readonly question: number;
	readonly model: string;
	/** Which asking of the question it is, from 0, when Repeats is above 1. */
	readonly repeat: number;
	readonly answer: string;
	/** Why the model gave no answer. */
	readonly error?: string;
	readonly timings?: IAskPollisTimings;
	/** Its answer score: the cosine similarity of its embedding and that of the right answer, by the embedding model of the search. */
	readonly similarity?: number;
	/** For a closed question, the option the answer chose, from 0; nothing when no option could be read from it. */
	readonly choice?: number;
}

/**
 * A judge's rating of an answer, from 1 to 5, against the right answer of the test set, and why; a run before the
 * ratings against the right answer has the five parts of RAGTools.JudgeAllScores too, against the passages found, and
 * their mean as the rating.
 */
export interface ICompareRunScore {
	readonly answer: string;
	readonly judge: string;
	readonly relevance?: number;
	readonly completeness?: number;
	readonly clarity?: number;
	readonly consistency?: number;
	readonly helpfulness?: number;
	readonly final: number;
	readonly rationale: string;
}

/** Why a judge did not rate an answer. */
export interface ICompareRunUnrated {
	readonly answer: string;
	readonly judge: string;
	readonly error: string;
}

/** A run of Evaluate Answering Models, kept in `~/.pollis/ask/ModelEvaluations.duckdb`. */
export interface ICompareRun {
	readonly summary: ICompareRunSummary;
	readonly questions: readonly ICompareRunQuestion[];
	readonly answers: readonly ICompareRunAnswer[];
	readonly scores: readonly ICompareRunScore[];
	readonly unrated: readonly ICompareRunUnrated[];
}

/** What an embedding model is given before a passage, with {title} and {text}, and before a question, with {text}. */
export interface IEmbeddingPrefixes {
	readonly passage: string;
	readonly query: string;
}

/** The prefixes an embedding model was trained with, by the name of its file; a title and the text, and the question alone, for one not known. */
export function embeddingPrefixes(file: string): IEmbeddingPrefixes {
	const name = file.toLowerCase().split(/[\\/]/).pop() ?? '';
	const passage = '{title}\n{text}';
	if (name.includes('embeddinggemma')) {
		return { passage: ASK_PASSAGE_PREFIX, query: ASK_QUERY_PREFIX };
	}
	if (name.includes('nomic-embed')) {
		return { passage: 'search_document: {title}\n{text}', query: 'search_query: {text}' };
	}
	// dinghy-law, a Qwen3-Embedding fine-tuned on legal retrieval, with the query instruction it was trained with
	if (name.includes('dinghy-law')) {
		return { passage, query: 'Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:{text}' };
	}
	if (/qwen3-embedding|gte-qwen2/.test(name)) {
		return { passage, query: 'Instruct: Given a question, retrieve the passages that answer it\nQuery: {text}' };
	}
	if (/arctic-embed.*v2/.test(name)) {
		return { passage, query: 'query: {text}' };
	}
	if (/(^|[^a-z])e5[-_]/.test(name)) {
		return { passage: 'passage: {title}\n{text}', query: 'query: {text}' };
	}
	if (/bge-.*en-v1\.5|mxbai-embed|arctic-embed/.test(name)) {
		return { passage, query: 'Represent this sentence for searching relevant passages: {text}' };
	}
	return { passage, query: '{text}' };
}

/**
 * How far the embedding of the passages, or the search of the questions, of a model of Evaluate Embedding Models is;
 * or the reranking of the queries of a retrieval benchmark, by a reranker of Benchmark Embedding and Reranking Models or, with none, by BM25.
 */
export interface IEmbeddingProgress {
	readonly model: string;
	readonly phase: 'embed' | 'search' | 'rerank';
	readonly done: number;
	readonly total: number;
}

/** A retrieval benchmark of PollisBenchmarks.duckdb that Benchmark Embedding and Reranking Models runs: its table, and its name. */
export interface IRetrievalBenchmark {
	readonly id: string;
	readonly name: string;
}

/** The retrieval benchmarks of PollisBenchmarks.duckdb, each a table of its queries and the documents they search. */
export const RETRIEVAL_BENCHMARKS: readonly IRetrievalBenchmark[] = [
	{ id: 'scifact', name: 'SciFact' },
	{ id: 'scidocs', name: 'SCIDOCS' },
];

/** The first documents found that a query of a retrieval benchmark is scored on, as BEIR scores them: nDCG@10 and Recall@10. */
export const RETRIEVAL_CUT = 10;

/** The documents BM25 finds for each query of a retrieval benchmark, which each reranker puts in its order, as BEIR reranks them. */
export const RETRIEVAL_CANDIDATES = 100;

/** A query of a retrieval benchmark, with the ids of the documents relevant to it. */
export interface IRetrievalQuery {
	readonly id: string;
	readonly text: string;
	readonly relevant: readonly string[];
}

/**
 * How well the documents found for a query are ranked, each relevant document of gain 1: nDCG@10, from 0 to 1, 1 when
 * the relevant documents are the first found; and Recall@10, the share of the relevant documents among the first 10.
 */
export interface IRetrievalScore {
	readonly ndcg: number;
	readonly recall: number;
}

/** The documents of the retrieval benchmark `benchmark` to embed with the model `model`, by its server at `url`. */
export interface IRetrievalEmbeddingRequest extends IEmbeddingRequest {
	readonly benchmark: string;
}

/** The queries of the retrieval benchmark `benchmark` to search with the embeddings of `model`, made with its prefixes. */
export interface IRetrievalEvaluation extends IRetrievalEmbeddingRequest {
	readonly queryPrefix: string;
	readonly queries: readonly IRetrievalQuery[];
}

/**
 * The queries of the retrieval benchmark `benchmark` to rerank: the RETRIEVAL_CANDIDATES documents BM25 finds for each,
 * put in its order by the reranker `model` at `url`; in the order of BM25 without them.
 */
export interface IRetrievalRerankRequest {
	readonly benchmark: string;
	readonly queries: readonly IRetrievalQuery[];
	readonly model?: string;
	readonly url?: string;
}

/** How a query of a retrieval benchmark was reranked, `query` its place among those asked; `ms`, the milliseconds the reranker took. */
export interface IRetrievalReranked extends IRetrievalScore {
	readonly query: number;
	/** The share of the relevant documents among all those BM25 found: what no reranker can do better than. */
	readonly among: number;
	readonly ms?: number;
}

/** What rerankRetrieval gave for each query, those the reranker scored; and the first error, when it did not score them all. */
export interface IRetrievalRerankDone {
	readonly found: readonly IRetrievalReranked[];
	readonly error?: string;
}

/** The name of the retrieval benchmark `id`, as its catalogue gives it; the id itself for one not known. */
export function retrievalBenchmarkName(id: string): string {
	return RETRIEVAL_BENCHMARKS.find(benchmark => benchmark.id === id)?.name ?? id;
}

/** The passages of the index to embed with the model `model` (its value in the settings), by its server at `url`. */
export interface IEmbeddingRequest {
	readonly model: string;
	readonly url: string;
	readonly passagePrefix: string;
	/** The collections Auto leaves out whose passages are embedded and searched too. */
	readonly sources?: readonly AskOptionalSource[];
}

/** How the embedding of the passages went: how many were embedded, those embeddings.duckdb did not have, and in how long. */
export interface IEmbeddingDone {
	readonly embedded: number;
	readonly seconds: number;
	readonly error?: string;
}

/** The questions to search with the embeddings of `model`, made with its prefixes. */
export interface IEmbeddingEvaluation extends IEmbeddingRequest {
	readonly queryPrefix: string;
	readonly questions: readonly { readonly question: string; readonly context: string }[];
}

/**
 * How a question was found with a model: the place of its passage among those Ask Pollis gives (by words and by
 * meaning), from 1, and among all passages by meaning only; 0 when not among those given, nothing when the index has
 * no such passage; and the milliseconds the question's embedding and the search took.
 */
export interface IEmbeddingFound {
	readonly hybrid?: number;
	readonly meaning?: number;
	readonly queryMs: number;
	readonly searchMs: number;
	/** A query of a retrieval benchmark, searched by meaning alone: how well the documents found are ranked, in place of `hybrid` and `meaning`. */
	readonly ndcg?: number;
	readonly recall?: number;
}

/** What evaluateEmbedding found for each question, and the size of the model's embeddings. */
export interface IEmbeddingEvaluated {
	readonly dimensions: number;
	readonly passages: number;
	readonly found: readonly IEmbeddingFound[];
	readonly error?: string;
}

/** A model of a run of Evaluate Embedding Models, with what was measured of it. */
export interface IEmbeddingRunModel extends IEmbeddingPrefixes {
	readonly value: string;
	readonly label: string;
	/** Its download, as Compose > Local AI Models shows it. */
	readonly size?: string;
	readonly dimensions?: number;
	/** The bytes of memory its server took. */
	readonly memory?: number;
	/** The passages it embedded a second, when it embedded any. */
	readonly perSecond?: number;
	readonly error?: string;
}

/** A run of Evaluate Embedding Models, as the list of the earlier runs shows it. */
export interface IEmbeddingRunSummary {
	readonly id: string;
	readonly started: number;
	readonly pollis: string;
	readonly models: readonly IEmbeddingRunModel[];
	readonly questions: number;
	/** The passages of the index; the documents of the benchmark, for a run of one. */
	readonly passages: number;
	/** The retrieval benchmark whose queries were searched, by Benchmark Embedding and Reranking Models, its id; none for a run of Evaluate Embedding Models. */
	readonly benchmark?: string;
	/** The collections Auto leaves out that were embedded and searched too; none for a run before they could be. */
	readonly sources?: readonly AskOptionalSource[];
}

/** What a model found for a question of a run. */
export interface IEmbeddingRunFound extends IEmbeddingFound {
	readonly question: number;
	readonly model: string;
}

/** A run of Evaluate Embedding Models, kept in `~/.pollis/ask/ModelEvaluations.duckdb`. */
export interface IEmbeddingRun {
	readonly summary: IEmbeddingRunSummary;
	readonly questions: readonly IAskPollisEvalItem[];
	readonly found: readonly IEmbeddingRunFound[];
}

/** A reranker of a run of Evaluate Reranking Models, with what was measured of it; the value '' for none, the passages kept in the order of the search. */
export interface IRerankRunModel {
	readonly value: string;
	readonly label: string;
	/** Its download, as Compose > Local AI Models shows it. */
	readonly size?: string;
	/** The bytes of memory its server took. */
	readonly memory?: number;
	readonly error?: string;
}

/** A run of Evaluate Reranking Models, as the list of the earlier runs shows it. */
export interface IRerankRunSummary {
	readonly id: string;
	readonly started: number;
	readonly pollis: string;
	readonly models: readonly IRerankRunModel[];
	readonly questions: number;
	/** The passages found for each question, which each reranker puts in its order. */
	readonly found: number;
	/** The passages Ask Pollis gives: the first of them in that order. */
	readonly kept: number;
	/** The embedding model that found them; none for a run of a benchmark, whose documents BM25 finds. */
	readonly embedder: string;
	/** The retrieval benchmark whose queries were reranked, by Benchmark Embedding and Reranking Models, its id; none for a run of Evaluate Reranking Models. */
	readonly benchmark?: string;
}

/**
 * Where a reranker put the passage a question was made from, among all the passages found: its place, from 1, 0 when
 * it was not found, nothing when the index has no such passage; and the milliseconds the reranking of the question took.
 */
export interface IRerankRunFound {
	readonly question: number;
	readonly model: string;
	readonly place?: number;
	readonly ms?: number;
	/** A query of a retrieval benchmark: how well the reranker ranked the first documents, in place of `place`. */
	readonly ndcg?: number;
	readonly recall?: number;
	/** For the order of BM25: the share of the relevant documents among all those it found. */
	readonly among?: number;
}

/** A run of Evaluate Reranking Models, kept in `~/.pollis/ask/ModelEvaluations.duckdb`. */
export interface IRerankRun {
	readonly summary: IRerankRunSummary;
	readonly questions: readonly IAskPollisEvalItem[];
	readonly found: readonly IRerankRunFound[];
}

/** How the models of a run of Benchmark Answering Models answer: the examples shown first, worked answers or the answer alone, thinking, and the most tokens of an answer. */
export interface IBenchmarkSettings {
	readonly shots: number;
	readonly reasoning: boolean;
	readonly thinking: boolean;
	readonly maxTokens: number;
}

/** A model of a run of Benchmark Answering Models: its file or `hf:` value, its name and its size. */
export interface IBenchmarkModel {
	readonly value: string;
	readonly label: string;
	readonly size?: string;
}

/** A model's figures in a run of Benchmark Answering Models, as PollisBenchmarks.jl computes them (figures). */
export interface IBenchmarkFigures {
	readonly value: string;
	readonly label: string;
	readonly questions: number;
	readonly failed: number;
	readonly score: number | null;
	readonly half: number | null;
	readonly right: number;
	/** The probability that answers picked at random would get as many right or more; null for a benchmark without options, absent in a run kept before it was measured. */
	readonly byChance?: number | null;
	readonly strata: readonly { readonly name: string; readonly asked: number; readonly right: number }[];
	readonly unread: number;
	readonly cutOff: number;
	readonly firstTokenMs: number | null;
	readonly readingSpeed: number | null;
	readonly writingSpeed: number | null;
	readonly seconds: number | null;
	readonly writtenTokens: number | null;
	readonly memory: number | null;
	readonly error: string | null;
}

/**
 * A run of Benchmark Answering Models: as PollisBenchmarks.jl keeps it in ~/.pollis/benchmarks/runs/<id>.json while it goes, and as
 * ModelEvaluations.duckdb keeps it once it has ended.
 */
export interface IBenchmarkRun {
	readonly id: string;
	readonly started: number;
	/** When run_models! of PollisBenchmarks.jl ended it; absent for a run of the page, which the page ends. */
	readonly ended?: number;
	readonly pollis: string;
	readonly benchmark: string;
	/** The revision of the dataset on Hugging Face its questions came from. */
	readonly revision?: string;
	readonly settings: IBenchmarkSettings;
	readonly sample: {
		readonly seed: number;
		readonly allocation: string;
		readonly size: number;
		readonly strata: readonly { readonly name: string; readonly population: number; readonly size: number }[];
		readonly questions: readonly string[];
	};
	/** Each model, when it started and ended, the memory free before its server started and the least memory free while it answered. */
	readonly models: readonly (IBenchmarkModel & { readonly started?: number; readonly ended?: number; readonly freeBefore?: number; readonly lowestFree?: number; readonly error?: string })[];
	readonly figures?: readonly IBenchmarkFigures[];
}

/** An answer of a run of Benchmark Answering Models, as PollisBenchmarks.jl writes it in <id>.jsonl, with its timings as llama-server measures them. */
export interface IBenchmarkAnswer {
	readonly model: string;
	readonly id: string;
	readonly stratum: string;
	readonly extracted?: string | null;
	readonly correct?: boolean;
	readonly text?: string;
	readonly finish?: string;
	readonly error?: string;
	readonly seconds?: number;
	readonly promptTokens?: number;
	readonly writtenTokens?: number;
	readonly promptMs?: number;
	readonly readingSpeed?: number;
	readonly writingSpeed?: number;
	readonly tokenMs?: number;
}

/** The search of PollisDocuments, and the chat model's answer, in a process of their own (../node/askPollisMain.ts). */
export interface IAskPollisIndex {
	readonly onDidChat: Event<IAskPollisChatText>;
	/** What the index holds, PollisDocuments' or that of the file `database`, or nothing when there is none that can be read. */
	status(database?: string): Promise<IAskPollisIndexStatus | undefined>;
	/** The documents of the index `database` with their number of passages; nothing when there is no index. */
	indexedDocuments(database: string): Promise<readonly IAskPollisIndexedDocument[] | undefined>;
	/** The files of the indexes of the collections of Retrieval-Augmented Generation and of the Knowledge Base, in ~/.pollis/rag. */
	collectionFiles(): Promise<readonly string[]>;
	/** The scores of `passages` for `question` by the reranker of llama-server at `url`, its /rerank. */
	rerank(url: string, question: string, passages: readonly string[]): Promise<IAskPollisReranked>;
	/** The cosine similarity of the two texts of each of `pairs`, by the embedding model of llama-server at `url`, its /embeddings. */
	similarities(url: string, pairs: readonly (readonly [string, string])[]): Promise<readonly number[]>;
	/** The models an OpenAI-compatible endpoint at `url` lists at its /models, asked with `key` when it has one. */
	endpointModels(url: string, key?: string): Promise<IAskEndpointModels>;
	/** The first `count` passages of the document `file` in the index `database`, in their order. */
	documentPassages(database: string, file: string, count: number): Promise<readonly IAskPollisPassage[]>;
	search(request: IAskPollisIndexRequest): Promise<IAskPollisSearchResult>;
	/** Writes the answer, the text sent as it comes by `onDidChat`. */
	chat(request: IAskPollisChatRequest): Promise<IAskPollisChatEnd>;
	stop(id: string): Promise<void>;
	/** As IAskPollisService. */
	describeDatabase(path: string): Promise<string>;
	/** As IAskPollisService. */
	duckdbFunction(name: string): Promise<readonly IDuckDBFunctionKind[]>;
	/** `counts` passages of each topic spread over the documents, for Make Questions: one of each document in turn, long enough to ask about. */
	spread(counts: IAskTopicCounts): Promise<readonly IAskPollisPassage[]>;
	/**
	 * The passage each of `texts` is the text of or, when the documents have changed since, the passage that has the
	 * most of its words; nothing for a text no passage is like any more; nothing at all when there is no index.
	 */
	matches(texts: readonly string[]): Promise<readonly (IAskPassageMatch | undefined)[] | undefined>;
	/** The passages of the wiki `wikiFile` of a panel, as the Panel FAQ names it (`boot/assumptions.md`), in their order; none when the index does not hold it. */
	wikiPassages(wikiFile: string): Promise<readonly IAskPollisPassage[]>;
	/** The passages found before for each of `questions` with the search stamp `key`, nothing for a question not found with it. */
	foundBefore(key: string, questions: readonly string[]): Promise<readonly (readonly IAskPollisPassage[] | undefined)[]>;
	/** Keeps the passages `found` with the search stamp `key`, and forgets those found with any other. */
	keepFound(key: string, found: readonly IAskPollisFound[]): Promise<void>;
	/** Keeps a run, in place of the one of the same id. */
	saveRun(run: ICompareRun): Promise<void>;
	/** The runs kept, the latest first. */
	runs(): Promise<readonly ICompareRunSummary[]>;
	loadRun(id: string): Promise<ICompareRun | undefined>;
	deleteRun(id: string): Promise<void>;
	readonly onDidEmbed: Event<IEmbeddingProgress>;
	/** Embeds the passages of the index that embeddings.duckdb does not have with `request.model`, keeping each batch as it comes. */
	embedPassages(request: IEmbeddingRequest): Promise<IEmbeddingDone>;
	/** Searches the questions with the embeddings of `request.model` in embeddings.duckdb, as Ask Pollis would with it. */
	evaluateEmbedding(request: IEmbeddingEvaluation): Promise<IEmbeddingEvaluated>;
	/** The queries of the retrieval benchmark `benchmark`, from PollisBenchmarks.duckdb; nothing when it cannot be read. */
	retrievalQueries(benchmark: string): Promise<readonly IRetrievalQuery[] | undefined>;
	/** Embeds the documents of a retrieval benchmark that embeddings.duckdb does not have with `request.model`, as embedPassages those of the index. */
	embedRetrieval(request: IRetrievalEmbeddingRequest): Promise<IEmbeddingDone>;
	/** Searches the queries of a retrieval benchmark among its documents by meaning, with the embeddings of `request.model` in embeddings.duckdb. */
	evaluateRetrieval(request: IRetrievalEvaluation): Promise<IEmbeddingEvaluated>;
	/** Finds the documents of each query of a retrieval benchmark with BM25 and has the reranker at `request.url`, if any, put them in its order. */
	rerankRetrieval(request: IRetrievalRerankRequest): Promise<IRetrievalRerankDone>;
	/** Stops embedPassages, evaluateEmbedding and those of a retrieval benchmark at their next batch, question or query. */
	stopEmbedding(): Promise<void>;
	saveEmbeddingRun(run: IEmbeddingRun): Promise<void>;
	/** The runs of Evaluate Embedding Models, the latest first. */
	embeddingRuns(): Promise<readonly IEmbeddingRunSummary[]>;
	loadEmbeddingRun(id: string): Promise<IEmbeddingRun | undefined>;
	deleteEmbeddingRun(id: string): Promise<void>;
	saveRerankRun(run: IRerankRun): Promise<void>;
	/** The runs of Evaluate Reranking Models, the latest first. */
	rerankRuns(): Promise<readonly IRerankRunSummary[]>;
	loadRerankRun(id: string): Promise<IRerankRun | undefined>;
	deleteRerankRun(id: string): Promise<void>;
	/**
	 * Moves the runs `ids` of Benchmark Answering Models from ~/.pollis/benchmarks/runs into ModelEvaluations.duckdb, their files
	 * removed; without `ids`, every run there that has ended: one PollisBenchmarks.jl marked ended, or one whose files
	 * have not changed for a day.
	 */
	importBenchmarkRuns(ids?: readonly string[]): Promise<void>;
	/** The runs of Benchmark Answering Models in ModelEvaluations.duckdb, the latest first. */
	benchmarkRuns(): Promise<readonly IBenchmarkRun[]>;
	/**
	 * Keeps `record`, a model of automatic text recognition loaded in Explore > Automatic Text Transcription, in PollisATR.duckdb, its row
	 * replaced when the same weights (by the SHA-256 checksum of their file) were kept before, and gives every model kept
	 * of its kind, the one loaded last first. A record without a checksum is not kept.
	 */
	atrModels(record: IAtrModelRecord): Promise<readonly IAtrModelRecord[]>;
	/** The benchmarks of automatic text recognition, their leaderboards and metrics, as PollisATR.duckdb holds them (atrBenchmarks.ts). */
	atrBenchmarks(): Promise<IAtrBenchmarkTables>;
	/** Famous documents to transcribe and what the models Seshat.jl ports read on them, as PollisATR.duckdb holds them (famousDocuments.ts). */
	famousDocuments(): Promise<IFamousDocumentTables>;
	loadBenchmarkRun(id: string): Promise<IBenchmarkRun | undefined>;
	/** The answers of the run `id` of Benchmark Answering Models, in the order they were written. */
	loadBenchmarkAnswers(id: string): Promise<readonly IBenchmarkAnswer[]>;
	deleteBenchmarkRun(id: string): Promise<void>;
}

/** How an answer ended, and the model that wrote it. */
export interface IAskPollisAnswer extends IAskPollisChatEnd {
	readonly model: string;
	/** Set when a cloud model was chosen and there is no key for its provider. */
	readonly noKey?: IAskPollisCloudProvider;
}

/** A value of a model of automatic text recognition, as PollisATR keeps it. */
export type AtrValue = string | number | boolean | null;

/**
 * A model of automatic text recognition in one row, as Seshat's `model_record` describes it (its `record` in the file
 * that `write_model_summary` writes): its fields, by their names, and the settings of its training.
 */
export interface IAtrModelRecord {
	readonly model_type: 'recognition' | 'segmentation';
	readonly sha256: string | null;
	readonly hyper_params: Readonly<Record<string, AtrValue>> | null;
	readonly [field: string]: AtrValue | Readonly<Record<string, AtrValue>> | undefined;
}

/** A published model that Seshat.jl ports to Julia, its results checked against Kraken's. */
export interface IPortedModel {
	/** The SHA-256 checksum of its file, which PollisATR knows it by. */
	readonly sha256: string;
	readonly model_type: 'recognition' | 'segmentation';
	/** Its label in Seshat.jl, which a model fine-tuned from it names as its `base_model`. */
	readonly label: string;
	readonly name: string;
	/** The choice of Step 3.1 or 4.1 of the Transcribe a Document panel that loads it, when the panel offers it. */
	readonly choice?: string;
	/** Whether it finds the regions of a page, not its lines, as a layout analysis model. */
	readonly regions?: boolean;
}

/**
 * The published models that Seshat.jl ports to Julia, which PollisATR holds from the first, marked `ported`, so that the
 * Transcribe a Document panel offers them before they are downloaded; a model fine-tuned by Seshat.jl from one of them is
 * ported too.
 */
export const PORTED_MODELS: readonly IPortedModel[] = [
	{ sha256: 'a3ccc7309fe8df62d1cbd372706edc73db6a2a32806e3758522ed8528a734073', model_type: 'segmentation', label: 'default-segmentation', name: 'BLLA', choice: 'default' },
	{ sha256: '227d10f15a936c2492105b7796a6152647c742f248af117856f417008eadbc9c', model_type: 'recognition', label: 'catmus-medieval-1.6.2', name: 'CATMuS Medieval 1.6.2', choice: 'catmus' },
	{ sha256: '15313b51ace64cbfa81f8f6ef25ad64f04e5a6fb7f7823e67b107527bc081ac9', model_type: 'recognition', label: 'pp-ocrv6-medium', name: 'PP-OCRv6 [Medium]', choice: 'ppocr' },
	{ sha256: '1ed39e732b26ccdd0f14b9abd3edc66c4b04a02e3d827d7f9e96a7fe7b585b64', model_type: 'recognition', label: 'catmus-print-large', name: 'CATMuS-Print [Large]', choice: 'catmusPrint' },
	// A model of several files, its three ONNX networks and its list of characters, known by the checksum of their checksums (Seshat.jl's folder_sha256)
	{ sha256: 'e77f7ea5bd700e598ff67c4da8017491252b3961399b052d872d3302ccec5673', model_type: 'recognition', label: 'ndlocr-lite-2', name: 'NDLOCR-Lite', choice: 'ndlocr' },
	// NDLkotenOCR-Lite's layout model, an RTMDet network in one ONNX file, and its recognition model, a PARSeq network and its list of characters
	{ sha256: 'f46267754d406431f6e035f9e20b8552af8ff1ab5ca13bcac8f4b1abbd02090c', model_type: 'segmentation', label: 'ndlkotenocr-lite-layout', name: 'NDLkotenOCR-Lite Layout', choice: 'ndlkoten' },
	{ sha256: '04d57bf8acbee6131d8c25fff414e792b283011f49c9dfd7a9a23399b95c1144', model_type: 'recognition', label: 'ndlkotenocr-lite', name: 'NDLkotenOCR-Lite', choice: 'ndlkoten' },
	// PaddlePaddle's PP-OCRv6, its detection and recognition models, each a folder known by the checksum of its model.safetensors (Seshat.jl's folder_sha256)
	{ sha256: 'bd393266c02e1a680b1b34c301d5d0d81e6290440b7f8ab0f5d5032276b17eb1', model_type: 'segmentation', label: 'pp-ocrv6-medium-det', name: 'PP-OCRv6_medium_det', choice: 'paddle' },
	{ sha256: '5f43c16f2a684b1d2284662178bdb604febd3d6bfdb5ca73828d08d0f7c0c3e9', model_type: 'recognition', label: 'pp-ocrv6-medium-rec', name: 'PP-OCRv6_medium_rec', choice: 'paddleocr' },
	// PaddlePaddle's mobile recognition models of PP-OCRv5 of one script each, each a folder known by the checksum of its model.safetensors
	{ sha256: '7c27e77aa17d5027d7b2705fda120a63573e01f46139eaa94d04abb0158468f7', model_type: 'recognition', label: 'ppocrv5-devanagari', name: 'devanagari_PP-OCRv5_mobile_rec', choice: 'ppocrv5Devanagari' },
	{ sha256: 'aead64f31f8772532573ee2452d59050cc6b4902b5d18ba99a2679f3afbf8a23', model_type: 'recognition', label: 'ppocrv5-thai', name: 'th_PP-OCRv5_mobile_rec', choice: 'ppocrv5Thai' },
	{ sha256: '8981a7984ba6f62f83c19e244cf4123318d777c3d13256d1c20f5b9618f7aa6f', model_type: 'recognition', label: 'ppocrv5-telugu', name: 'te_PP-OCRv5_mobile_rec', choice: 'ppocrv5Telugu' },
	{ sha256: 'f4bf5157774957d9cb62686fa56164993d817bcfe2309c2e5587ff79aea6dfb4', model_type: 'recognition', label: 'ppocrv5-tamil', name: 'ta_PP-OCRv5_mobile_rec', choice: 'ppocrv5Tamil' },
	{ sha256: 'd636a01a66c6efd9f344865fd43111f8d12098131e4d416c6c7488e1022fb162', model_type: 'recognition', label: 'ppocrv5-korean', name: 'korean_PP-OCRv5_mobile_rec', choice: 'ppocrv5Korean' },
	// KoHandOCR, PP-OCRv5_server_rec fine-tuned for Korean handwriting, in PaddlePaddle's own format: a folder known by the checksum of its inference.pdiparams
	{ sha256: '50eae963fc8d4c1b8818214ef892f06f35f81f00b60e65ae8d1852e1c255d6e5', model_type: 'recognition', label: 'kohandocr', name: 'KoHandOCR', choice: 'kohandocr' },
	// korean-handwriting-rec, korean_PP-OCRv5_mobile_rec fine-tuned for Korean handwriting, as an ONNX file: a folder known by the checksum of its inference.onnx
	{ sha256: '30b50029ba534c22ee34b4a250f7cd79b6a74ff1439e6487835520710fbb314b', model_type: 'recognition', label: 'korean-handwriting-rec', name: 'korean-handwriting-rec', choice: 'koreanHandwriting' },
	// PP-OCRv6 Medium Cyrillic, PP-OCRv6_medium_rec trained by Metrika Labs for Cyrillic, in PaddlePaddle's own format: a folder known by the checksum of its inference.pdiparams
	{ sha256: 'b10372a208371b2555144e5c0d7e46334b505c4a7306e3a5e3d1be7f2330c33a', model_type: 'recognition', label: 'ppocrv6-cyrillic', name: 'PP-OCRv6 Medium Cyrillic', choice: 'ppocrv6Cyrillic' },
	// PaddlePaddle's PP-DocLayoutV4, the layout model of PaddleOCR-VL-1.8, which finds regions, not lines: a folder known by the checksum of its model.safetensors
	{ sha256: '93a2f6c7a0bdfe5c1d362d8494f042529fe62418967adeaa9126450a48cc38ee', model_type: 'segmentation', label: 'pp-doclayoutv4', name: 'PP-DocLayoutV4', choice: 'doclayout', regions: true },
	// TRIDIS v2, a TrOCR model of medieval manuscripts: a folder known by the checksum of its model.safetensors
	{ sha256: '196c0a4bc191f97255ae6e167aff40d9597d20588fa41f6dbc2ef224687013f1', model_type: 'recognition', label: 'tridis-v2', name: 'TRIDIS v2', choice: 'tridis' },
	// TrOCR Medieval Base, a TrOCR model of medieval manuscripts: a folder known by the checksum of its model.safetensors
	{ sha256: 'ef783a34b2952c18d421ae17688cb70a652b2bb91ac8e5d5d51efff1a7111609', model_type: 'recognition', label: 'trocr-medieval-base', name: 'TrOCR Medieval Base', choice: 'trocrMedieval' },
	// ru-trocr-1700s, a TrOCR model of 18th-century Russian civil type: a folder known by the checksum of its model.safetensors
	{ sha256: '52176226bbe849befe48a03f5111332fd6d12de50186084c02796d7dbe1bd0bd', model_type: 'recognition', label: 'ru-trocr-1700s', name: 'ru-trocr-1700s', choice: 'ruTrocr' },
	// cyrillic-htr-model, the National Archives of Finland's TrOCR model of Russian handwriting: a folder known by the checksum of its pytorch_model.bin
	{ sha256: '72daef5445ae1588d320793dc00b2a14f7f7f4ea1852e75820343629166af58e', model_type: 'recognition', label: 'cyrillic-htr-model', name: 'cyrillic-htr-model', choice: 'cyrillicHtr' },
	// cyrillic-large-handwritten, the National Archives of Finland's model of Russian handwriting, of a DINOv2 encoder and a RoBERTa decoder: a folder known by the checksum of its model.safetensors
	{ sha256: 'b90967859aaad80491df4001209adf9a269ca1744a9134c20f3e0182e453da67', model_type: 'recognition', label: 'cyrillic-large-handwritten', name: 'cyrillic-large-handwritten', choice: 'cyrillicLarge' },
	// PaddlePaddle's PaddleOCR-VL-1.8, a vision-language model of documents: a folder known by the checksum of its model.safetensors
	{ sha256: 'f81de9c1db9fa5efcc0e7b330ae139303293706c071bbaeea2b0e8cd21c66b61', model_type: 'recognition', label: 'paddleocr-vl-1.8', name: 'PaddleOCR-VL-1.8', choice: 'paddleocrVl' },
	// Teklia's PyLaia models: each a folder known by the checksum of its weights.ckpt (Seshat.jl's folder_sha256)
	{ sha256: 'd11c5c5b6b01a8a45ab48f5433e6f86a5266b8c55fc82c68ac05cd3fe2f9c2a7', model_type: 'recognition', label: 'pylaia-himanis-weights', name: 'Himanis / HOME-Alcar', choice: 'himanis' },
	{ sha256: '263563dfd71bce1b6e42156a8f9b70dc09795f585a28c4d098d17952f4b76225', model_type: 'recognition', label: 'pylaia-newseye-austrian-weights', name: 'NewsEye Austrian', choice: 'newseye' },
	{ sha256: '8dd0dc7e9d4a81a8fb46000d04e37b9f24ad7eafa63dda92ee105e5b649b0e03', model_type: 'recognition', label: 'pylaia-casia-hwdb2-weights', name: 'CASIA-HWDB2', choice: 'casia' },
	// allow-any-unicode-next-line
	// Daniel Stökl Ben Ezra's models of medieval Hebrew manuscripts: BiblIA_01, which reads lines, and BiblIAlong02, which finds their toplines
	{ sha256: 'bb48c481d8c46b41465920482e253dc990163405c584d24700cfb0d9b4ca9147', model_type: 'recognition', label: 'biblia-01', name: 'BiblIA_01', choice: 'biblia' },
	{ sha256: 'b8d5cd0da405ab86a202352015da7a306abde6f007deadb9a94f21cd10d86a99', model_type: 'segmentation', label: 'biblialong02', name: 'BiblIAlong02', choice: 'biblialong02' },
	// Models of Church Slavonic manuscripts: Generic Old Cyrillic, which Kraken runs, and Achim Rabus's CRNN, a folder known by
	// the checksum of its best_model.pt
	{ sha256: 'b7f5093da27b559dde74556badc31e5ac9888c4e0075e4700e6f450f2bead690', model_type: 'recognition', label: 'generic-old-cyrillic', name: 'Generic Old Cyrillic', choice: 'oldCyrillic' },
	{ sha256: '929feb8ae61fda9b411c2d5a2d7c00fd8e0ef8f3889a45d4a57d5ea46aeeb091', model_type: 'recognition', label: 'crnn-ctc-church-slavonic', name: 'crnn-ctc-church-slavonic', choice: 'crnnChurchSlavonic' },
	// Benjamin Kiessling's base model of printed Arabic, trained on OpenITI's arabic_print_data
	{ sha256: '673064a58bde5bb0d5dbbe72c9e4c14cfba97065e8145ea982d64576fe7f89e1', model_type: 'recognition', label: 'openiti-printed-arabic', name: 'OpenITI Printed Arabic', choice: 'openitiArabic' },
];

/** The command that keeps a model of automatic text recognition in PollisATR and gives the models kept of its kind (`IAskPollisService.atrModels`). */
export const ATR_MODELS_COMMAND_ID = '_pollis.atr.models';

export const IAskPollisService = createDecorator<IAskPollisService>('askPollisService');

/**
 * Finds the passages of Pollis' documents that answer a question: by its words (BM25) and by its meaning (the
 * embedding model, which it starts through the Julia extension), merged by reciprocal rank fusion.
 */
export interface IAskPollisService {
	readonly _serviceBrand: undefined;
	/** Every collection of the index, for a Search In before any question; none before the first index. */
	collections(): Promise<readonly string[]>;
	search(request: IAskPollisSearchRequest): Promise<IAskPollisSearchResult>;
	/** What the index of a collection of Retrieval-Augmented Generation holds, as IAskPollisIndex. */
	collectionStatus(file: string): Promise<IAskPollisIndexStatus | undefined>;
	/** The indexes built of the collections of Retrieval-Augmented Generation and of the Knowledge Base, by their names, for a Search In. */
	collectionIndexes(): Promise<readonly IAskPollisNamedIndex[]>;
	indexedDocuments(file: string): Promise<readonly IAskPollisIndexedDocument[] | undefined>;
	documentPassages(file: string, document: string, count: number): Promise<readonly IAskPollisPassage[]>;
	/** Scores each of `passages` for `question` with the reranker `model`, a GGUF file, which it starts through the Julia extension. */
	rerank(model: string, question: string, passages: readonly IAskPollisPassage[]): Promise<IAskPollisReranked>;
	/** Stops the embedding model of the search, if it runs, so that its memory is free; the next search starts it again. Resolves once it has stopped. */
	stopSearchModel(): Promise<void>;
	/**
	 * The cosine similarity of the two texts of each of `pairs` by the embedding model of the search, which it starts
	 * through the Julia extension; nothing when that model cannot start, or has not embedded the index.
	 */
	similarities(pairs: readonly (readonly [string, string])[]): Promise<readonly number[] | undefined>;
	/** As IAskPollisIndex: the models of the OpenAI-compatible endpoint at `url`, asked with `key` when it has one. */
	endpointModels(url: string, key?: string): Promise<IAskEndpointModels>;
	/**
	 * What a search by meaning and words depends on now: the index, its build time, the embedding model, its query
	 * prefix, the number of passages and Pollis' version; nothing when a question would be searched by its words only.
	 * Evaluate Answering Models reuses the passages found with the same stamp (foundBefore, keepFound), so that the embedding
	 * model need not load and every run gets the same passages.
	 */
	searchStamp(): Promise<IAskPollisSearchStamp | undefined>;
	/** The passages found before for each of `questions` with the search stamp `key`, in `~/.pollis/ask/ModelEvaluations.duckdb`. */
	foundBefore(key: string, questions: readonly string[]): Promise<readonly (readonly IAskPollisPassage[] | undefined)[]>;
	keepFound(key: string, found: readonly IAskPollisFound[]): Promise<void>;
	/**
	 * Has the model of pollis.ask.answerWith answer `question` from `passages`, after `turns`: on this computer the
	 * chat model of pollis.ask.chatModel, started through the Julia extension, downloaded the first time; or a cloud
	 * model, with the key of its provider. `onText` is given the answer so far as it comes. Evaluate Answering Models gives
	 * `answerWith`, a cloud model's id or `local:` and a local model's file, in place of the setting; what is attached to
	 * the question, the `attachments`, of which a model of this computer is not sent the images; a question asked of a
	 * collection of Retrieval-Augmented Generation, its name, the `collection`.
	 */
	answer(turns: readonly IAskPollisTurn[], question: string, passages: readonly IAskPollisPassage[], onText: (text: string) => void, token: CancellationToken, answerWith?: string, attachments?: readonly IAskPollisAttachment[], collection?: string): Promise<IAskPollisAnswer>;
	/**
	 * Has the model `model` write the reply to `messages`, `onText` given the reply so far as it comes: a cloud model (its
	 * key from Secret Storage), a model of an endpoint, or a model of this computer (a value of pollis.ask.chatModel: an
	 * `hf:` file of ~/.pollis/models, or a path, with or without the local prefix), started through the Julia extension.
	 * The translations of Check and Correct a Transcription, and the shortened text of the slides of a panel.
	 */
	converse(model: string, messages: readonly IAskPollisMessage[], onText: (text: string) => void, token: CancellationToken): Promise<IAskPollisAnswer>;
	/** The tables and views of the DuckDB database at `path`, with their columns, as an attachment gives them; it is opened read-only and no view is run. */
	describeDatabase(path: string): Promise<string>;
	/** The help of the DuckDB function `name`, whatever its case, from DuckDB's own catalogue, as help?> in duckdb> shows it: none when DuckDB has no function of that name. */
	duckdbFunction(name: string): Promise<readonly IDuckDBFunctionKind[]>;
	/** `counts` passages of each topic spread over the documents, for the questions of a test set. */
	spread(counts: IAskTopicCounts): Promise<readonly IAskPollisPassage[]>;
	/**
	 * The passage each of `texts` is the text of or, when the documents have changed since, the passage that has the
	 * most of its words; nothing for a text no passage is like any more; nothing at all when there is no index.
	 */
	matches(texts: readonly string[]): Promise<readonly (IAskPassageMatch | undefined)[] | undefined>;
	/** The passages of the wiki `wikiFile` of a panel, as the Panel FAQ names it (`boot/assumptions.md`), in their order; none when the index does not hold it. */
	wikiPassages(wikiFile: string): Promise<readonly IAskPollisPassage[]>;
	/** The runs of Evaluate Answering Models, in `~/.pollis/ask/ModelEvaluations.duckdb`. */
	saveRun(run: ICompareRun): Promise<void>;
	runs(): Promise<readonly ICompareRunSummary[]>;
	loadRun(id: string): Promise<ICompareRun | undefined>;
	deleteRun(id: string): Promise<void>;
	/** Evaluate Embedding Models: as IAskPollisIndex, the server of each model started by the caller. */
	readonly onDidEmbed: Event<IEmbeddingProgress>;
	embedPassages(request: IEmbeddingRequest): Promise<IEmbeddingDone>;
	evaluateEmbedding(request: IEmbeddingEvaluation): Promise<IEmbeddingEvaluated>;
	/** The retrieval benchmarks of PollisBenchmarks.duckdb, for Benchmark Embedding and Reranking Models: as IAskPollisIndex. */
	retrievalQueries(benchmark: string): Promise<readonly IRetrievalQuery[] | undefined>;
	embedRetrieval(request: IRetrievalEmbeddingRequest): Promise<IEmbeddingDone>;
	evaluateRetrieval(request: IRetrievalEvaluation): Promise<IEmbeddingEvaluated>;
	rerankRetrieval(request: IRetrievalRerankRequest): Promise<IRetrievalRerankDone>;
	stopEmbedding(): Promise<void>;
	saveEmbeddingRun(run: IEmbeddingRun): Promise<void>;
	embeddingRuns(): Promise<readonly IEmbeddingRunSummary[]>;
	loadEmbeddingRun(id: string): Promise<IEmbeddingRun | undefined>;
	deleteEmbeddingRun(id: string): Promise<void>;
	/** The runs of Evaluate Reranking Models, in `~/.pollis/ask/ModelEvaluations.duckdb`. */
	saveRerankRun(run: IRerankRun): Promise<void>;
	rerankRuns(): Promise<readonly IRerankRunSummary[]>;
	loadRerankRun(id: string): Promise<IRerankRun | undefined>;
	deleteRerankRun(id: string): Promise<void>;
	/** The models of automatic text recognition, as IAskPollisService. */
	atrModels(record: IAtrModelRecord): Promise<readonly IAtrModelRecord[]>;
	/** The benchmarks of automatic text recognition, as IAskPollisService. */
	atrBenchmarks(): Promise<IAtrBenchmarkTables>;
	/** Famous documents to transcribe and their readings, as IAskPollisService. */
	famousDocuments(): Promise<IFamousDocumentTables>;
	/** The runs of Benchmark Answering Models, as IAskPollisIndex. */
	importBenchmarkRuns(ids?: readonly string[]): Promise<void>;
	benchmarkRuns(): Promise<readonly IBenchmarkRun[]>;
	loadBenchmarkRun(id: string): Promise<IBenchmarkRun | undefined>;
	loadBenchmarkAnswers(id: string): Promise<readonly IBenchmarkAnswer[]>;
	deleteBenchmarkRun(id: string): Promise<void>;
}
