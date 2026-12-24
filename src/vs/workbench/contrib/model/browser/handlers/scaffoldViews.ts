/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../../base/common/async.js';
import { streamToBuffer } from '../../../../../base/common/buffer.js';
import { sanitizeHtml } from '../../../../../base/browser/domSanitize.js';
import { allowedMarkdownHtmlAttributes, allowedMarkdownHtmlTags } from '../../../../../base/browser/markdownRenderer.js';
import * as marked from '../../../../../base/common/marked/marked.js';
import { escape } from '../../../../../base/common/strings.js';
import { CancellationToken } from '../../../../../base/common/cancellation.js';
import { DisposableMap, DisposableStore } from '../../../../../base/common/lifecycle.js';
import { ResourceSet } from '../../../../../base/common/map.js';
import { isAbsolute } from '../../../../../base/common/path.js';
import { basename, dirname, extname, isEqual, joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize } from '../../../../../nls.js';
import { ICommandService } from '../../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IFileDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IRequestService, isSuccess } from '../../../../../platform/request/common/request.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IPathService } from '../../../../services/path/common/pathService.js';
import { findPollisCabinet, PollisCabinetFolder, pollisCabinetFolderPath } from '../../../pollisCabinet/browser/pollisCabinet.contribution.js';
import { asWebviewUri } from '../../../webview/common/webview.js';
import { IWebview } from '../../../webview/browser/webview.js';
import { IModelInput, IScaffoldPanelData } from '../common/model.types.js';
import { panelSteps } from '../common/tomlPanelData.js';
import { AtrValue, ATR_MODELS_COMMAND_ID, IAtrModelRecord } from '../../../compose/common/askPollis.js';
import { AppResourcePath, FileAccess } from '../../../../../base/common/network.js';
import { PANEL_FONTS } from '../webviews/panelSkins.js';
import { pollisResourceRoots } from './liveResults.js';

/** Junicode 2 (SIL Open Font License, media/fonts/Junicode-OFL.txt), for the text read and the character set of a model. */
const JUNICODE: AppResourcePath = `${PANEL_FONTS}/JunicodeVF-Roman.woff2`;
/**
 * Pollis Medieval Supplement (SIL Open Font License, media/fonts/PollisMedievalSupplement-OFL.txt), the characters of
 * CATMuS Medieval's character set that Junicode lacks, built from its outlines (docs/fonts/source/pollis_medieval_supplement.py).
 */
const SUPPLEMENT: AppResourcePath = `${PANEL_FONTS}/PollisMedievalSupplement-Regular.woff2`;

/**
 * The file inputs and the views of the steps of a Time Arrow panel (webviews/scaffoldViews.ts): the default file of a
 * file input in its folder, OK and Choose..., the default downloaded when it is not there, the image taken shown under
 * the input, and each view's file read and watched, drawn on the page image it names as soon as the REPL writes it.
 */

/** Whether a file input takes the file: one of its types, or any file when its types include `*`. */
function takesType(input: IModelInput, file: URI): boolean {
	return !!input.fileTypes?.some(type => type === '*' || type === extname(file).slice(1).toLowerCase());
}

/** Messages of the file inputs and views. */
export type StepFilesMessage =
	| { command: 'takeFile'; input: string; value: string }
	| { command: 'chooseFile'; input: string; value: string; folder?: boolean }
	| { command: 'runCommand'; id: string; args: string }
	| { command: 'stepViews'; views: readonly { key: string; kind: string; file: string }[] };

/** The outline and baseline of a text line, as points (x, y) on the image. */
interface ILineShape {
	readonly outline: [number, number][];
	readonly baseline: [number, number][];
}

/** The points of an ALTO or PAGE attribute, in any of the forms `x0,y0 x1,y1` and `x0 y0 x1 y1`. */
function attributePoints(value: string | undefined): [number, number][] {
	const numbers = (value?.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
	const points: [number, number][] = [];
	for (let i = 0; i + 1 < numbers.length; i += 2) {
		points.push([numbers[i], numbers[i + 1]]);
	}
	return points;
}

/** The outline and baseline of each text line of an ALTO or PAGE file, in reading order. */
function lineShapes(text: string, alto: boolean): ILineShape[] {
	const shapes: ILineShape[] = [];
	for (const match of text.matchAll(/<(?:\w+:)?TextLine\b(?<attributes>[^>]*)>(?<body>[\s\S]*?)<\/(?:\w+:)?TextLine>/g)) {
		const attributes = match.groups?.attributes ?? '';
		const body = match.groups?.body ?? '';
		const outline = attributePoints(alto
			? /<(?:\w+:)?Polygon\b[^>]*\bPOINTS="(?<points>[^"]*)"/.exec(body)?.groups?.points
			: /<(?:\w+:)?Coords\b[^>]*\bpoints="(?<points>[^"]*)"/.exec(body)?.groups?.points);
		const baseline = attributePoints(alto
			? /\bBASELINE="(?<points>[^"]*)"/.exec(attributes)?.groups?.points
			: /<(?:\w+:)?Baseline\b[^>]*\bpoints="(?<points>[^"]*)"/.exec(body)?.groups?.points);
		shapes.push({ outline, baseline });
	}
	return shapes;
}

/** A region of a page, as a layout analysis model finds it: its outline and its kind. */
interface IRegionShape {
	readonly outline: [number, number][];
	readonly kind: string;
}

/**
 * The regions of an ALTO or PAGE file, in the order the file gives them, each with its outline and kind: the TextBlocks
 * of ALTO with a Shape of their own, their kinds the LABELs of the OtherTags their TAGREFS name, or the TextRegions of
 * PAGE, their kinds in `custom` (`type {type:text;}`); not the blocks Seshat.jl writes for the lines of no region.
 */
function regionShapes(text: string, alto: boolean): IRegionShape[] {
	const regions: IRegionShape[] = [];
	if (alto) {
		const labels = new Map<string, string>();
		for (const match of text.matchAll(/<(?:\w+:)?OtherTag\b(?<attributes>[^>]*)>/g)) {
			const attributes = match.groups?.attributes ?? '';
			const id = /\bID="(?<id>[^"]*)"/.exec(attributes)?.groups?.id;
			const label = /\bLABEL="(?<label>[^"]*)"/.exec(attributes)?.groups?.label;
			if (id && label) {
				labels.set(id, label);
			}
		}
		// A block's own shape comes before its first line
		for (const match of text.matchAll(/<(?:\w+:)?TextBlock\b(?<attributes>[^>]*)>\s*<(?:\w+:)?Shape>\s*<(?:\w+:)?Polygon\b[^>]*\bPOINTS="(?<points>[^"]*)"/g)) {
			const tags = /\bTAGREFS="(?<tags>[^"]*)"/.exec(match.groups?.attributes ?? '')?.groups?.tags ?? '';
			regions.push({ outline: attributePoints(match.groups?.points), kind: tags.split(/\s+/).map(tag => labels.get(tag)).find(label => !!label) ?? '' });
		}
	} else {
		for (const match of text.matchAll(/<(?:\w+:)?TextRegion\b(?<attributes>[^>]*)>\s*<(?:\w+:)?Coords\b[^>]*\bpoints="(?<points>[^"]*)"/g)) {
			const attributes = match.groups?.attributes ?? '';
			if (/\bid="textblock_/.test(attributes)) {
				continue;
			}
			regions.push({ outline: attributePoints(match.groups?.points), kind: /\bcustom="[^"]*\btype:(?<kind>[^;"]*)/.exec(attributes)?.groups?.kind ?? '' });
		}
	}
	return regions;
}

/** A path as Julia's `expanduser` reads it, `~` being the home folder; a relative path is not one the page can find. */
function pathUri(path: string, home: URI): URI | undefined {
	const value = path.trim();
	if (value === '~' || value.startsWith('~/')) {
		return joinPath(home, value.slice(2));
	}
	return isAbsolute(value) ? URI.file(value) : undefined;
}

/**
 * Page order, as Seshat.jl's `page_files` sorts the pages of a folder: the names compared run by run, a run of
 * digits before any other and two of them by their numbers, so that `f9.jpg` comes before `f10.jpg`.
 */
function comparePageNames(one: string, other: string): number {
	const runs = (name: string) => name.match(/\d+|\D+/g) ?? [];
	const a = runs(one);
	const b = runs(other);
	for (let i = 0; i < Math.min(a.length, b.length); i++) {
		const digitsA = /^\d/.test(a[i]);
		const digitsB = /^\d/.test(b[i]);
		if (digitsA !== digitsB) {
			return digitsA ? -1 : 1;
		}
		if (digitsA) {
			const byNumber = BigInt(a[i]) < BigInt(b[i]) ? -1 : BigInt(a[i]) > BigInt(b[i]) ? 1 : 0;
			if (byNumber !== 0) {
				return byNumber;
			}
		}
		if (a[i] !== b[i]) {
			return a[i] < b[i] ? -1 : 1;
		}
	}
	return a.length - b.length;
}

/**
 * The image a lines or results file names: a path, or a name relative to the file's folder; when it is not there, the
 * file of that name next to it, or in the folder above it, as Seshat.jl's `read_page` finds it.
 */
async function namedImage(name: string, file: URI, fileService: IFileService): Promise<URI | undefined> {
	if (!name) {
		return undefined;
	}
	const given = isAbsolute(name) ? URI.file(name) : joinPath(dirname(file), name);
	const fileName = name.split(/[\\/]/).pop() ?? name;
	for (const candidate of [given, joinPath(dirname(file), fileName), joinPath(dirname(dirname(file)), fileName)]) {
		if (await fileService.exists(candidate)) {
			return candidate;
		}
	}
	return undefined;
}

/**
 * A Markdown file (`text`, read from `file`) as the HTML of a `markdown` view, sanitized: its formulas, between `$$` or
 * `$`, kept as their LaTeX source in code, never rendered nor read as Markdown; each picture it names by a relative path
 * loaded from beside it, at the address `pageUri` gives.
 */
function markdownHtml(text: string, file: URI, pageUri: (file: URI) => string): string {
	const formulas: string[] = [];
	const held = text.replace(/\$\$(?<display>[\s\S]+?)\$\$|\$(?<inline>[^$\n]+?)\$/g, (match: string) => {
		formulas.push(match.trim());
		return `PollisFormula${formulas.length - 1}End`;
	});
	const rendered = new marked.Marked().parse(held, { async: false, gfm: true });
	const html = rendered
		.replace(/PollisFormula(?<index>\d+)End/g, (_match: string, index: string) => {
			const formula = formulas[Number(index)] ?? '';
			return `<code class="${formula.startsWith('$$') ? 'formula display' : 'formula'}">${escape(formula)}</code>`;
		})
		.replace(/(?<before><img\b[^>]*?\ssrc=")(?<source>[^"]+)"/g, (match: string, before: string, source: string) =>
			/^[a-z][a-z0-9+.-]*:/i.test(source) || isAbsolute(source) ? match : `${before}${pageUri(joinPath(dirname(file), source))}"`);
	return sanitizeHtml(html, {
		allowedTags: { override: allowedMarkdownHtmlTags },
		allowedAttributes: { override: [...allowedMarkdownHtmlAttributes, 'class'] },
	}).toString();
}

/**
 * The model in one row (`record`, as Seshat's `model_record` writes it) of a description of a model's weights, its
 * values those of a cell of a table: a text, number, yes or no, or nothing; its settings of training each such a value.
 */
function atrRecord(value: unknown, modelType: 'recognition' | 'segmentation'): IAtrModelRecord | undefined {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		return undefined;
	}
	const cell = (item: unknown): AtrValue => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' ? item : item === null || item === undefined ? null : JSON.stringify(item);
	const fields: Record<string, AtrValue> = {};
	for (const [key, item] of Object.entries(value)) {
		if (key !== 'hyper_params') {
			fields[key] = cell(item);
		}
	}
	const settings = (value as Record<string, unknown>).hyper_params;
	const hyperParams: Record<string, AtrValue> | null = typeof settings === 'object' && settings !== null && !Array.isArray(settings) ? {} : null;
	if (hyperParams) {
		for (const [key, item] of Object.entries(settings as Record<string, unknown>)) {
			hyperParams[key] = cell(item);
		}
	}
	return { ...fields, model_type: modelType, sha256: typeof fields.sha256 === 'string' ? fields.sha256 : null, hyper_params: hyperParams };
}

/**
 * A folder named as `folder` inputs name one (`data/examples`): in the open Pollis Cabinet, otherwise in ~/.pollis, as
 * the default file of a file input is found.
 */
export async function pollisNamedFolder(name: string, fileService: IFileService, pathService: IPathService, workspaceContextService: IWorkspaceContextService, configurationService: IConfigurationService): Promise<URI> {
	const workspace = await findPollisCabinet(workspaceContextService, fileService, configurationService);
	const [kind, ...rest] = name.split('/');
	return workspace
		? joinPath(await pollisCabinetFolderPath(fileService, workspace, kind as PollisCabinetFolder), ...rest)
		: joinPath(await pathService.userHome({ preferLocal: true }), '.pollis', name);
}

export function createStepFilesWiring(
	webview: IWebview,
	disposables: DisposableStore,
	data: IScaffoldPanelData,
	fileService: IFileService,
	pathService: IPathService,
	workspaceContextService: IWorkspaceContextService,
	configurationService: IConfigurationService,
	fileDialogService: IFileDialogService,
	requestService: IRequestService,
	commandService: ICommandService,
): { postDefaults(): Promise<void>; handle(message: StepFilesMessage): Promise<void> } {
	const inputs = panelSteps(data).flatMap(step => step.inputs).filter(input => input.fileTypes?.length);

	/** The folders whose images the page shows: a new one is added to the roots, which changes nothing else of the page. */
	const roots = new Map<string, URI>();
	// The files of Pollis the page may load at any time: the fonts of its skin, the scripts of its live charts
	for (const root of pollisResourceRoots(data)) {
		roots.set(root.toString(), root);
	}
	/** The address under which the page loads `file`, an image or the font, its folder added to the roots the page may read. */
	const pageUri = (file: URI): string => {
		const folder = dirname(file);
		if (!roots.has(folder.toString())) {
			roots.set(folder.toString(), folder);
			webview.localResourcesRoot = [...roots.values()];
		}
		return asWebviewUri(file).toString(true);
	};

	const namedFolder = (name: string) => pollisNamedFolder(name, fileService, pathService, workspaceContextService, configurationService);
	/** The default file of a file input: its name in its folder, or as written when it is a path. */
	const defaultFile = async (input: IModelInput): Promise<URI | undefined> => {
		const name = input.default ?? '';
		if (!name) {
			return undefined;
		}
		const home = await pathService.userHome({ preferLocal: true });
		return pathUri(name, home) ?? (input.defaultFolder ? joinPath(await namedFolder(input.defaultFolder), name) : undefined);
	};

	/**
	 * The files of this use of the panel: those written since it opened, and those taken with OK or Choose.... A view
	 * shows only these, so that a file left by an earlier use is not shown when the panel opens.
	 */
	const current = new ResourceSet();
	const opened = Date.now();
	/** Whether `file` is one of this use of the panel: taken, seen being written, or written since the panel opened, as another page's file is. */
	const ofThisUse = async (file: URI): Promise<boolean> => {
		if (current.has(file)) {
			return true;
		}
		try {
			return (await fileService.stat(file)).mtime >= opened;
		} catch {
			return false;
		}
	};

	/** The pages of the folder `folder`: its files of the input's types, in page order, hidden ones and those write_texts writes left out. */
	const folderPages = async (input: IModelInput, folder: URI): Promise<URI[]> => {
		const children = (await fileService.resolve(folder)).children ?? [];
		return children
			.filter(child => !child.isDirectory && !child.name.startsWith('.') && !child.name.toLowerCase().endsWith('.transcription.xml')
				&& takesType(input, child.resource))
			.sort((a, b) => comparePageNames(a.name, b.name))
			.map(child => child.resource);
	};

	/**
	 * Takes the file of `input`: the path written, a name alone in the folder of the default, or the default when
	 * nothing is written, downloaded when it is not there and the input says from where. The page shows it, or why not.
	 */
	const takeFile = async (input: IModelInput, value: string, fill: boolean): Promise<void> => {
		const home = await pathService.userHome({ preferLocal: true });
		const byDefault = await defaultFile(input);
		const file = !value ? byDefault : pathUri(value, home) ?? (byDefault ? joinPath(dirname(byDefault), value) : undefined);
		const post = (message: object) => webview.postMessage({ command: 'fileTaken', input: input.id, ...message });
		if (!file) {
			post({ error: localize('scaffoldViews.noFile', "Write the path of the file, or choose it.") });
			return;
		}
		const pagesByDefault = !!input.downloadNames?.length && !!byDefault && isEqual(file, byDefault);
		if (!pagesByDefault && !await fileService.exists(file) && !takesType(input, file)) {
			post({ error: localize('scaffoldViews.wrongType', "{0} is not one of the files this field takes: {1}.", basename(file), input.fileTypes?.map(type => `.${type}`).join(', ') ?? '') });
			return;
		}
		// The default downloaded, when it is not there and the input says from where: one file, or each of the pages of a
		// folder that is missing
		const missing = pagesByDefault
			? (await Promise.all((input.downloadNames ?? []).map(async name => await fileService.exists(joinPath(file, name)) ? undefined : name))).filter((name): name is string => !!name)
			: await fileService.exists(file) ? [] : [''];
		if (missing.length) {
			if (!input.downloadUrl || !byDefault || !isEqual(file, byDefault)) {
				post({ error: localize('scaffoldViews.notThere', "{0} is not there.", value || file.fsPath) });
				return;
			}
			post({ downloading: true, name: basename(file) });
			for (const name of missing) {
				const target = name ? joinPath(file, name) : file;
				try {
					const url = name ? input.downloadUrl.replace('{name}', encodeURIComponent(name)) : input.downloadUrl;
					const context = await requestService.request({ type: 'GET', url, callSite: 'scaffold.fileInput' }, CancellationToken.None);
					if (!isSuccess(context)) {
						post({ error: localize('scaffoldViews.downloadStatus', "{0} could not be downloaded: the server returned {1}.", basename(target), context.res.statusCode ?? '?') });
						return;
					}
					await fileService.writeFile(target, await streamToBuffer(context.stream));
				} catch (error) {
					post({ error: localize('scaffoldViews.downloadFailed', "{0} could not be downloaded: {1}", basename(target), error instanceof Error ? error.message : String(error)) });
					return;
				}
			}
		}
		// A folder, for an input that takes one: its pages, the first shown, and a page switcher in the windows that show them
		if (input.folders && (await fileService.stat(file)).isDirectory) {
			const pages = await folderPages(input, file);
			if (!pages.length) {
				post({ error: localize('scaffoldViews.noPages', "{0} has no files this field takes: {1}.", basename(file), input.fileTypes?.map(type => `.${type}`).join(', ') ?? '') });
				return;
			}
			post({
				path: file.fsPath, fill: fill && !!value, folder: true, name: basename(file),
				pages: pages.map(page => ({ path: page.fsPath, name: basename(page), image: input.preview ? pageUri(page) : undefined })),
				image: input.preview ? pageUri(pages[0]) : undefined,
			});
			return;
		}
		if (!takesType(input, file)) {
			post({ error: localize('scaffoldViews.wrongType', "{0} is not one of the files this field takes: {1}.", basename(file), input.fileTypes?.map(type => `.${type}`).join(', ') ?? '') });
			return;
		}
		// A file taken with OK or Choose... is shown by any view of it, as one the panel's code writes
		current.add(file);
		const image = input.preview ? pageUri(file) : undefined;
		post({ path: file.fsPath, fill: fill && !!value, image, pages: [{ path: file.fsPath, name: basename(file), image }] });
	};

	/** Each view's file read now and whenever it, or the image it names, changes. */
	const views = disposables.add(new DisposableMap<string, DisposableStore>());
	const readView = async (key: string, kind: string, file: URI): Promise<void> => {
		const post = (message: object) => webview.postMessage({ command: 'stepViewData', key, name: basename(file), ...message });
		if (!await fileService.exists(file) || !await ofThisUse(file)) {
			post({ found: false });
			return;
		}
		try {
			const text = (await fileService.readFile(file)).value.toString();
			if (kind === 'layout') {
				const alto = /<(?:\w+:)?alto\b/.test(text);
				if (!alto && !/<(?:\w+:)?PcGts\b/.test(text)) {
					post({ found: false, error: localize('scaffoldViews.notLayout', "{0} is neither an ALTO nor a PAGE file.", basename(file)) });
					return;
				}
				const name = (alto ? /<(?:\w+:)?fileName>\s*(?<name>[^<]*?)\s*<\//.exec(text) : /<(?:\w+:)?Page\b[^>]*\bimageFilename="(?<name>[^"]*)"/.exec(text))?.groups?.name ?? '';
				const image = await namedImage(name, file, fileService);
				post({ found: true, shapes: lineShapes(text, alto), regions: regionShapes(text, alto), image: image ? pageUri(image) : undefined });
			} else if (kind === 'model' || kind === 'weights') {
				// A recognition or segmentation model, as write_model_summary writes it: its layers, and its character set or the kinds
				// of object it finds, drawn by the page
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const tables = (value: unknown) => (Array.isArray(value) ? value : []).filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
				const layers = tables(record.layers);
				const labels = tables(record.labels);
				if (!layers.length) {
					post({ found: false, error: localize('scaffoldViews.notModel', "{0} describes no layers of a model.", basename(file)) });
					return;
				}
				const modelType = record.model_type === 'segmentation' ? 'segmentation' : 'recognition';
				const classes = tables(record.classes);
				const boundingRegions = Array.isArray(record.bounding_regions) ? record.bounding_regions.filter((region): region is string => typeof region === 'string') : [];
				// The checks of check_model, when the description has them, drawn above the model's windows
				const checks = typeof record.checks === 'object' && record.checks !== null && !Array.isArray(record.checks) ? record.checks : null;
				// The name of a network of its own kind, which has no VGSL code, as PP-OCRv6 [Medium]
				const architecture = !record.vgsl && typeof record.architecture === 'string' && record.architecture ? record.architecture : null;
				// The metadata of the weights: the model kept in PollisATR, with the models kept before, of its kind, in one table
				const row = kind === 'weights' ? atrRecord(record.record, modelType) : undefined;
				const models = row ? await commandService.executeCommand<readonly IAtrModelRecord[]>(ATR_MODELS_COMMAND_ID, row).catch(() => undefined) : undefined;
				post({ found: true, model: { name: typeof record.name === 'string' ? record.name : '', modelType, input: record.input, weights: record.weights, layers, labels, classes, topline: typeof record.topline === 'boolean' ? record.topline : null, lines: record.lines === 'boxes' ? 'boxes' : null, boundingRegions, checks, architecture, metadata: tables(record.metadata) }, models: models ?? (row ? [row] : undefined), current: row?.sha256 ?? null, currentLabel: row?.label ?? null });
			} else if (kind === 'rules') {
				// What a model takes and gives, as write_rules_summary writes it: its input, and its character set or the kinds of
				// object it finds
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const tables = (value: unknown) => (Array.isArray(value) ? value : []).filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
				const modelType = record.model_type === 'segmentation' ? 'segmentation' : 'recognition';
				const boundingRegions = Array.isArray(record.bounding_regions) ? record.bounding_regions.filter((region): region is string => typeof region === 'string') : [];
				post({ found: true, model: { name: typeof record.name === 'string' ? record.name : '', modelType, input: record.input, labels: tables(record.labels), classes: tables(record.classes), topline: typeof record.topline === 'boolean' ? record.topline : null, lines: record.lines === 'boxes' ? 'boxes' : null, boundingRegions, normalization: typeof record.normalization === 'string' ? record.normalization : '' } });
			} else if (kind === 'tensors') {
				// The tensors of a model's weights, from the description write_model_summary writes
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const tensors = (Array.isArray(record.tensors) ? record.tensors : [])
					.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && typeof item.name === 'string')
					.map(item => ({ name: item.name as string, shape: Array.isArray(item.shape) ? item.shape.filter((size): size is number => typeof size === 'number') : [], dtype: typeof item.dtype === 'string' ? item.dtype : '', count: typeof item.count === 'number' ? item.count : 0 }));
				if (!tensors.length) {
					post({ found: false, error: localize('scaffoldViews.noTensors', "{0} lists no tensors: it was written by an earlier version of Seshat.jl.", basename(file)) });
					return;
				}
				post({ found: true, tensors, weights: typeof record.weights === 'number' ? record.weights : null, modelName: typeof record.name === 'string' ? record.name : '' });
			} else if (kind === 'graph') {
				// The ONNX graphs of a model's networks, as write_graph_summary writes them: the networks, and the operators with
				// their nodes in each network
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const items = (value: unknown) => (Array.isArray(value) ? value : []).filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
				const textOf = (value: unknown) => typeof value === 'string' ? value : '';
				const numberOf = (value: unknown) => typeof value === 'number' ? value : 0;
				const networks = items(record.networks).map(item => ({ file: textOf(item.file), height: numberOf(item.height), width: numberOf(item.width), opset: numberOf(item.opset), nodes: numberOf(item.nodes) }));
				const operators = items(record.operators).map(item => ({ op: textOf(item.op), role: textOf(item.role), computes: textOf(item.computes), counts: (Array.isArray(item.counts) ? item.counts : []).map(numberOf) }));
				if (!networks.length) {
					post({ found: false, error: localize('scaffoldViews.noGraph', "{0} describes no ONNX graph.", basename(file)) });
					return;
				}
				const unknown = (Array.isArray(record.unknown) ? record.unknown : []).filter((op): op is string => typeof op === 'string');
				post({ found: true, networks, operators, unknown, modelName: textOf(record.name), architecture: textOf(record.architecture) });
			} else if (kind === 'systems') {
				// The error rates of the text recognition systems compared, over the pages and over the sample of lines, with the lines read
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const rate = (value: unknown) => typeof value === 'number' ? value : null;
				const rows = (value: unknown) => (Array.isArray(value) ? value : [])
					.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && typeof item.name === 'string')
					.map(item => ({ name: item.name as string, count: typeof item.count === 'number' ? item.count : 0, cer: rate(item.cer), wer: rate(item.wer) }));
				const sample = (Array.isArray(record.sample) ? record.sample : [])
					.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
					.map(item => ({
						file: typeof item.file === 'string' ? item.file : '', page: typeof item.page === 'string' ? item.page : '',
						line: typeof item.line === 'number' ? item.line : 0, truth: typeof item.truth === 'string' ? item.truth : '',
						readings: (Array.isArray(item.readings) ? item.readings : []).map(reading => typeof reading === 'string' ? reading : ''),
					}));
				post({ found: true, pages: rows(record.pages), lines: rows(record.lines), sample });
			} else if (kind === 'text') {
				post({ found: true, text });
			} else if (kind === 'markdown') {
				post({ found: true, html: markdownHtml(text, file, pageUri) });
			} else if (kind === 'training') {
				// The progress of a training, as Seshat's training_progress writes it after each epoch: of a recognition model,
				// with the error rates of the validation lines; of a line detection model, with the validation metrics of its
				// pages; of a layout analysis model (PP-DocLayoutV4), with the mean average precision and loss of its pages
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const number = (value: unknown) => typeof value === 'number' ? value : null;
				const strings = (value: unknown) => (Array.isArray(value) ? value : []).filter((item): item is string => typeof item === 'string');
				const layout = Array.isArray(record.training_pages);
				const regions = Array.isArray(record.added_kinds);
				const epochs = (Array.isArray(record.epochs) ? record.epochs : [])
					.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && typeof item.epoch === 'number')
					.map(item => ({
						epoch: item.epoch as number, loss: number(item.loss), cer: number(item.cer), wer: number(item.wer), meanIu: number(item.mean_iu),
						accuracy: number(item.accuracy), f1: number(item.f1), map: number(item.map), map50: number(item.map50),
						validationLoss: number(item.validation_loss), rate: number(item.learning_rate), seconds: number(item.seconds),
					}));
				post({
					found: true, state: typeof record.state === 'string' ? record.state : '', message: typeof record.message === 'string' ? record.message : '',
					epochs, best: number(record.best), layout, regions,
					trainingLines: layout ? strings(record.training_pages).length : number(record.training_lines),
					validationLines: layout ? strings(record.validation_pages).length : number(record.validation_lines),
					skippedLines: number(record.skipped_lines),
					added: strings(regions ? record.added_kinds : layout ? record.added_classes : record.added_characters), removed: strings(layout ? record.removed_classes : record.removed_characters),
				});
			} else if (kind === 'alphabet') {
				// The characters wanted of a transcription in one or more normalization forms, as write_alphabet writes them:
				// each character with its code points, category, kind, note and count; a file of one form alone, without
				// `forms`, as earlier versions wrote it
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const objects = (value: unknown) => (Array.isArray(value) ? value : []).filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null);
				const forms = (Array.isArray(record.forms) ? objects(record.forms) : [record]).map(form => {
					// Its kinds are words to show as they are, not the keys of a model's kinds
					const rows = objects(form.characters).filter(row => typeof row.text === 'string').map(row => ({ text: row.text, codepoints: Array.isArray(row.codepoints) ? row.codepoints.filter(point => typeof point === 'string') : [], category: typeof row.category === 'string' ? row.category : '', kindText: typeof row.kind === 'string' ? row.kind : '', note: typeof row.note === 'string' ? row.note : '', count: typeof row.count === 'number' ? row.count : 0 }));
					return { form: typeof form.form === 'string' ? form.form : '', characters: rows, total: typeof form.total === 'number' ? form.total : null };
				}).filter(form => form.characters.length);
				if (!forms.length) {
					post({ found: false, error: localize('scaffoldViews.notAlphabet', "{0} lists no characters.", basename(file)) });
					return;
				}
				post({ found: true, alphabet: { forms } });
			} else if (kind === 'textCompare') {
				// The text read on each page beside its benchmark transcription, as write_comparison writes it: each text cut into
				// runs that match the other text or not, with the character and word error rates of the page and of all the pages,
				// and, from Seshat 0.1.8, the letters and words of the benchmark and those read wrongly
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const rate = (value: unknown) => typeof value === 'number' && isFinite(value) ? value : null;
				const runs = (value: unknown) => (Array.isArray(value) ? value : [])
					.filter((run): run is Record<string, unknown> => typeof run === 'object' && run !== null && typeof run.text === 'string')
					.map(run => ({ text: run.text as string, same: run.same === true }));
				const counts = (value: Record<string, unknown>) => ({ characters: rate(value.characters), words: rate(value.words), characterErrors: rate(value.character_errors), wordErrors: rate(value.word_errors) });
				const pages = (Array.isArray(record.pages) ? record.pages : [])
					.filter((page): page is Record<string, unknown> => typeof page === 'object' && page !== null)
					.map(page => ({ name: typeof page.name === 'string' ? page.name : '', cer: rate(page.cer), wer: rate(page.wer), ...counts(page), read: runs(page.read), truth: runs(page.truth) }));
				if (!pages.length) {
					post({ found: false, error: localize('scaffoldViews.notComparison', "{0} compares no pages.", basename(file)) });
					return;
				}
				// The pages left out, their benchmark transcription only partly transcribed, with its lines transcribed and all its lines
				const count = (value: unknown) => typeof value === 'number' && isFinite(value) ? value : 0;
				const leftOut = (Array.isArray(record.left_out) ? record.left_out : [])
					.filter((page): page is Record<string, unknown> => typeof page === 'object' && page !== null && typeof page.name === 'string')
					.map(page => ({ name: page.name as string, transcribed: count(page.transcribed), lines: count(page.lines) }));
				post({ found: true, comparison: { pages, cer: rate(record.cer), wer: rate(record.wer), ...counts(record), leftOut } });
			} else {
				const json: unknown = JSON.parse(text);
				const record = typeof json === 'object' && json !== null ? json as Record<string, unknown> : {};
				const lines = (Array.isArray(record.lines) ? record.lines : []).filter((line): line is Record<string, unknown> => typeof line === 'object' && line !== null);
				const shapes = lines.map(line => ({ outline: Array.isArray(line.boundary) ? attributePoints(JSON.stringify(line.boundary)) : [], baseline: [] }));
				// The text read cut where the colour of its ink changes: red for rubrication, struck for
				// black ink struck through in red, a correction
				const runs = (line: Record<string, unknown>) => (Array.isArray(line.runs) ? line.runs : [])
					.filter((run): run is Record<string, unknown> => typeof run === 'object' && run !== null && typeof run.text === 'string')
					.map(run => ({ text: run.text as string, red: run.colour === 'red', struck: run.colour === 'struck' }));
				const texts = lines.map(line => ({ text: typeof line.text === 'string' ? line.text : '', transcription: typeof line.transcription === 'string' ? line.transcription : '', runs: runs(line) }));
				const image = await namedImage(typeof record.image === 'string' ? record.image : '', file, fileService);
				post({ found: true, shapes, lines: texts, image: image ? pageUri(image) : undefined });
			}
		} catch (error) {
			post({ found: false, error: localize('scaffoldViews.unreadable', "{0} cannot be read: {1}", basename(file), error instanceof Error ? error.message : String(error)) });
		}
	};
	/**
	 * Watches the folder of a view's file, where the REPL writes it; a folder not made yet (the example's, before its
	 * page is downloaded) is watched for through the nearest folder above it that is there, one folder down at a time.
	 */
	const watchView = async (key: string, kind: string, file: URI): Promise<void> => {
		const store = new DisposableStore();
		views.set(key, store);
		const reread = store.add(new RunOnceScheduler(() => readView(key, kind, file), 300));
		let watched = dirname(file);
		while (!await fileService.exists(watched) && !isEqual(dirname(watched), watched)) {
			watched = dirname(watched);
		}
		const folderThere = isEqual(watched, dirname(file));
		if (!folderThere) {
			// A file in a folder not made yet cannot be left by an earlier use
			current.add(file);
		}
		const watcher = store.add(fileService.createWatcher(watched, { recursive: false, excludes: [] }));
		store.add(watcher.onDidChange(event => {
			if (folderThere) {
				if (event.affects(file)) {
					current.add(file);
				}
				if (event.affects(file) || event.affects(dirname(file))) {
					reread.schedule();
				}
			} else {
				// A folder on the way to the file is made: watched from the next one down
				void watchView(key, kind, file);
			}
		}));
		await readView(key, kind, file);
	};
	const watchViews = async (message: Extract<StepFilesMessage, { command: 'stepViews' }>): Promise<void> => {
		const home = await pathService.userHome({ preferLocal: true });
		const shown = new Set<string>();
		for (const view of Array.isArray(message.views) ? message.views : []) {
			if (typeof view?.key !== 'string' || typeof view.file !== 'string') {
				continue;
			}
			shown.add(view.key);
			const file = pathUri(view.file, home);
			if (!file) {
				views.deleteAndDispose(view.key);
				webview.postMessage({ command: 'stepViewData', key: view.key, found: false });
				continue;
			}
			// A network from its VGSL is written as a model is, without the weights' character set or kinds of object; the
			// metadata of a model's weights is read from its description, and the model kept in PollisATR
			await watchView(view.key, view.kind === 'architecture' ? 'model' : view.kind === 'layout' || view.kind === 'model' || view.kind === 'weights' || view.kind === 'textCompare' || view.kind === 'alphabet' || view.kind === 'rules' || view.kind === 'tensors' || view.kind === 'systems' || view.kind === 'text' || view.kind === 'markdown' || view.kind === 'training' || view.kind === 'graph' ? view.kind : 'lineText', file);
		}
		for (const key of [...views.keys()]) {
			if (!shown.has(key)) {
				views.deleteAndDispose(key);
			}
		}
	};

	return {
		/** The default of each file input in its folder, its name in grey, and the image it shows when it is there. */
		postDefaults: async () => {
			// Junicode and its supplement, for the characters of medieval manuscripts that the fonts of the system may lack,
			// to a page with views
			if (panelSteps(data).some(step => step.views?.length)) {
				webview.postMessage({ command: 'viewFont', url: pageUri(FileAccess.asFileUri(JUNICODE)), supplement: pageUri(FileAccess.asFileUri(SUPPLEMENT)) });
			}
			for (const input of inputs) {
				const file = await defaultFile(input);
				if (!file) {
					continue;
				}
				// The preview shows the image only once the file is taken with OK or chosen, never when the panel opens
				webview.postMessage({ command: 'setInputDefault', input: input.id, value: file.fsPath, placeholder: input.default });
				// A default folder of pages: its pages, known by name before they are downloaded, for the views and the page switcher
				if (input.folders && input.downloadNames?.length) {
					webview.postMessage({ command: 'setInputPages', input: input.id, pages: input.downloadNames.map(name => ({ path: joinPath(file, name).fsPath, name })) });
				}
			}
		},
		handle: async message => {
			if (message.command === 'stepViews') {
				await watchViews(message);
				return;
			}
			// A button of a file input or a step runs its command, only one the panel declares, with the argument it declares
			if (message.command === 'runCommand') {
				const button = [...inputs.flatMap(input => input.buttons ?? []), ...panelSteps(data).flatMap(step => step.buttons ?? [])].find(candidate => candidate.command === message.id && (candidate.args ?? '') === message.args);
				if (button) {
					await commandService.executeCommand(button.command, ...(button.args ? [JSON.parse(button.args)] : []));
				}
				return;
			}
			const input = inputs.find(candidate => candidate.id === message.input);
			if (!input) {
				return;
			}
			if (message.command === 'takeFile') {
				await takeFile(input, typeof message.value === 'string' ? message.value.trim() : '', true);
				return;
			}
			// Choose... (or Choose a Folder...): opened at the folder of the file written, else where the input says, else at
			// the folder of its default
			const home = await pathService.userHome({ preferLocal: true });
			const current = typeof message.value === 'string' ? pathUri(message.value, home) : undefined;
			const byDefault = await defaultFile(input);
			const candidates = [current && dirname(current), input.chooseFrom ? await namedFolder(input.chooseFrom) : undefined, byDefault && dirname(byDefault)];
			let defaultUri = home;
			for (const candidate of candidates) {
				if (candidate && await fileService.exists(candidate)) {
					defaultUri = candidate;
					break;
				}
			}
			const folder = message.folder === true && !!input.folders;
			const picked = await fileDialogService.showOpenDialog(folder ? {
				title: input.chooseFolderLabel?.replace(/\.\.\.$/, '') || localize('scaffoldViews.chooseFolderTitle', "Choose the Folder"),
				canSelectFiles: false,
				canSelectFolders: true,
				canSelectMany: false,
				defaultUri,
			} : {
				title: input.chooseLabel?.replace(/\.\.\.$/, '') || localize('scaffoldViews.chooseTitle', "Choose the File"),
				canSelectFiles: true,
				canSelectFolders: false,
				canSelectMany: false,
				defaultUri,
				filters: [{ name: input.label, extensions: input.fileTypes ?? [] }],
			});
			if (picked?.[0]) {
				await takeFile(input, picked[0].fsPath, true);
			}
		},
	};
}
