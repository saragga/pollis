/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The symbols of LaTeX Tools' Symbols view, in five groups: Math Symbols, Historical Scripts, Modern Scripts, Accents
// and Phonetic Symbols, and Musical Symbols. Each symbol is what its tile shows and what it puts in the document,
// with the packages and the lines of the preamble it needs. A document typeset with unicode-math (four of the five
// styles of PollisTeX load it) has every mathematical symbol and alphabet already, and amssymb or mathrsfs would clash
// with it: their mathematical packages are added only to a document without unicode-math.

import * as vscode from 'vscode';
import { HISTORICAL_SIGNS } from './historicalScripts';
import { MODERN_LETTERS } from './modernScripts';

/** The lines of the preamble a section needs: a font for a script and the command that sets text in it. */
export interface ISetup {
	/** The command the lines define, by which they are found in a document that already has them. */
	readonly command: string;
	readonly lines: readonly string[];
}

/** A symbol: what its tile shows, what it puts in the document and its name. */
export interface ISymbol {
	readonly glyph: string;
	/**
	 * What goes in the document, as a snippet: $1, $2 and ${1:text} are the places the cursor goes to in turn. A
	 * section with a wrapper puts it in the wrapper, unless the cursor is in one already.
	 */
	readonly insert: string;
	readonly name: string;
	/** What goes in a document with unicode-math in place of `insert`; null when unicode-math has no such symbol. */
	readonly unicodeMath?: string | null;
	/** The mathematical packages it needs in a document without unicode-math. */
	readonly mathPackages?: readonly string[];
	/** A combining mark, drawn on a dotted circle: put after the letter before the cursor, in a wrapper. */
	readonly combining?: boolean;
}

/** A section of a group: its symbols, how they go in and the font that draws their tiles. */
export interface ISymbolSection {
	readonly id: string;
	readonly title: string;
	/** The font of the tiles: math, text, music, ipa, or a font of media/fonts (a historical script). */
	readonly font: string;
	readonly symbols: readonly ISymbol[];
	/** Symbols of mathematics: put between dollar signs when the cursor is not in mathematics. */
	readonly math?: boolean;
	/** The packages every symbol of the section needs, with unicode-math or without. */
	readonly packages?: readonly string[];
	/** The command a symbol goes in, as \textlinb{\Bka}; none when the symbol stands alone. */
	readonly wrapper?: string;
	readonly setup?: ISetup;
}

/** A group of sections. */
export interface ISymbolGroup {
	readonly id: string;
	readonly title: string;
	readonly sections: readonly ISymbolSection[];
}

const AMSSYMB = ['amssymb'];
const AMSMATH = ['amsmath'];

/** A symbol from its glyph, command and name. */
function s(glyph: string, insert: string, name: string, more?: Partial<ISymbol>): ISymbol {
	return { glyph, insert, name, ...more };
}

/** A symbol of amssymb, which unicode-math has under the same name. */
function ams(glyph: string, insert: string, name: string): ISymbol {
	return s(glyph, insert, name, { mathPackages: AMSSYMB });
}

/** A symbol of amsmath, which every style of PollisTeX loads. */
function amsmath(glyph: string, insert: string, name: string): ISymbol {
	return s(glyph, insert, name, { mathPackages: AMSMATH });
}

// --- C. Math Symbols

const GREEK: readonly ISymbol[] = [
	s('α', '\\alpha', 'alpha'), s('β', '\\beta', 'beta'), s('γ', '\\gamma', 'gamma'), s('δ', '\\delta', 'delta'),
	s('ϵ', '\\epsilon', 'epsilon'), s('ε', '\\varepsilon', 'epsilon, variant'), s('ζ', '\\zeta', 'zeta'), s('η', '\\eta', 'eta'),
	s('θ', '\\theta', 'theta'), s('ϑ', '\\vartheta', 'theta, variant'), s('ι', '\\iota', 'iota'), s('κ', '\\kappa', 'kappa'),
	ams('ϰ', '\\varkappa', 'kappa, variant'), s('λ', '\\lambda', 'lambda'), s('μ', '\\mu', 'mu'), s('ν', '\\nu', 'nu'),
	s('ξ', '\\xi', 'xi'), s('π', '\\pi', 'pi'), s('ϖ', '\\varpi', 'pi, variant'), s('ρ', '\\rho', 'rho'),
	s('ϱ', '\\varrho', 'rho, variant'), s('σ', '\\sigma', 'sigma'), s('ς', '\\varsigma', 'sigma, final'), s('τ', '\\tau', 'tau'),
	s('υ', '\\upsilon', 'upsilon'), s('ϕ', '\\phi', 'phi'), s('φ', '\\varphi', 'phi, variant'), s('χ', '\\chi', 'chi'),
	s('ψ', '\\psi', 'psi'), s('ω', '\\omega', 'omega'), ams('ϝ', '\\digamma', 'digamma'),
	s('Γ', '\\Gamma', 'Gamma'), s('Δ', '\\Delta', 'Delta'), s('Θ', '\\Theta', 'Theta'), s('Λ', '\\Lambda', 'Lambda'),
	s('Ξ', '\\Xi', 'Xi'), s('Π', '\\Pi', 'Pi'), s('Σ', '\\Sigma', 'Sigma'), s('Υ', '\\Upsilon', 'Upsilon'),
	s('Φ', '\\Phi', 'Phi'), s('Ψ', '\\Psi', 'Psi'), s('Ω', '\\Omega', 'Omega'),
];

const DELIMITERS: readonly ISymbol[] = [
	s('( )', '\\left( $1 \\right)', 'parentheses, as tall as what they hold'),
	s('[ ]', '\\left[ $1 \\right]', 'brackets, as tall as what they hold'),
	s('{ }', '\\left\\{ $1 \\right\\}', 'braces, as tall as what they hold'),
	s('⟨ ⟩', '\\left\\langle $1 \\right\\rangle', 'angle brackets, as tall as what they hold'),
	amsmath('| |', '\\lvert $1 \\rvert', 'absolute value'),
	amsmath('‖ ‖', '\\lVert $1 \\rVert', 'norm'),
	s('⌊ ⌋', '\\lfloor $1 \\rfloor', 'floor'),
	s('⌈ ⌉', '\\lceil $1 \\rceil', 'ceiling'),
	ams('⌜ ⌝', '\\ulcorner $1 \\urcorner', 'corners'),
	s('⟨', '\\langle', 'left angle bracket'), s('⟩', '\\rangle', 'right angle bracket'),
	s('⌊', '\\lfloor', 'left floor'), s('⌋', '\\rfloor', 'right floor'), s('⌈', '\\lceil', 'left ceiling'), s('⌉', '\\rceil', 'right ceiling'),
	s('|', '\\vert', 'vertical bar'), s('‖', '\\Vert', 'double vertical bar'), s('\\', '\\backslash', 'backslash'),
	s('{', '\\{', 'left brace'), s('}', '\\}', 'right brace'),
	s('( )', '\\bigl( $1 \\bigr)', 'parentheses, big'),
	s('( )', '\\Bigl( $1 \\Bigr)', 'parentheses, bigger'),
	s('( )', '\\biggl( $1 \\biggr)', 'parentheses, biggest'),
];

const CONSTRUCTS: readonly ISymbol[] = [
	s('a⁄b', '\\frac{$1}{$2}', 'fraction'),
	amsmath('a⁄b', '\\dfrac{$1}{$2}', 'fraction, in display size'),
	amsmath('a⁄b', '\\tfrac{$1}{$2}', 'fraction, in text size'),
	s('√x', '\\sqrt{$1}', 'square root'),
	s('ⁿ√x', '\\sqrt[$1]{$2}', 'root'),
	s('xⁿ', '^{$1}', 'superscript'),
	s('xₙ', '_{$1}', 'subscript'),
	s('x̅', '\\overline{$1}', 'line over'),
	s('x̲', '\\underline{$1}', 'line under'),
	s('x̂', '\\widehat{$1}', 'wide hat'),
	s('x̃', '\\widetilde{$1}', 'wide tilde'),
	s('x̂', '\\hat{$1}', 'hat'),
	s('x̃', '\\tilde{$1}', 'tilde'),
	s('x̄', '\\bar{$1}', 'bar'),
	s('x⃗', '\\vec{$1}', 'vector arrow'),
	s('ẋ', '\\dot{$1}', 'dot'),
	s('ẍ', '\\ddot{$1}', 'two dots'),
	s('⏞', '\\overbrace{$1}^{$2}', 'brace over, with a label'),
	s('⏟', '\\underbrace{$1}_{$2}', 'brace under, with a label'),
	amsmath('ẍ', '\\overset{$1}{$2}', 'a symbol set over another'),
	amsmath('x̣', '\\underset{$1}{$2}', 'a symbol set under another'),
	amsmath('(ⁿₖ)', '\\binom{$1}{$2}', 'binomial coefficient'),
	s('∑', '\\sum_{$1}^{$2}', 'sum with limits'),
	s('∏', '\\prod_{$1}^{$2}', 'product with limits'),
	s('∫', '\\int_{$1}^{$2}', 'integral with limits'),
	s('lim', '\\lim_{$1 \\to $2}', 'limit'),
	amsmath('—→', '\\xrightarrow{$1}', 'arrow with a label, as long as the label'),
	amsmath('Aa', '\\text{$1}', 'text in mathematics'),
	amsmath('op', '\\operatorname{$1}', 'an operator name, as log or sin are set'),
	amsmath('( ⋮ )', '\\begin{pmatrix} $1 & $2 \\\\ $3 & $4 \\end{pmatrix}', 'matrix in parentheses'),
	amsmath('[ ⋮ ]', '\\begin{bmatrix} $1 & $2 \\\\ $3 & $4 \\end{bmatrix}', 'matrix in brackets'),
	amsmath('| ⋮ |', '\\begin{vmatrix} $1 & $2 \\\\ $3 & $4 \\end{vmatrix}', 'determinant'),
	amsmath('{ ⋮', '\\begin{cases} $1 & \\text{if } $2 \\\\ $3 & \\text{otherwise} \\end{cases}', 'cases'),
];

const OPERATORS: readonly ISymbol[] = [
	s('±', '\\pm', 'plus or minus'), s('∓', '\\mp', 'minus or plus'), s('×', '\\times', 'times'), s('÷', '\\div', 'divided by'),
	s('·', '\\cdot', 'centred dot'), s('∘', '\\circ', 'composition'), s('•', '\\bullet', 'bullet'), s('∗', '\\ast', 'asterisk'),
	s('⋆', '\\star', 'star'), s('∪', '\\cup', 'union'), s('∩', '\\cap', 'intersection'), s('∧', '\\wedge', 'and'),
	s('∨', '\\vee', 'or'), s('⊕', '\\oplus', 'direct sum'), s('⊗', '\\otimes', 'tensor product'), s('⊖', '\\ominus', 'circled minus'),
	s('⊙', '\\odot', 'circled dot'), s('∖', '\\setminus', 'set minus'), s('⊔', '\\sqcup', 'disjoint union'), s('†', '\\dagger', 'dagger'),
	s('≤', '\\leq', 'less than or equal to'), s('≥', '\\geq', 'greater than or equal to'),
	ams('⩽', '\\leqslant', 'less than or equal to, slanted'), ams('⩾', '\\geqslant', 'greater than or equal to, slanted'),
	s('≠', '\\neq', 'not equal to'), s('≈', '\\approx', 'approximately equal to'), s('≡', '\\equiv', 'identical to'),
	s('∼', '\\sim', 'similar to; distributed as'), s('≃', '\\simeq', 'asymptotically equal to'), s('≅', '\\cong', 'congruent to'),
	s('∝', '\\propto', 'proportional to'), s('≪', '\\ll', 'much less than'), s('≫', '\\gg', 'much greater than'),
	ams('≲', '\\lesssim', 'less than or similar to'), ams('≳', '\\gtrsim', 'greater than or similar to'),
	s('≺', '\\prec', 'precedes'), s('≻', '\\succ', 'succeeds'), s('⪯', '\\preceq', 'precedes or equals'), s('⪰', '\\succeq', 'succeeds or equals'),
	s('⊂', '\\subset', 'subset of'), s('⊃', '\\supset', 'superset of'), s('⊆', '\\subseteq', 'subset of or equal to'),
	s('⊇', '\\supseteq', 'superset of or equal to'), ams('⊊', '\\subsetneq', 'proper subset of'),
	s('∈', '\\in', 'element of'), s('∉', '\\notin', 'not an element of'), s('∋', '\\ni', 'contains as an element'),
	s('⊥', '\\perp', 'perpendicular to; independent of'), s('∥', '\\parallel', 'parallel to'), s('∣', '\\mid', 'divides; given'),
	s('⊢', '\\vdash', 'proves'), s('⊨', '\\models', 'models'), s('≐', '\\doteq', 'approaches the limit'), ams('≜', '\\triangleq', 'defined as'),
	s('∑', '\\sum', 'sum'), s('∏', '\\prod', 'product'), s('∐', '\\coprod', 'coproduct'), s('∫', '\\int', 'integral'),
	amsmath('∬', '\\iint', 'double integral'), amsmath('∭', '\\iiint', 'triple integral'), s('∮', '\\oint', 'contour integral'),
	s('⋃', '\\bigcup', 'union of many'), s('⋂', '\\bigcap', 'intersection of many'), s('⨁', '\\bigoplus', 'direct sum of many'),
	s('⨂', '\\bigotimes', 'tensor product of many'), s('⋁', '\\bigvee', 'or of many'), s('⋀', '\\bigwedge', 'and of many'),
	s('∀', '\\forall', 'for all'), s('∃', '\\exists', 'there exists'), ams('∄', '\\nexists', 'there does not exist'),
	s('¬', '\\neg', 'not'), s('∅', '\\emptyset', 'empty set'), ams('⌀', '\\varnothing', 'empty set, variant'),
	s('∞', '\\infty', 'infinity'), s('∂', '\\partial', 'partial derivative'), s('∇', '\\nabla', 'nabla, gradient'),
	ams('∴', '\\therefore', 'therefore'), ams('∵', '\\because', 'because'), s('ℵ', '\\aleph', 'aleph'), s('ℏ', '\\hbar', 'h-bar'),
	s('ℓ', '\\ell', 'script l'), s('ℜ', '\\Re', 'real part'), s('ℑ', '\\Im', 'imaginary part'), s('℘', '\\wp', 'Weierstrass p'),
	s('∠', '\\angle', 'angle'), s('′', '\\prime', 'prime'), s('…', '\\ldots', 'dots on the line'), s('⋯', '\\cdots', 'dots, centred'),
	s('⋮', '\\vdots', 'dots, vertical'), s('⋱', '\\ddots', 'dots, diagonal'), s('⊤', '\\top', 'top'), s('⊥', '\\bot', 'bottom'),
	ams('□', '\\square', 'square'), ams('■', '\\blacksquare', 'black square, end of proof'), ams('◊', '\\lozenge', 'lozenge'),
	ams('∁', '\\complement', 'complement'),
];

const ARROWS: readonly ISymbol[] = [
	s('←', '\\leftarrow', 'left arrow'), s('→', '\\rightarrow', 'right arrow'), s('↔', '\\leftrightarrow', 'left and right arrow'),
	s('⇐', '\\Leftarrow', 'is implied by'), s('⇒', '\\Rightarrow', 'implies'), s('⇔', '\\Leftrightarrow', 'if and only if'),
	s('⟵', '\\longleftarrow', 'long left arrow'), s('⟶', '\\longrightarrow', 'long right arrow'),
	s('⟷', '\\longleftrightarrow', 'long left and right arrow'), s('⟸', '\\Longleftarrow', 'long double left arrow'),
	s('⟹', '\\Longrightarrow', 'long double right arrow'), s('⟺', '\\Longleftrightarrow', 'long double left and right arrow'),
	amsmath('⟹', '\\implies', 'implies, with space around it'), amsmath('⟸', '\\impliedby', 'is implied by, with space around it'),
	amsmath('⟺', '\\iff', 'if and only if, with space around it'),
	s('↦', '\\mapsto', 'maps to'), s('⟼', '\\longmapsto', 'maps to, long'), s('→', '\\to', 'to, tends to'), s('←', '\\gets', 'gets'),
	s('↑', '\\uparrow', 'up arrow'), s('↓', '\\downarrow', 'down arrow'), s('↕', '\\updownarrow', 'up and down arrow'),
	s('⇑', '\\Uparrow', 'double up arrow'), s('⇓', '\\Downarrow', 'double down arrow'), s('⇕', '\\Updownarrow', 'double up and down arrow'),
	s('↗', '\\nearrow', 'north-east arrow'), s('↘', '\\searrow', 'south-east arrow'), s('↙', '\\swarrow', 'south-west arrow'),
	s('↖', '\\nwarrow', 'north-west arrow'), s('↪', '\\hookrightarrow', 'right arrow with hook, inclusion'),
	s('↩', '\\hookleftarrow', 'left arrow with hook'), s('⇀', '\\rightharpoonup', 'right harpoon, up'),
	s('↼', '\\leftharpoonup', 'left harpoon, up'), s('⇁', '\\rightharpoondown', 'right harpoon, down'),
	s('↽', '\\leftharpoondown', 'left harpoon, down'), s('⇌', '\\rightleftharpoons', 'equilibrium'),
	ams('↠', '\\twoheadrightarrow', 'two-headed right arrow, onto'), ams('↞', '\\twoheadleftarrow', 'two-headed left arrow'),
	ams('↣', '\\rightarrowtail', 'right arrow with tail, one-to-one'), ams('⇉', '\\rightrightarrows', 'two right arrows'),
	ams('⇇', '\\leftleftarrows', 'two left arrows'), ams('⇄', '\\rightleftarrows', 'right arrow over left arrow'),
	ams('↶', '\\curvearrowleft', 'curved arrow, anticlockwise'), ams('↷', '\\curvearrowright', 'curved arrow, clockwise'),
	ams('↺', '\\circlearrowleft', 'circle arrow, anticlockwise'), ams('↻', '\\circlearrowright', 'circle arrow, clockwise'),
	ams('⇛', '\\Rrightarrow', 'triple right arrow'), ams('⇝', '\\rightsquigarrow', 'squiggly right arrow, leads to'),
	ams('↬', '\\looparrowright', 'right arrow with loop'), ams('⊸', '\\multimap', 'multimap'),
	ams('↛', '\\nrightarrow', 'not right arrow'), ams('↚', '\\nleftarrow', 'not left arrow'),
	ams('⇏', '\\nRightarrow', 'does not imply'), ams('⇍', '\\nLeftarrow', 'is not implied by'),
];

/** The letters of an alphabet of mathematics, A to Z and, when it has them, a to z, in Unicode's letters of that alphabet. */
function alphabet(command: string, capital: number, small: number | undefined, holes: Readonly<Record<string, number>>, more: Partial<ISymbol>, name: string): ISymbol[] {
	const letters: ISymbol[] = [];
	const add = (start: number, first: number) => {
		for (let i = 0; i < 26; i++) {
			const letter = String.fromCharCode(first + i);
			const glyph = String.fromCodePoint(holes[letter] ?? start + i);
			letters.push(s(glyph, `${command}{${letter}}`, `${name} ${letter}`, more));
		}
	};
	add(capital, 65);
	if (small !== undefined) {
		add(small, 97);
	}
	return letters;
}

/** Letters that Unicode has outside the block of mathematical letters, where the block has holes. */
const SCRIPT_HOLES = { B: 0x212C, E: 0x2130, F: 0x2131, H: 0x210B, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211B };
const FRAKTUR_HOLES = { C: 0x212D, H: 0x210C, I: 0x2111, R: 0x211C, Z: 0x2128 };
const BLACKBOARD_HOLES = { C: 0x2102, H: 0x210D, N: 0x2115, P: 0x2119, Q: 0x211A, R: 0x211D, Z: 0x2124 };

const LETTER_STYLES: readonly ISymbol[] = [
	...alphabet('\\mathcal', 0x1D49C, undefined, SCRIPT_HOLES, {}, 'calligraphic'),
	...alphabet('\\mathbb', 0x1D538, undefined, BLACKBOARD_HOLES, { mathPackages: AMSSYMB }, 'blackboard bold'),
	...alphabet('\\mathfrak', 0x1D504, 0x1D51E, FRAKTUR_HOLES, { mathPackages: AMSSYMB }, 'Fraktur'),
	...alphabet('\\mathsf', 0x1D5A0, 0x1D5BA, {}, {}, 'sans serif'),
	...alphabet('\\mathscr', 0x1D49C, undefined, SCRIPT_HOLES, { mathPackages: ['mathrsfs'] }, 'script (mathrsfs)'),
	...alphabet('\\EuScript', 0x1D49C, undefined, SCRIPT_HOLES, { mathPackages: ['euscript'], unicodeMath: null }, 'Euler script (euscript)'),
	...alphabet('\\mathbf', 0x1D400, 0x1D41A, {}, {}, 'bold'),
	// unicode-math's bold italic is \symbfit
	...alphabet('\\boldsymbol', 0x1D468, 0x1D482, {}, { mathPackages: AMSMATH }, 'bold italic').map(symbol => ({ ...symbol, unicodeMath: symbol.insert.replace('\\boldsymbol', '\\symbfit') })),
	...alphabet('\\mathtt', 0x1D670, 0x1D68A, {}, {}, 'typewriter'),
];

// --- E. Modern Scripts: the Latin letters LaTeX has commands for; the other scripts in a font of their own

const LATIN: readonly ISymbol[] = [
	s('ß', '\\ss', 'sharp s'), s('æ', '\\ae', 'ae'), s('Æ', '\\AE', 'AE'), s('œ', '\\oe', 'oe'), s('Œ', '\\OE', 'OE'),
	s('ø', '\\o', 'o with stroke'), s('Ø', '\\O', 'O with stroke'), s('å', '\\aa', 'a with ring'), s('Å', '\\AA', 'A with ring'),
	s('ł', '\\l', 'l with stroke'), s('Ł', '\\L', 'L with stroke'), s('ı', '\\i', 'dotless i'), s('ȷ', '\\j', 'dotless j'),
	s('ð', '\\dh', 'eth'), s('Ð', '\\DH', 'Eth'), s('þ', '\\th', 'thorn'), s('Þ', '\\TH', 'Thorn'), s('ŋ', '\\ng', 'eng'),
	s('Ŋ', '\\NG', 'Eng'), s('đ', '\\dj', 'd with stroke'), s('Đ', '\\DJ', 'D with stroke'),
	s('¿', '\\textquestiondown', 'inverted question mark'), s('¡', '\\textexclamdown', 'inverted exclamation mark'),
	s('«', '\\guillemotleft', 'left guillemet'), s('»', '\\guillemotright', 'right guillemet'),
	s('‹', '\\guilsinglleft', 'single left guillemet'), s('›', '\\guilsinglright', 'single right guillemet'),
	s('„', '\\quotedblbase', 'low double quotation mark'), s('‚', '\\quotesinglbase', 'low single quotation mark'),
	s('“', '``', 'left double quotation mark'), s('”', '\'\'', 'right double quotation mark'),
	s('–', '--', 'en dash, as in 1914–1918'), s('—', '---', 'em dash'),
	s('§', '\\S', 'section sign'), s('¶', '\\P', 'paragraph sign'), s('†', '\\dag', 'dagger'), s('‡', '\\ddag', 'double dagger'),
	s('©', '\\copyright', 'copyright'), s('®', '\\textregistered', 'registered'), s('™', '\\texttrademark', 'trade mark'),
	s('€', '\\texteuro', 'euro'), s('£', '\\pounds', 'pound'), s('°', '\\textdegree', 'degree'), s('‰', '\\textperthousand', 'per thousand'),
	s('…', '\\dots', 'ellipsis'),
];

/** The fonts of the scripts other than Latin, in Tectonic's bundle, and the command that sets text in each. */
const SCRIPT_SETUPS: Readonly<Record<string, ISetup>> = {
	greek: { command: '\\greektext', lines: ['% Greek text, set by \\greektext{...} in CMU Serif', '\\newfontfamily\\greekfont{cmunrm.otf}', '\\newcommand{\\greektext}[1]{{\\greekfont #1}}'] },
	cyrillic: { command: '\\cyrillictext', lines: ['% Cyrillic text, set by \\cyrillictext{...} in CMU Serif', '\\newfontfamily\\cyrillicfont{cmunrm.otf}', '\\newcommand{\\cyrillictext}[1]{{\\cyrillicfont #1}}'] },
	arabic: { command: '\\arabictext', lines: ['% Arabic text, set right to left by \\arabictext{...} in Amiri', '\\newfontfamily\\arabicfont[Script=Arabic]{Amiri-Regular.ttf}', '\\newcommand{\\arabictext}[1]{{\\TeXXeTstate=1 \\arabicfont\\beginR #1\\endR}}'] },
	hebrew: { command: '\\hebrewtext', lines: ['% Hebrew text, set right to left by \\hebrewtext{...} in DejaVu Sans', '\\newfontfamily\\hebrewfont[Script=Hebrew]{DejaVuSans.ttf}', '\\newcommand{\\hebrewtext}[1]{{\\TeXXeTstate=1 \\hebrewfont\\beginR #1\\endR}}'] },
	korean: { command: '\\koreantext', lines: ['% Korean text, set by \\koreantext{...} in UnBatang', '\\newfontfamily\\koreanfont{UnBatang.ttf}', '\\newcommand{\\koreantext}[1]{{\\koreanfont #1}}'] },
	ipa: { command: '\\ipa', lines: ['% Phonetic symbols, set by \\ipa{...} in Charis SIL', '\\newfontfamily\\ipafont{CharisSIL-Regular.ttf}', '\\newcommand{\\ipa}[1]{{\\ipafont #1}}'] },
};

/** The letters of a modern script, from the table of Unicode names. */
function modern(id: string): ISymbol[] {
	return (MODERN_LETTERS[id] ?? []).map(([letter, name, combining]) => s(combining ? `◌${letter}` : letter, letter, name, combining ? { combining } : undefined));
}

// --- F. Accents and Phonetic Symbols

const ACCENTS: readonly ISymbol[] = [
	s('é', '\\\'{${1:e}}', 'acute accent'), s('è', '\\`{${1:e}}', 'grave accent'), s('ê', '\\^{${1:e}}', 'circumflex'),
	s('ë', '\\"{${1:e}}', 'diaeresis, umlaut'), s('ñ', '\\~{${1:n}}', 'tilde'), s('ā', '\\={${1:a}}', 'macron'),
	s('ż', '\\.{${1:z}}', 'dot above'), s('ă', '\\u{${1:a}}', 'breve'), s('č', '\\v{${1:c}}', 'caron, háček'),
	s('ő', '\\H{${1:o}}', 'double acute accent'), s('ç', '\\c{${1:c}}', 'cedilla'), s('ą', '\\k{${1:a}}', 'ogonek'),
	s('å', '\\r{${1:a}}', 'ring above'), s('ạ', '\\d{${1:a}}', 'dot below'), s('ḇ', '\\b{${1:b}}', 'bar below'),
	s('o͡o', '\\t{${1:oo}}', 'tie over two letters'), s('ș', '\\textcommabelow{${1:s}}', 'comma below'),
];

/** A phonetic symbol: inserted in \ipa{...}. */
function ipa(glyph: string, name: string): ISymbol {
	return s(glyph, glyph, name);
}

/** A combining mark of the IPA, drawn on a dotted circle. */
function diacritic(mark: string, name: string): ISymbol {
	return s(`◌${mark}`, mark, name, { combining: true });
}

const IPA_CONSONANTS: readonly ISymbol[] = [
	ipa('p', 'voiceless bilabial plosive'), ipa('b', 'voiced bilabial plosive'), ipa('t', 'voiceless alveolar plosive'),
	ipa('d', 'voiced alveolar plosive'), ipa('ʈ', 'voiceless retroflex plosive'), ipa('ɖ', 'voiced retroflex plosive'),
	ipa('c', 'voiceless palatal plosive'), ipa('ɟ', 'voiced palatal plosive'), ipa('k', 'voiceless velar plosive'),
	ipa('ɡ', 'voiced velar plosive'), ipa('q', 'voiceless uvular plosive'), ipa('ɢ', 'voiced uvular plosive'),
	ipa('ʔ', 'glottal stop'), ipa('m', 'bilabial nasal'), ipa('ɱ', 'labiodental nasal'), ipa('n', 'alveolar nasal'),
	ipa('ɳ', 'retroflex nasal'), ipa('ɲ', 'palatal nasal'), ipa('ŋ', 'velar nasal'), ipa('ɴ', 'uvular nasal'),
	ipa('ʙ', 'bilabial trill'), ipa('r', 'alveolar trill'), ipa('ʀ', 'uvular trill'), ipa('ⱱ', 'labiodental flap'),
	ipa('ɾ', 'alveolar tap'), ipa('ɽ', 'retroflex flap'), ipa('ɸ', 'voiceless bilabial fricative'),
	ipa('β', 'voiced bilabial fricative'), ipa('f', 'voiceless labiodental fricative'), ipa('v', 'voiced labiodental fricative'),
	ipa('θ', 'voiceless dental fricative'), ipa('ð', 'voiced dental fricative'), ipa('s', 'voiceless alveolar fricative'),
	ipa('z', 'voiced alveolar fricative'), ipa('ʃ', 'voiceless postalveolar fricative'), ipa('ʒ', 'voiced postalveolar fricative'),
	ipa('ʂ', 'voiceless retroflex fricative'), ipa('ʐ', 'voiced retroflex fricative'), ipa('ç', 'voiceless palatal fricative'),
	ipa('ʝ', 'voiced palatal fricative'), ipa('x', 'voiceless velar fricative'), ipa('ɣ', 'voiced velar fricative'),
	ipa('χ', 'voiceless uvular fricative'), ipa('ʁ', 'voiced uvular fricative'), ipa('ħ', 'voiceless pharyngeal fricative'),
	ipa('ʕ', 'voiced pharyngeal fricative'), ipa('h', 'voiceless glottal fricative'), ipa('ɦ', 'voiced glottal fricative'),
	ipa('ɬ', 'voiceless alveolar lateral fricative'), ipa('ɮ', 'voiced alveolar lateral fricative'),
	ipa('ʋ', 'labiodental approximant'), ipa('ɹ', 'alveolar approximant'), ipa('ɻ', 'retroflex approximant'),
	ipa('j', 'palatal approximant'), ipa('ɰ', 'velar approximant'), ipa('l', 'alveolar lateral approximant'),
	ipa('ɭ', 'retroflex lateral approximant'), ipa('ʎ', 'palatal lateral approximant'), ipa('ʟ', 'velar lateral approximant'),
	ipa('ʘ', 'bilabial click'), ipa('ǀ', 'dental click'), ipa('ǃ', 'postalveolar click'), ipa('ǂ', 'palatoalveolar click'),
	ipa('ǁ', 'alveolar lateral click'), ipa('ɓ', 'bilabial implosive'), ipa('ɗ', 'alveolar implosive'),
	ipa('ʄ', 'palatal implosive'), ipa('ɠ', 'velar implosive'), ipa('ʛ', 'uvular implosive'), ipa('ʼ', 'ejective'),
	ipa('ʍ', 'voiceless labial-velar fricative'), ipa('w', 'voiced labial-velar approximant'),
	ipa('ɥ', 'voiced labial-palatal approximant'), ipa('ʜ', 'voiceless epiglottal fricative'),
	ipa('ʢ', 'voiced epiglottal fricative'), ipa('ʡ', 'epiglottal plosive'), ipa('ɕ', 'voiceless alveolo-palatal fricative'),
	ipa('ʑ', 'voiced alveolo-palatal fricative'), ipa('ɺ', 'alveolar lateral flap'), ipa('ɧ', 'simultaneous ʃ and x'),
];

const IPA_VOWELS: readonly ISymbol[] = [
	ipa('i', 'close front unrounded'), ipa('y', 'close front rounded'), ipa('ɨ', 'close central unrounded'),
	ipa('ʉ', 'close central rounded'), ipa('ɯ', 'close back unrounded'), ipa('u', 'close back rounded'),
	ipa('ɪ', 'near-close near-front unrounded'), ipa('ʏ', 'near-close near-front rounded'), ipa('ʊ', 'near-close near-back rounded'),
	ipa('e', 'close-mid front unrounded'), ipa('ø', 'close-mid front rounded'), ipa('ɘ', 'close-mid central unrounded'),
	ipa('ɵ', 'close-mid central rounded'), ipa('ɤ', 'close-mid back unrounded'), ipa('o', 'close-mid back rounded'),
	ipa('ə', 'mid central (schwa)'), ipa('ɛ', 'open-mid front unrounded'), ipa('œ', 'open-mid front rounded'),
	ipa('ɜ', 'open-mid central unrounded'), ipa('ɞ', 'open-mid central rounded'), ipa('ʌ', 'open-mid back unrounded'),
	ipa('ɔ', 'open-mid back rounded'), ipa('æ', 'near-open front unrounded'), ipa('ɐ', 'near-open central'),
	ipa('a', 'open front unrounded'), ipa('ɶ', 'open front rounded'), ipa('ɑ', 'open back unrounded'), ipa('ɒ', 'open back rounded'),
];

const IPA_SUPRASEGMENTALS: readonly ISymbol[] = [
	ipa('ˈ', 'primary stress'), ipa('ˌ', 'secondary stress'), ipa('ː', 'long'), ipa('ˑ', 'half-long'),
	diacritic('\u0306', 'extra-short'), ipa('|', 'minor (foot) group'), ipa('‖', 'major (intonation) group'),
	ipa('.', 'syllable break'), ipa('‿', 'linking'), ipa('˥', 'extra-high tone'), ipa('˦', 'high tone'),
	ipa('˧', 'mid tone'), ipa('˨', 'low tone'), ipa('˩', 'extra-low tone'), ipa('ꜛ', 'upstep'), ipa('ꜜ', 'downstep'),
	ipa('↗', 'global rise'), ipa('↘', 'global fall'),
];

const IPA_DIACRITICS: readonly ISymbol[] = [
	diacritic('\u0325', 'voiceless'), diacritic('\u032C', 'voiced'), ipa('ʰ', 'aspirated'), diacritic('\u0339', 'more rounded'),
	diacritic('\u031C', 'less rounded'), diacritic('\u031F', 'advanced'), diacritic('\u0320', 'retracted'),
	diacritic('\u0308', 'centralised'), diacritic('\u033D', 'mid-centralised'), diacritic('\u0329', 'syllabic'),
	diacritic('\u032F', 'non-syllabic'), ipa('˞', 'rhoticity'), diacritic('\u0324', 'breathy voiced'),
	diacritic('\u0330', 'creaky voiced'), diacritic('\u033C', 'linguolabial'), ipa('ʷ', 'labialised'), ipa('ʲ', 'palatalised'),
	ipa('ˠ', 'velarised'), ipa('ˤ', 'pharyngealised'), diacritic('\u0334', 'velarised or pharyngealised'),
	diacritic('\u031D', 'raised'), diacritic('\u031E', 'lowered'), diacritic('\u0318', 'advanced tongue root'),
	diacritic('\u0319', 'retracted tongue root'), diacritic('\u032A', 'dental'), diacritic('\u033A', 'apical'),
	diacritic('\u033B', 'laminal'), diacritic('\u0303', 'nasalised'), ipa('ⁿ', 'nasal release'), ipa('ˡ', 'lateral release'),
	diacritic('\u031A', 'no audible release'),
];

// --- G. Musical Symbols: musicography for accidentals, notes and metres; harmony for rests and harmonic functions;
// Unicode's Musical Symbols in FreeSerif for clefs, dynamics, ornaments, bar lines, mensural notation and chant. Its
// articulations (accent, staccato...) are left out: they are combining marks, which FreeSerif cannot place on a note

const ACCIDENTALS: readonly ISymbol[] = [
	s('♭', '\\musFlat', 'flat'), s('𝄫', '\\musDoubleFlat', 'double flat'), s('♯', '\\musSharp', 'sharp'),
	s('𝄪', '\\musDoubleSharp', 'double sharp'), s('♮', '\\musNatural', 'natural'),
];

const NOTES: readonly ISymbol[] = [
	s('𝅜', '\\musBreve', 'breve'), s('𝅝', '\\musWhole', 'semibreve'), s('𝅗𝅥', '\\musHalf', 'minim'),
	s('𝅘𝅥', '\\musQuarter', 'crotchet'), s('𝅘𝅥𝅮', '\\musEighth', 'quaver'), s('𝅘𝅥𝅯', '\\musSixteenth', 'semiquaver'),
	s('𝅘𝅥𝅰', '\\musThirtySecond', 'demisemiquaver'), s('𝅘𝅥𝅱', '\\musSixtyFourth', 'hemidemisemiquaver'),
	s('𝅝.', '\\musWholeDotted', 'dotted semibreve'), s('𝅗𝅥.', '\\musHalfDotted', 'dotted minim'),
	s('𝅘𝅥.', '\\musQuarterDotted', 'dotted crotchet'), s('𝅘𝅥𝅮.', '\\musEighthDotted', 'dotted quaver'),
	s('𝅘𝅥𝅯.', '\\musSixteenthDotted', 'dotted semiquaver'),
];

const METRES: readonly ISymbol[] = [
	s('𝄴', '\\meterC', 'common time'), s('𝄵', '\\meterCutC', 'alla breve'), s('○', '\\meterO', 'tempus perfectum'),
	s('3', '\\meterThree', 'three'), s('3⁄2', '\\meterThreeTwo', 'three-two'), s('³⁄₄', '\\musMeter{${1:3}}{${2:4}}', 'time signature'),
	s('𝄋', '\\musSegno', 'segno'), s('1̂', '\\musDegree{${1:1}}', 'scale degree'), s('C₄', '\\musPitch{${1:C}}{${2:4}}', 'pitch in an octave'),
];

const HARMONY: readonly ISymbol[] = [
	s('𝄻', '\\GaPa', 'semibreve rest'), s('𝄼', '\\HaPa', 'minim rest'), s('𝄽', '\\ViPa', 'crotchet rest'),
	s('𝄾', '\\AcPa', 'quaver rest'), s('𝄿', '\\SePa', 'semiquaver rest'), s('𝅀', '\\ZwPa', 'demisemiquaver rest'),
	s('D̸', '\\Dohne', 'dominant without its root'), s('DD', '\\DD', 'double dominant'),
	s('³⁄₄', '\\Takt{${1:3}}{${2:4}}', 'time signature'),
];

// The signs of Unicode's Musical Symbols that musicography and harmony lack, set by \musictext{...} in FreeSerif, a font
// of Tectonic's bundle that draws them

/** A sign of Unicode's Musical Symbols: what its tile shows and what goes in \musictext{...} are the same. */
function u(glyph: string, name: string): ISymbol {
	return s(glyph, glyph, name);
}

const MUSIC_SETUP: ISetup = { command: '\\musictext', lines: ['% Musical symbols, set by \\musictext{...} in FreeSerif', '\\newfontfamily\\musicfont{FreeSerif.otf}', '\\newcommand{\\musictext}[1]{{\\musicfont #1}}'] };

const CLEFS: readonly ISymbol[] = [
	u('𝄞', 'treble clef (G clef)'), u('𝄟', 'G clef, an octave higher'), u('𝄠', 'G clef, an octave lower'),
	u('𝄡', 'C clef (alto or tenor clef)'), u('𝄢', 'bass clef (F clef)'), u('𝄣', 'F clef, an octave higher'),
	u('𝄤', 'F clef, an octave lower'), u('𝄥', 'percussion clef'),
];

const DYNAMICS: readonly ISymbol[] = [
	u('𝆏𝆏𝆏', 'pianississimo'), u('𝆏𝆏', 'pianissimo'), u('𝆏', 'piano'), u('𝆐𝆏', 'mezzo piano'),
	u('𝆐𝆑', 'mezzo forte'), u('𝆑', 'forte'), u('𝆑𝆑', 'fortissimo'), u('𝆑𝆑𝆑', 'fortississimo'),
	u('𝆑𝆏', 'fortepiano'), u('𝆍𝆑', 'sforzando'), u('𝆍𝆑𝆎', 'sforzato'), u('𝆌𝆑𝆎', 'rinforzando'),
	u('𝆒', 'crescendo hairpin'), u('𝆓', 'diminuendo hairpin'),
];

const ORNAMENTS: readonly ISymbol[] = [
	u('𝆖', 'trill'), u('𝆗', 'turn'), u('𝆘', 'inverted turn'), u('𝆙', 'turn with a stroke'),
	u('𝄐', 'pause (fermata)'), u('𝄑', 'pause below'), u('𝄒', 'breath mark'), u('𝄓', 'caesura'),
	u('𝆃', 'arpeggio, upwards'), u('𝆄', 'arpeggio, downwards'), u('𝆔', 'acciaccatura stroke'),
	u('𝄶', 'ottava (8va)'), u('𝄷', 'ottava bassa (8vb)'), u('𝄸', 'quindicesima (15ma)'), u('𝄹', 'quindicesima bassa (15mb)'),
	u('𝆮', 'pedal'), u('𝆯', 'pedal release'), u('𝆰', 'half pedal'), u('𝄺', 'multi-bar rest'),
];

const BAR_LINES: readonly ISymbol[] = [
	u('𝄀', 'bar line'), u('𝄁', 'double bar line'), u('𝄂', 'final bar line'), u('𝄃', 'reverse final bar line'),
	u('𝄄', 'dashed bar line'), u('𝄅', 'short bar line'), u('𝄆', 'start repeat'), u('𝄇', 'end repeat'),
	u('𝄈', 'repeat dots'), u('𝄋', 'segno'), u('𝄌', 'coda'), u('𝄉', 'dal segno'), u('𝄊', 'da capo'),
];

const MENSURAL: readonly ISymbol[] = [
	u('𝆶', 'maxima'), u('𝆷', 'longa'), u('𝆸', 'brevis'), u('𝆹', 'semibrevis'), u('𝆺', 'semibrevis, coloured'),
	u('𝆹𝅥', 'minima'), u('𝆺𝅥', 'minima, coloured'), u('𝆹𝅥𝅮', 'semiminima'), u('𝆺𝅥𝅮', 'semiminima, coloured'),
	u('𝆹𝅥𝅯', 'fusa'), u('𝆺𝅥𝅯', 'fusa, coloured'),
	u('𝇁', 'longa rest, perfect'), u('𝇂', 'longa rest, imperfect'), u('𝇃', 'brevis rest'), u('𝇄', 'semibrevis rest'),
	u('𝇅', 'minima rest'), u('𝇆', 'semiminima rest'),
	u('𝇇', 'tempus perfectum cum prolatione perfecta'), u('𝇈', 'tempus perfectum cum prolatione imperfecta'),
	u('𝇉', 'tempus perfectum cum prolatione perfecta, diminished'), u('𝇊', 'tempus imperfectum cum prolatione perfecta'),
	u('𝇋', 'tempus imperfectum cum prolatione imperfecta'), u('𝇌', 'tempus imperfectum cum prolatione imperfecta, diminished'),
	u('𝇏', 'signum congruentiae (croix)'),
];

const GREGORIAN: readonly ISymbol[] = [
	u('𝇐', 'do clef (C clef)'), u('𝇑', 'fa clef (F clef)'), u('𝇒', 'square b (flat)'), u('𝇓', 'virga'),
	u('𝇔', 'podatus (pes)'), u('𝇕', 'clivis'), u('𝇖', 'scandicus'), u('𝇗', 'climacus'), u('𝇘', 'torculus'),
	u('𝇙', 'porrectus'), u('𝇚', 'porrectus flexus'), u('𝇛', 'scandicus flexus'), u('𝇜', 'torculus resupinus'),
	u('𝇝', 'pes subpunctis'),
];

/** A section of the Historical Scripts, from the table written from the packages' .sty files. */
function historical(id: string, title: string, packages: readonly string[], wrapper?: string): ISymbolSection | undefined {
	const table = HISTORICAL_SIGNS[id];
	if (!table?.signs.length) {
		return undefined;
	}
	return {
		id, title, font: table.font, packages, wrapper,
		symbols: table.signs.map(([slot, command, reading]) => s(String.fromCharCode(0xE000 + slot), command, reading)),
	};
}

/** The groups of the Symbols view, their titles in the language of Pollis. */
export function symbolGroups(): ISymbolGroup[] {
	const sections = (list: readonly (ISymbolSection | undefined)[]) => list.filter((section): section is ISymbolSection => !!section);
	return [
		{
			id: 'math', title: vscode.l10n.t("Math Symbols"), sections: [
				{ id: 'math.greek', title: vscode.l10n.t("Greek Letters"), font: 'math', math: true, symbols: GREEK },
				{ id: 'math.delimiters', title: vscode.l10n.t("Delimiters"), font: 'math', math: true, symbols: DELIMITERS },
				{ id: 'math.constructs', title: vscode.l10n.t("Math Constructs"), font: 'math', math: true, symbols: CONSTRUCTS },
				{ id: 'math.operators', title: vscode.l10n.t("Operators and Relations"), font: 'math', math: true, symbols: OPERATORS },
				{ id: 'math.arrows', title: vscode.l10n.t("Arrows"), font: 'math', math: true, symbols: ARROWS },
				{ id: 'math.letters', title: vscode.l10n.t("Letter Styles"), font: 'math', math: true, symbols: LETTER_STYLES },
			],
		},
		{
			id: 'historical', title: vscode.l10n.t("Historical Scripts"), sections: sections([
				historical('hieroglf.gardiner', vscode.l10n.t("Egyptian Hieroglyphs, by Gardiner Code (hieroglf)"), ['hieroglf'], '\\textpmhg'),
				historical('hieroglf.letters', vscode.l10n.t("Egyptian Hieroglyphs, by Letter (hieroglf)"), ['hieroglf'], '\\textpmhg'),
				historical('hieroglf.numbers', vscode.l10n.t("Egyptian Numbers (hieroglf)"), ['hieroglf'], '\\textpmhg'),
				historical('lineara.signs', vscode.l10n.t("Linear A (linearA)"), ['linearA']),
				historical('lineara.complex', vscode.l10n.t("Linear A, Complex Signs (linearA)"), ['linearA']),
				historical('linearb.syllables', vscode.l10n.t("Linear B, Syllabograms (linearb)"), ['linearb'], '\\textlinb'),
				historical('linearb.ideograms', vscode.l10n.t("Linear B, Ideograms and Measures (linearb)"), ['linearb'], '\\textlinb'),
				historical('linearb.numerals', vscode.l10n.t("Linear B, Numerals (linearb)"), ['linearb'], '\\textlinb'),
				historical('linearb.undeciphered', vscode.l10n.t("Linear B, Undeciphered Signs (linearb)"), ['linearb'], '\\textlinb'),
				historical('cypriot.syllables', vscode.l10n.t("Cypriot Syllabary (cypriot)"), ['cypriot'], '\\textcypr'),
				historical('greek4cbc.smooth', vscode.l10n.t("Archaic Greek, 4th Century BC (greek4cbc)"), ['greek4cbc'], '\\textgivbc'),
				historical('greek4cbc.rough', vscode.l10n.t("Archaic Greek, 4th Century BC, Rough Forms (greek4cbc)"), ['greek4cbc'], '\\textgivbc'),
				historical('greek6cbc.smooth', vscode.l10n.t("Archaic Greek, 6th Century BC (greek6cbc)"), ['greek6cbc'], '\\textgvibc'),
				historical('greek6cbc.rough', vscode.l10n.t("Archaic Greek, 6th Century BC, Rough Forms (greek6cbc)"), ['greek6cbc'], '\\textgvibc'),
			]),
		},
		{
			id: 'modern', title: vscode.l10n.t("Modern Scripts"), sections: [
				{ id: 'modern.latin', title: vscode.l10n.t("Latin"), font: 'text', symbols: LATIN },
				{ id: 'modern.greek', title: vscode.l10n.t("Greek"), font: 'text', symbols: [...modern('greek.lower'), ...modern('greek.upper')], wrapper: '\\greektext', setup: SCRIPT_SETUPS.greek },
				{ id: 'modern.cyrillic', title: vscode.l10n.t("Cyrillic"), font: 'text', symbols: [...modern('cyrillic.lower'), ...modern('cyrillic.upper')], wrapper: '\\cyrillictext', setup: SCRIPT_SETUPS.cyrillic },
				{ id: 'modern.arabic', title: vscode.l10n.t("Arabic"), font: 'text', symbols: [...modern('arabic.letters'), ...modern('arabic.marks'), ...modern('arabic.digits')], wrapper: '\\arabictext', setup: SCRIPT_SETUPS.arabic },
				{ id: 'modern.hebrew', title: vscode.l10n.t("Hebrew"), font: 'text', symbols: [...modern('hebrew.letters'), ...modern('hebrew.marks')], wrapper: '\\hebrewtext', setup: SCRIPT_SETUPS.hebrew },
				{ id: 'modern.hangul', title: vscode.l10n.t("Hangul"), font: 'text', symbols: [...modern('hangul.consonants'), ...modern('hangul.vowels'), ...modern('hangul.syllables')], wrapper: '\\koreantext', setup: SCRIPT_SETUPS.korean },
			],
		},
		{
			id: 'phonetic', title: vscode.l10n.t("Accents and Phonetic Symbols"), sections: [
				{ id: 'phonetic.accents', title: vscode.l10n.t("Accents"), font: 'text', symbols: ACCENTS },
				{ id: 'phonetic.consonants', title: vscode.l10n.t("IPA Consonants"), font: 'ipa', symbols: IPA_CONSONANTS, wrapper: '\\ipa', setup: SCRIPT_SETUPS.ipa },
				{ id: 'phonetic.vowels', title: vscode.l10n.t("IPA Vowels"), font: 'ipa', symbols: IPA_VOWELS, wrapper: '\\ipa', setup: SCRIPT_SETUPS.ipa },
				{ id: 'phonetic.suprasegmentals', title: vscode.l10n.t("IPA Suprasegmentals and Tones"), font: 'ipa', symbols: IPA_SUPRASEGMENTALS, wrapper: '\\ipa', setup: SCRIPT_SETUPS.ipa },
				{ id: 'phonetic.diacritics', title: vscode.l10n.t("IPA Diacritics"), font: 'ipa', symbols: IPA_DIACRITICS, wrapper: '\\ipa', setup: SCRIPT_SETUPS.ipa },
			],
		},
		{
			id: 'music', title: vscode.l10n.t("Musical Symbols"), sections: [
				{ id: 'music.clefs', title: vscode.l10n.t("Clefs"), font: 'music', symbols: CLEFS, wrapper: '\\musictext', setup: MUSIC_SETUP },
				{ id: 'music.notes', title: vscode.l10n.t("Notes (musicography)"), font: 'music', symbols: NOTES, packages: ['musicography'] },
				{ id: 'music.accidentals', title: vscode.l10n.t("Accidentals (musicography)"), font: 'music', symbols: ACCIDENTALS, packages: ['musicography'] },
				{ id: 'music.harmony', title: vscode.l10n.t("Rests and Harmony (harmony)"), font: 'music', symbols: HARMONY, packages: ['harmony'] },
				{ id: 'music.metres', title: vscode.l10n.t("Metres and Signs (musicography)"), font: 'music', symbols: METRES, packages: ['musicography'] },
				{ id: 'music.dynamics', title: vscode.l10n.t("Dynamics"), font: 'music', symbols: DYNAMICS, wrapper: '\\musictext', setup: MUSIC_SETUP },
				{ id: 'music.ornaments', title: vscode.l10n.t("Ornaments and Signs"), font: 'music', symbols: ORNAMENTS, wrapper: '\\musictext', setup: MUSIC_SETUP },
				{ id: 'music.bars', title: vscode.l10n.t("Bar Lines and Repeats"), font: 'music', symbols: BAR_LINES, wrapper: '\\musictext', setup: MUSIC_SETUP },
				{ id: 'music.mensural', title: vscode.l10n.t("Mensural Notation"), font: 'music', symbols: MENSURAL, wrapper: '\\musictext', setup: MUSIC_SETUP },
				{ id: 'music.gregorian', title: vscode.l10n.t("Gregorian Chant"), font: 'music', symbols: GREGORIAN, wrapper: '\\musictext', setup: MUSIC_SETUP },
			],
		},
	];
}
