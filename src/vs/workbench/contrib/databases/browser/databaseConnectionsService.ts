/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Emitter } from '../../../../base/common/event.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IToolboxPanelsService } from '../../compose/common/toolboxPanels.js';
import { IDatabaseConnectionsService, IDatabaseSession } from '../common/databaseConnections.js';
import { ATR_DATABASE_ID, BENCHMARKS_DATABASE_ID, BRITANNICA_DATABASE_ID, BUILTIN_DATABASE_ID, COMPETITIONS_DATABASE_ID, DatabaseConnectionTarget, DOCUMENTS_DATABASE_ID, IDatabaseConnectionProfile, JOURNALS_DATABASE_ID, LAROUSSE_DATABASE_ID, MODEL_EVALUATIONS_DATABASE_ID, REFERENCES_DATABASE_ID, RSS_DATABASE_ID } from '../common/databaseDrivers.js';
import { JULIA_POLLIS_WINDOW_KEY } from '../common/duckdbSql.js';

const STORAGE_KEY = 'pollis.databases.connections';

function storageScope(target: DatabaseConnectionTarget): StorageScope.PROFILE | StorageScope.WORKSPACE {
	return target === 'global' ? StorageScope.PROFILE : StorageScope.WORKSPACE;
}

/**
 * Keeps the connection profiles as JSON arrays in profile storage (global) and workspace storage,
 * lists the built-in Pollis database before them, and follows the REPL connections through the snapshots PollisDB writes to
 * ~/.pollis/databases/sessions/<profile id>.<window>.json, keeping only those of this window's REPL.
 */
export class DatabaseConnectionsService extends Disposable implements IDatabaseConnectionsService {

	declare readonly _serviceBrand: undefined;

	private readonly _onDidChangeConnections = this._register(new Emitter<void>());
	readonly onDidChangeConnections = this._onDidChangeConnections.event;

	private readonly sessionsFolder: URI;
	private readonly builtins: readonly IDatabaseConnectionProfile[];
	private sessions = new Map<string, IDatabaseSession>();
	private readonly sessionsScheduler = this._register(new RunOnceScheduler(() => this.readSessions(), 100));

	constructor(
		@IStorageService private readonly storageService: IStorageService,
		@IFileService private readonly fileService: IFileService,
		@IPathService pathService: IPathService,
		@ILogService private readonly logService: ILogService,
		@IContextKeyService private readonly contextKeyService: IContextKeyService,
		@IToolboxPanelsService private readonly toolboxPanelsService: IToolboxPanelsService,
	) {
		super();
		// PollisBritannica and PollisLarousse come with a toolbox: listed while one that names them is installed
		this._register(this.toolboxPanelsService.onDidChange(() => this._onDidChangeConnections.fire()));
		// Profile storage is shared between windows, so pick up profiles saved in another window.
		const listeners = this._register(new DisposableStore());
		this._register(this.storageService.onDidChangeValue(StorageScope.PROFILE, STORAGE_KEY, listeners)(() => this._onDidChangeConnections.fire()));

		// Julia runs on this machine, so the snapshots live in the local home folder.
		const pollisFolder = joinPath(pathService.userHome({ preferLocal: true }), '.pollis');
		this.sessionsFolder = joinPath(pollisFolder, 'databases', 'sessions');
		// A file that PollisDB.build makes from the PollisDatasets CSV files, and that is only read afterwards.
		// And PollisRSS: views that PollisDB.build_rss makes over the archive of the RSS feeds, which Pollis adds to.
		// And PollisJournals: the journals of OpenAlex, which PollisDB.build_journals copies from PollisJournals.jl, and views
		// over the journal metrics imported, which Pollis adds to.
		// And, while a toolbox that brings them is installed (the Historical Geography Toolbox), PollisBritannica: the
		// articles of the Encyclopaedia Britannica from 1771 to 1929, which PollisDB.build_britannica copies from
		// PollisBritannica.jl; and PollisLarousse: the articles of the Larousses from 1866 to 1930, which
		// PollisDB.build_larousse copies from PollisLarousse.jl.
		// And PollisReferences: the references of Pollis, which PollisDB.build_references copies, and views over those the
		// user added, which Pollis adds to.
		// And PollisBenchmarks: the catalogue of the benchmarks and the questions of those built in, which
		// PollisDB.build_benchmarks copies from PollisBenchmarks.jl.
		// And PollisCompetitions: the catalogue of PollisCompetitions.jl (datasets, models and benchmarks) and views over
		// its built-in datasets and those downloaded to ~/.pollis/competitions, a schema each, which
		// PollisDB.build_competitions makes again when the package is updated or a dataset is downloaded.
		// And PollisDocuments: the passages of Pollis' documents, which ask_index.jl of the Julia extension makes in
		// ~/.pollis/documents when the REPL starts, and Ask Pollis searches.
		// Of the activity of Pollis, what it records as you work: PollisRSS, and ModelEvaluations, the runs of the Evaluate and
		// Benchmark pages, a copy that Pollis makes after each change of ~/.pollis/ask/ModelEvaluations.duckdb, which it writes,
		// so that a connection to the copy never keeps Pollis from saving a run; and PollisATR, the models of automatic text
		// recognition loaded in Explore > Automatic Text Transcription, a copy Pollis makes in the same way of ~/.pollis/atr/PollisATR.duckdb.
		this.builtins = [{
			id: BUILTIN_DATABASE_ID,
			name: 'PollisDatasets',
			driver: 'duckdb',
			target: 'global',
			variable: 'pollis',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisDatasets.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: RSS_DATABASE_ID,
			name: 'PollisRSS',
			driver: 'duckdb',
			target: 'global',
			variable: 'rss',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisRSS.duckdb').fsPath, readonly: true },
			builtin: true,
			activity: true,
		}, {
			id: JOURNALS_DATABASE_ID,
			name: 'PollisJournals',
			driver: 'duckdb',
			target: 'global',
			variable: 'journals',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisJournals.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: BRITANNICA_DATABASE_ID,
			name: 'PollisBritannica',
			driver: 'duckdb',
			target: 'global',
			variable: 'britannica',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisBritannica.duckdb').fsPath, readonly: true },
			builtin: true,
			toolbox: true,
		}, {
			id: LAROUSSE_DATABASE_ID,
			name: 'PollisLarousse',
			driver: 'duckdb',
			target: 'global',
			variable: 'larousse',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisLarousse.duckdb').fsPath, readonly: true },
			builtin: true,
			toolbox: true,
		}, {
			id: REFERENCES_DATABASE_ID,
			name: 'PollisReferences',
			driver: 'duckdb',
			target: 'global',
			variable: 'references',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisReferences.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: BENCHMARKS_DATABASE_ID,
			name: 'PollisBenchmarks',
			driver: 'duckdb',
			target: 'global',
			variable: 'benchmarks',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisBenchmarks.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: COMPETITIONS_DATABASE_ID,
			name: 'PollisCompetitions',
			driver: 'duckdb',
			target: 'global',
			variable: 'competitions',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisCompetitions.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: DOCUMENTS_DATABASE_ID,
			name: 'PollisDocuments',
			driver: 'duckdb',
			target: 'global',
			variable: 'documents',
			options: { path: joinPath(pollisFolder, 'documents', 'PollisDocuments.duckdb').fsPath, readonly: true },
			builtin: true,
		}, {
			id: MODEL_EVALUATIONS_DATABASE_ID,
			name: 'ModelEvaluations',
			driver: 'duckdb',
			target: 'global',
			variable: 'modelEvaluations',
			options: { path: joinPath(pollisFolder, 'databases', 'ModelEvaluations.duckdb').fsPath, readonly: true },
			builtin: true,
			activity: true,
		}, {
			id: ATR_DATABASE_ID,
			name: 'PollisATR',
			driver: 'duckdb',
			target: 'global',
			variable: 'atr',
			options: { path: joinPath(pollisFolder, 'databases', 'PollisATR.duckdb').fsPath, readonly: true },
			builtin: true,
			activity: true,
		}];
		void this.watchSessions();
	}

	getConnections(): readonly IDatabaseConnectionProfile[] {
		const byName = (a: IDatabaseConnectionProfile, b: IDatabaseConnectionProfile) => a.name.localeCompare(b.name);
		const brought = new Set(this.toolboxPanelsService.getToolboxes().flatMap(toolbox => toolbox.databases));
		const builtins = this.builtins.filter(builtin => !builtin.toolbox || brought.has(builtin.name));
		return [...builtins, ...this.read('global').sort(byName), ...this.read('workspace').sort(byName)];
	}

	getConnection(id: string): IDatabaseConnectionProfile | undefined {
		return this.getConnections().find(c => c.id === id);
	}

	saveConnection(profile: IDatabaseConnectionProfile): void {
		if (this.isBuiltin(profile.id)) {
			return;
		}
		for (const target of ['global', 'workspace'] as const) {
			const others = this.read(target).filter(c => c.id !== profile.id);
			this.write(target, target === profile.target ? [...others, profile] : others);
		}
		this._onDidChangeConnections.fire();
	}

	deleteConnection(id: string): void {
		if (this.isBuiltin(id)) {
			return;
		}
		for (const target of ['global', 'workspace'] as const) {
			this.write(target, this.read(target).filter(c => c.id !== id));
		}
		this._onDidChangeConnections.fire();
	}

	getSession(id: string): IDatabaseSession | undefined {
		return this.sessions.get(id);
	}

	getSessions(): readonly IDatabaseSession[] {
		return [...this.sessions.values()];
	}

	private async watchSessions(): Promise<void> {
		try {
			await this.fileService.createFolder(this.sessionsFolder);
		} catch {
			// Already there.
		}
		this._register(this.fileService.createWatcher(this.sessionsFolder, { recursive: false, excludes: [] }).onDidChange(() => this.sessionsScheduler.schedule()));
		this._register(this.contextKeyService.onDidChangeContext(e => {
			if (e.affectsSome(new Set([JULIA_POLLIS_WINDOW_KEY]))) {
				this.sessionsScheduler.schedule();
			}
		}));
		await this.readSessions();
	}

	private async readSessions(): Promise<void> {
		const sessions = new Map<string, IDatabaseSession>();
		// Other windows, and other Pollis apps, write their REPLs' snapshots to the same folder.
		const window = this.contextKeyService.getContextKeyValue<string>(JULIA_POLLIS_WINDOW_KEY);
		try {
			const folder = await this.fileService.resolve(this.sessionsFolder);
			for (const child of folder.children ?? []) {
				if (!child.isFile || !child.name.endsWith('.json')) {
					continue;
				}
				try {
					const session: IDatabaseSession = JSON.parse((await this.fileService.readFile(child.resource)).value.toString());
					if (window && session.window === window) {
						sessions.set(session.id, session);
					}
				} catch (error) {
					this.logService.warn(`[Databases] Could not read the session snapshot ${child.resource.fsPath}: ${error}`);
				}
			}
		} catch {
			// No sessions folder yet.
		}
		this.sessions = sessions;
		this._onDidChangeConnections.fire();
	}

	private isBuiltin(id: string): boolean {
		return this.builtins.some(builtin => builtin.id === id);
	}

	private read(target: DatabaseConnectionTarget): IDatabaseConnectionProfile[] {
		const raw = this.storageService.get(STORAGE_KEY, storageScope(target));
		if (!raw) {
			return [];
		}
		try {
			const parsed: IDatabaseConnectionProfile[] = JSON.parse(raw);
			return Array.isArray(parsed) ? parsed.filter(c => !this.isBuiltin(c.id)).map(c => ({ ...c, target })) : [];
		} catch {
			return [];
		}
	}

	private write(target: DatabaseConnectionTarget, profiles: IDatabaseConnectionProfile[]): void {
		const scope = storageScope(target);
		if (profiles.length) {
			this.storageService.store(STORAGE_KEY, JSON.stringify(profiles), scope, StorageTarget.USER);
		} else {
			this.storageService.remove(STORAGE_KEY, scope);
		}
	}
}
