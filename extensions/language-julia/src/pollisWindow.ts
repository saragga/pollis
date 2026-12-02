// POLLIS: the id of this window, which the Julia REPL and the notebook kernels get as POLLIS_WINDOW. PollisDB names
// the REPL's connection snapshots with it, so that the Databases view of each window shows only the connections of its
// own REPL, and the file through which the REPL serves its Shared Session, which the window's notebooks attach.

import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { isAbsolute, join } from 'path'
import * as vscode from 'vscode'

export const POLLIS_WINDOW = randomUUID()

// POLLIS: the folder of the Pollis Cabinet, which the Julia REPL and the notebook kernels get as POLLIS_CABINET, so
// that the panels' code names the files in it from there: the first folder open in the window that is one (it holds
// pollis.toml), else the one the setting pollis.cabinet.location remembers, when it is still one.
export function pollisCabinetEnv(): { POLLIS_CABINET?: string } {
    const isWorkspace = (folder: string) => existsSync(join(folder, 'pollis.toml'))
    const open = (vscode.workspace.workspaceFolders ?? [])
        .filter(folder => folder.uri.scheme === 'file')
        .map(folder => folder.uri.fsPath)
        .find(isWorkspace)
    const remembered = vscode.workspace.getConfiguration('pollis.cabinet').get<string>('location')?.trim()
    const workspace = open ?? (remembered && isAbsolute(remembered) && isWorkspace(remembered) ? remembered : undefined)
    return workspace ? { POLLIS_CABINET: workspace } : {}
}
