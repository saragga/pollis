// POLLIS: the id of this window, which the Julia REPL and the notebook kernels get as POLLIS_WINDOW. PollisDB names
// the REPL's connection snapshots with it, so that the Databases view of each window shows only the connections of its
// own REPL, and the file through which the REPL serves its Shared Session, which the window's notebooks attach.

import { randomUUID } from 'crypto'
import { existsSync, readFileSync } from 'fs'
import { isAbsolute, join } from 'path'
import * as vscode from 'vscode'

export const POLLIS_WINDOW = randomUUID()

// POLLIS: the folder of the Pollis Cabinet, which the Julia REPL and the notebook kernels get as POLLIS_CABINET, so
// that the panels' code names the files in it from there: the first folder open in the window that is one (it holds
// pollis.toml), else the one the setting pollis.cabinet.location remembers, when it is still one. They get as
// SESHAT_MODELS its folder models/atr, where Seshat.jl downloads each of its published models into a folder named after
// it, as Zenodo Repository saves each model it downloads, so that every model of automatic text recognition is there.
export function pollisCabinetEnv(): { POLLIS_CABINET?: string; SESHAT_MODELS?: string } {
    const isWorkspace = (folder: string) => existsSync(join(folder, 'pollis.toml'))
    const open = (vscode.workspace.workspaceFolders ?? [])
        .filter(folder => folder.uri.scheme === 'file')
        .map(folder => folder.uri.fsPath)
        .find(isWorkspace)
    const remembered = vscode.workspace.getConfiguration('pollis.cabinet').get<string>('location')?.trim()
    const workspace = open ?? (remembered && isAbsolute(remembered) && isWorkspace(remembered) ? remembered : undefined)
    return workspace ? { POLLIS_CABINET: workspace, SESHAT_MODELS: join(workspace, modelsFolder(workspace), 'atr') } : {}
}

// POLLIS: Pollis' copy of ECharts, in the extension's libs, which the Julia REPL and the notebook kernels get as
// POLLIS_ECHARTS, so that the pages a package writes for Pollis' browser, such as those of PiTables.jl, link it in
// place of a copy of their own.
export function pollisEChartsEnv(extensionPath: string): { POLLIS_ECHARTS?: string } {
    const file = join(extensionPath, 'libs', 'echarts', 'echarts.min.js')
    return existsSync(file) ? { POLLIS_ECHARTS: file } : {}
}

// POLLIS: the folder of models of a Pollis Cabinet: the one its pollis.toml names as `models` in [folders], as
// pollisCabinet.contribution.ts reads it, inside the Pollis Cabinet; else models.
function modelsFolder(workspace: string): string {
    let toml = ''
    try {
        toml = readFileSync(join(workspace, 'pollis.toml'), 'utf8')
    } catch {
        return 'models'
    }
    let inFolders = false
    for (const line of toml.split(/\r?\n/)) {
        const table = /^\s*\[(?<table>[^\]]+)\]/.exec(line)
        if (table) {
            inFolders = table.groups?.table.trim() === 'folders'
            continue
        }
        const path = inFolders ? /^\s*models\s*=\s*"(?<path>[^"]*)"/.exec(line)?.groups?.path.trim() : undefined
        if (path && !isAbsolute(path) && !/^[a-zA-Z]:/.test(path) && !path.split(/[\\/]/).includes('..')) {
            return path
        }
    }
    return 'models'
}
