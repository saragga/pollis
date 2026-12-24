/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// A toolbox as the file Pollis installs, a .vsix: a zip archive of the extension's files, with the manifest and the list
// of content types a .vsix has, as makeToolbox.mjs of the Pollis Agents plugin writes it. The archive is written here,
// each file deflated by the browser's CompressionStream, or stored when deflating does not make it smaller.

import { VSBuffer } from '../../../../base/common/buffer.js';

/** What the manifest of a .vsix says of its extension: the fields of its package.json it repeats. */
export interface IVsixManifest {
	readonly name: string;
	readonly displayName: string;
	readonly description: string;
	readonly version: string;
	readonly publisher: string;
	readonly icon?: string;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) {
		c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
	}
	return c >>> 0;
});

/** The CRC-32 of a file, as a zip archive keeps it. */
function crc32(data: Uint8Array): number {
	let crc = 0xFFFFFFFF;
	for (let i = 0; i < data.length; i++) {
		crc = CRC_TABLE[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
	}
	return (crc ^ 0xFFFFFFFF) >>> 0;
}

/** The bytes deflated, as a zip archive holds them. */
async function deflated(data: Uint8Array): Promise<Uint8Array> {
	const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate-raw'));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Fields of a header of a zip archive, each a value and its size in bytes, 2 or 4, one after the other, little-endian. */
function header(...fields: readonly (readonly [value: number, size: 2 | 4])[]): Uint8Array {
	const bytes = new Uint8Array(fields.reduce((sum, [, size]) => sum + size, 0));
	const view = new DataView(bytes.buffer);
	let at = 0;
	for (const [value, size] of fields) {
		if (size === 2) {
			view.setUint16(at, value, true);
		} else {
			view.setUint32(at, value, true);
		}
		at += size;
	}
	return bytes;
}

/** A zip archive of `files`, by their paths in it, dated 1 January 2026, so that the same files give the same archive. */
export async function zipArchive(files: ReadonlyMap<string, VSBuffer>): Promise<VSBuffer> {
	const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
	const locals: Uint8Array[] = [];
	const centrals: Uint8Array[] = [];
	let offset = 0;
	for (const [path, { buffer: data }] of files) {
		const name = VSBuffer.fromString(path).buffer;
		const smaller = await deflated(data);
		const [method, content] = smaller.length < data.length ? [8, smaller] : [0, data];
		// The version needed, the flag of names in UTF-8, the method, the time, the date, the checksum, the sizes and the length of the name
		const shared = [[20, 2], [0x0800, 2], [method, 2], [0, 2], [date, 2], [crc32(data), 4], [content.length, 4], [data.length, 4], [name.length, 2], [0, 2]] as const;
		const local = header([0x04034B50, 4], ...shared);
		locals.push(local, name, content);
		centrals.push(header([0x02014B50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), name);
		offset += local.length + name.length + content.length;
	}
	const size = centrals.reduce((sum, part) => sum + part.length, 0);
	const end = header([0x06054B50, 4], [0, 2], [0, 2], [files.size, 2], [files.size, 2], [size, 4], [offset, 4], [0, 2]);
	return VSBuffer.concat([...locals, ...centrals, end].map(part => VSBuffer.wrap(part)));
}

function escapeXml(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** The types of the files a toolbox has, by their extensions. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
	json: 'application/json',
	vsixmanifest: 'text/xml',
	md: 'text/markdown',
	toml: 'text/plain',
	ipynb: 'application/x-ipynb+json',
	png: 'image/png',
};

/** The .vsix of an extension whose files are `files`, by their paths in its folder, package.json and README.md among them. */
export async function vsixFile(manifest: IVsixManifest, files: ReadonlyMap<string, VSBuffer>): Promise<VSBuffer> {
	const extensions = [...new Set(['vsixmanifest', ...[...files.keys()].map(path => path.split('.').at(-1)!.toLowerCase())])].sort();
	const contentTypes = `<?xml version="1.0" encoding="utf-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${extensions.map(extension => `<Default Extension=".${escapeXml(extension)}" ContentType="${CONTENT_TYPES[extension] ?? 'application/octet-stream'}"/>`).join('')}</Types>\n`;
	const asset = (type: string, path: string) => `\t\t<Asset Type="${type}" Path="extension/${escapeXml(path)}" Addressable="true" />`;
	const packageManifest = [
		'<?xml version="1.0" encoding="utf-8"?>',
		'<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">',
		'\t<Metadata>',
		`\t\t<Identity Language="en-US" Id="${escapeXml(manifest.name)}" Version="${escapeXml(manifest.version)}" Publisher="${escapeXml(manifest.publisher)}" />`,
		`\t\t<DisplayName>${escapeXml(manifest.displayName)}</DisplayName>`,
		`\t\t<Description xml:space="preserve">${escapeXml(manifest.description)}</Description>`,
		'\t\t<Tags></Tags>',
		'\t\t<Categories>Other</Categories>',
		'\t\t<GalleryFlags>Public</GalleryFlags>',
		'\t\t<Properties>',
		'\t\t\t<Property Id="Microsoft.VisualStudio.Code.Engine" Value="*" />',
		'\t\t\t<Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />',
		'\t\t</Properties>',
		'\t</Metadata>',
		'\t<Installation>',
		'\t\t<InstallationTarget Id="Microsoft.VisualStudio.Code"/>',
		'\t</Installation>',
		'\t<Dependencies/>',
		'\t<Assets>',
		asset('Microsoft.VisualStudio.Code.Manifest', 'package.json'),
		...(files.has('README.md') ? [asset('Microsoft.VisualStudio.Services.Content.Details', 'README.md')] : []),
		...(manifest.icon ? [asset('Microsoft.VisualStudio.Services.Icons.Default', manifest.icon)] : []),
		'\t</Assets>',
		'</PackageManifest>',
		'',
	].join('\n');
	return zipArchive(new Map([
		['extension.vsixmanifest', VSBuffer.fromString(packageManifest)],
		['[Content_Types].xml', VSBuffer.fromString(contentTypes)],
		...[...files].map(([path, content]): [string, VSBuffer] => [`extension/${path}`, content]),
	]));
}
