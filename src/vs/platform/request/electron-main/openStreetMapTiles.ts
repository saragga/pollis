/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The tile servers of the OpenStreetMap Foundation serve the maps of Pollis only when each request says which application
// makes it (https://operations.osmfoundation.org/policies/tiles/): Pollis gives its name, version and website, and nothing
// about the user. What they refuse comes as a picture that says so, with the status 200 and the header x-blocked: it is
// made a failure here, so that a map can tell it from a tile.

/** The addresses of the tiles, as a pattern of Electron's web requests. */
export const OPEN_STREET_MAP_TILES = 'https://tile.openstreetmap.org/*';

/** Whether `url` is of a tile of OpenStreetMap. */
export function isOpenStreetMapTile(url: string): boolean {
	return url.startsWith('https://tile.openstreetmap.org/');
}

/**
 * The headers of a request for a tile, with Pollis as the application that makes it. A page of the web, which has an
 * address of its own to send as its referrer, is left to identify itself.
 */
export function identifiedTileHeaders(headers: Record<string, string>, version: string): Record<string, string> {
	const referrer = Object.keys(headers).find(name => name.toLowerCase() === 'referer');
	if (referrer && /^https?:/i.test(headers[referrer])) {
		return headers;
	}
	const identified = Object.fromEntries(Object.entries(headers).filter(([name]) => !['referer', 'user-agent'].includes(name.toLowerCase())));
	identified['User-Agent'] = `Pollis/${version} (+https://www.pollis.org)`;
	return identified;
}

/** Whether the answer to a request for a tile is the picture that says it is refused. */
export function isRefusedTile(url: string, responseHeaders: Record<string, string[] | string> | undefined): boolean {
	return isOpenStreetMapTile(url) && Object.keys(responseHeaders ?? {}).some(name => name.toLowerCase() === 'x-blocked');
}
