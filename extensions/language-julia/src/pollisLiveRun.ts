// POLLIS: live results of the panels: the workbench runs the code of a box of a panel in the session of the Julia REPL,
// with nothing written in its terminal, and draws on the page what it gives (scripts/packages/VSCodeServer/src/live.jl,
// the request `pollis/runLive`).

import * as vscode from 'vscode'
import { MessageConnection, RequestType } from 'vscode-jsonrpc/node'
import { registerCommand } from './utils'

/** The code of a run: the pieces run first, whose results are not shown, the code of the box, and what errors call each. */
interface LiveRunParams {
    readonly before: string[]
    readonly code: string
    readonly names: string[]
}

const requestTypeRunLive = new RequestType<LiveRunParams, unknown, void>('pollis/runLive')

/** The Julia REPL, as the live runs need it. */
interface Repl {
    /** Starts the REPL when it does not run, without taking the focus; whether it runs. A REPL that runs stays as it is, its terminal hidden if it was. */
    readonly start: () => Promise<boolean>
    readonly connection: () => MessageConnection | undefined
}

/**
 * Registers `language-julia.pollisStartQuietly`, which starts the Julia REPL when it does not run, and
 * `language-julia.pollisRunLive`, which gives what the code gave, as live.jl writes it, or undefined when no REPL runs or
 * it stopped before the end.
 */
export function activatePollisLiveRun(context: vscode.ExtensionContext, repl: Repl) {
    context.subscriptions.push(
        registerCommand('language-julia.pollisStartQuietly', () => repl.start()),
        registerCommand('language-julia.pollisRunLive', async (params: LiveRunParams) => {
            const connection = repl.connection()
            if (!connection) {
                return undefined
            }
            try {
                return await connection.sendRequest(requestTypeRunLive, params)
            } catch (err) {
                // The REPL stopped or restarted while the code ran
                console.warn('Pollis: a live run did not end.', err)
                return undefined
            }
        })
    )
}
