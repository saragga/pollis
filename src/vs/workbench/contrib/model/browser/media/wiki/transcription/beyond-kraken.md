# Beyond Kraken and CATMuS Medieval

What the Transcription panel reads on a page beyond the text that Kraken and the CATMuS Medieval model return: measurements that HistoricalATR.jl makes on the page image itself, kept beside the text read.

## What Kraken and CATMuS Medieval Leave Out of a Transcription

Kraken returns, for each line, the characters read, where each falls along the line and how confident the model is ([Kiessling (2019)](#ref-Kie2019a)); its ALTO and PAGE files hold that text alone. The CATMuS Medieval model reads each line in grey, a single channel 120 pixels high, so the colour of the ink never reaches it ([Pinche, Clérice and 12 coauthors (2026)](#ref-PCVCC...2026a)). What the page shows besides its letters, such as the colour of the ink or a word struck through, is not in the text read. HistoricalATR.jl reads the text as Kraken reads it, and then measures what Kraken leaves out on the line image in colour, which it cuts out to read the line.

## Rubrication: Words in Red Ink in the Text Read

Rubrication is the writing of words in red ink, by the scribe or a rubricator: a running title, the start of a chapter or section, the name of an authority cited and the place cited, a paragraph sign. In a diplomatic transcription the red is part of what the page shows. Rubrication Analysis (Step 6.3) gives each word read the colour of its ink, red or black, and Save the Transcription (Step 6.4) writes it to the results file, `.transcription.json`, as runs of text of one colour. Display the Text (Step 6.5) shows the words in red ink in red in the Text Read window, and pointing to one says so. Copying the text, or reading `prediction.text` in the Julia REPL, gives the plain text.

## How HistoricalATR.jl Tells Red Ink from Black

The paper of a line is the median colour of its line image. A pixel is ink when it is darker than 0.8 of the paper's lightness, or when it is red. A pixel is red when its red is at least 0.55 of the paper's red, which black and brown inks never reach, and its green and blue are at most 0.65 and 0.75 of its own red, which paper and brown ink never fall to. A word is the run of characters between two spaces; its columns run from halfway after the character before it to halfway before the one after it. The word is red when at least half of its ink is red, and its colour is not told when it has fewer than 20 pixels of ink.

## Corrections: Words Struck Through with a Red Line

A scribe or a corrector cancels a word by striking it through, often with a red line across the black ink. The model reads the struck word as any other, so the text read keeps a word the manuscript cancels. Rubrication Analysis (Step 6.3) marks a word as struck when its ink is black and some of it is red, at least 3 percent of the ink but less than half, and that red lies in a thin band across the letters: it crosses at least half of the columns of the black ink, and most of it lies in a band at most 0.3 of the height of the black ink, its middle within that height. Display the Text (Step 6.5) shows a struck word struck through with a red line in the Text Read window, and pointing to it says it is a correction. The word stays in the text read and in `prediction.text`, as a diplomatic transcription keeps it.

## Changing or Turning Off the Colour of the Ink

`recognize(model, page)` measures the colour of the ink by default, on a page image in colour. `recognize(model, page; red_share = 0.7)` asks for more of a word's ink to be red before the word is red, which keeps a black word touched by a red initial black; the Red Share field of Step 6.3 sets it in the panel. `recognize(model, page; colours = false)` reads the text alone, as Kraken does, and `ink_colours(model, page, predictions)` then measures the colour of the ink of the words read, on the lines cut out again, without reading them again, as the panel does in Steps 6.2 and 6.3. Each prediction holds the colour of each character in `prediction.colours`: `:red`, `:black`, `:struck` for black ink struck through in red, or `:none` for a space, a word with too little ink, or a page in grey. `word_colours` and `ink_colour` measure a line or a part of it by themselves.

## Red and Struck Words in the ALTO and PAGE Files

Save the Transcription (Step 6.4) writes the text read, beside the results file, into a copy of the lines file ending `.transcription.xml`, word by word, as Kraken writes a page it has read: each word and each run of spaces with its outline, cut out of the line's outline where its characters were read, and each character with its own outline and confidence. Kraken writes no colour. ALTO and PAGE can say both: in ALTO, a word in red ink names a `TextStyle` of `FONTCOLOR="FF0000"` in its `STYLEREFS`, and a word struck through has `STYLE="strikethrough"`; in PAGE, the `Word` holds a `TextStyle` with `textColour="red"` or `strikethrough="true"`. The styles are those of the ALTO and PAGE schemas, so the file stays valid ALTO or PAGE. `write_texts(lines_file, text_file, predictions)` writes the file in the Julia REPL.

## Limits of Telling Red Ink by Its Colour

The colour is measured on the image, not read by the model, so it is as good as the image. Red ink faded to brown, a scan with a strong colour cast, or paper stained red can be taken for the wrong ink. A word that a red initial, a red paragraph sign or a red flourish touches shares their columns, and may be taken for red. A red underline or a red flourish running across a black word looks like a red line through it, and the word can be taken for struck; a word struck through in black ink is not told, nor one whose red line is too faint or too short. A page image in grey has no colour, and its words are left untold.

## References

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Kraken recognition model, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Training Corpora](training-corpora.md)
