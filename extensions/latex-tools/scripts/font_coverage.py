# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes src/fontCoverage.ts, the characters each of a set of fonts of Tectonic's bundle draws, for LaTeX Tools'
# Character Foundry, which finds the fonts that draw a character Pollis' documents lack. Tectonic downloads a font only
# when a document asks for it, so the table is made here, once, from copies of the fonts:
#
#   tectonic -X bundle cat FONT > FOLDER/FONT                 (for each font of FONTS)
#   fontforge -lang=py -script scripts/font_coverage.py FOLDER
#
# Each font's characters are written as runs of code points, each run as two numbers in base 36: its distance from
# the end of the run before it and its length.

import os
import sys

import fontforge

# The fonts, in the order the Character Foundry lists them when no style prefers one: the text fonts of the styles of
# PollisTeX, then other text fonts, the phonetic and medieval ones, and the fonts of mathematics and symbols
FONTS = [
	'SourceSansPro-Regular.otf', 'lmroman10-regular.otf', 'LibertinusSerif-Regular.otf', 'LibertinusSans-Regular.otf',
	'NewCM10-Book.otf', 'NewCMSans10-Book.otf', 'STIXTwoText-Regular.otf', 'NotoSerif-Regular.ttf', 'NotoSans-Regular.ttf',
	'DejaVuSerif.ttf', 'DejaVuSans.ttf', 'FreeSerif.otf', 'FreeSans.otf', 'EBGaramond-Regular.otf', 'FiraSans-Regular.otf',
	'CharisSIL-Regular.ttf', 'GentiumPlus-R.ttf', 'Andika-Regular.ttf', 'Junicode.ttf',
	'STIXTwoMath-Regular.otf', 'NewCMMath-Book.otf', 'LibertinusMath-Regular.otf', 'latinmodern-math.otf',
	'FiraMath-Regular.otf', 'NotoEmoji-Regular.ttf',
]


def base36(n):
	digits = '0123456789abcdefghijklmnopqrstuvwxyz'
	text = ''
	while True:
		n, r = divmod(n, 36)
		text = digits[r] + text
		if n == 0:
			return text


def code_points(path):
	"""The code points a font draws: each glyph's own and its alternative ones, from U+0020 on."""
	font = fontforge.open(path)
	points = set()
	for glyph in font.glyphs():
		if glyph.unicode >= 0x20:
			points.add(glyph.unicode)
		for alternative in glyph.altuni or ():
			if alternative[0] >= 0x20:
				points.add(alternative[0])
	family = font.familyname
	font.close()
	return family, sorted(points)


def runs(points):
	"""Runs of consecutive code points, as distance from the end of the run before and length, in base 36."""
	parts = []
	end = 0
	i = 0
	while i < len(points):
		start = points[i]
		while i + 1 < len(points) and points[i + 1] == points[i] + 1:
			i += 1
		parts.append(f'{base36(start - end)},{base36(points[i] - start + 1)}')
		end = points[i] + 1
		i += 1
	return ','.join(parts)


def main():
	folder = sys.argv[1]
	here = os.path.dirname(os.path.abspath(__file__))
	lines = [
		'/*---------------------------------------------------------------------------------------------',
		' *  Copyright (c) 2026 Antonio Saragga Seabra',
		' *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.',
		' *--------------------------------------------------------------------------------------------*/',
		'',
		'// Written by scripts/font_coverage.py from the fonts of Tectonic\'s bundle: do not edit.',
		'',
		'/** A font of Tectonic\'s bundle: its file, its family and the code points it draws, as runs (see the script). */',
		'export interface ICoverageFont {',
		'\treadonly file: string;',
		'\treadonly family: string;',
		'\treadonly runs: string;',
		'}',
		'',
		'export const COVERAGE_FONTS: readonly ICoverageFont[] = [',
	]
	for name in FONTS:
		family, points = code_points(os.path.join(folder, name))
		print(f'{name}: {family}, {len(points)} characters')
		lines.append(f"\t{{ file: '{name}', family: '{family}', runs: '{runs(points)}' }},")
	lines.append('];')
	lines.append('')
	with open(os.path.join(here, '..', 'src', 'fontCoverage.ts'), 'w', encoding='utf-8') as out:
		out.write('\n'.join(lines))


main()
