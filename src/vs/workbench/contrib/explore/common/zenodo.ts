/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** The command that opens Zenodo Repository, from Explore > Online Data Sources > Zenodo Repository, with an `IZenodoSearch` when given. */
export const ZENODO_REPOSITORY_COMMAND_ID = 'pollis.explore.zenodo';

/** A search Zenodo Repository opens with, as Browse Text Recognition Models by Script Type opens it on Kraken's community of models. */
export interface IZenodoSearch {
	/** The words searched for. */
	readonly query?: string;
	/** A resource type of Zenodo: `dataset`, `model`, `software` or `publication`; all of them when none. */
	readonly type?: string;
	/** The id of a community of Zenodo, as `ocr_models`, to search only its records. */
	readonly community?: string;
}

/** The community of Zenodo where models that Kraken runs, and so Seshat.jl, are published. */
export const KRAKEN_MODELS_COMMUNITY = 'ocr_models';
