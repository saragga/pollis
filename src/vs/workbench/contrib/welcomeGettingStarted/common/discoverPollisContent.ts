/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

/**
 * One slide of the welcome page's Discover Pollis section: a picture of a feature, where to find it in
 * the menus, and the command that opens it.
 */
export interface IDiscoverPollisEntry {
	readonly id: string;
	/** Menu path to the feature: the top menu, then the submenu (for example Explore, Visualise). */
	readonly menuPath: string;
	readonly title: string;
	readonly description: string;
	/** Label of the link that runs `command`. */
	readonly action: string;
	readonly command: string;
	/** Still picture, relative to `vs/workbench/contrib/welcomeGettingStarted/common/media/discover/`; none for the globe. */
	readonly media?: string;
	/** In place of a picture, a globe the reader can turn, on which Run draws a Riemannian gradient descent. */
	readonly globe?: boolean;
	/** Animated version of `media`, shown unless reduced motion is on. It plays once. */
	readonly animatedMedia?: string;
	/** How long `animatedMedia` plays, in seconds, its latest staggered start included; 9 when left out. */
	readonly animationSeconds?: number;
}

export const discoverPollisEntries: readonly IDiscoverPollisEntry[] = [
	{
		id: 'visualise',
		menuPath: localize('discover.visualise.path', "Explore \u203A Visualise"),
		title: localize('discover.visualise.title', "Visualise Your Data"),
		description: localize('discover.visualise.description', "Thirty-five plot types, from scatter plots and histograms to Sankey diagrams, surfaces and voxel plots."),
		action: localize('discover.visualise.action', "Open Surface Plot"),
		command: 'chiara.explore.dvsf.surface',
		media: 'visualise.still.svg',
		animatedMedia: 'visualise.svg',
		animationSeconds: 11.1,
	},
	{
		id: 'dataLibraries',
		menuPath: localize('discover.dataLibraries.path', "Explore \u203A Online Data Sources"),
		title: localize('discover.dataLibraries.title', "Bring In Real Data"),
		description: localize('discover.dataLibraries.description', "Yahoo Finance, Alpha Vantage, US SEC EDGAR, FRED, the ECB Data Portal, Hugging Face and Kaggle."),
		action: localize('discover.dataLibraries.action', "Open Yahoo Finance"),
		command: 'chiara.explore.adr.yfin',
		media: 'dataLibraries.still.svg',
		animatedMedia: 'dataLibraries.svg',
	},
	{
		id: 'forecasting',
		menuPath: localize('discover.forecasting.path', "Model \u203A Time-Series Forecasting"),
		title: localize('discover.forecasting.title', "Forecast a Time Series"),
		description: localize('discover.forecasting.description', "Fit a model, check it and forecast with intervals. Every panel has runnable Julia code and Next Steps."),
		action: localize('discover.forecasting.action', "Open Time-Series Forecasting"),
		command: 'chiara.statistics.tsf',
		media: 'forecasting.still.svg',
		animatedMedia: 'forecasting.svg',
	},
	{
		id: 'neuralNetworks',
		menuPath: localize('discover.neuralNetworks.path', "Model \u203A Neural Network Architectures"),
		title: localize('discover.neuralNetworks.title', "Build Neural Networks"),
		description: localize('discover.neuralNetworks.description', "Feedforward, recurrent, convolutional and graph networks, transformers, normalising flows and neural ODEs."),
		action: localize('discover.neuralNetworks.action', "Open Feedforward Neural Network"),
		command: 'chiara.statistics.nn.fnn',
		media: 'neuralNetworks.still.svg',
		animatedMedia: 'neuralNetworks.svg',
	},
	{
		id: 'diffusionProcesses',
		menuPath: localize('discover.diffusionProcesses.path', "Simulate"),
		title: localize('discover.diffusionProcesses.title', "Simulate Diffusion Processes"),
		description: localize('discover.diffusionProcesses.description', "Simulate many paths of a stochastic differential equation and watch the spread of outcomes grow."),
		action: localize('discover.diffusionProcesses.action', "Open Diffusion Processes"),
		command: 'chiara.simulate.sde',
		media: 'diffusionProcesses.still.svg',
		animatedMedia: 'diffusionProcesses.svg',
		animationSeconds: 9.7,
	},
	{
		id: 'agentBasedModels',
		menuPath: localize('discover.agentBasedModels.path', "Simulate \u203A Agent-Based Simulation"),
		title: localize('discover.agentBasedModels.title', "Run Agent-Based Models"),
		description: localize('discover.agentBasedModels.description', "Let simple agents follow local rules and see patterns emerge across the whole population."),
		action: localize('discover.agentBasedModels.action', "Open Agent-Based Models"),
		command: 'chiara.simulate.abm',
		media: 'agentBasedModels.still.svg',
		animatedMedia: 'agentBasedModels.svg',
		animationSeconds: 9.8,
	},
	{
		id: 'bayesianOptimisation',
		menuPath: localize('discover.bayesianOptimisation.path', "Optimise \u203A Bayesian Optimisation"),
		title: localize('discover.bayesianOptimisation.title', "Optimise Expensive Functions"),
		description: localize('discover.bayesianOptimisation.description', "A surrogate model chooses where to evaluate next, so the optimum is found in few evaluations."),
		action: localize('discover.bayesianOptimisation.action', "Open Bayesian Optimisation"),
		command: 'chiara.optimise.bopt',
		media: 'bayesianOptimisation.still.svg',
		animatedMedia: 'bayesianOptimisation.svg',
	},
	{
		id: 'riemannianOptimisation',
		menuPath: localize('discover.riemannianOptimisation.path', "Optimise \u203A Optimisation on Riemannian Manifolds"),
		title: localize('discover.riemannianOptimisation.title', "Optimise on Curved Spaces"),
		description: localize('discover.riemannianOptimisation.description', "Riemannian gradient descent walks along great circles to the mean of the world's largest cities. Drag the globe to turn it."),
		action: localize('discover.riemannianOptimisation.action', "Open Optimisation on Riemannian Manifolds"),
		command: 'chiara.optimise.mopt',
		globe: true,
	},
	{
		id: 'reinforcementLearning',
		menuPath: localize('discover.reinforcementLearning.path', "Optimise \u203A Reinforcement Learning"),
		title: localize('discover.reinforcementLearning.title', "Train an Agent by Trial and Error"),
		description: localize('discover.reinforcementLearning.description', "Q-learning spreads the value of the goal across the grid, and the agent follows the learned policy there."),
		action: localize('discover.reinforcementLearning.action', "Open Q-Learning"),
		command: 'chiara.statistics.rl.ql',
		media: 'reinforcementLearning.still.svg',
		animatedMedia: 'reinforcementLearning.svg',
	},
	{
		id: 'askPollis',
		menuPath: localize('discover.askPollis.path', "Help \u203A Ask Pollis"),
		title: localize('discover.askPollis.title', "Ask and See the Sources"),
		description: localize('discover.askPollis.description', "Answers from the wikis, the package vignettes and the Julia manual, with the passages they came from."),
		action: localize('discover.askPollis.action', "Open Ask Pollis"),
		command: 'pollis.askPollis',
		media: 'askPollis.still.svg',
		animatedMedia: 'askPollis.svg',
		animationSeconds: 15,
	},
];
