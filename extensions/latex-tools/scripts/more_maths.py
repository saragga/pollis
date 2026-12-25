# Copyright (c) 2026 Antonio Saragga Seabra
# Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
#
# Writes media/more-maths.json, the last category of the Math Symbols of LaTeX Tools' Symbols view: the constructs, signs
# and letter styles that LaTeX Workshop's Math Symbols lack. The file has the format of LaTeX Workshop's own,
# media/latex-workshop/snippetpanel.json, and its drawings the size of those: each is typeset by Tectonic, in Computer
# Modern, and turned into SVG by Poppler.
#
# Run from the folder of the extension:
#
#   python3 scripts/more_maths.py TECTONIC PDFTOCAIRO
#
# TECTONIC is the program of Tectonic that Pollis typesets with (PollisTeX.tectonic() gives its path), and PDFTOCAIRO
# that of Poppler.

import json
import os
import re
import string
import subprocess
import sys
import tempfile

# An em in ex, as LaTeX Workshop's drawings, made by MathJax, have it
EX_PER_EM = 1000 / 430.554
# The size of the font and the margin round each drawing, for the ink that leaves its box, in pt
FONT_SIZE = 10
MARGIN = 0.6

SELECTED = '${1:${TM_SELECTED_TEXT}}'


def matrix(name):
	"""A two by two matrix of amsmath: what goes in the document, and its drawing."""
	return ('\\begin{%s} %s & $2 \\\\\\\\ $3 & $4 \\end{%s}' % (name, SELECTED, name), '\\begin{%s} a & b \\\\ c & d \\end{%s}' % (name, name))


# The name of each, its keywords, what goes in the document (as a snippet, a backslash before a backslash) and what is drawn
CONSTRUCTS = [
	('superscript', 'exponent power', '^{%s}' % SELECTED, 'x^{n}'),
	('subscript', 'index', '_{%s}' % SELECTED, 'x_{n}'),
	('fraction, in display size', 'divide', '\\dfrac{%s}{$2}' % SELECTED, '\\dfrac{abc}{xyz}'),
	('fraction, in text size', 'divide', '\\tfrac{%s}{$2}' % SELECTED, '\\tfrac{abc}{xyz}'),
	('matrix in parentheses', '', *matrix('pmatrix')),
	('matrix in brackets', '', *matrix('bmatrix')),
	('determinant', 'matrix', *matrix('vmatrix')),
	('cases', 'piecewise brace', '\\begin{cases} %s & \\text{if } $2 \\\\\\\\ $3 & \\text{otherwise} \\end{cases}' % SELECTED,
		'\\begin{cases} a & \\text{if } b \\\\ c & \\text{otherwise} \\end{cases}'),
	('product with limits', '', '\\prod_{${2:n = 1}}^{${3:\\infty}} %s' % SELECTED, '\\prod_{n=1}^{\\infty}'),
	('parentheses, big', 'delimiters', '\\bigl( %s \\bigr)' % SELECTED, '\\bigl(abc\\bigr)'),
	('parentheses, bigger', 'delimiters', '\\Bigl( %s \\Bigr)' % SELECTED, '\\Bigl(abc\\Bigr)'),
	('parentheses, biggest', 'delimiters', '\\biggl( %s \\biggr)' % SELECTED, '\\biggl(abc\\biggr)'),
	('brace over, with a label', '', '\\overbrace{%s}^{$2}' % SELECTED, '\\overbrace{abc}^{n}'),
	('brace under, with a label', '', '\\underbrace{%s}_{$2}' % SELECTED, '\\underbrace{abc}_{n}'),
	('a symbol set over another', 'above', '\\overset{%s}{$2}' % SELECTED, '\\overset{abc}{=}'),
	('a symbol set under another', 'below', '\\underset{%s}{$2}' % SELECTED, '\\underset{abc}{=}'),
	('arrow with a label, as long as the label', 'right', '\\xrightarrow{%s}' % SELECTED, '\\xrightarrow{abc}'),
	('text in mathematics', 'words roman', '\\text{%s}' % SELECTED, '\\text{text}'),
	('an operator name, as log or sin are set', 'function', '\\operatorname{%s}' % SELECTED, '\\operatorname{name}'),
]
SIGNS = [
	('triple integral', '', '\\iiint', '\\iiint'),
	('kappa, variant', 'greek', '\\varkappa', '\\varkappa'),
	('digamma', 'greek', '\\digamma', '\\digamma'),
	('not', 'negation logic', '\\neg', '\\neg'),
	('gets', 'arrow left', '\\gets', '\\gets'),
	('is implied by, with space around it', 'arrow left', '\\impliedby', '\\impliedby'),
	('if and only if, with space around it', 'arrow equivalent', '\\iff', '\\iff'),
]
# The command, the name and the letters of each style
LETTERS = string.ascii_uppercase + string.ascii_lowercase
STYLES = [
	('mathscr', 'script', string.ascii_uppercase),
	('EuScript', 'Euler script', string.ascii_uppercase),
	('boldsymbol', 'bold italic', LETTERS),
	('mathtt', 'typewriter', LETTERS),
	('mathfrak', 'Fraktur', string.ascii_lowercase),
	('mathsf', 'sans serif', string.ascii_lowercase),
	('mathbf', 'bold', string.ascii_lowercase),
]

PREAMBLE = r"""\documentclass[10pt]{article}
\usepackage{amsmath, amssymb, mathrsfs, euscript}
\usepackage[active, tightpage]{preview}
\setlength\PreviewBorder{%spt}
\newsavebox\drawing
\begin{document}
""" % MARGIN


def number(value):
	"""A number in as few characters as its place in a drawing needs."""
	return ('%.3f' % float(value)).rstrip('0').rstrip('.')


def to_svg(text, height, depth, width, shrink):
	"""A page that Poppler wrote, as LaTeX Workshop has its drawings: sized in ex, on the baseline, in the text's colour."""
	glyphs = dict(re.findall(r'<g id="([^"]+)">\s*<path d="([^"]*)"\s*/>\s*</g>', text))
	parts = []
	for use in re.finditer(r'<use xlink:href="#([^"]+)" x="([^"]+)" y="([^"]+)"\s*/>', text):
		if glyphs.get(use[1]):
			path = re.sub(r'-?\d+(?:\.\d+)?', lambda m: number(m[0]), glyphs[use[1]]).strip()
			parts.append('<path transform="translate(%s %s)" d="%s"/>' % (number(use[2]), number(use[3]), path))
	# The rules of fractions, filled or stroked, are paths of their own
	body = re.sub(r'<defs>.*?</defs>', '', text, flags=re.S)
	for rule in re.finditer(r'<path[^>]*/>', body):
		attributes = dict(re.findall(r'([\w-]+)="([^"]*)"', rule[0]))
		kept = ['%s="%s"' % (key, attributes[key]) for key in ('d', 'transform', 'stroke-width', 'fill-rule') if key in attributes]
		if attributes.get('stroke', 'none') != 'none':
			kept += ['stroke="currentColor"', 'fill="none"']
		parts.append('<path %s/>' % ' '.join(kept))
	view = re.search(r'viewBox="([^"]+)"', text)[1]
	ex = lambda points: '%.3fex' % (points / FONT_SIZE * EX_PER_EM)
	return '<svg%s xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" style="vertical-align: %s;" viewBox="%s" fill="currentColor">%s</svg>' % (
		' class="shrink"' if shrink else '', ex(width + 2 * MARGIN), ex(height + depth + 2 * MARGIN), ex(-depth - MARGIN),
		' '.join(number(v) for v in view.split()), ''.join(parts))


def main():
	tectonic, pdftocairo = sys.argv[1:3]
	symbols = [(name, keywords, snippet, drawing, True) for name, keywords, snippet, drawing in CONSTRUCTS]
	symbols += [(name, keywords, snippet, drawing, False) for name, keywords, snippet, drawing in SIGNS]
	for command, name, letters in STYLES:
		symbols += [('%s %s' % (name, letter), '', '\\%s{%s}' % (command, letter), '\\%s{%s}' % (command, letter), False) for letter in letters]

	entries = []
	with tempfile.TemporaryDirectory() as folder:
		tex = os.path.join(folder, 'maths.tex')
		with open(tex, 'w', encoding='utf-8') as f:
			f.write(PREAMBLE)
			for _, _, _, drawing, _ in symbols:
				f.write('\\sbox\\drawing{$\\displaystyle %s$}\\typeout{DRAWING \\the\\ht\\drawing\\space\\the\\dp\\drawing\\space\\the\\wd\\drawing}\n' % drawing)
				f.write('\\begin{preview}\\usebox\\drawing\\end{preview}\n')
			f.write('\\end{document}\n')
		subprocess.run([tectonic, '--keep-logs', '-o', folder, tex], check=True)
		with open(os.path.join(folder, 'maths.log'), encoding='utf-8', errors='replace') as f:
			sizes = [tuple(map(float, m)) for m in re.findall(r'DRAWING (-?[\d.]+)pt (-?[\d.]+)pt (-?[\d.]+)pt', f.read())]
		if len(sizes) != len(symbols):
			sys.exit('%d sizes for %d symbols' % (len(sizes), len(symbols)))
		for page, ((name, keywords, snippet, _, shrink), size) in enumerate(zip(symbols, sizes), 1):
			out = os.path.join(folder, 'page.svg')
			subprocess.run([pdftocairo, '-svg', '-noshrink', '-nocenter', '-f', str(page), '-l', str(page), os.path.join(folder, 'maths.pdf'), out], check=True)
			with open(out, encoding='utf-8') as f:
				entry = {'name': name, 'snippet': snippet, 'svg': to_svg(f.read(), *size, shrink)}
			if keywords:
				entry['keywords'] = keywords
			if shrink:
				entry['shrink'] = True
			entries.append(entry)

	# The dash is LaTeX Workshop's mark of a category whose name its search leaves out
	with open('media/more-maths.json', 'w', encoding='utf-8') as f:
		json.dump({'mathSymbols': {'-More Maths': entries}}, f, ensure_ascii=False, indent='\t')
		f.write('\n')
	print('%d symbols' % len(entries))


main()
