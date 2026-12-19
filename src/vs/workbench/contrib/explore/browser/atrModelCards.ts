/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { ICatalogueCardSection } from '../../model/browser/webviews/scaffoldCatalogue.js';

/*
 * The codes and cards of the models Text Recognition Models by Script Type knows. A code is of 3 to 6 capitals and digits, starting
 * with a letter: a shortening of the published name, never invented; the digits of a version, size or variant at the end,
 * only when the page has more than one; a language model of characters has the code of its recognition model and 6G.
 * A code once given stays: a new release gets a new code, and no code is used twice. Models fine-tuned and published by
 * Seshat.jl get codes that start with SH; a model the user fine-tunes gets the code the user gives it, as PollisATR
 * records it.
 */

/** The card of a model: its code, the name Seshat.jl loads it by, its key points and its texts. */
export interface IAtrModelCard {
	readonly code: string;
	/** How Seshat.jl loads it, when it does. */
	readonly seshat?: string;
	readonly keyPoints: readonly string[];
	/** The model itself: its parts and what they do. */
	readonly model: string;
	/** Its scripts, languages and training corpora; left out where the model's row says all its sources say. */
	readonly scripts?: string;
	readonly languages?: string;
	readonly corpora?: string;
	/** Further parts, after those, as its error rates on each language. */
	readonly more?: readonly ICatalogueCardSection[];
}

/**
 * The error rates of Kraken's PP-OCRv6 [Medium] on the test lines of each language, as the Metrics table of its record
 * (zenodo.org/records/21788410) gives them: the language, its lines, the characters and words wrong (%), and whether its
 * test lines are synthetic only (marked there by a double dagger).
 */
const PPOCR_RATES: readonly (readonly [language: string, lines: number, cer: number, wer: number, synthetic: boolean])[] = [
	['Ancient Greek', 451, 7.21, 44.03, false],
	['Arabic', 1926, 9.38, 38.90, false],
	['Catalan', 128, 2.10, 11.84, false],
	['Church Slavonic', 6599, 7.53, 33.66, false],
	['Classical Armenian', 3580, 0.06, 0.35, true],
	['Corsican', 50, 0.58, 3.14, false],
	['Czech', 922, 7.38, 37.14, false],
	['Danish', 25, 0.48, 4.46, false],
	['Dutch', 4384, 6.86, 27.85, false],
	['English', 2005, 5.90, 20.35, false],
	['Finnish', 7907, 0.63, 3.97, false],
	['French', 5967, 7.56, 14.63, false],
	['Georgian', 394, 12.75, 51.15, false],
	['German', 3007, 1.62, 7.20, false],
	['German (shorthand)', 830, 17.46, 47.69, false],
	['Geʽez', 2992, 0.11, 0.46, true],
	['Hebrew', 3426, 5.06, 14.21, false],
	['Hungarian', 38, 2.40, 16.67, false],
	['Irish', 2824, 0.14, 0.68, true],
	['Italian', 2611, 2.89, 10.90, false],
	['Latin', 5748, 6.45, 23.91, false],
	['Latvian', 2397, 0.29, 1.56, true],
	['Lithuanian', 2615, 0.48, 2.45, true],
	['Malayalam', 59, 26.18, 84.96, false],
	['Middle Dutch', 3014, 6.77, 25.42, false],
	['Middle French', 3970, 3.41, 15.46, false],
	['Multilingual (mixed)', 241, 1.00, 5.42, false],
	['Norwegian', 2335, 5.22, 19.27, false],
	['Ottoman Turkish', 451, 5.92, 27.19, false],
	['Persian', 990, 4.66, 20.46, false],
	['Polish', 2766, 0.42, 2.44, false],
	['Portuguese', 2763, 10.06, 38.45, false],
	['Romanian', 2412, 0.38, 1.85, true],
	['Russian', 3053, 12.34, 37.21, false],
	['Serbian (Cyrillic)', 2789, 0.04, 0.21, true],
	['Slovak', 1550, 2.62, 10.70, false],
	['Slovenian', 2741, 1.34, 3.02, true],
	['Spanish', 5465, 4.49, 17.61, false],
	['Swedish', 3555, 3.56, 16.61, false],
	['Syriac', 1801, 4.80, 21.72, false],
	['Ukrainian', 1253, 5.27, 21.96, false],
	['Urdu', 1656, 3.77, 16.77, false],
	['Yiddish', 4320, 4.49, 16.24, false],
];

/** The cards, made once. */
let cardsMade: ReadonlyMap<string, IAtrModelCard> | undefined;

/** The cards of the models the page knows, by the `file` of their entries, which does not change with the language of Pollis. */
export function atrModelCards(): ReadonlyMap<string, IAtrModelCard> {
	cardsMade ??= makeCards();
	return cardsMade;
}

/** The cards of the models the page knows, made with `localize`. */
function makeCards(): ReadonlyMap<string, IAtrModelCard> {
	const ported = localize('atrModelCards.ported', "Seshat.jl runs it in Julia");
	const installed = localize('atrModelCards.installed', "Installed with Seshat.jl");
	// The reading models Kraken runs whose networks are written in VGSL, as the vignette of Seshat.jl describes them
	const krakenNetwork = localize('atrModelCards.krakenNetwork', "One of the reading models Kraken runs, its network written in VGSL, Kraken's short code for networks: convolutions, filters that pick out pen strokes, then LSTM layers that read the narrow columns of the line in order, remembering what came before. It is trained with CTC (Connectionist Temporal Classification), which learns to read a line without being told where each letter lies in it (Graves et al., 2006).");
	const laiaNetwork = localize('atrModelCards.laiaNetwork', "PyLaia's LaiaCRNN (Puigcerver, 2017): four convolutions of 12, 24, 48 and 48 channels, with a max pooling of 2 by 2 after the first, second and fourth, then three bidirectional LSTM layers of 256 units, which read the line in both directions; its outputs are read by CTC, one character or blank for each column.");
	const sixGram = localize('atrModelCards.sixGram', "Six-grams of characters in the ARPA format, a text file: the probability of each character after the five before it, and of each after fewer, to back off to when those five were not seen in its text. A recognition model reads with it by adding its probabilities, weighted, to its own, so that the reading prefers the sequences of characters of its text.");
	const parseq = localize('atrModelCards.parseq', "PARSeq (Bautista and Atienza, 2022): a Vision Transformer of 12 blocks that reads the line in patches of 4 by 8 pixels, and a transformer decoder that writes it a character at a time, then reads it again with all the other characters in view.");
	// PaddlePaddle's mobile recognition models of PP-OCRv5 of one script each
	const ppo5Model = localize('atrModelCards.ppo5Model', "A convolutional backbone, PP-LCNetV3, of depthwise separable convolutions, each of which sums several convolutions in training and is one in reading; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high. Trained by PaddlePaddle from PP-OCRv5's recognition model (Cui et al., 2025), with PaddleOCR, in Python with PaddlePaddle, then published as safetensors files with the names of its port to Transformers.");
	const kotenScripts = localize('atrModelCards.kotenScripts', "Kanji, Hiragana and Katakana in Kuzushiji, the cursive style of Japanese writing of the classical books of Minna de Honkoku, with their Hentaigana, which it writes as the standard Hiragana.");
	const kotenLanguages = localize('atrModelCards.kotenLanguages', "Classical Japanese. Japanese editions of Classical Chinese texts make up about 1.5% of its training images.");
	const kotenCorpora = localize('atrModelCards.kotenCorpora', "Minna de Honkoku, the transcriptions of the classical books of Japan held by the National Diet Library, to the end of the Edo period (1868), written by hand and printed from woodblocks.");
	const catmusScripts = localize('atrModelCards.catmusScripts', "Latin script, in the hands the CATMuS Medieval dataset records for its lines, after Derolez's typology: Caroline minuscule, Textualis, Semitextualis, Cursiva, Hybrida, Semihybrida and Humanistica (Clérice et al., 2024).");
	const catmusPrint = (size: string): IAtrModelCard => ({
		code: `CPR${size.charAt(0)}`,
		...(size === 'Large' ? { seshat: 'load_model(:catmus_print_large)' } : {}),
		keyPoints: [
			localize('atrModelCards.catmusPrintPoint1', "A recognition model of printed books of the 16th to the 21st century, in Latin script"),
			localize('atrModelCards.catmusPrintPoint2', "CATMuS-Print [{0}], one of three sizes, Large, Small and Tiny, each published once, in January 2024", size),
			...(size === 'Large' ? [installed, ported] : [localize('atrModelCards.catmusPrintKraken', "Kraken runs it; Seshat.jl does not run it as a checked port, but can read it through Load, in Steps 3.1 and 4.1 of the Transcribe a Document panel")]),
		],
		model: krakenNetwork,
		languages: localize('atrModelCards.catmusPrintLanguages', "French, Spanish, German, English, Corsican, Catalan, Latin and Italian."),
		corpora: localize('atrModelCards.catmusPrintCorpora', "The data of several projects, as its record says, published as no corpus of its own."),
	});
	const cards: readonly (readonly [string, IAtrModelCard])[] = [
		['catmus-medieval-1.6.0.mlmodel', {
			code: 'CMED',
			seshat: 'load_model(:catmus_medieval)',
			keyPoints: [
				localize('atrModelCards.cmedPoint1', "A recognition model of medieval manuscripts in Latin script, of the 8th to the 16th century"),
				localize('atrModelCards.cmedPoint2', "Pollis's Default Recognition Model, installed with Seshat.jl, which runs it in Julia"),
				localize('atrModelCards.cmedPoint3', "Its transcriptions copy the page as written: abbreviations as the scribe wrote them, and each accent or mark a character of its own (NFD)"),
			],
			model: krakenNetwork,
			scripts: catmusScripts,
			languages: localize('atrModelCards.cmedLanguages', "Latin, Old French, Middle French, Italian, Castilian, Catalan and Navarrese, as its description gives them."),
			corpora: localize('atrModelCards.cmedCorpora', "CATMuS Medieval, a collection of transcribed pages of more than 200 medieval manuscripts (Clérice et al., 2024); the model is described by Pinche et al. (2026)."),
		}],
		['blla.mlmodel', {
			code: 'BLLA',
			seshat: 'load_segmenter(:default_segmentation)',
			keyPoints: [
				localize('atrModelCards.bllaPoint1', "The line detection model Kraken runs by default, and Pollis's Default Segmentation Model"),
				localize('atrModelCards.bllaPoint2', "Finds the lines of a page, each with its baseline and outline, and its blocks of text, in manuscripts and print"),
				localize('atrModelCards.bllaPoint3', "Seshat.jl runs it in Julia: on the 91 test pages of ICDAR 2026, the same 6,924 lines as Kraken 7.2, with the same baselines, outlines, blocks and reading order, to the pixel"),
			],
			model: localize('atrModelCards.bllaModel', "Baseline Layout Analysis (Kiessling, 2020). Its network looks at the page in colour, scaled to 1,800 pixels high: five convolutions, each followed by a group normalisation; LSTM layers along the rows and the columns, so that each point is seen in the context of its row and column; and a last layer that gives four maps of the page, how likely each point is to be the start of a line, the end of a line, a baseline or part of a block of text. The lines and blocks are drawn from those maps."),
		}],
		['medium.safetensors', {
			code: 'PPO6MK',
			seshat: 'load_model(:ppocr_medium)',
			keyPoints: [
				localize('atrModelCards.ppo6mkPoint1', "The recognition model Kraken runs by default since Kraken 7.3, of manuscripts and print"),
				localize('atrModelCards.ppo6mkPoint2', "Writes 1,622 characters, of the 43 languages and 10 scripts of the table of its training data"),
				localize('atrModelCards.ppo6mkPoint3', "3.91% of characters and 14.98% of words wrong over all the lines of its test set, as its record gives them"),
				localize('atrModelCards.ppo6mkPoint4', "Installed with Seshat.jl, which runs it in Julia"),
			],
			model: localize('atrModelCards.ppo6mkModel', "PP-OCRv6 as Kraken has it, the medium of its three sizes, tiny, small and medium (Kiessling, 2026). A convolutional backbone, PPLCNetV4, reads the line in colour; a neck of SVTR blocks lets each column of the line look at every other column (multi-head self-attention); and a CTC head reads the line character by character. Trained with Kraken on three NVIDIA H100, for 12 epochs, on lines normalised to Unicode NFD."),
			scripts: localize('atrModelCards.ppo6mkScripts', "Arabic, Armenian, Cyrillic, Ethiopic, Georgian, Greek, Hebrew, Latin, Malayalam and Syriac, and German shorthand, as the table of training data of its record gives them."),
			languages: localize('atrModelCards.ppo6mkLanguages', "Ancient Greek, Arabic, Catalan, Church Slavonic, Classical Armenian, Corsican, Czech, Danish, Dutch, English, Finnish, French, Georgian, German, Geʽez, Hebrew, Hungarian, Irish, Italian, Latin, Latvian, Lithuanian, Malayalam, Middle Dutch, Middle French, Norwegian, Occitan, Ottoman Turkish, Persian, Picard, Polish, Portuguese, Romanian, Russian, Serbian, Slovak, Slovenian, Spanish, Swedish, Syriac, Ukrainian, Urdu and Yiddish. The lines of Classical Armenian and Geʽez are synthetic only."),
			corpora: localize('atrModelCards.ppo6mkCorpora', "160 published datasets, which its record links to, 55 private ones that its table counts, and synthetic lines made with pangoline. Its test pages, 5% of the pages of each language and at most 100, come from the same documents as its training pages."),
			more: [{
				heading: localize('atrModelCards.ppo6mkRatesHeading', "Error Rates by Language"),
				text: localize('atrModelCards.ppo6mkRatesIntro', "As its record gives them, on the test lines of each language, which come from the same documents as its training lines; eight languages are tested on synthetic lines only."),
				rows: PPOCR_RATES.map(([language, lines, cer, wer, synthetic]) => ({
					label: language,
					text: synthetic
						? localize('atrModelCards.ppo6mkRateSynthetic', "{0}% of characters and {1}% of words wrong, on {2} synthetic lines", cer.toFixed(2), wer.toFixed(2), lines.toLocaleString())
						: localize('atrModelCards.ppo6mkRate', "{0}% of characters and {1}% of words wrong, on {2} lines", cer.toFixed(2), wer.toFixed(2), lines.toLocaleString()),
				})),
			}],
		}],
		['ndlocr-lite', {
			code: 'NDL',
			seshat: 'load_model(:ndlocr_lite)',
			keyPoints: [
				localize('atrModelCards.ndlPoint1', "The National Diet Library's light recognition model of Japanese print, from the end of the Edo period (1868) on, handwriting in those documents included"),
				localize('atrModelCards.ndlPoint2', "Three PARSeq networks, for lines of at most 30, 50 and 100 characters, and 7,141 characters"),
				localize('atrModelCards.ndlPoint3', "Seshat.jl runs it in Julia; its layout model, DEIMv2, is not ported"),
			],
			model: localize('atrModelCards.ndlModel', "{0} Its three networks are of the same kind, for lines 24 pixels high and 256, 384 and 768 wide, as ONNX files, with its list of characters, NDLmoji.yaml. Trained by the National Diet Library with the code of PARSeq, in Python with PyTorch.", parseq),
			scripts: localize('atrModelCards.ndlScripts', "Kanji, Hiragana, Katakana and Latin; among its characters, 54 Greek letters without accents."),
			languages: localize('atrModelCards.ndlLanguages', "Japanese."),
			corpora: localize('atrModelCards.ndlCorpora', "Not published. NDLOCR, which it lightens, was trained on the National Diet Library's datasets of its digitised books and magazines."),
		}],
		['rtmdet-s-1280x1280.onnx', {
			code: 'NKLD',
			seshat: 'load_segmenter(:ndlkotenocr_lite_layout)',
			keyPoints: [
				localize('atrModelCards.nkldPoint1', "The line detection model of NDLkotenOCR-Lite, the National Diet Library's application for the classical books of Japan"),
				localize('atrModelCards.nkldPoint2', "Gives a box around each line, the lines put in reading order"),
				ported,
			],
			model: localize('atrModelCards.nkldModel', "RTMDet-S (Lyu et al., 2022): a convolutional backbone, CSPNeXt, looks at the page at three scales; a neck passes what each scale finds to the others; and a head gives, at each point of each scale, a box and how likely it is to hold a line. Each page is padded to a square and scaled to 1,024 by 1,024 pixels, and the lines are the boxes that score above 0.3. Trained by the National Diet Library with MMDetection, its backbone from CSPNeXt-S trained on ImageNet, the rest from the start."),
			scripts: kotenScripts,
			languages: kotenLanguages,
			corpora: localize('atrModelCards.nkldCorpora', "The classical books of the National Diet Library's NDL-DocL dataset, with one kind of region, a line of text."),
		}],
		['ndlkotenocr-lite', {
			code: 'NKL',
			seshat: 'load_model(:ndlkotenocr_lite)',
			keyPoints: [
				localize('atrModelCards.nklPoint1', "The recognition model of NDLkotenOCR-Lite, for the classical books of Japan, written by hand or printed from woodblocks"),
				localize('atrModelCards.nklPoint2', "One PARSeq network, for lines of at most 100 characters, and 7,141 characters"),
				ported,
			],
			model: localize('atrModelCards.nklModel', "{0} One network, for lines 32 pixels high and 384 wide, as an ONNX file, with its list of characters, NDLmoji.yaml; a line taller than wide is turned a quarter to the left first. Trained by the National Diet Library with the code of PARSeq, in Python with PyTorch.", parseq),
			scripts: kotenScripts,
			languages: kotenLanguages,
			corpora: kotenCorpora,
		}],
		['ndlkotenocr', {
			code: 'NKOT',
			seshat: 'load_model(:ndlkotenocr)',
			keyPoints: [
				localize('atrModelCards.nkotPoint1', "The recognition model of NDLkotenOCR, the National Diet Library's application for the classical books of Japan"),
				localize('atrModelCards.nkotPoint2', "A TrOCR network that writes characters and pieces of words of its vocabulary of 5,000"),
				localize('atrModelCards.nkotPoint3', "Seshat.jl runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			],
			model: localize('atrModelCards.nkotModel', "TrOCR (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels in patches of 16 by 16, and a RoBERTa decoder of 12 layers writes its text a token at a time, keeping the four likeliest texts as it goes. Trained by the National Diet Library in Python with Hugging Face's Transformers 4.30.2 and PyTorch; its training script is published with NDLkotenOCR."),
			scripts: kotenScripts,
			languages: localize('atrModelCards.nkotLanguages', "Classical Japanese. The README of NDLkotenOCR describes it as reading Japanese books to the end of the Edo period and Chinese books (kanseki) to the end of the Qing dynasty."),
			corpora: kotenCorpora,
		}],
		['pp-ocrv6-medium-det', {
			code: 'PPO6MD',
			seshat: 'load_segmenter(:pp_ocrv6_medium_det)',
			keyPoints: [
				localize('atrModelCards.ppo6mdPoint1', "PaddlePaddle's line detection model of PP-OCRv6, of medium size (Zhang et al., 2026)"),
				localize('atrModelCards.ppo6mdPoint2', "Gives a box of four corners around each line, turned with it"),
				localize('atrModelCards.ppo6mdPoint3', "Installed with Seshat.jl, which runs it in Julia"),
			],
			model: localize('atrModelCards.ppo6mdModel', "A convolutional backbone, PP-LCNetV4, looks at the page at four scales; a neck joins them; and the head of Differentiable Binarization (Liao et al., 2020) gives a map of how likely each point is to lie on text. The page is kept at its size, its sides rounded to multiples of 32, and each patch of the map above 0.3 becomes a line. Trained by PaddlePaddle with PaddleOCR, in Python with PaddlePaddle."),
		}],
		['pp-ocrv6-medium-rec', {
			code: 'PPO6MR',
			seshat: 'load_model(:pp_ocrv6_medium_rec)',
			keyPoints: [
				localize('atrModelCards.ppo6mrPoint1', "PaddlePaddle's recognition model of PP-OCRv6, of medium size (Zhang et al., 2026), for Chinese, Japanese and English"),
				localize('atrModelCards.ppo6mrPoint2', "Writes 18,709 characters, 15,908 of them Han, Simplified and Traditional"),
				localize('atrModelCards.ppo6mrPoint3', "The network of Kraken's PP-OCRv6 Multilingual, with other weights and characters"),
				localize('atrModelCards.ppo6mrPoint4', "Installed with Seshat.jl, which runs it in Julia"),
			],
			model: localize('atrModelCards.ppo6mrModel', "A convolutional backbone, PP-LCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head of 18,710 outputs that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high. Trained by PaddlePaddle with PaddleOCR, in Python with PaddlePaddle, then published as safetensors files with the names of its port to Transformers."),
			scripts: localize('atrModelCards.ppo6mrScripts', "Simplified and Traditional Chinese, Hiragana, Katakana and Latin; Greek letters as mathematical symbols, without accents or final sigma."),
			languages: localize('atrModelCards.ppo6mrLanguages', "Chinese, English and Japanese, as Seshat.jl records them."),
		}],
		['ppocrv5-devanagari', {
			code: 'PPO5DV',
			seshat: 'load_model(:ppocrv5_devanagari)',
			keyPoints: [
				localize('atrModelCards.ppo5dvPoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Devanagari, for Hindi, Sanskrit and the other languages written in it, and for digits"),
				localize('atrModelCards.ppo5dvPoint2', "Writes 569 characters: 122 of Devanagari, 142 Latin letters, 50 Greek, digits and signs"),
				localize('atrModelCards.ppo5dvPoint3', "A line error rate of 15.04%, the share of its test lines not read exactly right, as PaddleOCR's documentation gives it, on test lines it does not publish"),
				localize('atrModelCards.ppo5dvPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5dvScripts', "Devanagari, with Latin and Greek letters."),
			languages: localize('atrModelCards.ppo5dvLanguages', "Hindi and Sanskrit, as PaddleOCR's documentation names them, and other languages written in Devanagari."),
		}],
		['ppocrv5-thai', {
			code: 'PPO5TH',
			seshat: 'load_model(:ppocrv5_thai)',
			keyPoints: [
				localize('atrModelCards.ppo5thPoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Thai, for Thai, English and digits"),
				localize('atrModelCards.ppo5thPoint2', "Writes 525 characters: 82 Thai, 142 Latin letters, 50 Greek, digits and signs"),
				localize('atrModelCards.ppo5thPoint3', "A line error rate of 17.32%, the share of its test lines not read exactly right, as PaddleOCR's documentation gives it, on test lines it does not publish"),
				localize('atrModelCards.ppo5thPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5thScripts', "Thai, with Latin and Greek letters."),
			languages: localize('atrModelCards.ppo5thLanguages', "Thai and English, as PaddleOCR's documentation names them."),
		}],
		['ppocrv5-telugu', {
			code: 'PPO5TE',
			seshat: 'load_model(:ppocrv5_telugu)',
			keyPoints: [
				localize('atrModelCards.ppo5tePoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Telugu, for its script and digits"),
				localize('atrModelCards.ppo5tePoint2', "Writes 541 characters: 100 of Telugu, 142 Latin letters, 50 Greek, digits and signs"),
				localize('atrModelCards.ppo5tePoint3', "A line error rate of 12.35%, the share of its test lines not read exactly right, as PaddleOCR's documentation gives it, on test lines it does not publish"),
				localize('atrModelCards.ppo5tePoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5teScripts', "Telugu, with Latin and Greek letters."),
			languages: localize('atrModelCards.ppo5teLanguages', "Telugu, as PaddleOCR's documentation names its script."),
		}],
		['ppocrv5-tamil', {
			code: 'PPO5TA',
			seshat: 'load_model(:ppocrv5_tamil)',
			keyPoints: [
				localize('atrModelCards.ppo5taPoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Tamil, for its script and digits"),
				localize('atrModelCards.ppo5taPoint2', "Writes 514 characters: 72 of Tamil, 142 Latin letters, 50 Greek, digits and signs"),
				localize('atrModelCards.ppo5taPoint3', "A line error rate of 5.8%, the share of its test lines not read exactly right, as PaddleOCR's documentation gives it, on test lines it does not publish"),
				localize('atrModelCards.ppo5taPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5taScripts', "Tamil, with Latin and Greek letters."),
			languages: localize('atrModelCards.ppo5taLanguages', "Tamil, as PaddleOCR's documentation names its script."),
		}],
		['ppocrv5-korean', {
			code: 'PPO5KO',
			seshat: 'load_model(:ppocrv5_korean)',
			keyPoints: [
				localize('atrModelCards.ppo5koPoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Korean, with English and digits"),
				localize('atrModelCards.ppo5koPoint2', "Writes 11,945 characters: all 11,172 Hangul syllables, 332 jamo, 156 Latin letters, 49 Greek, digits and signs; no Hanja"),
				localize('atrModelCards.ppo5koPoint3', "A line error rate of 12.0%, the share of its test lines not read exactly right, as PaddleOCR's documentation gives it, on test lines it does not publish; a character error rate of 31.4% on 1,000 lines of high-school notes, as KoHandOCR's model card gives it"),
				localize('atrModelCards.ppo5koPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5koScripts', "Hangul, with Latin and Greek letters; no Hanja, the Chinese characters of Korean texts, which it cannot write."),
			languages: localize('atrModelCards.ppo5koLanguages', "Korean, as PaddleOCR's documentation names it, with English."),
		}],
		['ppocrv5-greek', {
			code: 'PPO5EL',
			seshat: 'load_model(:ppocrv5_greek)',
			keyPoints: [
				localize('atrModelCards.ppo5elPoint1', "PaddlePaddle's mobile recognition model of PP-OCRv5 for Greek"),
				localize('atrModelCards.ppo5elPoint2', "Writes 355 characters: the letters of monotonic Greek, Latin letters, digits and signs; no breathings or accents of polytonic Greek"),
				localize('atrModelCards.ppo5elPoint3', "A line error rate of 10.72%, the share of its test lines not read exactly right, as its model card gives it; 0.56% of characters and 3.15% of words wrong on 2,532 lines of the Government Gazette of the Hellenic Republic, as Seshat.jl measures them"),
				localize('atrModelCards.ppo5elPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: ppo5Model,
			scripts: localize('atrModelCards.ppo5elScripts', "Greek, monotonic, with Latin letters; neither the Greek numeral sign (΄) nor the opening guillemet («)."),
			languages: localize('atrModelCards.ppo5elLanguages', "Greek, as its model card names it."),
		}],
		['kohandocr', {
			code: 'KOHAND',
			seshat: 'load_model(:kohandocr)',
			keyPoints: [
				localize('atrModelCards.kohandPoint1', "PP-OCRv5_server_rec fine-tuned by gaebalja626 for Korean handwriting, English handwriting and handwritten formulas"),
				localize('atrModelCards.kohandPoint2', "Writes 11,945 characters: all 11,172 Hangul syllables, 332 jamo, 156 Latin letters, 49 Greek, digits and signs; no Hanja"),
				localize('atrModelCards.kohandPoint3', "A character error rate of 4.6% on 1,000 lines of high-school notes set aside from its training, as its model card gives it, against 31.4% for korean_PP-OCRv5_mobile_rec"),
				localize('atrModelCards.kohandPoint4', "Downloaded by Seshat.jl the first time, which reads PaddlePaddle's own format and runs it in Julia, its texts checked against those of PaddleOCR 3.8.0"),
			],
			model: localize('atrModelCards.kohandModel', "PP-OCRv5's server recognition model: a convolutional backbone, PP-HGNetV2, whose stages shrink a line four times down its height and once along it, its last map averaged over three rows and two columns; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head of 11,947 outputs that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high. Fine-tuned by gaebalja626 with PaddleOCR, in Python with PaddlePaddle, on 1,992,366 lines, after PP-OCRv5_server_rec's characters were replaced by PP-OCRv5's Korean ones, then published in PaddlePaddle's own format."),
			scripts: localize('atrModelCards.kohandScripts', "Hangul, with Latin and Greek letters; no Hanja, the Chinese characters of Korean texts, which it cannot write."),
			languages: localize('atrModelCards.kohandLanguages', "Korean and English, as its model card names them, and mathematical formulas."),
		}],
		['korean-handwriting-rec', {
			code: 'KOHWR',
			seshat: 'load_model(:korean_handwriting_rec)',
			keyPoints: [
				localize('atrModelCards.kohwrPoint1', "korean_PP-OCRv5_mobile_rec fine-tuned by VerifiedIdiot for Korean handwriting, single words above all, and the printed words of government forms"),
				localize('atrModelCards.kohwrPoint2', "Writes 11,947 characters: those of korean_PP-OCRv5_mobile_rec, with the won sign and the ditto mark"),
				localize('atrModelCards.kohwrPoint3', "A word error rate of 4.1% on 20,000 handwritten words set aside from its training, against 32.8% for korean_PP-OCRv5_mobile_rec, as its model card gives it"),
				localize('atrModelCards.kohwrPoint4', "Downloaded by Seshat.jl the first time, which reads its ONNX file and runs it in Julia, its probabilities checked against those of ONNX Runtime"),
			],
			model: localize('atrModelCards.kohwrModel', "A mobile recognition model of PP-OCRv5: a convolutional backbone, PP-LCNetV3, of depthwise separable convolutions, each already one convolution with a bias, as PaddleOCR prepares a model for reading; a neck of two SVTR blocks, multi-head self-attention along the line, between convolutions along it; and a CTC head of 11,949 outputs that reads the line character by character. Each line is straightened from its four corners and scaled to 48 pixels high. Fine-tuned by VerifiedIdiot from korean_PP-OCRv5_mobile_rec converted to PyTorch, in four stages: 3.86 million handwritten words; printed and handwritten words of government forms; lines of handwritten amounts, dates and telephone numbers, and students' handwritten words; and lines of handwritten signs, for which its head grew by two outputs. Then exported to ONNX."),
			scripts: localize('atrModelCards.kohwrScripts', "Hangul, with Latin and Greek letters; no Hanja, the Chinese characters of Korean texts, which it cannot write."),
			languages: localize('atrModelCards.kohwrLanguages', "Korean, as its model card names it."),
			corpora: localize('atrModelCards.kohwrCorpora', "Four datasets of AI Hub, whose terms of use are separate and which its repository does not distribute: Korean handwriting at scale, Korean characters in many forms, OCR data of education, for its training, and Korean letter images, for its evaluation; with lines of handwritten digits and signs it generated."),
		}],
		['ppocrv6-cyrillic', {
			code: 'PPO6CY',
			seshat: 'load_model(:ppocrv6_cyrillic)',
			keyPoints: [
				localize('atrModelCards.ppo6cyPoint1', "PaddlePaddle's PP-OCRv6 of medium size (Zhang et al., 2026), trained by Metrika Labs for printed and handwritten Cyrillic in 18 languages, its handwriting Russian alone"),
				localize('atrModelCards.ppo6cyPoint2', "Writes 851 characters: 409 Cyrillic, among them ѣ, і, ѳ and ѵ of Russian before 1918, 118 Latin letters, Greek letters, digits and signs"),
				localize('atrModelCards.ppo6cyPoint3', "A character error rate of 5.5% and a word error rate of 16.51% on 3,182 Russian lines of Metrika Labs' benchmark ru-ocr-benchmark-hard, as the benchmark gives them, against 34.1% and 60.65% for Tesseract 5 Best"),
				localize('atrModelCards.ppo6cyPoint4', "Downloaded by Seshat.jl the first time, which reads PaddlePaddle's own format and runs it in Julia, its texts checked against those of ONNX Runtime"),
			],
			model: localize('atrModelCards.ppo6cyModel', "A convolutional backbone, PP-LCNetV4; a neck of SVTR blocks, multi-head self-attention along the line; and a CTC head of 852 outputs that reads the line character by character. Each line is straightened from its four corners, scaled to 48 pixels high, keeping its proportions, and set on a canvas at least 640 pixels wide and half as wide again as the line, at most 3,200, as its model card prepares it. Trained by Metrika Labs on 27 million lines, from scans of documents and synthetic images, then published in PaddlePaddle's own format, as ONNX and as safetensors; its safetensors file gives no reading, its values not those of a trained network, and Seshat.jl reads its PaddlePaddle format."),
			scripts: localize('atrModelCards.ppo6cyScripts', "Cyrillic, with the letters of Russian spelling before 1918; Latin and Greek letters."),
			languages: localize('atrModelCards.ppo6cyLanguages', "Russian, Kazakh, Belarusian, Uzbek, Tajik, Ukrainian, Bulgarian, Serbian, Macedonian, Tatar, Kyrgyz, Mongolian, Bashkir, Ossetian, Chuvash, Chechen, Yakut and Avar, as its model card names them; handwriting in Russian alone."),
		}],
		['pp-doclayoutv4', {
			code: 'PPDL4',
			seshat: 'load_segmenter(:pp_doclayoutv4)',
			keyPoints: [
				localize('atrModelCards.ppdl4Point1', "PaddlePaddle's layout analysis model, that of PaddleOCR-VL-1.8 (Cui et al., 2026)"),
				localize('atrModelCards.ppdl4Point2', "Finds the regions of a page, each of one of 25 kinds, and their reading order"),
				localize('atrModelCards.ppdl4Point3', "Installed with Seshat.jl, which runs it in Julia"),
			],
			model: localize('atrModelCards.ppdl4Model', "An RT-DETR (Zhao et al., 2024): a convolutional backbone, HGNetV2; a hybrid encoder that joins what it finds at three scales; and a decoder of six layers in which 300 queries look at the page through deformable attention (Zhu et al., 2021), each query a region of four corners with a score for each of 25 kinds. Two heads give the reading order, and a third the page's roll, shear and perspective. Each page is scaled to 800 by 800 pixels, and the regions are those that score above 0.5. Trained by PaddlePaddle from the weights of PP-DocLayout_plus-L, for 200 epochs, then only its head of the page's deformation, on pages deformed on purpose."),
		}],
		['tridis-v2', {
			code: 'TRID2',
			seshat: 'load_model(:tridis_v2)',
			keyPoints: [
				localize('atrModelCards.trid2Point1', "A TrOCR model of medieval manuscripts of the 11th to the 16th century, by Sergio Torres Aguilar"),
				localize('atrModelCards.trid2Point2', "Writes pieces of words of its own vocabulary, with 522 million weights"),
				localize('atrModelCards.trid2Point3', "Seshat.jl runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			],
			model: localize('atrModelCards.trid2Model', "TrOCR-large (Li et al., 2023): a Vision Transformer of 24 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text. Trained from Microsoft's trocr-large-handwritten and a RoBERTa trained on medieval texts, as its README says."),
			scripts: localize('atrModelCards.trid2Scripts', "Latin script, in the hands of its six corpora in Table I of Torres Aguilar (2025): Textualis, Cursiva, Cursiva Antiquior, Hybrida, Humanistica and Praegothica."),
			languages: localize('atrModelCards.trid2Languages', "Latin, Old French, Middle High German and Spanish."),
			corpora: localize('atrModelCards.trid2Corpora', "Six corpora: Alcar-HOME, e-NDP, Himanis, Königsfelden Abbey, CODEA and Monumenta Luxemburgensia; 2,950 pages and 245,000 lines for training and evaluation, and 400,000 synthetic lines for pre-training."),
		}],
		['trocr-medieval-base', {
			code: 'TRMB',
			seshat: 'load_model(:trocr_medieval_base)',
			keyPoints: [
				localize('atrModelCards.trmbPoint1', "A TrOCR model of medieval manuscripts, by Medieval Data"),
				localize('atrModelCards.trmbPoint2', "Writes pieces of words of its own vocabulary, with 333 million weights"),
				localize('atrModelCards.trmbPoint3', "Seshat.jl runs it in Julia, its text of a line checked against the authoritative transcription of CREMMA Medieval LAT"),
			],
			model: localize('atrModelCards.trmbModel', "TrOCR-base (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text. Trained from Microsoft's trocr-base-handwritten, as its model card says."),
			scripts: catmusScripts,
			languages: localize('atrModelCards.trmbLanguages', "Latin, French and Spanish, as its model card gives them."),
			corpora: localize('atrModelCards.trmbCorpora', "CATMuS Medieval, as its model card says."),
		}],
		['ru-trocr-1700s', {
			code: 'RUTR18',
			seshat: 'load_model(:ru_trocr_1700s)',
			keyPoints: [
				localize('atrModelCards.rutr18Point1', "A TrOCR model of Russian printed in the civil type of the 18th century, by Maria Levchenko"),
				localize('atrModelCards.rutr18Point2', "Writes the letters ѣ, і, ѳ and ѵ of Russian spelling before 1918, in pieces of words of its own vocabulary, with 333 million weights"),
				localize('atrModelCards.rutr18Point3', "A character error rate of 1.69% and a word error rate of 5.75%, as its model card gives them"),
				localize('atrModelCards.rutr18Point4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			],
			model: localize('atrModelCards.rutr18Model', "TrOCR-base (Li et al., 2023): a Vision Transformer of 12 blocks encodes the line, scaled to 384 by 384 pixels, and a Transformer decoder of 12 layers writes its text from RoBERTa's 50,265 pieces of bytes, its output layer its input embeddings, by a beam search of 4 texts, 256 tokens at most, as its generation configuration sets it. Fine-tuned by Maria Levchenko from raxtemur's trocr-base-ru, a TrOCR-base for Russian, for 3 epochs, as its model card says."),
			scripts: localize('atrModelCards.rutr18Scripts', "Cyrillic, in the civil type of 18th-century Russian printing, with its capital and small letters and the letters ѣ, і, ѳ, ѵ and ъ."),
			languages: localize('atrModelCards.rutr18Languages', "Russian, as printed in the 18th century."),
			corpora: localize('atrModelCards.rutr18Corpora', "18th-century Russian books of the National Library of Russia, as its model card says, which does not name them."),
		}],
		['cyrillic-htr-model', {
			code: 'CYRHTR',
			seshat: 'load_model(:cyrillic_htr)',
			keyPoints: [
				localize('atrModelCards.cyrhtrPoint1', "A TrOCR model of Russian handwriting of the 17th to the 20th century, by the National Archives of Finland (Kansallisarkisto)"),
				localize('atrModelCards.cyrhtrPoint2', "Writes pieces of words of RoBERTa's vocabulary and 71 Cyrillic letters and signs it adds, among them ѣ and і, with 609 million weights"),
				localize('atrModelCards.cyrhtrPoint3', "A character error rate of 8 on about 33,400 lines, as its model card gives it, without a unit"),
				localize('atrModelCards.cyrhtrPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			],
			model: localize('atrModelCards.cyrhtrModel', "TrOCR-large (Li et al., 2023): a Vision Transformer of 24 blocks, 1,024 wide, encodes the line, scaled to 384 by 384 pixels, in patches of 16 pixels, and a Transformer decoder of 12 layers writes its text from RoBERTa's 50,265 pieces of bytes and the 71 Cyrillic letters and signs it adds, by a beam search of 4 texts, 128 tokens at most, as its generation configuration sets it. Fine-tuned by the National Archives of Finland from Microsoft's trocr-large-handwritten, as its model card says."),
			scripts: localize('atrModelCards.cyrhtrScripts', "Cyrillic, handwritten, with the letters ѣ and і of Russian spelling before 1918."),
			languages: localize('atrModelCards.cyrhtrLanguages', "Russian; its model card names the script, Cyrillic, not a language."),
			corpora: localize('atrModelCards.cyrhtrCorpora', "More than 30,000 lines of 740 pages of handwriting of the 17th to the 20th century, as its model card says, which does not name them."),
		}],
		['cyrillic-large-handwritten', {
			code: 'CYRLHW',
			seshat: 'load_model(:cyrillic_large)',
			keyPoints: [
				localize('atrModelCards.cyrlhwPoint1', "A model of Russian handwriting by the National Archives of Finland (Kansallisarkisto), of a DINOv2 encoder and a RoBERTa decoder"),
				localize('atrModelCards.cyrlhwPoint2', "Writes pieces of words of its own vocabulary of Russian, with 611 million weights; its transcriptions write ѣ as е and і as и"),
				localize('atrModelCards.cyrlhwPoint3', "A character error rate of 4.05% and a word error rate of 16.08% on 13,950 lines, as its model card gives them"),
				localize('atrModelCards.cyrlhwPoint4', "Downloaded by Seshat.jl the first time, which runs it in Julia, its texts checked against those of Transformers 5.8.1"),
			],
			model: localize('atrModelCards.cyrlhwModel', "An encoder and a decoder, as in TrOCR (Li et al., 2023): a DINOv2 of 24 blocks, 1,024 wide, encodes the line, scaled to 182 by 1,022 pixels, in patches of 14 pixels, and a RoBERTa decoder of 12 layers writes its text from 50,265 pieces of bytes of a vocabulary of its own, by a greedy search, 128 tokens at most, as its generation configuration sets it. Fine-tuned by the National Archives of Finland from their cyrillic-large-stage1 for 400 epochs, its decoder frozen in the first epochs, as its model card says."),
			scripts: localize('atrModelCards.cyrlhwScripts', "Cyrillic, handwritten above all, with some printed and typed lines; its transcriptions write ѣ as е and і as и."),
			languages: localize('atrModelCards.cyrlhwLanguages', "Russian, as its model card gives it."),
			corpora: localize('atrModelCards.cyrlhwCorpora', "121,956 lines, 7,106 of them empty, of historical documents of the National Archives of Estonia, Finland and Latvia, mostly handwritten, with table cells of UoS Data Rescue (Middleton and Singh, 2025) and strings of digits from NIST SD19 and DIDA, as its model card says."),
		}],
		['paddleocr-vl-1.8', {
			code: 'PAVL18',
			seshat: 'load_model(:paddleocr_vl)',
			keyPoints: [
				localize('atrModelCards.pavl18Point1', "PaddlePaddle's vision-language model of documents (Cui et al., 2026), which reads a line or a region of a page whole"),
				localize('atrModelCards.pavl18Point2', "Writes pieces of words of its vocabulary of 103,424, with 906 million weights"),
				localize('atrModelCards.pavl18Point3', "Seshat.jl runs it in Julia, its tokens checked against those of Transformers 5.8.1, and the Markdown of four pages against that of PaddleX 3.8.0"),
			],
			model: localize('atrModelCards.pavl18Model', "A vision encoder of SigLIP's design, of 27 layers, cuts the image, scaled to a multiple of 28 pixels each way, into patches of 14 by 14 pixels; a projector joins each block of 2 by 2 patches into one token; and a decoder, ERNIE-4.5 0.3B, of 18 layers, reads them with a prompt and writes the text a token at a time. The network of PaddleOCR-VL-1.5 and 1.6, its weights updated."),
			languages: localize('atrModelCards.pavl18Languages', "English and Chinese, with multilingual, as its model card names them; its card measures it on MDPBench, of 17 languages, and on eight languages of ethnic minorities of China."),
			corpora: localize('atrModelCards.pavl18Corpora', "Not published by name. Its model card says its recognition data were rebuilt around rare characters, the scripts of ethnic minorities, complex tables and formulas."),
		}],
		['BiblIA_01.mlmodel', {
			code: 'BIB01',
			seshat: 'load_model(:biblia)',
			keyPoints: [
				localize('atrModelCards.bib01Point1', "Daniel Stökl Ben Ezra's general recognition model of medieval Hebrew manuscripts in square script, of the 11th to the 16th century"),
				localize('atrModelCards.bib01Point2', "2.76% of characters and 8.5% of words wrong on the test pages of BiblIA, as its article gives them"),
				localize('atrModelCards.bib01Point3', "Seshat.jl runs it in Julia, its reading of a line checked against Kraken 7.2's, in display order and in the order of reading"),
			],
			model: krakenNetwork,
			scripts: localize('atrModelCards.bib01Scripts', "Hebrew square script: 3.55%, 3.61% and 1.52% of characters wrong on the pages of Ashkenazi hands, of hands written in Italy and of Sephardi hands."),
			languages: localize('atrModelCards.bib01Languages', "Hebrew and Aramaic."),
			corpora: localize('atrModelCards.bib01Corpora', "The BiblIA dataset (Stökl Ben Ezra et al., 2021): its consonants and abbreviations as written, without the vowel points. The dataset is published for non-commercial use only."),
		}],
		['Cyr02full_best.mlmodel', {
			code: 'GOCYR',
			seshat: 'load_model(:generic_old_cyrillic)',
			keyPoints: [
				localize('atrModelCards.gocyrPoint1', "Achim Rabus, Walker Riggs Thompson and Daniel Stökl Ben Ezra's recognition model of Old Cyrillic in uncial and semi-uncial hands, of the 11th to the 16th century"),
				localize('atrModelCards.gocyrPoint2', "5.7% of characters wrong, an accuracy of 94.3%, as its metadata gives it"),
				localize('atrModelCards.gocyrPoint3', "Seshat.jl runs it in Julia, its reading of three lines of the Codex Suprasliensis checked against Kraken 7.2's"),
			],
			model: krakenNetwork,
			scripts: localize('atrModelCards.gocyrScripts', "Cyrillic, in uncial and semi-uncial hands; 222 characters."),
			languages: localize('atrModelCards.gocyrLanguages', "Old Church Slavonic and Russian Church Slavonic."),
			corpora: localize('atrModelCards.gocyrCorpora', "Parts of the Russian Church Slavonic Great Reading Menology (16th century), the Old Church Slavonic Codex Suprasliensis (11th century) and an 11th-century manuscript of the Catecheses of Cyril of Jerusalem, prepared in Transkribus, as its record says."),
		}],
		['crnn-church-slavonic', {
			code: 'CRNNCS',
			seshat: 'load_model(:crnn_church_slavonic)',
			keyPoints: [
				localize('atrModelCards.crnncsPoint1', "Achim Rabus's recognition model of Church Slavonic manuscripts, PyLaia's network written in his own PyTorch"),
				localize('atrModelCards.crnncsPoint2', "2.89% of characters wrong on 20,679 lines of 205 pages held out for validation, as its model card gives it"),
				localize('atrModelCards.crnncsPoint3', "Seshat.jl runs it in Julia as PyLaia's network, its reading of three lines of the Codex Suprasliensis checked against his network's, run in PyTorch with his weights"),
			],
			model: localize('atrModelCards.crnncsModel', "PyLaia's LaiaCRNN (Puigcerver, 2017) in Achim Rabus's own PyTorch: four convolutions of 12, 24, 48 and 48 channels, each with a bias and a leaky ReLU of slope 0.2, with a max pooling of 2 by 2 after the first, second and fourth, then three bidirectional LSTM layers of 256 units, which read the line in both directions, and an output of 153 labels, read with CTC. Each line is scaled to 128 rows, its grey taken from -1 to 1."),
			scripts: localize('atrModelCards.crnncsScripts', "Cyrillic, with titlos, abbreviation marks and diacritics; 152 characters."),
			languages: localize('atrModelCards.crnncsLanguages', "Church Slavonic, mostly of the East Slavic recension, with South Slavic material."),
			corpora: localize('atrModelCards.crnncsCorpora', "309,959 lines of 2,643 pages, exported from Transkribus, those of the model of Church Slavonic handwriting that Elena Renje trained for the QuantiSlav project: the Codex Suprasliensis, the Catecheses of Cyril of Jerusalem, Methodius of Olympus's Symposion and large parts of the March and May volumes of the Great Reading Menology, with the Apostolos of its June volume."),
		}],
		['CLLG - 3.safetensors', {
			code: 'CLLG',
			seshat: 'load_model(:cllg_polytonic_greek)',
			keyPoints: [
				localize('atrModelCards.cllgPoint1', "Antonia Karamolegkou, Thibault Clérice and their co-authors' recognition model of printed polytonic Greek, with the Latin of translations and apparatus"),
				localize('atrModelCards.cllgPoint2', "3.93% of characters and 21.63% of words wrong on pages of Greek held out, as its record gives them after NFKD; 3.11% and 15.29% on 1,750 lines of Pogretra, as Seshat.jl measures them"),
				localize('atrModelCards.cllgPoint3', "Seshat.jl runs it in Julia as PP-OCRv6 [Medium], its reading of six lines of Kinkel's Epicorum Graecorum Fragmenta (Teubner, 1877) checked against Kraken 7.2's"),
			],
			model: localize('atrModelCards.cllgModel', "PP-OCRv6 [Medium] as Kraken has it (Kiessling, 2026): a convolutional backbone, PPLCNetV4, reads the line in colour; a neck of SVTR blocks lets each column of the line look at every other column (multi-head self-attention); and a CTC head reads the line character by character. Each line is scaled to 96 pixels high."),
			scripts: localize('atrModelCards.cllgScripts', "Greek, polytonic, with Latin letters; 281 characters."),
			languages: localize('atrModelCards.cllgLanguages', "Ancient Greek and Latin, as its record names them."),
			corpora: localize('atrModelCards.cllgCorpora', "794,564 lines of 3,351 books, found by aligning scans of the Internet Archive, e-rara, the Numelyo library of Lyon and scholarly series with digital editions, their text corrected by recognition models; with lines of CATMuS Print and CATMuS Gothic Print, and, for one more epoch, 30,000 synthetic lines and the training lines of ICDAR, as its record says."),
		}],
		['greek_minuscule_s9-12_NFC.mlmodel', {
			code: 'GRMIN',
			seshat: 'load_model(:greek_minuscule)',
			keyPoints: [
				localize('atrModelCards.grminPoint1', "Annette von Stockhausen's recognition model of Greek minuscule hands of the 9th to the 12th century, which its record calls a preview"),
				localize('atrModelCards.grminPoint2', "5.0% of characters wrong, as its metadata gives it; on 3,345 lines of the Palatine Anthology, a manuscript it was not trained on, 21.39% of characters and 76.66% of words wrong as Seshat.jl measures them, 15.66% and 61.68% with the conventions of the two transcriptions made alike"),
				localize('atrModelCards.grminPoint3', "Seshat.jl runs it in Julia, its reading of five lines of the Clarke Plato checked against Kraken 7.2's"),
			],
			model: krakenNetwork,
			scripts: localize('atrModelCards.grminScripts', "Greek minuscule, with accents and breathings, in Unicode NFC; 205 characters."),
			languages: localize('atrModelCards.grminLanguages', "Ancient Greek."),
			corpora: localize('atrModelCards.grminCorpora', "Pages of manuscripts of the Patristic Text Archive and of the Vatican Library's Greek Paleography, their transcriptions corrected by Annette von Stockhausen, as the GreekHTR repository says; the dataset is not yet published."),
		}],
		['BiblIAlong02_se3_2_tl.mlmodel', {
			code: 'BIBL02',
			seshat: 'load_segmenter(:biblialong02)',
			keyPoints: [
				localize('atrModelCards.bibl02Point1', "Daniel Stökl Ben Ezra's line detection model of medieval Hebrew manuscripts, from the repository of Sofer Mahir"),
				localize('atrModelCards.bibl02Point2', "Finds the toplines, which Hebrew letters hang from, and the regions of the main text, on pages in black and white"),
				localize('atrModelCards.bibl02Point3', "Seshat.jl binarises the page as Kraken's nlbin does, then runs it in Julia"),
				localize('atrModelCards.bibl02Point4', "For non-commercial use only"),
			],
			model: localize('atrModelCards.bibl02Model', "A model of Baseline Layout Analysis (Kiessling, 2020), trained with Kraken to find toplines in place of baselines: a network that gives maps of the page, from which the lines and regions are drawn."),
			scripts: localize('atrModelCards.bibl02Scripts', "Hebrew."),
			languages: localize('atrModelCards.bibl02Languages', "Hebrew and Aramaic."),
			corpora: localize('atrModelCards.bibl02Corpora', "Not said by its repository."),
		}],
		['arabic_best.mlmodel', {
			code: 'OITPA',
			seshat: 'load_model(:openiti_arabic)',
			keyPoints: [
				localize('atrModelCards.oitpaPoint1', "Benjamin Kiessling's base model of printed Arabic (Kiessling, 2022)"),
				localize('atrModelCards.oitpaPoint2', "96.43% of the characters of the lines held out from its training read right, as its file records it"),
				localize('atrModelCards.oitpaPoint3', "Meant above all as a model to fine-tune for a given typeface"),
				localize('atrModelCards.oitpaPoint4', "Seshat.jl runs it in Julia, its reading of a line checked against Kraken 7.2's"),
			],
			model: localize('atrModelCards.oitpaModel', "{0} Fine-tuned from a model of printed Arabic-script text, its transcriptions in NFD.", krakenNetwork),
			scripts: localize('atrModelCards.oitpaScripts', "Arabic."),
			languages: localize('atrModelCards.oitpaLanguages', "Arabic."),
			corpora: localize('atrModelCards.oitpaCorpora', "The Arabic lines of OpenITI's arabic_print_data, about 23,000 in a variety of typefaces, with 600 lines drawn in Tahoma."),
		}],
		['pylaia-himanis', {
			code: 'HIMA',
			seshat: 'load_model(:himanis)',
			keyPoints: [
				localize('atrModelCards.himaPoint1', "Teklia's PyLaia model of medieval manuscripts in French and Latin, published as Himanis and as HOME-Alcar with the same weights"),
				localize('atrModelCards.himaPoint2', "On the 2,241 test lines of Himanis, 9.87% of characters and 29.25% of words wrong; 8.87% and 24.37% with its language model of characters"),
				localize('atrModelCards.himaPoint3', "Seshat.jl runs it in Julia, its reading of a line checked against PyLaia 1.1.2's"),
			],
			model: laiaNetwork,
			scripts: localize('atrModelCards.himaScripts', "Latin."),
			languages: localize('atrModelCards.himaLanguages', "French and Latin."),
			corpora: localize('atrModelCards.himaCorpora', "Himanis and HOME-Alcar, lines scaled to 128 rows, as its model card says. On the 6,932 test lines of HOME-Alcar, 8.35% of characters and 26.15% of words wrong."),
		}],
		['pylaia-newseye-austrian', {
			code: 'NEWSA',
			seshat: 'load_model(:newseye_austrian)',
			keyPoints: [
				localize('atrModelCards.newsaPoint1', "Teklia's PyLaia model of Austrian newspapers of the 19th century, printed in Fraktur"),
				localize('atrModelCards.newsaPoint2', "On its 4,667 validation lines, 1.82% of characters and 7.77% of words wrong, as its model card gives them"),
				localize('atrModelCards.newsaPoint3', "Seshat.jl runs it in Julia, and publishes a language model of characters for it, NewsEye Austrian 6-Gram"),
			],
			model: laiaNetwork,
			scripts: localize('atrModelCards.newsaScripts', "Fraktur, a Gothic typeface of Latin script."),
			languages: localize('atrModelCards.newsaLanguages', "Austrian German."),
			corpora: localize('atrModelCards.newsaCorpora', "52,834 lines of the NewsEye / READ OCR training dataset from Austrian Newspapers, scaled to 128 rows, as its model card says."),
		}],
		['pylaia-casia-hwdb2', {
			code: 'CASIA',
			seshat: 'load_model(:casia_hwdb2)',
			keyPoints: [
				localize('atrModelCards.casiaPoint1', "Teklia's PyLaia model of modern Chinese handwriting, of 2,679 characters"),
				localize('atrModelCards.casiaPoint2', "On the 10,449 test lines of CASIA-HWDB2, 4.61% of characters wrong; 1.53% with its language model of characters"),
				localize('atrModelCards.casiaPoint3', "Seshat.jl runs it in Julia, on lines scaled to the 128 rows it was trained at"),
			],
			model: localize('atrModelCards.casiaModel', "{0} It averages each column over the rows of a line, so that it reads lines of any height.", laiaNetwork),
			scripts: localize('atrModelCards.casiaScripts', "Simplified Chinese."),
			languages: localize('atrModelCards.casiaLanguages', "Chinese."),
			corpora: localize('atrModelCards.casiaCorpora', "33,425 lines of CASIA-HWDB2, scaled to 128 rows, as its model card says."),
		}],
		['pylaia-himanis/language_model.arpa.gz', {
			code: 'HIMA6G',
			seshat: 'CharacterLanguageModel(model_path(:himanis_language_model))',
			keyPoints: [
				localize('atrModelCards.hima6gPoint1', "The language model of characters that Himanis reads with, published by Teklia"),
				localize('atrModelCards.hima6gPoint2', "On the 2,241 test lines of Himanis, 8.87% of characters and 24.37% of words wrong with it, against 9.87% and 29.25% without it"),
				localize('atrModelCards.hima6gPoint3', "108 characters and 410,404 n-grams"),
			],
			model: sixGram,
			scripts: localize('atrModelCards.hima6gScripts', "Latin."),
			languages: localize('atrModelCards.hima6gLanguages', "French and Latin."),
			corpora: localize('atrModelCards.hima6gCorpora', "The text of Himanis's training lines, as its model card says, which does not name the software that estimated it."),
		}],
		['pylaia-himanis/home-alcar/language_model.arpa.gz', {
			code: 'HOMA6G',
			seshat: 'CharacterLanguageModel(model_path(:home_alcar_language_model))',
			keyPoints: [
				localize('atrModelCards.homa6gPoint1', "The language model of characters of HOME-Alcar, which Himanis reads with, published by Teklia"),
				localize('atrModelCards.homa6gPoint2', "On the 6,932 test lines of HOME-Alcar, 7.85% of characters and 23.20% of words wrong with it, against 8.35% and 26.15% without it"),
				localize('atrModelCards.homa6gPoint3', "113 characters and 624,464 n-grams"),
			],
			model: sixGram,
			scripts: localize('atrModelCards.homa6gScripts', "Latin."),
			languages: localize('atrModelCards.homa6gLanguages', "French and Latin."),
			corpora: localize('atrModelCards.homa6gCorpora', "The text of HOME-Alcar's training lines, as its model card says, which does not name the software that estimated it."),
		}],
		['pylaia-casia-hwdb2/language_model.arpa.gz', {
			code: 'CASI6G',
			seshat: 'CharacterLanguageModel(model_path(:casia_hwdb2_language_model))',
			keyPoints: [
				localize('atrModelCards.casi6gPoint1', "The language model of characters that CASIA-HWDB2 reads with, published by Teklia"),
				localize('atrModelCards.casi6gPoint2', "On the 10,449 test lines of CASIA-HWDB2, 1.53% of characters wrong with it, against 4.61% without it"),
				localize('atrModelCards.casi6gPoint3', "2,679 characters and 323,904 n-grams"),
			],
			model: sixGram,
			scripts: localize('atrModelCards.casi6gScripts', "Simplified Chinese."),
			languages: localize('atrModelCards.casi6gLanguages', "Chinese."),
			corpora: localize('atrModelCards.casi6gCorpora', "The text of CASIA-HWDB2's training lines, as its model card says, which does not name the software that estimated it."),
		}],
		['pylaia-newseye-austrian/language_model.arpa', {
			code: 'NEWS6G',
			seshat: 'CharacterLanguageModel(model_path(:newseye_austrian_language_model))',
			keyPoints: [
				localize('atrModelCards.news6gPoint1', "The language model of characters that NewsEye Austrian reads with, estimated and published by Seshat.jl, as Teklia did not publish theirs"),
				localize('atrModelCards.news6gPoint2', "On the 4,379 validation lines of Teklia/NewsEye-Austrian-line, 1.37% of characters and 6.69% of words wrong with it, against 1.59% and 7.81% without it"),
				localize('atrModelCards.news6gPoint3', "157 characters and 889,738 n-grams"),
			],
			model: localize('atrModelCards.news6gModel', "{0} Estimated by CharacterLanguageModel of Seshat.jl, in Julia, by interpolated modified Kneser-Ney smoothing; read with a weight of 0.5 and a bonus of 1 for each character, the best of six settings tried.", sixGram),
			scripts: localize('atrModelCards.news6gScripts', "Fraktur, a Gothic typeface of Latin script."),
			languages: localize('atrModelCards.news6gLanguages', "Austrian German."),
			corpora: localize('atrModelCards.news6gCorpora', "The text of the 51,588 training lines of Teklia/NewsEye-Austrian-line, the lines of the NewsEye / READ OCR training dataset from Austrian Newspapers."),
		}],
		['catmus-print-fondue-large.mlmodel', catmusPrint('Large')],
		['catmus-print-fondue-small-2024-01-31.mlmodel', catmusPrint('Small')],
		['catmus-print-fondue-tiny-2024-01-31.mlmodel', catmusPrint('Tiny')],
		['tesseract-layout-analysis', {
			code: 'TESSLA',
			seshat: 'TesseractSegmenter()',
			keyPoints: [
				localize('atrModelCards.tesslaPoint1', "Tesseract's layout analysis, which finds the columns, blocks and lines of a printed page by rules"),
				localize('atrModelCards.tesslaPoint2', "Never trained: rules written in C++, part of Tesseract itself, with no file of its own"),
				localize('atrModelCards.tesslaPoint3', "Run by Tesseract itself, through Tesseract_jll; as Seshat.jl runs it, it finds horizontal lines only"),
			],
			model: localize('atrModelCards.tesslaModel', "Rules with parameters, not a neural network: they find the tab-stops a printed page was set with, and from them its columns, blocks and lines (Smith, 2009). It loads no language data and reads no words: it finds the lines from the shapes of the ink."),
			scripts: localize('atrModelCards.tesslaScripts', "Its rules do not depend on the script, but as Seshat.jl runs it (page segmentation mode 3, without orientation detection) it finds horizontal lines only, not the vertical lines of Chinese, Japanese or Korean."),
			languages: localize('atrModelCards.tesslaLanguages', "Any: it reads no words."),
			corpora: localize('atrModelCards.tesslaCorpora', "None: it was never trained."),
		}],
		['tessdata_best', {
			code: 'TESS',
			seshat: 'load_tesseract("eng")',
			keyPoints: [
				localize('atrModelCards.tessPoint1', "Tesseract's most accurate recognition models: one for each language and one for each script, for print"),
				localize('atrModelCards.tessPoint2', "Each holds an LSTM network and a lexicon, a list of the words of its language or script that its reading prefers"),
				localize('atrModelCards.tessPoint3', "All trained on 29 June 2017, for Tesseract 4, which Tesseract 5 reads"),
				localize('atrModelCards.tessPoint4', "Seshat.jl reads them in Julia, ported from Tesseract 5.1.0 and checked against it"),
			],
			model: localize('atrModelCards.tessModel', "Tesseract's LSTM engine (Smith, 2007): convolutions, then LSTM layers that read along the line; each model with its lexicon of words (lstm-word-dawg). load_tesseract takes the names of the models, one or several joined by +, as lat, lat+ita or script/Latin."),
			corpora: localize('atrModelCards.tessCorpora', "Lines rendered in many fonts from the texts of langdata_lstm."),
		}],
	];
	return new Map(cards);
}
