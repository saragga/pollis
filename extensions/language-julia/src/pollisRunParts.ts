// POLLIS: Pollis.run_first in Pollis.jl, which runs the steps of a Time Arrow panel before the one run, tells Pollis as
// each part starts with the notification `pollis/runPart` (part, total), and with part total + 1 that all have run: the
// workbench command `_pollis.model.replRunPart` marks the parts before it run, so that the page shows which step is
// running, and the end of the run, so that the times of the steps do not depend on the terminal.

import * as vscode from 'vscode'
import { MessageConnection, NotificationType } from 'vscode-jsonrpc/node'

const notifyTypeRunPart = new NotificationType<{ part: number, total: number }>('pollis/runPart')

/** Answers the notification `pollis/runPart` of the Julia REPL's process. */
export function answerRunPartNotifications(connection: MessageConnection) {
    connection.onNotification(notifyTypeRunPart, ({ part, total }) => {
        // The marks of the page only: a failure here never reaches the user
        Promise.resolve(vscode.commands.executeCommand('_pollis.model.replRunPart', part, total)).catch(() => undefined)
    })
}
