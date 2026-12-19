/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { ICatalogueQueries, ICatalogueQuery } from '../../model/browser/webviews/scaffoldCatalogue.js';

// The queries of Query the Table under the catalogues of Automatic Text Transcription and Automatic Score Transcription
// whose rows are tables of PollisATR: Training Corpora (text_corpora and score_corpora, trainingCorporaPage.ts), Music
// Recognition Models by Score Type (score_models, scoreModelsPage.ts) and Famous Compositions (famous_compositions,
// famousCompositionsPage.ts). Each searches or filters its page's table, and one, the same on every page, reads four tables
// at once.

/** The queries of `queries`, on PollisATR, as the duckdb> terminal attaches it and the Julia code attaches its copy. */
function pollisAtrQueries(queries: readonly ICatalogueQuery[]): ICatalogueQueries {
	return { database: 'PollisATR', file: '~/.pollis/databases/PollisATR.duckdb', queries };
}

/**
 * The sources of before 1500 in four tables of PollisATR, in one list: the medieval corpora of texts, those whose name or
 * contents say medieval or the 8th to the 14th century; the corpora of scores in mensural notation; and the famous
 * documents and compositions of 500 to 1500.
 */
function medievalSourcesQuery(): ICatalogueQuery {
	return {
		id: 'medievalSources',
		label: localize('pollisAtrQueries.medievalSources', "Medieval Sources"),
		desc: localize('pollisAtrQueries.medievalSourcesDesc', "Medieval texts and scores from four tables at once: the corpora of medieval manuscripts, the corpora of scores in mensural notation, and the famous documents and compositions of 500 to 1500, each with its script or notation."),
		sql: `SELECT 'Text Corpus' AS source, name, scripts AS script_or_notation
FROM PollisATR.text_corpora
WHERE regexp_matches(name || ' ' || holds, '(?i)medieval|\\b(8|9|1[0-4])th\\b')
UNION ALL
SELECT 'Score Corpus', name, score_type
FROM PollisATR.score_corpora
WHERE score_type <> 'Modern Stave Notation'
UNION ALL
SELECT 'Famous Document', name, array_to_string(scripts, ', ')
FROM PollisATR.famous_documents
WHERE year BETWEEN 500 AND 1500
UNION ALL
SELECT 'Famous Composition', name, score_type
FROM PollisATR.famous_compositions
WHERE year < 1500
ORDER BY source, name;`,
	};
}

/** The corpora of scores and the models of music recognition that share an encoding: the corpora to test a model on. */
const SAME_ENCODING_SQL = `SELECT c.name AS corpus, m.name AS model, encoding
FROM PollisATR.score_corpora AS c, unnest(c.encodings) AS t(encoding)
JOIN PollisATR.score_models AS m ON list_contains(m.writes, encoding)
ORDER BY corpus, model;`;

/** The queries of Training Corpora, of texts: PollisATR.text_corpora. */
export function textCorporaQueries(): ICatalogueQueries {
	return pollisAtrQueries([
		{
			id: 'latin',
			label: localize('pollisAtrQueries.latin', "Latin Corpora"),
			desc: localize('pollisAtrQueries.latinDesc', "The corpora with lines in Latin, with their other languages, the largest first."),
			sql: `SELECT name, source, languages, size
FROM PollisATR.text_corpora
WHERE list_contains(languages, 'Latin')
ORDER BY gigabytes DESC NULLS LAST;`,
		},
		{
			id: 'largest',
			label: localize('pollisAtrQueries.largest', "Largest"),
			desc: localize('pollisAtrQueries.largestDesc', "The ten largest downloads, with their scripts."),
			sql: `SELECT name, size, scripts
FROM PollisATR.text_corpora
WHERE gigabytes IS NOT NULL
ORDER BY gigabytes DESC
LIMIT 10;`,
		},
		{
			id: 'byLicence',
			label: localize('pollisAtrQueries.byLicence', "By Licence"),
			desc: localize('pollisAtrQueries.byLicenceDesc', "How many corpora each licence covers, the most used first."),
			sql: `SELECT coalesce(licence, '(not given)') AS licence, count(*) AS corpora
FROM PollisATR.text_corpora
GROUP BY ALL
ORDER BY corpora DESC;`,
		},
		medievalSourcesQuery(),
	]);
}

/** The queries of Training Corpora of Scores: PollisATR.score_corpora. */
export function scoreCorporaQueries(): ICatalogueQueries {
	return pollisAtrQueries([
		{
			id: 'handwritten',
			label: localize('pollisAtrQueries.handwritten', "Handwritten"),
			desc: localize('pollisAtrQueries.handwrittenDesc', "The corpora of handwritten scores, with their notation, what one image holds and their encodings."),
			sql: `SELECT name, score_type, each_image, encodings
FROM PollisATR.score_corpora
WHERE list_contains(written, 'Handwritten');`,
		},
		{
			id: 'byEncoding',
			label: localize('pollisAtrQueries.byEncoding', "By Encoding"),
			desc: localize('pollisAtrQueries.byEncodingDesc', "Each encoding, with the number of corpora given in it and their names."),
			sql: `SELECT encoding, count(*) AS corpora, string_agg(name, ', ') AS names
FROM PollisATR.score_corpora, unnest(encodings) AS t(encoding)
GROUP BY encoding
ORDER BY corpora DESC, encoding;`,
		},
		{
			id: 'sameEncoding',
			label: localize('pollisAtrQueries.sameEncoding', "Same Encoding"),
			desc: localize('pollisAtrQueries.sameEncodingCorporaDesc', "Each corpus with the models of Music Recognition Models by Score Type that write one of its encodings, from the tables score_corpora and score_models."),
			sql: SAME_ENCODING_SQL,
		},
		medievalSourcesQuery(),
	]);
}

/** The queries of Music Recognition Models by Score Type: PollisATR.score_models. */
export function scoreModelQueries(): ICatalogueQueries {
	return pollisAtrQueries([
		{
			id: 'hathor',
			label: localize('pollisAtrQueries.hathor', "Read by Hathor"),
			desc: localize('pollisAtrQueries.hathorDesc', "The models Hathor.jl reads in Julia, all of them or a part, and how."),
			sql: `SELECT name, hathor_reads, hathor_note
FROM PollisATR.score_models
WHERE hathor_reads <> 'no';`,
		},
		{
			id: 'openWeights',
			label: localize('pollisAtrQueries.openWeights', "Open Weights"),
			desc: localize('pollisAtrQueries.openWeightsDesc', "The models whose weights are downloaded freely, with their licences, the newest first."),
			sql: `SELECT name, source, licences, year
FROM PollisATR.score_models
WHERE NOT gated
ORDER BY year DESC NULLS LAST;`,
		},
		{
			id: 'handwriting',
			label: localize('pollisAtrQueries.handwriting', "Handwriting"),
			desc: localize('pollisAtrQueries.handwritingDesc', "The models trained on handwritten scores, with the music they read, what one image holds and what they write."),
			sql: `SELECT name, music, each_image, writes
FROM PollisATR.score_models
WHERE list_contains(written, 'Handwritten');`,
		},
		{
			id: 'sameEncoding',
			label: localize('pollisAtrQueries.sameEncoding', "Same Encoding"),
			desc: localize('pollisAtrQueries.sameEncodingModelsDesc', "The corpora of Training Corpora of Scores given in an encoding a model writes, on which it can be tested, from the tables score_corpora and score_models."),
			sql: SAME_ENCODING_SQL,
		},
	]);
}

/** The queries of Famous Compositions: PollisATR.famous_compositions. */
export function famousCompositionQueries(): ICatalogueQueries {
	return pollisAtrQueries([
		{
			id: 'autographs',
			label: localize('pollisAtrQueries.autographs', "Autographs"),
			desc: localize('pollisAtrQueries.autographsDesc', "The manuscripts in their composers' hands, in the order of their dates."),
			sql: `SELECT name, composer, date, held_by
FROM PollisATR.famous_compositions
WHERE written = 'Autograph'
ORDER BY year;`,
		},
		{
			id: 'byNotation',
			label: localize('pollisAtrQueries.byNotation', "By Notation"),
			desc: localize('pollisAtrQueries.byNotationDesc', "Each notation, with the number of its manuscripts and the years of the earliest and the latest."),
			sql: `SELECT score_type, count(*) AS manuscripts, min(year) AS earliest, max(year) AS latest
FROM PollisATR.famous_compositions
GROUP BY score_type
ORDER BY earliest;`,
		},
		{
			id: 'byHolder',
			label: localize('pollisAtrQueries.byHolder', "By Holder"),
			desc: localize('pollisAtrQueries.byHolderDesc', "Each library, with the number of its manuscripts and their compositions, in the order of their dates."),
			sql: `SELECT held_by, count(*) AS manuscripts, string_agg(name, '; ' ORDER BY year) AS compositions
FROM PollisATR.famous_compositions
GROUP BY held_by
ORDER BY manuscripts DESC, held_by;`,
		},
		medievalSourcesQuery(),
	]);
}
