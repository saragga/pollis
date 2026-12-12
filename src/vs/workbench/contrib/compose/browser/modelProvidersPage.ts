/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { URI } from '../../../../base/common/uri.js';
import { generateUuid } from '../../../../base/common/uuid.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ConfigurationScope, Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { ISecretStorageService } from '../../../../platform/secrets/common/secrets.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { MODELPROVIDERS_METADATA } from '../../model/browser/webviews/modelProviders.data.js';
import { buildWebviewHtml } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { ASK_CHAT_MODEL, ASK_CLOUD_PROVIDERS, ASK_LOCAL_PREFIX, AskCloudProvider, IAskPollisService, MODELS_INSTALLED_COMMAND_ID } from '../common/askPollis.js';
import { endpointBaseUrl, endpointSecretKey, IModelEndpoint, MODEL_ENDPOINTS_SETTING, MODEL_PROVIDERS_COMMAND_ID, modelEndpoints } from '../common/modelProviders.js';
import { askModels } from './askPollisPage.js';
import { askModelName } from './askPollisWebview.js';
import { compareCss } from './compareShared.js';
import { MODEL_ROUTING_COMMAND_ID } from './modelRouting.js';

// Accounts > Configure Model Providers, in the Minimal style of the scaffold: one place for the providers of the models
// Pollis uses. Cloud Providers: the keys of Anthropic, Google and OpenAI, in the Secret Storage entries Ask Pollis,
// Set Active Models, Evaluate Answering Models and the agents read, so a key set here is set for all of them.
// OpenAI-Compatible Endpoints: servers that answer the OpenAI API (vLLM, LM Studio, Ollama, a llama-server on another
// computer), kept in MODEL_ENDPOINTS_SETTING with the models their /models lists, their keys in Secret Storage. This
// Computer: the model Ask Pollis answers with and the chat model of llama.cpp, chosen in Set Active Models.

type ProvidersMessage =
	| { readonly command: 'ready' }
	| { readonly command: 'setKey'; readonly provider: string }
	| { readonly command: 'removeKey'; readonly provider: string }
	| { readonly command: 'getKey'; readonly provider: string }
	| { readonly command: 'addEndpoint'; readonly name: string; readonly url: string }
	| { readonly command: 'removeEndpoint'; readonly id: string }
	| { readonly command: 'setEndpointKey'; readonly id: string }
	| { readonly command: 'removeEndpointKey'; readonly id: string }
	| { readonly command: 'refreshModels'; readonly id: string }
	| { readonly command: 'addModel'; readonly id: string; readonly model: string }
	| { readonly command: 'removeModel'; readonly id: string; readonly model: string }
	| { readonly command: 'modelsInstalled' }
	| { readonly command: 'modelRouting' };

/** Where each cloud provider gives out its keys. */
const KEY_PAGES: { readonly [provider in AskCloudProvider]: string } = {
	anthropic: 'https://console.anthropic.com/settings/keys',
	google: 'https://aistudio.google.com/apikey',
	openai: 'https://platform.openai.com/api-keys',
};

const CLOUD_PROVIDERS = Object.keys(ASK_CLOUD_PROVIDERS) as AskCloudProvider[];

function isCloudProvider(provider: string): provider is AskCloudProvider {
	return (CLOUD_PROVIDERS as string[]).includes(provider);
}

/** Whether `url` is an address of http or https, as an endpoint's base address must be. */
function isEndpointUrl(url: string): boolean {
	try {
		const parsed = new URL(url);
		return parsed.protocol === 'http:' || parsed.protocol === 'https:';
	} catch {
		return false;
	}
}

/** The open page, so a second request shows it again. */
let openPage: WebviewInput | undefined;

/** Opens the Configure Model Providers page, or shows it again when it is open. */
async function openModelProvidersPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const configurationService = accessor.get(IConfigurationService);
	const secretStorageService = accessor.get(ISecretStorageService);
	const quickInputService = accessor.get(IQuickInputService);
	const askPollisService = accessor.get(IAskPollisService);
	const fileService = accessor.get(IFileService);
	const commandService = accessor.get(ICommandService);
	const hostService = accessor.get(IHostService);
	const openerService = accessor.get(IOpenerService);
	const editorService = accessor.get(IEditorService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('modelProviders.title', "Configure Model Providers");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.modelProviders',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	webviewInput.webview.setHtml(pageHtml());
	openPage = webviewInput;

	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'modelProviders', title, MODELPROVIDERS_METADATA.modelProviders, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));

	// What the last Refresh Models of each endpoint could not read, and which endpoints are being read now
	const refreshErrors = new Map<string, string>();
	const refreshing = new Set<string>();

	const sendState = async () => {
		const endpoints = modelEndpoints(configurationService);
		const models = await askModels(commandService, configurationService);
		const cloud = await Promise.all(CLOUD_PROVIDERS.map(async provider => ({
			id: provider,
			label: ASK_CLOUD_PROVIDERS[provider].label,
			envVar: ASK_CLOUD_PROVIDERS[provider].envVar,
			hasKey: !!(await secretStorageService.get(ASK_CLOUD_PROVIDERS[provider].secretKey)),
		})));
		const listed = await Promise.all(endpoints.map(async endpoint => ({
			...endpoint,
			hasKey: !!(await secretStorageService.get(endpointSecretKey(endpoint.id))),
			error: refreshErrors.get(endpoint.id),
			refreshing: refreshing.has(endpoint.id),
		})));
		// The chat model of pollis.ask.chatModel, as the menu of Set Active Models names it, even when it is not downloaded yet
		const setting = askModelName(configurationService.getValue<string>('pollis.ask.chatModel')?.trim() || ASK_CHAT_MODEL);
		const chatModel = models.local.find(model => askModelName(model.value.slice(ASK_LOCAL_PREFIX.length)) === setting);
		webviewInput.webview.postMessage({
			command: 'state',
			cloud,
			endpoints: listed,
			answering: { model: models.model, provider: models.provider },
			chatModel: chatModel ? (chatModel.detail ? `${chatModel.label} (${chatModel.detail})` : chatModel.label) : setting,
		});
	};

	const saveEndpoints = (endpoints: readonly IModelEndpoint[]) =>
		configurationService.updateValue(MODEL_ENDPOINTS_SETTING, endpoints.map(endpoint => ({ ...endpoint, models: [...endpoint.models] })), ConfigurationTarget.USER);

	const updateEndpoint = async (id: string, change: (endpoint: IModelEndpoint) => IModelEndpoint) => {
		const endpoints = modelEndpoints(configurationService);
		if (endpoints.some(endpoint => endpoint.id === id)) {
			await saveEndpoints(endpoints.map(endpoint => endpoint.id === id ? change(endpoint) : endpoint));
		}
	};

	/** Asks for a key, masked; resolves to nothing when the question is cancelled or left empty. */
	const askKey = async (name: string, envVar: string | undefined): Promise<string | undefined> => {
		const value = await quickInputService.input({
			password: true,
			ignoreFocusLost: true,
			prompt: localize('modelProviders.keyPrompt', "Enter the API key of {0}: it is kept in VS Code Secret Storage", name),
			placeHolder: envVar,
		});
		return value?.trim() || undefined;
	};

	/** Reads the models the endpoint lists at /models; a list read replaces the one saved. */
	const refreshModels = async (id: string) => {
		const endpoint = modelEndpoints(configurationService).find(candidate => candidate.id === id);
		if (!endpoint || refreshing.has(id)) {
			return;
		}
		refreshing.add(id);
		refreshErrors.delete(id);
		await sendState();
		try {
			const key = await secretStorageService.get(endpointSecretKey(id));
			const result = await askPollisService.endpointModels(endpoint.url, key);
			if (result.models?.length) {
				await updateEndpoint(id, current => ({ ...current, models: result.models! }));
			} else {
				refreshErrors.set(id, result.error ?? localize('modelProviders.noModelsListed', "The endpoint lists no models."));
			}
		} catch (error) {
			refreshErrors.set(id, error instanceof Error ? error.message : String(error));
		} finally {
			refreshing.delete(id);
			await sendState();
		}
	};

	// The keys may be set elsewhere, as in Ask Pollis, and the models downloaded or chosen in Set Active Models
	disposables.add(secretStorageService.onDidChangeSecret(key => {
		if (key.startsWith('pollis.apiKey.')) {
			sendState();
		}
	}));
	disposables.add(configurationService.onDidChangeConfiguration(e => {
		if (e.affectsConfiguration(MODEL_ENDPOINTS_SETTING) || e.affectsConfiguration('pollis.ask.answerWith') || e.affectsConfiguration('pollis.ask.chatModel')) {
			sendState();
		}
	}));
	disposables.add(hostService.onDidChangeFocus(focused => {
		if (focused) {
			sendState();
		}
	}));
	disposables.add(webviewInput.webview.onMessage(async (e: { message: ProvidersMessage }) => {
		const message = e.message;
		if (message.command === 'ready') {
			sendState();
		} else if (message.command === 'setKey' && isCloudProvider(message.provider)) {
			const provider = ASK_CLOUD_PROVIDERS[message.provider];
			const key = await askKey(provider.label, provider.envVar);
			if (key) {
				await secretStorageService.set(provider.secretKey, key);
			}
		} else if (message.command === 'removeKey' && isCloudProvider(message.provider)) {
			await secretStorageService.delete(ASK_CLOUD_PROVIDERS[message.provider].secretKey);
		} else if (message.command === 'getKey' && isCloudProvider(message.provider)) {
			openerService.open(URI.parse(KEY_PAGES[message.provider]));
		} else if (message.command === 'addEndpoint') {
			const url = endpointBaseUrl(message.url);
			if (!isEndpointUrl(url)) {
				notificationService.warn(localize('modelProviders.badUrl', "The base address of an endpoint starts with http:// or https://, as http://localhost:11434/v1."));
				return;
			}
			const id = generateUuid();
			await saveEndpoints([...modelEndpoints(configurationService), { id, name: message.name.trim() || url, url, models: [] }]);
			await refreshModels(id);
		} else if (message.command === 'removeEndpoint') {
			await saveEndpoints(modelEndpoints(configurationService).filter(endpoint => endpoint.id !== message.id));
			await secretStorageService.delete(endpointSecretKey(message.id));
			refreshErrors.delete(message.id);
		} else if (message.command === 'setEndpointKey') {
			const endpoint = modelEndpoints(configurationService).find(candidate => candidate.id === message.id);
			const key = endpoint && await askKey(endpoint.name, undefined);
			if (endpoint && key) {
				await secretStorageService.set(endpointSecretKey(endpoint.id), key);
				await refreshModels(endpoint.id);
			}
		} else if (message.command === 'removeEndpointKey') {
			await secretStorageService.delete(endpointSecretKey(message.id));
		} else if (message.command === 'refreshModels') {
			await refreshModels(message.id);
		} else if (message.command === 'addModel') {
			const model = message.model.trim();
			if (model) {
				await updateEndpoint(message.id, endpoint => endpoint.models.includes(model) ? endpoint : { ...endpoint, models: [...endpoint.models, model] });
			}
		} else if (message.command === 'removeModel') {
			await updateEndpoint(message.id, endpoint => ({ ...endpoint, models: endpoint.models.filter(model => model !== message.model) }));
		} else if (message.command === 'modelsInstalled') {
			commandService.executeCommand(MODELS_INSTALLED_COMMAND_ID);
		} else if (message.command === 'modelRouting') {
			commandService.executeCommand(MODEL_ROUTING_COMMAND_ID);
		}
	}));
}

/** The page: its texts come from here, the providers, endpoints and models from the `state` message. */
function pageHtml(): string {
	const text = {
		title: localize('modelProviders.title', "Configure Model Providers"),
		intro: localize('modelProviders.intro', "The providers of the models Pollis answers, writes and runs agents with: the cloud providers, with your own keys; OpenAI-compatible endpoints, servers of your own or of your institution; and this computer, with llama.cpp. The keys are kept in VS Code Secret Storage, never in the settings, and every page of Pollis reads them from there."),
		cloudTitle: localize('modelProviders.cloudTitle', "Cloud Providers"),
		cloudIntro: localize('modelProviders.cloudIntro', "A key set here is the key of Ask Pollis, Set Active Models, Evaluate Answering Models and the coding agents that run on cloud models. Each provider bills the use of its key."),
		provider: localize('modelProviders.provider', "Provider"),
		variable: localize('modelProviders.variable', "Variable"),
		key: localize('modelProviders.key', "Key"),
		keySet: localize('modelProviders.keySet', "Set"),
		keyNotSet: localize('modelProviders.keyNotSet', "Not set"),
		noKey: localize('modelProviders.noKey', "None"),
		setKey: localize('modelProviders.setKey', "Set Key"),
		changeKey: localize('modelProviders.changeKey', "Change Key"),
		removeKey: localize('modelProviders.removeKey', "Remove Key"),
		getKey: localize('modelProviders.getKey', "Get a Key"),
		endpointsTitle: localize('modelProviders.endpointsTitle', "OpenAI-Compatible Endpoints"),
		endpointsIntro: localize('modelProviders.endpointsIntro', "A server that answers the OpenAI API, such as vLLM, LM Studio, Ollama or llama.cpp on another computer. Its models answer in Ask Pollis and RAG, and in Evaluate Answering Models, and run OpenCode and Codex in Model Tasks and Routing. Refresh Models reads the models the endpoint lists; when it lists none, type a model's name."),
		name: localize('modelProviders.name', "Name"),
		baseUrl: localize('modelProviders.baseUrl', "Base Address"),
		models: localize('modelProviders.models', "Models"),
		noEndpoints: localize('modelProviders.noEndpoints', "No endpoint yet."),
		noModels: localize('modelProviders.noModels', "No models yet."),
		reading: localize('modelProviders.reading', "Reading the models..."),
		readError: localize('modelProviders.readError', "The models could not be read: {0}"),
		refreshModels: localize('modelProviders.refreshModels', "Refresh Models"),
		removeEndpoint: localize('modelProviders.removeEndpoint', "Remove Endpoint"),
		modelPlaceholder: localize('modelProviders.modelPlaceholder', "A model's name"),
		addModel: localize('modelProviders.addModel', "Add Model"),
		removeModel: localize('modelProviders.removeModel', "Remove {0}"),
		namePlaceholder: localize('modelProviders.namePlaceholder', "Name, as Lab Server"),
		urlPlaceholder: localize('modelProviders.urlPlaceholder', "Base address, as http://localhost:11434/v1"),
		addEndpoint: localize('modelProviders.addEndpoint', "Add Endpoint"),
		localTitle: localize('modelProviders.localTitle', "This Computer"),
		localIntro: localize('modelProviders.localIntro', "The local models run with the {0} that comes with Pollis: free, and nothing leaves the computer.", '<span class="yellow">llama.cpp</span>'),
		answersWith: localize('modelProviders.answersWith', "Ask Pollis answers with"),
		chatModel: localize('modelProviders.chatModel', "Chat model of this computer"),
		thisComputer: localize('modelProviders.thisComputer', "this computer"),
		modelOf: localize('modelProviders.modelOf', "{0} ({1})"),
		modelsInstalled: localize('modelProviders.modelsInstalled', "Set Active Models"),
		modelRouting: localize('modelProviders.modelRouting', "Model Tasks and Routing"),
		localHint: localize('modelProviders.localHint', "The answering model, of this computer, a cloud provider or an endpoint, is chosen in"),
		routingHint: localize('modelProviders.routingHint', "and the models of the coding agents in"),
	};
	return buildWebviewHtml({
		title: text.title,
		omitPoweredBy: !MODELPROVIDERS_METADATA.modelProviders.packages.length,
		introHtml: text.intro,
		extraCss: `${compareCss}
		.container { max-width: 1100px; }
		.modelProvidersPage h2 { font-size: 16px; font-weight: 600; margin: 28px 0 4px 0; }
		.modelProvidersPage .hint { color: var(--vscode-descriptionForeground); margin: 8px 0 10px 0; line-height: 1.4; max-width: 900px; }
		.modelProvidersPage code { font-family: var(--vscode-editor-font-family); font-size: 12px; background: var(--vscode-textPreformat-background); border-radius: 3px; padding: 0 3px; }
		/* llama.cpp and the variables of the keys, in the yellow of the menu paths */
		.modelProvidersPage code, .modelProvidersPage .yellow { color: #e8a33d; }
		body.vscode-light .modelProvidersPage code, body.vscode-light .modelProvidersPage .yellow { color: #a8650d; }
		.modelProvidersPage table { width: 100%; border-collapse: collapse; }
		.modelProvidersPage th { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground); text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--vscode-widget-border); }
		.modelProvidersPage td { vertical-align: top; padding: 8px; border-bottom: 1px solid var(--vscode-widget-border); line-height: 1.4; }
		.modelProvidersPage .name { font-size: 14px; font-weight: 600; }
		.modelProvidersPage .small { font-size: 12px; color: var(--vscode-descriptionForeground); }
		.modelProvidersPage .installed { color: var(--vscode-testing-iconPassed); }
		.modelProvidersPage .warning { color: var(--vscode-editorWarning-foreground); }
		.modelProvidersPage .buttons { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
		.modelProvidersPage .link { color: var(--vscode-textLink-foreground); cursor: pointer; background: none; border: none; padding: 0; font: inherit; }
		.modelProvidersPage .link:hover { text-decoration: underline; }
		.modelProvidersPage .chips { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 6px; }
		.modelProvidersPage .chip { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; padding: 1px 4px 1px 8px; border-radius: 10px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }
		.modelProvidersPage .chip button { background: none; border: none; color: inherit; cursor: pointer; padding: 0 2px; font-size: 12px; opacity: 0.7; }
		.modelProvidersPage .chip button:hover { opacity: 1; }
		.modelProvidersPage .addModel { display: flex; gap: 6px; }
		.modelProvidersPage .addEndpoint { display: flex; gap: 8px; margin-top: 12px; align-items: center; }
		.modelProvidersPage .addEndpoint input.endpointName { width: 200px; }
		.modelProvidersPage .addEndpoint input.endpointUrl { width: 360px; }
		.modelProvidersPage input { font-family: var(--vscode-font-family); font-size: 12px; padding: 4px 6px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-widget-border)); border-radius: 2px; }
		.modelProvidersPage input:focus { outline: 1px solid var(--vscode-focusBorder); }
		.modelProvidersPage dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 8px 0; }
		.modelProvidersPage dt { color: var(--vscode-descriptionForeground); }
		.modelProvidersPage dd { margin: 0; font-weight: 600; }
`,
		bodyHtml: `
		<div class="modelProvidersPage">
	<h2>${text.cloudTitle}</h2>
	<p class="hint">${text.cloudIntro}</p>
	<table>
		<thead><tr><th>${text.provider}</th><th>${text.variable}</th><th>${text.key}</th><th></th></tr></thead>
		<tbody id="cloud"></tbody>
	</table>

	<h2>${text.endpointsTitle}</h2>
	<p class="hint">${text.endpointsIntro}</p>
	<table>
		<thead><tr><th>${text.name}</th><th>${text.models}</th><th>${text.key}</th><th></th></tr></thead>
		<tbody id="endpoints"></tbody>
	</table>
	<div class="addEndpoint">
		<input class="endpointName" id="endpointName" spellcheck="false" placeholder="${text.namePlaceholder}">
		<input class="endpointUrl" id="endpointUrl" spellcheck="false" placeholder="${text.urlPlaceholder}">
		<button class="action current" id="addEndpoint">${text.addEndpoint}</button>
	</div>

	<h2>${text.localTitle}</h2>
	<p class="hint">${text.localIntro}</p>
	<dl>
		<dt>${text.answersWith}</dt><dd id="answering"></dd>
		<dt>${text.chatModel}</dt><dd id="chatModel"></dd>
	</dl>
	<p class="hint">${text.localHint} <button class="link" id="modelsInstalled">${text.modelsInstalled}</button>, ${text.routingHint} <button class="link" id="modelRouting">${text.modelRouting}</button>.</p>
		</div>
`,
		pageScriptJs: `
	const TEXT = ${JSON.stringify(text)};
	const cloudBody = document.getElementById('cloud');
	const endpointsBody = document.getElementById('endpoints');
	const endpointName = document.getElementById('endpointName');
	const endpointUrl = document.getElementById('endpointUrl');

	function element(tag, className, content) {
		const node = document.createElement(tag);
		if (className) { node.className = className; }
		if (content) { node.textContent = content; }
		return node;
	}

	function button(label, message, className) {
		const node = element('button', className || 'action', label);
		node.addEventListener('click', () => vscode.postMessage(message));
		return node;
	}

	function keyCell(hasKey, emptyText) {
		return element('td', hasKey ? 'installed' : 'small', hasKey ? TEXT.keySet : emptyText);
	}

	function render(state) {
		cloudBody.textContent = '';
		for (const provider of state.cloud) {
			const row = element('tr');
			row.appendChild(element('td', 'name', provider.label));
			row.appendChild(element('td')).appendChild(element('code', '', provider.envVar));
			row.appendChild(keyCell(provider.hasKey, TEXT.keyNotSet));
			const actions = element('div', 'buttons');
			if (!provider.hasKey) {
				actions.appendChild(button(TEXT.getKey, { command: 'getKey', provider: provider.id }));
			}
			actions.appendChild(button(provider.hasKey ? TEXT.changeKey : TEXT.setKey, { command: 'setKey', provider: provider.id }));
			if (provider.hasKey) {
				actions.appendChild(button(TEXT.removeKey, { command: 'removeKey', provider: provider.id }));
			}
			row.appendChild(element('td')).appendChild(actions);
			cloudBody.appendChild(row);
		}

		endpointsBody.textContent = '';
		if (!state.endpoints.length) {
			const row = element('tr');
			const cell = element('td', 'small', TEXT.noEndpoints);
			cell.colSpan = 4;
			row.appendChild(cell);
			endpointsBody.appendChild(row);
		}
		for (const endpoint of state.endpoints) {
			const row = element('tr');
			const nameCell = element('td');
			nameCell.appendChild(element('div', 'name', endpoint.name));
			nameCell.appendChild(element('div', 'small', endpoint.url));
			row.appendChild(nameCell);

			const modelsCell = element('td');
			const chips = element('div', 'chips');
			for (const model of endpoint.models) {
				const chip = element('span', 'chip', model);
				const remove = button('×', { command: 'removeModel', id: endpoint.id, model }, 'chipRemove');
				remove.title = TEXT.removeModel.replace('{0}', model);
				chip.appendChild(remove);
				chips.appendChild(chip);
			}
			if (!endpoint.models.length) {
				chips.appendChild(element('span', 'small', TEXT.noModels));
			}
			modelsCell.appendChild(chips);
			if (endpoint.refreshing) {
				modelsCell.appendChild(element('div', 'small', TEXT.reading));
			} else if (endpoint.error) {
				modelsCell.appendChild(element('div', 'small warning', TEXT.readError.replace('{0}', endpoint.error)));
			}
			const addModel = element('div', 'addModel');
			const modelInput = element('input');
			modelInput.spellcheck = false;
			modelInput.placeholder = TEXT.modelPlaceholder;
			const add = () => {
				if (modelInput.value.trim()) {
					vscode.postMessage({ command: 'addModel', id: endpoint.id, model: modelInput.value });
					modelInput.value = '';
				}
			};
			modelInput.addEventListener('keydown', e => { if (e.key === 'Enter') { add(); } });
			const addButton = element('button', 'action', TEXT.addModel);
			addButton.addEventListener('click', add);
			addModel.appendChild(modelInput);
			addModel.appendChild(addButton);
			modelsCell.appendChild(addModel);
			row.appendChild(modelsCell);

			row.appendChild(keyCell(endpoint.hasKey, TEXT.noKey));
			const actions = element('div', 'buttons');
			const refresh = button(TEXT.refreshModels, { command: 'refreshModels', id: endpoint.id });
			refresh.disabled = endpoint.refreshing;
			actions.appendChild(refresh);
			actions.appendChild(button(endpoint.hasKey ? TEXT.changeKey : TEXT.setKey, { command: 'setEndpointKey', id: endpoint.id }));
			if (endpoint.hasKey) {
				actions.appendChild(button(TEXT.removeKey, { command: 'removeEndpointKey', id: endpoint.id }));
			}
			actions.appendChild(button(TEXT.removeEndpoint, { command: 'removeEndpoint', id: endpoint.id }));
			row.appendChild(element('td')).appendChild(actions);
			endpointsBody.appendChild(row);
		}

		document.getElementById('answering').textContent = TEXT.modelOf.replace('{0}', state.answering.model).replace('{1}', state.answering.provider || TEXT.thisComputer);
		document.getElementById('chatModel').textContent = state.chatModel || '—';
	}

	function addEndpoint() {
		if (!endpointUrl.value.trim()) {
			endpointUrl.focus();
			return;
		}
		vscode.postMessage({ command: 'addEndpoint', name: endpointName.value, url: endpointUrl.value });
		endpointName.value = '';
		endpointUrl.value = '';
	}
	document.getElementById('addEndpoint').addEventListener('click', addEndpoint);
	endpointUrl.addEventListener('keydown', e => { if (e.key === 'Enter') { addEndpoint(); } });
	for (const id of ['modelsInstalled', 'modelRouting']) {
		document.getElementById(id).addEventListener('click', () => vscode.postMessage({ command: id }));
	}
	window.addEventListener('message', event => {
		if (event.data.command === 'state') {
			render(event.data);
		}
	});
	vscode.postMessage({ command: 'ready' });
`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: MODEL_PROVIDERS_COMMAND_ID,
			title: localize2('modelProviders.action', "Configure Model Providers"),
			category: localize2('modelProviders.category', "Compose"),
			f1: true,
			menu: [{
				id: MenuId.AccountsContext,
				group: '3_configuration',
				order: 1,
			}],
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openModelProvidersPage(accessor);
	}
});

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pollisModelProviders',
	title: localize('modelProviders.configurationTitle', "Pollis Model Providers"),
	type: 'object',
	properties: {
		[MODEL_ENDPOINTS_SETTING]: {
			type: 'array',
			default: [],
			scope: ConfigurationScope.APPLICATION,
			items: {
				type: 'object',
				required: ['id', 'url'],
				properties: {
					id: { type: 'string', description: localize('modelProviders.endpointId', "The endpoint's id, in the values that name its models and in the name of its key in Secret Storage.") },
					name: { type: 'string', description: localize('modelProviders.endpointName', "The endpoint's name, as the menus show it.") },
					url: { type: 'string', description: localize('modelProviders.endpointUrl', "The base address of the endpoint's OpenAI API, as http://localhost:11434/v1.") },
					models: { type: 'array', items: { type: 'string' }, description: localize('modelProviders.endpointModels', "The endpoint's models, as its /models lists them or as typed in.") },
				},
			},
			markdownDescription: localize('modelProviders.endpointsSetting', "The OpenAI-compatible endpoints of **Accounts > Configure Model Providers**: servers that answer the OpenAI API, such as vLLM, LM Studio, Ollama or llama.cpp on another computer, with their models. Their keys are kept in VS Code Secret Storage, never here."),
		},
	},
});
