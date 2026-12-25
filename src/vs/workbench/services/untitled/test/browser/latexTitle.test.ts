/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { latexFileName, latexTitle } from '../../common/latexTitle.js';

suite('LaTeX title', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('latexTitle', () => {
		const titles: [string, string | undefined][] = [
			['\\documentclass{article}\n\\title{A Plain Title}\n\\begin{document}', 'A Plain Title'],
			['\\documentclass{article}', undefined],
			['\\title{}', undefined],
			['\\title{Not closed', undefined],
			['% \\title{In a Comment}\n\\title{Real}', 'Real'],
			['\\titleformat{\\section}{}{}{}{}\n\\title{Real}', 'Real'],
			['\\title[Short]{The Long Title}', 'The Long Title'],
			['\\title{On Two\\\\[1ex] Lines,\n  and Three % why\n  More}', 'On Two Lines, and Three More'],
			['\\title{Wages\\thanks{We thank \\emph{everyone}.} and Prices}', 'Wages and Prices'],
			['\\title{\\bfseries The \\emph{Big \\textbf{One}} \\textcolor{red}{Here}}', 'The Big One Here'],
			['\\title{Jos\\\'e, M\\"{u}ller, Fran\\c{c}ois, Garc\\\'{\\i}a and Espa\\~na}', 'Jos\u00E9, M\u00FCller, Fran\u00E7ois, Garc\u00EDa and Espa\u00F1a'],
			['\\title{Stra\\ss e, \\LaTeX{} \\& 50\\% of $x$, 1914--1918}', 'Stra\u00DFe, LaTeX & 50% of x, 1914\u20131918'],
			['\\title{An Empirical Investigation of the Effects of Minimum Wages, Again and Again}', 'An Empirical Investigation of the Effects of Minimum Wages'],
		];

		assert.deepStrictEqual(titles.map(([text]) => latexTitle(text)), titles.map(([, title]) => title));
	});

	test('latexFileName', () => {
		assert.deepStrictEqual(
			['Dr. Smith\'s Notes', 'Growth: A Study', 'Input/Output', 'Why?', 'And So On...', 'Untitled-1'].map(latexFileName),
			['Dr. Smith\'s Notes.tex', 'Growth A Study.tex', 'Input Output.tex', 'Why.tex', 'And So On.tex', 'Untitled-1.tex']
		);
	});
});
