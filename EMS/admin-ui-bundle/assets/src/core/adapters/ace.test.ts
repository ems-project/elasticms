import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type AceAdapterClass from './ace.ts'

const mocks = vi.hoisted(() => {
    const createEditor = () => {
        const handlers: Record<string, () => void> = {}
        const list: Array<{ name: string; exec: () => void }> = []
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
        edit: vi.fn((element: HTMLElement) => {
            element.classList.add('ace_editor')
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
    const aceFactory = () => ({ default: ace, ...ace })

    return { ace, aceFactory, editors, keybindingMenu }
})

vi.mock('ace-builds', () => mocks.aceFactory())

const options = { mode: 'ace/mode/twig', theme: 'ace/theme/chrome', readOnly: false, maxLines: 20 }

describe('AceAdapter', () => {
    let AceAdapter: typeof AceAdapterClass
    let pre: HTMLElement

    const command = (name: string) => mocks.editors[0].commands.list.find((c) => c.name === name)!

    beforeEach(async () => {
        vi.resetModules()
        AceAdapter = (await import('./ace.ts')).default
        mocks.editors.length = 0
        document.body.innerHTML = '<pre></pre>'
        pre = document.querySelector('pre')!
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
        vi.unstubAllGlobals()
    })

    it('registers the module loaders and the json worker', async () => {
        await AceAdapter.create(pre, options)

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
        await AceAdapter.create(pre, options)

        const [, loader] = mocks.ace.config.setModuleLoader.mock.calls.find(
            ([name]) => name === 'ace/theme/chrome'
        )!

        await expect(loader()).resolves.toBe('chrome-theme')
        expect(mocks.ace.require).toHaveBeenCalledWith('ace/theme/chrome')
    })

    it('loads ace once for concurrent creations', async () => {
        document.body.innerHTML = '<pre></pre><pre></pre>'
        const [first, second] = document.querySelectorAll('pre')

        await Promise.all([AceAdapter.create(first, options), AceAdapter.create(second, options)])

        expect(mocks.ace.config.setModuleUrl).toHaveBeenCalledTimes(1)
        expect(mocks.ace.edit).toHaveBeenCalledTimes(2)
    })

    it('creates an editor and exposes it on the element', async () => {
        const adapter = await AceAdapter.create(pre, { ...options, minLines: 5 })

        expect(mocks.ace.edit).toHaveBeenCalledWith(pre, {
            ...options,
            minLines: 5,
            useWorker: false
        })
        expect(adapter?.editor).toBe(mocks.editors[0])
        expect(pre).toHaveProperty('_aceEditor', mocks.editors[0])
    })

    it('enables the worker for json', async () => {
        await AceAdapter.create(pre, { ...options, mode: 'ace/mode/json' })

        expect(mocks.ace.edit).toHaveBeenCalledWith(
            pre,
            expect.objectContaining({ useWorker: true })
        )
    })

    it('returns null for an already initialised editor', async () => {
        await AceAdapter.create(pre, options)

        await expect(AceAdapter.create(pre, options)).resolves.toBeNull()
        expect(mocks.ace.edit).toHaveBeenCalledTimes(1)
    })

    it('calls the change callback with the editor value', async () => {
        const adapter = await AceAdapter.create(pre, options)
        const callback = vi.fn()

        adapter?.onChange(callback)
        mocks.editors[0].handlers.change()

        expect(callback).toHaveBeenCalledWith('new value')
    })

    it('toggles fullscreen', async () => {
        await AceAdapter.create(pre, options)
        const editor = mocks.editors[0]

        command('fullscreen').exec()
        expect(pre.classList.contains('panel-fullscreen')).toBe(true)
        expect(editor.setOption).toHaveBeenLastCalledWith('maxLines', 0)
        expect(editor.setAutoScrollEditorIntoView).toHaveBeenLastCalledWith(true)

        command('fullscreen').exec()
        expect(pre.classList.contains('panel-fullscreen')).toBe(false)
        expect(editor.setOption).toHaveBeenLastCalledWith('maxLines', 20)
        expect(editor.setAutoScrollEditorIntoView).toHaveBeenLastCalledWith(false)
        expect(editor.resize).toHaveBeenCalledTimes(2)
    })

    it('shows the keyboard shortcuts', async () => {
        await AceAdapter.create(pre, options)
        const editor = mocks.editors[0]

        command('showKeyboardShortcuts').exec()

        expect(mocks.ace.config.loadModule).toHaveBeenCalledWith(
            'ace/ext/keybinding_menu',
            expect.any(Function)
        )
        expect(mocks.keybindingMenu.init).toHaveBeenCalledWith(editor)
        expect(editor.showKeyboardShortcuts).toHaveBeenCalled()
    })

    it('uses the module namespace when ace-builds has no default export', async () => {
        vi.resetModules()
        vi.doMock('ace-builds', () => ({ ...mocks.ace, default: undefined }))
        const { default: AceAdapterWithoutDefault } = await import('./ace.ts')

        await AceAdapterWithoutDefault.create(pre, options)

        expect(mocks.ace.edit).toHaveBeenCalledTimes(1)

        vi.doMock('ace-builds', () => mocks.aceFactory())
    })
})
