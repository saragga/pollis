/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Write internal-reports/PollisPanels.duckdb, a DuckDB database of every panel of Pollis and of its toolboxes, for
// internal use: Pollis itself does not read it. It is made from the files, which stay the originals; run it again after
// they change.
//
//   node build/pollis/makePanelsDatabase.ts
//
// Five tables, linked by the code of a panel, the short one in its TOML (JLC for Translate Julia to C), which no other
// panel has and which never changes:
//   panels      a panel to a row: its code, its id, which names its files (translateC), its title, scaffold, commands, menu titles, and its TOML as JSON, with the works its
//               References cite in full. A panel written in code alone, without a TOML, has no content.
//   documents   its wikis and notebooks, in the panel's order, each with its text. One that several panels show has a
//               row for each; one that no panel names has no code.
//   inputs      its input fields, each with its default value, its choices and the step it is in.
//   code_boxes  its code boxes: Example Code and the Next Steps of each tab, and the code of steps, of their actions and of
//               rows. `code` is the box as the page opens, its inputs at their defaults; `runnable` has the code before
//               it that it needs, so that it runs in a fresh Julia session (or, for SQL, in Pollis's databases) once the
//               packages in panel_packages are installed. A box that the page shows only with another choice has that
//               choice made (shown_at_first is false), and `inputs` says the values. `empty_inputs` names those that
//               have no default, as a file of the user's, which the code may need. `template` is the code as in the TOML.
//   media       its videos, as links. Images and sounds would have their bytes in content; no panel has any yet.
// And three views: panel_references, panel_packages, and missing_documents, the files that a panel names and are not there.

import * as fs from 'fs';
import * as path from 'path';
import { DuckDBInstance, LIST, VARCHAR, type DuckDBAppender } from '@duckdb/node-api';
import { panelCommands, expandReferenceKeys, readReferencesDatabase } from '../lib/pollis-bib.ts';
import { parseToml, tomlToPanelData, type TomlValue } from '../../src/vs/workbench/contrib/model/browser/common/tomlPanelData.ts';
import { codeBoxes, InputState, isChoice, panelInputs } from './panelCode.ts';
import { MODEL_DIR, NOTEBOOKS_DIR, Pollis, ROOT, TOOLBOXES_DIR, WEBVIEWS_DIR, WIKI_DIR } from './panelResolver.ts';

const OUT_FILE = path.join(ROOT, 'internal-reports', 'PollisPanels.duckdb');

/** The scaffolds, by the style in a panel's [meta]. */
const SCAFFOLDS: Record<string, string> = { timeArrow: 'Time Arrow', minimal: 'Minimal', wild: 'Wild', catalogue: 'Catalogue' };

/** The codes of the panels written in code alone, which have no TOML to say theirs. */
const OWN_CODE_CODES: Record<string, string> = { cpviz: 'CATPLT', cviz: 'STPLOT', dcmp: 'DISTPL', gsviz: 'GRPLOT', mviz: 'MVPLOT', sfviz: 'SURFLD', tsviz: 'TSPLOT' };

const TABLES = `
CREATE TABLE panels (code VARCHAR PRIMARY KEY, id VARCHAR NOT NULL UNIQUE, title VARCHAR NOT NULL, source VARCHAR NOT NULL, scaffold VARCHAR NOT NULL, menu_titles VARCHAR[], commands VARCHAR[], file VARCHAR NOT NULL, content JSON);
CREATE TABLE documents (panel_code VARCHAR REFERENCES panels (code), kind VARCHAR NOT NULL, position INTEGER, name VARCHAR, description VARCHAR, file VARCHAR NOT NULL, content VARCHAR);
CREATE TABLE inputs (panel_code VARCHAR NOT NULL REFERENCES panels (code), position INTEGER NOT NULL, place VARCHAR, id VARCHAR NOT NULL, label VARCHAR, kind VARCHAR NOT NULL, default_value VARCHAR, placeholder VARCHAR, tooltip VARCHAR, shown_when VARCHAR, tabs VARCHAR[], choices JSON, PRIMARY KEY (panel_code, id));
CREATE TABLE code_boxes (panel_code VARCHAR NOT NULL REFERENCES panels (code), position INTEGER NOT NULL, box VARCHAR NOT NULL, part VARCHAR NOT NULL, tab VARCHAR, title VARCHAR, description VARCHAR, language VARCHAR NOT NULL, shown_when VARCHAR, shown_at_first BOOLEAN NOT NULL, inputs JSON NOT NULL, empty_inputs VARCHAR[] NOT NULL, runs_first VARCHAR[] NOT NULL, code VARCHAR NOT NULL, runnable VARCHAR NOT NULL, template VARCHAR NOT NULL, PRIMARY KEY (panel_code, box));
CREATE TABLE media (panel_code VARCHAR REFERENCES panels (code), kind VARCHAR NOT NULL, title VARCHAR, description VARCHAR, package VARCHAR, url VARCHAR, content BLOB);
CREATE VIEW panel_references AS
	SELECT code AS panel_code, panels.title AS panel, work ->> 'authors' AS authors, TRY_CAST(work ->> 'year' AS INTEGER) AS year, work ->> 'title' AS title, work ->> 'journal' AS journal, work ->> 'doi' AS doi, work ->> 'url' AS url
	FROM panels, unnest(CAST(content -> 'references' AS JSON[])) AS works (work) WHERE work ->> 'title' IS NOT NULL;
CREATE VIEW panel_packages AS
	SELECT code AS panel_code, title AS panel, item ->> 'name' AS package, true AS shown FROM panels, unnest(CAST(content -> 'packages' AS JSON[])) AS items (item)
	UNION SELECT code, title, item ->> '$', false FROM panels, unnest(CAST(content -> 'requires' -> 'packages' AS JSON[])) AS items (item);
CREATE VIEW missing_documents AS
	SELECT panel_code, title AS panel, kind, name, documents.file FROM documents JOIN panels ON code = panel_code WHERE documents.content IS NULL;
`;

/** Where a panel comes from, and where its wikis and notebooks are. */
interface ISource {
	readonly name: string;
	readonly wikis: readonly string[];
	readonly notebooks: readonly string[];
}

interface IPanel {
	/** The code in the [meta] of its TOML; none is an error. */
	readonly code: string | undefined;
	readonly id: string;
	readonly title: string;
	readonly source: ISource;
	readonly scaffold: string;
	readonly menuTitles: readonly string[];
	readonly commands: readonly string[];
	readonly file: string;
	/** Its TOML; none when it is written in code alone. */
	readonly toml?: TomlValue;
}

function relative(file: string): string {
	return path.relative(ROOT, file).split(path.sep).join('/');
}

function text(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

function tables(value: unknown): TomlValue[] {
	return Array.isArray(value) ? value.filter((entry): entry is TomlValue => typeof entry === 'object' && entry !== null) : [];
}

function meta(toml: TomlValue): TomlValue {
	return tables([toml.meta])[0] ?? {};
}

/** The panels of Pollis itself: those with a TOML, then those written in code alone. */
function pollisPanels(): IPanel[] {
	const source: ISource = { name: 'Pollis', wikis: [WIKI_DIR], notebooks: [NOTEBOOKS_DIR] };
	const pollis = new Pollis();
	const commandsOf = panelCommands(ROOT);
	const ownCode = new Map(pollis.ownCodePanels().map(panel => [panel.id, panel.commands]));
	const idOf = new Map(pollis.scaffoldPanels().map(({ constant, id }) => [constant, id]));
	const registered = Map.groupBy(pollis.registrations(), registration => idOf.get(registration.panel));
	const panel = (id: string, title: string | undefined, file: string, scaffold: string, toml?: TomlValue): IPanel => {
		const commands = [...new Set([...registered.get(id)?.map(({ command }) => command) ?? [], ...ownCode.get(id) ?? [], ...commandsOf.get(id) ?? []])];
		const menuTitles = [...new Set(commands.flatMap(command => pollis.menuItems(command).map(item => item.title)))];
		return { code: toml ? text(meta(toml).code) : OWN_CODE_CODES[id], id, title: title ?? menuTitles[0] ?? id, source, scaffold, menuTitles, commands, file: relative(file), toml };
	};
	const files = fs.readdirSync(WEBVIEWS_DIR).sort();
	const withToml = files.filter(file => file.endsWith('.toml')).map(file => {
		const toml = parseToml(fs.readFileSync(path.join(WEBVIEWS_DIR, file), 'utf-8'));
		return panel(path.basename(file, '.toml'), text(meta(toml).title), path.join(WEBVIEWS_DIR, file), SCAFFOLDS[String(meta(toml).style)] ?? 'Classical', toml);
	});
	const ids = new Set(withToml.map(({ id }) => id));
	const inCode = files.filter(file => file.endsWith('.template.ts')).map(file => path.basename(file, '.template.ts')).filter(id => !ids.has(id)).map(id => {
		const command = path.join(MODEL_DIR, 'commands', `${id}.command.ts`);
		const title = fs.existsSync(command) ? /^const [A-Z]+_TITLE = '(?<title>[^']+)'/m.exec(fs.readFileSync(command, 'utf-8'))?.groups?.title : undefined;
		return panel(id, title, path.join(WEBVIEWS_DIR, `${id}.template.ts`), 'Own Code');
	});
	return [...withToml, ...inCode];
}

/** The panels of the published toolboxes, in a clone of their repository in toolboxes/. */
function toolboxPanels(): IPanel[] {
	return !fs.existsSync(TOOLBOXES_DIR) ? [] : fs.readdirSync(TOOLBOXES_DIR).sort().flatMap(name => {
		const folder = path.join(TOOLBOXES_DIR, name);
		const manifest = path.join(folder, 'package.json');
		if (!fs.existsSync(manifest) || fs.existsSync(path.join(folder, 'DEFERRED.md'))) {
			return [];
		}
		// A panel of a toolbox may show wikis and notebooks of Pollis itself
		const source: ISource = { name, wikis: [path.join(folder, 'wiki'), WIKI_DIR], notebooks: [path.join(folder, 'notebooks'), NOTEBOOKS_DIR] };
		return tables(JSON.parse(fs.readFileSync(manifest, 'utf-8')).contributes?.pollisToolboxes).flatMap(toolbox => tables(toolbox.panels)).map((panel): IPanel => {
			const file = path.join(folder, String(panel.data));
			const toml = parseToml(fs.readFileSync(file, 'utf-8'));
			return {
				code: text(meta(toml).code), id: String(panel.id), title: text(panel.title) ?? String(panel.id), source, scaffold: SCAFFOLDS[String(meta(toml).style)] ?? 'Classical',
				menuTitles: [text(panel.menuTitle) ?? text(panel.title) ?? String(panel.id)], commands: [String(panel.command)], file: relative(file), toml,
			};
		});
	});
}

/** Every file under `folder` whose name ends in `end`. */
function filesUnder(folder: string, end: string): string[] {
	return !fs.existsSync(folder) ? [] : fs.readdirSync(folder, { recursive: true, encoding: 'utf-8' }).filter(file => file.endsWith(end)).map(file => path.join(folder, file)).sort();
}

async function main(): Promise<void> {
	const panels = [...pollisPanels(), ...toolboxPanels()];
	const wrong = panels.filter(({ code }) => !code || !/^[A-Z][A-Z0-9]{2,5}$/.test(code)).map(({ id }) => id);
	if (wrong.length) {
		throw new Error(`Each panel needs a code, of 3 to 6 capitals and digits from a letter on, as code = "JLC" in the [meta] of its TOML: ${wrong.join(', ')}`);
	}
	const twice = panels.filter(({ code }, index) => panels.findIndex(panel => panel.code === code) !== index).map(({ code, id }) => `${code} (${id})`);
	if (twice.length) {
		throw new Error(`Each panel needs a code of its own, and these are used twice: ${twice.join(', ')}`);
	}
	const { references } = await readReferencesDatabase(ROOT);

	fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
	// Written beside the last one, which it then replaces whole
	const partial = `${OUT_FILE}.partial`;
	fs.rmSync(partial, { force: true });
	const instance = await DuckDBInstance.create(partial);
	const connection = await instance.connect();
	await connection.run('INSTALL json; LOAD json;');
	await connection.run(TABLES);
	const append = async (table: string, rows: Iterable<(appender: DuckDBAppender) => void>) => {
		const appender = await connection.createAppender(table);
		for (const row of rows) {
			row(appender);
			appender.endRow();
		}
		appender.closeSync();
	};
	const string = (appender: DuckDBAppender, value: string | undefined) => value === undefined ? appender.appendNull() : appender.appendVarchar(value);

	await append('panels', panels.map(panel => appender => {
		if (panel.toml) {
			expandReferenceKeys(panel.toml, references, panel.file);
		}
		for (const value of [panel.code, panel.id, panel.title, panel.source.name, panel.scaffold]) {
			string(appender, value);
		}
		appender.appendList(panel.menuTitles, LIST(VARCHAR));
		appender.appendList(panel.commands, LIST(VARCHAR));
		appender.appendVarchar(panel.file);
		string(appender, panel.toml && JSON.stringify(panel.toml));
	}));

	const data = panels.flatMap(({ code, toml }) => toml ? [{ code, opensWith: text(meta(toml).defaultModel), panel: tomlToPanelData(toml) }] : []);
	const list = (appender: DuckDBAppender, values: readonly string[]) => appender.appendList(values, LIST(VARCHAR));
	await append('inputs', data.flatMap(({ code, opensWith, panel }) => {
		const inputs = panelInputs(panel);
		// The first tab is the one the page opens with, unless it names another
		const state = new InputState(inputs.map(({ input }) => input), opensWith ?? panel.models?.[0]?.id ?? '');
		// The page reads the first input of an id
		return inputs.filter(({ input }, index) => inputs.findIndex(other => other.input.id === input.id) === index).map(({ place, input }, index) => (appender: DuckDBAppender) => {
			string(appender, code);
			appender.appendInteger(index + 1);
			for (const value of [place, input.id, input.label, input.kind ?? 'text', state.value(input.id) || undefined, input.placeholder, input.tooltip, input.when]) {
				string(appender, value);
			}
			input.models ? list(appender, input.models) : appender.appendNull();
			string(appender, isChoice(input) ? JSON.stringify((input.options ?? []).map(({ value, label, models, when }) => ({ value, label, tabs: models, shown_when: when }))) : undefined);
		});
	}));
	await append('code_boxes', data.flatMap(({ code, panel }) => codeBoxes(panel).map((box, index) => (appender: DuckDBAppender) => {
		string(appender, code);
		appender.appendInteger(index + 1);
		for (const value of [box.box, box.part, box.tab, box.title, box.description, box.language, box.when]) {
			string(appender, value);
		}
		appender.appendBoolean(box.shownAtFirst);
		string(appender, JSON.stringify(box.inputs));
		list(appender, box.emptyInputs);
		list(appender, box.runsFirst);
		for (const value of [box.code, box.runnable, box.template]) {
			appender.appendVarchar(value);
		}
	})));

	const shown = new Set<string>();
	const document = (code: string | undefined, kind: string, position: number | undefined, name: string | undefined, description: string | undefined, file: string, content: string | undefined) => (appender: DuckDBAppender) => {
		string(appender, code);
		appender.appendVarchar(kind);
		position === undefined ? appender.appendNull() : appender.appendInteger(position);
		string(appender, name);
		string(appender, description);
		appender.appendVarchar(file);
		string(appender, content);
	};
	const documents = panels.flatMap(({ code, source, toml }) => {
		const notebooks = tables(toml?.notebookSections).flatMap(section => tables(section.notebooks));
		return ([['Wiki', tables(toml?.wikis), source.wikis], ['Notebook', notebooks, source.notebooks]] as const).flatMap(([kind, entries, roots]) => entries.filter(entry => text(entry.file)).map((entry, index) => {
			const file = String(entry.file);
			const found = roots.map(root => path.join(root, file)).find(candidate => fs.existsSync(candidate));
			if (found) {
				shown.add(found);
			}
			return document(code, kind, index + 1, text(entry.name), text(entry.description), found ? relative(found) : file, found && fs.readFileSync(found, 'utf-8'));
		}));
	});
	// The folder of a wiki or a notebook that no TOML names is most often the id of its panel
	const codeOf = new Map(panels.map(({ id, code }) => [id, code]));
	const toolboxes = [...new Set(panels.map(({ source }) => source))];
	const others = ([['Wiki', '.md', toolboxes.map(({ wikis }) => wikis[0])], ['Notebook', '.ipynb', toolboxes.map(({ notebooks }) => notebooks[0])]] as const).flatMap(([kind, end, roots]) => [...new Set(roots)].flatMap(root => filesUnder(root, end).filter(file => !shown.has(file)).map(file => {
		const folder = path.relative(root, file).split(path.sep)[0];
		return document(codeOf.get(folder), kind, undefined, undefined, undefined, relative(file), fs.readFileSync(file, 'utf-8'));
	})));
	await append('documents', [...documents, ...others]);

	await append('media', panels.flatMap(({ code, toml }) => tables(toml?.packages).flatMap(item => tables(item.videos).map(video => (appender: DuckDBAppender) => {
		for (const value of [code, 'Video', text(video.title), text(video.description), text(item.name), text(video.url)]) {
			string(appender, value);
		}
		appender.appendNull();
	}))));

	const counted = await connection.runAndReadAll('SELECT (SELECT count(*) FROM panels), (SELECT count(*) FROM documents), (SELECT count(*) FROM media), (SELECT count(*) FROM inputs), (SELECT count(*) FROM code_boxes), (SELECT count(*) FROM missing_documents), (SELECT count(*) FROM documents WHERE panel_code IS NULL)');
	const [panelCount, documentCount, mediaCount, inputCount, boxCount, missing, withoutPanel] = counted.getRows()[0].map(Number);
	connection.closeSync();
	instance.closeSync();
	fs.renameSync(partial, OUT_FILE);
	console.log(`Wrote ${relative(OUT_FILE)} (${(fs.statSync(OUT_FILE).size / 1e6).toFixed(1)} MB): ${panelCount} panels, ${documentCount} documents, ${mediaCount} media, ${inputCount} inputs, ${boxCount} code boxes; ${missing} documents that a panel names are missing, ${withoutPanel} belong to no panel.`);
}

await main();
