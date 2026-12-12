/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';

/** Opens Configure Model Providers, from the Accounts menu. */
export const MODEL_PROVIDERS_COMMAND_ID = 'pollis.compose.modelProviders';

/** The setting that keeps the OpenAI-compatible endpoints: their names, addresses and models, never their keys. */
export const MODEL_ENDPOINTS_SETTING = 'pollis.modelProviders.endpoints';

/** Before the endpoint's id and the model's name in a value of pollis.ask.answerWith or of a tier's model. */
export const ENDPOINT_PREFIX = 'endpoint:';

/**
 * An OpenAI-compatible endpoint: a server that answers the OpenAI API at `url`, its base address, as
 * `https://host/v1`, such as vLLM, LM Studio, Ollama or a llama-server on another computer; its models as its
 * /models listed them. Its key, when it needs one, is in Secret Storage (endpointSecretKey).
 */
export interface IModelEndpoint {
	readonly id: string;
	readonly name: string;
	readonly url: string;
	readonly models: readonly string[];
}

/** A model of an endpoint, with its value in the settings and its label in the menus. */
export interface IEndpointModel {
	readonly endpoint: IModelEndpoint;
	readonly model: string;
	readonly value: string;
}

/** Where the key of the endpoint `id` is kept in Secret Storage. */
export function endpointSecretKey(id: string): string {
	return `pollis.apiKey.endpoint.${id}`;
}

/** The value that names the model `model` of `endpoint` in pollis.ask.answerWith and in a tier's model. */
export function endpointModelValue(endpoint: IModelEndpoint, model: string): string {
	return `${ENDPOINT_PREFIX}${endpoint.id}/${model}`;
}

/** The endpoint's address without the slashes after it, to which /models and /chat/completions are added. */
export function endpointBaseUrl(url: string): string {
	return url.trim().replace(/\/+$/, '');
}

/** The endpoints of the setting, those that are not whole left out. */
export function modelEndpoints(configurationService: IConfigurationService): readonly IModelEndpoint[] {
	const value = configurationService.getValue<unknown>(MODEL_ENDPOINTS_SETTING);
	if (!Array.isArray(value)) {
		return [];
	}
	const endpoints: IModelEndpoint[] = [];
	for (const item of value as Partial<IModelEndpoint>[]) {
		if (typeof item?.id === 'string' && item.id && typeof item.url === 'string' && item.url.trim()) {
			endpoints.push({
				id: item.id,
				name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : item.url.trim(),
				url: endpointBaseUrl(item.url),
				models: Array.isArray(item.models) ? item.models.filter((model): model is string => typeof model === 'string' && !!model) : [],
			});
		}
	}
	return endpoints;
}

/** Every model of every endpoint, in the endpoints' order. */
export function endpointModels(endpoints: readonly IModelEndpoint[]): IEndpointModel[] {
	return endpoints.flatMap(endpoint => endpoint.models.map(model => ({ endpoint, model, value: endpointModelValue(endpoint, model) })));
}

/** The model of an endpoint that `value` names, or nothing when it names none of `endpoints`. */
export function endpointModel(value: string | undefined, endpoints: readonly IModelEndpoint[]): IEndpointModel | undefined {
	if (!value?.startsWith(ENDPOINT_PREFIX)) {
		return undefined;
	}
	const rest = value.slice(ENDPOINT_PREFIX.length);
	const slash = rest.indexOf('/');
	if (slash <= 0) {
		return undefined;
	}
	const endpoint = endpoints.find(candidate => candidate.id === rest.slice(0, slash));
	const model = rest.slice(slash + 1);
	return endpoint && model ? { endpoint, model, value } : undefined;
}
