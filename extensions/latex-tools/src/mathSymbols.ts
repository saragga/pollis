/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The Math Symbols of the Symbols view: those of LaTeX Workshop (James Yu, MIT), its categories, symbols, snippets and
// drawings in media/latex-workshop/snippetpanel.json as LaTeX Workshop has them; and what LaTeX Workshop leaves to the
// writer of the document, the package each command needs and its name in a document with unicode-math. A last category,
// More Maths, has the constructs, signs and letter styles LaTeX Workshop lacks, in media/more-maths.json, a file of the
// same format (made by scripts/more_maths.py).

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ISymbol, ISymbolSection } from './symbols';

/** The files of the symbols, in the extension's folder: LaTeX Workshop's, and that of More Maths. */
export const MATH_SYMBOLS_FILES = [['media', 'latex-workshop', 'snippetpanel.json'], ['media', 'more-maths.json']];

/** A symbol as the files have it; its drawing, `svg`, is read by the view's script. */
interface IWorkshopSymbol {
	readonly name: string;
	readonly snippet: string;
}

/** The commands of the symbols that LaTeX lacks and amsmath has. */
const AMSMATH_COMMANDS = new Set((
	'binom boldsymbol dfrac iiint iint implies impliedby operatorname overset text tfrac underset xrightarrow lVert lvert rVert rvert varDelta varGamma varLambda varOmega varPhi varPi varPsi varSigma varTheta ' +
	'varUpsilon varXi'
).trim().split(' '));

/** The commands of the symbols that LaTeX lacks and amssymb has. */
const AMSSYMB_COMMANDS = new Set((
	'Box Diamond Join leadsto lhd mho rhd sqsubset sqsupset unlhd unrhd ' +
	'Bumpeq Cap Cup Finv Game Lleftarrow Lsh Rrightarrow Rsh Subset Supset Vdash Vvdash approxeq backepsilon backprime ' +
	'backsim backsimeq barwedge because beth between bigstar blacklozenge blacksquare blacktriangle blacktriangledown ' +
	'blacktriangleleft blacktriangleright boxdot boxminus boxplus boxtimes bumpeq centerdot circeq circlearrowleft ' +
	'circlearrowright circledS circledast circledcirc circleddash complement curlyeqprec curlyeqsucc curlyvee curlywedge ' +
	'curvearrowleft curvearrowright daleth dashleftarrow dashrightarrow diagdown diagup digamma divideontimes doteqdot dotplus ' +
	'doublebarwedge downdownarrows downharpoonleft downharpoonright eqcirc eqslantgtr eqslantless eth fallingdotseq geqq ' +
	'geqslant ggg gimel gnapprox gneq gneqq gnsim gtrapprox gtrdot gtreqless gtreqqless gtrless gtrsim gvertneqq hslash ' +
	'intercal leftarrowtail leftleftarrows leftrightarrows leftrightharpoons leftrightsquigarrow leftthreetimes leqq leqslant ' +
	'lessapprox lessdot lesseqgtr lesseqqgtr lessgtr lesssim llcorner lll lnapprox lneq lneqq lnsim looparrowleft ' +
	'looparrowright lozenge lrcorner ltimes lvertneqq mathbb mathfrak measuredangle multimap nLeftarrow nLeftrightarrow ' +
	'nRightarrow nVDash ncong nexists ngeq ngeqq ngeqslant ngtr nleftarrow nleftrightarrow nleq nleqq nleqslant nless nmid ' +
	'nparallel nprec npreceq nrightarrow nshortmid nshortparallel nsim nsubseteq nsubseteqq nsucc nsucceq nsupseteq ' +
	'nsupseteqq ntriangleleft ntrianglelefteq ntriangleright ntrianglerighteq nvDash nvdash pitchfork precapprox preccurlyeq ' +
	'precnapprox precnsim precsim rightarrowtail rightleftarrows rightrightarrows rightsquigarrow rightthreetimes ' +
	'risingdotseq rtimes shortmid shortparallel smallfrown smallsmile sphericalangle square subseteqq subsetneq subsetneqq ' +
	'succapprox succcurlyeq succnapprox succnsim succsim supseteqq supsetneq supsetneqq therefore thickapprox thicksim ' +
	'triangledown trianglelefteq triangleq trianglerighteq twoheadleftarrow twoheadrightarrow ulcorner upharpoonleft ' +
	'upharpoonright upuparrows urcorner vDash varkappa varnothing varpropto varsubsetneq varsubsetneqq varsupsetneq varsupsetneqq ' +
	'vartriangle vartriangleleft vartriangleright veebar'
).trim().split(' '));

/** The environments of amsmath the constructs use. */
const AMSMATH_ENVIRONMENT = /\\begin\{(?:[bpv]matrix|cases)\}/;

/** What to write with unicode-math for the commands it has under another name, or lacks the variant of. */
const UNICODE_MATH: Readonly<Record<string, string>> = {
	Box: '\\mdlgwhtsquare',
	Diamond: '\\mdlgwhtdiamond',
	blacklozenge: '\\mdlgblklozenge',
	blacksquare: '\\mdlgblksquare',
	centerdot: '\\cdot',
	circlearrowleft: '\\acwopencirclearrow',
	circlearrowright: '\\cwopencirclearrow',
	dashleftarrow: '\\leftdasharrow',
	dashrightarrow: '\\rightdasharrow',
	doteqdot: '\\Doteq',
	gvertneqq: '\\gneqq',
	leadsto: '\\rightsquigarrow',
	lhd: '\\vartriangleleft',
	lozenge: '\\mdlgwhtlozenge',
	lvertneqq: '\\lneqq',
	ngeqq: '\\not\\geqq',
	ngeqslant: '\\not\\geqslant',
	nleqq: '\\not\\leqq',
	nleqslant: '\\not\\leqslant',
	npreceq: '\\not\\preceq',
	nshortmid: '\\nmid',
	nshortparallel: '\\nparallel',
	nsubseteqq: '\\not\\subseteqq',
	nsucceq: '\\not\\succeq',
	nsupseteqq: '\\not\\supseteqq',
	ntriangleleft: '\\nvartriangleleft',
	ntriangleright: '\\nvartriangleright',
	rhd: '\\vartriangleright',
	shortmid: '\\mid',
	shortparallel: '\\parallel',
	smallfrown: '\\frown',
	smallsmile: '\\smile',
	square: '\\mdlgwhtsquare',
	thickapprox: '\\approx',
	thicksim: '\\sim',
	unlhd: '\\trianglelefteq',
	unrhd: '\\trianglerighteq',
	varpropto: '\\propto',
	varsubsetneq: '\\subsetneq',
	varsubsetneqq: '\\subsetneqq',
	varsupsetneq: '\\supsetneq',
	varsupsetneqq: '\\supsetneqq',
};

/** The commands unicode-math has no sign for, or clashes with the package of. */
const NOT_IN_UNICODE_MATH = new Set(['EuScript', 'circledS', 'diagdown', 'diagup']);

/** The titles of the categories; one of LaTeX Workshop's it adds later keeps its own. */
function categoryTitle(category: string): string {
	const titles: Readonly<Record<string, string>> = {
		'Greek/Hebrew Letters': vscode.l10n.t("Greek/Hebrew Letters"),
		'Delimiters': vscode.l10n.t("Delimiters"),
		'Maths Constructs': vscode.l10n.t("Maths Constructs"),
		'Variable-sized symbols': vscode.l10n.t("Variable-Sized Symbols"),
		'Standard Functions': vscode.l10n.t("Standard Functions"),
		'Operators and Relations': vscode.l10n.t("Operators and Relations"),
		'Arrows': vscode.l10n.t("Arrows"),
		'Accents': vscode.l10n.t("Accents"),
		'Miscellaneous': vscode.l10n.t("Miscellaneous"),
		'Letter Styles': vscode.l10n.t("Letter Styles"),
		'More Maths': vscode.l10n.t("More Maths"),
	};
	return titles[category] ?? category;
}

/** A symbol of the files with the packages it needs. */
function toSymbol(symbol: IWorkshopSymbol): ISymbol {
	// A snippet escapes a backslash before a brace; the symbols' own tables, which insert.ts reads, do not
	const insert = symbol.snippet.replace(/\\\\/g, '\\');
	const commands = [...insert.matchAll(/\\(?<name>[A-Za-z]+)/g)].map(match => match.groups!.name);
	const mathPackages = [
		...commands.some(command => AMSMATH_COMMANDS.has(command)) || AMSMATH_ENVIRONMENT.test(insert) ? ['amsmath'] : [],
		...commands.some(command => AMSSYMB_COMMANDS.has(command)) ? ['amssymb'] : [],
		...commands.includes('mathscr') ? ['mathrsfs'] : [],
		...commands.includes('EuScript') ? ['euscript'] : [],
	];
	// unicode-math's bold italic is \symbfit
	const boldItalic = commands[0] === 'boldsymbol' ? insert.replace('\\boldsymbol', '\\symbfit') : undefined;
	return {
		glyph: '',
		insert,
		name: symbol.name,
		mathPackages,
		unicodeMath: commands.some(command => NOT_IN_UNICODE_MATH.has(command)) ? null : boldItalic ?? UNICODE_MATH[commands[0]],
	};
}

/** The sections of Math Symbols: LaTeX Workshop's categories, in its order, then More Maths. */
export function mathSections(extensionPath: string): ISymbolSection[] {
	const categories = MATH_SYMBOLS_FILES.flatMap(file => {
		const { mathSymbols } = JSON.parse(fs.readFileSync(path.join(extensionPath, ...file), 'utf8')) as { mathSymbols: Record<string, IWorkshopSymbol[]> };
		return Object.entries(mathSymbols);
	});
	return categories.map(([key, symbols]) => ({
		id: `math.${key}`,
		// LaTeX Workshop's mark of a category whose name its search leaves out
		title: categoryTitle(key.replace(/^-/, '')),
		font: 'drawing',
		math: true,
		symbols: symbols.map(toSymbol),
	}));
}
