# Beyond CATMuS Medieval

What the Transcribe a Document panel reads on a page beyond the text that the CATMuS Medieval model returns: measurements that Seshat.jl makes on the page image itself, kept beside the text read; and what it checks of a recognition model's file before reading.

## What CATMuS Medieval Leaves Out of a Transcription

A recognition model returns, for each line, the characters read, where each falls along the line and how confident it is; the ALTO and PAGE files of a transcription hold that text alone. The CATMuS Medieval model reads each line in grey, a single channel 120 pixels high, so the colour of the ink never reaches it ([Pinche et al. (2026)](#ref-PCVCC...2026a)). What the page shows besides its letters, such as the colour of the ink or a word struck through, is not in the text read. Seshat.jl reads the text, and then measures what the model leaves out on the line image in colour, which it cuts out to read the line.

## Rubrication: Words in Red Ink in the Text Read

Rubrication is the writing of words in red ink, by the scribe or a rubricator: a running title, the start of a chapter or section, the name of an authority cited and the place cited, a paragraph sign. In a diplomatic transcription the red is part of what the page shows. Rubrication (Step 4.9) gives each word read the colour of its ink, red or black, and Display and Save the Transcription (Step 4.10) writes it to the results file, `.transcription.json`, as runs of text of one colour. Display and Save the Transcription (Step 4.10) shows the words in red ink in red in the Text Read window, and pointing to one says so. Copying the text, or reading `prediction.text` in the Julia REPL, gives the plain text.

## How Seshat.jl Tells Red Ink from Black

The paper of a line is the median colour of its line image. A pixel is ink when it is darker than 0.8 of the paper's lightness, or when it is red. A pixel is red when its red is at least 0.55 of the paper's red, which black and brown inks never reach, and its green and blue are at most 0.65 and 0.75 of its own red, which paper and brown ink never fall to. A word is the run of characters between two spaces; its columns run from halfway after the character before it to halfway before the one after it. The word is red when at least half of its ink is red, and its colour is not told when it has fewer than 20 pixels of ink.

## Corrections: Words Struck Through with a Red Line

A scribe or a corrector cancels a word by striking it through, often with a red line across the black ink. The model reads the struck word as any other, so the text read keeps a word the manuscript cancels. Rubrication (Step 4.9) marks a word as struck when its ink is black and some of it is red, at least 3 percent of the ink but less than half, and that red lies in a thin band across the letters: it crosses at least half of the columns of the black ink, and most of it lies in a band at most 0.3 of the height of the black ink, its middle within that height. Display and Save the Transcription (Step 4.10) shows a struck word struck through with a red line in the Text Read window, and pointing to it says it is a correction. The word stays in the text read and in `prediction.text`, as a diplomatic transcription keeps it.

## Changing or Turning Off the Colour of the Ink

`recognise(model, page)` measures the colour of the ink by default, on a page image in colour. `recognise(model, page; red_share = 0.7)` asks for more of a word's ink to be red before the word is red, which keeps a black word touched by a red initial black; the Red Share field of Rubrication (Step 4.9) sets it in the panel. `recognise(model, page; colours = false)` reads the text alone, and `ink_colours(model, page, predictions)` then measures the colour of the ink of the words read, on the lines cut out again, without reading them again, as the panel does in Rubrication (Step 4.9). Each prediction holds the colour of each character in `prediction.colours`: `:red`, `:black`, `:struck` for black ink struck through in red, or `:none` for a space, a word with too little ink, or a page in grey. `word_colours` and `ink_colour` measure a line or a part of it by themselves.

## Red and Struck Words in the ALTO and PAGE Files

Display and Save the Transcription (Step 4.10) writes the text read, in the folder `transcription` of the pages, into an ALTO file and a PAGE XML file for each page (`.alto.xml`, `.page.xml`), word by word: each word and each run of spaces with its outline, cut out of the line's outline where its characters were read, and each character with its own outline and confidence. A transcription usually holds no colour, though ALTO and PAGE can say both: in ALTO, a word in red ink names a `TextStyle` of `FONTCOLOR="FF0000"` in its `STYLEREFS`, and a word struck through has `STYLE="strikethrough"`; in PAGE, the `Word` holds a `TextStyle` with `textColour="red"` or `strikethrough="true"`. The styles are those of the ALTO and PAGE schemas, so the files stay valid ALTO and PAGE. The hOCR file of the same folder (`.hocr.html`) colours a word in red ink red and strikes a word struck through in red. `write_transcription(folder, name, pages, predictions)` writes the files in the Julia REPL.

## Limits of Telling Red Ink by Its Colour

The colour is measured on the image, not read by the model, so it is as good as the image. Red ink faded to brown, a scan with a strong colour cast, or paper stained red can be taken for the wrong ink. A word that a red initial, a red paragraph sign or a red flourish touches shares their columns, and may be taken for red. A red underline or a red flourish running across a black word looks like a red line through it, and the word can be taken for struck; a word struck through in black ink is not told, nor one whose red line is too faint or too short. A page image in grey has no colour, and its words are left untold.

## Abbreviation Signs Outside Unicode: the Medieval Unicode Font Initiative (MUFI)

The transcriptions of CATMuS Medieval keep abbreviations as the scribe wrote them, so the characters a model reads include abbreviation signs that the Unicode Standard does not encode. The Medieval Unicode Font Initiative (MUFI) gives each such character a code point in the Private Use Area, the same in every font that follows its recommendation ([Haugen (2015)](#ref-Hau2015a)). The abbreviation sign U+F1AC, written like “;” or “3”, as in b3 for -bus, q3 for -que and s3 for sed, is one of them. A font that does not follow MUFI shows such a character as an empty box: the Transcribe a Document panel draws them in Junicode, which follows the recommendation, and in Pollis Medieval Supplement, and the Kind column of the Document Character Set step names them.

## Checking That a Recognition Model Has One Character for Each Output

The last layer of a recognition model has one output for each character the model can write, and output 0, the blank, which writes nothing. The model character set, stored in the model file, gives each character the number of its output. Kraken, the text recognition engine in whose file format the models are saved ([Kiessling (2019)](#ref-Kie2019a)), refuses a character set in which two characters share an output when it loads a model, and, when it trains a model, sizes the last layer to the highest output number of the character set. Seshat.jl refuses two characters sharing an output too, and Check the Weights (Step 4.6) also checks the model character set against the last layer: output 0 left to the blank, every other output given a character, and no character given an output beyond the last. A file that passes has exactly one character for each output and the blank, as a file written by Kraken's training has; a file edited by hand or written by another tool may not. A file that fails is damaged or badly made, and the outputs with no character, or the characters given no output of the last layer, are listed.

## Mirror Writing: Reading Leonardo da Vinci's Notebooks

Leonardo da Vinci wrote most of his notebooks in mirror writing: each line runs from right to left, and each letter is drawn backwards, so the page reads normally only in a mirror. Right to Left is not enough for such a page, because it changes only the order of the letters, not their shape, and a recognition model trained on ordinary hands does not know the reversed letters. Kraken's four directions of writing do not include mirror writing. The Mirror Writing option of Text Directionality (Step 1.1) turns each page over from left to right, as a mirror does, and saves the turned page under the same name in a folder called `mirrored`, next to the pages. The lines are then found and read on the turned page, from left to right, like any page in the Latin alphabet. The lines file is saved next to the original page, as usual, and names the turned page, so the lines and the text read are drawn on the page as it reads in a mirror. A page is turned again only when the original has changed since.

## Limits of Reading Mirror Writing

Turning the page makes the letters face the right way, but the hand is still the writer's own. A model trained on other manuscripts, such as CATMuS Medieval, may read a personal hand poorly; training it further on a few transcribed pages of the same notebooks usually helps. Drawings and notes in the margins, frequent in notebooks, can be taken for lines of text, and their order may not follow the writer's. A lines file of your own (Step 4.7) is read on the page it names, so its lines must have been drawn on the turned page.

## References

<a id="ref-Hau2015a"></a>Haugen, O. E. (2015). MUFI character recommendation v. 4.0. Bergen: Medieval Unicode Font Initiative. [hdl:1956/10699](https://hdl.handle.net/1956/10699)

<a id="ref-Kie2019a"></a>Kiessling, B. (2019). Kraken - a Universal Text Recognizer for the Humanities. In *Digital Humanities 2019 (DH2019)*, Utrecht. DataverseNL. [doi:10.34894/z9g2ex](https://doi.org/10.34894/z9g2ex)

<a id="ref-PCVCC...2026a"></a>Pinche, A., Clérice, T., Vlachou-Efstathiou, M., Chagué, A., Camps, J.-B., Gille Levenson, M., Brisville-Fertin, O., Boschetti, F., Fischer, F., Gervers, M., Boutreux, A., Manton, A., Gabay, S. and Ferrante, G. (2026). CATMuS Medieval 1.6.2. Recognition model trained with Kraken, CC BY 4.0. Zenodo. [doi:10.5281/zenodo.21488839](https://doi.org/10.5281/zenodo.21488839)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
- [Training Corpora](training-corpora.md)
