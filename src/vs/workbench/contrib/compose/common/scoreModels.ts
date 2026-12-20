/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

// The published models of music recognition whose weights can be downloaded, which Explore > Automatic Score Transcription >
// Browse Music Recognition Models by Score Type... lists (scoreModelsPage.ts), and the rows of the table score_models of
// PollisATR.duckdb, which Pollis writes again each time it opens the database (askPollisMain.ts), so that they can be queried
// in SQL or from Julia. A family of models is one row, its models named in it.

/** Whether Hathor.jl reads a model in Julia: all of it, a part of it, or not. */
type HathorReads = 'yes' | 'part' | 'no';

/** A family of published models of music recognition, a row of Browse Music Recognition Models by Score Type and of PollisATR.score_models. */
export interface IScoreModel {
	readonly id: string;
	readonly name: string;
	/** Where its weights are published, opened in Pollis's browser. */
	readonly url: string;
	/** Its models, by the names they are published under. */
	readonly models: string;
	readonly reads: string;
	/** The notation of the scores it reads. */
	readonly scoreType: string;
	/** How the scores it was trained on were made, each a value of Filter by. */
	readonly written: readonly string[];
	/** The music it reads, each a value of Filter by; none when its sources do not say. */
	readonly music: readonly string[];
	/** What one image it reads holds. */
	readonly eachImage: string;
	/** The encodings it writes, each a value of Filter by. */
	readonly writes: readonly string[];
	readonly hathor: HathorReads;
	/** Said of how Hathor.jl reads it, when it does. */
	readonly hathorHint?: string;
	/** Where its weights are downloaded from. */
	readonly where: string;
	/** Whether its weights are downloaded freely, or only by an account that accepts its authors' terms. */
	readonly gated: boolean;
	readonly licences: readonly string[];
	/** The year its weights were first published; none when that is not known. */
	readonly year?: number;
	readonly architecture?: string;
	readonly results?: string;
	/** The work that describes it, none when there is none. */
	readonly describedIn?: string;
	/** That work's open-access PDF, or, when there is none, the page where it is published. */
	readonly describedInUrl?: string;
}

/** The families of models, in the order the page lists them. */
export function scoreModels(): IScoreModel[] {
	const modernStaff = localize('scoreModels.modernStaffNotation', "Modern Stave Notation");
	const written = {
		engraved: localize('scoreModels.engravedByComputer', "Engraved by Computer"),
		printed: localize('scoreModels.printed', "Printed"),
		handwritten: localize('scoreModels.handwritten', "Handwritten"),
	};
	const music = {
		piano: localize('scoreModels.pianoMusic', "Piano Music"),
		quartets: localize('scoreModels.stringQuartets', "String Quartets"),
		any: localize('scoreModels.anyMusic', "Any Music"),
		jazz: localize('scoreModels.jazzLeadSheets', "Jazz Lead Sheets"),
	};
	const image = {
		stave: localize('scoreModels.oneStave', "One Stave"),
		staveOrGrandStaff: localize('scoreModels.staveOrGrandStaff', "One Stave or Grand Staff"),
		system: localize('scoreModels.system', "One System"),
		page: localize('scoreModels.wholePage', "A Whole Page"),
		fragment: localize('scoreModels.fragment', "A Fragment of a Page"),
	};
	const huggingFace = 'Hugging Face';
	const gitHub = 'GitHub';
	return [
		{
			id: 'smt',
			name: localize('scoreModels.smtName', "Sheet Music Transformer (SMT)"),
			url: 'https://huggingface.co/antoniorv6/smt-grandstaff',
			models: 'smt-grandstaff, smt-camera-grandstaff, smt-string-quartets',
			reads: localize('scoreModels.smtReads', "One system of piano music, engraved or distorted as if photographed, or of a string quartet, read whole without a step that finds its symbols first"),
			scoreType: modernStaff,
			written: [written.engraved],
			music: [music.piano, music.quartets],
			eachImage: image.system,
			writes: ['ekern'],
			hathor: 'part',
			hathorHint: localize('scoreModels.smtHathor', "Hathor.jl reads smt-grandstaff in Julia (read_score), its weights downloaded from Hugging Face at a fixed commit and checked by their SHA-256; not smt-camera-grandstaff, nor smt-string-quartets"),
			where: huggingFace,
			gated: false,
			licences: ['MIT'],
			year: 2024,
			architecture: localize('scoreModels.smtArchitecture', "A ConvNeXt encoder and an 8-layer Transformer decoder, 21.4 million weights"),
			results: localize('scoreModels.smtResults', "GrandStaff"),
			// allow-any-unicode-next-line
			describedIn: localize('scoreModels.smtCite', "Ríos-Vila, Calvo-Zaragoza and Paquet (2024)"),
			describedInUrl: 'https://arxiv.org/pdf/2402.07596',
		},
		{
			id: 'smtpp',
			name: 'SMT++',
			url: 'https://huggingface.co/PRAIG/smt-fp-grandstaff',
			models: localize('scoreModels.smtppModels', "smt-fp-grandstaff, smt-fp-polish-scores, and smt-fp-mozarteum, gated"),
			reads: localize('scoreModels.smtppReads', "A whole page of piano music without a step that finds its systems first: trained on single systems, then on pages of more and more systems, then on synthetic and scanned pages"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [music.piano],
			eachImage: image.page,
			writes: ['bekern'],
			hathor: 'yes',
			hathorHint: localize('scoreModels.smtppHathor', "Hathor.jl reads smt-fp-grandstaff in Julia (read_score), its weights downloaded from Hugging Face at a fixed commit and checked by their SHA-256"),
			where: huggingFace,
			gated: false,
			licences: ['MIT'],
			year: 2025,
			architecture: localize('scoreModels.smtppArchitecture', "The Sheet Music Transformer's: a ConvNeXt encoder and a Transformer decoder"),
			results: localize('scoreModels.smtppResults', "FP-GrandStaff, with a character error rate (CER) of 5.6%, a symbol error rate of 6.9% and a line error rate of 12.9%; Mozarteum; Polish Digital Scores"),
			// allow-any-unicode-next-line
			describedIn: localize('scoreModels.smtppCite', "Ríos-Vila, Calvo-Zaragoza, Rizo and Paquet (2026)"),
			describedInUrl: 'https://arxiv.org/pdf/2405.12105',
		},
		{
			id: 'zeus',
			name: 'Zeus',
			url: 'https://github.com/ufal/olimpic-icdar24/releases',
			models: 'zeus-grandstaff-lmx-1.0, zeus-camera-grandstaff-lmx-1.0, zeus-olimpic-1.0',
			reads: localize('scoreModels.zeusReads', "One stave or grand staff of piano music, trained on GrandStaff, on Camera GrandStaff or on OLiMPiC"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [music.piano],
			eachImage: image.staveOrGrandStaff,
			writes: [localize('scoreModels.linearizedMusicXml', "Linearized MusicXML"), 'MusicXML'],
			hathor: 'yes',
			hathorHint: localize('scoreModels.zeusHathor', "Hathor.jl reads the three models in Julia (read_system) and makes MusicXML of their Linearized MusicXML (lmx_music_xml), their archives downloaded from the authors' releases and checked by their SHA-256"),
			where: gitHub,
			gated: false,
			licences: ['CC BY-SA'],
			year: 2024,
			results: localize('scoreModels.zeusResults', "OLiMPiC and GrandStaff, by the tree edit distance of their MusicXML (TEDn)"),
			// allow-any-unicode-next-line
			describedIn: localize('scoreModels.zeusCite', "Mayer, Straka, Hajič and Pecina (2024)"),
			describedInUrl: 'https://arxiv.org/pdf/2403.13763',
		},
		{
			id: 'zeusHandwriting',
			name: localize('scoreModels.zeusHandwritingName', "Zeus, Handwritten Staves"),
			url: 'https://github.com/Jirka-Mayer/ijdar/releases/tag/model-snapshots',
			models: 'zod-bw-auth, zod-bw-auth-ft, ayce',
			reads: localize('scoreModels.zeusHandwritingReads', "One stave, trained on Dolores, and on OLiMPiC and the handwritten pages of OmniOMR, or fine-tuned on OmniOMR's"),
			scoreType: modernStaff,
			written: [written.handwritten],
			music: [music.any],
			eachImage: image.stave,
			writes: [localize('scoreModels.linearizedMusicXml', "Linearized MusicXML"), 'MusicXML'],
			hathor: 'no',
			where: gitHub,
			gated: false,
			licences: ['CC BY-NC-SA'],
			year: 2026,
		},
		{
			id: 'transcoda',
			name: 'Transcoda',
			url: 'https://huggingface.co/btrkeks/transcoda-59M-zeroshot-v1',
			models: 'transcoda-59M-zeroshot-v1, transcoda-v2.1',
			reads: localize('scoreModels.transcodaReads', "A whole page, trained on synthetic pages engraved by Verovio alone, its decoding held to the grammar of **kern"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [],
			eachImage: image.page,
			writes: ['**kern'],
			hathor: 'yes',
			hathorHint: localize('scoreModels.transcodaHathor', "Hathor.jl reads transcoda-59M-zeroshot-v1 in Julia (read_score), greedily or by beam search, its weights downloaded from Hugging Face at a fixed commit and checked by their SHA-256; not its grammar of **kern, nor v2.1"),
			where: huggingFace,
			gated: false,
			licences: ['CC BY 4.0', 'CC BY-NC 4.0'],
			year: 2026,
			architecture: localize('scoreModels.transcodaArchitecture', "A ConvNeXt V2 encoder and a Transformer decoder: 59 million weights in v1, under CC BY 4.0; 108 million in v2.1, under CC BY-NC 4.0"),
			results: localize('scoreModels.transcodaResults', "A normalised edit distance of music recognition (OMR-NED) of 18.46% on its synthetic benchmark and of 63.97% on scans of Polish scores (v1)"),
			describedIn: localize('scoreModels.transcodaCite', "Dratschuk and Swoboda (2026)"),
			describedInUrl: 'https://arxiv.org/pdf/2605.10835',
		},
		{
			id: 'legato',
			name: 'LEGATO',
			url: 'https://huggingface.co/guang-yang/legato',
			models: localize('scoreModels.legatoModels', "legato, legato-small, and legato-1.5, given on request"),
			reads: localize('scoreModels.legatoReads', "Whole typeset scores of one page or more, trained on PDMX-Synth, pages engraved from the public-domain scores of MuseScore"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [music.any],
			eachImage: image.page,
			writes: ['ABC'],
			hathor: 'no',
			where: huggingFace,
			gated: true,
			licences: ['MIT'],
			year: 2025,
			results: localize('scoreModels.legatoResults', "The normalised edit distance of music recognition (OMR-NED) and the tree edit distance of MusicXML (TEDn) on several sets of typeset scores"),
			describedIn: localize('scoreModels.legatoCite', "Yang et al. (2025)"),
			describedInUrl: 'https://arxiv.org/pdf/2506.19065',
		},
		{
			id: 'legato2',
			name: 'LEGATO 2',
			url: 'https://huggingface.co/guang-yang/legato-2',
			models: 'legato-2',
			reads: localize('scoreModels.legato2Reads', "Whole typeset scores, their systems found by a detector, then each transcribed"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [music.any],
			eachImage: image.page,
			writes: ['ABC'],
			hathor: 'no',
			where: huggingFace,
			gated: true,
			licences: [localize('scoreModels.authorsTerms', "The Authors' Terms")],
			year: 2026,
			architecture: localize('scoreModels.legato2Architecture', "A YOLO detector of systems and a transcriber"),
			describedIn: localize('scoreModels.legato2Cite', "Yang, Zheng, Ebert and Smith (2026)"),
			describedInUrl: 'https://arxiv.org/pdf/2607.05769',
		},
		{
			id: 'homr',
			name: 'homr',
			url: 'https://github.com/liebharc/homr/releases/tag/onnx_checkpoints',
			models: localize('scoreModels.homrModels', "segnet, the Transformer's encoder and decoder, staff_relations, staff_pieces and numbers"),
			reads: localize('scoreModels.homrReads', "Photographs and PDFs of a page: its staves found by segmentation, each then read by a Transformer"),
			scoreType: modernStaff,
			written: [written.printed, written.engraved],
			music: [music.any],
			eachImage: image.page,
			writes: ['MusicXML'],
			hathor: 'part',
			hathorHint: localize('scoreModels.homrHathor', "Hathor.jl runs homr's models in Julia: it finds the staves and systems of a page and reads each stave and its voices, as homr does; the MusicXML homr writes from them, it does not"),
			where: gitHub,
			gated: false,
			licences: ['CC BY-SA 4.0'],
			year: 2024,
			architecture: localize('scoreModels.homrArchitecture', "oemer's UNet to segment the page and a Transformer from Polyphonic-TrOMR for each stave; its code under AGPL-3.0"),
		},
		{
			id: 'oemer',
			name: 'oemer',
			url: 'https://github.com/BreezeWhite/oemer/releases/tag/checkpoints',
			models: '1st_model, 2nd_model',
			reads: localize('scoreModels.oemerReads', "Photographs of a page, its symbols found by two segmentation networks, then put together by rules"),
			scoreType: modernStaff,
			written: [written.printed, written.engraved],
			music: [music.any],
			eachImage: image.page,
			writes: ['MusicXML'],
			hathor: 'no',
			where: gitHub,
			gated: false,
			licences: ['MIT'],
			year: 2021,
			describedIn: localize('scoreModels.oemerCite', "Wu (2022)"),
			describedInUrl: 'https://doi.org/10.5281/zenodo.6350268',
		},
		{
			id: 'tromr',
			name: 'TrOMR',
			url: 'https://github.com/NetEase/Polyphonic-TrOMR',
			models: 'img2score_epoch47',
			reads: localize('scoreModels.tromrReads', "One stave of polyphonic music, engraved or printed and photographed"),
			scoreType: modernStaff,
			written: [written.engraved, written.printed],
			music: [music.any],
			eachImage: image.stave,
			writes: [localize('scoreModels.tromrTokens', "TrOMR's Tokens")],
			hathor: 'no',
			where: gitHub,
			gated: false,
			licences: ['Apache-2.0'],
			year: 2023,
			architecture: localize('scoreModels.tromrArchitecture', "A Transformer encoder and decoder, with separate tokens for rhythm, pitch and accidentals"),
			describedIn: localize('scoreModels.tromrCite', "Li, Liu, Jin, Cai and Li (2023)"),
			describedInUrl: 'https://arxiv.org/pdf/2308.09370',
		},
		{
			id: 'audiveris',
			name: 'Audiveris',
			url: 'https://github.com/Audiveris/audiveris/releases',
			models: localize('scoreModels.audiverisModels', "The classifier of glyphs of each version"),
			reads: localize('scoreModels.audiverisReads', "Printed pages, scanned or engraved, read by an application in Java that finds staves and symbols, classifies each glyph by a trained network, and lets the user correct the result"),
			scoreType: modernStaff,
			written: [written.printed, written.engraved],
			music: [music.any],
			eachImage: image.page,
			writes: ['MusicXML'],
			hathor: 'no',
			where: gitHub,
			gated: false,
			licences: ['AGPL-3.0'],
		},
		{
			id: 'jazzmus',
			name: 'Jazzmus',
			url: 'https://huggingface.co/JuanCarlosMartinezSevilla/jazzmus-model',
			models: 'jazzmus-model',
			reads: localize('scoreModels.jazzmusReads', "Handwritten jazz lead sheets, their melody and chord symbols: a whole page, its staves found by a detector, then each read"),
			scoreType: modernStaff,
			written: [written.handwritten],
			music: [music.jazz],
			eachImage: image.page,
			writes: ['**kern', '**mxhm'],
			hathor: 'yes',
			hathorHint: localize('scoreModels.jazzmusHathor', "Hathor.jl reads jazzmus-model in Julia (read_lead_sheet): it finds the staves of a page with the authors' YOLO11 detector and reads each, its weights downloaded from Hugging Face at a fixed commit and checked by their SHA-256"),
			where: huggingFace,
			gated: false,
			licences: ['MIT'],
			year: 2026,
			architecture: localize('scoreModels.jazzmusArchitecture', "The Sheet Music Transformer, fine-tuned from smt-grandstaff on JAZZMUS, with a YOLOv11 detector of staves"),
			describedIn: localize('scoreModels.jazzmusCite', "Martinez-Sevilla, Foscarin, Garcia-Iasci, Rizo, Calvo-Zaragoza and Widmer (2025)"),
			describedInUrl: 'https://arxiv.org/pdf/2509.05329',
		},
		{
			id: 'ricordi',
			name: localize('scoreModels.ricordiName', "Ricordi Archive Classifiers"),
			url: 'https://doi.org/10.5281/zenodo.11186096',
			models: 'DenseNet, ResNet, GoogLeNet',
			reads: localize('scoreModels.ricordiReads', "Small images from the autographs of Verdi, Puccini and others in the Ricordi archive: music against the noise of digitisation, or one of 11 classes, such as single notes, chords, clefs, erasures, page borders and handwritten or printed text"),
			scoreType: modernStaff,
			written: [written.handwritten],
			music: [],
			eachImage: image.fragment,
			writes: [localize('scoreModels.symbolClasses', "Classes of Symbols")],
			hathor: 'yes',
			hathorHint: localize('scoreModels.ricordiHathor', "Hathor.jl reads whole pages in Julia: the staff lines removed by Gallego and Calvo-Zaragoza's model, as the authors remove them (remove_staff_lines), the page cut into blobs as they cut it (ricordi_blobs), and each blob classified by any of the six classifiers (load_ricordi, classify_blob). The classifiers' weights are read from the Zenodo archive by their bytes alone, without the rest of its 8 GB, and checked by their SHA-256"),
			where: 'Zenodo',
			gated: false,
			licences: ['CC BY-SA 4.0'],
			year: 2024,
			architecture: localize('scoreModels.ricordiArchitecture', "Classifiers of images, DenseNet, ResNet and GoogLeNet, which say what a fragment holds, not its notes"),
			describedIn: localize('scoreModels.ricordiCite', "Simonetta, Mondal, Ludovico and Ntalampiras (2024)"),
			describedInUrl: 'https://doi.org/10.1145/3678299.3678324',
		},
		{
			id: 'musvit',
			name: 'MuSViT',
			url: 'https://huggingface.co/PRAIG/musvit',
			models: 'musvit, musvit-light',
			reads: localize('scoreModels.musvitReads', "Any page of sheet music: an encoder trained on 9.7 million pages of IMSLP, published with heads for whole pages, for staves and for the detection of symbols, from which a reader is adapted"),
			scoreType: modernStaff,
			written: [written.printed, written.handwritten],
			music: [music.any],
			eachImage: image.page,
			writes: [localize('scoreModels.byItsHead', "By Its Head")],
			hathor: 'no',
			where: huggingFace,
			gated: true,
			licences: ['CC BY-NC-SA 4.0'],
			year: 2025,
			architecture: localize('scoreModels.musvitArchitecture', "A vision Transformer (ViT) trained as a masked autoencoder; its head for staves a BiLSTM read by connectionist temporal classification (CTC), fine-tuned with LoRA"),
			// allow-any-unicode-next-line
			describedIn: localize('scoreModels.musvitCite', "Peñarrubia et al. (2026)"),
			describedInUrl: 'https://arxiv.org/pdf/2606.31811',
		},
	];
}

/** The columns of PollisATR.score_models, in their order, with their SQL types. */
export const SCORE_MODEL_COLUMNS = {
	id: 'VARCHAR PRIMARY KEY', name: 'VARCHAR', url: 'VARCHAR', models: 'VARCHAR', reads: 'VARCHAR', score_type: 'VARCHAR', written: 'VARCHAR[]', music: 'VARCHAR[]', each_image: 'VARCHAR',
	writes: 'VARCHAR[]', hathor_reads: 'VARCHAR', hathor_note: 'VARCHAR', source: 'VARCHAR', gated: 'BOOLEAN', licences: 'VARCHAR[]', year: 'INTEGER', architecture: 'VARCHAR', results: 'VARCHAR',
	described_in: 'VARCHAR', described_in_url: 'VARCHAR',
} as const;

/** What PollisATR.score_models holds, as its comment in the database says. */
export const SCORE_MODEL_COMMENT = 'Published models of music recognition whose weights can be downloaded, one family of models a row, written by Pollis each time it opens PollisATR, as Explore > Automatic Score Transcription > Browse Music Recognition Models by Score Type... lists them: its name, the models it publishes, what it reads, the notation (score_type), how its training scores were made (written: engraved by computer, printed or handwritten), the music it reads, what one image holds (each_image), the encodings it writes, whether Hathor.jl reads it (hathor_reads: yes, part or no), where its weights are (source) and whether they are gated, their licences, the year they were first published, its architecture, its published results and the work that describes it; a value no source gives is null.';

/** The rows of PollisATR.score_models. */
export function scoreModelTable(): readonly object[] {
	return scoreModels().map(model => ({
		id: model.id, name: model.name, url: model.url, models: model.models, reads: model.reads, score_type: model.scoreType, written: model.written, music: model.music, each_image: model.eachImage,
		writes: model.writes, hathor_reads: model.hathor, hathor_note: model.hathorHint ?? null, source: model.where, gated: model.gated, licences: model.licences, year: model.year ?? null,
		architecture: model.architecture ?? null, results: model.results ?? null, described_in: model.describedIn ?? null, described_in_url: model.describedInUrl ?? null,
	}));
}
