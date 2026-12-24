/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The databases of Pollis that come with a toolbox, as PollisBritannica and PollisLarousse with the Historical Geography
// Toolbox: while one that names them is installed, their context keys are set, which show their pages in the Command
// Palette, and ~/.pollis/databases/toolbox-databases.txt lists them, from which PollisDB installs and makes them and the
// SQL> terminal and the notebooks attach them. When a toolbox brings a database the file did not list, its data is
// installed and the database made at once, in the background, as Update Data Packages does.

import { VSBuffer } from '../../../../base/common/buffer.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IContextKey, IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IToolboxPanelsService } from '../../compose/common/toolboxPanels.js';
import { TOOLBOX_DATABASES_FILE, toolboxDatabaseContextKey } from '../common/databaseDrivers.js';

/** The command of the Julia extension that installs what the databases of Pollis need and makes them (update_data_packages.jl). */
const JULIA_UPDATE_COMMAND_ID = 'language-julia.pollisUpdateDataPackages';

class ToolboxDatabasesContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pollisToolboxDatabases';

	private readonly file: URI;
	private readonly keys = new Map<string, IContextKey<boolean>>();
	/** The names the file lists, once read; so that a write follows the one before it. */
	private listed: Promise<readonly string[]>;

	constructor(
		@IToolboxPanelsService private readonly toolboxPanelsService: IToolboxPanelsService,
		@IFileService private readonly fileService: IFileService,
		@IPathService pathService: IPathService,
		@IContextKeyService private readonly contextKeyService: IContextKeyService,
		@ICommandService private readonly commandService: ICommandService,
		@ILogService private readonly logService: ILogService,
	) {
		super();
		// Julia runs on this machine, so the file is in the local home folder
		this.file = joinPath(pathService.userHome({ preferLocal: true }), '.pollis', 'databases', TOOLBOX_DATABASES_FILE);
		this.listed = this.read();
		void this.start();
	}

	private async start(): Promise<void> {
		// Until the toolboxes are read there are none: the file is left as it is
		await this.toolboxPanelsService.whenLoaded();
		this._register(this.toolboxPanelsService.onDidChange(() => this.update()));
		this.update();
	}

	private async read(): Promise<readonly string[]> {
		try {
			return (await this.fileService.readFile(this.file)).value.toString().split(/\r?\n/).map(line => line.trim()).filter(line => !!line);
		} catch {
			return [];
		}
	}

	private update(): void {
		const names = [...new Set(this.toolboxPanelsService.getToolboxes().flatMap(toolbox => toolbox.databases))].sort();
		for (const [name, key] of this.keys) {
			key.set(names.includes(name));
		}
		for (const name of names) {
			if (!this.keys.has(name)) {
				const key = this.contextKeyService.createKey(toolboxDatabaseContextKey(name), true);
				this.keys.set(name, key);
			}
		}
		this.listed = this.write(this.listed, names);
	}

	private async write(before: Promise<readonly string[]>, names: readonly string[]): Promise<readonly string[]> {
		const listed = await before;
		if (listed.length === names.length && listed.every((name, i) => name === names[i])) {
			return listed;
		}
		try {
			await this.fileService.writeFile(this.file, VSBuffer.fromString(names.map(name => `${name}\n`).join('')));
		} catch (err) {
			this.logService.warn(`Pollis: could not write ${this.file.fsPath}`, err);
			return listed;
		}
		const added = names.filter(name => !listed.includes(name));
		if (added.length) {
			// Installs their data and makes them; the REPL does the same at its next start, if Julia is busy now
			this.logService.info(`Pollis: installing and making ${added.join(', ')}, which a toolbox brings`);
			this.commandService.executeCommand(JULIA_UPDATE_COMMAND_ID).catch(err => this.logService.warn('Pollis: the databases a toolbox brings were not made now', err));
		}
		return names;
	}
}

registerWorkbenchContribution2(ToolboxDatabasesContribution.ID, ToolboxDatabasesContribution, WorkbenchPhase.AfterRestored);
