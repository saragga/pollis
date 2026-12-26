/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { localize } from '../../../../../vs/nls.js';
import { MenuRegistry, MenuId } from '../../../../platform/actions/common/actions.js';
import { CommandsRegistry, ICommandService } from '../../../../platform/commands/common/commands.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IWebviewWorkbenchService } from '../../webviewPanel/browser/webviewWorkbenchService.js';
import { IWebviewService } from '../../webview/browser/webview.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IQuickInputService } from '../../../../platform/quickinput/common/quickInput.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { INotebookEditorModelResolverService } from '../../notebook/common/notebookEditorModelResolverService.js';
import { INotebookKernelService } from '../../notebook/common/notebookKernelService.js';
import { ILanguageService } from '../../../../editor/common/languages/language.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IRequestService } from '../../../../platform/request/common/request.js';
import { DSTATS_PANEL } from '../../model/browser/commands/dstats.command.js';
import { INTERACTIVE_MAPS_PANEL } from '../../model/browser/commands/interactiveMaps.command.js';
import { PIVOT_TABLES_PANEL } from '../../model/browser/commands/pivotTables.command.js';
import { OA_PANEL } from '../../model/browser/commands/oa.command.js';
import { openScaffoldWebview } from '../../model/browser/commands/scaffold.command.js';
import { NOD_PANEL } from '../../model/browser/commands/nod.command.js';
import { ANDE_PANEL } from '../../model/browser/commands/ande.command.js';
import { NOVD_PANEL } from '../../model/browser/commands/novd.command.js';
import { openCvizWebview } from '../../model/browser/commands/cviz.command.js';
import { openDcmpWebview } from '../../model/browser/commands/dcmp.command.js';
import { openMvizWebview } from '../../model/browser/commands/mviz.command.js';
import { openTsvizWebview } from '../../model/browser/commands/tsviz.command.js';
import { openCpvizWebview } from '../../model/browser/commands/cpviz.command.js';
import { openGsvizWebview } from '../../model/browser/commands/gsviz.command.js';
import { openSfvizWebview } from '../../model/browser/commands/sfviz.command.js';
import { HMD_PANEL } from '../../model/browser/commands/hmd.command.js';
import { IMF_PANEL } from '../../model/browser/commands/imf.command.js';
import { WBD_PANEL } from '../../model/browser/commands/wbd.command.js';
import { FFD_PANEL } from '../../model/browser/commands/ffd.command.js';
import { IDAT_PANEL } from '../../model/browser/commands/idat.command.js';
import { CSV_PANEL } from '../../model/browser/commands/csv.command.js';
import { SQL_PANEL } from '../../model/browser/commands/sql.command.js';
import { openHfmWebview } from '../../model/browser/commands/hfm.command.js';
import { openKgmWebview } from '../../model/browser/commands/kgm.command.js';
import { XLSX_PANEL } from '../../model/browser/commands/xlsx.command.js';
import { PARQUET_PANEL } from '../../model/browser/commands/parquet.command.js';
import { MUSICXML_PANEL } from '../../model/browser/commands/musicxml.command.js';
import { MEI_PANEL } from '../../model/browser/commands/mei.command.js';
import { MIDI_PANEL } from '../../model/browser/commands/midi.command.js';
import { JSON_PANEL } from '../../model/browser/commands/json.command.js';
import { YFIN_PANEL } from '../../model/browser/commands/yfin.command.js';
import { ALPV_PANEL } from '../../model/browser/commands/alpv.command.js';
import { FRED_PANEL } from '../../model/browser/commands/fred.command.js';
import { WEATHER_PANEL } from '../../model/browser/commands/weather.command.js';
import { ECB_PANEL } from '../../model/browser/commands/ecb.command.js';
import { EDGAR_PANEL } from '../../model/browser/commands/edgar.command.js';
import { openHfdsWebview } from '../../model/browser/commands/hfds.command.js';
import { openKgdsWebview } from '../../model/browser/commands/kgds.command.js';
import { ISecretStorageService } from '../../../../platform/secrets/common/secrets.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IPathService } from '../../../services/path/common/pathService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { ADD_FEED_COMMAND_ID, RSS_FEEDS_COMMAND_ID } from '../../monitor/browser/rssFeedsPage.js';
import { ADD_ALERT_COMMAND_ID, SHOW_ALERTS_COMMAND_ID } from '../../monitor/browser/alertsPage.js';
import { SHOW_MEDIA_COVERAGE_COMMAND_ID } from '../../monitor/browser/mediaCoveragePage.js';
import { SHOW_EVENT_STUDIES_COMMAND_ID } from '../../monitor/browser/eventStudiesService.js';
import { JOURNAL_METRICS_COMMAND_ID, NEW_AZURE_SQL_CONNECTION_COMMAND_ID, NEW_CONNECTION_COMMAND_ID, SHOW_CONNECTIONS_COMMAND_ID, WRDS_PAGE_COMMAND_ID } from '../../databases/common/databaseDrivers.js';
import { ASK_POLLIS_OPEN_PDF_COMMAND_ID } from '../../compose/common/askPollis.js';
import { OCR_FILES_COMMANDS } from '../../compose/common/ocrFiles.js';
import { PDF_VIEWER_OPEN_COMMAND_ID } from '../../../common/pdfViewer.js';
import { ATR_MODELS_PAGE_COMMAND_ID } from './atrModelsPage.js';
import './zenodoPage.js';
import { ZENODO_REPOSITORY_COMMAND_ID } from '../common/zenodo.js';
import { SCORE_CORPORA_PAGE_COMMAND_ID, TRAINING_CORPORA_PAGE_COMMAND_ID } from './trainingCorporaPage.js';
import { SCORE_MODELS_PAGE_COMMAND_ID } from './scoreModelsPage.js';
import { FAMOUS_COMPOSITIONS_PAGE_COMMAND_ID } from './famousCompositionsPage.js';
import { ATR_BENCHMARKS_PAGE_COMMAND_ID } from './atrBenchmarksPage.js';
import { FAMOUS_DOCUMENTS_PAGE_COMMAND_ID } from './famousDocumentsPage.js';
import { openTranscription, TRANSCRIPTION_COMMAND_ID } from '../../model/browser/commands/transcription.command.js';
import { FINE_TUNE_COMMAND_ID, openFineTune } from '../../model/browser/commands/fineTune.command.js';
import { COMPARE_ATR_SYSTEMS_COMMAND_ID, COMPARE_ATR_SYSTEMS_PANEL } from '../../model/browser/commands/compareAtrSystems.command.js';
import { GPU_SETTINGS_COMMAND_ID, GPUSETTINGS_PANEL } from '../../model/browser/commands/gpuSettings.command.js';
import { PROFILING_COMMAND_ID, PROFILING_PANEL } from '../../model/browser/commands/profiling.command.js';
import { FINE_TUNE_LAYOUT_COMMAND_ID, openFineTuneLayout } from '../../model/browser/commands/fineTuneLayout.command.js';
import { FINE_TUNE_LAYOUT_ANALYSIS_COMMAND_ID, openFineTuneLayoutAnalysis } from '../../model/browser/commands/fineTuneLayoutAnalysis.command.js';
import { openParseDocument, PARSE_DOCUMENT_COMMAND_ID } from '../../model/browser/commands/parseDocument.command.js';
import { FINE_TUNE_CHARACTER_MODEL_COMMAND_ID, openFineTuneCharacterModel } from '../../model/browser/commands/fineTuneCharacterModel.command.js';
import { WRDS_PANEL } from '../../model/browser/commands/wrds.command.js';
import { REMOTECOMPUTING_PANEL } from '../../model/browser/commands/remoteComputing.command.js';

export const EXPL_COMMAND_ID = 'workbench.action.showExplore';
const DSTATS_ID = 'chiara.explore.dstats';
const INTERACTIVE_MAPS_ID = 'pollis.explore.interactiveMaps';
const PIVOT_TABLES_ID = 'pollis.explore.pivotTables';
const OA_ID = 'chiara.explore.oa';
const NOD_ID = 'chiara.explore.nod';
const ANDE_ID = 'chiara.explore.ande';
const NOVD_ID = 'chiara.explore.novd';
const HMD_ID = 'chiara.explore.hmd';
const IDAT_ID = 'chiara.explore.idat';
const HFM_ID  = 'chiara.explore.hfm';
const KGM_ID  = 'chiara.explore.kgm';
const SQL_ID = 'chiara.explore.conn.sql';
const XLSX_ID = 'chiara.explore.conn.xlsx';
const CSV_ID = 'chiara.explore.conn.csv';
const PARQUET_ID = 'chiara.explore.conn.parquet';
const MUSICXML_ID = 'chiara.explore.conn.musicxml';
const MEI_ID = 'chiara.explore.conn.mei';
const MIDI_ID = 'chiara.explore.conn.midi';
const JSON_ID = 'chiara.explore.conn.json';
const YFIN_ID = 'chiara.explore.adr.yfin';
const ALPV_ID = 'chiara.explore.adr.alpv';
export const FRED_ID = 'chiara.explore.adr.fred';
const WEATHER_ID = 'chiara.explore.adr.weather';
export const ECB_ID = 'chiara.explore.adr.ecb';
const IMF_ID = 'chiara.explore.adr.imf';
const WBD_ID = 'chiara.explore.adr.wbd';
const FFD_ID = 'chiara.explore.adr.ffd';
const EDGAR_ID = 'chiara.explore.adr.edgar';
const HFDS_ID = 'chiara.explore.adr.hfds';
const KGDS_ID = 'chiara.explore.adr.kgds';
const CVIZ_SCATTER_ID   = 'chiara.explore.dvcs.scatter';
const CVIZ_BAR_ID       = 'chiara.explore.dvcs.bar';
const CVIZ_HISTOGRAM_ID = 'chiara.explore.dvcs.histogram';
const CVIZ_BOX_ID       = 'chiara.explore.dvcs.box';
const CVIZ_VIOLIN_ID    = 'chiara.explore.dvcs.violin';
const CVIZ_PIE_ID       = 'chiara.explore.dvcs.pie';
const CVIZ_LINE_ID      = 'chiara.explore.dvcs.line';
const DCMP_ECDF_ID        = 'chiara.explore.dvdist.ecdf';
const DCMP_QQ_ID          = 'chiara.explore.dvdist.qq';
const DCMP_MARGINAL_ID    = 'chiara.explore.dvdist.marginal';
const DCMP_CORRELOGRAM_ID = 'chiara.explore.dvdist.correlogram';
const MVIZ_CORNER_ID      = 'chiara.explore.dvmulti.corner';
const MVIZ_PARALLEL_ID    = 'chiara.explore.dvmulti.parallel';
const MVIZ_BUBBLE_ID      = 'chiara.explore.dvmulti.bubble';
const MVIZ_HEATMAP_ID     = 'chiara.explore.dvmulti.heatmap';
const TSVIZ_TSPLOT_ID     = 'chiara.explore.dvts.tsplot';
const TSVIZ_RIBBON_ID     = 'chiara.explore.dvts.ribbon';
const TSVIZ_STACKED_ID    = 'chiara.explore.dvts.stacked';
const TSVIZ_OHLC_ID       = 'chiara.explore.dvts.ohlc';
const CPVIZ_MOSAIC_ID      = 'chiara.explore.dvcp.mosaic';
const CPVIZ_NIGHTINGALE_ID = 'chiara.explore.dvcp.nightingale';
const CPVIZ_WATERFALL_ID   = 'chiara.explore.dvcp.waterfall';
const CPVIZ_TREEMAP_ID     = 'chiara.explore.dvcp.treemap';
const CPVIZ_SANKEY_ID      = 'chiara.explore.dvcp.sankey';
const GSVIZ_NETWORK_ID    = 'chiara.explore.dvgs.network';
const GSVIZ_TREE_ID       = 'chiara.explore.dvgs.tree';
const GSVIZ_CHOROPLETH_ID = 'chiara.explore.dvgs.choropleth';
const GSVIZ_VORONOI_ID    = 'chiara.explore.dvgs.voronoi';
const SFVIZ_CONTOUR_ID    = 'chiara.explore.dvsf.contour';
const SFVIZ_CONTOUR3D_ID  = 'chiara.explore.dvsf.contour3d';
const SFVIZ_SURFACE_ID    = 'chiara.explore.dvsf.surface';
const SFVIZ_VOLUME_ID     = 'chiara.explore.dvsf.volume';
const SFVIZ_PHASE_ID      = 'chiara.explore.dvsf.phase';
const SFVIZ_MESH_ID       = 'chiara.explore.dvsf.mesh';
const SFVIZ_VOXELS_ID     = 'chiara.explore.dvsf.voxels';

CommandsRegistry.registerCommand(EXPL_COMMAND_ID, () => {
	console.log('Explore command executed!');
	alert?.('Explore command executed!');
});

CommandsRegistry.registerCommand(INTERACTIVE_MAPS_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, INTERACTIVE_MAPS_PANEL));
CommandsRegistry.registerCommand(PIVOT_TABLES_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, PIVOT_TABLES_PANEL));
CommandsRegistry.registerCommand(DSTATS_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, DSTATS_PANEL));
CommandsRegistry.registerCommand(OA_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, OA_PANEL));
CommandsRegistry.registerCommand(TRANSCRIPTION_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openTranscription(accessor, inputs));
CommandsRegistry.registerCommand(COMPARE_ATR_SYSTEMS_COMMAND_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, COMPARE_ATR_SYSTEMS_PANEL));
CommandsRegistry.registerCommand(GPU_SETTINGS_COMMAND_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, GPUSETTINGS_PANEL));
CommandsRegistry.registerCommand(PROFILING_COMMAND_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, PROFILING_PANEL));
CommandsRegistry.registerCommand(FINE_TUNE_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openFineTune(accessor, inputs));
CommandsRegistry.registerCommand(FINE_TUNE_LAYOUT_ANALYSIS_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openFineTuneLayoutAnalysis(accessor, inputs));
CommandsRegistry.registerCommand(FINE_TUNE_LAYOUT_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openFineTuneLayout(accessor, inputs));
CommandsRegistry.registerCommand(PARSE_DOCUMENT_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openParseDocument(accessor, inputs));
CommandsRegistry.registerCommand(FINE_TUNE_CHARACTER_MODEL_COMMAND_ID, (accessor: ServicesAccessor, inputs?: Readonly<Record<string, string>>) => openFineTuneCharacterModel(accessor, inputs));
CommandsRegistry.registerCommand(WRDS_PAGE_COMMAND_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, WRDS_PANEL));
CommandsRegistry.registerCommand('pollis.remoteComputing', (accessor: ServicesAccessor) => openScaffoldWebview(accessor, REMOTECOMPUTING_PANEL));

CommandsRegistry.registerCommand(NOD_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, NOD_PANEL));

CommandsRegistry.registerCommand(ANDE_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, ANDE_PANEL));

CommandsRegistry.registerCommand(IDAT_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, IDAT_PANEL));

CommandsRegistry.registerCommand(HFM_ID, (accessor: ServicesAccessor) => {
	openHfmWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IRequestService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		accessor.get(ISecretStorageService),
		accessor.get(IWebviewService),
	);
});

CommandsRegistry.registerCommand(KGM_ID, (accessor: ServicesAccessor) => {
	openKgmWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IRequestService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		accessor.get(ISecretStorageService),
		accessor.get(IWebviewService),
	);
});

CommandsRegistry.registerCommand(SQL_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, SQL_PANEL));
CommandsRegistry.registerCommand(CSV_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, CSV_PANEL));
// PDF... in the + of Ask Pollis: a PDF picked, in the PDF Viewer, whose Send to Ask Pollis attaches its areas to the question
CommandsRegistry.registerCommand(ASK_POLLIS_OPEN_PDF_COMMAND_ID, (accessor: ServicesAccessor) => accessor.get(ICommandService).executeCommand(PDF_VIEWER_OPEN_COMMAND_ID));

// Its menu item is in Compose > Spreadsheets Lab (compose.contribution.ts)
CommandsRegistry.registerCommand(XLSX_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, XLSX_PANEL));
CommandsRegistry.registerCommand(PARQUET_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, PARQUET_PANEL));
CommandsRegistry.registerCommand(MUSICXML_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, MUSICXML_PANEL));
CommandsRegistry.registerCommand(MEI_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, MEI_PANEL));
CommandsRegistry.registerCommand(MIDI_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, MIDI_PANEL));
CommandsRegistry.registerCommand(JSON_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, JSON_PANEL));

CommandsRegistry.registerCommand(YFIN_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, YFIN_PANEL));

CommandsRegistry.registerCommand(ALPV_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, ALPV_PANEL));

CommandsRegistry.registerCommand(HFDS_ID, (accessor: ServicesAccessor) => {
	openHfdsWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IRequestService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		accessor.get(ISecretStorageService),
		accessor.get(IWebviewService),
	);
});

CommandsRegistry.registerCommand(KGDS_ID, (accessor: ServicesAccessor) => {
	openKgdsWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IRequestService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		accessor.get(ISecretStorageService),
		accessor.get(IWebviewService),
	);
});

CommandsRegistry.registerCommand(FRED_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, FRED_PANEL));
CommandsRegistry.registerCommand(WEATHER_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, WEATHER_PANEL));

CommandsRegistry.registerCommand(ECB_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, ECB_PANEL));

CommandsRegistry.registerCommand(EDGAR_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, EDGAR_PANEL));

CommandsRegistry.registerCommand(HMD_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, HMD_PANEL));

CommandsRegistry.registerCommand(IMF_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, IMF_PANEL));

CommandsRegistry.registerCommand(WBD_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, WBD_PANEL));

CommandsRegistry.registerCommand(FFD_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, FFD_PANEL));

CommandsRegistry.registerCommand(NOVD_ID, (accessor: ServicesAccessor) => openScaffoldWebview(accessor, NOVD_PANEL));


CommandsRegistry.registerCommand(CVIZ_SCATTER_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'scatter',
	);
});

CommandsRegistry.registerCommand(CVIZ_BAR_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'bar',
	);
});

CommandsRegistry.registerCommand(CVIZ_HISTOGRAM_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'histogram',
	);
});

CommandsRegistry.registerCommand(CVIZ_BOX_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'box',
	);
});

CommandsRegistry.registerCommand(CVIZ_VIOLIN_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'violin',
	);
});

CommandsRegistry.registerCommand(CVIZ_PIE_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'pie',
	);
});

CommandsRegistry.registerCommand(CVIZ_LINE_ID, (accessor: ServicesAccessor) => {
	openCvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'line',
	);
});

CommandsRegistry.registerCommand(DCMP_ECDF_ID, (accessor: ServicesAccessor) => {
	openDcmpWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'ecdf',
	);
});

CommandsRegistry.registerCommand(DCMP_QQ_ID, (accessor: ServicesAccessor) => {
	openDcmpWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'qq',
	);
});

CommandsRegistry.registerCommand(DCMP_MARGINAL_ID, (accessor: ServicesAccessor) => {
	openDcmpWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'marginal',
	);
});

CommandsRegistry.registerCommand(DCMP_CORRELOGRAM_ID, (accessor: ServicesAccessor) => {
	openDcmpWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'correlogram',
	);
});

CommandsRegistry.registerCommand(MVIZ_CORNER_ID, (accessor: ServicesAccessor) => {
	openMvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'corner',
	);
});

CommandsRegistry.registerCommand(MVIZ_PARALLEL_ID, (accessor: ServicesAccessor) => {
	openMvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'parallel',
	);
});

CommandsRegistry.registerCommand(MVIZ_BUBBLE_ID, (accessor: ServicesAccessor) => {
	openMvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'bubble',
	);
});

CommandsRegistry.registerCommand(MVIZ_HEATMAP_ID, (accessor: ServicesAccessor) => {
	openMvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'heatmap',
	);
});

CommandsRegistry.registerCommand(CPVIZ_MOSAIC_ID, (accessor: ServicesAccessor) => {
	openCpvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'mosaic',
	);
});

CommandsRegistry.registerCommand(CPVIZ_NIGHTINGALE_ID, (accessor: ServicesAccessor) => {
	openCpvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'nightingale',
	);
});

CommandsRegistry.registerCommand(CPVIZ_WATERFALL_ID, (accessor: ServicesAccessor) => {
	openCpvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'waterfall',
	);
});

CommandsRegistry.registerCommand(CPVIZ_TREEMAP_ID, (accessor: ServicesAccessor) => {
	openCpvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'treemap',
	);
});

CommandsRegistry.registerCommand(CPVIZ_SANKEY_ID, (accessor: ServicesAccessor) => {
	openCpvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'sankey',
	);
});

CommandsRegistry.registerCommand(GSVIZ_NETWORK_ID, (accessor: ServicesAccessor) => {
	openGsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'network',
	);
});

CommandsRegistry.registerCommand(GSVIZ_TREE_ID, (accessor: ServicesAccessor) => {
	openGsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'tree',
	);
});

CommandsRegistry.registerCommand(GSVIZ_CHOROPLETH_ID, (accessor: ServicesAccessor) => {
	openGsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'choropleth',
	);
});

CommandsRegistry.registerCommand(GSVIZ_VORONOI_ID, (accessor: ServicesAccessor) => {
	openGsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'voronoi',
	);
});

CommandsRegistry.registerCommand(SFVIZ_CONTOUR_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'contour',
	);
});

CommandsRegistry.registerCommand(SFVIZ_CONTOUR3D_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'contour3d',
	);
});

CommandsRegistry.registerCommand(SFVIZ_SURFACE_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'surface',
	);
});

CommandsRegistry.registerCommand(SFVIZ_VOLUME_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'volume',
	);
});

CommandsRegistry.registerCommand(SFVIZ_PHASE_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'phase',
	);
});

CommandsRegistry.registerCommand(SFVIZ_MESH_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'mesh',
	);
});

CommandsRegistry.registerCommand(SFVIZ_VOXELS_ID, (accessor: ServicesAccessor) => {
	openSfvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'voxels',
	);
});

CommandsRegistry.registerCommand(TSVIZ_TSPLOT_ID, (accessor: ServicesAccessor) => {
	openTsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'tsplot',
	);
});


CommandsRegistry.registerCommand(TSVIZ_RIBBON_ID, (accessor: ServicesAccessor) => {
	openTsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'ribbon',
	);
});

CommandsRegistry.registerCommand(TSVIZ_STACKED_ID, (accessor: ServicesAccessor) => {
	openTsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'stacked',
	);
});

CommandsRegistry.registerCommand(TSVIZ_OHLC_ID, (accessor: ServicesAccessor) => {
	openTsvizWebview(
		accessor.get(IWebviewWorkbenchService),
		accessor.get(IOpenerService),
		accessor.get(IEditorService),
		accessor.get(IQuickInputService),
		accessor.get(ICommandService),
		accessor.get(IClipboardService),
		accessor.get(INotificationService),
		accessor.get(INotebookEditorModelResolverService),
		accessor.get(INotebookKernelService),
		accessor.get(ILanguageService),
		accessor.get(IThemeService),
		accessor.get(IFileService),
		accessor.get(IPathService),
		accessor.get(IWorkspaceContextService),
		accessor.get(IStorageService),
		'ohlc',
	);
});

// Explore > Online Data Sources (its id kept from its earlier name, for the panel index and the Views)
const ADRSubmenuId = new MenuId('menubarADRSubmenu');

// "Access Model Repositories" (Hugging Face and Kaggle Models) moved to Compose > Local AI Models (compose.contribution.ts)

// Explore > Data Files (its id kept from its earlier name, for the panel index and the Views)
const CONNSubmenuId = new MenuId('menubarCONNSubmenu');

// Define a new submenu ID for "Data Visualization"
const DVSubmenuId = new MenuId('menubarDVSubmenu');

// Define a new submenu ID for "Anomalies and Novelties"
const ANSubmenuId = new MenuId('menubarANSubmenu');

// ===================================================
// TOP-LEVEL EXPLORE MENU STRUCTURE
// ===================================================

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_explore',
	submenu: ADRSubmenuId,
	title: localize('showExplore.adr', 'Online Data Sources'),
	order: 2,
});

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_explore',
	submenu: CONNSubmenuId,
	title: localize('showExplore.files', 'Data Files'),
	order: 4,
});

// Explore > Automatic Text Transcription, below PDF Files (compose.contribution.ts, order 5): a manuscript page read line by
// line by automatic text recognition, with Seshat.jl in the Julia REPL (the Time Arrow panel transcription.toml); the text
// read checked and corrected by hand beside its pages (compose/browser/ocrFilesPage.ts); pages of
// print read region by region and written as Markdown (the Time Arrow panel parseDocument.toml); a layout analysis
// model trained further on pages with their regions (the Time Arrow panel fineTuneLayoutAnalysis.toml), a line
// detection model trained further on pages with their lines and regions (the Time Arrow panel fineTuneLayout.toml), a
// reading model trained further on transcribed pages (the Time Arrow panel fineTune.toml), and a language model of
// characters made or fine-tuned from texts (the Time Arrow panel fineTuneCharacterModel.toml); Seshat.jl's benchmark
// run on this computer, case by case (the Time Arrow panel profiling.toml); and the models on this computer
// (atrModelsPage.ts), the corpora models of automatic transcription are trained and tested on (trainingCorporaPage.ts) and
// the benchmarks they are scored on, with their leaderboards (atrBenchmarksPage.ts), and famous documents to transcribe,
// with what those models read on them (famousDocumentsPage.ts)
const TranscriptionSubmenuId = new MenuId('menubarTranscriptionSubmenu');

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_files',
	submenu: TranscriptionSubmenuId,
	title: localize('showExplore.textTranscription', "Automatic Text Transcription"),
	order: 7,
});

// Explore > Automatic Score Transcription, below Automatic Text Transcription: musical scores read by Hathor.jl, built
// on Seshat.jl, with the same groups as Automatic Text Transcription; shown once a command is in it
const ScoreTranscriptionSubmenuId = new MenuId('menubarScoreTranscriptionSubmenu');

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_files',
	submenu: ScoreTranscriptionSubmenuId,
	title: localize('showExplore.scoreTranscription', "Automatic Score Transcription"),
	order: 8,
});

// The catalogues of Automatic Score Transcription, as those of Automatic Text Transcription: the models first, then the corpora of scores they are trained on, then famous compositions in their manuscripts to read
MenuRegistry.appendMenuItem(ScoreTranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: SCORE_MODELS_PAGE_COMMAND_ID, title: localize('showExplore.scoreModels', "Browse Music Recognition Models by Score Type...") },
	order: 1,
});

MenuRegistry.appendMenuItem(ScoreTranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: SCORE_CORPORA_PAGE_COMMAND_ID, title: localize('showExplore.scoreCorpora', "Browse Training Corpora...") },
	order: 2,
});

MenuRegistry.appendMenuItem(ScoreTranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: FAMOUS_COMPOSITIONS_PAGE_COMMAND_ID, title: localize('showExplore.famousCompositions', "Browse Famous Compositions...") },
	order: 3,
});

// Four groups: transcribing a document, checking and correcting its text, parsing one into Markdown and comparing other systems on it; training its models further, the layout analysis model
// first, then the line detection model, in the order the Transcribe a Document panel runs them; Seshat.jl's settings for a GPU, timed on another computer, and its benchmark run on this computer; and the catalogues, the models first, then the corpora and benchmarks they are
// trained and scored on
MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '1_transcribe',
	command: { id: TRANSCRIPTION_COMMAND_ID, title: localize('showExplore.transcribeDocument', "Transcribe a Document...") },
	order: 1,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '1_transcribe',
	command: { id: OCR_FILES_COMMANDS.works, title: localize('showExplore.checkTranscription', "Check and Correct a Transcription...") },
	order: 2,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '1_transcribe',
	command: { id: PARSE_DOCUMENT_COMMAND_ID, title: localize('showExplore.parseDocument', "Parse a Document...") },
	order: 3,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '1_transcribe',
	command: { id: COMPARE_ATR_SYSTEMS_COMMAND_ID, title: localize('showExplore.compareAtrSystems', "Compare Text Recognition Systems...") },
	order: 4,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '2_fineTune',
	command: { id: FINE_TUNE_LAYOUT_ANALYSIS_COMMAND_ID, title: localize('showExplore.fineTuneLayoutAnalysisModel', "Fine-Tune a Layout Analysis Model...") },
	order: 1,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '2_fineTune',
	command: { id: FINE_TUNE_LAYOUT_COMMAND_ID, title: localize('showExplore.fineTuneLayoutModel', "Fine-Tune a Line Detection Model...") },
	order: 2,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '2_fineTune',
	command: { id: FINE_TUNE_COMMAND_ID, title: localize('showExplore.fineTuneModel', "Fine-Tune a Recognition Model...") },
	order: 3,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '2_fineTune',
	command: { id: FINE_TUNE_CHARACTER_MODEL_COMMAND_ID, title: localize('showExplore.fineTuneCharacterModel', "Fine-Tune a Character Language Model...") },
	order: 4,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '3_profiling',
	command: { id: GPU_SETTINGS_COMMAND_ID, title: localize('showExplore.gpuSettings', "Tune GPU Settings...") },
	order: 0,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '3_profiling',
	command: { id: PROFILING_COMMAND_ID, title: localize('showExplore.profiling', "Profiling...") },
	order: 1,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: ATR_MODELS_PAGE_COMMAND_ID, title: localize('showExplore.atrModels', "Browse Text Recognition Models by Script Type...") },
	order: 1,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: TRAINING_CORPORA_PAGE_COMMAND_ID, title: localize('showExplore.trainingCorpora', "Browse Training Corpora...") },
	order: 2,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: ATR_BENCHMARKS_PAGE_COMMAND_ID, title: localize('showExplore.atrBenchmarks', "Browse Text Recognition Benchmarks...") },
	order: 3,
});

MenuRegistry.appendMenuItem(TranscriptionSubmenuId, {
	group: '4_browse',
	command: { id: FAMOUS_DOCUMENTS_PAGE_COMMAND_ID, title: localize('showExplore.famousDocuments', "Browse Famous Documents...") },
	order: 4,
});

// Explore > Databases, between Online Data Sources and Data Files, in a place of its own, as Pollis keeps its own databases (the
// SQL pane): the connection form opened on each database engine, in alphabetical order; then on Microsoft's,
// Azure SQL Database (the SQL Server form filled in for it) and SQL Server, and on ODBC, which reaches the others; then
// the Connections of the SQL pane and the SQL Databases panel
const ADBSubmenuId = new MenuId('menubarADBSubmenu');

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_explore',
	submenu: ADBSubmenuId,
	title: localize('showExplore.databases', "Databases"),
	order: 3,
});

// Explore > Remote Computing..., last of its group, below Data Files: a Julia job run on another computer, by SSH, on Kaggle or
// in Google Colab, and its results brought back to the Pollis Cabinet
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '1_explore',
	command: { id: 'pollis.remoteComputing', title: localize('showExplore.remoteComputing', "Remote Computing...") },
	order: 5,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '2_odbc',
	command: { id: NEW_AZURE_SQL_CONNECTION_COMMAND_ID, title: localize('showExplore.connectAzureSql', "Connect to Azure SQL Database...") },
	order: -2,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '1_connect',
	command: { id: `${NEW_CONNECTION_COMMAND_ID}.duckdb`, title: localize('showExplore.connectDuckDB', "Connect to DuckDB...") },
	order: 1,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '1_connect',
	command: { id: `${NEW_CONNECTION_COMMAND_ID}.postgres`, title: localize('showExplore.connectPostgres', "Connect to PostgreSQL...") },
	order: 2,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '1_connect',
	command: { id: `${NEW_CONNECTION_COMMAND_ID}.sqlite`, title: localize('showExplore.connectSQLite', "Connect to SQLite...") },
	order: 3,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '2_odbc',
	command: { id: `${NEW_CONNECTION_COMMAND_ID}.sqlserver`, title: localize('showExplore.connectSqlServer', "Connect to SQL Server...") },
	order: -1,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '2_odbc',
	command: { id: `${NEW_CONNECTION_COMMAND_ID}.odbc`, title: localize('showExplore.connectODBC', "Connect via ODBC...") },
	order: 1,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '3_manage',
	command: { id: SHOW_CONNECTIONS_COMMAND_ID, title: localize('showExplore.showConnections', "Show Connections") },
	order: 1,
});

MenuRegistry.appendMenuItem(ADBSubmenuId, {
	group: '3_manage',
	command: { id: SQL_ID, title: localize('showExplore.sqlDatabases', "SQL Databases") },
	order: 2,
});  // DuckDB.jl

// Explore > RSS and Explore > Alerts: what Pollis watches for the user, after PDF Files and the transcriptions.
const RssSubmenuId = new MenuId('menubarRssSubmenu');
const AlertsSubmenuId = new MenuId('menubarAlertsSubmenu');

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '2_explore',
	submenu: RssSubmenuId,
	title: localize('monitor.rssSubmenu', "RSS"),
	order: 4,
});

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '2_explore',
	submenu: AlertsSubmenuId,
	title: localize('monitor.alertsSubmenu', "Alerts"),
	order: 5,
});

// Explore > Media Coverage: what the news and social media said, after RSS and Alerts
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '2_explore',
	command: { id: SHOW_MEDIA_COVERAGE_COMMAND_ID, title: localize('monitor.mediaCoverage', "Media Coverage") },
	order: 6,
});

MenuRegistry.appendMenuItem(RssSubmenuId, {
	group: '1_rss',
	command: { id: RSS_FEEDS_COMMAND_ID, title: localize('monitor.rssFeeds', "RSS Feeds") },
	order: 1,
});

MenuRegistry.appendMenuItem(RssSubmenuId, {
	group: '1_rss',
	command: { id: ADD_FEED_COMMAND_ID, title: localize('monitor.addFeed', "Add Feed...") },
	order: 2,
});

MenuRegistry.appendMenuItem(RssSubmenuId, {
	group: '2_journals',
	command: { id: JOURNAL_METRICS_COMMAND_ID, title: localize('monitor.journalMetrics', "Journal Metrics") },
	order: 1,
});

MenuRegistry.appendMenuItem(AlertsSubmenuId, {
	group: '1_alerts',
	command: { id: SHOW_ALERTS_COMMAND_ID, title: localize('monitor.alerts', "Alerts") },
	order: 1,
});

MenuRegistry.appendMenuItem(AlertsSubmenuId, {
	group: '1_alerts',
	command: { id: ADD_ALERT_COMMAND_ID, title: localize('monitor.addAlert', "Add Alert...") },
	order: 2,
});

// Looking at the data: Visualise, Interactive Maps, a place or the features of a file on an OpenStreetMap base map drawn by
// MapLibre GL JS in Pollis' browser, Interactive Pivot Tables, a panel of PiTables.jl whose pivot table is dragged and
// dropped in Pollis' browser, Descriptive Statistics and Online Statistics
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '3_explore',
	submenu: DVSubmenuId,
	title: localize('showExplore.dv', 'Visualise'),
	order: 1,
});

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '3_explore',
	command: { id: INTERACTIVE_MAPS_ID, title: localize('eda.interactiveMaps', "Interactive Maps") },
	order: 1.5,
}); // DuckDB.jl + Tables.jl

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '3_explore',
	command: { id: PIVOT_TABLES_ID, title: localize('eda.pivotTables', "Interactive Pivot Tables") },
	order: 2,
}); // PiTables.jl + PollisDatasets.jl

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '3_explore',
	command: { id: DSTATS_ID, title: localize('eda.ds', 'Descriptive Statistics') },
	order: 3,
}); // StatsBase.jl + FreqTables.jl + Statistics.jl

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '3_explore',
	command: { id: OA_ID, title: localize('eda.oa', 'Online Statistics') },
	order: 4,
}); // OnlineStats.jl

// Checking the data, after a separator: anomalies and novelties found, then the events studied
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '4_explore',
	submenu: ANSubmenuId,
	title: localize('showExplore.an', 'Detect Anomalies'),
	order: 1,
}); // OutlierDetection.jl

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '4_explore',
	command: { id: NOVD_ID, title: localize('showExplore.novd', 'Detect Novelties') },
	order: 2,
}); // LIBSVM.jl + OnlineStats.jl + ChangePointDetection.jl

// Event studies of SEC filings, FOMC releases and staggered treatments, around the time of each event (eventStudiesPage.ts)
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '4_explore',
	command: { id: SHOW_EVENT_STUDIES_COMMAND_ID, title: localize('showExplore.eventStudies', 'Event Studies') },
	order: 3,
}); // EventStudies.jl

// Repairing the data, after a separator: the gaps filled
MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '5_explore',
	command: { id: HMD_ID, title: localize('showExplore.hmd', 'Handle Missing Data') },
	order: 1,
}); // Impute.jl

MenuRegistry.appendMenuItem(MenuId.MenubarExploreMenu, {
	group: '5_explore',
	command: { id: IDAT_ID, title: localize('eda.interpolation', 'Interpolate Data') },
	order: 2,
}); // Interpolations.jl + Dierckx.jl

// ===================================================
// SUBMENU: ACESSING LIBRARIES
// ===================================================
MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '1_ds',
	command: {
		id: HFDS_ID,
		title: localize('ds.hfds', 'Hugging Face Datasets'),
	},
	order: 1,
}); // HuggingFaceDatasets.jl

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '1_ds',
	command: {
		id: KGDS_ID,
		title: localize('ds.kaggle', 'Kaggle Datasets'),
	},
	order: 2,
}); // Kaggle API + CSV.jl

// Zenodo's records, searched through its REST API, with their files downloaded on request (zenodoPage.ts)
MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '1_ds',
	command: {
		id: ZENODO_REPOSITORY_COMMAND_ID,
		title: localize('ds.zenodo', "Zenodo Repository"),
	},
	order: 3,
});

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '2_ds',
	command: {
		id: YFIN_ID,
		title: localize('fit.yahoo', 'Yahoo Finance'),
	},
	order: 1,
}); // YFinance.jl

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '2_ds',
	command: {
		id: ALPV_ID,
		title: localize('fit.alpha', 'Alpha Vantage'),
	},
	order: 2,
}); // AlphaVantage.jl


MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '2_ds',
	command: {
		id: EDGAR_ID,
		title: localize('ft.edgar', 'US SEC EDGAR'),
	},
	order: 3,
}); // ScrapeSEC.jl

// The databases of finance, accounting and economics research, on WRDS's PostgreSQL server (model/browser/webviews/wrds.toml)
MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '2_ds',
	command: { id: WRDS_PAGE_COMMAND_ID, title: localize('ft.wrds', "Wharton Research Data Services (WRDS)") },
	order: 4,
}); // LibPQ.jl
MenuRegistry.appendMenuItem(MenuId.CommandPalette, {
	command: { id: WRDS_PAGE_COMMAND_ID, title: localize('ft.wrds', "Wharton Research Data Services (WRDS)"), category: localize('ft.wrdsCategory', "SQL") },
});

// Regulatory filings

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '4_ds',
	command: {
		id: FRED_ID,
		title: localize('mt.fred', 'Federal Reserve Economic Data (FRED)'),
	},
	order: 2,
}); // Fred.jl

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '4_ds',
	command: {
		id: ECB_ID,
		title: localize('mt.ecb', 'European Central Bank Data Portal'),
	},
	order: 3,
}); // European Central Bank

// Research and institutional datasets

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '4_ds',
	command: {
		id: IMF_ID,
		title: localize('mt.ifm', 'International Monetary Fund Datasets'),
	},
	order: 4,
}); // IMF SDMX API (HTTP.jl + CSV.jl)

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '4_ds',
	command: {
		id: WBD_ID,
		title: localize('mt.wbd', 'World Bank Indicators'),
	},
	order: 5,
}); // WorldBankData.jl

MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '4_ds',
	command: {
		id: FFD_ID,
		title: localize('mt.french', 'Kenneth French Data Library'),
	},
	order: 6,
}); // FamaFrenchData.jl

// The forecasts of GFS and ECMWF, read from their open servers a field at a time
MenuRegistry.appendMenuItem(ADRSubmenuId, {
	group: '5_ds',
	command: { id: WEATHER_ID, title: localize('mt.weather', "Weather Forecasts") },
	order: 1,
}); // GRIBDatasets.jl

// ===================================================
// SUBMENU: ACCESS FILES
// The formats by kind: tables, read now, and two submenus of formats to come, Audio, Music and Speech, and Life
// Sciences, for the many formats of medicine and biology.
// ===================================================

/** The precondition of a format not built yet: never met, so the menu shows it greyed out. */
const NOT_YET_AVAILABLE = ContextKeyExpr.false();

// The formats Pollis reads, each written out, as the panel index (build/pollis/makePanelIndex.ts) reads them
MenuRegistry.appendMenuItem(CONNSubmenuId, {
	group: '1_tables',
	command: { id: CSV_ID, title: localize('conn.csv', 'CSV Files') },
	order: 1,
});  // CSV.jl

MenuRegistry.appendMenuItem(CONNSubmenuId, {
	group: '1_tables',
	command: { id: PARQUET_ID, title: localize('conn.parquet', 'Parquet Files') },
	order: 3,
});  // DuckDB.jl + Parquet2.jl

MenuRegistry.appendMenuItem(CONNSubmenuId, {
	group: '1_tables',
	command: { id: JSON_ID, title: localize('conn.json', 'JSON Files') },
	order: 4,
});  // DuckDB.jl + JSON.jl

// Data Files > Audio, Music and Speech: recordings, scores, and the annotations of speech recordings
const AudioMusicSpeechSubmenuId = new MenuId('menubarAudioMusicSpeechSubmenu');
MenuRegistry.appendMenuItem(CONNSubmenuId, {
	group: '6_fields',
	submenu: AudioMusicSpeechSubmenuId,
	title: localize('conn.audioMusicSpeech', 'Audio, Music and Speech'),
	order: 1,
});

MenuRegistry.appendMenuItem(AudioMusicSpeechSubmenuId, {
	group: '2_music',
	command: { id: MUSICXML_ID, title: localize('conn.musicxml', 'MusicXML Files') },
	order: 1,
});  // Hathor.jl + DuckDB.jl + EzXML.jl

MenuRegistry.appendMenuItem(AudioMusicSpeechSubmenuId, {
	group: '2_music',
	command: { id: MEI_ID, title: localize('conn.mei', 'MEI Files') },
	order: 1.5,
});  // Hathor.jl + DuckDB.jl + EzXML.jl

MenuRegistry.appendMenuItem(AudioMusicSpeechSubmenuId, {
	group: '2_music',
	command: { id: MIDI_ID, title: localize('conn.midi', 'MIDI Files') },
	order: 2,
});  // MIDI.jl + Hathor.jl

// Data Files > Life Sciences: a few of the most common formats of each family, the rest to come with the toolboxes
// of their fields, which can add theirs to this submenu
const LifeSciencesSubmenuId = new MenuId('menubarLifeSciencesSubmenu');
MenuRegistry.appendMenuItem(CONNSubmenuId, {
	group: '6_fields',
	submenu: LifeSciencesSubmenuId,
	title: localize('conn.lifeSciences', 'Life Sciences'),
	order: 2,
});

// The formats not built yet, greyed out in their groups, after those Pollis reads
const FORMATS_TO_COME: readonly { readonly menu: MenuId; readonly group: string; readonly first: number; readonly items: readonly { readonly id: string; readonly title: string }[] }[] = [
	{
		// Audio: recorded sound, voice included
		menu: AudioMusicSpeechSubmenuId, group: '1_audio', first: 1, items: [
			{ id: 'chiara.explore.conn.wav', title: localize('conn.wav', 'WAV Files') },
			{ id: 'chiara.explore.conn.mp3', title: localize('conn.mp3', 'MP3 Files') },
			{ id: 'chiara.explore.conn.m4a', title: localize('conn.m4a', 'M4A Files') },
			{ id: 'chiara.explore.conn.opus', title: localize('conn.opus', 'Opus Files') },
		]
	},
	{
		// Speech: the annotations of speech recordings
		menu: AudioMusicSpeechSubmenuId, group: '3_speech', first: 1, items: [
			{ id: 'chiara.explore.conn.textgrid', title: localize('conn.textgrid', 'Praat TextGrids') },
		]
	},
	{
		// Medical imaging: MRI, CT and X-ray
		menu: LifeSciencesSubmenuId, group: '1_imaging', first: 1, items: [
			{ id: 'chiara.explore.conn.dicom', title: localize('conn.dicom', 'DICOM Files') },
			{ id: 'chiara.explore.conn.nifti', title: localize('conn.nifti', 'NIfTI Files') },
		]
	},
	{
		// Biosignals: ECG, EEG and sleep
		menu: LifeSciencesSubmenuId, group: '2_signals', first: 1, items: [
			{ id: 'chiara.explore.conn.edf', title: localize('conn.edf', 'EDF Files') },
			{ id: 'chiara.explore.conn.wfdb', title: localize('conn.wfdb', 'WFDB Records') },
		]
	},
	{
		// DNA and genomics
		menu: LifeSciencesSubmenuId, group: '3_genomics', first: 1, items: [
			{ id: 'chiara.explore.conn.fasta', title: localize('conn.fasta', 'FASTA and FASTQ Files') },
			{ id: 'chiara.explore.conn.vcf', title: localize('conn.vcf', 'VCF Files') },
		]
	},
	{
		// Clinical records
		menu: LifeSciencesSubmenuId, group: '4_clinical', first: 1, items: [
			{ id: 'chiara.explore.conn.fhir', title: localize('conn.fhir', 'FHIR Resources') },
		]
	},
];

for (const { menu, group, first, items } of FORMATS_TO_COME) {
	items.forEach((item, index) => MenuRegistry.appendMenuItem(menu, {
		group,
		command: { id: item.id, title: item.title, precondition: NOT_YET_AVAILABLE },
		order: first + index,
	}));
}


// ===================================================
// SUBMENU: VISUALISATION
// EDA-only plots — data-centric, pre-modelling.
// Model-diagnostic plots (Trace, Bayesian Network, etc.)
// live in their respective webview Next Steps panels.
// Core packages: StatsPlots.jl, Makie.jl, Plots.jl
// ===================================================

// ── Core Statistical ──────────────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_SCATTER_ID, title: localize('dv.scatter', 'Scatter Plot') },
	order: 1,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_BAR_ID, title: localize('dv.bar', 'Bar Chart') },
	order: 2,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_HISTOGRAM_ID, title: localize('dv.histogram', 'Histogram') },
	order: 3,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_BOX_ID, title: localize('dv.box', 'Box Plot') },
	order: 4,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_VIOLIN_ID, title: localize('dv.violin', 'Violin Plot') },
	order: 5,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_PIE_ID, title: localize('dv.pie', 'Pie Chart') },
	order: 6,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '1_dv',
	command: { id: CVIZ_LINE_ID, title: localize('dv.line', 'Line Plot') },
	order: 7,
});

// ── Distribution Comparison ───────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '2_dv',
	command: { id: DCMP_ECDF_ID, title: localize('dv.ecdf', 'Empirical Cumulative Distribution') },
	order: 1,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '2_dv',
	command: { id: DCMP_QQ_ID, title: localize('dv.qq', 'Quantile-Quantile Plot') },
	order: 2,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '2_dv',
	command: { id: DCMP_MARGINAL_ID, title: localize('dv.marginal', 'Marginal Plot') },
	order: 3,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '2_dv',
	command: { id: DCMP_CORRELOGRAM_ID, title: localize('dv.corre', 'Correlogram') },
	order: 4,
});

// ── Multivariate ──────────────────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '3_dv',
	command: { id: MVIZ_CORNER_ID, title: localize('dv.corner', 'Corner Plot') },
	order: 1,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '3_dv',
	command: { id: MVIZ_PARALLEL_ID, title: localize('dv.parallel', 'Parallel Coordinates') },
	order: 2,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '3_dv',
	command: { id: MVIZ_BUBBLE_ID, title: localize('dv.bubble', 'Bubble Chart') },
	order: 3,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '3_dv',
	command: { id: MVIZ_HEATMAP_ID, title: localize('dv.heat', 'Heatmap') },
	order: 4,
});

// ── Time Series ───────────────────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '4_dv',
	command: { id: TSVIZ_TSPLOT_ID, title: localize('dv.tsplot', 'Time Series Plot') },
	order: 1,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '4_dv',
	command: { id: TSVIZ_RIBBON_ID, title: localize('dv.ribbon', 'Ribbon Plot') },
	order: 3,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '4_dv',
	command: { id: TSVIZ_STACKED_ID, title: localize('dv.stacked', 'Stacked Area') },
	order: 4,
});

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '4_dv',
	command: { id: TSVIZ_OHLC_ID, title: localize('dv.ohlc', 'OHLC') },
	order: 5,
});

// ── Categorical and Proportional ─────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '5_dv',
	command: { id: CPVIZ_MOSAIC_ID, title: localize('dv.mp', 'Mosaic Plot') },
	order: 1,
}); // StatsPlots.jl, OnlineStats.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '5_dv',
	command: { id: CPVIZ_NIGHTINGALE_ID, title: localize('dv.nightingale', 'Nightingale Rose Chart') },
	order: 2,
}); // Makie.jl, Plots.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '5_dv',
	command: { id: CPVIZ_WATERFALL_ID, title: localize('dv.waterfall', 'Waterfall Plot') },
	order: 3,
}); // Makie.jl, Vega.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '5_dv',
	command: { id: CPVIZ_TREEMAP_ID, title: localize('dv.treemap', 'Treemap') },
	order: 4,
}); // Makie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '5_dv',
	command: { id: CPVIZ_SANKEY_ID, title: localize('dv.sankey', 'Sankey Diagram') },
	order: 5,
}); // SankeyMakie.jl, Makie.jl

// ── Graph and Spatial ─────────────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '6_dv',
	command: { id: GSVIZ_NETWORK_ID, title: localize('dv.nd', 'Network Diagram') },
	order: 1,
}); // GraphMakie.jl, Graphs.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '6_dv',
	command: { id: GSVIZ_TREE_ID, title: localize('dv.tree', 'Tree Diagram') },
	order: 2,
}); // GraphMakie.jl, Graphs.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '6_dv',
	command: { id: GSVIZ_CHOROPLETH_ID, title: localize('dv.choro', 'Choropleth') },
	order: 3,
}); // GeoMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '6_dv',
	command: { id: GSVIZ_VORONOI_ID, title: localize('dv.voronoi', 'Voronoi Plot') },
	order: 4,
}); // DelaunayTriangulation.jl, CairoMakie.jl


// ── Surfaces and Fields ───────────────────────────────────────────────

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_CONTOUR_ID, title: localize('dv.contour', 'Contour Plot') },
	order: 1,
}); // CairoMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_CONTOUR3D_ID, title: localize('dv.contour3d', '3D Contour') },
	order: 2,
}); // GLMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_SURFACE_ID, title: localize('dv.surface', 'Surface Plot') },
	order: 3,
}); // GLMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_VOLUME_ID, title: localize('dv.volume', 'Volume Plot') },
	order: 4,
}); // GLMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_PHASE_ID, title: localize('dv.phase', 'Phase Portrait') },
	order: 5,
}); // CairoMakie.jl / GLMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_MESH_ID, title: localize('dv.mesh', 'Mesh Plot') },
	order: 6,
}); // CairoMakie.jl / GLMakie.jl

MenuRegistry.appendMenuItem(DVSubmenuId, {
	group: '7_dv',
	command: { id: SFVIZ_VOXELS_ID, title: localize('dv.voxels', 'Voxel Plot') },
	order: 7,
}); // GLMakie.jl


// ============================================
// SUBMENU: ANOMALIES DETECTION
// ============================================

MenuRegistry.appendMenuItem(ANSubmenuId, {
	group: '1_nod',
	command: { id: NOD_ID, title: localize('nod.proximityBased', 'Proximity-Based Outlier Detection') },
	order: 1,
}); // KNN · LOF · COF · ABOD via OutlierDetection.jl

MenuRegistry.appendMenuItem(ANSubmenuId, {
	group: '1_nod',
	command: { id: ANDE_ID, title: localize('nod.learningBased', 'Learning-Based Anomaly Detection') },
	order: 2,
}); // Isolation Forest · AutoEncoder · DeepSAD · ESAD

