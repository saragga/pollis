// POLLIS: Pollis.agent in Pollis.jl, from the REPL or a notebook, starts the coding agent chosen in Compose > Coding Agents
// with the notification `pollis/agent`: the agent follows a skill of the Pollis Agents plugin in a folder that holds
// what it works on, as the Comparison among ATR Systems of the Transcription panel asks a frontier model to transcribe
// lines. The workbench command `pollis.agents.startSkill` finds the skill, routes it by Model Routing and opens the terminal.

import * as vscode from 'vscode'
import { MessageConnection, NotificationType } from 'vscode-jsonrpc/node'

const notifyTypeAgent = new NotificationType<{ skill: string, folder: string, title?: string }>('pollis/agent')

/** Answers the notification `pollis/agent` of a Julia process: the REPL's or a notebook kernel's. */
export function answerAgentRequests(connection: MessageConnection) {
    connection.onNotification(notifyTypeAgent, ({ skill, folder, title }) =>
        Promise.resolve(vscode.commands.executeCommand('pollis.agents.startSkill', { skill, folder, title })).catch((error: unknown) =>
            vscode.window.showErrorMessage(`Pollis could not start the coding agent: ${error instanceof Error ? error.message : String(error)}`)))
}
