/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// allow-any-unicode-comment-file

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { getRandomTestPath } from '../../../../../base/test/node/testUtils.js';
import { OcrFiles, pageLabels } from '../../node/ocrFiles.js';

const square = (left: number, top: number, right: number, bottom: number) => [[left, top], [right, top], [right, bottom], [left, bottom]];

suite('Check and Correct a Transcription: what Transcribe a Document saved', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	let root: string;

	setup(async () => {
		root = getRandomTestPath(tmpdir(), 'pollis', 'ocrFiles');
		await fs.mkdir(join(root, 'ms', 'transcription'), { recursive: true });
	});
	teardown(() => fs.rm(root, { recursive: true, force: true }));

	/** A page's image and its text, as write_predictions of Seshat.jl saves it, `suffix` before `.transcription.json`. */
	const page = async (name: string, lines: object[], suffix = '') => {
		const image = join(root, 'ms', name);
		await fs.writeFile(image, name);
		await fs.writeFile(image.replace(/\.\w+$/, `${suffix}.transcription.json`), JSON.stringify({ image, width: 1000, height: 2000, lines }));
	};

	test('places and confidences from ALTO, from PAGE, or estimated from the line', async () => {
		await page('ms_10v.png', [{ id: 'a', baseline: null, boundary: square(100, 0, 200, 20), text: 'ab cd ef' }]);
		await page('ms_9r.jpg', [
			{ id: 'l1', boundary: square(0, 0, 100, 10), text: 'tem &uluum' },
			{ id: 'l2', boundary: square(0, 20, 100, 30), text: '' },
			{ id: 'l3', boundary: square(0, 40, 90, 50), text: 'changed since' },
		]);
		await page('ms_9v.jpg', [{ id: 'l1', boundary: square(0, 0, 100, 10), text: 'uos' }]);
		await fs.writeFile(join(root, 'ms', 'transcription', 'ms_9r.alto.xml'), `<alto><TextBlock ID="b1"><TextLine ID="l1" HPOS="0">
			<String ID="s0" CONTENT="tem" HPOS="5" VPOS="1" WIDTH="30" HEIGHT="8" WC="0.9974"><Glyph ID="g" CONTENT="t" GC="0.9"/></String><SP ID="s1"/>
			<String ID="s2" CONTENT="&amp;uluum" HPOS="40" VPOS="1" WIDTH="50" HEIGHT="8" WC="0.62"/></TextLine></TextBlock>
			<TextBlock ID="b2"><TextLine ID="l3"><String CONTENT="as" HPOS="0" VPOS="0" WIDTH="1" HEIGHT="1" WC="1"/></TextLine></TextBlock></alto>`);
		await fs.writeFile(join(root, 'ms', 'transcription', 'ms_9v.page.xml'), `<PcGts><TextRegion id="r"><TextLine id="l1"><Coords points="0,0 9,9"/>
			<Word id="w"><Coords points="3,1 3,9 40,9"/><Glyph id="g"><Coords points="0,0"/><TextEquiv conf="0.1"><Unicode>u</Unicode></TextEquiv></Glyph><TextEquiv conf="0.94"><Unicode>uos</Unicode></TextEquiv></Word></TextLine></TextRegion></PcGts>`);
		const work = join(root, 'work');
		const files = new OcrFiles();
		const info = await files.openTranscription(join(root, 'ms'), work);
		const check = { languages: ['la'], words: [] };
		const pages = await Promise.all([1, 2, 3].map(number => files.page(work, number, check, false)));
		const extract = await files.extract(work, [1, 2, 3], check);
		assert.deepStrictEqual({
			count: info?.pages,
			pages: pages.map(read => [read.printed, read.image?.slice(work.length), ...read.words.map(word => [word.text, word.box.join(' '), word.confidence, word.line, word.paragraph, word.flag])]),
			flagged: extract.flagged.map(word => word.word),
			text: extract.text,
		}, {
			count: 3,
			pages: [
				['9r', join('/images', '0001.jpg'), ['tem', '5 1 35 9', 100, 0, 0, undefined], ['&uluum', '40 1 90 9', 62, 0, 0, 'confidence'], ['changed', '0 40 48 50', undefined, 2, 1, undefined], ['since', '55 40 90 50', undefined, 2, 1, undefined]],
				['9v', join('/images', '0002.jpg'), ['uos', '3 1 40 9', 94, 0, 0, 'confidence']],
				['10v', join('/images', '0003.png'), ['ab', '100 0 125 20', undefined, 0, 0, undefined], ['cd', '138 0 163 20', undefined, 0, 0, undefined], ['ef', '175 0 200 20', undefined, 0, 0, undefined]],
			],
			flagged: ['&uluum', 'uos'],
			text: 'tem &uluum\n\nchanged since uos ab cd ef',
		});
	});

	test('the later of two readings of a page, one image of a folder, and a folder without any', async () => {
		await page('f1.jpg', [{ id: 'l', boundary: square(0, 0, 10, 10), text: 'old' }], '.alto');
		await fs.utimes(join(root, 'ms', 'f1.alto.transcription.json'), 1000, 1000);
		await page('f1.jpg', [{ id: 'l', boundary: square(0, 0, 10, 10), text: 'new' }]);
		await page('f2.jpg', [{ id: 'l', boundary: square(0, 0, 10, 10), text: 'other' }]);
		const files = new OcrFiles();
		const work = join(root, 'work');
		const check = { languages: [], words: [] };
		const read = async (path: string) => {
			const info = await files.openTranscription(join(root, 'ms', path), work);
			return info && [info.pages, (await files.page(work, 1, check, false)).words.map(word => word.text).join(' ')];
		};
		const one = await read('f1.jpg');
		// Transcribed again since
		await page('f1.jpg', [{ id: 'l', boundary: square(0, 0, 10, 10), text: 'newer' }]);
		const later = new Date(Date.now() + 5000);
		await fs.utimes(join(root, 'ms', 'f1.transcription.json'), later, later);
		assert.deepStrictEqual({ one, again: await read('f1.jpg'), none: await read('transcription'), missing: await read('nowhere') }, { one: [1, 'new'], again: [1, 'newer'], none: undefined, missing: undefined });
	});

	test('pageLabels', () => {
		assert.deepStrictEqual([
			pageLabels(['UBL_Ms758_228r', 'UBL_Ms758_228v']),
			pageLabels(['scan-001', 'scan-002', 'scan-010']),
			pageLabels(['one']),
			pageLabels(['a b', 'c-d']),
		], [['228r', '228v'], ['1', '2', '10'], ['1'], ['1', '2']]);
	});
});
