import * as vscode from 'vscode'
import * as rpc from 'vscode-jsonrpc'
import { JuliaKernel } from '../notebook/notebookKernel'
import { registerCommand, wrapCrashReporting } from '../utils'
import { displayPlot } from './plots'
import { notifyTypeDisplay, notifyTypeReplShowInGrid, onExit, onFinishEval, onInit } from './repl'
import { openFile } from './results'

interface Location {
    file: string
    line: number
}

// RPC Interface
interface WorkspaceVariable {
    head: string
    type: string
    value: string
    id: number
    lazy: boolean
    haschildren: boolean
    canshow: boolean
    icon: string
    location?: Location
    // Pollis: the name of a variable, function, type or package of the top level, whether it is a variable, and
    // 'new' or 'changed' when the last run made or changed the variable
    name?: string
    variable?: boolean
    changed?: string
}

interface VariableInfo {
    type: string
    size: string
}

interface VariableValue {
    text: string
    size: string
}

const requestTypeGetVariables = new rpc.RequestType<{ modules: boolean }, WorkspaceVariable[], void>(
    'repl/getvariables'
)

const requestTypeGetLazy = new rpc.RequestType<{ id: number }, WorkspaceVariable[], void>('repl/getlazy')

const requestTypeGetInfo = new rpc.RequestType<{ name: string }, VariableInfo, void>('repl/getinfo')

const requestTypeGetValue = new rpc.RequestType<{ name: string }, VariableValue, void>('repl/getvalue')

// Different node types

abstract class AbstractWorkspaceNode {
    public abstract getChildren()
}

abstract class SessionNode extends AbstractWorkspaceNode {
    // Pollis: the Workspace always lists the top-level modules
    readonly _showModules = true

    public abstract getConnection()

    public abstract updateReplVariables()
}

export class NotebookNode extends SessionNode {
    private variablesNodes: VariableNode[]

    constructor(
        private kernel: JuliaKernel,
        private treeProvider: REPLTreeDataProvider
    ) {
        super()
    }

    public getConnection() {
        return this.kernel._msgConnection
    }

    async updateReplVariables() {
        const conn = this.getConnection()
        if (!conn) {
            return
        }
        try {
            const variables = await conn.sendRequest(requestTypeGetVariables, {
                modules: this._showModules,
            })
            this.variablesNodes = variables.map((i) => new VariableNode(this, i))

            this.treeProvider.refresh()
        } catch {
            // Connection may have been disposed
        }
    }

    public async getChildren() {
        return this.variablesNodes
    }

    public getTitle() {
        return this.kernel.notebook.uri.fsPath.toString()
    }

    async restart() {
        await this.kernel.restart()
    }

    async stop() {
        await this.kernel.stop()
    }
}

class REPLNode extends SessionNode {
    private variablesNodes: VariableNode[]
    private onEvalHook: vscode.Disposable

    constructor(
        public connection: rpc.MessageConnection,
        private treeProvider: REPLTreeDataProvider
    ) {
        super()

        this.onEvalHook = onFinishEval(() => this.updateReplVariables())

        this.updateReplVariables()
    }

    public getConnection() {
        return this.connection
    }

    public dispose() {
        this.onEvalHook?.dispose()
    }

    async updateReplVariables() {
        const conn = this.getConnection()
        if (!conn) {
            return
        }
        try {
            const variables: WorkspaceVariable[] = await conn.sendRequest(requestTypeGetVariables, {
                modules: this._showModules,
            })
            this.variablesNodes = variables.map((v) => new VariableNode(this, v))

            this.treeProvider.refresh()
        } catch {
            // Connection may have been disposed
        }
    }

    public async getChildren() {
        return this.variablesNodes
    }
}

class VariableNode extends AbstractWorkspaceNode {
    constructor(
        private parentREPL: SessionNode,
        public workspaceVariable: WorkspaceVariable
    ) {
        super()
    }

    public async getChildren() {
        const conn = this.parentREPL.getConnection()
        if (!conn) {
            return []
        }
        try {
            const children: WorkspaceVariable[] = await conn.sendRequest(requestTypeGetLazy, {
                id: this.workspaceVariable.id,
            })

            return children.map((i) => new VariableNode(this.parentREPL, i))
        } catch {
            return []
        }
    }

    /** The type of a variable and the memory it takes, asked for when the pointer rests on it. */
    public async getInfo(): Promise<VariableInfo | undefined> {
        const conn = this.parentREPL.getConnection()
        if (!conn || !this.workspaceVariable.variable) {
            return undefined
        }
        try {
            return await conn.sendRequest(requestTypeGetInfo, { name: this.workspaceVariable.name })
        } catch {
            return undefined
        }
    }

    /** The value of a variable as Julia code, or its size when it is too large to copy. */
    public async getValue(): Promise<VariableValue | undefined> {
        const conn = this.parentREPL.getConnection()
        if (!conn || !this.workspaceVariable.variable) {
            return undefined
        }
        try {
            return await conn.sendRequest(requestTypeGetValue, { name: this.workspaceVariable.name })
        } catch {
            return undefined
        }
    }

    public async showInVSCode() {
        const conn = this.parentREPL.getConnection()
        if (!conn) {
            return
        }
        await conn.sendNotification(notifyTypeReplShowInGrid, {
            code: this.workspaceVariable.head,
        })
    }
}

export class WorkspaceFeature {
    _REPLTreeDataProvider: REPLTreeDataProvider

    _REPLNode: REPLNode
    _NotebookNodes: NotebookNode[] = []

    constructor(private context: vscode.ExtensionContext) {
        this._REPLTreeDataProvider = new REPLTreeDataProvider(this)

        this.context.subscriptions.push(
            // registries
            vscode.window.registerTreeDataProvider('REPLVariables', this._REPLTreeDataProvider),
            // listeners
            onInit(wrapCrashReporting(({ connection: conn }) => this.openREPL(conn))),
            onExit(() => this.closeREPL()),
            // commands
            registerCommand('language-julia.showInVSCode', async (node: VariableNode) => await this.showInVSCode(node)),
            registerCommand(
                'language-julia.workspaceGoToFile',
                async (node: VariableNode) => await this.openLocation(node)
            ),
            registerCommand('language-julia.workspaceCopyName', async (node: VariableNode) => await this.copyName(node)),
            registerCommand('language-julia.workspaceCopyValue', async (node: VariableNode) => await this.copyValue(node)),
            registerCommand(
                'language-julia.workspaceInsertAtCursor',
                async (node: VariableNode) => await this.insertAtCursor(node)
            )
        )
    }

    private openREPL(connection) {
        this._REPLNode = new REPLNode(connection, this._REPLTreeDataProvider)
    }

    private closeREPL() {
        this._REPLNode?.dispose()
        this._REPLNode = null
        this._REPLTreeDataProvider.refresh()
    }

    async showInVSCode(node: VariableNode) {
        await node.showInVSCode()
    }

    async openLocation(node: VariableNode) {
        openFile(node.workspaceVariable.location.file, node.workspaceVariable.location.line)
    }

    async copyName(node: VariableNode) {
        if (node?.workspaceVariable.name) {
            await vscode.env.clipboard.writeText(node.workspaceVariable.name)
        }
    }

    async copyValue(node: VariableNode) {
        const value = await node?.getValue()
        if (!value) {
            vscode.window.showWarningMessage(vscode.l10n.t('The value of {0} could not be read.', node?.workspaceVariable.name ?? ''))
        } else if (value.size) {
            vscode.window.showWarningMessage(
                vscode.l10n.t('{0} takes {1}, too much to copy as text.', node.workspaceVariable.name, value.size)
            )
        } else {
            await vscode.env.clipboard.writeText(value.text)
        }
    }

    /** Puts the name at the cursors of the active editor, or of the first editor shown. */
    async insertAtCursor(node: VariableNode) {
        const name = node?.workspaceVariable.name
        if (!name) {
            return
        }
        const editor = vscode.window.activeTextEditor ?? vscode.window.visibleTextEditors[0]
        if (editor) {
            await editor.edit((builder) => {
                for (const selection of editor.selections) {
                    builder.replace(selection, name)
                }
            })
            await vscode.window.showTextDocument(editor.document, editor.viewColumn)
        } else {
            vscode.window.showInformationMessage(vscode.l10n.t('Open an editor to insert {0} at its cursor.', name))
        }
    }

    public dispose() {
        // this.kernels.dispose()
    }

    public async addNotebookKernel(kernel: JuliaKernel) {
        const node = new NotebookNode(kernel, this._REPLTreeDataProvider)
        this._NotebookNodes.push(node)
        kernel.onCellRunFinished(() => node.updateReplVariables())
        kernel.onConnected(() => {
            kernel._msgConnection.onNotification(notifyTypeDisplay, (params) => displayPlot(params, kernel))
            node.updateReplVariables()
        })
        kernel.onStopped(() => {
            this._NotebookNodes = this._NotebookNodes.filter((x) => x !== node)
            this._REPLTreeDataProvider.refresh()
        })
        this._REPLTreeDataProvider.refresh()
    }

}

export class REPLTreeDataProvider implements vscode.TreeDataProvider<AbstractWorkspaceNode> {
    private _onDidChangeTreeData: vscode.EventEmitter<AbstractWorkspaceNode | undefined> = new vscode.EventEmitter<
        AbstractWorkspaceNode | undefined
    >()
    readonly onDidChangeTreeData: vscode.Event<AbstractWorkspaceNode | undefined> = this._onDidChangeTreeData.event

    constructor(private workspaceFeature: WorkspaceFeature) {}

    refresh(): void {
        this._onDidChangeTreeData.fire(undefined)
    }

    async getChildren(node?: AbstractWorkspaceNode) {
        if (node) {
            return await node.getChildren()
        } else {
            const nodes: AbstractWorkspaceNode[] = []
            if (this.workspaceFeature._REPLNode) {
                nodes.push(this.workspaceFeature._REPLNode)
            }
            nodes.push(...this.workspaceFeature._NotebookNodes)
            return nodes
        }
    }

    async resolveTreeItem(item: vscode.TreeItem, node: AbstractWorkspaceNode): Promise<vscode.TreeItem> {
        if (node instanceof VariableNode && node.workspaceVariable.variable) {
            const info = await node.getInfo()
            const lines: string[] = []
            if (info?.type) {
                lines.push(info.type)
            }
            if (info?.size) {
                lines.push(vscode.l10n.t('Memory: {0}', info.size))
            }
            if (node.workspaceVariable.changed === 'new') {
                lines.push(vscode.l10n.t('Made by the last run'))
            } else if (node.workspaceVariable.changed === 'changed') {
                lines.push(vscode.l10n.t('Changed by the last run'))
            }
            item.tooltip = lines.join('\n')
        }
        return item
    }

    getTreeItem(node: AbstractWorkspaceNode): vscode.TreeItem {
        if (node instanceof VariableNode) {
            const treeItem = new vscode.TreeItem(node.workspaceVariable.head)
            treeItem.description = node.workspaceVariable.value
            // A variable's tooltip, its type and memory, is asked for when the pointer rests on it, in resolveTreeItem
            treeItem.tooltip = node.workspaceVariable.variable ? undefined : node.workspaceVariable.type
            treeItem.contextValue =
                (node.workspaceVariable.canshow ? 'globalvariable' : '') +
                (node.workspaceVariable.location ? ' haslocation' : '') +
                (node.workspaceVariable.name ? ' named' : '') +
                (node.workspaceVariable.variable ? ' variable' : '')
            treeItem.collapsibleState = node.workspaceVariable.haschildren
                ? vscode.TreeItemCollapsibleState.Collapsed
                : vscode.TreeItemCollapsibleState.None
            if (node.workspaceVariable.icon && node.workspaceVariable.icon.length > 0) {
                // A variable the last run made is drawn in the colour of added files, one it changed in that of
                // modified files
                const changed = node.workspaceVariable.changed
                const color =
                    changed === 'new'
                        ? new vscode.ThemeColor('gitDecoration.addedResourceForeground')
                        : changed === 'changed'
                          ? new vscode.ThemeColor('gitDecoration.modifiedResourceForeground')
                          : undefined
                treeItem.iconPath = new vscode.ThemeIcon(node.workspaceVariable.icon, color)
            }
            return treeItem
        } else if (node instanceof REPLNode) {
            const treeItem = new vscode.TreeItem('Julia REPL')
            treeItem.iconPath = new vscode.ThemeIcon('terminal-view-icon')
            treeItem.description = ''
            treeItem.tooltip = ''
            treeItem.contextValue = 'juliarepl'
            treeItem.collapsibleState = vscode.TreeItemCollapsibleState.Expanded
            return treeItem
        } else if (node instanceof NotebookNode) {
            const treeItem = new vscode.TreeItem('Julia Notebook kernel')
            treeItem.iconPath = new vscode.ThemeIcon('notebook')
            treeItem.description = node.getTitle()
            treeItem.tooltip = node.getTitle()
            treeItem.contextValue = 'juliakernel'
            treeItem.collapsibleState = vscode.TreeItemCollapsibleState.Expanded
            return treeItem
        }
    }
}
