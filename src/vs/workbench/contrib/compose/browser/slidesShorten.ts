/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The text of the slides of a Time Arrow panel made shorter by the chat model the user chooses (of this computer, of
// a cloud provider or of an endpoint), frame by frame: the panel's introduction and each step's text are sent alone, each with the same instruction, and the answer is checked
// before it goes on the frame. An answer that fails a check is sent back to the model once, with the check it failed;
// when the second fails too, the frame keeps the full text, and the deck says which check it failed. A text short
// enough already is not sent.

import { CancellationToken } from '../../../../base/common/cancellation.js';
import { hasKey } from '../../../../base/common/types.js';
import { localize } from '../../../../nls.js';
import { IAskPollisMessage, IAskPollisService } from '../common/askPollis.js';
import { ISlidesStep, ITimeArrowDeck } from '../../model/browser/handlers/timeArrowSlides.js';

/** A text of this many words or fewer, four lines of a frame, goes on its frame as it is. */
const SHORT_ENOUGH = 60;
/** The most words of a shorter text, and the most of the full text's words it may have. */
const MOST_WORDS = 80;
const MOST_SHARE = 0.7;
/** The most points of a shorter text, as the instruction asks. */
const MOST_POINTS = 5;

/** What the model is told, the same for every text; the text itself is the only other thing it is sent. */
const INSTRUCTION = 'You shorten the text of a slide. Rewrite the text you are given as at most five short bullet points, each on one line and starting with "- ", in the language of the text. Keep every condition, name, number and step it mentions. Use only what the text says and add nothing; keep its terms and its spelling. Answer with the bullet points only.';

/**
 * Words Pollis does not use in place of its own terms (an authoritative transcription, a character error rate, what
 * is done or to come): a shorter text may have one only when the full text has it.
 */
const FOREIGN_TERMS = ['ground truth', 'accuracy', 'planned', 'coming soon'];

/** The number of words of a text. */
function wordCount(text: string): number {
	return text.split(/\s+/).filter(Boolean).length;
}

/** The numbers of the steps a text refers to: 1.2 and 7 in "Steps 1.2 and 7". */
function stepReferences(text: string): Set<string> {
	const found = new Set<string>();
	for (const match of text.matchAll(/\bSteps?\s+(?<list>\d+(?:\.\d+)*(?:\s*(?:,|and|or|to|\u2013)\s*\d+(?:\.\d+)*)*)/g)) {
		for (const step of match.groups?.list.match(/\d+(?:\.\d+)*/g) ?? []) {
			found.add(step);
		}
	}
	return found;
}

/** Whether `text` has `word` as a word of its own, not as a part of a longer one. */
function hasWord(text: string, word: string, ignoreCase: boolean): boolean {
	const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, ignoreCase ? 'iu' : 'u').test(text);
}

/**
 * The words of a shorter text that name something, which the full text must have: a word with a digit or with a
 * capital after its first letter, as it is written; a word in backticks, as it is written; a word with a capital that
 * does not begin a sentence or a point, in any case.
 */
function namingWords(short: string): { readonly word: string; readonly ignoreCase: boolean }[] {
	const words: { word: string; ignoreCase: boolean }[] = [];
	for (const line of short.split('\n')) {
		const point = line.replace(/^\s*-\s*/, '').replace(/\*+/g, '');
		for (const code of point.matchAll(/`(?<code>[^`]+)`/g)) {
			words.push({ word: code.groups!.code, ignoreCase: false });
		}
		const plain = point.replace(/`[^`]+`/g, ' ').replace(/https?:\/\/\S+/g, ' ');
		for (const match of plain.matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}._'\u2019-]*[\p{L}\p{N}])?/gu)) {
			const word = match[0].replace(/['\u2019]s$/u, '');
			const before = plain.slice(0, match.index).trimEnd();
			const opensSentence = before === '' || /[.!?:;(]$/.test(before);
			if (/\p{N}/u.test(word) || /^.+\p{Lu}/u.test(word)) {
				words.push({ word, ignoreCase: false });
			} else if (/^\p{Lu}/u.test(word) && !opensSentence) {
				words.push({ word, ignoreCase: true });
			}
		}
	}
	return words;
}

/** A shorter text with its points written as Markdown's, `- `, one to a line. */
function asPoints(short: string): string {
	return short.split('\n').map(line => line.trim()).filter(Boolean).map(line => line.replace(/^[-*\u2022]\s+/u, '- ')).join('\n');
}

/** Why the shorter text `short` of `full` cannot go on the slide, or nothing when it passes every check. */
export function shortTextProblem(full: string, short: string): string | undefined {
	const points = asPoints(short);
	const lines = points.split('\n').filter(Boolean);
	if (!lines.length) {
		return localize('slidesShorten.empty', "the model gave no text");
	}
	if (lines.some(line => !line.startsWith('- '))) {
		return localize('slidesShorten.notPoints', "it is not a list of points");
	}
	if (lines.length > MOST_POINTS) {
		return localize('slidesShorten.tooManyPoints', "it has {0} points, more than {1}", lines.length, MOST_POINTS);
	}
	if (/```|<\/?[a-z][^>]*>|^\s*#/im.test(points) || (points.includes('\\') && !full.includes('\\'))) {
		return localize('slidesShorten.markup', "it has code, HTML, a heading or LaTeX");
	}
	const words = wordCount(points);
	if (words > Math.min(MOST_WORDS, Math.round(MOST_SHARE * wordCount(full)))) {
		return localize('slidesShorten.tooLong', "it is not short enough: {0} words of {1}", words, wordCount(full));
	}
	const kept = stepReferences(points);
	const dropped = [...stepReferences(full)].filter(step => !kept.has(step));
	if (dropped.length) {
		return localize('slidesShorten.droppedSteps', "it leaves out Step {0}", dropped.join(', '));
	}
	const links = (points.match(/https?:\/\/[^\s)]+/g) ?? []).filter(link => !full.includes(link));
	const unknown = namingWords(points).filter(({ word, ignoreCase }) => !hasWord(full, word, ignoreCase)).map(({ word }) => word);
	if (links.length || unknown.length) {
		return localize('slidesShorten.notInText', "it has {0}, which the text does not", [...links, ...unknown].join(', '));
	}
	const foreign = FOREIGN_TERMS.filter(term => hasWord(points, term, true) && !hasWord(full, term, true));
	if (foreign.length) {
		return localize('slidesShorten.foreignTerm', "it says {0}, which the text does not", foreign.join(', '));
	}
	return undefined;
}

/** What the model made of a text: the shorter text, or the check it failed; or why the model gave nothing. */
type Shortened = { readonly text: string } | { readonly kept: string } | { readonly error: string };

/**
 * The deck with its introduction and the text of its steps made shorter by the chat model `model` (a value of
 * IAskPollisService.converse: a model of this computer, a cloud model or a model of an endpoint), each sent alone, each answer checked: a text that fails a check stays as it is, with the check it failed. A text
 * the deck `previous` already has shortened by the same model is not sent again. `onProgress` is told how many texts
 * have been done of how many. Nothing when it is cancelled; the error when the model cannot answer.
 */
export async function shortenDeck(askPollisService: IAskPollisService, model: string, deck: ITimeArrowDeck, previous: ITimeArrowDeck | undefined, onProgress: (done: number, total: number) => void, token: CancellationToken): Promise<ITimeArrowDeck | { readonly error: string } | undefined> {
	// The texts of the deck made before with the same model, by their full text
	const before = new Map<string, Shortened>();
	if (previous?.shortenedBy === model) {
		for (const step of previous.steps) {
			if (step.full !== undefined && step.shortenedBy === model) {
				before.set(step.full, step.kept !== undefined ? { kept: step.kept } : { text: step.text });
			}
		}
		if (previous.fullIntro !== undefined) {
			before.set(previous.fullIntro, { text: previous.intro });
		}
	}
	const shorten = async (full: string): Promise<Shortened> => {
		const known = before.get(full);
		if (known) {
			return known;
		}
		const messages: IAskPollisMessage[] = [{ role: 'system', content: INSTRUCTION }, { role: 'user', content: full }];
		let problem: string | undefined;
		// A second try, told the check the first failed
		for (let attempt = 0; attempt < 2 && !token.isCancellationRequested; attempt++) {
			let reply = '';
			const answer = await askPollisService.converse(model, messages, text => reply = text, token);
			if (answer.noKey) {
				return { error: localize('slidesShorten.noKey', "there is no key for {0}: set it in Help > Ask Pollis, with the key indicator below the question", answer.noKey.label) };
			}
			if (answer.error) {
				return { error: answer.error };
			}
			problem = shortTextProblem(full, reply);
			if (!problem) {
				return { text: asPoints(reply) };
			}
			messages.push({ role: 'assistant', content: reply }, { role: 'user', content: `Your answer cannot be used: ${problem}. Write it again, as the instruction says.` });
		}
		return { kept: problem ?? '' };
	};

	const long = (text: string) => wordCount(text) > SHORT_ENOUGH;
	const total = deck.steps.filter(step => long(step.text)).length + (long(deck.intro) ? 1 : 0);
	let done = 0;
	onProgress(done, total);
	let intro: { intro: string; fullIntro?: string } = { intro: deck.intro };
	if (long(deck.intro)) {
		const result = await shorten(deck.intro);
		if (token.isCancellationRequested) {
			return undefined;
		}
		if (hasKey(result, { error: true })) {
			return result;
		}
		// The introduction is the overview's: when its shorter text fails a check, the overview keeps it whole
		if (hasKey(result, { text: true })) {
			intro = { intro: result.text, fullIntro: deck.intro };
		}
		onProgress(++done, total);
	}
	const steps: ISlidesStep[] = [];
	for (const step of deck.steps) {
		if (!long(step.text)) {
			steps.push(step);
			continue;
		}
		const result = await shorten(step.text);
		if (token.isCancellationRequested) {
			return undefined;
		}
		if (hasKey(result, { error: true })) {
			return result;
		}
		steps.push(hasKey(result, { text: true })
			? { ...step, text: result.text, full: step.text, shortenedBy: model }
			: { ...step, full: step.text, shortenedBy: model, kept: result.kept });
		onProgress(++done, total);
	}
	return { ...deck, ...intro, steps, shortenedBy: model };
}
