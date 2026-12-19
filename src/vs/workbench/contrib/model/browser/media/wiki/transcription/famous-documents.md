# Famous Documents

The Famous Documents page, in Explore > Automatic Text Transcription > Browse Famous Documents..., lists famous documents to transcribe, carved, handwritten or printed, from the Guodian Laozi of about 300 BCE to Newton's own copy of the Principia of 1687. For each it gives its date, holder, material, scripts and languages, where its images and an authoritative transcription are, and what the models Seshat.jl ports read on it. Pollis keeps them in two tables of the PollisATR database: famous_documents and document_readings.

## What the Famous Documents Page Shows

Each row of the Famous Documents page is one document. Page shows a small image of a page the models read, made by Pollis from that page and installed with it, so that it shows without a connection to the internet; a click on it opens the document's pages at full size in Pollis's page viewer, on that page, from the document's pages, copied into data/examples of the Pollis Cabinet the first time. In the page viewer, the arrow buttons or the arrow keys go from one page to the next, as through the 27 pages of the Très Riches Heures, and a click on a page shows it at full size, another fitting it to the tab again. Under the small image of a document of several pages, the Très Riches Heures and Palladio's I quattro libri, the arrows go from one page's small image to the next, the place of the page shown between them, and a click on the image opens the page viewer on that page. The small image of Palladio's I quattro libri shows the woodcut of the Rotonda on page 19, and the page viewer opens on it, the left arrow going back to page 18, which describes the villa. A click on the name in Document opens the page viewer too; its page at its holder, or a page about it, is in its details, under About. Date is when it was written or printed; the pointer on a date says how it is known where it is disputed, as for the radiocarbon dates of the Bakhshali Manuscript. Held By names the library, museum or archive, and Expand gives its shelfmark. Material, Writing, Scripts and Languages filter the table. Images opens its images where they are open to all; a dash says that they are not, and the pointer on it says where they are. Complete Document opens the whole document, to peruse page after page, at its holder or in a complete facsimile; a dash says that none was found online. Under Character Error Rate, Lowest and Highest are the lowest and highest character error rates of the models Seshat.jl ports on the page read, each beside the recognition model that read with it. A rate counts only when its model read 50 letters or more of the page, and at least half the letters of the model that read most, so that a model that read a word or two, as Tesseract's model of Modern Greek on the Rosetta Stone, or a third of the letters, as TRIDIS v2 on the lines of the Magna Carta, does not stand for the page; Expand still gives its rate. The pointer on them says on which image and on whose lines, as the lines BLLA or PP-OCRv6 Line Detection found. A dash says that there is no authoritative transcription to measure the readings against, or no model to read the document's script. Under Reading Time, Fastest and Slowest are the fewest and most seconds a recognition model took to read the lines found on the page read, all the pages of the Très Riches Heures together, beside the model; finding the lines is not counted. Every document was read on one version of Seshat.jl, one after another on one Mac, each model having first read a few lines, so that the time it takes to compile its code the first time is not counted; times on another computer differ. Expand gives each reading: the image read, the model that found its lines, the seconds finding them took, the models that read them, and each model's readings, character error rate and seconds.

## Opening a Famous Document in Transcribe a Document

Some famous documents open in the Transcribe a Document page: the pointer on a document's name says whether it does. Ticking such a document and clicking Transcribe a Document copies its page images the first time, each checked by its SHA-1 checksum so that the images never change, into a folder named after the document in data/examples of the Pollis Cabinet. The pages of every famous document but the Petrarch Canzoniere come in one archive of about 68 MB, a Julia artifact on the release documents-5 of Seshat.jl's GitHub repository, with NOTICE.md, which says where each page was published and its licence. Pollis downloads it once, the first time any of these documents is opened, and keeps it among the artifacts of the Julia depot (~/.julia/artifacts). The page of the Petrarch Canzoniere, whose images the Biblioteca Apostolica Vaticana keeps the copyright of, is downloaded from the Vatican Library, and its small image is the Vatican Library's own. Pollis then opens the Transcribe a Document page with Step 1 filled in: that folder as its pages, and its source, the link to it, the licence of its images, its language, script, period, material and the direction of its writing. A document without an authoritative transcription of the same images opens with No Benchmark, so Step 7, which measures the text read, is left out. The Rosetta Stone is one: its photograph shows only the middle of its first lines of Greek. Each document opens with the models of line detection and recognition that read it best: the Rosetta Stone with PP-OCRv6_medium_det in Step 3 and Tesseract, with grc, Ancient Greek, in Step 4, as the Default Recognition Model reads Latin script only; Codex Sinaiticus with BLLA and PP-OCRv6 [Medium]; the Diamond Sutra, in columns from the right, with PP-OCRv6_medium_det and NDLkotenOCR-Lite.

## How a Reading of a Famous Document Is Scored

A reading on the Famous Documents page is one image of a document, its lines found by one model of line detection, such as BLLA or PP-OCRv6 Line Detection, and read by one or more recognition models. Each line read is matched to the passage of the document's authoritative transcription closest to it, both written in capitals and letters only, and its character error rate is the share of characters to change to turn the line read into that passage. Lines of fewer than 8 letters are left out, since a short line matches some passage by chance. Some letters are counted alike, as a document's writing and its transcription spell them differently: for Greek, the Latin and Cyrillic letters a model writes for Greek ones of the same shape, and the lunate sigma; for Arabic, the letters written as their skeletons, without dots or vowels, as the earliest manuscripts of the Qur'an write few of them; for Latin script, u and v, i and j, and æ, œ and e. Where no open transcription of a document's text exists, as for Domesday Book, its readings are given without an error rate. The page gives the lines found, the most readings and letters one recognition model gave, and the lowest and highest character error rates of the recognition models.

## Documents in Scripts No Model Reads

Several famous documents are written in scripts for which no model of automatic text recognition is published. The Rosetta Stone carries the same decree in Egyptian Hieroglyphs, Egyptian Demotic and Greek: the section List of Scripts of Text Recognition Models by Script Type lists no model for the first two. The Guodian Laozi is written in the script of the state of Chu, before the Chinese script was unified; the Gandharan Buddhist Scrolls in Kharosthi; the Bakhshali Manuscript in Sharada. A model for such a script must first be trained, on lines of images paired with their transcriptions, before such a document can be read.

## Carved Letters, Palimpsests and Mirror Writing

Some famous documents are hard to read for reasons other than their script. Letters carved in stone, as those of the Rosetta Stone, show only through light and shadow, not as ink on a lighter ground; models of line detection and recognition trained on manuscripts find few of their lines and read few of their letters. A palimpsest, such as the Sanaa Palimpsest, has a lower text washed off and written over, which shows only under ultraviolet light. Leonardo da Vinci wrote most of the Codex Arundel from right to left, in mirror writing, which the Transcribe a Document page can turn before reading.

## The Documents on the Famous Documents Page

| Document | Date | Material | Scripts |
|---|---|---|---|
| **Guodian Laozi** | c. 300 BCE | Bamboo | Chu Script |
| **Rosetta Stone** | 196 BCE | Stone | Egyptian Hieroglyphs, Egyptian Demotic, Greek |
| **Great Isaiah Scroll** | 2nd century BCE | Parchment | Hebrew |
| **Gandharan Buddhist Scrolls** | 1st century CE | Birch Bark | Kharosthi |
| **Bakhshali Manuscript** | 3rd–10th century | Birch Bark | Sharada |
| **Codex Sinaiticus** | 4th century | Parchment | Greek |
| **Birmingham Qur'an** | 568–645 CE | Parchment | Hijazi |
| **Sanaa Palimpsest** | 7th century | Parchment | Hijazi |
| **Diamond Sutra** | 868 CE | Paper, printed | Traditional Chinese |
| **Domesday Book** | 1086 | Parchment | Latin |
| **Genji Monogatari Emaki** | c. 1120–1140 | Paper | Hiragana, Kanji |
| **Magna Carta** | 1215 | Parchment | Latin |
| **Dante Comedìa** | 1347 | Parchment | Latin |
| **Petrarch Canzoniere** | 1366–1374 | Parchment | Latin |
| **Decameron, Boccaccio's Autograph** | c. 1370 | Parchment | Latin |
| **Très Riches Heures du Duc de Berry** | c. 1411–1416 | Parchment | Latin |
| **Saadi Gulistan** | 1427 | Paper | Arabic |
| **Gutenberg Bible** | c. 1454–1455 | Parchment, printed | Latin |
| **Omar Khayyam Rubaiyat** | 1460 | Paper | Arabic |
| **Leonardo Codex Arundel** | c. 1478–1518 | Paper | Latin |
| **Ibn al-Fāriḍ Khamriyya** | 16th century | Paper | Arabic |
| **Palladio I quattro libri dell'architettura** | 1570 | Paper, printed | Latin |
| **Sir Thomas More, Hand D** | c. 1600–1604 | Paper | Latin |
| **Shakespeare's First Folio** | 1623 | Paper, printed | Latin |
| **Principia Mathematica** | 1687 | Paper, printed, annotated by hand | Latin |

## See Also

- [Text Recognition Benchmarks](atr-benchmarks.md): the benchmarks on which models of automatic text recognition are scored
- [Training Corpora](training-corpora.md): collections of pages with transcriptions made by hand, on which models are trained
- [Beyond CATMuS Medieval](beyond-catmus.md): reading mirror writing, and words in red ink
