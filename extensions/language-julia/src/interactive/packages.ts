import * as path from 'path'
import * as rpc from 'vscode-jsonrpc'
import * as vscode from 'vscode'
import { getAbsEnvPath, getEnvName } from '../jlpkgenv'
import { registerCommand, wrapCrashReporting } from '../utils'
import { executeInREPL, onExit, onFinishEval, onInit } from './repl'

// Pollis: the Packages section of the Julia pane, the packages of the environment the REPL runs in, as the Julia
// server reads them from the environment's manifest and the local registries (packages.jl)

interface Package {
    name: string
    uuid: string
    version: string
    direct: boolean
    loaded: boolean
    repo: string
    newest: string
    registry: string
    pinned: boolean
    developed: boolean
    path: string
    description: string
    used: boolean
    other: boolean
    missing: boolean
    downloaded: boolean
}

interface Packages {
    project: string
    julia: string
    packages: Package[]
}

const requestTypeGetPackages = new rpc.RequestType<void, Packages, void>('repl/getpackages')

/** A package of the environment, or Base or Core, which come with Julia. */
class PackageNode {
    constructor(
        readonly pkg: Package,
        readonly builtIn = false
    ) {}
}

/**
 * A closed group: the packages the project's packages bring with them, or those loaded from other environments of the
 * load path; either without the packages in use, which are at the top.
 */
class GroupNode {
    constructor(
        readonly kind: 'dependencies' | 'other',
        readonly packages: Package[]
    ) {}
}

type Node = PackageNode | GroupNode

/**
 * The order of the packages: first those code asked for that are not installed (red), then those code brought in
 * (green), then those only loaded (a filled circle in the colour of the icons), then the others (empty circle); each set by name.
 */
function rank(p: Package): number {
    return p.missing ? 0 : p.used ? 1 : p.loaded ? 2 : 3
}

function sortPackages(packages: Package[]): Package[] {
    return [...packages].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

/** A name Julia reads as a package's, so that nothing else is sent to the REPL with it. */
const PACKAGE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Compares two versions number by number, `1.10.0` after `1.9.3`; what follows a `-` or `+` is left out. */
function compareVersions(a: string, b: string): number {
    const parts = (v: string) => v.split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0)
    const x = parts(a)
    const y = parts(b)
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        const d = (x[i] ?? 0) - (y[i] ?? 0)
        if (d !== 0) {
            return d
        }
    }
    return 0
}

/** The address of a repository to open in a browser, without the `.git` of its clone address. */
function repositoryUrl(repo: string): string {
    return repo.replace(/\.git$/, '')
}

export class PackagesFeature implements vscode.TreeDataProvider<Node> {
    private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<Node | undefined>()
    readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event

    private readonly view: vscode.TreeView<Node>
    private connection: rpc.MessageConnection | undefined
    private data: Packages | undefined
    private filter = ''
    private inUseOnly = false
    // The list is read again when the section shows, after a run while it was hidden
    private stale = false

    constructor(private context: vscode.ExtensionContext) {
        this.view = vscode.window.createTreeView('julia-packages', { treeDataProvider: this, showCollapseAll: false })
        this.view.message = vscode.l10n.t('Start the Julia REPL to see the packages of its environment.')
        this.context.subscriptions.push(
            this.view,
            this.onDidChangeTreeDataEmitter,
            this.view.onDidChangeVisibility((e) => {
                if (e.visible && this.stale) {
                    this.update()
                }
            }),
            onInit(
                wrapCrashReporting(({ connection }) => {
                    this.connection = connection
                    this.update()
                })
            ),
            onExit(() => {
                this.connection = undefined
                this.data = undefined
                this.showMessage()
                this.onDidChangeTreeDataEmitter.fire(undefined)
            }),
            onFinishEval(() => this.update()),
            registerCommand('language-julia.packagesRefresh', async () => await this.update(true)),
            registerCommand('language-julia.packagesFilter', async () => await this.askFilter()),
            registerCommand('language-julia.packagesClearFilter', async () => await this.setFilter('')),
            registerCommand('language-julia.packagesOpenRepository', async (node: PackageNode) => {
                if (node?.pkg.repo) {
                    await vscode.commands.executeCommand('workbench.action.browser.open', repositoryUrl(node.pkg.repo))
                }
            }),
            registerCommand('language-julia.packagesLoad', async (node: PackageNode) => {
                if (node?.pkg.name) {
                    await executeInREPL(`using ${node.pkg.name}`, { filename: 'Packages' })
                }
            }),
            registerCommand('language-julia.packagesShowInUse', async () => await this.setInUseOnly(true)),
            registerCommand('language-julia.packagesShowAll', async () => await this.setInUseOnly(false)),
            registerCommand('language-julia.packagesAdd', async (node: PackageNode) => await this.add(node)),
            registerCommand('language-julia.packagesAddDownloaded', async (node: PackageNode) => await this.add(node)),
            registerCommand('language-julia.packagesCopyName', async (node: PackageNode) => {
                if (node?.pkg.name) {
                    await vscode.env.clipboard.writeText(node.pkg.name)
                }
            })
        )
    }

    public dispose() {}

    /** Installs a missing package in the REPL's environment with `Pollis.packages`, as the Add to Environment of the panels. */
    private async add(node: PackageNode) {
        const name = node?.pkg.name
        if (name && PACKAGE_NAME.test(name)) {
            await executeInREPL(`Pollis.packages("${name}")`, { filename: 'Packages' })
        }
    }

    private async setInUseOnly(value: boolean) {
        this.inUseOnly = value
        await vscode.commands.executeCommand('setContext', 'julia.packagesInUseOnly', value)
        this.onDidChangeTreeDataEmitter.fire(undefined)
    }

    /** Reads the packages again, now if the section shows or `force`, otherwise when it next shows. */
    private async update(force = false) {
        if (!this.connection) {
            return
        }
        if (!this.view.visible && !force) {
            this.stale = true
            return
        }
        this.stale = false
        try {
            this.data = await this.connection.sendRequest(requestTypeGetPackages, null)
        } catch {
            this.data = undefined
        }
        const project = this.data?.project ?? ''
        let name = path.basename(path.dirname(project))
        try {
            if (project && path.dirname(project) === (await getAbsEnvPath())) {
                name = await getEnvName()
            }
        } catch {
            // The name of the project's folder stays
        }
        this.view.description = project ? name : ''
        this.showMessage()
        this.onDidChangeTreeDataEmitter.fire(undefined)
    }

    private showMessage() {
        if (!this.connection) {
            this.view.message = vscode.l10n.t('Start the Julia REPL to see the packages of its environment.')
        } else if (this.filter) {
            this.view.message = vscode.l10n.t('Packages whose name contains "{0}".', this.filter)
        } else {
            this.view.message = undefined
        }
    }

    private async askFilter() {
        const value = await vscode.window.showInputBox({
            prompt: vscode.l10n.t('Show the packages whose name contains'),
            value: this.filter,
            placeHolder: vscode.l10n.t('Part of a name, such as Plot'),
        })
        if (value !== undefined) {
            await this.setFilter(value.trim())
        }
    }

    private async setFilter(value: string) {
        this.filter = value
        await vscode.commands.executeCommand('setContext', 'julia.packagesFiltered', !!value)
        this.showMessage()
        this.onDidChangeTreeDataEmitter.fire(undefined)
    }

    getChildren(node?: Node): Node[] {
        if (node instanceof GroupNode) {
            return sortPackages(node.packages).map((p) => new PackageNode(p))
        }
        if (node || !this.data) {
            return []
        }
        const builtIn = (name: string): Package => ({
            name,
            uuid: '',
            version: this.data.julia,
            direct: true,
            loaded: true,
            repo: '',
            newest: '',
            registry: '',
            pinned: false,
            developed: false,
            path: '',
            description: '',
            used: true,
            other: false,
            missing: false,
            downloaded: false,
        })
        const builtIns = [builtIn('Base'), builtIn('Core')]
        const toNode = (p: Package) => new PackageNode(p, builtIns.includes(p))
        const packages = [...builtIns, ...this.data.packages]
        if (this.filter) {
            const filter = this.filter.toLowerCase()
            return sortPackages(packages.filter((p) => p.name.toLowerCase().includes(filter))).map(toNode)
        }
        // At the top, the packages missing and in use, wherever they come from; then the project's other packages
        const top = sortPackages(packages.filter((p) => p.missing || p.used))
        if (this.inUseOnly) {
            return top.map(toNode)
        }
        const nodes: Node[] = top.map(toNode)
        nodes.push(...sortPackages(packages.filter((p) => p.direct && !p.used && !p.missing && !p.other)).map(toNode))
        const other = packages.filter((p) => p.other && !p.used)
        if (other.length) {
            nodes.push(new GroupNode('other', other))
        }
        const dependencies = packages.filter((p) => !p.direct && !p.other && !p.used && !p.missing)
        if (dependencies.length) {
            nodes.push(new GroupNode('dependencies', dependencies))
        }
        return nodes
    }

    getTreeItem(node: Node): vscode.TreeItem {
        if (node instanceof GroupNode) {
            const dependencies = node.kind === 'dependencies'
            const item = new vscode.TreeItem(
                dependencies ? vscode.l10n.t('Dependencies') : vscode.l10n.t('Loaded from Other Environments'),
                vscode.TreeItemCollapsibleState.Collapsed
            )
            item.description = vscode.l10n.t('{0} packages', node.packages.length)
            item.tooltip = dependencies
                ? vscode.l10n.t('The packages that the packages of the project bring with them')
                : vscode.l10n.t('Packages the REPL has loaded from other environments of the load path, such as the shared one')
            item.iconPath = new vscode.ThemeIcon(dependencies ? 'type-hierarchy-sub' : 'folder-library')
            item.contextValue = node.kind
            return item
        }
        const p = node.pkg
        const item = new vscode.TreeItem(p.name, vscode.TreeItemCollapsibleState.None)
        const marks: string[] = []
        if (p.missing) {
            marks.push(p.registry ? vscode.l10n.t('not installed') : vscode.l10n.t('not installed, in no registry'))
        } else if (node.builtIn) {
            marks.push(vscode.l10n.t('Julia {0}', p.version))
        } else if (p.version) {
            marks.push(p.version)
        }
        if (p.pinned) {
            marks.push(vscode.l10n.t('pinned'))
        }
        if (p.developed) {
            marks.push(vscode.l10n.t('developed'))
        }
        const newer = p.newest && p.version && compareVersions(p.newest, p.version) > 0
        if (newer) {
            marks.push(vscode.l10n.t('{0} in the registry', p.newest))
        }
        item.description = marks.join(' · ')
        // Red for a package code asked for that is not installed, green for one code brought in, a filled circle in the
        // colour of the icons (white in a dark theme) for one only loaded, by other packages or by Pollis, and an empty
        // circle in the same colour for one not loaded
        item.iconPath = p.missing
            ? new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('testing.iconFailed'))
            : p.used
              ? new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('testing.iconPassed'))
              : p.loaded
                ? new vscode.ThemeIcon('circle-filled')
                : new vscode.ThemeIcon('circle-outline')

        const lines = [node.builtIn ? `${p.name} · Julia ${p.version}` : `${p.name} ${p.version}`.trim()]
        if (p.description) {
            lines.push(p.description)
        }
        lines.push('')
        if (p.missing) {
            lines.push(vscode.l10n.t('Asked for by code run in the REPL, but not installed in its environment'))
            lines.push(
                p.registry
                    ? vscode.l10n.t('In {0}: Add to Environment installs it', p.registry)
                    : vscode.l10n.t('In no registry on this computer')
            )
        } else if (p.used) {
            lines.push(vscode.l10n.t('Brought in by code run in the REPL'))
        } else if (p.loaded) {
            lines.push(vscode.l10n.t('Loaded in the REPL by other packages or by Pollis'))
        } else {
            lines.push(vscode.l10n.t('Not loaded in the REPL'))
        }
        if (p.missing) {
            // Nothing more is known of a package that is not installed
        } else if (node.builtIn) {
            lines.push(vscode.l10n.t('Part of Julia'))
        } else if (p.other) {
            lines.push(vscode.l10n.t('From another environment of the load path'))
        } else {
            lines.push(
                p.direct
                    ? vscode.l10n.t('A package of the project of the environment')
                    : vscode.l10n.t('Brought in by other packages')
            )
        }
        if (newer) {
            lines.push(vscode.l10n.t('Newest version in {0}: {1}', p.registry, p.newest))
        } else if (p.registry && !p.missing) {
            lines.push(vscode.l10n.t('Registry: {0}', p.registry))
        }
        if (p.repo) {
            lines.push(vscode.l10n.t('Repository: {0}', repositoryUrl(p.repo)))
        }
        if (p.path) {
            lines.push(vscode.l10n.t('Folder: {0}', p.path))
        }
        item.tooltip = lines.join('\n')
        item.contextValue = [
            'package',
            p.repo ? 'repo' : '',
            p.missing ? 'missing' : p.loaded ? 'loaded' : 'unloaded',
            p.missing && p.registry ? (p.downloaded ? 'downloaded' : 'installable') : '',
            node.builtIn ? 'builtin' : '',
        ]
            .filter((s) => s)
            .join(' ')
        return item
    }
}
