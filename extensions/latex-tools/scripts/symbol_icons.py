# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes media/fonts/icons.woff2, the icons of the rows of the Symbols view, from the codicons of Pollis, so that its
# rows have the chevron and the icons of the trees beside it. Run from the extension's folder with FontForge:
#   fontforge -lang=py -script scripts/symbol_icons.py

import fontforge

CODICONS = '../../src/vs/base/browser/ui/codicons/codicon/codicon.ttf'
# chevron-down, symbol-key, symbol-operator, library, globe, mic, music, account
ICONS = [0xEAB4, 0xEA93, 0xEB64, 0xEB9C, 0xEB01, 0xEC12, 0xEC1B, 0xEB99]

font = fontforge.open(CODICONS)
kept = {font[code].glyphname for code in ICONS}
for glyph in list(font.glyphs()):
	if glyph.glyphname not in kept:
		font.removeGlyph(glyph)
font.generate('media/fonts/icons.woff2')
