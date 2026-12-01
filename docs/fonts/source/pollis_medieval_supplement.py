# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: OFL-1.1

# Pollis Medieval Supplement: the characters of the alphabet of CATMuS Medieval (the recognition model of Explore >
# Transcription) that Junicode 2 lacks, drawn in its style, so that a page or a document sets the whole alphabet in
# Junicode with this font after it. Built from Junicode's own outlines, and so under the SIL Open Font License as
# Junicode is:
#   U+107A5  modifier letter small q   Junicode's q, scaled and placed as Junicode makes p into its modifier letter
#   U+1D9E   modifier letter small eth Junicode's eth, scaled and placed as Junicode makes d into its modifier letter
#   U+A7A6   capital R with oblique stroke  Junicode's R with a bar across it, rising from left to right
#   U+2661   white heart suit          drawn here, an outline of the weight of Junicode's thin strokes
#   U+2423   open box                  drawn here, to show the space of the alphabet where it is listed
#   U+F1AC   abbreviation sign of -bus, -que and sed (MUFI)  Junicode's et sign (U+A76B), the 3 of Gothic hands; Junicode
#            has U+F1AC, but as a semicolon, its earlier shape, so this one is set before Junicode for it alone
# U+F2DA, of the Private Use Area, is not drawn: what it stands for is not known.
# Run with FontForge's Python, from anywhere:
#   fontforge -lang=py -script docs/fonts/source/pollis_medieval_supplement.py
# It writes PollisMedievalSupplement-Regular.otf to docs/fonts, for the LaTeX documents, and
# PollisMedievalSupplement-Regular.woff2 to the fonts of the Transcription page.
import os
import fontforge
import psMat

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.dirname(HERE)
REPOSITORY = os.path.dirname(os.path.dirname(FONTS))
WEB_FONTS = os.path.join(REPOSITORY, 'src', 'vs', 'workbench', 'contrib', 'model', 'browser', 'media', 'fonts')
NAME = 'PollisMedievalSupplement-Regular'

junicode = fontforge.open(os.path.join(FONTS, 'Junicode-Regular.otf'))

font = fontforge.font()
font.encoding = 'UnicodeFull'
font.em = junicode.em
font.ascent = junicode.ascent
font.descent = junicode.descent
font.fontname = NAME
font.familyname = 'Pollis Medieval Supplement'
font.fullname = 'Pollis Medieval Supplement Regular'
font.weight = 'Regular'
font.version = '1.000'
font.copyright = ('Copyright 2025 by Peter S. Baker (Junicode, on whose outlines this font is built). '
	'Copyright 2026 Antonio Saragga Seabra (Pollis Medieval Supplement).')
font.appendSFNTName('English (US)', 'Descriptor', 'The characters of the alphabet of CATMuS Medieval that Junicode 2 '
	'lacks, drawn in its style, to be used after Junicode 2.')
font.appendSFNTName('English (US)', 'License', 'This Font Software is licensed under the SIL Open Font License, '
	'Version 1.1. This license is available with a FAQ at: https://openfontlicense.org')
font.appendSFNTName('English (US)', 'License URL', 'https://openfontlicense.org')
# The vertical metrics of Junicode, so that a line set in both fonts keeps Junicode's height
for attribute in ('os2_typoascent', 'os2_typodescent', 'os2_typolinegap', 'os2_winascent', 'os2_windescent',
		'hhea_ascent', 'hhea_descent', 'hhea_linegap', 'os2_typoascent_add', 'os2_typodescent_add',
		'os2_winascent_add', 'os2_windescent_add', 'hhea_ascent_add', 'hhea_descent_add', 'os2_use_typo_metrics'):
	setattr(font, attribute, getattr(junicode, attribute))


def new_glyph(codepoint, name, source=None):
	"""A glyph of the supplement, with the outline of Junicode's glyph `source` when one is given."""
	glyph = font.createChar(codepoint, name)
	if source is not None:
		pen = glyph.glyphPen()
		junicode[source].draw(pen)
		pen = None
		glyph.width = junicode[source].width
	return glyph


def stem(name):
	"""The width of the first vertical stem of one of Junicode's glyphs, from its hints."""
	return junicode[name].vhints[0][1]


def modifier(codepoint, name, source, base, base_modifier):
	"""
	A modifier letter made from Junicode's `source` as Junicode makes `base` into `base_modifier`: scaled by the same
	factors, its stems made as much heavier as Junicode's are, and placed at the same height and side bearing.
	"""
	glyph = new_glyph(codepoint, name, source)
	base_box = junicode[base].boundingBox()
	modifier_box = junicode[base_modifier].boundingBox()
	scale_x = (modifier_box[2] - modifier_box[0]) / (base_box[2] - base_box[0])
	scale_y = (modifier_box[3] - modifier_box[1]) / (base_box[3] - base_box[1])
	source_box = junicode[source].boundingBox()
	glyph.transform(psMat.scale(scale_x, scale_y))
	glyph.changeWeight(stem(base_modifier) - stem(base) * scale_x, 'LCG', 0, 0, 'retain')
	# Making the stems heavier can leave the outline crossing itself and specks of a unit or two: they go
	glyph.removeOverlap()
	layer = glyph.foreground
	for index in reversed(range(len(layer))):
		box = layer[index].boundingBox()
		if box[2] - box[0] < 10 and box[3] - box[1] < 10:
			del layer[index]
	glyph.foreground = layer
	# Placed as the modifier letter places the base: its bottom where the base's would go, its side bearing Junicode's
	box = glyph.boundingBox()
	bottom = modifier_box[1] + (source_box[1] - base_box[1]) * scale_y
	glyph.transform(psMat.translate(modifier_box[0] - box[0], bottom - box[1]))
	glyph.width = round(junicode[base_modifier].width + (junicode[source].width - junicode[base].width) * scale_x)
	return glyph


# The space, Junicode's, so that a text set in this font has one
new_glyph(0x20, 'space', 'space')

# The abbreviation sign of -bus, -que and sed, in the shape of a 3 that Gothic hands give it: Junicode's et sign
new_glyph(0xF1AC, 'uniF1AC', 0xA76B)

modifier(0x107A5, 'uni107A5', 'q', 'p', 'uni1D56')
modifier(0x1D9E, 'uni1D9E', 'eth', 'd', 'uni1D48')

# R with a bar across it, rising from left to right as the bar of Junicode's s with oblique stroke (U+A7A9) does,
# under the bowl and through the leg, of the weight of Junicode's thin strokes, past the letter on both sides
r = new_glyph(0xA7A6, 'uniA7A6', 'R')
thickness = 40
left, right = 0, junicode['R'].width - 10
rise = 0.36
middle_x, middle_y = junicode['R'].width / 2, 290
pen = r.glyphPen(replace=False)
y_left = middle_y + (left - middle_x) * rise
y_right = middle_y + (right - middle_x) * rise
pen.moveTo((left, y_left - thickness / 2))
pen.lineTo((right, y_right - thickness / 2))
pen.lineTo((right, y_right + thickness / 2))
pen.lineTo((left, y_left + thickness / 2))
pen.closePath()
pen = None
# The bar and the letter turned the same way first, so that joining them fills where they cross
r.round()
r.correctDirection()
r.removeOverlap()
r.width = junicode['R'].width

# The white heart: a heart outline, as tall as a capital, drawn along its middle line and stroked
heart = font.createChar(0x2661, 'uni2661')
pen = heart.glyphPen()
pen.moveTo((350, 20))
pen.curveTo((420, 130), (640, 300), (640, 470))
pen.curveTo((640, 590), (575, 660), (500, 660))
pen.curveTo((420, 660), (365, 600), (350, 545))
pen.curveTo((335, 600), (280, 660), (200, 660))
pen.curveTo((125, 660), (60, 590), (60, 470))
pen.curveTo((60, 300), (280, 130), (350, 20))
pen.closePath()
pen = None
heart.stroke('circular', 44, 'round', 'round')
heart.removeOverlap()
heart.width = 700

# The open box, the sign of a space: a bar under the line with a short upright at each end, of Junicode's thin strokes
box = font.createChar(0x2423, 'uni2423')
pen = box.glyphPen()
for (x0, y0, x1, y1) in ((60, -110, 440, -75), (60, -110, 95, 130), (405, -110, 440, 130)):
	pen.moveTo((x0, y0))
	pen.lineTo((x0, y1))
	pen.lineTo((x1, y1))
	pen.lineTo((x1, y0))
	pen.closePath()
pen = None
box.removeOverlap()
box.width = 500

for glyph in font.glyphs():
	# Points at every extremum, on whole units; rounding can make the outline cross itself, which joining undoes
	glyph.correctDirection()
	glyph.addExtrema('all')
	glyph.round()
	glyph.removeOverlap()
	glyph.addExtrema('all')
	glyph.round()
	glyph.autoHint()

font.generate(os.path.join(FONTS, NAME + '.otf'))
font.generate(os.path.join(WEB_FONTS, NAME + '.woff2'))
print('Wrote', NAME, 'with', ', '.join('U+%04X' % glyph.unicode for glyph in font.glyphs() if glyph.unicode > 0))
