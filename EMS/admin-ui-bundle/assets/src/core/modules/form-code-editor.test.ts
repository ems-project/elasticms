import { afterEach, describe, expect, it, vi } from 'vitest'
import AceAdapter from '../adapters/ace.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'
import FormCodeEditor from './form-code-editor.ts'

const { onChange } = vi.hoisted(() => ({ onChange: vi.fn() }))

vi.mock('../adapters/ace.ts', () => ({
    default: { create: vi.fn(async () => ({ onChange })) }
}))
vi.mock('../helpers/events.ts', () => ({ dispatchChangeEvent: vi.fn() }))

const load = async (html: string): Promise<void> => {
    document.body.innerHTML = html
    await new FormCodeEditor().load(document)
}

describe('FormCodeEditor', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
        vi.restoreAllMocks()
    })

    it('does nothing without containers', async () => {
        await load('<div></div>')

        expect(AceAdapter.create).not.toHaveBeenCalled()
    })

    it('warns when a div container has no pre', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

        await load('<div class="ems-code-editor"></div>')

        expect(warn).toHaveBeenCalledWith('PRE tag not found')
        expect(AceAdapter.create).not.toHaveBeenCalled()
    })

    it('creates a read-only editor with defaults for a pre container', async () => {
        await load('<pre class="ems-code-editor"></pre>')

        expect(AceAdapter.create).toHaveBeenCalledWith(document.querySelector('pre'), {
            mode: 'ace/mode/twig',
            theme: 'ace/theme/chrome',
            readOnly: true,
            maxLines: 15
        })
        expect(onChange).not.toHaveBeenCalled()
    })

    it('creates an editor with custom options and syncs the input', async () => {
        await load(`
            <div class="ems-code-editor" data-language="ace/mode/json" data-theme="ace/theme/monokai" data-max-lines="30" data-min-lines="5">
                <pre></pre>
                <input value="old">
            </div>
        `)
        const input = document.querySelector('input')!

        expect(AceAdapter.create).toHaveBeenCalledWith(document.querySelector('pre'), {
            mode: 'ace/mode/json',
            theme: 'ace/theme/monokai',
            readOnly: false,
            maxLines: 30,
            minLines: 5
        })

        vi.mocked(onChange).mock.calls[0][0]('new value')

        expect(input.value).toBe('new value')
        expect(dispatchChangeEvent).toHaveBeenCalledWith(input)
    })

    it('is read-only when the input is disabled', async () => {
        await load('<div class="ems-code-editor"><pre></pre><input disabled></div>')

        expect(AceAdapter.create).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ readOnly: true })
        )
    })

    it('does not sync when the editor was already initialised', async () => {
        vi.mocked(AceAdapter.create).mockResolvedValueOnce(null)

        await load('<div class="ems-code-editor"><pre></pre><input></div>')

        expect(onChange).not.toHaveBeenCalled()
    })

    it('creates an editor for every container within the target', async () => {
        document.body.innerHTML =
            '<pre class="ems-code-editor"></pre><section><pre class="ems-code-editor"></pre><pre class="ems-code-editor"></pre></section>'

        await new FormCodeEditor().load(document.querySelector('section')!)

        expect(AceAdapter.create).toHaveBeenCalledTimes(2)
    })
})
