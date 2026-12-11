/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Whether a model of this computer, as language-julia.pollisInstalledModels answers it, chats, so that it can answer
 * or run an agent: not an embedding model, a reranker or a decision model. A model whose kind cannot be read is taken
 * to chat.
 */
export function isChatModel(model: { readonly kind?: string }): boolean {
	return model.kind !== 'embedding' && model.kind !== 'reranker' && model.kind !== 'decision';
}
