// Copyright (c) 2026 Antonio Saragga Seabra
// SPDX-License-Identifier: MIT

// Pollis: the Julia environment a panel's code runs in, chosen on the panel (the Julia Environment line below Powered by):
// one of the panel's own, one the panels of its submenu share, one the panels of its toolbox share, or the shared
// environment, as before. Each is a folder of ~/.pollis/julia, one for each minor version of Julia, which Pollis.packages
// fills with the packages of the panels that run in it, and nothing else; that of a submenu or a toolbox also takes, as the
// REPL moves to it, those of the environments of its panels. The REPL runs in one environment at a time: the
// panel in focus sets it while the REPL is not running or has run nothing yet; a REPL that has run code in another is
// restarted, when the user agrees, only when the panel runs its code, its choice changes or the user asks on the panel.
import child_process from 'node:child_process'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as vscode from 'vscode'
import { ExecutableFeature, JuliaNotFoundError } from './executables'
import * as jlpkgenv from './jlpkgenv'
import { registerCommand } from './utils'
import { promisify } from 'node:util'

const execFile = promisify(child_process.execFile)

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
    /** Of a submenu or a toolbox: the keys of its panels, whose environments it takes the packages of. */
    members?: string[]
}

/** The REPL, as this file needs it. */
interface Repl {
    isConnected(): boolean
    /** Resolved once a REPL that is starting has connected; at once when none is starting. */
    whenConnected(): Promise<unknown>
    stop(): Promise<void>
    /** Start the REPL, the focus kept where it is. */
    start(): Promise<unknown>
    onDidStart: vscode.Event<unknown>
    onDidStop: vscode.Event<unknown>
    /** Fired when the REPL starts to run code: sent to it, or typed at julia>. */
    onDidStartEval: vscode.Event<unknown>
}

/** Whether the REPL has run any code since it started: until then it holds nothing that a restart would lose. */
let g_replHoldsWork = false

/**
 * The requests of the panels, one after another in the order they come: a request that is slow, as one that merges the
 * environments of the panels of a submenu, would otherwise finish after a later one and leave the REPL in the environment
 * chosen before the last.
 */
let g_requests: Promise<unknown> = Promise.resolve()

/** Run `request` once the requests before it have finished. */
function inTurn<T>(request: () => Promise<T>): Promise<T> {
    const result = g_requests.then(request, request)
    g_requests = result.catch(() => undefined)
    return result
}

/** Where the REPL runs, for a panel to show whether it runs in the panel's environment. */
interface EnvironmentState {
    running: boolean
    /** The short name of the REPL's environment, undefined for the shared one. */
    current?: string
    /** Whether the REPL runs in the environment of the request, or, when it is not running, starts in it. */
    matches: boolean
}

/** Tell the panels that the REPL has started, stopped or changed environment, for them to show whether it runs in theirs. */
function notifyPanels(): void {
    vscode.commands.executeCommand('pollis.juliaEnvironmentChanged').then(undefined, () => undefined)
}

let g_executableFeature: ExecutableFeature

/** merge_environments.jl, of the scripts of the extension. */
let g_mergeScript: string

/**
 * Fill the environment of a submenu or a toolbox, the folder `folder`, with the packages of the environments of its
 * panels (`request.members`), at the versions they have there (merge_environments.jl): a REPL that starts in it then
 * loads what its panels have in their own. A failure leaves the environment as it was, for Add to Environment to fill.
 */
async function mergeMembers(folder: string, request: EnvironmentRequest): Promise<void> {
    if (request.level === 'panel' || !request.members?.length) {
        return
    }
    const members: string[] = []
    for (const key of request.members) {
        const member = await environmentPath({ panel: request.panel, level: 'panel', key })
        if (member) {
            members.push(member)
        }
    }
    if (!members.length) {
        return
    }
    try {
        const julia = await g_executableFeature.getExecutable()
        await execFile(julia.command, [...julia.args, '--startup-file=no', '--history-file=no', g_mergeScript, folder, ...members])
    } catch (err) {
        console.warn('Pollis: the environments of the panels could not be merged', err)
    }
}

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
 * first, it is stopped, and the caller starts it again in this one. With `ask` false, as when a panel comes into focus, a
 * REPL running in another environment is left as it is. Resolves whether the REPL runs, or will start, in it.
 */
async function useEnvironment(repl: Repl, request: EnvironmentRequest, ask = true): Promise<boolean> {
    const folder = await environmentPath(request)
    if (request.level && !folder) {
        return false
    }
    const target = folder ? { path: folder, label: request.label || request.key, tooltip: request.tooltip } : undefined
    // A REPL still starting runs in the environment it was started in: waited for, so as not to be taken for one not running
    await repl.whenConnected()
    const current = jlpkgenv.pollisEnvironment()
    if (current?.path === target?.path) {
        // A REPL about to start in it, as a panel runs its code: started with the packages of the panels as they are now
        if (target && ask && !repl.isConnected()) {
            await mergeMembers(target.path, request)
        }
        return true
    }
    // A REPL that has run nothing yet restarts in the panel's environment without asking: it holds nothing to lose
    const restartAlone = repl.isConnected() && !g_replHoldsWork
    if (repl.isConnected() && !restartAlone) {
        if (!ask) {
            return false
        }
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
    } else if (restartAlone) {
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
        await mergeMembers(target.path, request)
    }
    await jlpkgenv.setPollisEnvironment(target)
    notifyPanels()
    if (restartAlone && !ask) {
        // As it was, running; a panel that runs code starts it itself
        void repl.start()
    }
    return true
}

/** Where the REPL runs, against the environment of `request`. */
async function environmentState(repl: Repl, request: EnvironmentRequest): Promise<EnvironmentState> {
    const current = jlpkgenv.pollisEnvironment()
    return { running: repl.isConnected(), current: current?.label, matches: current?.path === (await environmentPath(request)) }
}

/** Register the commands by which a panel runs in its environment and reads which packages it holds. */
export function activatePollisEnvironments(context: vscode.ExtensionContext, executableFeature: ExecutableFeature, repl: Repl) {
    g_executableFeature = executableFeature
    g_mergeScript = path.join(context.extensionPath, 'scripts', 'terminalserver', 'merge_environments.jl')
    context.subscriptions.push(
        registerCommand('language-julia.pollisUseEnvironment', (request: EnvironmentRequest) => inTurn(() => useEnvironment(repl, request))),
        registerCommand('language-julia.pollisFocusEnvironment', (request: EnvironmentRequest) => inTurn(() => useEnvironment(repl, request, false))),
        registerCommand('language-julia.pollisEnvironmentState', (request: EnvironmentRequest) => environmentState(repl, request)),
        repl.onDidStart(() => {
            g_replHoldsWork = false
            notifyPanels()
        }),
        repl.onDidStop(() => notifyPanels()),
        repl.onDidStartEval(() => {
            g_replHoldsWork = true
        }),
        registerCommand('language-julia.pollisEnvironmentPath', (request: EnvironmentRequest) => environmentPath(request))
    )
}
