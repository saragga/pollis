# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# The pictures of the cards of Style and Citation Style on the pages Export Notebook as LaTeX and Make Slides from a
# Notebook (notebookReportsPage.ts), written to this folder:
# - report-NAME.png, the top of the first page of the example document of PollisTeX's gallery in the style NAME, down
#   to the end of its contents, so that no style shows more of the text than another;
# - slides-NAME.png, the second frame of the example slides of the gallery in that style;
# - citations-NAME.png, a citation in the text and two references, an article and a book, in the citation style NAME,
#   typeset here in the Pollis style;
# - and of each, NAME-large.png, ZOOM times as wide, which the card's magnifying glass shows.
# The gallery is vignette/resources/gallery of PollisTeX.jl, typeset by gallery.jl there: run it first when a style has
# changed. Needs pdftoppm and pdftotext (Poppler) and magick (ImageMagick).
# Run from this folder: julia --project=PATH/TO/PollisTeX.jl thumbnails.jl
using PollisTeX

const WIDTH = 420  # pixels, twice the width of a card's picture, for screens of double density
const ZOOM = 3     # the large pictures, ZOOM * WIDTH pixels wide
const gallery = joinpath(pkgdir(PollisTeX), "vignette", "resources", "gallery")

# Page `page` of `pdf` as a PNG `width` pixels wide, written to `png`; with `height`, a fraction of the page's height,
# only the top of the page down to `height`, on white down to `frame`, the same fraction for all the styles
function picture(pdf, page, png; width = WIDTH, height = nothing, frame = height)
	base = splitext(png)[1]
	run(`pdftoppm -png -singlefile -f $page -l $page -scale-to-x $width -scale-to-y -1 $pdf $base`)
	if height !== nothing
		pixels = round(Int, width * sqrt(2))  # A4
		run(`magick $png -crop $(width)x$(round(Int, height * pixels))+0+0 +repage -background white -gravity north -extent $(width)x$(round(Int, frame * pixels)) $png`)
	end
	println(png)
end

# Where the contents end on the first page of `pdf`, as a fraction of the page's height: below the line of the
# References, the last of the contents in every style, with a margin of 24 points
function contentsEnd(pdf)
	words = read(`pdftotext -f 1 -l 1 -bbox $pdf -`, String)
	page = match(r"<page width=\"[0-9.]+\" height=\"(?<height>[0-9.]+)\"", words)
	references = match(r"yMax=\"(?<bottom>[0-9.]+)\">References</word>", words)
	(page === nothing || references === nothing) && error("$pdf: no References on its first page")
	(parse(Float64, references[:bottom]) + 24) / parse(Float64, page[:height])
end

const ends = Dict(style.name => contentsEnd(joinpath(gallery, "example-$(style.name).pdf")) for style in styles())
const frame = maximum(values(ends))
for style in styles(), (suffix, width) in (("", WIDTH), ("-large", ZOOM * WIDTH))
	picture(joinpath(gallery, "example-$(style.name).pdf"), 1, "report-$(style.name)$suffix.png"; width, height = ends[style.name], frame)
	picture(joinpath(gallery, "slides-$(style.name).pdf"), 2, "slides-$(style.name)$suffix.png"; width)
end

# The citation styles: each typeset in a column of 7 cm, then cut to the text
const BIB = raw"""
@article{FF1993, author = {Fama, Eugene F. and French, Kenneth R.}, title = {Common Risk Factors in the Returns on Stocks and Bonds},
  journal = {Journal of Financial Economics}, volume = {33}, number = {1}, pages = {3-56}, year = {1993}, doi = {10.1016/0304-405X(93)90023-5}}
@book{DH1997, author = {Davison, Anthony C. and Hinkley, David V.}, title = {Bootstrap Methods and their Application},
  publisher = {Cambridge University Press}, year = {1997}}
"""
const DOCUMENT = raw"""
\documentclass[style=pollis, citations=CITATIONS]{pollis}
\pagestyle{empty}
\begin{document}
\noindent\begin{minipage}{7cm}
\citet{FF1993} find three factors in the returns on stocks \citep{DH1997}.
\bibliography{cited}
\end{minipage}
\end{document}
"""
mktempdir() do dir
	write(joinpath(dir, "cited.bib"), BIB)
	for citation in citations()
		file = joinpath(dir, "citations-$(citation.name).tex")
		write(file, replace(DOCUMENT, "CITATIONS" => citation.name))
		result = compile(file)
		result.pdf === nothing && error("$file did not compile:\n$(join(result.problems, '\n'))")
		# The page at the resolution that gives the 7 cm column WIDTH pixels, cut to the text with a margin of 8 pixels;
		# and ZOOM times as large
		for (suffix, zoom) in (("", 1), ("-large", ZOOM))
			page = joinpath(dir, "page-$(citation.name)$suffix")
			run(`pdftoppm -png -singlefile -f 1 -l 1 -r $(round(Int, zoom * WIDTH / (7 / 2.54))) $(result.pdf) $page`)
			png = "citations-$(citation.name)$suffix.png"
			run(`magick $page.png -trim -bordercolor white -border $(8 * zoom) $png`)
			println(png)
		end
	end
end
