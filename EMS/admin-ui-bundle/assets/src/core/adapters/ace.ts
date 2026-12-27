import type { Ace } from 'ace-builds'
import jsonWorkerUrl from 'ace-builds/src-noconflict/worker-json.js?url'

type AceModule = typeof import('ace-builds')

export interface AceOptions {
    mode: string
    theme: string
    readOnly: boolean
    maxLines: number
    minLines?: number
}

/* v8 ignore next */
const loaders = import.meta.glob('/node_modules/ace-builds/src-noconflict/{mode,theme,ext}-*.js')
const MODULE_PATH_PATTERN = /\/(mode|theme|ext)-([^/]+)\.js$/

let acePromise: Promise<AceModule> | null = null

const loadAce = (): Promise<AceModule> => (acePromise ??= initAce())

async function initAce(): Promise<AceModule> {
    const aceModule = await import('ace-builds')
    const ace = ((aceModule as { default?: AceModule }).default ?? aceModule) as AceModule

    Object.entries(loaders).forEach(([path, loader]) => {
        const [, type, name] = path.match(MODULE_PATH_PATTERN) as RegExpMatchArray
        const moduleName = `ace/${type}/${name}`
        ace.config.setModuleLoader(moduleName, () => loader().then(() => ace.require(moduleName)))
    })

    ace.config.setModuleUrl('ace/mode/json_worker', jsonWorkerUrl)

    return ace
}

export default class AceAdapter {
    private constructor(
        private readonly ace: AceModule,
        private readonly element: HTMLElement,
        readonly editor: Ace.Editor,
        private readonly maxLines: number
    ) {
        editor.commands.addCommands([
            {
                name: 'fullscreen',
                bindKey: { win: 'F11', mac: 'Esc' },
                readOnly: true,
                exec: () => this.toggleFullscreen()
            },
            {
                name: 'showKeyboardShortcuts',
                bindKey: { win: 'Ctrl-Alt-h', mac: 'Command-Alt-h' },
                readOnly: true,
                exec: () => this.showKeyboardShortcuts()
            }
        ])
    }

    static async create(element: HTMLElement, options: AceOptions): Promise<AceAdapter | null> {
        const ace = await loadAce()

        if (element.classList.contains('ace_editor')) {
            return null
        }

        const editor = ace.edit(element, {
            ...options,
            useWorker: options.mode === 'ace/mode/json'
        })
        ;(element as any)._aceEditor = editor

        return new AceAdapter(ace, element, editor, options.maxLines)
    }

    onChange(callback: (value: string) => void): void {
        this.editor.on('change', () => callback(this.editor.getValue()))
    }

    private toggleFullscreen(): void {
        const fullscreen = this.element.classList.toggle('panel-fullscreen')

        this.editor.setOption('maxLines', fullscreen ? 0 : this.maxLines)
        this.editor.setAutoScrollEditorIntoView(fullscreen)
        this.editor.resize()
    }

    private showKeyboardShortcuts(): void {
        this.ace.config.loadModule('ace/ext/keybinding_menu', (module) => {
            module.init(this.editor)
            ;(this.editor as any).showKeyboardShortcuts()
        })
    }
}
