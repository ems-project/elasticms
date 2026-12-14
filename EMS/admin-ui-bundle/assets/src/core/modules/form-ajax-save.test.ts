import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ajaxRequest from '../components/ajaxRequest'
import FormAjaxSave from './form-ajax-save.ts'

vi.mock('../components/ajaxRequest', () => ({
    default: { post: vi.fn() }
}))

interface PendingRequest {
    success(response?: object | string): void
    fail(response: Response): void
}

describe('FormAjaxSave', () => {
    let requests: PendingRequest[]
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

    beforeEach(() => {
        requests = []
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
        vi.mocked(ajaxRequest.post).mockImplementation(() => {
            let successCallback: (response?: object | string) => void = () => {}
            let failCallback: (response: Response) => void = () => {}
            requests.push({
                success: (response) => successCallback(response),
                fail: (response) => failCallback(response)
            })
            return {
                success: (callback: typeof successCallback) => {
                    successCallback = callback
                    return this
                },
                fail: (callback: typeof failCallback) => {
                    failCallback = callback
                    return this
                }
            } as never
        })
    })

    afterEach(() => {
        ctrlSaveListeners.forEach((listener) =>
            document.removeEventListener('ems:ctrl-save', listener)
        )
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('initializes eligible buttons only once and ignores revision buttons', () => {
        document.body.innerHTML = `
            ${markup()}
            <div id="revision-primary-box">
                <form><button data-ajax-save-url="/revision">Revision</button></form>
            </div>
        `
        const buttons = document.querySelectorAll<HTMLButtonElement>('button')

        module.load(document)
        module.load(document)

        expect(buttons[0].dataset.ajaxSaveInitialized).toBe('true')
        expect(buttons[1].dataset.ajaxSaveInitialized).toBeUndefined()
        buttons[0].click()
        expect(ajaxRequest.post).toHaveBeenCalledOnce()
    })

    it('prevents button submission and serializes its form', () => {
        document.body.innerHTML = markup()
        module.load(document)
        const button = document.querySelector<HTMLButtonElement>('button')!
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })

        button.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(ajaxRequest.post).toHaveBeenCalledWith('/save', 'title=Draft')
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

        expect(ajaxRequest.post).not.toHaveBeenCalled()
    })

    it('clears stale errors and adds errors from object and string responses', () => {
        document.body.innerHTML = `
            <form>
                <div class="has-error" id="stale"></div>
                <button type="button" data-ajax-save-url="/save">Save</button>
                <div><input id="field"></div>
                <div><input id="second"></div>
            </form>
            <input id="detached">
        `
        module.load(document)
        document.querySelector<HTMLButtonElement>('button')!.click()

        requests[0].success({ errors: [{ propertyPath: 'field' }] })
        expect(document.getElementById('stale')?.classList.contains('has-error')).toBe(false)
        expect(document.getElementById('field')?.parentElement?.classList.contains('has-error'))
            .toBe(true)

        requests[0].success('{"errors":[{"propertyPath":"second"}]}')
        expect(document.getElementById('second')?.parentElement?.classList.contains('has-error'))
            .toBe(true)
    })

    it('handles successful responses without errors or matching fields', () => {
        document.body.innerHTML = markup()
        module.load(document)
        document.querySelector<HTMLButtonElement>('button')!.click()

        requests[0].success({})
        requests[0].success(undefined)
        requests[0].success({ errors: [{ propertyPath: 'missing' }] })

        const detached = document.createElement('input')
        detached.id = 'detached'
        vi.spyOn(document, 'getElementById').mockReturnValueOnce(detached)
        requests[0].success({ errors: [{ propertyPath: 'detached' }] })
        expect(ajaxRequest.post).toHaveBeenCalledOnce()
    })

    it('dispatches a form failure event with the response', () => {
        document.body.innerHTML = markup()
        module.load(document)
        const form = document.querySelector<HTMLFormElement>('form')!
        const onFailure = vi.fn()
        form.addEventListener('ems:form-fail', onFailure)
        const response = new Response(null, { status: 500 })
        document.querySelector<HTMLButtonElement>('button')!.click()

        requests[0].fail(response)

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
        expect(ajaxRequest.post).toHaveBeenCalledWith('/second', '')
    })

    it('does not save when the active form is not represented', () => {
        document.body.innerHTML = `${markup()}<form id="active"><input id="input"></form>`
        module.load(document)
        document.getElementById('input')!.focus()

        dispatchCtrlSave()

        expect(ajaxRequest.post).not.toHaveBeenCalled()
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

        expect(ajaxRequest.post).toHaveBeenCalledOnce()
        Reflect.deleteProperty(document, 'activeElement')
    })

    it('ignores control-save when no initialized button exists', () => {
        module.load(document)

        dispatchCtrlSave()
        document.dispatchEvent(new CustomEvent('ems:ctrl-save'))

        expect(ajaxRequest.post).not.toHaveBeenCalled()
    })
})
