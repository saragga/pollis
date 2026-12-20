# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes the Historical Scripts of LaTeX Tools' Symbols view from the LaTeX packages that typeset them, as TeX Live
# has them: hieroglf, linearb, cypriot, greek4cbc and greek6cbc (the archaic bundle) and linearA.
#
#   - src/historicalScripts.ts: each package's commands, read from its .sty file, with the slot of its font each
#     gives, and its reading: the transliteration the package itself defines (linearb, cypriot), the Gardiner code
#     and description of the hieroglf documentation's tables, the letter's name (greek4cbc, greek6cbc), the sign's
#     number (linearA).
#   - media/fonts/NAME.woff2: each package's Type 1 font, its glyph at each slot moved to U+E000 + slot, so that the
#     view draws the glyph LaTeX prints. The fonts are those of TeX Live, under the LaTeX Project Public License.
#
# Run with FontForge, from the folder of the extension:
#
#   fontforge -lang=py -script scripts/historical_scripts.py ARCHAIC LINEARA HIEROGLF
#
# ARCHAIC and LINEARA are TeX Live's archaic and lineara packages unpacked (archaic.tar.xz and lineara.tar.xz of
# systems/texlive/tlnet/archive on CTAN); HIEROGLF is the text of the hieroglf documentation
# (doc/fonts/archaic/hieroglf.pdf of archaic.doc.tar.xz), as `pdftotext -layout` writes it.

import os
import re
import sys

import fontforge

ROMAN = {'i': 1, 'v': 5, 'x': 10, 'l': 50, 'c': 100, 'd': 500, 'm': 1000}


def roman(text):
	"""The value of a Roman numeral, in either case."""
	values = [ROMAN[c] for c in text.lower()]
	return sum(-v if i + 1 < len(values) and v < values[i + 1] else v for i, v in enumerate(values))


def slot_of(code):
	"""The slot a TeX character code gives: `a (the character a), `\\% (the character %), '073 (octal), "3B (hexadecimal) or 59."""
	if code.startswith('`'):
		return ord(code[2] if code[1] == '\\' else code[1])
	if code.startswith("'"):
		return int(code[1:], 8)
	if code.startswith('"'):
		return int(code[1:], 16)
	return int(code)


CODE = r"(`\\?.|'[0-7]+|\"[0-9A-Fa-f]+|[0-9]+)"


def chardefs(text):
	"""The \\chardef commands of a .sty file in their order: (name, slot, comment)."""
	result = []
	for line in text.splitlines():
		m = re.match(r'^\\chardef\\(?P<name>[A-Za-z]+)=' + CODE + r'\s*(%\s*(?P<comment>.*))?$', line.strip())
		if m:
			result.append((m.group('name'), slot_of(m.group(2)), (m.group('comment') or '').strip()))
	return result


def transliterations(text, prefix):
	"""The transliterations a package defines for its commands: \\def\\Bka{ka-} gives ka, \\def\\BPwheat{ /wheat/ } gives wheat."""
	result = {}
	for m in re.finditer(r'\\def\\(?P<name>' + prefix + r'[A-Za-z]*)\{(?P<value>[^{}]*)\}', text):
		value = m.group('value').strip().strip('/').strip()
		result[m.group('name')] = value[:-1] if value.endswith('-') else value
	return result


def hieroglf_table(text):
	"""The signs of the hieroglf documentation's tables 1 and 2: Gardiner code to (alias commands, description)."""
	rows = {}
	current = None
	start = re.compile(r'^\s*(?P<code>Aa\d+|PW\d+|[A-Z]\d+\*?v?)\s+(\S\s+)?\\H[A-Za-z]+\s+(?P<aliases>\\H[A-Za-z]+(,\s*\\H[A-Za-z]+)*)\s+(?P<description>.*)$')
	for line in text.splitlines():
		m = start.match(line)
		if m:
			current = m.group('code')
			rows[current] = [m.group('aliases').replace(' ', ''), m.group('description').strip()]
		elif current and re.match(r'^\s{30,}\S', line) and not re.match(r'^\s*\d+\s*$', line):
			continuation = line.strip()
			description = rows[current][1]
			rows[current][1] = (description[:-1] if description.endswith('-') else description + ' ') + continuation
		elif line.strip() == '' or 'Table' in line:
			current = None
	return rows


def gardiner(name):
	"""The Gardiner code a hieroglf command names: HAi is A1, HAaxii Aa12, HGxxvis G26*, HYiV Y1v; None for other commands."""
	m = re.match(r'^H(?P<letter>Aa|PW|[A-Z])(?P<number>[ivxlc]+)(?P<suffix>[sV]?)$', name)
	if not m:
		return None
	return m.group('letter') + str(roman(m.group('number'))) + {'s': '*', 'V': 'v', '': ''}[m.group('suffix')]


def convert(pfb, out):
	"""Writes the font `pfb` as `out`, the glyph at each slot of its own encoding at U+E000 + slot; gives the slots with a glyph."""
	font = fontforge.open(pfb)
	slots_of = {}
	for slot in range(256):
		if slot in font and font[slot].isWorthOutputting():
			slots_of.setdefault(font[slot].glyphname, []).append(slot)
	for glyph in font.glyphs():
		glyph.unicode = -1
		glyph.altuni = None
	for name, slots in slots_of.items():
		glyph = font[name]
		glyph.unicode = 0xE000 + slots[0]
		if len(slots) > 1:
			glyph.altuni = tuple((0xE000 + slot, -1, 0) for slot in slots[1:])
	font.encoding = 'UnicodeFull'
	font.generate(out)
	font.close()
	return {slot for slots in slots_of.values() for slot in slots}


def ts_string(text):
	return "'" + text.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main():
	archaic, lineara, hieroglf_text = sys.argv[1:4]
	here = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
	fonts_dir = os.path.join(here, 'media', 'fonts')
	os.makedirs(fonts_dir, exist_ok=True)

	def sty(folder, package, name):
		with open(os.path.join(folder, 'tex', 'latex', package, name + '.sty'), encoding='latin-1') as f:
			return f.read()

	def font(folder, package, name):
		pfb = os.path.join(folder, 'fonts', 'type1', 'public', package, name + '.pfb')
		return convert(pfb, os.path.join(fonts_dir, name + '.woff2'))

	sections = []

	def section(id_, font_name, glyphs, signs):
		kept = [s for s in signs if s[0] in glyphs]
		for slot, command, _ in signs:
			if slot not in glyphs:
				print(f'{command}: no glyph at slot {slot} of {font_name}', file=sys.stderr)
		sections.append((id_, font_name, kept))

	# Egyptian hieroglyphs: hieroglf
	text = sty(archaic, 'archaic', 'hieroglf')
	glyphs = font(archaic, 'archaic', 'pmhg')
	with open(hieroglf_text, encoding='utf-8') as f:
		table = hieroglf_table(f.read())
	defs = chardefs(text)
	coded = []
	for name, slot, _ in defs:
		code = gardiner(name)
		if code:
			aliases, description = table.get(code, ['', ''])
			reading = f'{code}: {description}' if description else code
			if aliases:
				reading += '. Also ' + aliases.replace(',', ', ') + '.'
			coded.append((slot, '\\' + name, reading))
	section('hieroglf.gardiner', 'pmhg', glyphs, coded)
	section('hieroglf.letters', 'pmhg', glyphs, [(slot, '\\' + name, name[1:]) for name, slot, _ in defs if re.match(r'^H[A-Za-z]$', name)])
	numbers = {'Hone': '1', 'Hten': '10', 'Hhundred': '100', 'Hthousand': '1,000', 'HXthousand': '10,000', 'HCthousand': '100,000', 'Hmillion': '1,000,000'}
	section('hieroglf.numbers', 'pmhg', glyphs, [(slot, '\\' + name, numbers[name]) for name, slot, _ in defs if name in numbers])

	# Linear A: linearA, whose commands select the font themselves
	text = sty(lineara, 'lineara', 'linearA')
	first = font(lineara, 'lineara', 'LinearA')
	second = font(lineara, 'lineara', 'LinearACmplxSigns')
	signs = {'LinearAI': [], 'LinearAII': []}
	for m in re.finditer(r'\\def\\(?P<name>LinearA[IVXLCDM]+)\{\{\\(?P<family>LinearAII?)family\\char' + CODE + r'\}\\xspace\}', text):
		number = roman(m.group('name')[len('LinearA'):])
		signs[m.group('family')].append((slot_of(m.group(3)), '\\' + m.group('name'), f'Sign {number}'))
	section('lineara.signs', 'LinearA', first, signs['LinearAI'])
	section('lineara.complex', 'LinearACmplxSigns', second, signs['LinearAII'])

	# Linear B: linearb
	text = sty(archaic, 'archaic', 'linearb')
	glyphs = font(archaic, 'archaic', 'linb10')
	readings = transliterations(text, 'B')
	defs = [(slot, '\\' + name, readings.get(name, '')) for name, slot, _ in chardefs(text)]
	section('linearb.syllables', 'linb10', glyphs, [d for d in defs if re.match(r'^\\B[a-z]', d[1])])
	section('linearb.numerals', 'linb10', glyphs, [d for d in defs if d[1].startswith('\\BN')])
	section('linearb.ideograms', 'linb10', glyphs, [d for d in defs if d[1].startswith('\\BP')])
	section('linearb.undeciphered', 'linb10', glyphs, [d for d in defs if d[1].startswith('\\BU')])

	# Cypriot: cypriot
	text = sty(archaic, 'archaic', 'cypriot')
	glyphs = font(archaic, 'archaic', 'cypr10')
	readings = transliterations(text, 'C')
	section('cypriot.syllables', 'cypr10', glyphs, [(slot, '\\' + name, readings.get(name, name[1:])) for name, slot, _ in chardefs(text)])

	# Archaic Greek: greek4cbc and greek6cbc, each letter in a smooth form (\Aalpha) and a rough one (\ARalpha)
	for package, font_name in (('greek4cbc', 'givbc10'), ('greek6cbc', 'gvibc10')):
		text = sty(archaic, 'archaic', package)
		glyphs = font(archaic, 'archaic', font_name)
		defs = chardefs(text)
		section(f'{package}.smooth', font_name, glyphs, [(slot, '\\' + name, name[1:]) for name, slot, _ in defs if re.match(r'^A[a-z]', name)])
		section(f'{package}.rough', font_name, glyphs, [(slot, '\\' + name, name[2:]) for name, slot, _ in defs if name.startswith('AR')])

	lines = [
		'/*---------------------------------------------------------------------------------------------',
		' *  Copyright (c) 2026 Antonio Saragga Seabra',
		' *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.',
		' *--------------------------------------------------------------------------------------------*/',
		'',
		'// Written by scripts/historical_scripts.py from the .sty files of hieroglf, linearA, linearb, cypriot, greek4cbc and',
		'// greek6cbc and the tables of the hieroglf documentation: write it again with the script, not by hand.',
		'',
		'/** A sign: the slot of its font (drawn at U+E000 + slot by media/fonts/FONT.woff2), its command and its reading. */',
		'export type HistoricalSign = readonly [number, string, string];',
		'',
		'/** The signs of each section of the Historical Scripts, by its id, with the font that draws them. */',
		'export const HISTORICAL_SIGNS: Readonly<Record<string, { readonly font: string; readonly signs: readonly HistoricalSign[] }>> = {',
	]
	for id_, font_name, signs in sections:
		lines.append(f'\t{ts_string(id_)}: {{')
		lines.append(f'\t\tfont: {ts_string(font_name)},')
		lines.append('\t\tsigns: [')
		for slot, command, reading in signs:
			lines.append(f'\t\t\t[{slot}, {ts_string(command)}, {ts_string(reading)}],')
		lines.append('\t\t],')
		lines.append('\t},')
	lines.append('};')
	with open(os.path.join(here, 'src', 'historicalScripts.ts'), 'w', encoding='utf-8') as f:
		f.write('\n'.join(lines) + '\n')
	for id_, font_name, signs in sections:
		print(f'{id_}: {len(signs)} signs ({font_name})')


main()
