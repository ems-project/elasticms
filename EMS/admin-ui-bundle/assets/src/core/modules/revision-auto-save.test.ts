import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { postRequest } from '../helpers/request.ts'
import type { EmsResponse } from '../helpers/request.ts'
import RevisionAutoSave from './revision-auto-save.ts'

vi.mock('../helpers/request.ts', () => ({ postRequest: vi.fn() }))

interface FormError {
    propertyPath: string
    message: string
}

type SaveResponse = EmsResponse<{ formErrors?: FormError[] }>

describe('RevisionAutoSave', () => {
    let requests: ((response: SaveResponse) => void)[]

    const markup = (attributes = 'data-ajax-update="/revisions/1"'): string => `
        <div id="revision-primary-box" ${attributes}>
            <form name="revision">
                <input name="title" value="Draft">
                <input name="upload" type="file">
            </form>
        </div>
        <div id="data-out-of-sync"></div>
    `

    const module = (): RevisionAutoSave => new RevisionAutoSave()

    const dispatchChange = (): void => {
        document
            .querySelector('form[name="revision"]')
            ?.dispatchEvent(new CustomEvent('ems:change'))
    }

    const dispatchCtrlSave = (options: KeyboardEventInit = {}): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', {
            key: 's',
            ctrlKey: true,
            cancelable: true,
            ...options
        })
        document.dispatchEvent(event)
        return event
    }

    const respond = async (index: number, response: SaveResponse): Promise<void> => {
        requests[index](response)
        await vi.advanceTimersByTimeAsync(0)
    }

    const respondErrors = (index: number, formErrors: FormError[]): Promise<void> =>
        respond(index, { success: true, formErrors })

    beforeEach(() => {
        vi.useFakeTimers()
        requests = []
        vi.mocked(postRequest).mockImplementation(
            () => new Promise<never>((resolve) => requests.push(resolve as never))
        )
        vi.stubGlobal('CSS', { escape: (value: string) => value })
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllTimers()
        vi.useRealTimers()
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('does nothing when the revision box is missing', () => {
        document.body.innerHTML = '<div></div>'

        expect(() => module().load(document)).not.toThrow()
        expect(postRequest).not.toHaveBeenCalled()
    })

    it('loads a directly targeted box only once per form', () => {
        document.body.innerHTML = markup()
        const box = document.querySelector<HTMLElement>('#revision-primary-box')!
        const form = box.querySelector<HTMLFormElement>('form')!
        const autoSave = module()

        autoSave.load(box)
        autoSave.load(box)
        dispatchChange()
        vi.advanceTimersByTime(750)

        expect(form.dataset.autoSaveInitialized).toBe('true')
        expect(postRequest).toHaveBeenCalledOnce()
        expect(postRequest).toHaveBeenCalledWith('/revisions/1', 'title=Draft')
    })

    it.each([
        ['disabled mode', 'data-update-mode="disabled" data-ajax-update="/save"'],
        ['automatic publishing mode', 'data-update-mode="autoPublish" data-ajax-update="/save"']
    ])('does not automatically save in %s', (_, attributes) => {
        document.body.innerHTML = markup(attributes)
        module().load(document)

        dispatchChange()
        vi.advanceTimersByTime(750)

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('debounces automatic saves and cancels them on submission', () => {
        document.body.innerHTML = markup()
        const form = document.querySelector<HTMLFormElement>('form')!
        module().load(document)

        dispatchChange()
        vi.advanceTimersByTime(749)
        dispatchChange()
        vi.advanceTimersByTime(749)
        expect(postRequest).not.toHaveBeenCalled()

        vi.advanceTimersByTime(1)
        expect(postRequest).toHaveBeenCalledOnce()

        dispatchChange()
        form.dispatchEvent(new Event('submit'))
        vi.runAllTimers()

        expect(postRequest).toHaveBeenCalledOnce()
        expect(document.querySelector('#data-out-of-sync')).toBeNull()
    })

    it('does not save a form without an update URL or a revision form', () => {
        document.body.innerHTML = markup('')
        const autoSave = module()
        autoSave.load(document)
        dispatchCtrlSave()

        document.body.innerHTML = '<div id="revision-primary-box" data-ajax-update="/save"></div>'
        autoSave.load(document)
        dispatchCtrlSave()

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('updates editors before posting', () => {
        const updateElement = vi.fn()
        vi.stubGlobal('CKEDITOR', { instances: { main: { updateElement } } })
        document.body.innerHTML = markup()
        module().load(document)

        dispatchCtrlSave()

        expect(updateElement).toHaveBeenCalledOnce()
        expect(postRequest).toHaveBeenCalledOnce()
    })

    it('handles keyboard and custom control-save events once', () => {
        document.body.innerHTML = markup()
        module().load(document)
        const repeated = dispatchCtrlSave({ repeat: true })
        const keyboard = dispatchCtrlSave({ metaKey: true, ctrlKey: false })
        const duplicate = new CustomEvent('ems:ctrl-save', {
            detail: { parentEvent: keyboard }
        })
        document.dispatchEvent(duplicate)
        const original = new KeyboardEvent('keydown', { key: 's', metaKey: true })
        document.dispatchEvent(
            new CustomEvent('ems:ctrl-save', {
                detail: { parentEvent: { originalEvent: original } }
            })
        )
        document.dispatchEvent(new CustomEvent('ems:ctrl-save'))

        expect(repeated.defaultPrevented).toBe(true)
        expect(keyboard.defaultPrevented).toBe(true)
        expect(postRequest).toHaveBeenCalledOnce()
    })

    it('ignores unrelated keyboard shortcuts and disconnected revision boxes', () => {
        document.body.innerHTML = markup()
        const autoSave = module()
        autoSave.load(document)
        const box = document.querySelector('#revision-primary-box')!

        dispatchCtrlSave({ key: 'x' })
        dispatchCtrlSave({ altKey: true })
        dispatchCtrlSave({ ctrlKey: false, metaKey: false })
        box.remove()
        dispatchCtrlSave()

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('queues automatic and publishing saves while a request is pending', async () => {
        document.body.innerHTML = markup('data-ajax-update="/save"')
        module().load(document)

        dispatchChange()
        vi.advanceTimersByTime(750)
        dispatchChange()
        vi.advanceTimersByTime(750)
        dispatchCtrlSave()
        await respond(0, { success: true })

        expect(postRequest).toHaveBeenCalledTimes(2)

        await respond(1, { success: true })
        expect(postRequest).toHaveBeenCalledTimes(2)
    })

    it('keeps saving and keeps the shown errors after a failed request', async () => {
        document.body.innerHTML = `${markup()}<div class="has-error"></div>`
        module().load(document)

        dispatchCtrlSave()
        await respond(0, { success: false })
        expect(document.querySelector('.has-error')).not.toBeNull()

        dispatchCtrlSave()
        expect(postRequest).toHaveBeenCalledTimes(2)
    })

    it('does not queue a second save when the box is no longer saveable', async () => {
        document.body.innerHTML = markup()
        const autoSave = module()
        autoSave.load(document)
        dispatchCtrlSave()
        document.querySelector('form')?.dispatchEvent(new Event('submit'))
        dispatchCtrlSave()

        await respond(0, { success: true })

        expect(postRequest).toHaveBeenCalledOnce()
    })

    it('clears stale errors and handles missing and unsupported fields', async () => {
        const errorLog = vi.spyOn(console, 'log').mockImplementation(() => {})
        document.body.innerHTML = `
            ${markup()}
            <div class="is-invalid has-error"></div>
            <div class="invalid-feedback">Stale</div>
            <select id="unsupported"></select>
        `
        module().load(document)
        dispatchCtrlSave()

        await respondErrors(0, [
            { propertyPath: 'missing', message: 'Missing field' },
            { propertyPath: 'unsupported', message: 'Unsupported field' }
        ])

        expect(document.querySelector('.invalid-feedback')).toBeNull()
        expect(document.querySelector('.is-invalid')).toBeNull()
        expect(document.querySelector('.has-error')).toBeNull()
        expect(errorLog).toHaveBeenCalledTimes(2)
    })

    it('adds and updates errors for container fields', async () => {
        document.body.innerHTML = `
            ${markup()}
            <div class="parent">
                <div class="invalid-feedback">Old message</div>
                <div id="summary"></div>
            </div>
            <div class="parent"><div id="details"></div></div>
        `
        module().load(document)
        dispatchCtrlSave()

        await respondErrors(0, [
            { propertyPath: 'summary', message: 'Summary required' },
            { propertyPath: 'details', message: 'Details required' }
        ])

        const summary = document.getElementById('summary')!
        const details = document.getElementById('details')!
        expect(summary.previousElementSibling?.textContent).toBe('Summary required')
        expect(details.previousElementSibling?.textContent).toBe('Details required')
        expect(summary.classList.contains('has-error')).toBe(true)
        expect(details.classList.contains('has-error')).toBe(true)
    })

    it('inserts empty container feedback and reuses a valued field target', async () => {
        document.body.innerHTML = `
            ${markup()}
            <div class="invalid-feedback"></div>
            <div id="group_value"></div>
            <div id="group"></div>
        `
        module().load(document)
        dispatchCtrlSave()

        await respondErrors(0, [{ propertyPath: 'group', message: '' }])

        expect(document.getElementById('group_value')?.classList.contains('has-error')).toBe(true)
        expect(document.getElementById('group_value')?.previousElementSibling?.textContent).toBe('')
    })

    it('updates existing container feedback and accepts a detached container', () => {
        document.body.innerHTML = `
            <div class="invalid-feedback">Old</div>
            <div id="container"></div>
        `
        const autoSave = module()
        const container = document.getElementById('container')!
        const showContainerError = Reflect.get(autoSave, 'showContainerError')

        showContainerError.call(autoSave, container, { message: 'Updated' })
        showContainerError.call(autoSave, document.createElement('div'), { message: 'Detached' })

        expect(container.previousElementSibling?.textContent).toBe('Updated')
    })

    it('adds and updates errors for input and textarea fields', async () => {
        document.body.innerHTML = `
            ${markup()}
            <div>
                <label for="title">Title</label>
                <input id="title">
            </div>
            <div>
                <div class="input-group">
                    <label for="description"></label>
                    <textarea id="description"></textarea>
                </div>
            </div>
        `
        module().load(document)
        dispatchCtrlSave()
        await respondErrors(0, [
            { propertyPath: 'title', message: 'Title required' },
            { propertyPath: 'description', message: 'Description required' }
        ])

        dispatchCtrlSave()
        await respondErrors(1, [
            { propertyPath: 'title', message: 'Updated title' },
            { propertyPath: 'description', message: 'Updated description' }
        ])

        expect(document.getElementById('title')?.classList.contains('is-invalid')).toBe(true)
        expect(document.querySelectorAll('.invalid-feedback')).toHaveLength(2)
        expect(document.getElementById('title')?.parentElement?.textContent).toContain(
            'Updated title'
        )
        expect(
            document.getElementById('description')?.parentElement?.parentElement?.textContent
        ).toContain('Updated description')
    })

    it('updates existing input feedback', () => {
        document.body.innerHTML = `
            <div>
                <label for="field"></label>
                <input id="field">
                <div class="invalid-feedback">Old</div>
            </div>
        `
        const autoSave = module()

        Reflect.get(autoSave, 'showInputError').call(
            autoSave,
            document.getElementById('field'),
            'field',
            { message: 'Updated' }
        )

        expect(document.querySelector('.invalid-feedback')?.textContent).toBe('Updated')
    })

    it('logs input errors that do not have a label container', async () => {
        const errorLog = vi.spyOn(console, 'log').mockImplementation(() => {})
        document.body.innerHTML = `${markup()}<input id="orphan">`
        module().load(document)
        dispatchCtrlSave()

        await respondErrors(0, [{ propertyPath: 'orphan', message: 'Invalid' }])
        expect(errorLog).toHaveBeenCalledWith(document.getElementById('orphan'))
        expect(document.getElementById('orphan')?.classList.contains('is-invalid')).toBe(true)

        dispatchCtrlSave()
        await respond(1, { success: true })
        expect(document.getElementById('orphan')?.classList.contains('is-invalid')).toBe(false)
    })
})
