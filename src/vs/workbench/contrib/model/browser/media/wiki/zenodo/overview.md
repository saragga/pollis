# Zenodo Repository: Overview

The Zenodo Repository page, from Explore > Online Data Sources > Zenodo Repository, searches Zenodo for datasets, trained models, software and publications, and downloads the files of the records picked.

## What Zenodo Holds

Zenodo is an open repository run by CERN, where researchers publish the datasets, software, trained models, articles, posters and presentations of their work. Each upload is a record with its own DOI, its authors, licence, description and files, and a new version of a record gets a DOI of its own. Records can belong to communities, collections that a group curates on one subject.

Zenodo holds the files themselves, not only links to them, which makes it a common place to publish the data and models behind a paper. Models that Kraken, an engine of text recognition, runs are published there in the community `ocr_models`, as are datasets of transcribed manuscripts and printed books.

## Searching Zenodo by Words, Type and Community

The search form at the top of the Zenodo Repository page has three fields. Search Zenodo takes the words to find in the records' titles, descriptions, authors and key words; Zenodo's query syntax also works, as "exact words", AND, OR, or `title:` before words. With no words, the most recent records come first; with words, the records that match them best.

Type keeps the records of one resource type: Dataset, Model, Software or Publication. Community keeps those of one community, by the id in its address on Zenodo, as `ocr_models` for models that Kraken runs. Browse Text Recognition Models by Script Type opens the page with that community already in the field.

A search shows its first 100 records; More Results, under the table, adds the next 100. Filter by then narrows the records shown by Type, Licence or Access, without searching again.

## Downloading the Files of a Record

Download Files saves the open files of the records ticked, each record in a folder of its own, after saying how many files there are and their size. The files of a text recognition model, a record whose files are `.mlmodel` or `.safetensors` files and their metadata, go in `models/atr` of the Pollis Cabinet, in a folder named after the model, as `catmus-print-large` for CATMuS-Print [Large], and each model is kept at once in PollisATR, the database of the models of automatic text recognition, with its authors, licence and page on Zenodo; Browse Text Recognition Models by Script Type lists it. The files of any other record go in a folder named by its number in `zenodo` in the data folder of the Pollis Cabinet, or, without a Pollis Cabinet, in a folder chosen when asked.

A file already saved whole is not downloaded again. Cancel, on the notification that shows the progress, stops the download at once and keeps the files saved before it. Records whose access is Restricted, Embargoed or Closed have no files to download.

## See Also
- [Factsheet](factsheet.md)
- [Text Recognition Models by Script Type: Overview](../atrModels/overview.md)
