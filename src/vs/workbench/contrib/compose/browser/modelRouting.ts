/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IJSONSchema } from '../../../../base/common/jsonSchema.js';
import { basename } from '../../../../base/common/path.js';
import { localize } from '../../../../nls.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationScope, Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { ENDPOINT_PREFIX, endpointModel, IEndpointModel, modelEndpoints } from '../common/modelProviders.js';

// Compose > Orchestration > Model Tasks and Routing: each agent task of the Compose menu runs on a tier, Light,
// Standard, Strong or one the user named, such as Max, so small tasks go to a cheap, fast or local model and hard
// ones to a strong model. A task has a default tier, which the user can override. A tier is a cell of a table
// whose columns are the coding agents and whose rows are the models: the agent's default, the cloud models
// (CLOUD_MODELS_SETTING, each with the arguments that choose it in each agent) and the local models. Each tier
// is in one cell at most (TIER_CELLS_SETTING); a tier the user named exists while it is in a cell. startAgent
// (pollisAgents.ts) asks tierRun which command a tier runs; the page is modelRoutingPage.ts. This module imports
// no other module of Compose, so every task can import it without a cycle: the agents are passed in. A tier on a
// local model runs its agent on it: Pollis starts llama.cpp's llama-server for it (pollisLlamaServer.ts in the
// Julia extension) and points Claude Code, OpenCode, Codex or GitHub Copilot CLI at that server (localModelLaunch).

export const TIER_CELLS_SETTING = 'pollis.agents.tierCells';
export const CLOUD_MODELS_SETTING = 'pollis.agents.cloudModels';
export const AGENT_TASK_TIERS_SETTING = 'pollis.agents.taskTiers';
export const MODEL_ROUTING_COMMAND_ID = 'pollis.orchestration.modelRouting';

// The settings of the tiers before the table, each tier a command line and a local model, read once to move them
// into the table (modelRoutingPage.ts), then cleared
export const OLD_AGENT_COMMAND_SETTING = 'pollis.agents.command';
export const OLD_AGENT_TIERS_SETTING = 'pollis.agents.tiers';
export const OLD_AGENT_TIER_MODELS_SETTING = 'pollis.agents.tierModels';

/** One of the three tiers that come with Pollis, the default tiers of the tasks. */
export type BuiltinAgentTier = 'light' | 'standard' | 'strong';

/** A tier: one of the three, or the name of one the user typed in a cell. */
export type AgentTier = string;

export type AgentTask = 'polish' | 'writeVignette' | 'prepareRegistration' | 'packageToolbox' | 'tablesFromArticle' | 'writeMethod' | 'planReplication' | 'replicateArticle' | 'explainDifferences' | 'createPanel' | 'createPanelsFromRequest' | 'speedUp' | 'translateRust' | 'writeGame' | 'transcribeLines';

/** A tier: its name and what it is for. */
export interface IAgentTierInfo {
	readonly id: AgentTier;
	readonly label: string;
	readonly description: string;
	/** Whether the user named it. */
	readonly user?: boolean;
}

export const AGENT_TIERS: readonly IAgentTierInfo[] = [
	{ id: 'light', label: localize('modelRouting.light', "Light"), description: localize('modelRouting.lightDescription', "Small tasks: a fast, cheap or local model") },
	{ id: 'standard', label: localize('modelRouting.standard', "Standard"), description: localize('modelRouting.standardDescription', "Everyday tasks") },
	{ id: 'strong', label: localize('modelRouting.strong', "Strong"), description: localize('modelRouting.strongDescription', "Hard tasks, where a mistake costs most") },
];

/** An agent task of the Compose menu: its name, the menu it is in, its default tier and the skills it runs; a skill may serve several tasks. */
export interface IAgentTaskInfo {
	readonly id: AgentTask;
	readonly label: string;
	readonly menu: string;
	readonly tier: BuiltinAgentTier;
	/** The folders of its skills in the Pollis Agents plugin. */
	readonly skills: readonly string[];
}

export const AGENT_TASKS: readonly IAgentTaskInfo[] = [
	{ id: 'polish', label: localize('modelRouting.polish', "Polish with Agent"), menu: localize('modelRouting.reports', "Reports"), tier: 'light', skills: ['polish-report'] },
	{ id: 'writeVignette', label: localize('modelRouting.writeVignette', "Write a Vignette"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'standard', skills: ['write-vignette'] },
	{ id: 'prepareRegistration', label: localize('modelRouting.prepareRegistration', "Prepare for Registration"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'standard', skills: ['prepare-method'] },
	{ id: 'packageToolbox', label: localize('modelRouting.packageToolbox', "Package a Toolbox"), menu: localize('modelRouting.compose', "Compose"), tier: 'standard', skills: ['package-toolbox'] },
	{ id: 'tablesFromArticle', label: localize('modelRouting.tablesFromArticle', "Tables from the Article"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'strong', skills: ['tables-from-article'] },
	{ id: 'writeMethod', label: localize('modelRouting.writeMethod', "Write a Method"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'strong', skills: ['write-method'] },
	{ id: 'planReplication', label: localize('modelRouting.planReplication', "Plan a Replication"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'standard', skills: ['plan-replication'] },
	{ id: 'replicateArticle', label: localize('modelRouting.replicateArticle', "Replicate an Article"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'strong', skills: ['replicate-article'] },
	{ id: 'explainDifferences', label: localize('modelRouting.explainDifferences', "Explain the Differences"), menu: localize('modelRouting.replication', "Article Replication"), tier: 'standard', skills: ['explain-differences'] },
	{ id: 'createPanel', label: localize('modelRouting.createPanel', "Create a Panel"), menu: localize('modelRouting.newPanels', "New Panels"), tier: 'strong', skills: ['create-panel'] },
	{ id: 'createPanelsFromRequest', label: localize('modelRouting.createPanelsFromRequest', "Create Panels from a Request"), menu: localize('modelRouting.newPanels', "New Panels"), tier: 'strong', skills: ['create-panel'] },
	{ id: 'speedUp', label: localize('modelRouting.speedUp', "Speed Up a Function"), menu: localize('modelRouting.profiling', "Profiling"), tier: 'standard', skills: ['speed-up-function'] },
	{ id: 'translateRust', label: localize('modelRouting.translateRust', "Translate Julia to Rust"), menu: localize('modelRouting.compilationLab', "Compilation Lab"), tier: 'strong', skills: ['translate-to-rust'] },
	{ id: 'writeGame', label: localize('modelRouting.writeGame', "Write a Simulation Game"), menu: localize('modelRouting.simulationGames', "Simulation Games"), tier: 'strong', skills: ['write-simulation-game'] },
	{ id: 'transcribeLines', label: localize('modelRouting.transcribeLines', "Transcribe Lines"), menu: localize('modelRouting.transcription', "Transcription"), tier: 'strong', skills: ['transcribe-lines'] },
];

/** The tier a run with no task is on: a skill started from Compose > Agent Skills. */
export const DEFAULT_TIER: BuiltinAgentTier = 'standard';

/** The model of a cell: a cloud model by name, or a local model by its file. */
export const CLOUD_PREFIX = 'cloud:';
export const LOCAL_PREFIX = 'local:';

/** The cell of a tier: the agent of its column, by name, and the model of its row. */
export interface ITierCell {
	readonly agent: string;
	/** CLOUD_PREFIX and a cloud model's name, or LOCAL_PREFIX and a local model's file or `hf:` file. */
	readonly model: string;
}

/** A cloud model: its name and, for each agent that runs it, by the agent's name, the arguments that choose it. */
export interface ICloudModel {
	readonly name: string;
	readonly agents: Readonly<Record<string, string>>;
}

/** An agent, as the tiers need it: its name and its command line, with `{prompt}` where the first message goes. */
export interface IAgentCommand {
	readonly label: string;
	readonly command: string;
}

// The cloud models offered at first, each named with its version, with the model flags of Claude Code (--model),
// Codex (-m), OpenCode (--model provider/model), GitHub Copilot CLI (--model, with dots in the version) and
// Antigravity CLI (--model, with its thinking level); the user changes them in the setting
const CLOUD_MODELS: readonly ICloudModel[] = [
	{ name: 'Claude Haiku 5.5', agents: { 'Claude Code': '--model claude-haiku-5-5', 'OpenCode': '--model anthropic/claude-haiku-5-5', 'GitHub Copilot CLI': '--model claude-haiku-5.5' } },
	{ name: 'Claude Sonnet 5.5', agents: { 'Claude Code': '--model claude-sonnet-5-5', 'OpenCode': '--model anthropic/claude-sonnet-5-5', 'GitHub Copilot CLI': '--model claude-sonnet-5.5' } },
	{ name: 'Claude Opus 5.5', agents: { 'Claude Code': '--model claude-opus-5-5', 'OpenCode': '--model anthropic/claude-opus-5-5', 'GitHub Copilot CLI': '--model claude-opus-5.5' } },
	{ name: 'GPT-6-Luna', agents: { 'Codex': '-m gpt-6-luna', 'OpenCode': '--model openai/gpt-6-luna', 'GitHub Copilot CLI': '--model gpt-6-luna' } },
	{ name: 'GPT-5.6-Terra', agents: { 'Codex': '-m gpt-5.6-terra', 'OpenCode': '--model openai/gpt-5.6-terra', 'GitHub Copilot CLI': '--model gpt-5.6-terra' } },
	{ name: 'GPT-5.6-Luna', agents: { 'Codex': '-m gpt-5.6-luna', 'OpenCode': '--model openai/gpt-5.6-luna', 'GitHub Copilot CLI': '--model gpt-5.6-luna' } },
	{ name: 'Gemini 4 Argon', agents: { 'OpenCode': '--model google/gemini-4-argon', 'GitHub Copilot CLI': '--model gemini-4-argon' } },
	{ name: 'Gemini 3.8 Flash', agents: { 'OpenCode': '--model google/gemini-3.8-flash', 'GitHub Copilot CLI': '--model gemini-3.8-flash', 'Antigravity CLI': '--model gemini-3.8-flash-medium' } },
	{ name: 'Gemini 3.5 Flash-Lite', agents: { 'OpenCode': '--model google/gemini-3.5-flash-lite' } },
];

/** The cells of the three tiers while the setting is unset: Claude Code on its three models. */
export const DEFAULT_TIER_CELLS: Readonly<Record<BuiltinAgentTier, ITierCell>> = {
	light: { agent: 'Claude Code', model: `${CLOUD_PREFIX}Claude Haiku 5.5` },
	standard: { agent: 'Claude Code', model: `${CLOUD_PREFIX}Claude Sonnet 5.5` },
	strong: { agent: 'Claude Code', model: `${CLOUD_PREFIX}Claude Opus 5.5` },
};

const cellSchema: IJSONSchema = {
	type: 'object',
	properties: { agent: { type: 'string' }, model: { type: 'string' } },
	required: ['agent', 'model'],
};

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pollisModelRouting',
	title: localize('modelRouting.configurationTitle', "Pollis Model Tasks and Routing"),
	type: 'object',
	properties: {
		[TIER_CELLS_SETTING]: {
			// No default in the setting itself: an object setting merges with its default, so a tier taken out of
			// its cell would come back; tierCells gives DEFAULT_TIER_CELLS while the setting is unset
			type: 'object',
			default: {},
			additionalProperties: cellSchema,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('modelRouting.tierCellsSetting', "The cell of each tier in the table of agents and models: `light`, `standard`, `strong` or the name of a tier of your own, each with its `agent`, by name, and its `model`: `cloud:` and the name of a model of `#pollis.agents.cloudModels#`, `local:` and a GGUF file, served on this computer by the llama.cpp that comes with Pollis, or `endpoint:`, the id of an OpenAI-compatible endpoint of **Accounts > Configure Model Providers**, `/` and one of its models, run by OpenCode or Codex. Unset: Light, Standard and Strong on Claude Code with Claude Haiku 5.5, Claude Sonnet 5.5 and Claude Opus 5.5. Use **Compose > Orchestration > Model Tasks and Routing** to change them."),
		},
		[CLOUD_MODELS_SETTING]: {
			type: 'array',
			default: CLOUD_MODELS,
			items: {
				type: 'object',
				properties: { name: { type: 'string' }, agents: { type: 'object', additionalProperties: { type: 'string' } } },
				required: ['name', 'agents'],
			},
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('modelRouting.cloudModelsSetting', "The cloud models of the rows of **Compose > Orchestration > Model Tasks and Routing**: each its `name` and, under `agents`, for each agent that runs it, by the agent's name, the arguments that choose it, for example `\"Codex\": \"-m gpt-6-luna\"`. An agent that has none for a model cannot run it."),
		},
		[AGENT_TASK_TIERS_SETTING]: {
			type: 'object',
			default: {},
			properties: Object.fromEntries(AGENT_TASKS.map(task => [task.id, { type: 'string' }])),
			additionalProperties: false,
			scope: ConfigurationScope.APPLICATION,
			markdownDescription: localize('modelRouting.taskTiersSetting', "The tier of an agent task, when it is not its default one: `light`, `standard`, `strong` or the name of a tier of your own of `#pollis.agents.tierCells#`. Use **Compose > Orchestration > Model Tasks and Routing** to change them."),
		},
		[OLD_AGENT_COMMAND_SETTING]: {
			type: 'string',
			default: '',
			scope: ConfigurationScope.APPLICATION,
			markdownDeprecationMessage: localize('modelRouting.oldCommandSetting', "Replaced by `#pollis.agents.tierCells#`: every task runs on a tier."),
		},
		[OLD_AGENT_TIERS_SETTING]: {
			type: 'object',
			default: {},
			additionalProperties: { type: 'string' },
			scope: ConfigurationScope.APPLICATION,
			markdownDeprecationMessage: localize('modelRouting.oldTiersSetting', "Replaced by `#pollis.agents.tierCells#`."),
		},
		[OLD_AGENT_TIER_MODELS_SETTING]: {
			type: 'object',
			default: {},
			additionalProperties: { type: 'string' },
			scope: ConfigurationScope.APPLICATION,
			markdownDeprecationMessage: localize('modelRouting.oldTierModelsSetting', "Replaced by `#pollis.agents.tierCells#`."),
		},
	},
});

/** The Claude models by the names without their version that a saved cell may give them. */
const UNVERSIONED_CLOUD_MODELS: Readonly<Record<string, string>> = {
	'Claude Haiku': 'Claude Haiku 5.5',
	'Claude Sonnet': 'Claude Sonnet 5.5',
	'Claude Opus': 'Claude Opus 5.5',
};

/** The cells of the tiers, those well formed; the defaults while the setting is unset. */
export function tierCells(configurationService: IConfigurationService): Record<AgentTier, ITierCell> {
	const cells: Record<string, Partial<ITierCell>> | undefined = configurationService.inspect<Record<string, Partial<ITierCell>>>(TIER_CELLS_SETTING).userValue ?? DEFAULT_TIER_CELLS;
	const names = new Set(cloudModels(configurationService).map(cloud => cloud.name));
	// A cloud model named without its version is the model of that name with it, unless the user's rows have the name
	const versioned = (model: string) => {
		const name = model.startsWith(CLOUD_PREFIX) ? model.slice(CLOUD_PREFIX.length) : '';
		return !names.has(name) && Object.hasOwn(UNVERSIONED_CLOUD_MODELS, name) ? CLOUD_PREFIX + UNVERSIONED_CLOUD_MODELS[name] : model;
	};
	const valid: Record<AgentTier, ITierCell> = {};
	for (const [tier, cell] of Object.entries(cells && typeof cells === 'object' ? cells : {})) {
		if (tier.trim() && typeof cell?.agent === 'string' && typeof cell.model === 'string') {
			valid[tier] = { agent: cell.agent, model: versioned(cell.model) };
		}
	}
	return valid;
}

/** The cloud models of the rows, those well formed, none twice. */
export function cloudModels(configurationService: IConfigurationService): readonly ICloudModel[] {
	const models = configurationService.getValue<readonly Partial<ICloudModel>[]>(CLOUD_MODELS_SETTING);
	const valid: ICloudModel[] = [];
	for (const model of Array.isArray(models) ? models : []) {
		const name = typeof model?.name === 'string' ? model.name.trim() : '';
		if (name && model.agents && typeof model.agents === 'object' && !valid.some(other => other.name === name)) {
			valid.push({ name, agents: Object.fromEntries(Object.entries(model.agents as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !!entry[1].trim())) });
		}
	}
	return valid;
}

/** The tier a name typed in a cell is: one of the three, by its id or its name in any case, or one of the user's. */
export function tierOfName(configurationService: IConfigurationService, name: string): AgentTier {
	const lower = name.trim().toLowerCase();
	return agentTiers(configurationService).find(tier => tier.id.toLowerCase() === lower || tier.label.toLowerCase() === lower)?.id ?? name.trim();
}

/** The tiers: the three that come with Pollis, then those the user named, in the order of their cells. */
export function agentTiers(configurationService: IConfigurationService): readonly IAgentTierInfo[] {
	const user = Object.keys(tierCells(configurationService))
		.filter(tier => !AGENT_TIERS.some(info => info.id === tier))
		.map(tier => ({ id: tier, label: tier, description: localize('modelRouting.userDescription', "A tier of your own"), user: true }));
	return [...AGENT_TIERS, ...user];
}

/** The tier a task runs on: its override, else its default. A tier that is no more is no override. */
export function taskTier(configurationService: IConfigurationService, task: AgentTask): AgentTier {
	const override = configurationService.getValue<Partial<Record<AgentTask, AgentTier>>>(AGENT_TASK_TIERS_SETTING)?.[task];
	const known = override !== undefined && agentTiers(configurationService).some(tier => tier.id === override);
	return known ? override : AGENT_TASKS.find(info => info.id === task)!.tier;
}

/** The name of a local model, from its file or `hf:` file. */
export function modelName(model: string): string {
	return basename(model).replace(/\.gguf$/i, '');
}

/** The agent a program is, for a local model: `claude`, `opencode`, `codex` or `copilot`, else undefined. */
function localAgent(program: string): 'claude' | 'opencode' | 'codex' | 'copilot' | undefined {
	const agent = basename(program).toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
	return agent === 'claude' || agent === 'opencode' || agent === 'codex' || agent === 'copilot' ? agent : undefined;
}

/** Whether an agent's command line can run on a local model: Claude Code, OpenCode, Codex and GitHub Copilot CLI can (localModelLaunch). */
export function runsLocalModels(command: string): boolean {
	const program = /^\s*(?:"(?<quoted>[^"]*)"|(?<plain>\S+))/.exec(command)?.groups;
	return !!localAgent(program?.quoted ?? program?.plain ?? '');
}

/**
 * Whether an agent's command line can run a model of an OpenAI-compatible endpoint: OpenCode and Codex can
 * (endpointModelLaunch); Claude Code reads only Anthropic's API.
 */
export function runsEndpointModels(command: string): boolean {
	const program = /^\s*(?:"(?<quoted>[^"]*)"|(?<plain>\S+))/.exec(command)?.groups;
	const agent = localAgent(program?.quoted ?? program?.plain ?? '');
	return agent === 'opencode' || agent === 'codex';
}

/**
 * Whether an agent can run the model of a row: a cloud model it has arguments for, a local model if it runs them,
 * a model of an endpoint if it runs those.
 */
export function cellAvailable(agent: IAgentCommand, model: string, clouds: readonly ICloudModel[]): boolean {
	if (model.startsWith(CLOUD_PREFIX)) {
		return !!clouds.find(cloud => cloud.name === model.slice(CLOUD_PREFIX.length))?.agents[agent.label];
	}
	if (model.startsWith(ENDPOINT_PREFIX)) {
		return runsEndpointModels(agent.command);
	}
	return model.startsWith(LOCAL_PREFIX) && runsLocalModels(agent.command);
}

/**
 * The command line and local model a tier runs: those of its cell (cellRun). Undefined when the tier is in no
 * cell, or its agent or model is no more.
 */
export function tierRun(configurationService: IConfigurationService, tier: AgentTier, agents: readonly IAgentCommand[]): ICellRun | undefined {
	const cell = tierCells(configurationService)[tier];
	return cell && cellRun(configurationService, cell, agents);
}

/** Where the arguments of a cloud model go in a command line that has a subcommand, such as `codex exec {model} {prompt}`. */
export const MODEL_PLACEHOLDER = '{model}';

/** What a cell runs: its agent, its command line and, for a local model, the model's file, else ''; for a model of an endpoint, that model. */
export interface ICellRun {
	readonly agent: string;
	readonly command: string;
	readonly model: string;
	readonly endpoint?: IEndpointModel;
}

/**
 * The command line and local model of a cell, its agent's command line taken from `agents`: with the arguments of
 * its cloud model at `{model}`, or after the program when there is no `{model}`. Undefined when its agent or model
 * is no more, or the agent cannot run the model.
 */
export function cellRun(configurationService: IConfigurationService, cell: ITierCell, agents: readonly IAgentCommand[]): ICellRun | undefined {
	const agent = agents.find(candidate => candidate.label === cell.agent);
	const clouds = cloudModels(configurationService);
	if (!agent || !cellAvailable(agent, cell.model, clouds)) {
		return undefined;
	}
	// A model of an endpoint runs while its endpoint lists it
	const endpoint = endpointModel(cell.model, modelEndpoints(configurationService));
	if (cell.model.startsWith(ENDPOINT_PREFIX) && (!endpoint || !endpoint.endpoint.models.includes(endpoint.model))) {
		return undefined;
	}
	const args = cell.model.startsWith(CLOUD_PREFIX) ? clouds.find(cloud => cloud.name === cell.model.slice(CLOUD_PREFIX.length))!.agents[agent.label].trim() : '';
	const command = agent.command.includes(MODEL_PLACEHOLDER)
		? agent.command.replace(/\s*\{model\}/, args ? ` ${args}` : '')
		: args ? agent.command.replace(/^\s*("[^"]*"|\S+)/, `$1 ${args}`) : agent.command;
	return { agent: agent.label, command, model: cell.model.startsWith(LOCAL_PREFIX) ? cell.model.slice(LOCAL_PREFIX.length) : '', endpoint };
}

/** The context Pollis gives a local model for an agent, in tokens: an agent's instructions and tools alone take about 20k. */
const AGENT_CONTEXT = 32768;

/** The provider id under which OpenCode and Codex reach the local server. */
const LOCAL_PROVIDER = 'pollis-llamacpp';

/** The arguments and environment that point an agent at a local model. */
export interface ILocalModelLaunch {
	readonly args: string[];
	readonly env: Record<string, string>;
}

/** Drops the agent's own choice of model from its arguments, and Codex's --oss, so the local model is used. */
function withoutModel(args: readonly string[]): string[] {
	const kept: string[] = [];
	for (let i = 0; i < args.length; i++) {
		if (args[i] === '--model' || args[i] === '-m') {
			i++;
		} else if (!args[i].startsWith('--model=') && args[i] !== '--oss') {
			kept.push(args[i]);
		}
	}
	return kept;
}

/**
 * Starts llama-server for `model`, or finds the one already running, and returns the arguments and
 * environment that point the agent `program` at it: Claude Code through its Anthropic API, OpenCode, Codex and
 * GitHub Copilot CLI through its OpenAI API. Returns the reason, as a message, when the agent cannot use it.
 */
export async function localModelLaunch(commandService: ICommandService, program: string, args: readonly string[], model: string): Promise<ILocalModelLaunch | string> {
	const agent = localAgent(program);
	if (!agent) {
		return localize('modelRouting.localAgent', "A local model works with Claude Code, OpenCode, Codex or GitHub Copilot CLI, and this tier runs '{0}'.", program);
	}
	const answer = await commandService.executeCommand<{ url?: string; model?: string; error?: string }>('language-julia.pollisLlamaServer', { model, context: AGENT_CONTEXT });
	if (!answer?.url) {
		return answer?.error ?? localize('modelRouting.noServer', "llama.cpp did not start {0}.", modelName(model));
	}
	const url = answer.url;
	const name = answer.model ?? modelName(model);
	const rest = withoutModel(args);
	if (agent === 'claude') {
		return {
			args: rest,
			env: {
				ANTHROPIC_BASE_URL: url.replace(/\/v1$/, ''),
				ANTHROPIC_AUTH_TOKEN: 'local',
				ANTHROPIC_MODEL: name,
				ANTHROPIC_DEFAULT_OPUS_MODEL: name,
				ANTHROPIC_DEFAULT_SONNET_MODEL: name,
				ANTHROPIC_DEFAULT_HAIKU_MODEL: name,
				CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
			},
		};
	}
	if (agent === 'opencode') {
		const config = {
			provider: { [LOCAL_PROVIDER]: { npm: '@ai-sdk/openai-compatible', name: 'llama.cpp', options: { baseURL: url }, models: { [name]: { name, limit: { context: AGENT_CONTEXT, output: 8192 } } } } },
			model: `${LOCAL_PROVIDER}/${name}`,
		};
		return { args: rest, env: { OPENCODE_CONFIG_CONTENT: JSON.stringify(config) } };
	}
	if (agent === 'copilot') {
		return {
			args: rest,
			env: {
				COPILOT_PROVIDER_BASE_URL: url,
				COPILOT_PROVIDER_TYPE: 'openai',
				COPILOT_MODEL: name,
				COPILOT_PROVIDER_MAX_PROMPT_TOKENS: String(AGENT_CONTEXT),
				COPILOT_PROVIDER_MAX_OUTPUT_TOKENS: '8192',
			},
		};
	}
	// Codex reads each -c value as TOML, and as a plain string when it is not TOML, so none needs quotes; a run
	// that ends by itself, `codex exec`, takes them after its subcommand
	const subcommand = rest[0] === 'exec' ? rest.slice(0, 1) : [];
	return {
		args: [
			...subcommand,
			'-c', `model_provider=${LOCAL_PROVIDER}`,
			'-c', `model_providers.${LOCAL_PROVIDER}.name=llama.cpp`,
			'-c', `model_providers.${LOCAL_PROVIDER}.base_url=${url}`,
			'-c', `model_providers.${LOCAL_PROVIDER}.wire_api=responses`,
			'--model', name,
			...rest.slice(subcommand.length),
		],
		env: {},
	};
}

/** The provider id under which OpenCode and Codex reach an OpenAI-compatible endpoint. */
const ENDPOINT_PROVIDER = 'pollis-endpoint';

/** The variable that gives Codex the endpoint's key, in the agent's environment only; OpenCode has it in its configuration, also in the environment. */
const ENDPOINT_KEY_VARIABLE = 'POLLIS_ENDPOINT_API_KEY';

/**
 * The arguments and environment that point the agent `program` at `endpoint`, with its `key` when it has one:
 * OpenCode through its OpenAI-compatible provider, Codex through a provider of its own, which reads the Responses API
 * of the endpoint. The key goes in the environment, never in the arguments. Returns the reason, as a message, when
 * the agent cannot use it.
 */
export function endpointModelLaunch(program: string, args: readonly string[], endpoint: IEndpointModel, key: string | undefined): ILocalModelLaunch | string {
	const agent = localAgent(program);
	const rest = withoutModel(args);
	if (agent === 'opencode') {
		const config = {
			provider: { [ENDPOINT_PROVIDER]: { npm: '@ai-sdk/openai-compatible', name: endpoint.endpoint.name, options: { baseURL: endpoint.endpoint.url, ...(key ? { apiKey: key } : {}) }, models: { [endpoint.model]: { name: endpoint.model } } } },
			model: `${ENDPOINT_PROVIDER}/${endpoint.model}`,
		};
		return { args: rest, env: { OPENCODE_CONFIG_CONTENT: JSON.stringify(config) } };
	}
	if (agent === 'codex') {
		const subcommand = rest[0] === 'exec' ? rest.slice(0, 1) : [];
		return {
			args: [
				...subcommand,
				'-c', `model_provider=${ENDPOINT_PROVIDER}`,
				'-c', `model_providers.${ENDPOINT_PROVIDER}.name=${endpoint.endpoint.name}`,
				'-c', `model_providers.${ENDPOINT_PROVIDER}.base_url=${endpoint.endpoint.url}`,
				'-c', `model_providers.${ENDPOINT_PROVIDER}.wire_api=responses`,
				...(key ? ['-c', `model_providers.${ENDPOINT_PROVIDER}.env_key=${ENDPOINT_KEY_VARIABLE}`] : []),
				'--model', endpoint.model,
				...rest.slice(subcommand.length),
			],
			env: key ? { [ENDPOINT_KEY_VARIABLE]: key } : {},
		};
	}
	return localize('modelRouting.endpointAgent', "A model of an OpenAI-compatible endpoint works with OpenCode or Codex, and this tier runs '{0}'.", program);
}
