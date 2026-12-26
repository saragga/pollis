/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { homedir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { isInstalled, prepareDebugger } from './fortressHome';
import { variableNames } from './variableNames';

const FORTRESS_HOME = path.join(homedir(), '.pollis', 'fortress');

export function activate(context: vscode.ExtensionContext): void {
	const debuggerFile = path.join(context.extensionPath, 'debugger', 'PollisDebugger.java');
	context.subscriptions.push(
		vscode.commands.registerCommand('fortress.debugProgram', debugProgram),
		vscode.debug.registerDebugConfigurationProvider('fortress', { resolveDebugConfiguration, resolveDebugConfigurationWithSubstitutedVariables }),
		vscode.languages.registerInlineValuesProvider('fortress', { provideInlineValues }),
		vscode.debug.registerDebugAdapterDescriptorFactory('fortress', {
			createDebugAdapterDescriptor: async session => {
				const { java, args, env } = await prepareDebugger(FORTRESS_HOME, debuggerFile);
				return new vscode.DebugAdapterExecutable(java, args, { env, cwd: path.dirname(session.configuration.program) });
			},
		}),
	);
}

/** Steps through `resource`, or, when none is given, through the program of Fortress open in the editor. */
async function debugProgram(resource?: vscode.Uri): Promise<void> {
	const program = resource instanceof vscode.Uri ? resource : await openProgram();
	if (program) {
		await vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(program), launch(program));
	}
}

/** The program of Fortress in the editor, chosen by the user when several are open and none of them is in front. */
async function openProgram(): Promise<vscode.Uri | undefined> {
	const active = vscode.window.activeTextEditor?.document;
	if (active?.languageId === 'fortress') {
		return active.uri;
	}
	const inFront = new Map<string, vscode.Uri>();
	const open = new Map<string, vscode.Uri>();
	for (const tab of vscode.window.tabGroups.all.flatMap(group => group.tabs)) {
		if (tab.input instanceof vscode.TabInputText && tab.input.uri.path.endsWith('.fss')) {
			open.set(tab.input.uri.toString(), tab.input.uri);
			if (tab.isActive) {
				inFront.set(tab.input.uri.toString(), tab.input.uri);
			}
		}
	}
	const programs = [...(inFront.size ? inFront : open).values()];
	if (!programs.length) {
		vscode.window.showInformationMessage(vscode.l10n.t("No program of Fortress is open. Open one, a file that ends in .fss, in the editor first."));
		return undefined;
	}
	if (programs.length === 1) {
		return programs[0];
	}
	const picked = await vscode.window.showQuickPick(
		programs.map(uri => ({ label: path.basename(uri.fsPath), description: path.dirname(uri.fsPath), uri })),
		{ placeHolder: vscode.l10n.t("Program to step through") },
	);
	return picked?.uri;
}

/** How a program is debugged: it stops at its first line when it has no breakpoint, as it would otherwise run to its end. */
function launch(program: vscode.Uri): vscode.DebugConfiguration {
	return { type: 'fortress', request: 'launch', name: path.basename(program.fsPath), program: program.fsPath, stopOnEntry: !breakpointLines(program).length, internalConsoleOptions: 'openOnSessionStart' };
}

/** The lines of `file` with a breakpoint that is on, counted from 0. */
function breakpointLines(file: vscode.Uri): number[] {
	return vscode.debug.breakpoints
		.filter(breakpoint => breakpoint instanceof vscode.SourceBreakpoint)
		.filter(breakpoint => breakpoint.enabled && breakpoint.location.uri.toString() === file.toString())
		.map(breakpoint => breakpoint.location.range.start.line);
}

/** The names whose values are shown beside the lines of the function where the program has stopped, up to that line. */
function provideInlineValues(document: vscode.TextDocument, viewPort: vscode.Range, context: vscode.InlineValueContext): vscode.InlineValue[] {
	return variableNames(document.getText(), context.stoppedLocation.end.line)
		.filter(({ line }) => line >= viewPort.start.line && line <= viewPort.end.line)
		.map(({ line, column, name }) => new vscode.InlineValueVariableLookup(new vscode.Range(line, column, line, column + name.length), name, true));
}

/** F5 with no launch.json: the program in the editor. */
function resolveDebugConfiguration(_folder: vscode.WorkspaceFolder | undefined, configuration: vscode.DebugConfiguration): vscode.DebugConfiguration | undefined {
	if (configuration.type || configuration.request || configuration.name) {
		return configuration;
	}
	const document = vscode.window.activeTextEditor?.document;
	return document?.languageId === 'fortress' ? launch(document.uri) : undefined;
}

/** Says what is missing before the debugger starts, in words of Pollis rather than of Java. */
function resolveDebugConfigurationWithSubstitutedVariables(_folder: vscode.WorkspaceFolder | undefined, configuration: vscode.DebugConfiguration): vscode.DebugConfiguration | undefined {
	if (!isInstalled(FORTRESS_HOME)) {
		const open = vscode.l10n.t("Open Fortress");
		vscode.window.showInformationMessage(vscode.l10n.t("Fortress is not installed. Run Step 1 of Compose > Historical Languages > Fortress."), open).then(answer => {
			if (answer === open) {
				vscode.commands.executeCommand('pollis.historicalLanguages.fortress');
			}
		});
		return undefined;
	}
	if (typeof configuration.program !== 'string' || !configuration.program.endsWith('.fss')) {
		vscode.window.showInformationMessage(vscode.l10n.t("The debugger of Fortress needs a program, a file that ends in .fss."));
		return undefined;
	}
	return configuration;
}
