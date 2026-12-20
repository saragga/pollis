# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes src/modernScripts.ts, the letters of the Modern Scripts of LaTeX Tools' Symbols view (Greek, Cyrillic,
# Arabic, Hebrew and Hangul), each with its name in the Unicode Character Database, as Python's unicodedata has it.
# Run from the folder of the extension:
#
#   python3 -I scripts/modern_scripts.py

import os
import sys
import unicodedata


def letters(text):
	return [c for c in text if not c.isspace()]


SECTIONS = [
	('greek.lower', letters('α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ ς τ υ φ χ ψ ω ά έ ή ί ό ύ ώ ϊ ϋ ΐ ΰ')),
	('greek.upper', letters('Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω Ά Έ Ή Ί Ό Ύ Ώ Ϊ Ϋ') + ['\u0387', '\u037e']),
	('cyrillic.lower', letters('а б в г д е ё ж з и й к л м н о п р с т у ф х ц ч ш щ ъ ы ь э ю я і ї є ґ ў ђ ј љ њ ћ џ ѓ ќ ѕ')),
	('cyrillic.upper', letters('А Б В Г Д Е Ё Ж З И Й К Л М Н О П Р С Т У Ф Х Ц Ч Ш Щ Ъ Ы Ь Э Ю Я І Ї Є Ґ Ў Ђ Ј Љ Њ Ћ Џ Ѓ Ќ Ѕ')),
	('arabic.letters', letters('ء آ أ ؤ إ ئ ا ب ة ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ى ي')),
	('arabic.marks', ['\u064e', '\u064f', '\u0650', '\u0652', '\u0651', '\u064b', '\u064c', '\u064d', '\u0670']),
	('arabic.digits', letters('٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ، ؛ ؟')),
	('hebrew.letters', letters('א ב ג ד ה ו ז ח ט י כ ך ל מ ם נ ן ס ע פ ף צ ץ ק ר ש ת ־ ׳ ״')),
	('hebrew.marks', ['\u05b0', '\u05b4', '\u05b5', '\u05b6', '\u05b7', '\u05b8', '\u05b9', '\u05bb', '\u05bc', '\u05c1', '\u05c2']),
	('hangul.consonants', letters('ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ')),
	('hangul.vowels', letters('ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ')),
	('hangul.syllables', letters('가 까 나 다 따 라 마 바 빠 사 싸 아 자 짜 차 카 타 파 하')),
]


def ts_string(text):
	return "'" + text.replace('\\', '\\\\').replace("'", "\\'") + "'"


def ts_char(c):
	# Combining marks and right-to-left letters as escapes, so that the file reads the same in any editor
	return "'" + ''.join(f'\\u{ord(ch):04x}' if unicodedata.combining(ch) or unicodedata.bidirectional(ch) in ('R', 'AL', 'NSM') else ch for ch in c) + "'"


def main():
	here = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
	lines = [
		'/*---------------------------------------------------------------------------------------------',
		' *  Copyright (c) 2026 Antonio Saragga Seabra',
		' *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.',
		' *--------------------------------------------------------------------------------------------*/',
		'',
		'// Written by scripts/modern_scripts.py, with the names of the Unicode Character Database: write it again with the',
		'// script, not by hand.',
		'',
		'/** A letter of a modern script and its Unicode name; a combining mark is put on the letter before it. */',
		'export type ModernLetter = readonly [string, string, boolean];',
		'',
		'/** The letters of each section of the Modern Scripts, by its id. */',
		'export const MODERN_LETTERS: Readonly<Record<string, readonly ModernLetter[]>> = {',
	]
	for id_, chars in SECTIONS:
		lines.append(f'\t{ts_string(id_)}: [')
		for c in chars:
			name = unicodedata.name(c).title()
			combining = 'true' if unicodedata.combining(c) else 'false'
			lines.append(f'\t\t[{ts_char(c)}, {ts_string(name)}, {combining}],')
		lines.append('\t],')
	lines.append('};')
	with open(os.path.join(here, 'src', 'modernScripts.ts'), 'w', encoding='utf-8') as f:
		f.write('\n'.join(lines) + '\n')
	for id_, chars in SECTIONS:
		print(f'{id_}: {len(chars)}')


main()
