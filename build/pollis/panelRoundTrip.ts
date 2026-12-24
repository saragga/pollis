/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Check the return trip of every panel, its data to TOML to its data, without Pollis running:
//
//   node build/pollis/panelRoundTrip.ts [<panel>.toml ...]
//
// For every panel TOML (src/vs/workbench/contrib/model/browser/webviews/<id>.toml, or a toolbox extension's
// toolboxes/pollis-toolbox-*/panels/<id>.toml, or those named), of any style, the panel's data is made as the build
// makes it (its reference keys expanded, then tomlToPanelData), carried as JSON, as Open as Notebook carries a
// Classical panel's in the notebook's metadata, written as TOML as Open as Panel and Save Panel As write it
// (panelDataToml), and read again: the data and the [meta] read again must be those of the panel. Each panel that
// differs is listed with the first place it differs, and the panels of each style are counted.

import * as fs from 'fs';
import * as path from 'path';
import { panelDataToml } from '../../src/vs/workbench/contrib/model/browser/common/panelToml.ts';
import { parseToml, tomlToPanelData, type TomlValue } from '../../src/vs/workbench/contrib/model/browser/common/tomlPanelData.ts';
import { expandReferenceKeys, readReferencesDatabase } from '../lib/pollis-bib.ts';

const ROOT = path.join(import.meta.dirname, '..', '..');
const WEBVIEWS_DIR = path.join(ROOT, 'src', 'vs', 'workbench', 'contrib', 'model', 'browser', 'webviews');
/** The toolbox sources: a clone of Trumpingtons/pollis-toolboxes, ignored by Pollis' git. */
const TOOLBOXES_DIR = path.join(ROOT, 'toolboxes');

/** Every panel TOML, built in and of the toolboxes. */
function panelTomls(): string[] {
	const builtIn = fs.readdirSync(WEBVIEWS_DIR).filter(file => file.endsWith('.toml')).map(file => path.join(WEBVIEWS_DIR, file));
	const toolboxes = fs.existsSync(TOOLBOXES_DIR) ? fs.readdirSync(TOOLBOXES_DIR).filter(name => name.startsWith('pollis-toolbox-')).flatMap(name => {
		const panels = path.join(TOOLBOXES_DIR, name, 'panels');
		return fs.existsSync(panels) ? fs.readdirSync(panels).filter(file => file.endsWith('.toml')).map(file => path.join(panels, file)) : [];
	}) : [];
	return [...builtIn, ...toolboxes];
}

/**
 * The first place where `actual` and `expected` differ, as a path of keys and indices, with the two values there; a key
 * set to undefined is the same as no key, as the panel's compiled data and JSON have it.
 */
function firstDifference(actual: unknown, expected: unknown, where = ''): string | undefined {
	if (Object.is(actual, expected)) {
		return undefined;
	}
	if (Array.isArray(actual) && Array.isArray(expected)) {
		for (let index = 0; index < Math.max(actual.length, expected.length); index++) {
			const found = firstDifference(actual[index], expected[index], `${where}[${index}]`);
			if (found) {
				return found;
			}
		}
		return undefined;
	}
	if (typeof actual === 'object' && actual !== null && typeof expected === 'object' && expected !== null && !Array.isArray(actual) && !Array.isArray(expected)) {
		const keys = new Set([...Object.keys(actual), ...Object.keys(expected)]);
		for (const key of keys) {
			const found = firstDifference((actual as TomlValue)[key], (expected as TomlValue)[key], where ? `${where}.${key}` : key);
			if (found) {
				return found;
			}
		}
		return undefined;
	}
	const shown = (value: unknown) => value === undefined ? 'nothing' : JSON.stringify(value).slice(0, 120);
	return `${where || 'the data'}: ${shown(actual)} where the panel has ${shown(expected)}`;
}

/** The name of a panel's style, as the count gives it. */
function styleName(style: unknown): string {
	return style === 'timeArrow' ? 'Time Arrow' : style === 'minimal' ? 'Minimal' : style === 'wild' ? 'Wild' : 'Classical';
}

async function main(): Promise<void> {
	const database = await readReferencesDatabase(ROOT);
	const named = process.argv.slice(2).map(file => path.resolve(file));
	const failures: string[] = [];
	const counted = new Map<string, { panels: number; same: number }>();
	for (const file of named.length ? named : panelTomls()) {
		const name = path.relative(ROOT, file);
		const tree = parseToml(fs.readFileSync(file, 'utf-8'));
		const meta = (tree.meta ?? {}) as TomlValue;
		const style = styleName(meta.style);
		const count = counted.get(style) ?? { panels: 0, same: 0 };
		counted.set(style, count);
		count.panels++;
		expandReferenceKeys(tree, database.references, path.basename(file));
		const data = tomlToPanelData(tree);
		const panelMeta = {
			title: typeof meta.title === 'string' ? meta.title : '',
			viewType: typeof meta.viewType === 'string' ? meta.viewType : '',
			...(!meta.style && typeof meta.defaultModel === 'string' && meta.defaultModel ? { defaultModel: meta.defaultModel } : {}),
			...(!meta.style && typeof meta.decisionFirstColumn === 'string' && meta.decisionFirstColumn ? { decisionFirstColumn: meta.decisionFirstColumn } : {}),
			...(meta.style && typeof meta.pageCommand === 'string' && meta.pageCommand ? { pageCommand: meta.pageCommand } : {}),
		};
		try {
			// As the notebook's metadata carries it: JSON
			const carried = JSON.parse(JSON.stringify({ meta: panelMeta, data }));
			const written = parseToml(panelDataToml(carried.data, carried.meta, ['Made by Open as Panel.']));
			const writtenMeta = (written.meta ?? {}) as TomlValue;
			const difference = firstDifference(tomlToPanelData(written), data)
				?? firstDifference(Object.fromEntries(Object.keys(panelMeta).map(key => [key, writtenMeta[key]])), panelMeta);
			if (difference) {
				failures.push(`${name}: ${difference}`);
			} else {
				count.same++;
			}
		} catch (error) {
			failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
		}
	}
	for (const [style, count] of counted) {
		console.log(`${count.panels} ${style} panels, ${count.same} come back the same, ${count.panels - count.same} do not.`);
	}
	for (const failure of failures) {
		console.log(`  ${failure}`);
	}
	process.exitCode = failures.length ? 1 : 0;
}

await main();
