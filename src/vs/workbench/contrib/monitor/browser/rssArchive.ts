/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The archive of the RSS feeds, in ~/.pollis/rss/items, which the PollisRSS database reads: a JSON Lines file for each
// month, YYYY-MM.jsonl, to which Pollis adds the items it receives, and, when the archive is kept by calendar years, a
// compressed file for each year closed, YYYY.jsonl.gz, made of its months on 1 January. What the user's setting keeps
// of it, by days or by years, is kept here. A file is never rewritten in place: the new one is written beside it under
// a name the database does not read, then put in its place in one rename.

import { VSBuffer } from '../../../../base/common/buffer.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { IFileService } from '../../../../platform/files/common/files.js';

/** What the archive keeps: the items received in the last `days` days, or the last `years` calendar years, this one included; 0 keeps every item. */
export type RssArchiveKept = { readonly by: 'days'; readonly days: number } | { readonly by: 'years'; readonly years: number };

const DAY = 24 * 60 * 60 * 1000;

/** A file of the archive: a month's, or a closed year's, compressed, with the times it begins and ends at. */
interface IArchiveFile {
	readonly resource: URI;
	/** The name without its extension, 2026-12 or 2026. */
	readonly base: string;
	readonly year: number;
	readonly compressed: boolean;
	readonly start: number;
	readonly end: number;
}

/** The files of the archive in `folder`, oldest first, after removing what a crash left of a file being written. */
async function archiveFiles(fileService: IFileService, folder: URI): Promise<IArchiveFile[]> {
	const files: IArchiveFile[] = [];
	for (const child of (await fileService.resolve(folder)).children ?? []) {
		if (/\.(pruning|compressing)$/.test(child.name)) {
			await fileService.del(child.resource);
			continue;
		}
		const month = /^(?<year>\d{4})-(?<month>\d{2})\.jsonl$/.exec(child.name)?.groups;
		if (month) {
			const year = Number(month.year);
			const index = Number(month.month) - 1;
			files.push({ resource: child.resource, base: `${month.year}-${month.month}`, year, compressed: false, start: Date.UTC(year, index, 1), end: Date.UTC(year, index + 1, 1) });
			continue;
		}
		const whole = /^(?<year>\d{4})\.jsonl\.gz$/.exec(child.name)?.groups;
		if (whole) {
			const year = Number(whole.year);
			files.push({ resource: child.resource, base: whole.year, year, compressed: true, start: Date.UTC(year, 0, 1), end: Date.UTC(year + 1, 0, 1) });
		}
	}
	return files.sort((a, b) => a.start - b.start || Number(b.compressed) - Number(a.compressed));
}

/** A field of a line of the archive; undefined for a line that cannot be read. */
function field(line: string, name: 'id' | 'received'): string | undefined {
	try {
		const value = JSON.parse(line)?.[name];
		return typeof value === 'string' ? value : undefined;
	} catch {
		return undefined;
	}
}

/** The lines of a file of the archive, read a piece at a time: a year's would not fit in one string. */
async function* archiveLines(fileService: IFileService, file: IArchiveFile): AsyncGenerator<string> {
	const bytes = (await fileService.readFile(file.resource)).value.buffer;
	let stream: ReadableStream<BufferSource> = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream();
	if (file.compressed) {
		stream = stream.pipeThrough(new DecompressionStream('gzip'));
	}
	const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
	let rest = '';
	for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
		const lines = (rest + chunk.value).split('\n');
		rest = lines.pop() ?? '';
		yield* lines.filter(line => line);
	}
	if (rest) {
		yield rest;
	}
}

/** The lines of a new file of the archive, compressed for a year's, written a piece at a time. */
class ArchiveWriter {
	private readonly writer: WritableStreamDefaultWriter<BufferSource>;
	private readonly bytes: Promise<ArrayBuffer>;
	private readonly encoder = new TextEncoder();
	private pending = '';
	lines = 0;

	constructor(compressed: boolean) {
		const stream: TransformStream<BufferSource, Uint8Array> = compressed ? new CompressionStream('gzip') : new TransformStream<BufferSource, Uint8Array>();
		this.writer = stream.writable.getWriter();
		// Read as it is written, so that the stream never waits for a reader
		this.bytes = new Response(stream.readable).arrayBuffer();
	}

	async add(line: string): Promise<void> {
		this.pending += line + '\n';
		this.lines++;
		if (this.pending.length > 1 << 20) {
			await this.flush();
		}
	}

	/** Writes the file to `resource`, beside it first under the name `temporary`. */
	async write(fileService: IFileService, temporary: URI, resource: URI): Promise<void> {
		await this.flush();
		await this.writer.close();
		await fileService.writeFile(temporary, VSBuffer.wrap(new Uint8Array(await this.bytes)));
		await fileService.move(temporary, resource, true);
	}

	private async flush(): Promise<void> {
		if (this.pending) {
			const text = this.pending;
			this.pending = '';
			await this.writer.write(this.encoder.encode(text));
		}
	}
}

/**
 * Joins the months of the closed year `year`, and its year file when there is one, into its year file, each item
 * once, as first received, then deletes the months.
 */
async function closeYear(fileService: IFileService, folder: URI, year: number, files: readonly IArchiveFile[]): Promise<void> {
	const writer = new ArchiveWriter(true);
	const seen = new Set<string>();
	for (const file of files) {
		for await (const line of archiveLines(fileService, file)) {
			const id = field(line, 'id');
			if (id !== undefined && seen.has(id)) {
				continue;
			}
			if (id !== undefined) {
				seen.add(id);
			}
			await writer.add(line);
		}
	}
	await writer.write(fileService, joinPath(folder, `${year}.compressing`), joinPath(folder, `${year}.jsonl.gz`));
	for (const file of files.filter(file => !file.compressed)) {
		await fileService.del(file.resource);
	}
}

/**
 * Takes out of a file of the archive the items received before `since`, an ISO time: deletes it when none is left.
 * Its lines are in the order received, so it is rewritten only when its first line is older.
 */
async function pruneFile(fileService: IFileService, folder: URI, file: IArchiveFile, since: string): Promise<void> {
	for await (const line of archiveLines(fileService, file)) {
		const received = field(line, 'received');
		if (received === undefined || received >= since) {
			return;
		}
		break;
	}
	const writer = new ArchiveWriter(file.compressed);
	for await (const line of archiveLines(fileService, file)) {
		const received = field(line, 'received');
		if (received === undefined || received >= since) {
			await writer.add(line);
		}
	}
	if (writer.lines) {
		await writer.write(fileService, joinPath(folder, `${file.base}.pruning`), file.resource);
	} else {
		await fileService.del(file.resource);
	}
}

/**
 * Keeps of the archive in `folder` what `kept` says. By days: deletes the items received before them, a file whole
 * when it is all older. By years: joins each closed year's months into its compressed year file, and deletes the
 * years before those kept.
 */
export async function keepRssArchive(fileService: IFileService, folder: URI, kept: RssArchiveKept): Promise<void> {
	const files = await archiveFiles(fileService, folder);
	if (kept.by === 'years') {
		const thisYear = new Date().getUTCFullYear();
		const first = kept.years ? thisYear - kept.years + 1 : -Infinity;
		const years = new Set(files.map(file => file.year));
		for (const year of [...years].sort()) {
			const ofYear = files.filter(file => file.year === year);
			if (year < first) {
				for (const file of ofYear) {
					await fileService.del(file.resource);
				}
			} else if (year < thisYear && ofYear.some(file => !file.compressed)) {
				await closeYear(fileService, folder, year, ofYear);
			}
		}
		return;
	}
	if (!kept.days) {
		return;
	}
	const since = Date.now() - kept.days * DAY;
	for (const file of files) {
		if (file.end <= since) {
			await fileService.del(file.resource);
		} else if (file.start < since) {
			await pruneFile(fileService, folder, file, new Date(since).toISOString());
		}
	}
}
