/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { promisify } from 'node:util';

/** Fortress as Step 1 of Compose > Historical Languages > Fortress installs it, in ~/.pollis/fortress: where it is, and how to start its debugger. */
export interface IFortressDebugger {
	readonly java: string;
	readonly args: string[];
	readonly env: Record<string, string>;
}

/** The libraries Fortress runs with, in the folder third_party of its source code. */
const LIBRARIES = ['junit/junit.jar', 'asm/asm-all-3.1.jar', 'xtc/xtc.jar', 'jsr166y/jsr166y.jar', 'plt/plt.jar', 'unsigned/unsigned.jar', 'astgen/astgen.jar', 'scala/scala-compiler-2.10.7.jar', 'scala/scala-library-2.10.7.jar'];

/** The package of the classes of the debugger, that of the interpreter's evaluator, and its folder of sources. */
const EVALUATOR = 'com.sun.fortress.interpreter.evaluator';
const EVALUATOR_FOLDER = path.join(...EVALUATOR.split('.'));

const DEBUGGER = `${EVALUATOR}.PollisDebugger`;

/** A place where a class of the interpreter calls the debugger: `code` in the file is replaced, and must be there once. */
interface IHook {
	readonly file: string;
	readonly code: string;
	readonly replacement: string;
}

/** A call of a function or method, between the debugger's `enter` and `leave`. */
function callHook(file: string, evaluation: string, body: string): IHook {
	return {
		file,
		code: evaluation,
		replacement: [
			`${DEBUGGER}.Frame frame = ${DEBUGGER}.enter(def, ${body}, eval.e);`,
			'try {',
			`\t${evaluation}`,
			'} finally {',
			`\t${DEBUGGER}.leave(frame);`,
			'}',
		].join('\n'),
	};
}

const HOOKS: readonly IHook[] = [
	{ file: 'Evaluator.java', code: '// TODO This will get turned into forLet methods', replacement: 'PollisDebugger.statement(exp, this.e);' },
	{ file: 'Evaluator.java', code: 'res = (FBool) test.accept(this);', replacement: 'PollisDebugger.statement(test, this.e);\n                res = (FBool) test.accept(this);' },
	callHook('values/FunctionClosure.java', 'return eval.eval(getBody());', 'getBody()'),
	callHook('values/MethodClosure.java', 'return eval.eval(body);', 'body'),
];

/** Whether Fortress is installed and built in `folder`. */
export function isInstalled(folder: string): boolean {
	return existsSync(path.join(folder, 'built.txt'));
}

/** Compiles `texts`, Java by path, into `compiled`, unless what is there comes from the same texts. */
async function compile(javac: string, classPath: string[], texts: ReadonlyMap<string, string>, compiled: string): Promise<void> {
	const version = createHash('sha256').update([...texts.values()].join('\n')).digest('hex');
	const versionFile = path.join(compiled, 'version.txt');
	if (existsSync(versionFile) && await fs.readFile(versionFile, 'utf8') === version) {
		return;
	}
	await fs.rm(compiled, { recursive: true, force: true });
	const files: string[] = [];
	for (const [name, text] of texts) {
		const file = path.join(compiled, 'source', EVALUATOR_FOLDER, name);
		await fs.mkdir(path.dirname(file), { recursive: true });
		await fs.writeFile(file, text);
		files.push(file);
	}
	const classes = path.join(compiled, 'classes');
	await fs.mkdir(classes);
	await promisify(execFile)(javac, ['-g', '-nowarn', '-encoding', 'UTF-8', '-cp', classPath.join(path.delimiter), '-d', classes, ...files]);
	await fs.writeFile(versionFile, version);
}

/**
 * How to start the debugger of the Fortress installed in `folder`. The first time, and when the debugger or Fortress has
 * changed, it is compiled into the folder `debugger`, with copies of the classes of the interpreter that call it, which
 * come before Fortress's own: the Fortress installed stays as it is. `debuggerFile` is PollisDebugger.java.
 */
export async function prepareDebugger(folder: string, debuggerFile: string): Promise<IFortressDebugger> {
	const windows = process.platform === 'win32';
	const javaHome = process.platform === 'darwin' ? path.join(folder, 'java', 'Contents', 'Home') : path.join(folder, 'java');
	const tool = (name: string) => path.join(javaHome, 'bin', windows ? `${name}.exe` : name);
	const source = path.join(folder, 'source');
	const project = path.join(source, 'ProjectFortress');
	const evaluator = path.join(project, 'src', 'com', 'sun', 'fortress', 'interpreter', 'evaluator');
	const compiled = path.join(folder, 'debugger');
	const fortressClasses = [path.join(project, 'build'), ...LIBRARIES.map(library => path.join(project, 'third_party', library))];

	const texts = new Map<string, string>([['PollisDebugger.java', await fs.readFile(debuggerFile, 'utf8')]]);
	for (const hook of HOOKS) {
		const text = texts.get(hook.file) ?? await fs.readFile(path.join(evaluator, hook.file), 'utf8');
		if (text.split(hook.code).length !== 2) {
			throw new Error(`The debugger does not fit this version of Fortress: ${hook.file}.`);
		}
		texts.set(hook.file, text.replace(hook.code, () => hook.replacement));
	}
	await compile(tool('javac'), fortressClasses, texts, compiled);
	return {
		java: tool('java'),
		args: ['-Xmx768m', '-Xss32m', '-Dfile.encoding=UTF-8', '-cp', [path.join(compiled, 'classes'), ...fortressClasses].join(path.delimiter), DEBUGGER],
		// One thread: with several, the statements of a parallel loop would stop in no order that can be followed
		env: { FORTRESS_HOME: source, FORTRESS_THREADS: '1' },
	};
}
