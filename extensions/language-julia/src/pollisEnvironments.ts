// Copyright (c) 2026 Antonio Saragga Seabra
// SPDX-License-Identifier: MIT

// Pollis: the Julia environment a panel's code runs in, chosen on the panel (the Julia Environment line below Powered by):
// one of the panel's own, one the panels of its submenu share, one the panels of its toolbox share, or the shared
// environment, as before. Each is a folder of ~/.pollis/julia, one for each minor version of Julia, which Pollis.packages
// fills with the packages of the panels that run in it, and nothing else. The REPL runs in one environment at a time: a
// panel whose environment is not the REPL's asks to restart it in its own.
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as vscode from 'vscode'
import { ExecutableFeature, JuliaNotFoundError } from './executables'
import * as jlpkgenv from './jlpkgenv'
import { registerCommand } from './utils'

/** The folder of ~/.pollis/julia of the environments of each level. */
const LEVEL_FOLDERS = { panel: 'panels', submenu: 'submenus', toolbox: 'toolboxes' } as const

/**
 * What a panel asks for before it runs its code: its title, and its environment's level, the key of its folder, its short
 * name and its path in the menus, which the status bar shows on hover, all absent for the shared environment.
 */
interface EnvironmentRequest {
    panel: string
    level?: keyof typeof LEVEL_FOLDERS
    key?: string
    label?: string
    tooltip?: string
}

/** The REPL, as this file needs it. */
interface Repl {
    isConnected(): boolean
    stop(): Promise<void>
}

let g_executableFeature: ExecutableFeature

/** The folder of the environment of `request`, for the Julia the REPL starts; undefined for the shared environment, or when Julia is not installed. */
async function environmentPath(request: EnvironmentRequest): Promise<string | undefined> {
    if (!request.level || !(request.level in LEVEL_FOLDERS) || !request.key || !/^[A-Za-z0-9_-]+$/.test(request.key)) {
        return undefined
    }
    let version: string
    try {
        version = (await g_executableFeature.getExecutable()).version
    } catch (err) {
        if (err instanceof JuliaNotFoundError) {
            return undefined
        }
        throw err
    }
    const [major, minor] = version.split('.')
    return path.join(os.homedir(), '.pollis', 'julia', LEVEL_FOLDERS[request.level], request.key, `v${major}.${minor}`)
}

/**
 * Make the REPL run in the environment of `request` before the panel sends it code: when it runs in another, asked
 * first, it is stopped, and the caller starts it again in this one. Resolves whether the code may be sent.
 */
async function useEnvironment(repl: Repl, request: EnvironmentRequest): Promise<boolean> {
    const folder = await environmentPath(request)
    if (request.level && !folder) {
        return false
    }
    const target = folder ? { path: folder, label: request.label || request.key, tooltip: request.tooltip } : undefined
    const current = jlpkgenv.pollisEnvironment()
    if (current?.path === target?.path) {
        return true
    }
    if (repl.isConnected()) {
        const name = (environment?: jlpkgenv.PollisEnvironment) => (environment ? `the environment ${environment.label}` : 'the shared environment')
        const restart = 'Restart the Julia REPL'
        const answer = await vscode.window.showWarningMessage(
            `The Julia REPL runs in ${name(current)}, and ${request.panel} runs in ${name(target)}. Restart the Julia REPL in ${name(target)}? What the REPL holds is lost.`,
            { modal: true },
            restart
        )
        if (answer !== restart) {
            return false
        }
        await repl.stop()
    }
    if (target) {
        // An empty project, which Pollis.packages fills
        await fs.mkdir(target.path, { recursive: true })
        try {
            await fs.writeFile(path.join(target.path, 'Project.toml'), '', { flag: 'wx' })
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'EEXIST') {
                throw err
            }
        }
    }
    await jlpkgenv.setPollisEnvironment(target)
    return true
}

/** Register the commands by which a panel runs in its environment and reads which packages it holds. */
export function activatePollisEnvironments(context: vscode.ExtensionContext, executableFeature: ExecutableFeature, repl: Repl) {
    g_executableFeature = executableFeature
    context.subscriptions.push(
        registerCommand('language-julia.pollisUseEnvironment', (request: EnvironmentRequest) => useEnvironment(repl, request)),
        registerCommand('language-julia.pollisEnvironmentPath', (request: EnvironmentRequest) => environmentPath(request))
    )
}
