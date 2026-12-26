/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IntervalTimer } from '../../../../base/common/async.js';
import { fromNow } from '../../../../base/common/date.js';
import { escapeMarkdownSyntaxTokens, MarkdownString } from '../../../../base/common/htmlContent.js';
import { Disposable, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { IManagedHoverTooltipMarkdownString } from '../../../../base/browser/ui/hover/hover.js';
import { localize } from '../../../../nls.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';
import { IDialogService } from '../../../../platform/dialogs/common/dialogs.js';
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js';
import { groupProcesses, IMemoryGroup, IMemoryMonitorService, IMemoryProcesses, IMemoryReading, JuliaRole, MEMORY_MONITOR_CHANNEL } from '../../../../platform/memoryMonitor/common/memoryMonitor.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IStatusbarEntry, IStatusbarEntryAccessor, IStatusbarService, ShowTooltipCommand, StatusbarAlignment } from '../../../services/statusbar/browser/statusbar.js';

// Pollis: the memory used on the computer, in the status bar, read every minute and whenever its hover shows, as on a
// click. The hover shows the apps that use the most, with the Julia processes of each Pollis, another Pollis left
// running, and Julia processes that outlived theirs, with End.

/** The command of the End link of a Julia process that outlived its app: (pid). */
const END_JULIA_COMMAND_ID = 'pollis.memory.endJulia';

/** The command of the hover's last line. */
const PROCESS_EXPLORER_COMMAND_ID = 'workbench.action.openProcessExplorer';

/** How long the processes read for the hover are shown again, as reading them takes a second or two on macOS. */
const PROCESSES_KEPT = 20_000;

/** How often the status bar reads the memory: it changes over minutes, and a reading costs a few milliseconds. */
const READING_INTERVAL = 60_000;

/** From this share of the memory used, the status bar entry shows as a warning. */
const SHORT_OF_MEMORY = 0.9;

/** How many apps the hover shows, besides this Pollis, another Pollis and the Julia processes left behind. */
const MAX_APPS = 12;

function memoryService(mainProcessService: IMainProcessService): IMemoryMonitorService {
	return ProxyChannel.toService<IMemoryMonitorService>(mainProcessService.getChannel(MEMORY_MONITOR_CHANNEL));
}

/** `bytes` in gigabytes, always with one decimal, such as 11.2 or 16.0, so that the figures keep their width. */
function gigabytes(bytes: number): string {
	return (bytes / 1024 ** 3).toFixed(1);
}

/**
 * `bytes` in megabytes, such as 5 734 MB or 254 MB, so that the apps compare at a glance: the thousands set apart by a
 * narrow no-break space, as the SI writes them, since a comma or a point is the decimal mark in some languages.
 */
function size(bytes: number): string {
	return localize('memory.megabytes', "{0} MB", String(Math.round(bytes / 1024 ** 2)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'));
}

/** How long a process has run, such as 4 days, or 12 secs for one just started. */
function runningFor(elapsed: number): string {
	return fromNow(Date.now() - elapsed * 1000, false, true, true);
}

/**
 * The space between the columns of the table: the hover gives a table no padding, and takes no style for one. Written as
 * entities, as the Markdown renderer trims each cell, non-breaking spaces too.
 */
const COLUMN_GAP = '&emsp;'.repeat(3);

/** A row of the table: the app on the left, its memory and how long it has run on the right, with a gap between each. */
function tableRow(app: string, memory: string, running: string): string {
	return `| ${app}${COLUMN_GAP} | ${COLUMN_GAP}${memory} | ${COLUMN_GAP}${running} |`;
}

function juliaLabel(role: JuliaRole): string {
	switch (role) {
		case 'repl': return localize('memory.julia.repl', "Julia REPL");
		case 'notebook': return localize('memory.julia.notebook', "Notebook Kernel");
		case 'languageServer': return localize('memory.julia.languageServer', "Julia Language Server");
		case 'testItems': return localize('memory.julia.testItems', "Julia Test Items");
		case 'debugger': return localize('memory.julia.debugger', "Julia Debugger");
		case 'pdf': return localize('memory.julia.pdf', "PDF Viewer: Poppler Tools");
		case 'eventStudies': return localize('memory.julia.eventStudies', "Event Studies");
		case 'askIndex': return localize('memory.julia.askIndex', "Ask Pollis: Index");
		case 'askCompare': return localize('memory.julia.askCompare', "Ask Pollis: Compare Models");
		case 'documents': return localize('memory.julia.documents', "Documents: Compile");
		case 'vignette': return localize('memory.julia.vignette', "Vignette: Compile");
		case 'precompile': return localize('memory.julia.precompile', "Precompiling Packages");
		case 'alerts': return localize('memory.julia.alerts', "Alerts: Statistics");
		case 'install': return localize('memory.julia.install', "Installing Packages");
		case 'pluto': return localize('memory.julia.pluto', "Pluto");
		case 'julia': return localize('memory.julia.julia', "Julia");
	}
}

/** A cell of a table of Markdown: its syntax escaped, and no line breaks. */
function cell(text: string): string {
	return escapeMarkdownSyntaxTokens(text.replace(/\s+/g, ' '));
}

/**
 * The hover: the memory in use, in the RAM and swapped, what macOS holds compressed, and why the apps can add up to
 * more than the RAM and swap; a table of the apps that use the most, largest first, with the Julia processes of each
 * Pollis under it; and what to do about another Pollis or a Julia process left behind.
 */
function memoryMarkdown(reading: IMemoryReading, snapshot: IMemoryProcesses): MarkdownString {
	const markdown = new MarkdownString('', { supportThemeIcons: true, isTrusted: { enabledCommands: [END_JULIA_COMMAND_ID, PROCESS_EXPLORER_COMMAND_ID] } });
	// The memory in use: in the RAM, plus what is swapped to the disk, with their sum from the figures shown
	const ram = gigabytes(reading.used);
	const total = gigabytes(reading.total);
	const swap = gigabytes(reading.swapped ?? 0);
	const swapped = Number(swap) > 0;
	const inUse = swapped
		? localize('memory.inUseSwap', "{0} GB of the {1} GB of RAM + {2} GB of swap = {3} GB", ram, total, swap, (Number(ram) + Number(swap)).toFixed(1))
		: localize('memory.inUse', "{0} GB of {1} GB in use", ram, total);
	markdown.appendMarkdown(`**${cell(localize('memory.heading', "Memory"))}**: ${cell(inUse)}\n\n`);
	// On macOS, the apps' memory held compressed, at its size before compression, and the room it takes
	const compressed = gigabytes(reading.compressed ?? 0);
	const isCompressed = Number(compressed) > 0 && reading.compressedInRam !== undefined;
	if (isCompressed) {
		const heldIn = gigabytes(reading.compressedInRam ?? 0);
		markdown.appendMarkdown(`**${cell(localize('memory.compressedHeading', "Compressed"))}**: ${cell(swapped
			? localize('memory.compressedSwap', "{0} GB of the apps' memory, held in {1} GB of RAM and in the swap", compressed, heldIn)
			: localize('memory.compressed', "{0} GB of the apps' memory, held in {1} GB of RAM", compressed, heldIn))}\n\n`);
	}
	// Why the memory in use, and the apps, can add up to more than the RAM
	const notes: string[] = [];
	if (swapped) {
		notes.push(localize('memory.swapNote', "Swap is space on the disk that holds what the RAM has no room for."));
	}
	if (snapshot.platform !== 'darwin') {
		notes.push(localize('memory.noteOther', "Memory shared by several processes is counted in each app below, so the apps can add up to more than the memory in use."));
	} else if (isCompressed) {
		notes.push(swapped
			? localize('memory.noteMacSwap', "macOS also compresses memory the apps are not using: each app below is counted with that memory at its size before compression, so the apps can add up to much more than the RAM and swap.")
			: localize('memory.noteMac', "macOS also compresses memory the apps are not using: each app below is counted with that memory at its size before compression, so the apps can add up to much more than the RAM."));
	} else {
		notes.push(localize('memory.noteMacPlain', "Each app below is counted as Activity Monitor counts it, so the apps can add up to more than the memory in use."));
	}
	markdown.appendMarkdown(`$(info) *${cell(notes.join(' '))}*\n\n`);

	const groups = groupProcesses(snapshot);
	const self = groups.find(group => group.self);
	const anotherPollis = (group: IMemoryGroup) => !!self && !group.self && !group.orphan && group.name === self.name;
	const rows: string[] = [];
	const warnings: string[] = [];
	groups.filter((group, index) => index < MAX_APPS || group.self || group.orphan || anotherPollis(group)).forEach(group => {
		if (group.orphan) {
			const julia = group.julia[0];
			rows.push(tableRow(`$(warning) ${cell(juliaLabel(julia.role))}`, size(julia.memory), cell(runningFor(julia.elapsed))));
			const end = `[${cell(localize('memory.end', "End"))}](command:${END_JULIA_COMMAND_ID}?${encodeURIComponent(JSON.stringify([julia.pid]))})`;
			warnings.push(`$(warning) ${cell(localize('memory.orphan', "{0} is still running, though the app that started it has quit: end it to free its memory.", juliaLabel(julia.role)))} ${end}`);
			return;
		}
		const name = group.self ? localize('memory.self', "{0} (this one)", group.name) : group.name;
		rows.push(tableRow(`${anotherPollis(group) ? '$(warning) ' : ''}${cell(name)}`, size(group.memory), cell(runningFor(group.elapsed))));
		if (anotherPollis(group)) {
			const folder = group.key.replace(/[\\/][^\\/]+$/, '');
			warnings.push(`$(warning) ${cell(isMacintosh
				? localize('memory.anotherMac', "Another {0} is running, from {1}: quit it from its icon in the Dock (\u2318Q) to free its memory.", group.name, folder)
				: localize('memory.anotherOther', "Another {0} is running, from {1}: quit it to free its memory.", group.name, folder))}`);
		}
		// The Julia processes of a Pollis, one by one: those it shows nowhere else
		if (group.self || anotherPollis(group)) {
			for (const julia of group.julia) {
				rows.push(tableRow(`&emsp;\u21b3 ${cell(juliaLabel(julia.role))}`, size(julia.memory), cell(runningFor(julia.elapsed))));
			}
		}
	});
	markdown.appendMarkdown([
		tableRow(cell(localize('memory.app', "App")), cell(localize('memory.memory', "Memory")), cell(localize('memory.running', "Running For"))),
		// Each column aligned, its heading too: without, the browser centres the headings
		'|:--|--:|--:|',
		...rows,
	].join('\n') + '\n\n');
	for (const warning of warnings) {
		markdown.appendMarkdown(`${warning}\n\n`);
	}
	markdown.appendMarkdown(`[${cell(localize('memory.processExplorer', "Open Process Explorer"))}](command:${PROCESS_EXPLORER_COMMAND_ID}) ${cell(localize('memory.processExplorerDescription', "for every process of this Pollis"))}`);
	return markdown;
}

/** The status bar entry: the memory used on the computer, read every minute and whenever its hover shows, and its hover. */
class MemoryStatus extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pollisMemoryStatus';

	private readonly entry = this._register(new MutableDisposable<IStatusbarEntryAccessor>());
	private readonly service: IMemoryMonitorService;
	/** The processes last read for the hover, and when. */
	private processes: { readonly snapshot: IMemoryProcesses; readonly time: number } | undefined;
	/** One hover for every reading, so that a new reading does not close it; its content is read when it shows. */
	private readonly tooltip: IManagedHoverTooltipMarkdownString = {
		markdown: () => this.hoverMarkdown(),
		markdownNotSupportedFallback: undefined,
	};

	constructor(
		@IStatusbarService private readonly statusbarService: IStatusbarService,
		@IMainProcessService mainProcessService: IMainProcessService,
	) {
		super();
		this.service = memoryService(mainProcessService);
		this._register(new IntervalTimer()).cancelAndSet(() => this.updateQuietly(), READING_INTERVAL);
		this.updateQuietly();
	}

	private async hoverMarkdown(): Promise<MarkdownString | string> {
		try {
			const [reading, snapshot] = await Promise.all([this.update(), this.readProcesses()]);
			return memoryMarkdown(reading, snapshot);
		} catch (error) {
			return localize('memory.failed', "The memory of the computer could not be read: {0}", error instanceof Error ? error.message : String(error));
		}
	}

	/** The processes for the hover, read again once those last read are older than PROCESSES_KEPT. */
	private async readProcesses(): Promise<IMemoryProcesses> {
		if (!this.processes || Date.now() - this.processes.time >= PROCESSES_KEPT) {
			this.processes = { snapshot: await this.service.processes(), time: Date.now() };
		}
		return this.processes.snapshot;
	}

	/** Reads the memory and shows it in the status bar. */
	private async update(): Promise<IMemoryReading> {
		const reading = await this.service.reading();
		if (!this._store.isDisposed) {
			this.showReading(reading);
		}
		return reading;
	}

	/** The reading of every minute: one that fails leaves the last one shown. */
	private async updateQuietly(): Promise<void> {
		try {
			await this.update();
		} catch {
			// The hover says why the memory cannot be read
		}
	}

	private showReading(reading: IMemoryReading): void {
		const share = reading.used / reading.total;
		const used = gigabytes(reading.used);
		const total = gigabytes(reading.total);
		const properties: IStatusbarEntry = {
			name: localize('memory.name', "Memory"),
			text: localize('memory.label', "Memory: {0} / {1} GB", used, total),
			ariaLabel: localize('memory.summary', "Memory used on this computer: {0} GB of {1} GB ({2}%)", used, total, Math.round(share * 100)),
			tooltip: this.tooltip,
			command: ShowTooltipCommand,
			kind: share >= SHORT_OF_MEMORY ? 'warning' : undefined,
		};
		if (this.entry.value) {
			this.entry.value.update(properties);
		} else {
			// Left of Active Models, which is flush right
			this.entry.value = this.statusbarService.addEntry(properties, 'status.pollis.memory', StatusbarAlignment.RIGHT, -999999);
		}
	}
}

registerWorkbenchContribution2(MemoryStatus.ID, MemoryStatus, WorkbenchPhase.Eventually);

/** The End link of a Julia process that outlived its app: asks first, then ends it, only if it still is one. */
CommandsRegistry.registerCommand(END_JULIA_COMMAND_ID, async (accessor, pid: unknown) => {
	if (typeof pid !== 'number') {
		return;
	}
	const dialogService = accessor.get(IDialogService);
	const notificationService = accessor.get(INotificationService);
	const service = memoryService(accessor.get(IMainProcessService));
	const { confirmed } = await dialogService.confirm({
		message: localize('memory.endConfirm', "End this Julia process?"),
		detail: localize('memory.endDetail', "Process {0}. The app that started it has quit, so nothing uses it; what it held in memory is lost.", pid),
		primaryButton: localize({ key: 'memory.endButton', comment: ['&& denotes a mnemonic'] }, "&&End"),
	});
	if (confirmed && !await service.endJulia(pid)) {
		notificationService.warn(localize('memory.notEnded', "The Julia process {0} was not ended: it is no longer one that has outlived its app.", pid));
	}
});
