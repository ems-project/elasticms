import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CodeEditor from './codeEditor'

const mocks = vi.hoisted(() => {
    const createEditor = () => {
        const handlers: Record<string, () => void> = {}
        const list: Array<{ name: string; exec: (editor: unknown) => void }> = []
        return {
            handlers,
            commands: {
                list,
                addCommands: vi.fn((commands: typeof list) => list.push(...commands))
            },
            on: vi.fn((name: string, handler: () => void) => {
                handlers[name] = handler
            }),
            getValue: vi.fn(() => 'new value'),
            setOption: vi.fn(),
            setAutoScrollEditorIntoView: vi.fn(),
            resize: vi.fn(),
            showKeyboardShortcuts: vi.fn()
        }
    }

    const keybindingMenu = { init: vi.fn() }
    const editors: Array<ReturnType<typeof createEditor>> = []
    const ace = {
        edit: vi.fn(() => {
            const editor = createEditor()
            editors.push(editor)
            return editor
        }),
        require: vi.fn(),
        config: {
            loadModule: vi.fn((_name: string, callback: (module: unknown) => void) =>
                callback(keybindingMenu)
            ),
            setModuleLoader: vi.fn(),
            setModuleUrl: vi.fn()
        }
    }
    const dispatch = vi.fn()
    const ChangeEvent = vi.fn(function (this: { dispatch: typeof dispatch }) {
        this.dispatch = dispatch
    })
    const aceFactory = () => ({ default: ace, ...ace })

    return { ace, aceFactory, editors, keybindingMenu, dispatch, ChangeEvent }
})

vi.mock('ace-builds', () => mocks.aceFactory())
vi.mock('../events/ChangeEvent', () => ({ ChangeEvent: mocks.ChangeEvent }))

describe('CodeEditor', () => {
    const load = async (html: string) => {
        document.body.innerHTML = html
        await new CodeEditor().load(document)
        return mocks.editors[0]
    }

    const command = (name: string) => mocks.editors[0].commands.list.find((c) => c.name === name)!

    beforeEach(() => {
        mocks.editors.length = 0
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it('does nothing without containers', async () => {
        await load('<div></div>')
        expect(mocks.ace.edit).not.toHaveBeenCalled()
        expect(mocks.ace.config.setModuleLoader).not.toHaveBeenCalled()
    })

    it('registers the module loaders and the json worker', async () => {
        await load('<pre class="ems-code-editor"></pre>')

        expect(mocks.ace.config.setModuleLoader).toHaveBeenCalledWith(
            'ace/theme/chrome',
            expect.any(Function)
        )
        expect(mocks.ace.config.setModuleLoader).toHaveBeenCalledWith(
            'ace/mode/twig',
            expect.any(Function)
        )
        expect(mocks.ace.config.setModuleUrl).toHaveBeenCalledWith(
            'ace/mode/json_worker',
            expect.any(String)
        )
    })

    it('resolves a module through ace.require after loading it', async () => {
        vi.stubGlobal('ace', { define: vi.fn(), require: vi.fn() })
        mocks.ace.require.mockReturnValueOnce('chrome-theme')
        await load('<pre class="ems-code-editor"></pre>')

        const [, loader] = mocks.ace.config.setModuleLoader.mock.calls.find(
            ([name]) => name === 'ace/theme/chrome'
        )!

        await expect(loader()).resolves.toBe('chrome-theme')
        expect(mocks.ace.require).toHaveBeenCalledWith('ace/theme/chrome')
    })

    it('registers the loaders only once per instance', async () => {
        document.body.innerHTML = '<pre class="ems-code-editor"></pre>'
        const codeEditor = new CodeEditor()

        await codeEditor.load(document)
        const calls = mocks.ace.config.setModuleLoader.mock.calls.length

        document.body.innerHTML = '<pre class="ems-code-editor"></pre>'
        await codeEditor.load(document)

        expect(mocks.ace.config.setModuleLoader).toHaveBeenCalledTimes(calls)
        expect(mocks.ace.config.setModuleUrl).toHaveBeenCalledTimes(1)
        expect(mocks.ace.edit).toHaveBeenCalledTimes(2)
    })

    it('warns when a div container has no pre', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        await load('<div class="ems-code-editor"></div>')
        expect(warn).toHaveBeenCalledWith('PRE tag not found')
        expect(mocks.ace.edit).not.toHaveBeenCalled()
    })

    it('skips an already initialised editor', async () => {
        await load('<div class="ems-code-editor"><pre class="ace_editor"></pre></div>')
        expect(mocks.ace.edit).not.toHaveBeenCalled()
    })

    it('initialises a pre container read-only with defaults', async () => {
        const editor = await load('<pre class="ems-code-editor"></pre>')
        const pre = document.querySelector('pre')

        expect(mocks.ace.edit).toHaveBeenCalledWith(pre, {
            mode: 'ace/mode/twig',
            theme: 'ace/theme/chrome',
            readOnly: true,
            maxLines: 15,
            useWorker: false
        })
        expect(pre).toHaveProperty('_aceEditor', editor)
        expect(editor.on).not.toHaveBeenCalled()
    })

    it('initialises a div container with custom options and syncs the input', async () => {
        const editor = await load(`
            <div class="ems-code-editor" data-language="ace/mode/json" data-theme="ace/theme/monokai" data-max-lines="30" data-min-lines="5">
                <pre></pre>
                <input value="old">
            </div>
        `)
        const input = document.querySelector('input')!

        expect(mocks.ace.edit).toHaveBeenCalledWith(document.querySelector('pre'), {
            mode: 'ace/mode/json',
            theme: 'ace/theme/monokai',
            readOnly: false,
            maxLines: 30,
            minLines: 5,
            useWorker: true
        })

        editor.handlers.change()

        expect(input.value).toBe('new value')
        expect(mocks.ChangeEvent).toHaveBeenCalledWith(input)
        expect(mocks.dispatch).toHaveBeenCalled()
    })

    it('is read-only when the input is disabled', async () => {
        await load('<div class="ems-code-editor"><pre></pre><input disabled></div>')
        expect(mocks.ace.edit).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ readOnly: true })
        )
    })

    it('toggles fullscreen', async () => {
        const editor = await load(
            '<div class="ems-code-editor" data-max-lines="20"><pre></pre></div>'
        )
        const pre = document.querySelector('pre')!

        command('fullscreen').exec(editor)
        expect(pre.classList.contains('panel-fullscreen')).toBe(true)
        expect(editor.setOption).toHaveBeenLastCalledWith('maxLines', Infinity)
        expect(editor.setAutoScrollEditorIntoView).toHaveBeenLastCalledWith(true)

        command('fullscreen').exec(editor)
        expect(pre.classList.contains('panel-fullscreen')).toBe(false)
        expect(editor.setOption).toHaveBeenLastCalledWith('maxLines', 20)
        expect(editor.setAutoScrollEditorIntoView).toHaveBeenLastCalledWith(false)
        expect(editor.resize).toHaveBeenCalledTimes(2)
    })

    it('shows the keyboard shortcuts', async () => {
        const editor = await load('<pre class="ems-code-editor"></pre>')

        command('showKeyboardShortcuts').exec(editor)

        expect(mocks.ace.config.loadModule).toHaveBeenCalledWith(
            'ace/ext/keybinding_menu',
            expect.any(Function)
        )
        expect(mocks.keybindingMenu.init).toHaveBeenCalledWith(editor)
        expect(editor.showKeyboardShortcuts).toHaveBeenCalled()
    })

    it('initialises every container within the target', async () => {
        document.body.innerHTML =
            '<section><pre class="ems-code-editor"></pre><pre class="ems-code-editor"></pre></section>'
        await new CodeEditor().load(document.querySelector('section')!)
        expect(mocks.ace.edit).toHaveBeenCalledTimes(2)
    })

    it('uses the module namespace when ace-builds has no default export', async () => {
        vi.resetModules()
        vi.doMock('ace-builds', () => ({ ...mocks.ace, default: undefined }))
        const { default: CodeEditorWithoutDefault } = await import('./codeEditor')

        document.body.innerHTML = '<pre class="ems-code-editor"></pre>'
        await new CodeEditorWithoutDefault().load(document)

        expect(mocks.ace.edit).toHaveBeenCalledTimes(1)

        vi.doMock('ace-builds', () => mocks.aceFactory())
        vi.resetModules()
    })
})
