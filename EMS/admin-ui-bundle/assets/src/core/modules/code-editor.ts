import type { Ace } from 'ace-builds'
import type { EmsModule } from '../types/ems-module.ts'
import { dispatchChangeEvent } from '../helpers/events'
import jsonWorkerUrl from 'ace-builds/src-noconflict/worker-json.js?url'

type AceModule = typeof import('ace-builds')

const SELECTOR = '.ems-code-editor'
const DEFAULT_MAX_LINES = 15
/* v8 ignore next */
const loaders = import.meta.glob('/node_modules/ace-builds/src-noconflict/{mode,theme,ext}-*.js')
const MODULE_PATH_PATTERN = /\/(mode|theme|ext)-([^/]+)\.js$/

export default class CodeEditor implements EmsModule {
    private acePromise: Promise<AceModule> | null = null

    public async load(target: Document | HTMLElement): Promise<void> {
        const containers = target.querySelectorAll<HTMLElement>(SELECTOR)

        if (containers.length === 0) {
            return
        }

        const ace = await this.getAce()
        containers.forEach((container) => this.init(ace, container))
    }

    private getAce(): Promise<AceModule> {
        return (this.acePromise ??= this.initAce())
    }

    private async initAce(): Promise<AceModule> {
        const aceModule = await import('ace-builds')
        const ace = ((aceModule as { default?: AceModule }).default ?? aceModule) as AceModule

        Object.entries(loaders).forEach(([path, loader]) => {
            const [, type, name] = path.match(MODULE_PATH_PATTERN) as RegExpMatchArray
            const moduleName = `ace/${type}/${name}`
            ace.config.setModuleLoader(moduleName, () =>
                loader().then(() => ace.require(moduleName))
            )
        })

        ace.config.setModuleUrl('ace/mode/json_worker', jsonWorkerUrl)

        return ace
    }

    private init(ace: AceModule, container: HTMLElement): void {
        const pre =
            container.tagName === 'DIV' ? container.querySelector<HTMLElement>('pre') : container

        if (!pre) {
            console.warn('PRE tag not found')
            return
        }

        if (pre.classList.contains('ace_editor')) {
            return
        }

        const mode = container.dataset.language ?? 'ace/mode/twig'
        const input = container.querySelector('input')
        const maxLines = Number.parseInt(container.dataset.maxLines ?? `${DEFAULT_MAX_LINES}`)
        const minLines = container.dataset.minLines

        const editor = ace.edit(pre, {
            mode,
            theme: container.dataset.theme ?? 'ace/theme/chrome',
            readOnly: input === null || input.disabled,
            maxLines,
            ...(minLines ? { minLines: Number.parseInt(minLines) } : {}),
            useWorker: mode === 'ace/mode/json'
        })

        ;(pre as any)._aceEditor = editor

        if (input) {
            editor.on('change', () => {
                input.value = editor.getValue()
                dispatchChangeEvent(input)
            })
        }

        editor.commands.addCommands([
            {
                name: 'fullscreen',
                bindKey: { win: 'F11', mac: 'Esc' },
                exec: (editor: Ace.Editor) => this.toggleFullscreen(editor, pre, maxLines)
            },
            {
                name: 'showKeyboardShortcuts',
                bindKey: { win: 'Ctrl-Alt-h', mac: 'Command-Alt-h' },
                exec: (editor: Ace.Editor) => {
                    ace.config.loadModule('ace/ext/keybinding_menu', (module) => {
                        module.init(editor)
                        ;(editor as any).showKeyboardShortcuts()
                    })
                }
            }
        ])
    }

    private toggleFullscreen(editor: Ace.Editor, pre: HTMLElement, maxLines: number): void {
        const fullscreen = pre.classList.toggle('panel-fullscreen')

        editor.setOption('maxLines', fullscreen ? Infinity : maxLines)
        editor.setAutoScrollEditorIntoView(fullscreen)
        editor.resize()
    }
}
