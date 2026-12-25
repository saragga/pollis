import * as path from 'path'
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

// Pollis: the notebooks of the Pluto server Pollis starts in the Julia REPL, which passes the questions on to the
// process of each notebook (pluto.jl of VSCodeServer)
interface PlutoNotebook {
    id: string
    path: string
    /** The state of the notebook's process, as Pluto names it. */
    status: string
}

const requestTypePlutoNotebooks = new rpc.RequestType0<PlutoNotebook[], void>('pollis/plutoNotebooks')

const requestTypePlutoVariables = new rpc.RequestType<
    { notebook: string },
    { read: boolean; variables: WorkspaceVariable[] },
    void
>('pollis/plutoVariables')

const requestTypePlutoLazy = new rpc.RequestType<{ notebook: string; id: number }, WorkspaceVariable[], void>(
    'pollis/plutoLazy'
)

const requestTypePlutoInfo = new rpc.RequestType<{ notebook: string; name: string }, VariableInfo | null, void>(
    'pollis/plutoInfo'
)

const requestTypePlutoValue = new rpc.RequestType<{ notebook: string; name: string }, VariableValue | null, void>(
    'pollis/plutoValue'
)

/** The list of the open notebooks changed or, with the id of a notebook in `ran`, that one finished running cells. */
const notifyTypePlutoChanged = new rpc.NotificationType<{ ran: string }>('pollis/plutoChanged')

// Different node types

abstract class AbstractWorkspaceNode {
    public abstract getChildren()
}

/** Pollis: stands for the notebooks of a kind while none runs, so that the Workspace shows from the start what it lists. */
class NoNotebookNode extends AbstractWorkspaceNode {
    constructor(
        readonly label: string,
        readonly icon: string,
        readonly description: string,
        readonly tooltip: string
    ) {
        super()
    }

    public getChildren() {
        return []
    }
}

abstract class SessionNode extends AbstractWorkspaceNode {
    // Pollis: the Workspace always lists the top-level modules
    readonly _showModules = true

    public abstract getConnection()

    public abstract updateReplVariables()

    // Pollis: what the variables of a session ask it, which a Pluto notebook asks through the REPL

    /** The parts of a variable, by the number its listing gave it. */
    public async requestLazy(id: number): Promise<WorkspaceVariable[]> {
        return (await this.getConnection()?.sendRequest(requestTypeGetLazy, { id })) ?? []
    }

    /** The type of a variable and the memory it takes. */
    public async requestInfo(name: string): Promise<VariableInfo | undefined> {
        return await this.getConnection()?.sendRequest(requestTypeGetInfo, { name })
    }

    /** The value of a variable as Julia code, or its size when it is too large to copy. */
    public async requestValue(name: string): Promise<VariableValue | undefined> {
        return await this.getConnection()?.sendRequest(requestTypeGetValue, { name })
    }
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

/** Pollis: a notebook open in the Pluto server of the Julia REPL. */
class PlutoNode extends SessionNode {
    private variablesNodes: VariableNode[] = []
    private readable = true
    private updating = false
    private updateAgain = false

    constructor(
        private connection: rpc.MessageConnection,
        public notebook: PlutoNotebook,
        private treeProvider: REPLTreeDataProvider
    ) {
        super()
    }

    public getConnection() {
        return this.connection
    }

    /** Reads the variables. The runs of a slider being dragged, faster than the answers, are read once more at the end. */
    async updateReplVariables() {
        if (this.updating) {
            this.updateAgain = true
            return
        }
        this.updating = true
        try {
            do {
                this.updateAgain = false
                const answer = await this.connection.sendRequest(requestTypePlutoVariables, {
                    notebook: this.notebook.id,
                })
                this.readable = answer.read
                this.variablesNodes = answer.variables.map((v) => new VariableNode(this, v))
                this.treeProvider.refresh()
            } while (this.updateAgain)
        } catch {
            // Connection may have been disposed
        } finally {
            this.updating = false
        }
    }

    public async getChildren() {
        return this.notebook.status === 'ready' ? this.variablesNodes : []
    }

    public override async requestLazy(id: number) {
        return await this.connection.sendRequest(requestTypePlutoLazy, { notebook: this.notebook.id, id })
    }

    public override async requestInfo(name: string) {
        return (await this.connection.sendRequest(requestTypePlutoInfo, { notebook: this.notebook.id, name })) ?? undefined
    }

    public override async requestValue(name: string) {
        return (await this.connection.sendRequest(requestTypePlutoValue, { notebook: this.notebook.id, name })) ?? undefined
    }

    /** The name of the notebook's file and, when it has no variables to list, why. */
    public getDescription(): string {
        const name = path.basename(this.notebook.path)
        switch (this.notebook.status) {
            case 'ready':
                return this.readable ? name : vscode.l10n.t("{0} (its variables can't be read)", name)
            case 'waiting_for_permission':
                return vscode.l10n.t('{0} (Safe preview)', name)
            case 'starting':
                return vscode.l10n.t('{0} (starting)', name)
            default:
                return vscode.l10n.t('{0} (not running)', name)
        }
    }
}

class VariableNode extends AbstractWorkspaceNode {
    // Pollis: Julia gives the parts of a variable once for each listing, and the view asks for them again each time any
    // of its sessions changes: they are kept until the next listing, which makes new nodes
    private children: Promise<VariableNode[]> | undefined

    constructor(
        private parentREPL: SessionNode,
        public workspaceVariable: WorkspaceVariable
    ) {
        super()
    }

    public getChildren() {
        this.children ??= this.readChildren()
        return this.children
    }

    private async readChildren(): Promise<VariableNode[]> {
        try {
            const children = await this.parentREPL.requestLazy(this.workspaceVariable.id)

            return children.map((i) => new VariableNode(this.parentREPL, i))
        } catch {
            return []
        }
    }

    /** The type of a variable and the memory it takes, asked for when the pointer rests on it. */
    public async getInfo(): Promise<VariableInfo | undefined> {
        if (!this.workspaceVariable.variable) {
            return undefined
        }
        try {
            return await this.parentREPL.requestInfo(this.workspaceVariable.name)
        } catch {
            return undefined
        }
    }

    /** The value of a variable as Julia code, or its size when it is too large to copy. */
    public async getValue(): Promise<VariableValue | undefined> {
        if (!this.workspaceVariable.variable) {
            return undefined
        }
        try {
            return await this.parentREPL.requestValue(this.workspaceVariable.name)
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
    _PlutoNodes: PlutoNode[] = []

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
        this._PlutoNodes = []
        connection.onNotification(notifyTypePlutoChanged, ({ ran }) => this.updatePluto(connection, ran))
        this.updatePluto(connection, '')
    }

    /**
     * Lists the notebooks open in Pluto, and reads the variables of the one that `ran`, of those just opened and of
     * those whose process just started or stopped.
     */
    private async updatePluto(connection: rpc.MessageConnection, ran: string) {
        let notebooks: PlutoNotebook[]
        try {
            notebooks = await connection.sendRequest(requestTypePlutoNotebooks)
        } catch {
            // The connection may have been closed, or the REPL has a VSCodeServer from before Pluto was listed
            return
        }
        if (this._REPLNode?.getConnection() !== connection) {
            return
        }
        const toRead: PlutoNode[] = []
        this._PlutoNodes = notebooks.map((notebook) => {
            const open = this._PlutoNodes.find((node) => node.notebook.id === notebook.id)
            const node = open ?? new PlutoNode(connection, notebook, this._REPLTreeDataProvider)
            if (!open || notebook.id === ran || open.notebook.status !== notebook.status) {
                toRead.push(node)
            }
            node.notebook = notebook
            return node
        })
        this._REPLTreeDataProvider.refresh()
        await Promise.all(toRead.map((node) => node.updateReplVariables()))
    }

    private closeREPL() {
        this._REPLNode?.dispose()
        this._REPLNode = null
        // The Pluto server runs in the REPL and ends with it
        this._PlutoNodes = []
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
            // Pollis: an entry for each kind of notebook shows from the start, as that of the REPL
            if (this.workspaceFeature._NotebookNodes.length > 0) {
                nodes.push(...this.workspaceFeature._NotebookNodes)
            } else {
                nodes.push(
                    new NoNotebookNode(
                        'Julia Notebook kernel',
                        'notebook',
                        vscode.l10n.t('none running'),
                        vscode.l10n.t('Run a cell of a Jupyter notebook in Julia to see its variables here.')
                    )
                )
            }
            if (this.workspaceFeature._PlutoNodes.length > 0) {
                nodes.push(...this.workspaceFeature._PlutoNodes)
            } else {
                nodes.push(
                    new NoNotebookNode(
                        'Pluto Notebook',
                        'notebook',
                        vscode.l10n.t('none open'),
                        vscode.l10n.t('Open a Pluto notebook from Pollis to see its variables here.')
                    )
                )
            }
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
            // Pollis: the name of the file, as a narrow pane cuts the end of a path; the path shows on hover
            treeItem.description = path.basename(node.getTitle())
            treeItem.tooltip = node.getTitle()
            treeItem.contextValue = 'juliakernel'
            treeItem.collapsibleState = vscode.TreeItemCollapsibleState.Expanded
            return treeItem
        } else if (node instanceof PlutoNode) {
            const treeItem = new vscode.TreeItem('Pluto Notebook')
            // Several notebooks have the same label: the id keeps each as the user left it, open or closed
            treeItem.id = `pluto:${node.notebook.id}`
            treeItem.iconPath = new vscode.ThemeIcon('notebook')
            treeItem.description = node.getDescription()
            treeItem.tooltip = node.notebook.path
            treeItem.contextValue = 'plutonotebook'
            treeItem.collapsibleState = vscode.TreeItemCollapsibleState.Expanded
            return treeItem
        } else if (node instanceof NoNotebookNode) {
            const treeItem = new vscode.TreeItem(node.label)
            // Not the entry of the notebook that takes its place, which starts open
            treeItem.id = `none:${node.label}`
            treeItem.iconPath = new vscode.ThemeIcon(node.icon)
            treeItem.description = node.description
            treeItem.tooltip = node.tooltip
            treeItem.contextValue = 'nonotebook'
            return treeItem
        }
    }
}
