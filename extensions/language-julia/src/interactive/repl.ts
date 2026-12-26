import * as fs from 'async-file'
import { Subject } from 'await-notify'
import * as net from 'net'
import { homedir } from 'os'
import * as path from 'path'
import { v4 as uuidv4 } from 'uuid'
import * as vscode from 'vscode'
import * as rpc from 'vscode-jsonrpc/node'
import * as jlpkgenv from '../jlpkgenv'
import { switchEnvToPath } from '../jlpkgenv'
import { LanguageClientFeature } from '../languageClient'
import { JuliaExecutable, ExecutableFeature, JuliaupChannel, JuliaNotFoundError } from '../executables'
import * as telemetry from '../telemetry'
import {
    generatePipeName,
    getCustomEnvironmentVariables,
    inferJuliaNumThreads,
    getVersionedParamsAtPosition,
    onEvent,
    registerCommand,
    setContext,
    parseVSCodeVariables,
    wrapCrashReporting,
} from '../utils'
import { VersionedTextDocumentPositionParams } from './misc'
import * as modules from './modules'
import * as plots from './plots'
import * as results from './results'
import { Frame, openFile } from './results'
import { notifyTypeProgress, Progress, ProgressBars } from './progress'
import { TaskRunnerTerminal } from '../taskRunnerTerminal'
import { whenDuckDBReady } from '../pollisDuckDB'
import { compileDocumentsInBackground, pollisDBInstalled } from '../pollisDocuments'
import { precompileInBackground } from '../pollisPrecompile'
import { activatePollisEnvironments } from '../pollisEnvironments'
import { answerBrowseRequests } from '../pollisBrowse'
import { answerAgentRequests } from '../pollisAgent'
import { answerRunPartNotifications } from '../pollisRunParts'
import { activatePollisLiveRun } from '../pollisLiveRun'
import { answerNotifyNotifications } from '../pollisNotify'
import { answerLlamaServerRequests } from '../pollisLlamaServer'
import { POLLIS_WINDOW, pollisCabinetEnv, pollisEChartsEnv } from '../pollisWindow'
import { activatePollisRepl } from './pollisTerminal'
import { promise as fastq } from 'fastq'
import { randomUUID } from 'crypto'
import { promisify } from 'node:util'
import child_process from 'node:child_process'
import { Uri } from 'vscode'
const exec = promisify(child_process.exec)

let g_context: vscode.ExtensionContext = null
let g_languageClientFeature: LanguageClientFeature = null
let g_compiledProvider = null
export const g_evalQueue = fastq(sendEvalRequest, 1)

let g_terminal: vscode.Terminal = null

export let g_connection: rpc.MessageConnection = undefined
// POLLIS: counts the connections of Julia REPLs, so that the Pollis panels can tell a new REPL (a restart) from
// the one that ran their Code Example (see withExampleFirst in model.handler.ts).
let g_replSession = 0
export let g_replDebugPipename: string | undefined = undefined

let g_terminal_is_persistent: boolean = false

// POLLIS: while a REPL started here has not connected yet, resolved once it has; for an environment chosen on a panel
// to wait for it rather than take it for a REPL not running (pollisEnvironments.ts)
let g_connecting: Promise<unknown> | undefined = undefined

/** Resolved once a REPL that is starting has connected, or has not after a minute; at once when none is starting. */
function whenConnected(): Promise<unknown> {
    return g_connecting ? Promise.race([g_connecting, new Promise(resolve => setTimeout(resolve, 60000))]) : Promise.resolve()
}

let g_ExecutableFeature: ExecutableFeature

// POLLIS: returns whether a REPL is running, so that callers (the Pollis panels' "Send to Julia
// REPL") only send code when it is.
async function startREPLCommand(): Promise<boolean> {
    return await startREPL(false, true)
}

async function startREPLWithVersionCommand(versionName?: string) {
    await startREPLWithVersion(versionName)
}

let g_replStatusBarItem: vscode.StatusBarItem | undefined

// POLLIS: the threads of the running REPL, those of its default pool and of its interactive pool, read once
// when it connects: Julia fixes them when it starts, so they change only with a restart.
const requestTypeReplThreads = new rpc.RequestType<void, number[], void>('repl/threads')
let g_replThreads: number[] | undefined

async function readReplThreads(connection: rpc.MessageConnection) {
    g_replThreads = undefined
    try {
        g_replThreads = await connection.sendRequest(requestTypeReplThreads, null)
    } catch {
        // A REPL server without the request, or a REPL closed meanwhile: no count is shown.
    }
    updateReplStatusBar()
}

// POLLIS: the threads of the REPL, and where they come from, in the tooltip of its status bar item, whose text stays
// short beside those of Pollis REPL and DuckDB REPL.
function replThreadsTooltip(): string {
    if (!g_replThreads) {
        return ''
    }
    const [threads, interactive] = g_replThreads
    const setting = vscode.workspace.getConfiguration('julia').get<number | string | null>('NumThreads')
    const source = setting !== null && setting !== undefined
        ? `the setting julia.NumThreads (${setting})`
        : process.env['JULIA_NUM_THREADS'] !== undefined
            ? `the environment variable JULIA_NUM_THREADS (${process.env['JULIA_NUM_THREADS']})`
            : 'Julia\'s default'
    const pools = interactive > 0
        ? `${threads} ${threads === 1 ? 'thread' : 'threads'} for computations and ${interactive} interactive`
        : `${threads} ${threads === 1 ? 'thread' : 'threads'}`
    return `\n${pools}, set by ${source}. A change takes effect when the REPL restarts.`
}

// Click handler for the status-bar Julia REPL item: start it if down, otherwise offer actions.
async function showREPLActions() {
    if (!isConnected()) {
        await startREPL(false, true)
        return
    }
    const pick = await vscode.window.showQuickPick(
        [
            { label: '$(terminal) Show REPL', action: 'show' },
            { label: '$(debug-restart) Restart REPL', action: 'restart' },
            { label: '$(debug-stop) Stop REPL', action: 'stop' },
        ],
        { placeHolder: 'Julia REPL' }
    )
    if (!pick) {
        return
    }
    if (pick.action === 'show') {
        g_terminal?.show(false)
    } else if (pick.action === 'restart') {
        await restartREPL()
    } else if (pick.action === 'stop') {
        await stopREPL()
    }
}

function updateReplStatusBar() {
    if (!g_replStatusBarItem) {
        return
    }
    if (isConnected()) {
        g_replStatusBarItem.text = '$(circle-filled) Julia REPL'
        g_replStatusBarItem.tooltip = 'Julia REPL running — click for actions (show / restart / stop)' + replThreadsTooltip()
    } else {
        g_replStatusBarItem.text = '$(circle-outline) Julia REPL'
        g_replStatusBarItem.tooltip = 'Start the Julia REPL'
    }
}

async function confirmKill() {
    const strategy = vscode.workspace.getConfiguration('julia').get<string>('persistentSession.closeStrategy')

    if (strategy === 'close') {
        return true
    }
    if (strategy === 'disconnect') {
        return false
    }

    const disconnect = 'Disconnect'
    const close = 'Close'
    const disconnectAlways = 'Always disconnect'
    const closeAlways = 'Always close'
    const choice = await vscode.window.showInformationMessage(
        'This is a persistent tmux session. Do you want to close it or disconnect from it?',
        disconnect,
        close,
        disconnectAlways,
        closeAlways
    )
    switch (choice) {
        case disconnectAlways:
            vscode.workspace
                .getConfiguration('julia')
                .update('persistentSession.closeStrategy', 'disconnect', vscode.ConfigurationTarget.Global)
            return false
        case disconnect:
            return false
        case closeAlways:
            vscode.workspace
                .getConfiguration('julia')
                .update('persistentSession.closeStrategy', 'close', vscode.ConfigurationTarget.Global)
            return true
        case close:
            return true
    }
}

async function stopREPL(onDeactivate = false) {
    const config = vscode.workspace.getConfiguration('julia')
    if (g_terminal_is_persistent && !onDeactivate) {
        try {
            const sessionName = parseSessionArgs(config.get('persistentSession.tmuxSessionName'))
            const killSession = await confirmKill()
            if (killSession) {
                await exec(`tmux kill-session -t ${sessionName}`)
            }
        } catch (err) {
            vscode.window.showErrorMessage('Failed to close tmux session: ' + err.stderr)
        }
    }
    if (isConnected()) {
        g_connection.end()
        g_connection.dispose()
        g_connection = undefined
    }
    if (g_terminal) {
        g_terminal.dispose()
        g_terminal = null
    }
    g_replDebugPipename = undefined
}

async function restartREPL() {
    await stopREPL()
    await startREPL(false, true)
}

function getEditor(): string {
    return vscode.workspace.getConfiguration('julia').get('editor')
}
export function isConnected() {
    return Boolean(g_connection)
}

function sanitize(str: string) {
    return str.toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-')
}
function parseSessionArgs(name: string) {
    return sanitize(parseVSCodeVariables(name))
}

// FIXME: refactor this!
/** The arguments for Julia of the setting `julia.additionalArgs`. */
function getAdditionalArgs(): string[] {
    const config = vscode.workspace.getConfiguration('julia')
    return ((config.get('additionalArgs') as string[]) || []).map((arg) => parseVSCodeVariables(arg))
}

/** The environment variables of the REPL that its packages may depend on: those of the settings and the package server. */
export function getPackageEnvironment(): { [key: string]: string } {
    const env = getCustomEnvironmentVariables()
    const pkgServer: string = vscode.workspace.getConfiguration('julia').get('packageServer')
    return pkgServer.length !== 0 ? { ...env, JULIA_PKG_SERVER: pkgServer } : env
}

// POLLIS: compiles the packages of the REPL's environments that are stale, in the background (pollisPrecompile.ts),
// and the documents of Help > Documentation (pollisDocuments.ts): after the built-in database's install, if it runs,
// so that two installs never run at once.
async function precompileREPLPackages(juliaExecutable: JuliaExecutable) {
    precompileInBackground(g_context, juliaExecutable, await jlpkgenv.getAbsEnvPath(), getAdditionalArgs(), { ...getPackageEnvironment(), ...jlpkgenv.pollisLoadPath() })
    compileDocumentsInBackground(g_context, juliaExecutable, getPackageEnvironment())
}

export async function startREPL(
    preserveFocus: boolean,
    showTerminal: boolean = true,
    juliaExecutable?: JuliaExecutable
): Promise<boolean> {
    const config = vscode.workspace.getConfiguration('julia')
    const isPersistentSession = Boolean(config.get('persistentSession.enabled'))

    if (g_terminal) {
        if (showTerminal) {
            g_terminal.show(preserveFocus)
        }
        return true
    }

    if (isConnected()) {
        return true
    }

    const terminalConfig = vscode.workspace.getConfiguration('terminal')
    const pipename = generatePipeName(uuidv4(), 'vsc-jl-repl')
    const debugPipename = generatePipeName(uuidv4(), 'vsc-jl-repldbg')
    g_replDebugPipename = debugPipename
    const startupPath = path.join(g_context.extensionPath, 'scripts', 'terminalserver', 'terminalserver.jl')
    const nthreads = inferJuliaNumThreads()
    const pkgenvpath = await jlpkgenv.getAbsEnvPath()

    const juliaIconPath = vscode.Uri.file(path.join(g_context.extensionPath, 'images', 'julia-dots-outline.svg'))

    // remember to change ../../scripts/terminalserver/terminalserver.jl when adding/removing args here:
    function getArgs() {
        const jlarg2 = [startupPath, pipename, debugPipename, telemetry.getCrashReportingPipename()]
        jlarg2.push(`USE_REVISE=${config.get('useRevise')}`)
        jlarg2.push(`USE_PROGRESS=${config.get('useProgressFrontend')}`)
        jlarg2.push(`ENABLE_SHELL_INTEGRATION=${terminalConfig.get('integrated.shellIntegration.enabled')}`)
        jlarg2.push(`DEBUG_MODE=${Boolean(process.env.DEBUG_MODE)}`)
        jlarg2.push(`PLOTS_DEFAULT_MIME=${config.get('plots.defaultMimeType')}`)

        if (nthreads === 'auto') {
            jlarg2.splice(0, 0, '--threads=auto')
        }

        return jlarg2
    }

    const env: { [key: string]: string } = {
        ...getCustomEnvironmentVariables(),
        JULIA_EDITOR: getEditor(),
        JULIA_VSCODE_REPL: isPersistentSession ? null : '1',
        POLLIS_WINDOW: POLLIS_WINDOW,
        ...pollisCabinetEnv(),
        ...pollisEChartsEnv(g_context.extensionPath),
        // POLLIS: in the environment of a panel, a submenu or a toolbox, only its packages and the standard library's
        ...jlpkgenv.pollisLoadPath(),
    }

    if (nthreads !== undefined && nthreads !== 'auto') {
        env['JULIA_NUM_THREADS'] = nthreads
    }

    const pkgServer: string = config.get('packageServer')
    if (pkgServer.length !== 0) {
        env['JULIA_PKG_SERVER'] = pkgServer
    }

    let shellPath: string, shellArgs: string[]
    if (!juliaExecutable) {
        try {
            juliaExecutable = await g_ExecutableFeature.getExecutable(true)
        } catch (err) {
            if (err instanceof JuliaNotFoundError) {
                vscode.window.showErrorMessage('Cannot start the Julia REPL: Julia is not installed.')
                return false
            }
            throw err
        }
    }

    const terminalName = makeTerminalName(juliaExecutable)

    if (g_terminal_is_persistent && isConnected()) {
        shellPath = config.get('persistentSession.shell')
        const sessionName = parseSessionArgs(config.get('persistentSession.tmuxSessionName'))
        const shellExecutionArgs = (
            <string | undefined>config.get('persistentSession.shellExecutionArgument') ?? '-c'
        ).split(' ')
        shellArgs = [...shellExecutionArgs, `tmux attach -t ${sessionName}`]

        g_terminal = vscode.window.createTerminal({
            name: terminalName,
            shellPath: shellPath,
            shellArgs: shellArgs,
            isTransient: true,
            hideFromUser: true,
            env: env,
        })
        g_terminal_is_persistent = true
        g_terminal.show(preserveFocus)
        return
    }

    const juliaIsConnectedPromise = startREPLMsgServer(pipename, juliaExecutable)

    const additionalArgs = getAdditionalArgs()
    const jlarg1 = ['-i', '--banner=no', `--project=${pkgenvpath}`].concat(additionalArgs)

    if (isPersistentSession) {
        shellPath = config.get('persistentSession.shell')
        const shellExecutionArgs = (
            <string | undefined>config.get('persistentSession.shellExecutionArgument') ?? '-c'
        ).split(' ')
        const sessionName = parseSessionArgs(config.get('persistentSession.tmuxSessionName'))
        if (isConnected()) {
            shellArgs = [...shellExecutionArgs, `tmux attach -t ${sessionName}`]
        } else {
            const connectJuliaCode = juliaConnector(pipename, debugPipename)

            const juliaAndArgs =
                `JULIA_VSCODE_REPL='1' JULIA_NUM_THREADS=${env.JULIA_NUM_THREADS ?? ''} JULIA_EDITOR=${getEditor()} ${juliaExecutable.command} ${[
                    ...juliaExecutable.args,
                    ...jlarg1,
                    ...getArgs(),
                ].join(' ')}`.replace(/"/g, '\\"')
            const shellJuliaAndArgs = `${shellPath} ${shellExecutionArgs.join(' ')} "${juliaAndArgs}"`.replace(
                /((?:\\)*)"/g,
                (_, cap) => {
                    if (cap.length === 0) {
                        return '\\"'
                    } else {
                        return '\\\\' + cap + '"'
                    }
                }
            )
            shellArgs = [
                ...shellExecutionArgs,
                // create a new tmux session, set remain-on-exit to true, and attach; if the session already exists we just attach to the existing session
                `tmux new -d -s ${sessionName} "${shellJuliaAndArgs}" && tmux set -q remain-on-exit && tmux attach -t ${sessionName} ||
                tmux send-keys -t ${sessionName}.left ^A ^K ^H '${connectJuliaCode}' ENTER && tmux attach -t ${sessionName}`,
            ]
        }
        g_terminal_is_persistent = true
        g_terminal = vscode.window.createTerminal({
            name: terminalName,
            shellPath: shellPath,
            shellArgs: shellArgs,
            isTransient: true,
            iconPath: juliaIconPath,
            hideFromUser: true,
            env,
        })
    } else {
        shellPath = juliaExecutable.command
        shellArgs = [...juliaExecutable.args, ...jlarg1, ...getArgs()]
        g_terminal_is_persistent = false

        const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri

        if (config.get('repl.keepAlive')) {
            const task = new TaskRunnerTerminal(terminalName, shellPath, shellArgs, {
                cwd: workspaceFolder,
                env,
                iconPath: juliaIconPath,
                echoMessage: false,
                shellIntegrationNonce: randomUUID(),
                onExitMessage(exitCode) {
                    if (exitCode === 0) {
                        return
                    }
                    return `\n\rThis Julia process exited with code ${exitCode}. Press any key to close the terminal.\n\r\n\r`
                },
            })

            g_terminal = task.terminal
        } else {
            g_terminal = vscode.window.createTerminal({
                name: terminalName,
                shellPath: shellPath,
                shellArgs: shellArgs,
                isTransient: true,
                hideFromUser: true,
                env,
                cwd: workspaceFolder,
                shellIntegrationNonce: randomUUID(),
            })
        }
    }

    g_terminal.show(preserveFocus)
    const connecting = juliaIsConnectedPromise.wait()
    g_connecting = connecting
    try {
        await connecting
    } finally {
        if (g_connecting === connecting) {
            g_connecting = undefined
        }
    }
    return true
}

/**
 * Pollis: the terminal is "Julia REPL", as the DuckDB REPL is "DuckDB REPL", so that the terminal list shows the name in
 * full; the status bar shows the Julia version. A REPL on a juliaup channel of its own keeps its version and channel in
 * the name, so that two REPLs are told apart.
 */
function makeTerminalName(juliaExecutable: JuliaExecutable) {
    const version = juliaExecutable.version
    const channelName = juliaExecutable.juliaupChannel?.name

    if (channelName === undefined || version.includes(channelName)) {
        return 'Julia REPL'
    }
    return `Julia REPL (v${version}, +${channelName})`
}

async function startREPLWithVersion(channelName?: string) {
    const isInteractive = channelName === undefined
    let juliaup
    try {
        juliaup = await g_ExecutableFeature.getJuliaupExecutable()
    } catch (err) {
        if (err instanceof JuliaNotFoundError) {
            vscode.window.showErrorMessage('Please install juliaup to manage multiple versions!')
            return
        }
        throw err
    }

    if (!juliaup) {
        if (isInteractive) {
            vscode.window.showErrorMessage('Please install juliaup to manage multiple versions!')
            return
        } else {
            throw Error('Please install juliaup to manage multiple versions!')
        }
    }

    let installedChannels: JuliaupChannel[]
    try {
        installedChannels = await juliaup.installed()
    } catch (err) {
        if (err instanceof JuliaNotFoundError) {
            // `installed()` already showed an error message to the user.
            return
        }
        throw err
    }
    const versions: (JuliaupChannel & vscode.QuickPickItem)[] = installedChannels.map((c) => {
        return {
            ...c,
            label: c.name,
        }
    })

    let selectedChannel: JuliaupChannel & vscode.QuickPickItem

    if (isInteractive) {
        const select = await vscode.window.showQuickPick(versions, {
            placeHolder: 'Select version',
            title: 'Start REPL with specific version',
        })

        if (!select) {
            return
        }
        selectedChannel = select
    } else {
        const juliaObj = versions.find((ele) => ele.name === channelName)

        if (!juliaObj && !isInteractive) {
            throw Error('Requested julia version might not be installed, please recheck the version name!')
        }
    }

    const juliaExecutable = new JuliaExecutable(selectedChannel)

    await startREPL(false, true, juliaExecutable)
}

function juliaConnector(pipename: string, debugPipename: string, start = false) {
    const connect = `VSCodeServer.serve(raw"${pipename}", raw"${debugPipename}"; is_dev = "DEBUG_MODE=true" in Base.ARGS, error_handler = (err, bt) -> VSCodeServer.global_err_handler(err, bt, raw"${telemetry.getCrashReportingPipename()}", "REPL", should_exit=false));nothing # re-establishing connection with VSCode`
    if (start) {
        return (
            `include(raw"${path.join(g_context.extensionPath, 'scripts', 'terminalserver', 'load_vscodeserver.jl')}");` +
            connect
        )
    } else {
        return connect
    }
}

async function connectREPL() {
    const pipename = generatePipeName(uuidv4(), 'vsc-jl-repl')
    const debugPipename = generatePipeName(uuidv4(), 'vsc-jl-repldbg')
    g_replDebugPipename = debugPipename
    const juliaIsConnectedPromise = startREPLMsgServer(pipename)
    const connectJuliaCode = juliaConnector(pipename, debugPipename, true)

    const config = vscode.workspace.getConfiguration('julia')

    if (config.get<boolean>('persistentSession.alwaysCopy')) {
        vscode.env.clipboard.writeText(connectJuliaCode)
        vscode.window.showInformationMessage('Start a Julia session and execute the code in your clipboard into it.')
        await _connectREPL(juliaIsConnectedPromise)
    } else {
        const copy = 'Copy code'
        const always = 'Always copy code'
        const click = await vscode.window.showInformationMessage(
            'Start a Julia session and execute the code copied into your clipboard by the button below into it.',
            always,
            copy
        )
        if (click === always) {
            config.update('persistentSession.alwaysCopy', true, vscode.ConfigurationTarget.Global)
        }
        if (click) {
            vscode.env.clipboard.writeText(connectJuliaCode)
            await _connectREPL(juliaIsConnectedPromise)
        }
    }
}

async function _connectREPL(juliaIsConnectedPromise) {
    try {
        await juliaIsConnectedPromise.wait()
        vscode.window.showInformationMessage('Successfully connected to external Julia REPL.')
    } catch {
        vscode.window.showErrorMessage('Failed to connect to external Julia REPL.')
    }
}

async function disconnectREPL() {
    if (g_terminal) {
        await vscode.window.showWarningMessage('Cannot disconnect from integrated REPL.')
    } else {
        if (isConnected()) {
            g_connection.end()
            g_connection.dispose()
            g_connection = undefined
        }
    }
}

// POLLIS: `inside` names the modules that this run also steps into, those of `@enter inside=SomeModule`
function debuggerAttach(params: { stopOnEntry: boolean; pipename: string; inside?: string[] }) {
    vscode.debug.startDebugging(undefined, {
        type: 'julia',
        request: 'attach',
        name: 'Julia REPL',
        pipename: params.pipename,
        stopOnEntry: params.stopOnEntry,
        compiledModulesOrFunctions: [
            ...g_compiledProvider.getCompiledItems(),
            ...(params.inside ?? []).map((name) => `-${name}`),
        ],
        compiledMode: g_compiledProvider.compiledMode,
    })
}

interface ReturnResult {
    inline: string
    all: string
    stackframe: null | Array<Frame>
}

interface RunCodeOptions {
    filename: string
    line: number
    column: number
    code: string
    mod: string
    showCodeInREPL: boolean
    showResultInREPL: boolean
    showErrorInREPL: boolean
    softscope: boolean
}

const requestTypeReplRunCode = new rpc.RequestType<RunCodeOptions, ReturnResult, void>('repl/runcode')

const requestTypeGetDocFromWord = new rpc.RequestType<{ word: string }, string, void>('repl/getdocfromword')

/**
 * Look up documentation for a word/expression from the live REPL session, rendered as Markdown.
 * If no REPL is running, one is started automatically (same behaviour as sending code to the REPL).
 * Returns `undefined` only when a REPL could not be started (e.g. Julia is not installed).
 */
export async function getDocFromWord(word: string): Promise<string | undefined> {
    if (!g_connection) {
        // Start the REPL without stealing focus; startREPL resolves once connected.
        await startREPL(true, true)
    }
    if (!g_connection) {
        return undefined
    }
    return await g_connection.sendRequest(requestTypeGetDocFromWord, { word })
}

// interface DebugLaunchParams {
//     code: string,
//     filename: string
//     pipename: String,
// }

export const notifyTypeDisplay = new rpc.NotificationType<{ kind: string; data: string }>('display')
const notifyTypeReplAttachDebgger = new rpc.NotificationType<{ pipename: string; inside?: string[] }>('debugger/attach')
const notifyTypeReplStartEval = new rpc.NotificationType<void>('repl/starteval')
export const notifyTypeReplFinishEval = new rpc.NotificationType<void>('repl/finisheval')
export const notifyTypeReplShowInGrid = new rpc.NotificationType<{ code: string }>('repl/showingrid')
const notifyTypeOpenFile = new rpc.NotificationType<{ path: string; line: number; preserveFocus: boolean }>(
    'repl/openFile'
)
const notifyTypeCheckRevise = new rpc.NotificationType<boolean>('norevise')
// POLLIS: the REPL reports that the packages of the built-in database are missing, or that the PollisDatasets have new data.
const notifyTypeInstallPollisDB = new rpc.NotificationType<{ reasons?: string[] } | null>('pollis/installdb')
// POLLIS: the REPL reports that nothing needs installing, so that its packages can be compiled in the background.
const notifyTypePrecompile = new rpc.NotificationType<void>('pollis/precompile')


const g_onInit = new vscode.EventEmitter<{ connection: rpc.MessageConnection; juliaExecutable?: JuliaExecutable }>()
export const onInit = g_onInit.event
const g_onExit = new vscode.EventEmitter<boolean>()
export const onExit = g_onExit.event
const g_onStartEval = new vscode.EventEmitter<null>()
export const onStartEval = g_onStartEval.event
const g_onFinishEval = new vscode.EventEmitter<null>()
export const onFinishEval = g_onFinishEval.event

// code execution start

function startREPLMsgServer(pipename: string, juliaExecutable?: JuliaExecutable): Subject {
    const connected = new Subject()

    if (g_connection) {
        g_connection?.dispose()
        g_connection = undefined
    }

    const server = net.createServer((socket: net.Socket) => {
        socket.on('close', (hadError) => {
            try {
                g_connection?.dispose()
            } catch {
                // ignore errors during dispose, as we're closing the connection anyway
            }
            g_connection = undefined

            g_onExit.fire(hadError)
            server.close()
        })

        g_connection = rpc.createMessageConnection(
            new rpc.StreamMessageReader(socket),
            new rpc.StreamMessageWriter(socket)
        )
        g_replSession++

        g_connection.onNotification(new rpc.NotificationType('connected'), () => connected.notify())
        g_connection.listen()

        g_onInit.fire({ connection: g_connection, juliaExecutable })
    })

    server.listen(pipename)

    return connected
}

// POLLIS: the progress bars live in progress.ts, shared with the notebook kernel.
const g_progress = new ProgressBars('Julia', () => interrupt())

interface InlayHintConfig {
    position: number[]
    label: string
    kind?: number
    tooltip?: string
    paddingLeft?: boolean
    paddingRight?: boolean
}

type DisplayTypeUnion = { source: string; items: DiagnosticData[] } | { [key: string]: InlayHintConfig } | string

function isDiagnostic(kind: string, _data: DisplayTypeUnion): _data is { source: string; items: DiagnosticData[] } {
    return kind === 'application/vnd.julia-vscode.diagnostics'
}

function isInlayHint(kind: string, _data: DisplayTypeUnion): _data is { [key: string]: InlayHintConfig } {
    return kind === 'application/vnd.julia-vscode.inlayHints'
}

let g_inlayHintsProvider = null
function display(params: { kind: string; data: DisplayTypeUnion }) {
    if (isDiagnostic(params.kind, params.data)) {
        displayDiagnostics(params.data)
    } else if (isInlayHint(params.kind, params.data)) {
        clearInlayHints()

        if (vscode.workspace.getConfiguration('julia').get<boolean>('inlayHints.static.enabled')) {
            vscode.workspace
                .getConfiguration('julia')
                .update('inlayHints.static.enabled', false, vscode.ConfigurationTarget.Global)
            vscode.window
                .showInformationMessage('Disabled static inlay hints for Julia to prevent duplicates.', 'Ok', 'Revert')
                .then((val) => {
                    if (val === 'Revert') {
                        clearInlayHints()
                        vscode.workspace
                            .getConfiguration('julia')
                            .update('inlayHints.static.enabled', true, vscode.ConfigurationTarget.Global)
                    }
                })
        }

        const parsedInlayHints = {}
        Object.keys(params.data).forEach((key) => {
            parsedInlayHints[vscode.Uri.file(key).fsPath] = params.data[key].map((hint: InlayHintConfig) => {
                const tmpInlayHint = new vscode.InlayHint(
                    new vscode.Position(hint.position[0], hint.position[1]),
                    hint.label,
                    hint.kind
                )
                if (hint.tooltip) {
                    tmpInlayHint.tooltip = hint.tooltip
                }
                if (hint.paddingLeft) {
                    tmpInlayHint.paddingLeft = hint.paddingLeft
                }
                if (hint.paddingRight) {
                    tmpInlayHint.paddingRight = hint.paddingRight
                }

                return tmpInlayHint
            })
        })

        g_inlayHintsProvider = vscode.languages.registerInlayHintsProvider('julia', {
            provideInlayHints(document) {
                return parsedInlayHints[document.uri.fsPath]
            },
        })
    } else {
        plots.displayPlot(params as { kind: string; data: string })
    }
}

function clearInlayHints() {
    if (!(g_inlayHintsProvider === null)) {
        g_inlayHintsProvider.dispose()
    }
}

interface DiagnosticData {
    msg: string
    path: string
    line?: number
    range?: number[][]
    severity: number
    relatedInformation?: {
        msg: string
        path: string
        line?: number
        range?: number[][]
    }[]
}
const g_trace_diagnostics: Map<string, vscode.DiagnosticCollection> = new Map()
function displayDiagnostics(data: { source: string; items: DiagnosticData[] }) {
    const source = data.source

    if (g_trace_diagnostics.has(source)) {
        g_trace_diagnostics.get(source).clear()
    } else {
        g_trace_diagnostics.set(
            source,
            vscode.languages.createDiagnosticCollection('Julia Runtime Diagnostics: ' + source)
        )
    }

    const items = data.items
    if (items.length === 0) {
        return _clearDiagnostic(source)
    }

    const diagnostics = items.map((frame): [vscode.Uri, vscode.Diagnostic[]] => {
        const range = frame.range
            ? new vscode.Range(frame.range[0][0] - 1, frame.range[0][1], frame.range[1][0] - 1, frame.range[1][1])
            : new vscode.Range(frame.line - 1, 0, frame.line - 1, 99999)
        const diagnostic = new vscode.Diagnostic(
            range,
            frame.msg,
            frame.severity === undefined ? vscode.DiagnosticSeverity.Warning : frame.severity
        )
        if (frame.relatedInformation) {
            diagnostic.relatedInformation = frame.relatedInformation.map((stackframe) => {
                const range = stackframe.range
                    ? new vscode.Range(
                          stackframe.range[0][0] - 1,
                          stackframe.range[0][1],
                          stackframe.range[1][0] - 1,
                          stackframe.range[1][1]
                      )
                    : new vscode.Range(stackframe.line - 1, 0, stackframe.line - 1, 99999)
                return new vscode.DiagnosticRelatedInformation(
                    new vscode.Location(vscode.Uri.file(stackframe.path), range),
                    stackframe.msg
                )
            })
        }
        diagnostic.source = source

        return [vscode.Uri.file(frame.path), [diagnostic]]
    })
    g_trace_diagnostics.get(source).set(diagnostics)
}

function clearDiagnostics() {
    g_trace_diagnostics.forEach((_, source) => _clearDiagnostic(source))
}

async function clearDiagnosticsByProvider() {
    const sources = Array(...g_trace_diagnostics.keys())
    const source = await vscode.window.showQuickPick(sources, {
        // canPickMany: true, // not work nicely with keyboard shortcuts
        title: 'Select sources of diagnostics to filter them out.',
    })

    if (source) {
        _clearDiagnostic(source)
    }
}

function _clearDiagnostic(source: string) {
    const diagnostics = g_trace_diagnostics.get(source)
    diagnostics.clear()
    diagnostics.dispose()
    g_trace_diagnostics.delete(source)
}

function stripMarkdown(code: string) {
    let out = ''
    let isJulia = false
    for (const line of code.split('\n')) {
        if (/^```({?julia|@example|@setup|@repl)/.test(line)) {
            isJulia = true
            out += '\n'
            continue
        }
        if (isJulia) {
            if (/^```/.test(line)) {
                isJulia = false
                out += '\n'
                continue
            }
            out += line + '\n'
        } else {
            out += '\n'
        }
    }
    return out
}

async function executeFile(uri?: vscode.Uri | string) {
    const editor = vscode.window.activeTextEditor

    await startREPL(true, false)

    let module = 'Main'
    let path: string
    let code: string

    if (uri && !(uri instanceof vscode.Uri)) {
        uri = vscode.Uri.parse(uri)
    }

    let isJmd: boolean

    if (uri && uri instanceof vscode.Uri) {
        path = uri.fsPath
        const readBytes = await vscode.workspace.fs.readFile(uri)
        code = Buffer.from(readBytes).toString('utf8')
        isJmd = path.endsWith('.jmd') || path.endsWith('.md')
    } else {
        if (!editor) {
            return
        }
        path = editor.document.fileName
        code = editor.document.getText()

        const pos = editor.document.validatePosition(new vscode.Position(0, 1)) // xref: https://github.com/julia-vscode/julia-vscode/issues/1500
        module = (await modules.getModuleForEditor(editor.document, pos)).module
        isJmd = isMarkdownEditor(editor)
    }

    // strip out non-code-block condent for JMD files:
    if (isJmd) {
        code = stripMarkdown(code)
    }
    try {
        await g_evalQueue.push({
            filename: path,
            line: 0,
            column: 0,
            mod: module,
            code: code,
            showCodeInREPL: false,
            showResultInREPL: true,
            showErrorInREPL: true,
            softscope: false,
        })
    } catch (err) {
        console.log(err)
        vscode.window.showErrorMessage(`Error while executing ${path}.`)
    }
}

export async function getBlockRange(params: VersionedTextDocumentPositionParams): Promise<vscode.Position[]> {
    const zeroPos = new vscode.Position(0, 0)
    const zeroReturn = [zeroPos, zeroPos, params.position]

    return await g_languageClientFeature.withLanguageClient(
        async (languageClient) => {
            return (await languageClient.sendRequest<vscode.Position[]>('julia/getCurrentBlockRange', params)).map(
                (pos) => new vscode.Position(pos.line, pos.character)
            )
        },
        (err) => {
            if (err.message === 'Language client is not ready yet') {
                vscode.window.showErrorMessage(err.message)
            } else {
                console.error(err)
                vscode.window.showErrorMessage(
                    'Error while communicating with the LS. Check Output > Julia Language Server for additional information.'
                )
            }
            return zeroReturn
        }
    )
}

async function selectJuliaBlock() {
    const editor = vscode.window.activeTextEditor
    const position = editor.document.validatePosition(editor.selection.start)
    const ret_val = await getBlockRange(getVersionedParamsAtPosition(editor.document, position))

    const start_pos = new vscode.Position(ret_val[0].line, ret_val[0].character)
    const end_pos = new vscode.Position(ret_val[1].line, ret_val[1].character)
    validateMoveAndReveal(editor, start_pos, end_pos)
}

export function validateMoveAndReveal(editor: vscode.TextEditor, startpos: vscode.Position, endpos: vscode.Position) {
    const doc = editor.document
    startpos = doc.validatePosition(startpos)
    endpos = doc.validatePosition(endpos)
    editor.selection = new vscode.Selection(startpos, endpos)
    editor.revealRange(new vscode.Range(startpos, endpos))
}

async function evaluateBlockOrSelection(shouldMove: boolean = false) {
    const editor = vscode.window.activeTextEditor
    if (editor === undefined) {
        return
    }
    if (vscode.workspace.getConfiguration('julia').get<boolean>('execution.saveOnEval') === true) {
        await editor.document.save()
    }
    const selections = editor.selections.slice()

    await startREPL(true, false)

    for (const selection of selections) {
        let range: vscode.Range
        let nextBlock: vscode.Position = null
        const cursorPos: vscode.Position = editor.document.validatePosition(
            new vscode.Position(selection.start.line, selection.start.character)
        )
        const { module } = await modules.getModuleForEditor(editor.document, cursorPos)

        if (selection.isEmpty) {
            const [startPos, endPos, nextPos] = await getBlockRange(
                getVersionedParamsAtPosition(editor.document, cursorPos)
            )
            const blockStartPos = editor.document.validatePosition(startPos)
            const lineEndPos = editor.document.validatePosition(new vscode.Position(endPos.line, Infinity))
            range = new vscode.Range(blockStartPos, lineEndPos)
            nextBlock = editor.document.validatePosition(nextPos)
        } else {
            range = new vscode.Range(selection.start, selection.end)
        }

        const text = editor.document.getText(range)

        if (
            shouldMove &&
            nextBlock &&
            selection.isEmpty &&
            editor.selections.length === 1 &&
            editor.selection === selection
        ) {
            validateMoveAndReveal(editor, nextBlock, nextBlock)
        }

        if (range.isEmpty) {
            return
        }

        const tempDecoration = vscode.window.createTextEditorDecorationType({
            backgroundColor: new vscode.ThemeColor('editor.hoverHighlightBackground'),
            isWholeLine: true,
        })
        editor.setDecorations(tempDecoration, [range])

        setTimeout(() => {
            editor.setDecorations(tempDecoration, [])
        }, 200)

        evaluate(editor, range, text, module)
    }
}

// Returns false if the connection wasn't available
export async function evaluate(
    editor: vscode.TextEditor,
    range: vscode.Range,
    text: string,
    module: string
): Promise<boolean> {
    const section = vscode.workspace.getConfiguration('julia')
    const resultType: string = section.get('execution.resultType')
    const codeInREPL: boolean = section.get('execution.codeInREPL')

    if (!g_connection) {
        return false
    }

    let r: results.Result = null
    if (resultType !== 'REPL') {
        r = results.addResult(editor, range, ' ⟳ ', '')
    }
    try {
        const opts = {
            filename: editor.document.fileName,
            line: range.start.line,
            column: range.start.character,
            code: text,
            mod: module,
            showCodeInREPL: codeInREPL,
            showResultInREPL: resultType === 'REPL' || resultType === 'both',
            showErrorInREPL: resultType.indexOf('error') > -1,
            softscope: true,
        }
        const evalPromise = g_evalQueue.push(opts)
        const cancelPromise = g_evalQueue.drained()
        let result: ReturnResult | void = await Promise.race([evalPromise, cancelPromise])

        if (!result) {
            // interrupts killAndDrain the queue, but we still want to display the current item
            if (opts === g_currentEvalItem) {
                result = await evalPromise
            } else {
                r.remove(true)
                return false
            }
        }

        const isError = Boolean(result.stackframe)

        if (resultType !== 'REPL') {
            if (r.destroyed && r.text === editor.document.getText(r.range)) {
                r = results.addResult(editor, range, '', '')
            }
            if (isError) {
                results.clearStackTrace()
                results.setStackTrace(r, result.all, result.stackframe)
            }
            r.setContent(results.resultContent(' ' + result.inline + ' ', result.all, isError))
        }

        return !isError
    } catch (err) {
        r.remove(true)
        throw err
    }
}

async function executeCodeCopyPaste(text: string, individualLine: boolean) {
    if (!text.endsWith('\n')) {
        text = text + '\n'
    }

    await startREPL(true, true)

    let lines = text.split(/\r?\n/)
    lines = lines.filter((line) => line !== '')
    text = lines.join('\n')
    if (individualLine || process.platform === 'win32') {
        g_terminal.sendText(text + '\n', false)
    } else {
        g_terminal.sendText('\u001B[200~' + text + '\n' + '\u001B[201~', false)
    }
}

async function executeSelectionCopyPaste() {
    const editor = vscode.window.activeTextEditor
    if (!editor) {
        return
    }

    const selection = editor.selection

    const text = selection.isEmpty
        ? editor.document.lineAt(selection.start.line).text
        : editor.document.getText(selection)

    // If no text was selected, try to move the cursor to the end of the next line
    if (selection.isEmpty) {
        for (let line = selection.start.line + 1; line < editor.document.lineCount; line++) {
            if (!editor.document.lineAt(line).isEmptyOrWhitespace) {
                const newPos = selection.active.with(line, editor.document.lineAt(line).range.end.character)
                const newSel = new vscode.Selection(newPos, newPos)
                editor.selection = newSel
                break
            }
        }
    }
    await executeCodeCopyPaste(text, selection.isEmpty)
}

export async function executeInREPL(
    code: string,
    {
        filename = 'code',
        line = 0,
        column = 0,
        mod = 'Main',
        showCodeInREPL = true,
        showResultInREPL = true,
        showErrorInREPL = false,
        softscope = true,
        // POLLIS: false for the Pollis REPL terminal, which runs Julia code here and stays in front
        showTerminal = true,
    } = {}
): Promise<ReturnResult> {
    await startREPL(true, showTerminal)
    return await g_evalQueue.push({
        filename,
        line,
        column,
        code,
        mod,
        showCodeInREPL,
        showResultInREPL,
        showErrorInREPL,
        softscope,
    })
}

const interrupts = []
let last_interrupt_index = -1
async function interrupt() {
    g_evalQueue.killAndDrain()

    // always send out internal interrupt
    await softInterrupt()
    // but we'll try sending a SIGINT if more than 3 interrupts were sent in the last second
    last_interrupt_index = (last_interrupt_index + 1) % 5
    interrupts[last_interrupt_index] = new Date()
    const now = new Date()
    if (interrupts.filter((x) => now.getTime() - x.getTime() < 1000).length >= 3) {
        signalInterrupt()
    }
}

async function softInterrupt() {
    try {
        await g_connection.sendNotification('repl/interrupt')
    } catch (err) {
        console.warn(err)
    }
}

function signalInterrupt() {
    try {
        if (process.platform !== 'win32') {
            g_terminal.processId.then((pid) => process.kill(pid, 'SIGINT'))
        } else {
            console.warn('Signal interrupts are not supported on Windows.')
        }
    } catch (err) {
        console.warn(err)
    }
}

// code execution end

async function cdToHere(uri: vscode.Uri) {
    const uriPath = await getDirUriFsPath(uri)
    await startREPL(true, false)
    if (uriPath) {
        try {
            await g_connection.sendNotification('repl/cd', { uri: uriPath })
        } catch (err) {
            console.log(err)
        }
    }
}

async function activateHere(uri: vscode.Uri) {
    const uriPath = await getDirUriFsPath(uri)
    activatePath(uriPath)
}

async function activatePath(path: string) {
    await startREPL(true, false)
    if (path) {
        try {
            await g_connection.sendNotification('repl/activateProject', { uri: path })
            switchEnvToPath(path, true)
        } catch (err) {
            console.log(err)
        }
    }
}

async function activateFromDir(uri: vscode.Uri) {
    const uriPath = await getDirUriFsPath(uri)
    if (uriPath) {
        try {
            const target = await searchUpFile('Project.toml', uriPath)
            if (!target) {
                vscode.window.showWarningMessage(`No project file found for ${uriPath}`)
                return
            }
            activatePath(path.dirname(target))
        } catch (err) {
            console.log(err)
        }
    }
}

async function searchUpFile(target: string, from: string): Promise<string> {
    const parentDir = path.dirname(from)
    if (parentDir === from) {
        return undefined // ensure to escape infinite recursion
    } else {
        const p = path.join(from, target)
        return (await fs.exists(p)) ? p : searchUpFile(target, parentDir)
    }
}

async function getDirUriFsPath(uri: vscode.Uri | undefined) {
    if (!uri) {
        const ed = vscode.window.activeTextEditor
        if (ed && ed.document && ed.document.uri) {
            uri = ed.document.uri
        }
    }
    if (!uri || !uri.fsPath) {
        return undefined
    }

    const uriPath = uri.fsPath
    const stat = await fs.stat(uriPath)
    if (stat.isFile()) {
        return path.dirname(uriPath)
    } else if (stat.isDirectory()) {
        return uriPath
    } else {
        return undefined
    }
}

interface JuliaTerminalLink extends vscode.TerminalLink {
    data: {
        file: string
        line: number
    }
}

async function linkHandler(link: JuliaTerminalLink) {
    let file = link.data.file
    const line = link.data.line

    if (file.startsWith('~')) {
        file = path.join(homedir(), file.slice(1))
    } else if (!path.isAbsolute(file)) {
        // Base file
        try {
            const exe = await g_ExecutableFeature.getExecutable()
            file = path.join(await exe.rootFolder(), file)
        } catch (err) {
            if (err instanceof JuliaNotFoundError) {
                // Can't resolve a base-file link without Julia; just stop.
                return
            }
            throw err
        }
    }
    try {
        await openFile(file, line)
    } catch {
        console.debug('This file does not exist.')
    }
}

function linkProvider(context: vscode.TerminalLinkContext): JuliaTerminalLink[] {
    const line = context.line
    // Can't link to the REPL
    if (/\bREPL\[\d+\]/.test(line)) {
        return []
    }

    const match = line.match(/(@\s+(?:[^\s/\\]+\s+)?)(.+?):(\d+)/)
    if (match) {
        return [
            {
                startIndex: match.index + match[1].length,
                length: match[0].length - match[1].length,
                data: {
                    file: match[2],
                    line: parseInt(match[3]),
                },
            },
        ]
    }
    return []
}

function isMarkdownEditor(editor: vscode.TextEditor) {
    return editor.document.languageId === 'juliamarkdown' || editor.document.languageId === 'markdown'
}
let g_currentEvalItem: RunCodeOptions
async function sendEvalRequest(req: RunCodeOptions) {
    g_currentEvalItem = req
    const r = await g_connection.sendRequest(requestTypeReplRunCode, req)

    if (r.stackframe) {
        g_evalQueue.killAndDrain()
    }

    return r
}

export function activate(
    context: vscode.ExtensionContext,
    compiledProvider,
    ExecutableFeature: ExecutableFeature,
    languageClientFeature: LanguageClientFeature
) {
    g_context = context
    g_ExecutableFeature = ExecutableFeature
    setContext('julia.pollisWindow', POLLIS_WINDOW)
    g_languageClientFeature = languageClientFeature

    g_compiledProvider = compiledProvider

    // POLLIS: the environment of a panel, of its submenu or of its toolbox, which its code runs in
    activatePollisEnvironments(context, ExecutableFeature, { isConnected, whenConnected, stop: () => stopREPL(), start: () => startREPL(true, true), onDidStart: onInit, onDidStop: onExit, onDidStartEval: onStartEval })
    // POLLIS: the live results of the panels, whose code runs with nothing written in the terminal
    activatePollisLiveRun(context, { start: async () => isConnected() || await startREPL(true, true) && (await whenConnected(), isConnected()), connection: () => g_connection })

    context.subscriptions.push(
        // listeners
        onInit(
            wrapCrashReporting(({ connection, juliaExecutable }) => {
                connection.onNotification(notifyTypeDisplay, display)
                connection.onNotification(notifyTypeReplAttachDebgger, debuggerAttach)
                connection.onNotification(notifyTypeReplStartEval, () => g_onStartEval.fire(null))
                connection.onNotification(notifyTypeReplFinishEval, () => g_onFinishEval.fire(null))
                connection.onNotification(notifyTypeCheckRevise, (hasRevise: boolean) =>
                    checkRevise(hasRevise, juliaExecutable)
                )
                connection.onNotification(notifyTypeInstallPollisDB, params => installPollisDB(juliaExecutable, params?.reasons ?? []))
                connection.onNotification(notifyTypePrecompile, () => precompileREPLPackages(juliaExecutable))
                connection.onNotification(notifyTypeOpenFile, ({ path, line, preserveFocus }) =>
                    openFile(path, line, undefined, preserveFocus)
                )
                connection.onNotification(notifyTypeProgress, (progress: Progress) => g_progress.update(progress))
                answerLlamaServerRequests(connection)
                answerBrowseRequests(connection)
                answerAgentRequests(connection)
                answerRunPartNotifications(connection)
                answerNotifyNotifications(connection)
                plots.answerMapRequests(connection)
                setContext('julia.isEvaluating', false)
                // POLLIS: the welcome page names the version in its "Julia is ready" announcement.
                setContext('julia.replVersion', juliaExecutable?.version ?? '')
                setContext('julia.hasREPL', true)
            })
        ),
        onExit(() => {
            g_evalQueue.killAndDrain()

            g_connection?.dispose()

            results.removeAll()
            clearDiagnostics()
            clearInlayHints()
            g_progress.clear()

            setContext('julia.isEvaluating', false)
            setContext('julia.hasREPL', false)
        }),
        onStartEval(() => {
            g_progress.update({
                name: 'Evaluating…',
                id: { value: -1 },
                fraction: -1,
                done: false,
            })
            setContext('julia.isEvaluating', true)
        }),
        onFinishEval(() => {
            g_progress.clear()
            setContext('julia.isEvaluating', false)
        }),
        onEvent(vscode.workspace.onDidChangeConfiguration, async (event) => {
            if (event.affectsConfiguration('julia.useProgressFrontend')) {
                try {
                    await g_connection.sendNotification('repl/toggleProgress', {
                        enable: vscode.workspace.getConfiguration('julia').get('useProgressFrontend'),
                    })
                } catch (err) {
                    console.warn(err)
                }
            } else if (event.affectsConfiguration('julia.showRuntimeDiagnostics')) {
                try {
                    await g_connection.sendNotification('repl/toggleDiagnostics', {
                        enable: vscode.workspace.getConfiguration('julia').get('showRuntimeDiagnostics'),
                    })
                } catch (err) {
                    console.warn(err)
                }
            } else if (event.affectsConfiguration('julia.plots.defaultMimeType')) {
                try {
                    await g_connection.sendNotification('repl/setDefaultPlotMime', {
                        mime: vscode.workspace.getConfiguration('julia').get('plots.defaultMimeType'),
                    })
                } catch (err) {
                    console.warn(err)
                }
            } else if (event.affectsConfiguration('julia.inlayHints.runtime.enabled')) {
                try {
                    await g_connection.sendNotification('repl/toggleInlayHints', {
                        enable: vscode.workspace.getConfiguration('julia').get('inlayHints.runtime.enabled'),
                    })

                    if (!vscode.workspace.getConfiguration('julia').get('inlayHints.runtime.enabled')) {
                        clearInlayHints()
                    }
                } catch (err) {
                    console.warn(err)
                }
            }
        }),
        onEvent(vscode.window.onDidChangeActiveTerminal, (terminal) => {
            if (terminal === g_terminal) {
                setContext('julia.isActiveREPL', true)
            } else {
                setContext('julia.isActiveREPL', false)
            }
        }),
        onEvent(vscode.window.onDidCloseTerminal, (terminal) => {
            if (terminal === g_terminal) {
                g_terminal = null
            }
        }),
        // link handler
        vscode.window.registerTerminalLinkProvider({
            provideTerminalLinks: linkProvider,
            handleTerminalLink: linkHandler,
        }),
        // commands
        registerCommand('language-julia.startREPL', startREPLCommand),
        registerCommand('language-julia.startREPLWithVersion', startREPLWithVersionCommand),
        registerCommand('language-julia.connectREPL', connectREPL),
        registerCommand('language-julia.stopREPL', stopREPL),
        registerCommand('language-julia.restartREPL', restartREPL),
        registerCommand('language-julia.replSession', async () => isConnected() ? g_replSession : 0),
        registerCommand('language-julia.pollisUpdateDataPackages', updateDataPackages),
        registerCommand('language-julia.pollisBuildReferences', buildReferences),
        registerCommand('language-julia.disconnectREPL', disconnectREPL),
        registerCommand('language-julia.selectBlock', selectJuliaBlock),
        registerCommand('language-julia.executeCodeBlockOrSelection', evaluateBlockOrSelection),
        registerCommand(
            'language-julia.executeCodeBlockOrSelectionAndMove',
            async () => await evaluateBlockOrSelection(true)
        ),
        registerCommand('language-julia.executeActiveFile', () => executeFile()),
        registerCommand('language-julia.executeFile', async (uri: string | Uri) => await executeFile(uri)),
        registerCommand('language-julia.interrupt', interrupt),
        registerCommand('language-julia.executeJuliaCodeInREPL', executeSelectionCopyPaste), // copy-paste selection into REPL. doesn't require LS to be started
        registerCommand('language-julia.cdHere', cdToHere),
        registerCommand('language-julia.activateHere', activateHere),
        registerCommand('language-julia.activateFromDir', activateFromDir),
        registerCommand('language-julia.clearRuntimeDiagnostics', async () => clearDiagnostics()),
        registerCommand('language-julia.clearRuntimeDiagnosticsByProvider', clearDiagnosticsByProvider),
        registerCommand('language-julia.clearInlayHints', async () => clearInlayHints())
    )

    const terminalConfig = vscode.workspace.getConfiguration('terminal.integrated')
    const shellSkipCommands: Array<string> = terminalConfig.get('commandsToSkipShell')
    if (shellSkipCommands.indexOf('language-julia.interrupt') === -1) {
        shellSkipCommands.push('language-julia.interrupt')
        terminalConfig.update('commandsToSkipShell', shellSkipCommands, vscode.ConfigurationTarget.Global)
    }

    // Status-bar Julia REPL control (start / show / restart / stop), kept in sync with REPL state.
    g_replStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 0)
    g_replStatusBarItem.command = 'language-julia.showREPLActions'
    updateReplStatusBar()
    g_replStatusBarItem.show()
    // POLLIS: Pollis REPL, after Julia REPL (0) and Pollis' DuckDB REPL (-1); it starts the Julia REPL, in the
    // background, when it does not run. Julia code typed in it runs here, the Julia REPL showing it in full.
    activatePollisRepl(context, () => startREPL(true, false), async code => {
        const result = await executeInREPL(code, { filename: 'Pollis REPL', showErrorInREPL: true, showTerminal: false })
        return { text: result.inline, error: !!result.stackframe }
    })
    context.subscriptions.push(
        g_replStatusBarItem,
        registerCommand('language-julia.showREPLActions', showREPLActions),
        onInit(({ connection }) => {
            updateReplStatusBar()
            readReplThreads(connection)
        }),
        onExit(() => {
            g_replThreads = undefined
            updateReplStatusBar()
        })
    )

    results.activate(context)
    plots.activate(context)
    modules.activate(context, languageClientFeature)

    // Optionally launch the REPL on startup and focus the terminal panel immediately.
    // Controlled by the julia.startREPLOnStartup setting.
    // POLLIS: only when Julia is installed. Looking for Julia without offering to install it keeps the
    // "Automatically install Julia?" dialog from opening at every launch; the welcome page's Alerts
    // and Announcements section offers the installation instead.
    if (vscode.workspace.getConfiguration('julia').get<boolean>('startREPLOnStartup')) {
        g_ExecutableFeature
            .getExecutable(false)
            .then(
                (juliaExecutable) => startREPL(false, true, juliaExecutable),
                (err) => {
                    if (!(err instanceof JuliaNotFoundError)) {
                        throw err
                    }
                    // POLLIS: without Julia the terminal stays closed; once Julia is installed (from the welcome
                    // page's Install Julia, say) the REPL starts as it would have on startup.
                    const juliaFound = g_ExecutableFeature.onDidFindJulia(() => {
                        juliaFound.dispose()
                        g_ExecutableFeature
                            .getExecutable(false)
                            .then((juliaExecutable) => startREPL(false, true, juliaExecutable))
                            .catch((err) => {
                                vscode.window.showErrorMessage(`Julia REPL failed to start: ${err?.message ?? err}`)
                            })
                    })
                    context.subscriptions.push(juliaFound)
                }
            )
            .catch((err) => {
                vscode.window.showErrorMessage(`Julia REPL failed to start: ${err?.message ?? err}`)
            })
    }
}

function checkRevise(hasRevise: boolean, juliaExecutable: JuliaExecutable) {
    const config = vscode.workspace.getConfiguration('julia')
    const useRevise = config.get('useRevise')

    // POLLIS: an environment of a panel, a submenu or a toolbox holds only the packages of its panels, without Revise
    if (useRevise && !hasRevise && !jlpkgenv.pollisEnvironment()) {
        const install = 'Install & Setup Revise'
        const turnOff = 'Disable (workspace)'
        const turnOffGlobally = 'Disable'

        vscode.window
            .showInformationMessage(
                "Julia is configured to load [Revise](https://timholy.github.io/Revise.jl/stable/) when the REPL starts, but [Revise](https://timholy.github.io/Revise.jl/stable/) is not installed. Note that changes to packages loaded before installing Revise won't be reflected until you restart the REPL.",
                install,
                turnOffGlobally,
                turnOff
            )
            .then(async (select) => {
                switch (select) {
                    case install: {
                        const installReviseScript = path.join(
                            g_context.extensionPath,
                            'scripts',
                            'terminalserver',
                            'install_revise.jl'
                        )
                        const shellPath = juliaExecutable.command
                        const shellArgs = [installReviseScript]

                        const task = new TaskRunnerTerminal(`Install Revise`, shellPath, shellArgs, {
                            echoMessage: false,
                            env: {
                                ...getCustomEnvironmentVariables(),
                                JULIA_PKG_PRECOMPILE_AUTO: '0',
                            },
                            onExitMessage(exitCode) {
                                if (exitCode === 0) {
                                    return
                                }

                                return `\n\rThis Julia process exited with code ${exitCode}. Press any key to close the terminal.\n\r`
                            },
                        })

                        onEvent(task.onDidExitProcess, async (exitCode) => {
                            if (exitCode === 0) {
                                await executeInREPL('using Revise')
                            }

                            task.dispose()
                        })
                        break
                    }
                    case turnOff: {
                        config.update('useRevise', false)
                        break
                    }
                    case turnOffGlobally: {
                        config.update('useRevise', false, true)
                        break
                    }
                }
            })
    }
}

// POLLIS: installs DuckDB, DBInterface, Tables and the PollisDatasets for the built-in database, as Revise is
// installed: in a terminal of its own, so that the REPL never waits for Pkg. Without asking, since Pollis needs
// them; the terminal is shown without taking the focus, and closes when the install succeeds.
let g_installingPollisDB = false
/** Run install_pollisdb.jl in a terminal of its own, which prints first the `reasons` the REPL found for it at its start. */
async function installPollisDB(juliaExecutable: JuliaExecutable, reasons: readonly string[]) {
    if (g_installingPollisDB) {
        return
    }
    g_installingPollisDB = true
    // The install loads the DuckDB engine and fts from ~/.pollis/duckdb/.
    await whenDuckDBReady()
    const script = path.join(g_context.extensionPath, 'scripts', 'terminalserver', 'install_pollisdb.jl')
    const task = new TaskRunnerTerminal('Install DuckDB and the PollisDatasets', juliaExecutable.command, [
        ...juliaExecutable.args,
        '--startup-file=no',
        '--history-file=no',
        script,
    ], {
        echoMessage: false,
        env: { ...getCustomEnvironmentVariables(), POLLIS_INSTALL_REASONS: reasons.join('\n') },
        onExitMessage(exitCode) {
            if (exitCode === 0) {
                return
            }

            return `\n\rPollis could not install the packages of the built-in database (exit code ${exitCode}); it tries again when the REPL restarts. Press any key to close the terminal.\n\r`
        },
    })
    task.show(true)

    onEvent(task.onDidExitProcess, (exitCode) => {
        g_installingPollisDB = false
        // The index of Ask Pollis may be waiting for DuckDB.jl
        pollisDBInstalled(g_context, juliaExecutable, exitCode === 0)
        if (exitCode === 0) {
            task.dispose()
            // The install has compiled its own packages; the other environments of the REPL may still be stale.
            precompileREPLPackages(juliaExecutable)
        }
    })
}

/** What Update Data Packages answers the workbench: the packages updated and whether GitHub could be reached, or why it could not run. */
type DataPackagesAnswer = { readonly updated: readonly string[]; readonly offline: boolean } | { readonly error: 'noJulia' | 'busy' | 'failed'; readonly detail?: string }

// POLLIS: Update Data Packages, for the workbench's menu item: update_data_packages.jl in a hidden process, which does
// at once what installPollisDB does at the REPL's start; never while that runs.
async function updateDataPackages(): Promise<DataPackagesAnswer> {
    if (g_installingPollisDB) {
        return { error: 'busy' }
    }
    let juliaExecutable: JuliaExecutable
    try {
        juliaExecutable = await g_ExecutableFeature.getExecutable()
    } catch (err) {
        return err instanceof JuliaNotFoundError ? { error: 'noJulia' } : { error: 'failed', detail: String(err) }
    }
    g_installingPollisDB = true
    try {
        // The databases are made again with the DuckDB engine and fts from ~/.pollis/duckdb/.
        await whenDuckDBReady()
        const script = path.join(g_context.extensionPath, 'scripts', 'terminalserver', 'update_data_packages.jl')
        const { stdout } = await promisify(child_process.execFile)(juliaExecutable.command, [
            ...juliaExecutable.args,
            '--startup-file=no',
            '--history-file=no',
            script,
        ], { env: { ...process.env, ...getCustomEnvironmentVariables() }, maxBuffer: 16 * 1024 * 1024, windowsHide: true })
        const line = stdout.split(/\r?\n/).find(text => text.startsWith('POLLIS_DATA_PACKAGES '))
        return line ? JSON.parse(line.slice('POLLIS_DATA_PACKAGES '.length)) : { error: 'failed', detail: stdout.trim().split(/\r?\n/).pop() }
    } catch (err) {
        const stderr = (err as { stderr?: string }).stderr
        return { error: 'failed', detail: stderr?.trim().split(/\r?\n/).pop() ?? String(err) }
    } finally {
        g_installingPollisDB = false
    }
}

// POLLIS: Build the PollisReferences database again, for the workbench when a window opens a Pollis Cabinet whose
// references its views do not read yet: build_references.jl in a hidden process; never while an install runs, which
// builds it too. Whether it ran.
async function buildReferences(): Promise<boolean> {
    if (g_installingPollisDB) {
        return false
    }
    let juliaExecutable: JuliaExecutable
    try {
        juliaExecutable = await g_ExecutableFeature.getExecutable()
    } catch {
        return false
    }
    g_installingPollisDB = true
    try {
        await whenDuckDBReady()
        const script = path.join(g_context.extensionPath, 'scripts', 'terminalserver', 'build_references.jl')
        await promisify(child_process.execFile)(juliaExecutable.command, [
            ...juliaExecutable.args,
            '--startup-file=no',
            '--history-file=no',
            script,
        ], { env: { ...process.env, ...getCustomEnvironmentVariables() }, windowsHide: true })
        return true
    } catch (err) {
        console.error('[pollis] The PollisReferences database could not be built again', err)
        return false
    } finally {
        g_installingPollisDB = false
    }
}

export function deactivate() {
    return stopREPL(true)
}
