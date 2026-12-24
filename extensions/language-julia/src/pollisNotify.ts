// POLLIS: the notification `pollis/notify` of a Julia process shows its message as a notification of Pollis, as
// Remote Computing's wait_for says that a run has ended and its results are back, however long it waited.

import * as vscode from 'vscode'
import { MessageConnection, NotificationType } from 'vscode-jsonrpc/node'

const notifyTypeNotify = new NotificationType<{ message: string }>('pollis/notify')

/** Answers the notification `pollis/notify` of a Julia process: shows its message. */
export function answerNotifyNotifications(connection: MessageConnection) {
    connection.onNotification(notifyTypeNotify, ({ message }) => {
        if (typeof message === 'string' && message) {
            vscode.window.showInformationMessage(message)
        }
    })
}
