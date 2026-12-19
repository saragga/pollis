/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

// Famous compositions in their manuscript scores, which Explore > Automatic Score Transcription > Browse Famous
// Compositions... lists (famousCompositionsPage.ts), and the rows of the table famous_compositions of PollisATR.duckdb,
// which Pollis writes again each time it opens the database (askPollisMain.ts), so that they can be queried in SQL or from
// Julia. Every value comes from the holder's catalogue, DIAMM's record of the manuscript, RISM's record of it, Schubert-digital's
// description of it or IMSLP's record of its scan, read on 19 December 2026; a value no source gives is left out, shown as a dash.

/** A famous composition in its manuscript, a row of Browse Famous Compositions and of PollisATR.famous_compositions. */
export interface IFamousComposition {
	readonly id: string;
	readonly name: string;
	readonly composer: string;
	/** Its page at its holder, or a page about its manuscript. */
	readonly url: string;
	readonly date: string;
	/** The year it is sorted by: the year of its date, or about the middle of its period. */
	readonly year: number;
	readonly heldBy: string;
	readonly shelfmark?: string;
	/** The notation of its manuscript, a value of Filter by. */
	readonly scoreType: string;
	/** Whose hand wrote it, a value of Filter by. */
	readonly written: string;
	/** Where its images can be seen. */
	readonly imagesUrl: string;
	/** Whether those images show the whole manuscript, or a part of it. */
	readonly wholeManuscript: boolean;
	/** Said of the images, when they show a part. */
	readonly imagesHint?: string;
	/** Its editions and scans at IMSLP, none when it has no page there. */
	readonly editionsUrl?: string;
	/** Where an encoding of it, in the format of the Music Encoding Initiative, can be had, none when there is none. */
	readonly encodingUrl?: string;
	/** What that encoding holds and how to reach it. */
	readonly encodingHint?: string;
	readonly about: string;
}

/** The compositions, in the order of their manuscripts' dates. */
export function famousCompositions(): IFamousComposition[] {
	const notation = {
		neumes: localize('famousCompositions.germanNeumes', "German Neumes on Staves"),
		blackMensural: localize('famousCompositions.blackMensural', "Black Mensural Notation"),
		whiteMensural: localize('famousCompositions.whiteMensural', "White Mensural Notation"),
		modern: localize('famousCompositions.modernStaffNotation', "Modern Stave Notation"),
	};
	const written = {
		autograph: localize('famousCompositions.autograph', "Autograph"),
		partly: localize('famousCompositions.partlyAutograph', "Partly Autograph"),
		scribes: localize('famousCompositions.scribes', "Copied by Scribes"),
	};
	const berlin = localize('famousCompositions.berlin', "Staatsbibliothek zu Berlin");
	// allow-any-unicode-next-line
	const bnf = localize('famousCompositions.bnf', "Bibliothèque nationale de France");
	// allow-any-unicode-next-line
	const onb = localize('famousCompositions.onb', "Österreichische Nationalbibliothek, Vienna");
	const onbImages = (id: string) => `https://data.onb.ac.at/dtl/${id}`;
	const sbb = (ppn: string) => `https://digital.staatsbibliothek-berlin.de/werkansicht?PPN=${ppn}`;
	const imslp = (page: string) => `https://imslp.org/wiki/${page}`;
	const mozartEdition = 'https://dme.mozarteum.at/movi/en';
	return [
		{
			id: 'hildegard',
			name: localize('famousCompositions.hildegardName', "Symphonia, in the Riesencodex"),
			composer: localize('famousCompositions.hildegard', "Hildegard of Bingen"),
			url: 'https://www.hs-rm.de/en/hlb/a-z/hildegard-codex',
			// allow-any-unicode-next-line
			date: localize('famousCompositions.hildegardDate', "c. 1180–1185"),
			year: 1182,
			heldBy: localize('famousCompositions.wiesbaden', "Hochschul- und Landesbibliothek RheinMain, Wiesbaden"),
			shelfmark: 'Hs. 2',
			scoreType: notation.neumes,
			written: written.scribes,
			imagesUrl: 'https://hlbrm.digitale-sammlungen.hebis.de/handschriften-hlbrm/content/titleinfo/449618',
			wholeManuscript: true,
			about: localize('famousCompositions.hildegardAbout', "The Riesencodex, the giant codex, holds almost all of Hildegard of Bingen's writings and her songs, the Symphonia, on folios 466 to 481v, in German neumes on staves of four lines, sometimes five or six, their C and F clefs marked by coloured lines."),
		},
		{
			id: 'montpellier',
			name: localize('famousCompositions.montpellierName', "Motets of the Montpellier Codex"),
			composer: localize('famousCompositions.anonymous', "Mostly Anonymous"),
			url: 'https://www.diamm.ac.uk/sources/888/',
			date: localize('famousCompositions.montpellierDate', "c. 1280 and later"),
			year: 1290,
			// allow-any-unicode-next-line
			heldBy: localize('famousCompositions.montpellier', "Bibliothèque interuniversitaire de Montpellier"),
			shelfmark: 'H 196',
			scoreType: notation.blackMensural,
			written: written.scribes,
			imagesUrl: 'https://ged.scdi-montpellier.fr/florabium45/jsp/win_main_biu.jsp?NODOC=2015_DOC_MONT_MBUM_26',
			wholeManuscript: true,
			editionsUrl: imslp('Montpellier_Codex_(Various)'),
			about: localize('famousCompositions.montpellierAbout', "A manuscript of the polyphony of 13th-century France, mostly motets, copied from about 1280 on parchment; it passed through Clairvaux and Saint-Loup de Troyes before Montpellier."),
		},
		{
			id: 'machaut',
			name: localize('famousCompositions.machautName', "Messe de Nostre Dame, in Machaut's Manuscript A"),
			composer: 'Guillaume de Machaut',
			url: 'https://www.diamm.ac.uk/sources/89/',
			date: localize('famousCompositions.machautDate', "c. 1375"),
			year: 1375,
			heldBy: bnf,
			// allow-any-unicode-next-line
			shelfmark: localize('famousCompositions.machautShelfmark', "Français 1584"),
			scoreType: notation.blackMensural,
			written: written.scribes,
			imagesUrl: 'https://gallica.bnf.fr/ark:/12148/btv1b84490444',
			wholeManuscript: true,
			editionsUrl: imslp('Messe_de_Nostre_Dame_(Machaut,_Guillaume_de)'),
			about: localize('famousCompositions.machautAbout', "Machaut's collected works, 144 compositions of one composer with an index of the time, on paper and parchment, in the black mensural notation of the Ars Nova with red notes, among them the Messe de Nostre Dame, a setting of the whole Ordinary of the Mass."),
		},
		{
			id: 'squarcialupi',
			name: localize('famousCompositions.squarcialupiName', "Ballate of Francesco Landini, in the Squarcialupi Codex"),
			composer: localize('famousCompositions.landini', "Francesco Landini and Others"),
			url: 'https://www.diamm.ac.uk/sources/671/',
			// allow-any-unicode-next-line
			date: localize('famousCompositions.squarcialupiDate', "c. 1410–1415"),
			year: 1412,
			heldBy: localize('famousCompositions.laurenziana', "Biblioteca Medicea Laurenziana, Florence"),
			shelfmark: 'Med. Pal. 87',
			scoreType: notation.blackMensural,
			written: written.scribes,
			imagesUrl: 'https://cdm21059.contentdm.oclc.org/digital/collection/med-palatino/id/4293/rec/1',
			wholeManuscript: true,
			editionsUrl: imslp('Squarcialupi_Codex_(Various)'),
			about: localize('famousCompositions.squarcialupiAbout', "The largest and latest of the great collections of Italian music of the 14th century, illuminated, with 146 pieces of Francesco Landini, in Italian black mensural notation; named after the organist Antonio Squarcialupi, who owned it."),
		},
		{
			id: 'cordiforme',
			name: localize('famousCompositions.cordiformeName', "Chansonnier Cordiforme"),
			composer: localize('famousCompositions.cordiformeComposers', "Dufay, Binchois, Ockeghem, Busnoys and Others"),
			url: 'https://www.diamm.ac.uk/sources/2387/',
			date: localize('famousCompositions.cordiformeDate', "c. 1475"),
			year: 1475,
			heldBy: bnf,
			shelfmark: 'Rothschild 2973',
			scoreType: notation.whiteMensural,
			written: written.scribes,
			imagesUrl: 'https://gallica.bnf.fr/ark:/12148/btv1b525044884',
			wholeManuscript: true,
			editionsUrl: imslp('Chansonnier_Cordiforme_(Various)'),
			about: localize('famousCompositions.cordiformeAbout', "A heart-shaped book of 43 songs, 13 in Italian and 30 in French, copied for Jean de Montchenu, in black void notation, the white mensural notation of the 15th century."),
		},
		{
			id: 'seiSolo',
			// allow-any-unicode-next-line
			name: localize('famousCompositions.seiSoloName', "Sonatas and Partitas for Solo Violin, BWV 1001–1006"),
			composer: 'Johann Sebastian Bach',
			url: 'https://www.bach-digital.de/receive/BachDigitalSource_source_00001955',
			date: '1720',
			year: 1720,
			heldBy: berlin,
			shelfmark: 'Mus.ms. Bach P 967',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: 'https://www.bach-digital.de/receive/BachDigitalSource_source_00001955',
			wholeManuscript: true,
			editionsUrl: imslp('6_Violin_Sonatas_and_Partitas,_BWV_1001-1006_(Bach,_Johann_Sebastian)'),
			about: localize('famousCompositions.seiSoloAbout', "Bach's fair copy, titled Sei Solo, Libro primo, 1720: the source of the six works, which were not printed in his lifetime."),
		},
		{
			id: 'brandenburg',
			// allow-any-unicode-next-line
			name: localize('famousCompositions.brandenburgName', "Brandenburg Concertos, BWV 1046–1051"),
			composer: 'Johann Sebastian Bach',
			url: 'https://www.bach-digital.de/receive/BachDigitalWork_work_00011167',
			date: localize('famousCompositions.brandenburgDate', "24 March 1721"),
			year: 1721,
			heldBy: berlin,
			shelfmark: 'Am.B. 78',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: sbb('PPN779869885'),
			wholeManuscript: true,
			editionsUrl: imslp('6_Brandenburg_Concertos_(Bach,_Johann_Sebastian)'),
			about: localize('famousCompositions.brandenburgAbout', "The fair copy of the six concertos Bach dedicated to Christian Ludwig, Margrave of Brandenburg, dated 24 March 1721."),
		},
		{
			id: 'matthewPassion',
			name: localize('famousCompositions.matthewName', "St Matthew Passion, BWV 244"),
			composer: 'Johann Sebastian Bach',
			url: 'https://www.bach-digital.de/receive/BachDigitalSource_source_00000842',
			// allow-any-unicode-next-line
			date: localize('famousCompositions.matthewDate', "1736, with additions of 1743–1746"),
			year: 1736,
			heldBy: berlin,
			shelfmark: 'Mus.ms. Bach P 25',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: sbb('PPN845642332'),
			wholeManuscript: true,
			// allow-any-unicode-next-line
			editionsUrl: imslp('Matthäuspassion,_BWV_244_(Bach,_Johann_Sebastian)'),
			about: localize('famousCompositions.matthewAbout', "Bach's fair copy of the score, of 1736, its first leaves restored by him and its additions of 1743 to 1746."),
		},
		{
			id: 'messiah',
			name: localize('famousCompositions.messiahName', "Messiah, HWV 56"),
			composer: 'George Frideric Handel',
			url: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100156353133.0x000001',
			// allow-any-unicode-next-line
			date: localize('famousCompositions.messiahDate', "22 August – 14 September 1741"),
			year: 1741,
			heldBy: localize('famousCompositions.britishLibrary', "British Library, London"),
			shelfmark: 'R.M.20.f.2',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: 'https://iiif.bl.uk/uv/#?manifest=https://bl.digirati.io/iiif/ark:/81055/vdc_100156353133.0x000001',
			wholeManuscript: true,
			editionsUrl: imslp('Messiah,_HWV_56_(Handel,_George_Frideric)'),
			about: localize('famousCompositions.messiahAbout', "Handel's score, of 140 folios, written between the dates he wrote in it, 22 August and 14 September 1741; one of the royal music manuscripts presented to the British Museum by Queen Elizabeth II in 1957."),
		},
		{
			id: 'bMinorMass',
			name: localize('famousCompositions.bMinorMassName', "Mass in B Minor, BWV 232"),
			composer: 'Johann Sebastian Bach',
			url: 'https://www.bach-digital.de/receive/BachDigitalSource_source_00001048',
			// allow-any-unicode-next-line
			date: '1733–1749',
			year: 1741,
			heldBy: berlin,
			shelfmark: 'Mus.ms. Bach P 180',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: sbb('PPN837945372'),
			wholeManuscript: true,
			editionsUrl: imslp('Messe_H_moll,_BWV_232_(Bach,_Johann_Sebastian)'),
			about: localize('famousCompositions.bMinorMassAbout', "Bach's score of the Mass, of 99 leaves, from the Missa of 1733 to its completion in his last years; in UNESCO's Memory of the World register since 2015."),
		},
		{
			id: 'donGiovanni',
			name: localize('famousCompositions.donGiovanniName', "Don Giovanni, K. 527"),
			composer: 'Wolfgang Amadeus Mozart',
			url: 'https://www.bnf.fr/fr/mediatheque/manuscrit-autographe-de-don-giovanni',
			// allow-any-unicode-next-line
			date: '1787–1788',
			year: 1787,
			heldBy: bnf,
			shelfmark: 'Ms-1548',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: 'https://gallica.bnf.fr/ark:/12148/btv1b55002499n',
			wholeManuscript: false,
			imagesHint: localize('famousCompositions.donGiovanniImages', "One of its eight fascicles, Ms-1548 (6), in 84 views; each fascicle has its own record in Gallica"),
			editionsUrl: imslp('Don_Giovanni,_K.527_(Mozart,_Wolfgang_Amadeus)'),
			encodingUrl: mozartEdition,
			// allow-any-unicode-next-line
			encodingHint: localize('famousCompositions.donGiovanniEncoding', "Only the duet Là ci darem la mano, K. 527/07, is encoded, after the Neue Mozart-Ausgabe, in the Digital Interactive Mozart Edition of the Mozarteum Foundation, Salzburg; it is picked from the edition's list of works"),
			about: localize('famousCompositions.donGiovanniAbout', "Mozart's score in eight fascicles bound separately: the version of Prague, of 1787, with variants added for Vienna in 1788."),
		},
		{
			id: 'magicFlute',
			// allow-any-unicode-next-line
			name: localize('famousCompositions.magicFluteName', "Die Zauberflöte, K. 620"),
			composer: 'Wolfgang Amadeus Mozart',
			url: sbb('PPN662630750'),
			date: '1791',
			year: 1791,
			heldBy: berlin,
			shelfmark: 'Mus.ms.autogr. Mozart, W.A. 620',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: sbb('PPN662630750'),
			wholeManuscript: true,
			// allow-any-unicode-next-line
			editionsUrl: imslp('Die_Zauberflöte,_K.620_(Mozart,_Wolfgang_Amadeus)'),
			encodingUrl: mozartEdition,
			encodingHint: localize('famousCompositions.magicFluteEncoding', "The whole opera, K. 620, is encoded, after the Neue Mozart-Ausgabe, in the Digital Interactive Mozart Edition of the Mozarteum Foundation, Salzburg; it is picked from the edition's list of works"),
			about: localize('famousCompositions.magicFluteAbout', "Mozart's score of the opera, of 224 leaves, written in 1791, the year of his death."),
		},
		{
			id: 'requiem',
			name: localize('famousCompositions.requiemName', "Requiem, K. 626"),
			composer: 'Wolfgang Amadeus Mozart',
			url: 'https://rism.online/sources/600100963',
			date: '1791',
			year: 1791,
			heldBy: onb,
			// allow-any-unicode-next-line
			shelfmark: 'Mus.Hs. 17561/a–b',
			scoreType: notation.modern,
			written: written.partly,
			imagesUrl: onbImages('3794106'),
			wholeManuscript: false,
			imagesHint: localize('famousCompositions.requiemImages', "Volume a, folios 1 to 64v, the score delivered to Count Walsegg, with the whole Requiem; volume b, folios 65 to 100v, Mozart's working score, opens from the manuscript's record at RISM"),
			editionsUrl: imslp('Requiem_in_D_minor,_K.626_(Mozart,_Wolfgang_Amadeus)'),
			// allow-any-unicode-next-line
			about: localize('famousCompositions.requiemAbout', "The manuscript of the Requiem Mozart left unfinished at his death in 1791: what he wrote of it, in his hand, and its completion by Franz Xaver Süssmayr, in his."),
		},
		{
			id: 'moonlight',
			name: localize('famousCompositions.moonlightName', "Piano Sonata, Op. 27 No. 2, Sonata quasi una Fantasia (Moonlight)"),
			composer: 'Ludwig van Beethoven',
			url: 'https://www.beethoven.de/en/media/view/6442239777570816',
			// allow-any-unicode-next-line
			date: '1801–1802',
			year: 1801,
			heldBy: localize('famousCompositions.beethovenHaus', "Beethoven-Haus, Bonn"),
			shelfmark: 'BH 60',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: 'https://www.beethoven.de/en/media/view/6442239777570816/scan/0',
			wholeManuscript: true,
			editionsUrl: imslp('Piano_Sonata_No.14,_Op.27_No.2_(Beethoven,_Ludwig_van)'),
			about: localize('famousCompositions.moonlightAbout', "Beethoven's score of the sonata, which lacks its first page, with the title and the first 13 bars, and its last, with the last three bars; the name Moonlight is the poet Ludwig Rellstab's, not Beethoven's."),
		},
		{
			id: 'violinConcerto',
			name: localize('famousCompositions.violinConcertoName', "Violin Concerto, Op. 61"),
			composer: 'Ludwig van Beethoven',
			url: 'https://data.onb.ac.at/rec/AC14004800',
			date: '1806',
			year: 1806,
			heldBy: onb,
			shelfmark: 'Mus.Hs. 17538',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: onbImages('3789729'),
			wholeManuscript: true,
			editionsUrl: imslp('Violin_Concerto_in_D_major,_Op.61_(Beethoven,_Ludwig_van)'),
			about: localize('famousCompositions.violinConcertoAbout', "Beethoven's score of the concerto, of 128 leaves, titled Concerto par Clemenza pour Clement, primo Violino e direttore al theatro a vienna, Dal L. v. Bthvn. 1806, a play on the name of the violinist Franz Clement, for whom he wrote it; it came to the library from the estate of Carl Czerny in 1857."),
		},
		{
			id: 'ninthSymphony',
			name: localize('famousCompositions.ninthName', "Symphony No. 9, Op. 125"),
			composer: 'Ludwig van Beethoven',
			url: sbb('PPN756658373'),
			date: '1824',
			year: 1824,
			heldBy: berlin,
			shelfmark: 'Mus.ms.autogr. Beethoven, L. v. 2',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: sbb('PPN756658373'),
			wholeManuscript: false,
			// allow-any-unicode-next-line
			imagesHint: localize('famousCompositions.ninthImages', "The part held in Berlin; some sections are in the Beethoven-Haus, Bonn, and the Bibliothèque nationale de France"),
			editionsUrl: imslp('Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)'),
			about: localize('famousCompositions.ninthAbout', "Beethoven's score of the symphony, most of it in Berlin and some sections in Bonn and Paris; in UNESCO's Memory of the World register since 2001."),
		},
		{
			id: 'gMajorQuartet',
			name: localize('famousCompositions.gMajorQuartetName', "String Quartet in G Major, D 887"),
			composer: 'Franz Schubert',
			url: 'https://schubert-digital.at/GM-0134.html',
			// allow-any-unicode-next-line
			date: localize('famousCompositions.gMajorQuartetDate', "20–30 June 1826"),
			year: 1826,
			heldBy: onb,
			shelfmark: 'Mus.Hs. 27665',
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: onbImages('9421343'),
			wholeManuscript: true,
			editionsUrl: imslp('String_Quartet_in_G_major,_D.887_(Schubert,_Franz)'),
			about: localize('famousCompositions.gMajorQuartetAbout', "Schubert's score of the quartet, its four movements on 34 leaves, dated by him 20 June 1826 on its first leaf; it was the engraver's copy of the first edition, published by Carl Anton Spina as Op. 161 and engraved in 1850."),
		},
		{
			id: 'brahmsViolinConcerto',
			name: localize('famousCompositions.brahmsName', "Violin Concerto, Op. 77"),
			composer: 'Johannes Brahms',
			url: imslp('Violin_Concerto,_Op.77_(Brahms,_Johannes)'),
			date: '1878',
			year: 1878,
			heldBy: localize('famousCompositions.libraryOfCongress', "Library of Congress, Washington"),
			scoreType: notation.modern,
			written: written.autograph,
			imagesUrl: imslp('Violin_Concerto,_Op.77_(Brahms,_Johannes)'),
			wholeManuscript: true,
			editionsUrl: imslp('Violin_Concerto,_Op.77_(Brahms,_Johannes)'),
			about: localize('famousCompositions.brahmsAbout', "Brahms's score of the concerto, with the corrections of Joseph Joachim, for whom he wrote it; the Library of Congress published it in facsimile in 1979, and IMSLP holds its scan."),
		},
	];
}

/** The columns of PollisATR.famous_compositions, in their order, with their SQL types. */
export const FAMOUS_COMPOSITION_COLUMNS = {
	id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', composer: 'VARCHAR', url: 'VARCHAR', date: 'VARCHAR', year: 'INTEGER', held_by: 'VARCHAR', shelfmark: 'VARCHAR', score_type: 'VARCHAR',
	written: 'VARCHAR', images_url: 'VARCHAR', whole_manuscript: 'BOOLEAN', images_note: 'VARCHAR', editions_url: 'VARCHAR', encoding_url: 'VARCHAR', encoding_note: 'VARCHAR', about: 'VARCHAR',
} as const;

/** What PollisATR.famous_compositions holds, as its comment in the database says. */
export const FAMOUS_COMPOSITION_COMMENT = 'Famous compositions in their manuscript scores, one row each, written by Pollis each time it opens PollisATR, as Explore > Automatic Score Transcription > Browse Famous Compositions... lists them: its name and composer, the date of the manuscript (year to sort by), its holder and shelfmark, its notation (score_type), whose hand wrote it (written: autograph, partly autograph, or copied by scribes), where its images can be seen and whether they show the whole manuscript, its editions and scans at IMSLP, where an encoding of it in the format of the Music Encoding Initiative can be had (encoding_url) and what that encoding holds (encoding_note), and what it is; a value no source gives is null.';

/** The rows of PollisATR.famous_compositions. */
export function famousCompositionTable(): readonly object[] {
	return famousCompositions().map(composition => ({
		id: composition.id, name: composition.name, composer: composition.composer, url: composition.url, date: composition.date, year: composition.year, held_by: composition.heldBy,
		shelfmark: composition.shelfmark ?? null, score_type: composition.scoreType, written: composition.written, images_url: composition.imagesUrl, whole_manuscript: composition.wholeManuscript,
		images_note: composition.imagesHint ?? null, editions_url: composition.editionsUrl ?? null, encoding_url: composition.encodingUrl ?? null, encoding_note: composition.encodingHint ?? null, about: composition.about,
	}));
}
