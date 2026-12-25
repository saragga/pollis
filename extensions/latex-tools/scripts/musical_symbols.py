# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes media/fonts/FreeSerifMusic.woff2, the characters of the Musical Symbols of LaTeX Tools' Symbols view as GNU
# FreeSerif draws them, the font LaTeX prints most of them with, so that the view shows them on a computer with no font
# of music. FreeSerif, of the bundle of Tectonic, is under the GNU General Public License, version 3 or later, with an
# exception for documents that embed it (https://www.gnu.org/software/freefont/).
#
# Run with FontForge, from the folder of the extension, again when the musical symbols of src/symbols.ts change:
#
#   fontforge -lang=py -script scripts/musical_symbols.py TECTONIC
#
# TECTONIC is the program of Tectonic that Pollis typesets with (PollisTeX.tectonic() gives its path).

import os
import re
import subprocess
import sys
import tempfile

import fontforge

with open('src/symbols.ts', encoding='utf-8') as f:
	source = f.read()
source = source[source.index('// --- G. Musical Symbols'):source.index('/** A section of the Historical Scripts')]
wanted = {ord(c) for glyph in re.findall(r"\b[su]\('([^']+)'", source) for c in glyph}

with tempfile.TemporaryDirectory() as folder:
	otf = os.path.join(folder, 'FreeSerif.otf')
	with open(otf, 'wb') as f:
		f.write(subprocess.run([sys.argv[1], '-X', 'bundle', 'cat', 'FreeSerif.otf'], check=True, stdout=subprocess.PIPE).stdout)
	font = fontforge.open(otf)
	missing = [hex(code) for code in sorted(wanted) if code not in font]
	if missing:
		print('Not in FreeSerif:', ', '.join(missing), file=sys.stderr)
	for glyph in list(font.glyphs()):
		if glyph.unicode not in wanted:
			font.removeGlyph(glyph)
	font.fontname = 'FreeSerifMusic'
	font.familyname = 'FreeSerif Music'
	font.fullname = 'FreeSerif Music'
	font.generate('media/fonts/FreeSerifMusic.woff2')
