import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { postRequest } from '../helpers/request.ts'
import type { EmsResponse } from '../helpers/request.ts'
import FormAjaxSave from './form-ajax-save.ts'

vi.mock('../helpers/request.ts', () => ({ postRequest: vi.fn() }))

type SaveResponse = EmsResponse<{ errors?: { propertyPath: string }[] }>

describe('FormAjaxSave', () => {
    let ctrlSaveListeners: EventListener[]
    let module: FormAjaxSave

    const markup = (url = '/save'): string => `
        <form id="first">
            <input name="title" value="Draft">
            <button type="button" data-ajax-save-url="${url}">Save</button>
        </form>
    `

    const dispatchCtrlSave = (parentEvent?: Event): CustomEvent => {
        const event = new CustomEvent('ems:ctrl-save', {
            detail: { parentEvent },
            cancelable: true
        })
        document.dispatchEvent(event)
        return event
    }

    const save = async (response: SaveResponse): Promise<void> => {
        vi.mocked(postRequest).mockResolvedValueOnce(response)
        document.querySelector<HTMLButtonElement>('button')!.click()
        await new Promise((resolve) => setTimeout(resolve, 0))
    }

    beforeEach(() => {
        ctrlSaveListeners = []
        module = new FormAjaxSave()
        const addEventListener = document.addEventListener.bind(document)
        vi.spyOn(document, 'addEventListener').mockImplementation(
            (type, listener, options): void => {
                if (type === 'ems:ctrl-save') {
                    ctrlSaveListeners.push(listener as EventListener)
                }
                addEventListener(type, listener, options)
            }
        )
        vi.mocked(postRequest).mockResolvedValue({ success: true })
    })

    afterEach(() => {
        ctrlSaveListeners.forEach((listener) =>
            document.removeEventListener('ems:ctrl-save', listener)
        )
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('initializes buttons only once', () => {
        document.body.innerHTML = markup()
        const button = document.querySelector<HTMLButtonElement>('button')!

        module.load(document)
        module.load(document)

        expect(button.dataset.ajaxSaveInitialized).toBe('true')
        button.click()
        expect(postRequest).toHaveBeenCalledOnce()
    })

    it('prevents button submission and serializes its form', () => {
        document.body.innerHTML = markup()
        module.load(document)
        const button = document.querySelector<HTMLButtonElement>('button')!
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })

        button.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(postRequest).toHaveBeenCalledWith('/save', 'title=Draft')
    })

    it('ignores saves without a form or URL', () => {
        document.body.innerHTML = '<button data-ajax-save-url="/save">Save</button>'
        module.load(document)
        document.querySelector<HTMLButtonElement>('button')!.click()

        document.body.innerHTML = '<form><button>Save</button></form>'
        Reflect.get(module, 'save').call(
            module,
            document.querySelector<HTMLButtonElement>('button')
        )

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('clears stale errors and adds the errors of the response', async () => {
        document.body.innerHTML = `
            <form>
                <div class="has-error" id="stale"></div>
                <button type="button" data-ajax-save-url="/save">Save</button>
                <div><input id="field"></div>
            </form>
        `
        module.load(document)

        await save({ success: true, errors: [{ propertyPath: 'field' }] })

        expect(document.getElementById('stale')?.classList.contains('has-error')).toBe(false)
        expect(
            document.getElementById('field')?.parentElement?.classList.contains('has-error')
        ).toBe(true)
    })

    it('handles successful responses without errors or matching fields', async () => {
        document.body.innerHTML = markup()
        module.load(document)

        await save({ success: true })
        await save({ success: true, errors: [{ propertyPath: 'missing' }] })
        vi.spyOn(document, 'getElementById').mockReturnValueOnce(document.createElement('input'))
        await save({ success: true, errors: [{ propertyPath: 'detached' }] })

        expect(document.querySelector('.has-error')).toBeNull()
    })

    it('dispatches a form failure event with the response', async () => {
        document.body.innerHTML = markup()
        module.load(document)
        const form = document.querySelector<HTMLFormElement>('form')!
        const onFailure = vi.fn()
        form.addEventListener('ems:form-fail', onFailure)
        const response: SaveResponse = { success: false, error: ['Not saved'] }

        await save(response)

        expect(onFailure).toHaveBeenCalledOnce()
        expect(onFailure.mock.calls[0][0]).toMatchObject({
            detail: { form, response }
        })
    })

    it('uses the active form for control-save and prevents the parent event', () => {
        document.body.innerHTML = `
            ${markup()}
            <form id="second">
                <input id="active">
                <button data-ajax-save-url="/second">Second</button>
            </form>
        `
        module.load(document)
        document.getElementById('active')!.focus()
        const parentEvent = new KeyboardEvent('keydown', { cancelable: true })

        dispatchCtrlSave(parentEvent)

        expect(parentEvent.defaultPrevented).toBe(true)
        expect(postRequest).toHaveBeenCalledWith('/second', '')
    })

    it('does not save when the active form is not represented', () => {
        document.body.innerHTML = `${markup()}<form id="active"><input id="input"></form>`
        module.load(document)
        document.getElementById('input')!.focus()

        dispatchCtrlSave()

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('uses a sole button without an active form and ignores multiple buttons', () => {
        document.body.innerHTML = markup()
        module.load(document)
        Object.defineProperty(document, 'activeElement', {
            configurable: true,
            value: null
        })
        dispatchCtrlSave()

        document.body.insertAdjacentHTML(
            'beforeend',
            '<form><button data-ajax-save-url="/other"></button></form>'
        )
        module.load(document)
        dispatchCtrlSave()

        expect(postRequest).toHaveBeenCalledOnce()
        Reflect.deleteProperty(document, 'activeElement')
    })

    it('ignores control-save when no initialized button exists', () => {
        module.load(document)

        dispatchCtrlSave()
        document.dispatchEvent(new CustomEvent('ems:ctrl-save'))

        expect(postRequest).not.toHaveBeenCalled()
    })
})
