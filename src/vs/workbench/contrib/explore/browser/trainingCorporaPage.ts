/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { escape } from '../../../../base/common/strings.js';
import { URI } from '../../../../base/common/uri.js';
import { localize, localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { registerScaffoldPageHandlers } from '../../model/browser/handlers/scaffoldPage.handler.js';
import { TRANSCRIPTION_METADATA } from '../../model/browser/webviews/transcription.data.js';
import { buildWebviewHtml } from '../../model/browser/webviews/webviewScaffold.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { OPEN_LINK_COMMAND_ID } from '../../monitor/browser/openLink.js';
import { WebviewInput } from '../../webviewPanel/browser/webviewEditorInput.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';

// Training Corpora, from Explore > Transcription > Browse Training Corpora... (explore.contribution.ts). A page of the
// scaffold in the Minimal style: a table of the corpora of manuscripts and printed books with their transcriptions on
// which models of automatic transcription are trained and tested, each opening at its source. It shares the Learn More of the
// Transcription page (transcription.toml), whose Training Corpora wiki describes them.

/** The command that opens the page, from Explore > Transcription > Browse Training Corpora... */
export const TRAINING_CORPORA_PAGE_COMMAND_ID = 'pollis.transcription.trainingCorpora';

/** A corpus of the table. */
interface ICorpus {
	readonly name: string;
	/** Where it is published, opened in Pollis's browser. */
	readonly url: string;
	readonly where: string;
	readonly holds: string;
	readonly languages: string;
	readonly transcription: string;
	readonly size: string;
	readonly licence: string;
	/** The work that describes it, as cited in the Transcription page's references. */
	readonly describedIn: string;
	/** That work's open-access PDF, or, when there is none, the page where it is published. */
	readonly describedInUrl: string;
}

function corpora(): ICorpus[] {
	return [
		{
			name: 'CATMuS Medieval',
			url: 'https://huggingface.co/datasets/CATMuS/medieval',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.catmusHolds', "Lines of more than 200 manuscripts and incunabula from the 8th to the 16th century, with their page images and layout"),
			languages: localize('trainingCorpora.catmusLanguages', "Old French, Middle French, Middle Dutch, Catalan, Spanish, Navarrese, Italian, Venetian, Old English and Latin"),
			transcription: localize('trainingCorpora.catmusTranscription', "Graphematic, under the CATMuS guidelines"),
			size: '26.5 GB',
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.catmusCite', "Clérice et al. (2024)"),
			describedInUrl: 'https://inria.hal.science/hal-04453952v1/document',
		},
		{
			name: 'McCATMuS',
			url: 'https://zenodo.org/records/18926781',
			where: 'Zenodo',
			holds: localize('trainingCorpora.mccatmusHolds', "CATMuS Modern and Contemporary: more than 118,000 lines of handwritten, printed and typewritten documents from the 16th to the 21st century, gathered from earlier corpora, with their page images"),
			languages: localize('trainingCorpora.mccatmusLanguages', "French, Middle French, Spanish, German, English, Italian, Latin and Occitan"),
			transcription: localize('trainingCorpora.mccatmusTranscription', "Graphematic, brought to the CATMuS guidelines after the fact"),
			size: '16.4 GB',
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.mccatmusCite', "Chagué (2026)"),
			describedInUrl: 'https://zenodo.org/records/18926781',
		},
		{
			name: localize('trainingCorpora.icdarName', "ICDAR 2026 Competition Test Set"),
			url: 'https://zenodo.org/records/19884972',
			where: 'Zenodo',
			holds: localize('trainingCorpora.icdarHolds', "The test pages of the three tasks of the Competition on Multilingual Medieval Handwriting Recognition, with their transcriptions"),
			languages: localize('trainingCorpora.icdarLanguages', "Castilian, Catalan, French, Galician, Italian, Latin, Navarrese and Venetian (Task 1), Occitan (Task 2) and Czech (Task 3)"),
			transcription: localize('trainingCorpora.icdarTranscription', "Graphematic, under the CATMuS guidelines"),
			size: '236 MB',
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.icdarCite', "Clérice and Kiessling (2026)"),
			describedInUrl: 'https://zenodo.org/records/19884972',
		},
		{
			name: 'TRIDIS',
			url: 'https://huggingface.co/datasets/magistermilitum/Tridis',
			where: 'Hugging Face',
			holds: localize('trainingCorpora.tridisHolds', "About 4,000 pages of documentary manuscripts, such as registers, charters, proceedings and accounts, from the 12th to the 17th century"),
			languages: localize('trainingCorpora.tridisLanguages', "Latin, French, Spanish, German and Dutch"),
			transcription: localize('trainingCorpora.tridisTranscription', "Semi-diplomatic: abbreviations expanded, punctuation and letter forms normalised"),
			size: '33.3 GB',
			licence: 'MIT',
			describedIn: localize('trainingCorpora.tridisCite', "Torres Aguilar (2025)"),
			describedInUrl: 'https://arxiv.org/pdf/2503.22714',
		},
		{
			name: localize('trainingCorpora.peroName', "PERO Layout Dataset"),
			url: 'https://zenodo.org/records/19184850',
			where: 'Zenodo',
			holds: localize('trainingCorpora.peroHolds', "Pages of historical documents with their layout, for training and testing layout analysis"),
			languages: localize('trainingCorpora.peroLanguages', "Various, among them Arabic and Russian; the dataset does not list them"),
			transcription: '—',
			size: '1.6 GB',
			licence: 'CC BY 4.0',
			describedIn: localize('trainingCorpora.peroCite', "Kodym and Hradiš (2021)"),
			describedInUrl: 'https://arxiv.org/pdf/2102.11838',
		},
		{
			// pdmocrdataset-part1; its JSON version, with the images at full size, of the two it is published in
			name: localize('trainingCorpora.ndlName', "NDL Public Domain OCR Dataset"),
			url: 'https://github.com/ndl-lab/pdmocrdataset-part1',
			where: 'GitHub',
			holds: localize('trainingCorpora.ndlHolds', "2,713 page images of Japanese books of the 1870s to the 1940s whose copyright has expired, each line with its text, its direction, across or down the page, and the four corners of its region"),
			languages: localize('trainingCorpora.ndlLanguages', "Japanese"),
			transcription: localize('trainingCorpora.ndlTranscription', "Diplomatic: old character forms (kyūjitai) and variants typed as printed"),
			size: localize('trainingCorpora.ndlSize', "4.8 GB (JSON)"),
			licence: localize('trainingCorpora.ndlLicence', "Public Domain Mark"),
			describedIn: localize('trainingCorpora.ndlCite', "National Diet Library (2022)"),
			describedInUrl: 'https://github.com/ndl-lab/pdmocrdataset-part1',
		},
	];
}

type TrainingCorporaMessage =
	| { readonly command: 'open'; readonly index: number }
	| { readonly command: 'cite'; readonly index: number };

/** The page, when it is open. */
let openPage: WebviewInput | undefined;

async function openTrainingCorporaPage(accessor: ServicesAccessor): Promise<void> {
	const webviewWorkbenchService = accessor.get(IWebviewWorkbenchService);
	const commandService = accessor.get(ICommandService);
	const openerService = accessor.get(IOpenerService);
	const editorService = accessor.get(IEditorService);
	const notificationService = accessor.get(INotificationService);
	const notebookEditorModelResolverService = accessor.get(INotebookEditorModelResolverService);
	const notebookKernelService = accessor.get(INotebookKernelService);
	const fileService = accessor.get(IFileService);
	const pathService = accessor.get(IPathService);
	const storageService = accessor.get(IStorageService);

	if (openPage && !openPage.isDisposed()) {
		webviewWorkbenchService.revealWebview(openPage, openPage.group ?? -1, false);
		return;
	}
	const title = localize('trainingCorpora.title', "Training Corpora");
	const webviewInput = webviewWorkbenchService.openWebview(
		{
			title,
			options: { retainContextWhenHidden: true },
			contentOptions: { allowScripts: true, localResourceRoots: [] },
			extension: undefined,
		},
		'pollis.transcription.trainingCorpora',
		title,
		undefined,
		{ group: undefined, preserveFocus: false }
	);
	openPage = webviewInput;
	webviewInput.webview.setHtml(pageHtml());
	const disposables = new DisposableStore();
	disposables.add(registerScaffoldPageHandlers(webviewInput, 'transcription', title, TRANSCRIPTION_METADATA.transcription, openerService, editorService, commandService, notificationService, notebookEditorModelResolverService, notebookKernelService, fileService, pathService, storageService));
	disposables.add(webviewInput.webview.onDidDispose(() => {
		openPage = undefined;
		disposables.dispose();
	}));

	const list = corpora();
	disposables.add(webviewInput.webview.onMessage(async (e: { message: TrainingCorporaMessage }) => {
		const message = e.message;
		const corpus = typeof message.index === 'number' ? list[message.index] : undefined;
		if (!corpus) {
			return;
		}
		if (message.command === 'open') {
			await openerService.open(URI.parse(corpus.url));
		} else if (message.command === 'cite') {
			await commandService.executeCommand(OPEN_LINK_COMMAND_ID, corpus.describedInUrl);
		}
	}));
}

function pageHtml(): string {
	const text = {
		title: localize('trainingCorpora.title', "Training Corpora"),
		intro: localize('trainingCorpora.intro', "Corpora of manuscripts and printed books with their transcriptions made by hand, on which models of automatic transcription are trained and tested. Each opens at its source, from which it is downloaded."),
		hint: localize('trainingCorpora.hint', "A model reads best the text transcribed as its training corpus was: graphematic, with abbreviations as written, or semi-diplomatic, with abbreviations expanded. A model is tested on pages it was not trained on, such as those of the competition's test set."),
		corpus: localize('trainingCorpora.corpus', "Corpus"),
		holds: localize('trainingCorpora.holds', "What It Holds"),
		languages: localize('trainingCorpora.languages', "Languages"),
		transcription: localize('trainingCorpora.transcription', "Transcription"),
		size: localize('trainingCorpora.size', "Size"),
		licence: localize('trainingCorpora.licence', "Licence"),
		describedIn: localize('trainingCorpora.describedIn', "Described In"),
	};
	const rows = corpora().map((corpus, index) => `
				<tr>
					<td><a href="#" data-index="${index}">${escape(corpus.name)}</a><div class="tc-where">${escape(corpus.where)}</div></td>
					<td>${escape(corpus.holds)}</td>
					<td>${escape(corpus.languages)}</td>
					<td>${escape(corpus.transcription)}</td>
					<td class="tc-nowrap">${escape(corpus.size)}</td>
					<td class="tc-nowrap">${escape(corpus.licence)}</td>
					<td><a href="#" class="tc-cite" data-cite="${index}">${escape(corpus.describedIn)}</a></td>
				</tr>`).join('');
	return buildWebviewHtml({
		title: text.title,
		omitPoweredBy: true,
		introHtml: text.intro,
		extraCss: `
		.container { max-width: 1200px; }
		.trainingCorpora .hint { color: var(--vscode-descriptionForeground); margin: 8px 0 12px 0; line-height: 1.4; max-width: 900px; }
		.trainingCorpora table { width: 100%; border-collapse: collapse; }
		.trainingCorpora th, .trainingCorpora td { text-align: left; vertical-align: top; padding: 6px 10px 6px 0; border-bottom: 1px solid var(--vscode-panel-border); }
		.trainingCorpora th { font-weight: 600; white-space: nowrap; }
		.trainingCorpora a { color: var(--vscode-textLink-foreground); text-decoration: none; font-weight: 600; }
		.trainingCorpora a:hover { text-decoration: underline; }
		.trainingCorpora a.tc-cite { font-weight: normal; }
		.trainingCorpora .tc-where { color: var(--vscode-descriptionForeground); font-size: 0.92em; }
		.trainingCorpora .tc-nowrap { white-space: nowrap; }
`,
		bodyHtml: `
		<div class="trainingCorpora">
			<p class="hint">${escape(text.hint)}</p>
			<table>
				<thead><tr>
					<th>${escape(text.corpus)}</th><th>${escape(text.holds)}</th><th>${escape(text.languages)}</th><th>${escape(text.transcription)}</th><th>${escape(text.size)}</th><th>${escape(text.licence)}</th><th>${escape(text.describedIn)}</th>
				</tr></thead>
				<tbody>${rows}
				</tbody>
			</table>
		</div>
`,
		pageScriptJs: `
	document.querySelectorAll('.trainingCorpora a[data-index]').forEach(link => link.addEventListener('click', event => {
		event.preventDefault();
		vscode.postMessage({ command: 'open', index: Number(link.dataset.index) });
	}));
	document.querySelectorAll('.trainingCorpora a[data-cite]').forEach(link => link.addEventListener('click', event => {
		event.preventDefault();
		vscode.postMessage({ command: 'cite', index: Number(link.dataset.cite) });
	}));
`,
	});
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: TRAINING_CORPORA_PAGE_COMMAND_ID,
			title: localize2('trainingCorpora.action', "Browse Training Corpora"),
			category: localize2('trainingCorpora.category', "Explore"),
			f1: true,
		});
	}
	run(accessor: ServicesAccessor): Promise<void> {
		return openTrainingCorporaPage(accessor);
	}
});
